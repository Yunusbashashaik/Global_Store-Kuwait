// Whole-site design is one independent, backward-compatible settings row.
export const WEBSITE_THEMES = Object.freeze([
  {id:"original",en:"Original (current design)",ar:"التصميم الأصلي",colors:["#3886ff","#a64aff"],description:"Existing GlobalStore.com glass design"},
  {id:"liquid",en:"Liquid Crystal",ar:"الكريستال السائل",colors:["#76ddf5","#d5b5ff"],description:"Fluid glass, ice-blue and lilac"},
  {id:"aurora",en:"Aurora Flow",ar:"تدفق الشفق",colors:["#75efd2","#bf8aff"],description:"Twilight violet and luminous teal"},
  {id:"prism",en:"Holographic Prism",ar:"المنشور الهولوغرافي",colors:["#ffc0eb","#86e8fa"],description:"Iridescent metallic surfaces"},
  {id:"clay",en:"Soft Clay",ar:"الطين الناعم",colors:["#7663b0","#c5698d"],description:"Soft sculpted pastel surfaces"},
  {id:"cosmic",en:"Cosmic Nebula",ar:"السديم الكوني",colors:["#ca8dff","#fa8dbd"],description:"Midnight violet and celestial glow"},
  {id:"editorial",en:"Editorial Luxe",ar:"الأناقة التحريرية",colors:["#ad5b37","#aa6e3a"],description:"Pearl paper and refined typography"},
  {id:"jade",en:"Frosted Jade",ar:"اليشم الجليدي",colors:["#8de8be","#b9e8df"],description:"Translucent jade and mint reflections"},
]);
export const INTRO_TIMINGS = Object.freeze({
  normal: Object.freeze({hold:1600,reveal:1600}),
  slow: Object.freeze({hold:2500,reveal:1800}),
  cinematic: Object.freeze({hold:3600,reveal:2100}),
});
export const DEFAULT_WEBSITE_THEME = Object.freeze({
  theme:"original", primaryColor:"", secondaryColor:"",
  cardOverride:false, footerOverride:false, introEnabled:true, introSpeed:"slow",
});
const bool = v => typeof v === "boolean";
const color = v => typeof v === "string" && (v === "" || /^#[0-9a-f]{6}$/i.test(v));
const rules = {
  theme:v=>WEBSITE_THEMES.some(t=>t.id===v), primaryColor:color, secondaryColor:color,
  cardOverride:bool,footerOverride:bool,introEnabled:bool,
  introSpeed:v=>typeof v==="string" && Object.hasOwn(INTRO_TIMINGS,v),
};
export function isWebsiteTheme(value) {
  return Boolean(value && typeof value==="object" && !Array.isArray(value) &&
    Object.keys(value).every(k=>Object.hasOwn(rules,k)&&rules[k](value[k])));
}
export function normalizeWebsiteTheme(value,fallback=DEFAULT_WEBSITE_THEME) {
  const result={...DEFAULT_WEBSITE_THEME};
  for(const [key,valid] of Object.entries(rules)){
    if(valid(fallback?.[key]))result[key]=fallback[key];
    if(valid(value?.[key]))result[key]=value[key];
  }
  return result;
}

// The full-site preset controls its own footer, unless the admin explicitly
// enables the independent footer settings. Never overwrite those saved settings.
export function websiteFooterScene(value) {
  const theme = normalizeWebsiteTheme(value);
  return theme.theme === "original" || theme.footerOverride ? null : theme.theme;
}
