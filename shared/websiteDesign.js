// One scoped JSON settings row. No raw CSS/JS, arbitrary selectors, catalog records
// or credentials are copied into a design profile.
import { isWebsiteTheme, normalizeWebsiteTheme } from "./websiteTheme.js";
import { isThemeSettings, normalizeCardTheme, normalizeFooterTheme } from "./themeCustomization.js";
import { isSeasonalSettings, normalizeSeasonalSettings } from "./seasonal.js";
import { isButtonHover, normalizeButtonHover } from "./buttonHover.js";

export const DESIGN_NAV_ITEMS=["home","subscriptions","how","about","contact","complaint"];
export const DESIGN_HOME_ITEMS=["hero","trust","catalog","features"];
const text=(key,en,ar,max=120)=>({key,en,ar,type:"text",default:"",max});
const color=(key,en,ar)=>({key,en,ar,type:"color",default:""});
const num=(key,en,ar,min,max,unit="px")=>({key,en,ar,type:"number",default:0,min,max,unit});
const choice=(key,en,ar,options)=>({key,en,ar,type:"select",default:"theme",options});
const visibility=(key,en,ar)=>choice(key,en,ar,["theme","show","hide"]);
const asset=(key,en,ar)=>({key,en,ar,type:"asset",default:""});
const order=(key,en,ar,options)=>({key,en,ar,type:"order",default:[],options});
const deviceFields=["desktop","tablet","mobile"].flatMap(device=>{
  const label=device[0].toUpperCase()+device.slice(1);
  const ar={desktop:"سطح المكتب",tablet:"الجهاز اللوحي",mobile:"الهاتف"}[device];
  return [num(device+"Gutter",label+" side spacing",ar+" هوامش",4,80),
    num(device+"Columns",label+" card columns",ar+" أعمدة البطاقات",1,device==="mobile"?3:device==="tablet"?5:8,""),
    num(device+"Gap",label+" card gap",ar+" مسافة البطاقات",4,40),
    num(device+"TextScale",label+" text scale",ar+" حجم النص",85,125,"%"),
    num(device+"HeroHeight",label+" banner height",ar+" ارتفاع الغلاف",240,850)];
});
export const DESIGN_SECTIONS=Object.freeze([
  {id:"palette",en:"Whole website • colours, fonts & wallpaper",ar:"الموقع • الألوان والخطوط والخلفية",fields:[
    color("primary","Primary accent","اللون الأساسي"),color("secondary","Secondary accent","اللون الثانوي"),
    color("text","Main text","لون النص"),color("muted","Secondary text","لون النص الثانوي"),
    color("background","Main background","الخلفية الأساسية"),color("backgroundSecondary","Gradient secondary","لون التدرج الثانوي"),
    choice("backgroundMode","Background style","نمط الخلفية",["theme","solid","gradient"]),
    choice("font","Website font","خط الموقع",["theme","system","jakarta","tajawal","serif"]),
    num("textScale","Global text scale","حجم النص العام",85,125,"%"),
    asset("wallpaper","Custom wallpaper (upload or HTTPS)","الخلفية المخصصة"),
    choice("wallpaperFit","Wallpaper fit","احتواء الخلفية",["theme","contain","cover"]),
    choice("wallpaperPosition","Wallpaper position","موضع الخلفية",["theme","center","top","bottom"]),
    num("wallpaperDim","Wallpaper overlay shade","تعتيم الخلفية",1,90,"%"),
  ]},
  {id:"header",en:"Header, logo & menu",ar:"الرأس والشعار والقائمة",fields:[
    text("nameEn","Website name (English)","اسم الموقع بالإنجليزية",65),text("nameAr","Website name (Arabic)","اسم الموقع بالعربية",65),
    asset("logo","Custom logo (upload or HTTPS)","الشعار المخصص"),num("logoSize","Logo size","حجم الشعار",32,84),
    visibility("brandName","Website name visibility","إظهار اسم الموقع"),
    order("menuOrder","Menu order","ترتيب القائمة",DESIGN_NAV_ITEMS),
    visibility("menuIcons","Menu icons","أيقونات القائمة"),num("menuRadius","Menu corner radius","استدارة القائمة",8,40),
    num("menuGlass","Menu glass opacity","شفافية زجاج القائمة",1,100,"%"),
    num("menuFontSize","Menu text size","حجم نص القائمة",12,20),
    num("headerIconSize","Header icon button size","حجم أزرار الرأس",32,56),
    choice("scroll","Header scrolling behavior","سلوك الرأس أثناء التمرير",["theme","fixed","static"]),
  ]},
  {id:"home",en:"Homepage content, sections & offer labels",ar:"الصفحة الرئيسية والأقسام والعروض",fields:[
    text("headlineEn","Headline (English)","العنوان بالإنجليزية"),text("headlineAr","Headline (Arabic)","العنوان بالعربية"),
    text("taglineEn","Tagline (English)","الوصف بالإنجليزية",240),text("taglineAr","Tagline (Arabic)","الوصف بالعربية",240),
    text("heroBadgeEn","Banner badge (English)","شارة الغلاف بالإنجليزية",65),text("heroBadgeAr","Banner badge (Arabic)","شارة الغلاف بالعربية",65),
    text("catalogTitleEn","Catalog heading (English)","عنوان الكتالوج بالإنجليزية",65),text("catalogTitleAr","Catalog heading (Arabic)","عنوان الكتالوج بالعربية",65),
    text("ctaEn","Banner button (English)","زر الغلاف بالإنجليزية",45),text("ctaAr","Banner button (Arabic)","زر الغلاف بالعربية",45),
    num("headlineSize","Banner headline size","حجم عنوان الغلاف",24,84),
    num("heroHeight","Banner height","ارتفاع الغلاف",240,850),
    order("sectionOrder","Homepage section order","ترتيب الأقسام",DESIGN_HOME_ITEMS),
    visibility("heroVisible","Main banner","الغلاف الرئيسي"),visibility("heroTrustVisible","Banner trust benefits","مزايا الغلاف"),
    visibility("trustVisible","Trust bar","شريط الثقة"),visibility("featuresVisible","Footer benefit bars","مزايا التذييل"),
    visibility("searchVisible","Catalog search","بحث الكتالوج"),visibility("filtersVisible","Category filters","فئات الكتالوج"),
    text("popularEn","Popular badge (English)","شارة الرائج بالإنجليزية",40),text("popularAr","Popular badge (Arabic)","شارة الرائج بالعربية",40),
    text("newYearEn","New Year offer (English)","عرض السنة الجديدة بالإنجليزية",40),text("newYearAr","New Year offer (Arabic)","عرض السنة الجديدة بالعربية",40),
    text("eidEn","Eid offer (English)","عرض العيد بالإنجليزية",40),text("eidAr","Eid offer (Arabic)","عرض العيد بالعربية",40),
    text("specialEn","Special offer (English)","العرض الخاص بالإنجليزية",40),text("specialAr","Special offer (Arabic)","العرض الخاص بالعربية",40),
    text("outOfStockEn","Unavailable badge (English)","شارة غير متوفر بالإنجليزية",40),text("outOfStockAr","Unavailable badge (Arabic)","شارة غير متوفر بالعربية",40),
  ]},
  {id:"footer",en:"Footer appearance",ar:"مظهر التذييل",fields:[
    color("background","Footer background","خلفية التذييل"),color("primary","Footer accent","لون التذييل الأساسي"),color("secondary","Footer secondary accent","لون التذييل الثانوي"),
    color("text","Footer text","نص التذييل"),num("padding","Footer padding","حشو التذييل",8,64),
    num("socialSize","Social icon size","حجم أيقونات التواصل",28,60),num("waveOpacity","Footer animation opacity","شفافية الحركة",1,100,"%"),
    visibility("owners","Owner details visibility","إظهار المالك"),visibility("social","Social links visibility","إظهار روابط التواصل"),
    visibility("developer","Developer credit visibility","إظهار المطور"),color("developerColor","Developer name colour","لون اسم المطور"),
    num("developerSize","Developer name text size","حجم اسم المطور",12,28),
  ]},
  {id:"entrance",en:"Opening & seasonal motion",ar:"حركة الافتتاح والمواسم",fields:[
    choice("style","Opening transition","حركة الافتتاح",["theme","fade","rise","zoom"]),
    num("duration","Opening duration","مدة الافتتاح",1200,9000,"ms"),
    num("logoSize","Opening logo size","حجم شعار الافتتاح",72,240),
    num("intensity","Opening decoration intensity","شدة حركة الافتتاح",1,100,"%"),
    num("seasonOpacity","Seasonal effect opacity","شفافية تأثير الموسم",1,100,"%"),
  ]},
  {id:"admin",en:"Admin, login, About & Complaint",ar:"الإدارة والدخول وحولنا والشكاوى",fields:[
    color("panel","Admin panel background","خلفية لوحة الإدارة"),color("accent","Admin accent","لون الإدارة"),color("text","Admin text","نص الإدارة"),
    color("loginBackground","Login background","خلفية الدخول"),num("loginWidth","Login panel width","عرض لوحة الدخول",300,620),
    num("buttonRadius","Admin & form button corners","استدارة الأزرار",6,40),num("iconSize","Admin icon size","حجم أيقونات الإدارة",18,54),
    choice("animation","Admin entrance animation","حركة دخول الإدارة",["theme","fade","rise","none"]),
    color("aboutBackground","About panel background","خلفية حولنا"),color("aboutText","About text","نص حولنا"),
    color("complaintBackground","Complaint panel background","خلفية الشكاوى"),color("complaintText","Complaint text","نص الشكاوى"),color("complaintButton","Complaint button colour","لون زر الشكوى"),
  ]},
  {id:"responsive",en:"Desktop, tablet & mobile layout",ar:"تخطيط سطح المكتب واللوحي والهاتف",fields:deviceFields},
]);

