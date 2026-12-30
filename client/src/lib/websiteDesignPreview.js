import { isDesignSnapshot, normalizeDesignSnapshot } from "@shared/websiteDesign.js";
const key=id=>"gs:advanced-design-preview:"+id;
const idOk=id=>typeof id==="string"&&/^[a-zA-Z0-9-]{1,60}$/.test(id);
export function storeAdvancedPreview(id,snapshot){
  if(!idOk(id)||!isDesignSnapshot(snapshot,{preview:true}))return false;
  try{sessionStorage.setItem(key(id),JSON.stringify(snapshot));return true;}catch{return false;}
}
export function clearAdvancedPreview(id){
  try{sessionStorage.removeItem(key(id));}catch{/* temporary preview only */}
}
export function readAdvancedPreview(params){
  try{
    if(window.parent===window||window.parent.location.origin!==location.origin)return null;
    const id=params.get("designPreviewId");
    if(!idOk(id))return null;
    const value=JSON.parse(window.parent.sessionStorage.getItem(key(id))||"null");
    return isDesignSnapshot(value,{preview:true})?{id,value:normalizeDesignSnapshot(value,{preview:true})}:null;
  }catch{return null;}
}
export function readAdvancedPreviewMessage(event,id){
  if(!idOk(id)||event.source!==window.parent||window.parent===window||event.origin!==location.origin||
    event.data?.type!=="gs:advanced-design-preview"||event.data.id!==id||!isDesignSnapshot(event.data.snapshot,{preview:true}))return null;
  return normalizeDesignSnapshot(event.data.snapshot,{preview:true});
}
export function publishAdvancedPreview(frame,id,snapshot){
  if(!storeAdvancedPreview(id,snapshot))return false;
  frame?.contentWindow?.postMessage({type:"gs:advanced-design-preview",id,snapshot},location.origin);
  return true;
}

const SCREENS=["storefront","login","about","complaint"];
export function publishAdvancedScreen(frame,id,screen){
  if(idOk(id)&&SCREENS.includes(screen))frame?.contentWindow?.postMessage({type:"gs:advanced-design-screen",id,screen},location.origin);
}
export function readAdvancedScreenMessage(event,id){
  if(!idOk(id)||window.parent===window||event.source!==window.parent||event.origin!==location.origin||
     event.data?.type!=="gs:advanced-design-screen"||event.data.id!==id||!SCREENS.includes(event.data.screen))return null;
  return event.data.screen;
}
