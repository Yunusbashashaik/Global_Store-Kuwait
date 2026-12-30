import { createHash } from "node:crypto";
import multer from "multer";

export const MAX_DESIGN_ASSET_BYTES = 2 * 1024 * 1024;
const ID = /^[a-f0-9]{32}$/;
const keyFor = id => `designAsset:${id}`;
const idFor = bytes => createHash("sha256").update(bytes).digest("hex").slice(0,32);
const validDimensions = (w,h) => Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=8192&&h<=8192&&w*h<=40_000_000;
const ascii = (b,start,end) => b.toString("ascii",start,end);

function jpegSize(b) {
  if (b.length < 20 || b[0]!==0xff || b[1]!==0xd8 || b.at(-2)!==0xff || b.at(-1)!==0xd9) return null;
  let i=2;
  while(i<b.length-5){
    if(b[i++]!==0xff)return null;
    while(b[i]===0xff)i++;
    const marker=b[i++];
    if(marker===0xda||marker===0xd9)break;
    if(marker===0x01||(marker>=0xd0&&marker<=0xd7))continue;
    if(i+2>b.length)return null;
    const length=b.readUInt16BE(i);
    if(length<2||i+length>b.length)return null;
    if([0xc0,0xc1,0xc2,0xc3,0xc5,0xc6,0xc7,0xc9,0xca,0xcb,0xcd,0xce,0xcf].includes(marker)){
      if(length<8)return null;
      return [b.readUInt16BE(i+5),b.readUInt16BE(i+3)];
    }
    i+=length;
  }
  return null;
}

function webpSize(b) {
  if(b.length<30||ascii(b,0,4)!=="RIFF"||ascii(b,8,12)!=="WEBP"||b.readUInt32LE(4)+8!==b.length)return null;
  const chunk=ascii(b,12,16);
  if(chunk==="VP8X")return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
  if(chunk==="VP8L"&&b[20]===0x2f){const bits=b.readUInt32LE(21);return [(bits&0x3fff)+1,((bits>>>14)&0x3fff)+1];}
  if(chunk==="VP8 "&&b[23]===0x9d&&b[24]===0x01&&b[25]===0x2a)return [b.readUInt16LE(26)&0x3fff,b.readUInt16LE(28)&0x3fff];
  return null;
}

// Parse the actual binary image header, never trust extensions or MIME alone.
// Bound decoded pixel dimensions as well as compressed file size.
export function inspectDesignAsset(bytes,declared="") {
  if(!Buffer.isBuffer(bytes)||bytes.length>MAX_DESIGN_ASSET_BYTES||bytes.length<12)return null;
  let mime="",size=null;
  const pngSignature=Buffer.from([137,80,78,71,13,10,26,10]);
  if(bytes.length>=45&&bytes.subarray(0,8).equals(pngSignature)&&bytes.readUInt32BE(8)===13&&ascii(bytes,12,16)==="IHDR"&&ascii(bytes,bytes.length-8,bytes.length-4)==="IEND"){
    mime="image/png";size=[bytes.readUInt32BE(16),bytes.readUInt32BE(20)];
  }else if(bytes[0]===0xff&&bytes[1]===0xd8){
    mime="image/jpeg";size=jpegSize(bytes);
  }else if(["GIF87a","GIF89a"].includes(ascii(bytes,0,6))&&bytes.length>=14&&bytes.at(-1)===0x3b){
    mime="image/gif";size=[bytes.readUInt16LE(6),bytes.readUInt16LE(8)];
  }else if(ascii(bytes,0,4)==="RIFF"){
    mime="image/webp";size=webpSize(bytes);
  }
  const normalized=String(declared||"").toLowerCase().replace(/^image\/jpg$/,"image/jpeg");
  if(!size||!validDimensions(...size)||normalized&&normalized!=="application/octet-stream"&&normalized!==mime)return null;
  return {mime,id:idFor(bytes),width:size[0],height:size[1]};
}

const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX_DESIGN_ASSET_BYTES,files:1,fields:0,parts:2}}).single("image");
const asyncRoute=fn=>(req,res,next)=>Promise.resolve(fn(req,res,next)).catch(next);
const parseUpload=(req,res,next)=>upload(req,res,error=>{
  if(!error)return next();
  if(error.code==="LIMIT_FILE_SIZE")return res.status(413).json({error:"Design images must be 2 MB or smaller."});
  return res.status(400).json({error:"Choose one PNG, JPEG, WebP or GIF image."});
});
function decodeRecord(raw,id){
  try {
    const item=typeof raw==="string"?JSON.parse(raw):raw;
    if(!item||typeof item.base64!=="string"||item.base64.length>Math.ceil(MAX_DESIGN_ASSET_BYTES/3)*4)return null;
    const data=Buffer.from(item.base64,"base64");
    const image=inspectDesignAsset(data,item.mime);
    return image&&image.id===id?{data,mime:image.mime}:null;
  } catch{return null;}
}

/** Storage adapter permits the same validated image endpoint in MySQL and legacy
 * SQLite/JSON. Mount the POST after the existing admin authentication middleware,
 * or supply the legacy requireAdmin handler. No catalog table is touched. */
export function registerDesignAssetStorageRoutes(app,{read,write},authMiddleware) {
  const guards=authMiddleware?[authMiddleware]:[];
  app.post("/api/admin/design-assets",...guards,parseUpload,asyncRoute(async(req,res)=>{
    const bytes=req.file?.buffer;
    const image=inspectDesignAsset(bytes,req.file?.mimetype);
    if(!image)return res.status(400).json({error:"Choose a valid PNG, JPEG, WebP or GIF image up to 2 MB and 8192 pixels."});
    const key=keyFor(image.id);
    // Content address is immutable, so duplicate uploads reuse a single row.
    await write(key,{mime:image.mime,base64:bytes.toString("base64")});
    res.status(201).json({url:`/api/design-assets/${image.id}`});
  }));
  app.get("/api/design-assets/:id",asyncRoute(async(req,res)=>{
    const id=req.params.id;
    if(!ID.test(id))return res.status(404).end();
    const record=decodeRecord(await read(keyFor(id)),id);
    if(!record)return res.status(404).end();
    res.set({
      "Content-Type":record.mime,
      "X-Content-Type-Options":"nosniff",
      "Cache-Control":"public, max-age=31536000, immutable",
      "Content-Disposition":"inline",
    }).send(record.data);
  }));
}

export function registerDesignAssetRoutes(app,pool) {
  registerDesignAssetStorageRoutes(app,{
    read:async key=>{
      const [rows]=await pool.execute("SELECT value FROM settings WHERE `key`=?",[key]);
      return rows[0]?.value;
    },
    write:async(key,value)=>{
      await pool.execute("INSERT INTO settings (`key`,value) VALUES (?,?) ON DUPLICATE KEY UPDATE `key`=`key`",[key,JSON.stringify(value)]);
    },
  });
}