const plain=value=>!!value&&typeof value==="object"&&!Array.isArray(value);
const hex=value=>typeof value==="string"&&/^#[0-9a-f]{6}$/i.test(value);
const safeText=(value,max)=>typeof value==="string"&&value.length<=max&&!/[\u0000-\u001F\u007F]/.test(value);
const safeId=value=>typeof value==="string"&&/^[a-zA-Z0-9_-]{1,64}$/.test(value);
function assetUrl(value,preview=false){
  if(value==="")return true;
  if(typeof value!=="string"||value.length>2048||/[\s\"'<>]/.test(value))return false;
  if(/^\/api\/design-assets\/[a-f0-9]{32}$/.test(value))return true;
  if(preview&&/^blob:https?:\/\/[a-z0-9.:[\]-]+\/[a-z0-9-]+$/i.test(value)) return true;
  try{const u=new URL(value);return u.protocol==="https:"&&!u.username&&!u.password;}catch{return false;}
}
function fieldValid(field,value,preview=false){
  switch(field.type){
    case "color":return value===""||hex(value);
    case "text":return safeText(value,field.max);
    case "number":return Number.isInteger(value)&&(value===0||value>=field.min&&value<=field.max);
    case "select":return field.options.includes(value);
    case "asset":return assetUrl(value,preview);
    case "order":return Array.isArray(value)&&(value.length===0||value.length===field.options.length&&new Set(value).size===value.length&&value.every(v=>field.options.includes(v)));
    default:return false;
  }
}
export function normalizeDesignOverrides(value,{preview=false}={}){
  return Object.fromEntries(DESIGN_SECTIONS.map(section=>[section.id,Object.fromEntries(section.fields.map(field=>{
    const next=value?.[section.id]?.[field.key];
    return [field.key,fieldValid(field,next,preview)?next:Array.isArray(field.default)?[]:field.default];
  }))]));
}
export const DEFAULT_DESIGN_OVERRIDES=Object.freeze(normalizeDesignOverrides({}));
export const DEFAULT_WEBSITE_DESIGN=Object.freeze({version:1,activeProfileId:"",overrides:DEFAULT_DESIGN_OVERRIDES,profiles:[],previous:null});
export function isDesignOverrides(value,{preview=false}={}){
  return plain(value)&&Object.entries(value).every(([key,section])=>{
    const rule=DESIGN_SECTIONS.find(item=>item.id===key);
    return !!rule&&plain(section)&&Object.entries(section).every(([k,v])=>{
      const f=rule.fields.find(item=>item.key===k);return !!f&&fieldValid(f,v,preview);
    });
  });
}
const SNAPSHOT_FIELDS=["overrides","websiteTheme","cardTheme","footerTheme","seasonal","buttonHover"];
export function isDesignSnapshot(value,{preview=false}={}){
  return plain(value)&&Object.keys(value).every(k=>SNAPSHOT_FIELDS.includes(k))&&
    isDesignOverrides(value.overrides,{preview})&&isWebsiteTheme(value.websiteTheme)&&
    isThemeSettings("cardTheme",value.cardTheme)&&isThemeSettings("footerTheme",value.footerTheme)&&
    isSeasonalSettings(value.seasonal)&&isButtonHover(value.buttonHover);
}
export function normalizeDesignSnapshot(value,{preview=false}={}){
  return {overrides:normalizeDesignOverrides(value?.overrides,{preview}),websiteTheme:normalizeWebsiteTheme(value?.websiteTheme),
    cardTheme:normalizeCardTheme(value?.cardTheme),footerTheme:normalizeFooterTheme(value?.footerTheme),
    seasonal:normalizeSeasonalSettings(value?.seasonal),buttonHover:normalizeButtonHover(value?.buttonHover)};
}
export function designSnapshotFromSettings(settings,overrides=settings?.websiteDesign?.overrides){
  return normalizeDesignSnapshot({overrides,websiteTheme:settings?.websiteTheme,cardTheme:settings?.cardTheme,footerTheme:settings?.footerTheme,seasonal:settings?.seasonal,buttonHover:settings?.buttonHover});
}
const validProfile=value=>plain(value)&&Object.keys(value).every(k=>["id","name","design"].includes(k))&&safeId(value.id)&&safeText(value.name,60)&&value.name.trim().length>0&&isDesignSnapshot(value.design);
export const MAX_DESIGN_PROFILES=8;
export function isWebsiteDesign(value){
  if(!plain(value)||Object.keys(value).some(k=>!["version","activeProfileId","overrides","profiles","previous"].includes(k)))return false;
  if(value.version!==1||!isDesignOverrides(value.overrides)||!Array.isArray(value.profiles)||value.profiles.length>MAX_DESIGN_PROFILES||
    value.profiles.some(p=>!validProfile(p))||new Set(value.profiles.map(p=>p.id)).size!==value.profiles.length)return false;
  return (value.activeProfileId===""||value.profiles.some(p=>p.id===value.activeProfileId))&&(value.previous===null||isDesignSnapshot(value.previous));
}
export function normalizeWebsiteDesign(value){
  if(!plain(value))return structuredClone(DEFAULT_WEBSITE_DESIGN);
  const ids=new Set();
  const profiles=Array.isArray(value.profiles)?value.profiles.filter(p=>validProfile(p)&&!ids.has(p.id)&&ids.add(p.id)).slice(0,MAX_DESIGN_PROFILES).map(p=>({id:p.id,name:p.name.trim(),design:normalizeDesignSnapshot(p.design)})):[];
  return {version:1,activeProfileId:profiles.some(p=>p.id===value.activeProfileId)?value.activeProfileId:"",overrides:normalizeDesignOverrides(value.overrides),
    profiles,previous:isDesignSnapshot(value.previous)?normalizeDesignSnapshot(value.previous):null};
}
// Public views get only the currently applied appearance, never private saved
// profile names, inactive assets, or the previous draft/snapshot history.
export function publicWebsiteDesign(value){
  return {...structuredClone(DEFAULT_WEBSITE_DESIGN),overrides:normalizeDesignOverrides(value?.overrides)};
}
export const localizedDesignText=(group,key,lang,fallback)=>group?.[key+(lang==="ar"?"Ar":"En")]?.trim()||fallback;
