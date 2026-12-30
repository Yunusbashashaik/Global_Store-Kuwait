import { DESIGN_SECTIONS, normalizeDesignOverrides } from "@shared/websiteDesign.js";

const kebab=value=>value.replace(/[A-Z]/g,letter=>"-"+letter.toLowerCase());
const FONT_FAMILIES={
  system:'system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif',
  jakarta:'"Plus Jakarta Sans Variable","Plus Jakarta Sans",system-ui,sans-serif',
  tajawal:'Tajawal,system-ui,sans-serif',
  serif:'Georgia,"Times New Roman",serif',
};
function contrastInk(hex){
  const rgb=hex.slice(1).match(/.{2}/g).map(x=>parseInt(x,16)/255).map(c=>c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
  return .2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2]>.179?"#07111d":"#f6fbff";
}
function isTrustedPreview(preview){
  if(!preview||typeof window==="undefined")return false;
  try{return window.parent!==window&&window.parent.location.origin===window.location.origin;}catch{return false;}
}
function cssAsset(value,preview){
  if(!value)return "";
  try{
    const url=new URL(value,window.location.origin);
    if(url.protocol==="blob:"&&(!preview||url.origin!==window.location.origin))return "";
    if(url.protocol!=="https:"&&url.protocol!=="blob:"&&!(url.origin===window.location.origin&&url.pathname.startsWith("/api/design-assets/")))return "";
    // URL comes from the shared typed validator; JSON.stringify preserves a
    // quoted CSS URL token, including an encoded query string.
    return "url("+JSON.stringify(url.href)+")";
  }catch{return "";}
}

export function applyWebsiteDesign(overrides,{preview=false}={}){
  if(typeof document==="undefined")return;
  const safePreview=isTrustedPreview(preview);
  const value=normalizeDesignOverrides(overrides,{preview:safePreview});
  const root=document.documentElement;
  // Capture the Original palette before applying optional design fields.
  // The alternate themes already define --t-*; Original instead uses coherence.
  for(const name of root.getAttributeNames())if(name.startsWith("data-design-"))root.removeAttribute(name);
  for(const name of [...root.style])if(name.startsWith("--design-"))root.style.removeProperty(name);
  const baseline=getComputedStyle(root);
  const original=!baseline.getPropertyValue("--t-bg").trim();
  const base=Object.fromEntries(Object.entries({bg:"bg",panel:"panel",panel2:"panel2",a:"accent",b:"secondary",text:"ink",muted:"muted",border:"border"}).map(([k,v])=>[k,baseline.getPropertyValue("--coherence-"+v).trim()]));
  let active=false;
  const set=(key,v)=>{
    if(v!==""&&v!==undefined&&v!==null)root.style.setProperty("--design-"+key,String(v));
    else root.style.removeProperty("--design-"+key);
  };
  const attr=(key,v)=>{
    if(v!==false&&v!==""&&v!==undefined&&v!==null)root.setAttribute("data-design-"+key,String(v));
    else root.removeAttribute("data-design-"+key);
  };
  for(const section of DESIGN_SECTIONS)for(const field of section.fields){
    const key=section.id+"-"+kebab(field.key);
    const item=value[section.id][field.key];
    const enabled=field.type==="order"?item.length>0:field.type==="number"?item!==0:field.type==="select"?item!=="theme":item!=="";
    active ||= enabled;
    if(field.type==="order"){
      attr(key,enabled?true:false);
      for(const option of field.options)set(key+"-"+option,enabled?item.indexOf(option):"");
      continue;
    }
    if(field.type==="text"){
      // Text is inserted via React escaped text nodes, not as CSS.
      continue;
    }
    attr(key,enabled?(field.type==="select"?item:true):false);
    if(field.type==="asset")set(key,enabled?cssAsset(item,safePreview):"");
    else if(field.type==="number")set(key,enabled?String(item)+field.unit:"");
    else set(key,enabled?item:"");
  }
  const palette=value.palette,admin=value.admin;
  attr("active",active?true:false);
  attr("base-fallback",active&&original?true:false);
  if(active&&original)for(const [key,value] of Object.entries(base))set("base-"+key,value);
  attr("palette-accent",palette.primary||palette.secondary?true:false);
  attr("palette-backdrop",palette.background||palette.backgroundSecondary||palette.backgroundMode!=="theme"?true:false);
  attr("palette-auto-ink",palette.background&&!palette.text?true:false);
  set("palette-auto-text",palette.background&&!palette.text?contrastInk(palette.background):"");
  set("font-family",FONT_FAMILIES[palette.font]||"");
  set("admin-auto-text",admin.panel&&!admin.text?contrastInk(admin.panel):"");
  attr("admin-auto-ink",admin.panel&&!admin.text?true:false);
  set("login-auto-text",admin.loginBackground&&!admin.text?contrastInk(admin.loginBackground):"");
  attr("login-auto-ink",admin.loginBackground&&!admin.text?true:false);
  set("about-auto-text",admin.aboutBackground&&!admin.aboutText?contrastInk(admin.aboutBackground):"");
  attr("about-auto-ink",admin.aboutBackground&&!admin.aboutText?true:false);
  set("complaint-auto-text",admin.complaintBackground&&!admin.complaintText?contrastInk(admin.complaintBackground):"");
  attr("complaint-auto-ink",admin.complaintBackground&&!admin.complaintText?true:false);
  set("complaint-button-ink",admin.complaintButton?contrastInk(admin.complaintButton):"");
  if(value.entrance.duration){
    const hold=Math.round(value.entrance.duration*.6);
    set("entrance-hold",hold+"ms");set("entrance-reveal",value.entrance.duration-hold+"ms");
  }else{
    set("entrance-hold","");set("entrance-reveal","");
  }
}
