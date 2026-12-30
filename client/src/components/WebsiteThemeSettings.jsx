import { UiIcon } from "./UiIcon.jsx";
import { useEffect, useMemo, useState } from "react";
import { INTRO_TIMINGS, WEBSITE_THEMES } from "@shared/websiteTheme.js";

const say=(lang,en,ar)=>lang==="ar"?ar:en;
export default function WebsiteThemeSettings({value,onChange,onSave,onReset,lang,t,busy}){
  const [device,setDevice]=useState("desktop");
  const [replay,setReplay]=useState(0);
  const [previewValue,setPreviewValue]=useState(value);
  const selected=WEBSITE_THEMES.find(x=>x.id===value.theme)||WEBSITE_THEMES[0];
  useEffect(()=>{
    const id=setTimeout(()=>{setPreviewValue(value);setReplay(0);},180);
    return ()=>clearTimeout(id);
  },[value]);
  const previewUrl=useMemo(()=>{
    const params=new URLSearchParams({websiteThemePreview:JSON.stringify(previewValue),replayIntro:replay?"1":"0",version:String(replay)});
    return import.meta.env.BASE_URL+"?"+params.toString();
  },[previewValue,replay]);
  const change=(key,next)=>onChange(old=>({...old,[key]:next}));
  function select(theme) {
    onChange(old=>({...old,theme,primaryColor:"",secondaryColor:"",cardOverride:false,footerOverride:false}));
  }
  const timing=INTRO_TIMINGS[value.introSpeed];
  return <section className="website-theme-editor" aria-label={say(lang,"Whole website theme settings","إعدادات تصميم الموقع بالكامل")}>
    <div className="theme-panel">
      <h2>{say(lang,"Whole Website Themes","تصاميم الموقع بالكامل")}</h2>
      <p className="theme-hint">{say(lang,"One coordinated design for the header, homepage, matching wallpaper, catalog, buttons, cart, dialogs and footer. Original restores the original wallpaper. Your catalog is preserved.","تصميم متناسق للرأس والصفحة الرئيسية والخلفية والكتالوج والأزرار والسلة والتذييل. يعيد التصميم الأصلي الخلفية الأصلية، ويبقى الكتالوج كما هو.")}</p>
      <div className="website-theme-swatches" role="group" aria-label={say(lang,"Choose website theme","اختر تصميم الموقع")}>
        {WEBSITE_THEMES.map(theme=><button type="button" key={theme.id} className="website-theme-choice" disabled={busy} aria-pressed={value.theme===theme.id} onClick={()=>select(theme.id)}>
          <span className="website-theme-sample" style={{"--swatch-one":theme.colors[0],"--swatch-two":theme.colors[1]}} aria-hidden="true"><i/><i/><i/></span>
          <strong>{say(lang,theme.en,theme.ar)}</strong>
          <span>{lang==="ar"?say(lang,"Preview","معاينة"):theme.description}</span>
        </button>)}
      </div>
      <div className="website-theme-control-grid">
        <div className="theme-control-list">
          <h3>{say(lang,"Custom accents","الألوان المخصصة")}</h3>
          <label className="theme-control">{say(lang,"Primary color","اللون الأساسي")}<span className="theme-color">
            <input aria-label={say(lang,"Primary color","اللون الأساسي")} type="color" disabled={busy||value.theme==="original"} value={value.primaryColor||selected.colors[0]} onChange={e=>change("primaryColor",e.target.value)}/>
            <button className="btn btn-ghost" type="button" disabled={busy||!value.primaryColor} onClick={()=>change("primaryColor","")}>{say(lang,"Default","افتراضي")}</button></span></label>
          <label className="theme-control">{say(lang,"Secondary color","اللون الثانوي")}<span className="theme-color">
            <input aria-label={say(lang,"Secondary color","اللون الثانوي")} type="color" disabled={busy||value.theme==="original"} value={value.secondaryColor||selected.colors[1]} onChange={e=>change("secondaryColor",e.target.value)}/>
            <button className="btn btn-ghost" type="button" disabled={busy||!value.secondaryColor} onClick={()=>change("secondaryColor","")}>{say(lang,"Default","افتراضي")}</button></span></label>
          <h3>{say(lang,"Independent overrides","تخصيص مستقل")}</h3>
          <label className="theme-control">{say(lang,"Use separate card theme settings (otherwise follows website theme)","استخدم إعدادات البطاقة المستقلة (وإلا يتبع تصميم الموقع)")}<span className="theme-toggle"><input type="checkbox" disabled={busy} checked={value.cardOverride} onChange={e=>change("cardOverride",e.target.checked)}/></span></label>
          <label className="theme-control">{say(lang,"Use separate footer theme settings (otherwise follows website theme)","استخدم إعدادات التذييل المستقلة (وإلا يتبع تصميم الموقع)")}<span className="theme-toggle"><input type="checkbox" disabled={busy||value.theme==="original"} checked={value.footerOverride} onChange={e=>change("footerOverride",e.target.checked)}/></span></label>
          <p className="theme-hint">{say(lang,"Card dimensions and button hover effects remain independently adjustable in their own tabs. Selecting a preset resets only the draft accents and override switches.","تبقى أبعاد البطاقات وتأثيرات الأزرار قابلة للتعديل بشكل مستقل.")}</p>
        </div>
        <div className="theme-control-list">
          <h3>{say(lang,"Landing logo animation","حركة شعار البداية")}</h3>
          <label className="theme-control">{say(lang,"Opening animation","حركة الافتتاح")}<span className="theme-toggle"><input type="checkbox" checked={value.introEnabled} disabled={busy} onChange={e=>change("introEnabled",e.target.checked)}/></span></label>
          <label className="theme-control">{say(lang,"Opening speed","سرعة الافتتاح")}
            <select disabled={busy||!value.introEnabled} value={value.introSpeed} onChange={e=>change("introSpeed",e.target.value)}>
              <option value="normal">{say(lang,"Normal · 3.2 seconds","عادي · ٣٫٢ ثانية")}</option>
              <option value="slow">{say(lang,"Slow · 4.3 seconds (recommended)","بطيء · ٤٫٣ ثانية")}</option>
              <option value="cinematic">{say(lang,"Cinematic · 5.7 seconds","سينمائي · ٥٫٧ ثانية")}</option>
            </select>
          </label>
          <p className="theme-hint">{value.introEnabled?say(lang,`Approximately ${((timing.hold+timing.reveal)/1000).toFixed(1)} seconds, including the upward reveal. Customers can tap to skip.`,"يشمل الانتقال السلس للأعلى. يمكن للزوار تخطي المقدمة."):say(lang,"The site opens immediately without an intro.","يفتح الموقع مباشرة دون مقدمة.")}</p>
          <p className="theme-hint">{say(lang,"Each theme has its own scalable vector logo scene. UHD wallpaper loads only when the display benefits from it.","لكل تصميم حركة شعار خاصة عالية الدقة. تحمل خلفية UHD عند الحاجة فقط.")}</p>
        </div>
      </div>
      <div className="theme-actions">
        <button type="button" className="btn btn-ghost" disabled={busy} onClick={onReset}><UiIcon name="reset" />{say(lang,"Reset Website Theme","إعادة ضبط تصميم الموقع")}</button>
        <button type="button" className="btn btn-primary" disabled={busy} onClick={onSave}><UiIcon name="save" />{busy?t.adminWorking:say(lang,"Save & Apply","حفظ وتطبيق")}</button>
      </div>
    </div>
    <div className="theme-panel website-theme-preview-panel">
      <div className="website-theme-preview-heading">
        <div><h2>{say(lang,"Live Whole Website Preview","معاينة الموقع بالكامل")}</h2>
          <p className="theme-hint">{say(lang,"Scroll inside the preview. Try the cart and service dialogs; no orders, form submissions or draft settings are saved.","مرر داخل المعاينة وجرب السلة ونوافذ الخدمات دون حفظ الطلبات أو الإعدادات.")}</p></div>
        <div className="theme-tabs">
          <button type="button" className="btn btn-ghost" aria-pressed={device==="desktop"} onClick={()=>setDevice("desktop")}><UiIcon name="grid" />{say(lang,"Desktop","الكمبيوتر")}</button>
          <button type="button" className="btn btn-ghost" aria-pressed={device==="mobile"} onClick={()=>setDevice("mobile")}><UiIcon name="phone" />{say(lang,"Mobile","الهاتف")}</button>
          <button type="button" className="btn btn-primary" disabled={!value.introEnabled} onClick={()=>{setPreviewValue(value);setReplay(n=>n+1);}}>{say(lang,"Replay Logo Opening","إعادة حركة الشعار")}</button>
        </div>
      </div>
      <div className={"website-theme-frame-wrap "+(device==="mobile"?"is-mobile":"")}>
        <iframe title={say(lang,"Live website theme preview","معاينة تصميم الموقع")} src={previewUrl} sandbox="allow-scripts allow-same-origin" referrerPolicy="same-origin"/>
      </div>
    </div>
  </section>;
}
