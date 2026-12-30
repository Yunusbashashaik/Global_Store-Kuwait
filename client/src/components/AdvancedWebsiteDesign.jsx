import { useEffect, useMemo, useRef, useState } from "react";
import {
  DESIGN_SECTIONS, DEFAULT_DESIGN_OVERRIDES, MAX_DESIGN_PROFILES,
  designSnapshotFromSettings, normalizeWebsiteDesign, normalizeDesignSnapshot, isWebsiteDesign, isDesignOverrides,
} from "@shared/websiteDesign.js";
import { WEBSITE_THEMES } from "@shared/websiteTheme.js";
import { SEASONS, SEASON_SPEEDS, SEASON_SIZES, SEASON_DENSITIES } from "@shared/seasonal.js";
import { BUTTON_HOVER_EFFECTS } from "@shared/buttonHover.js";
import { UiIcon } from "./UiIcon.jsx";
import { clearAdvancedPreview, publishAdvancedPreview, publishAdvancedScreen, storeAdvancedPreview } from "../lib/websiteDesignPreview.js";

const say=(lang,en,ar)=>lang==="ar"?ar:en;
const words={theme:["Theme default","افتراضي"],show:["Show","إظهار"],hide:["Hide","إخفاء"],solid:["Solid","ثابت"],gradient:["Gradient","متدرج"],system:["System","النظام"],jakarta:["Plus Jakarta Sans","جاكرتا"],tajawal:["Tajawal","تجوال"],serif:["Serif","خط كلاسيكي"],contain:["Contain (full image)","احتواء"],cover:["Cover","ملء"],center:["Centre","وسط"],top:["Top","أعلى"],bottom:["Bottom","أسفل"],fixed:["Fixed header","رأس ثابت"],static:["Scroll with page","تمرير مع الصفحة"],fade:["Fade","تلاشي"],rise:["Rise","ارتفاع"],zoom:["Zoom","تكبير"],none:["No animation","بدون حركة"],home:["Home","الرئيسية"],subscriptions:["Subscriptions","الاشتراكات"],how:["How it works","طريقة الاستخدام"],about:["About Us","حولنا"],contact:["Contact","اتصل بنا"],complaint:["Complaint","شكوى"],hero:["Banner","الغلاف"],trust:["Trust benefits","مزايا الثقة"],catalog:["Subscription catalog","الكتالوج"],features:["Footer benefits","مزايا التذييل"]};
const label=(lang,key)=>words[key]?say(lang,...words[key]):key[0]?.toUpperCase()+key.slice(1);
const randomId=()=>globalThis.crypto?.randomUUID?.()||("design-"+Date.now()+"-"+Math.random().toString(36).slice(2,9));
const extras=["websiteTheme","cardTheme","footerTheme","seasonal","buttonHover"];
const maxUpload=2*1024*1024;
function Field({section,field,value,onChange,onFile,lang,busy}){
  const id="advanced-"+section+"-"+field.key;
  const reset=()=>onChange(Array.isArray(field.default)?[]:field.default);
  const currentOrder=value?.length?value:field.options;
  const move=(index,delta)=>{
    const next=[...currentOrder],target=index+delta;
    if(target<0||target>=next.length)return;
    [next[index],next[target]]=[next[target],next[index]];
    onChange(next);
  };
  return <div className={"design-field design-field-"+field.type}>
    <label htmlFor={id}>{say(lang,field.en,field.ar)}</label>
    {field.type==="color"?<div className="design-field-row"><input id={id} type="color" value={value||"#d4af37"} onChange={e=>onChange(e.target.value)} disabled={busy}/><output>{value||say(lang,"Theme default","افتراضي")}</output><button type="button" disabled={busy||!value} onClick={reset}>{say(lang,"Default","افتراضي")}</button></div>:
     field.type==="number"?<div className="design-field-row"><input id={id} type="range" min="0" max={field.max} value={value} onChange={e=>{const n=Number(e.target.value);onChange(n===0?0:Math.max(field.min,n));}} disabled={busy}/><output>{value?value+field.unit:say(lang,"Default","افتراضي")}</output><button type="button" onClick={reset} disabled={busy||!value}>{say(lang,"Default","افتراضي")}</button></div>:
     field.type==="select"?<select id={id} value={value} disabled={busy} onChange={e=>onChange(e.target.value)}>{field.options.map(v=><option key={v} value={v}>{label(lang,v)}</option>)}</select>:
     field.type==="text"?<input id={id} value={value} maxLength={field.max} placeholder={say(lang,"Theme default","التصميم الافتراضي")} disabled={busy} onChange={e=>onChange(e.target.value)}/>:
     field.type==="asset"?<div className="design-asset-controls">
       <input id={id} type="url" value={value.startsWith("blob:")?"":value} placeholder={say(lang,"HTTPS image URL or upload below","رابط صورة HTTPS أو تحميل")} disabled={busy} onChange={e=>onChange(e.target.value)}/>
       <input aria-label={say(lang,"Upload "+field.en,"تحميل "+field.ar)} type="file" accept="image/png,image/jpeg,image/webp,image/gif" disabled={busy} onChange={e=>{const file=e.target.files?.[0];if(file)onFile(file);e.target.value="";}}/>
       <small>{value.startsWith("blob:")?say(lang,"Local image preview; uploads only when you save.","معاينة محلية، يُرفع عند الحفظ فقط."):say(lang,"JPG, PNG, WebP or GIF up to 2 MiB.","صورة حتى ٢ ميغابايت.")}</small>
       <button type="button" onClick={reset} disabled={busy||!value}>{say(lang,"Use theme image","استخدم صورة التصميم")}</button>
     </div>:
     field.type==="order"?<ol id={id} className="design-order-list">{currentOrder.map((v,index)=><li key={v}><span>{label(lang,v)}</span><button type="button" aria-label={say(lang,"Move "+label(lang,v)+" up","نقل للأعلى")} disabled={busy||index===0} onClick={()=>move(index,-1)}>↑</button><button type="button" aria-label={say(lang,"Move "+label(lang,v)+" down","نقل للأسفل")} disabled={busy||index===currentOrder.length-1} onClick={()=>move(index,1)}>↓</button></li>)}<li><button type="button" onClick={reset} disabled={busy||!value.length}>{say(lang,"Default order","الترتيب الافتراضي")}</button></li></ol>:null}
  </div>;
}

function Choice({id,label:fieldLabel,value,options,onChange,busy}){
  return <label className="design-field" htmlFor={id}>{fieldLabel}<select id={id} value={value} disabled={busy} onChange={e=>onChange(e.target.value)}>{options.map(([key,name])=><option key={key} value={key}>{name}</option>)}</select></label>;
}

export default function AdvancedWebsiteDesign({settings,lang,t,onSave,onUploadDesignAsset,onOpenTab}){
  const [saved,setSaved]=useState(()=>normalizeWebsiteDesign(settings.websiteDesign));
  const [currentSettings,setCurrentSettings]=useState(settings);
  const [draft,setDraft]=useState(()=>normalizeWebsiteDesign(settings.websiteDesign).overrides);
  const [profiles,setProfiles]=useState(()=>normalizeWebsiteDesign(settings.websiteDesign).profiles);
  const [active,setActive]=useState(()=>normalizeWebsiteDesign(settings.websiteDesign).activeProfileId);
  const [extra,setExtra]=useState(()=>designSnapshotFromSettings(settings));
  const [dirtyKeys,setDirtyKeys]=useState([]);
  const [profileName,setProfileName]=useState("");
  const [selected,setSelected]=useState(active);
  const [device,setDevice]=useState(()=>window.innerWidth<=700?"mobile":"desktop");
  const [expanded,setExpanded]=useState(false);
  const [previewWidth,setPreviewWidth]=useState(360);
  const [screen,setScreen]=useState("storefront");
  const [replay,setReplay]=useState(0);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState("");
  const [error,setError]=useState("");
  const [previewReady,setPreviewReady]=useState(false);
  const previewId=useRef(randomId());
  const frame=useRef(null);
  const viewport=useRef(null);
  const pending=useRef(new Map());
  const snapshot=useMemo(()=>normalizeDesignSnapshot({...extra,overrides:draft},{preview:true}),[extra,draft]);
  const snapshotRef=useRef(snapshot);
  useEffect(()=>{snapshotRef.current=snapshot;const id=setTimeout(()=>{if(publishAdvancedPreview(frame.current,previewId.current,snapshot))setPreviewReady(true);else setError(say(lang,"Preview unavailable: browser storage is restricted.","المعاينة غير متاحة."));},100);return()=>clearTimeout(id);},[snapshot,lang]);
  useEffect(()=>{
    const id=previewId.current,files=pending.current;
    return()=>{clearAdvancedPreview(id);for(const item of files.values())URL.revokeObjectURL(item.url);};
  },[]);
  const simulated={desktop:[1280,900],tablet:[820,1024],mobile:[390,844]}[device];
  const scale=Math.min(1,previewWidth/simulated[0]);
  useEffect(()=>{
    if(!previewReady||!viewport.current)return;
    const el=viewport.current;
    const adjust=()=>setPreviewWidth(Math.max(1,el.clientWidth));
    adjust();
    if(typeof ResizeObserver==="undefined"){window.addEventListener("resize",adjust);return()=>window.removeEventListener("resize",adjust);}
    const observer=new ResizeObserver(adjust);observer.observe(el);return()=>observer.disconnect();
  },[previewReady,expanded,device]);
  useEffect(()=>{publishAdvancedScreen(frame.current,previewId.current,screen);},[screen]);
  const previewUrl=useMemo(()=>{
    const params=new URLSearchParams({websiteThemePreview:JSON.stringify(snapshotRef.current.websiteTheme),designPreviewId:previewId.current,previewScreen:"storefront",replayIntro:replay?"1":"0",version:String(replay)});
    return import.meta.env.BASE_URL+"?"+params.toString();
  },[replay]);
  function removePending(section,key){
    const slot=section+"."+key,old=pending.current.get(slot);
    if(old){URL.revokeObjectURL(old.url);pending.current.delete(slot);}
  }
  const change=(section,key,value)=>{
    removePending(section,key);setDraft(old=>({...old,[section]:{...old[section],[key]:value}}));setError("");
  };
  function selectFile(section,key,file){
    if(!/^image\/(jpeg|png|webp|gif)$/.test(file.type)||file.size===0||file.size>maxUpload){setError(say(lang,"Choose a JPG, PNG, WebP or GIF image of at most 2 MiB.","اختر صورة حتى ٢ ميغابايت."));return;}
    removePending(section,key);const url=URL.createObjectURL(file);pending.current.set(section+"."+key,{file,url});
    setDraft(old=>({...old,[section]:{...old[section],[key]:url}}));setError("");
  }
  function resetSection(section){
    for(const field of DESIGN_SECTIONS.find(s=>s.id===section).fields)removePending(section,field.key);
    setDraft(old=>({...old,[section]:structuredClone(DEFAULT_DESIGN_OVERRIDES[section])}));
  }
  function resetAdvanced(){
    for(const item of pending.current.values())URL.revokeObjectURL(item.url);
    pending.current.clear();setDraft(structuredClone(DEFAULT_DESIGN_OVERRIDES));
    setNotice(say(lang,"Advanced overrides reset in draft only. Existing card, footer and season settings are unchanged.","تم ضبط المسودة فقط؛ الإعدادات الحالية محفوظة."));
  }
  function changeExtra(key,update){
    setExtra(old=>({...old,[key]:typeof update==="function"?update(old[key]):update}));
    setDirtyKeys(old=>old.includes(key)?old:[...old,key]);
  }
  function setSnapshot(next,id=""){
    for(const item of pending.current.values())URL.revokeObjectURL(item.url);
    pending.current.clear();setDraft(next.overrides);setExtra(next);setDirtyKeys([...extras]);setActive(id);
    setNotice(say(lang,"Design loaded into draft. Save & Apply to make it public.","تم تحميل التصميم إلى المسودة؛ احفظ للتطبيق."));
  }
  const hasPendingImages=()=>pending.current.size>0;
  function createProfile(duplicate=false){
    const name=profileName.trim();
    if(!name||profiles.length>=MAX_DESIGN_PROFILES){setError(say(lang,"Enter a profile name; up to eight profiles are supported.","أدخل اسمًا؛ الحد ثمانية ملفات."));return;}
    if(hasPendingImages()){setError(say(lang,"Save your uploaded images before creating a profile.","احفظ الصور أولاً."));return;}
    if(!duplicate&&!isDesignOverrides(draft)){setError(say(lang,"Check the draft fields before creating a profile.","تحقق من حقول المسودة."));return;}
    const chosen=profiles.find(p=>p.id===selected);
    if(duplicate&&!chosen){setError(say(lang,"Select a profile to duplicate.","اختر ملفًا للنسخ."));return;}
    const id=randomId(),design=duplicate?chosen.design:normalizeDesignSnapshot({...extra,overrides:draft});
    setProfiles(old=>[...old,{id,name,design}]);setSelected(id);setProfileName("");setError("");
    setNotice(say(lang,"Profile created in draft. Save & Apply to keep it.","تم إنشاء الملف في المسودة."));
  }
  function renameProfile(){
    const name=profileName.trim();
    if(!name||!profiles.some(p=>p.id===selected))return;
    setProfiles(old=>old.map(p=>p.id===selected?{...p,name}:p));setProfileName("");
  }
  function updateProfile(){
    if(!selected||hasPendingImages()){setError(say(lang,"Select a profile and save uploaded images first.","اختر ملفًا واحفظ الصور أولاً."));return;}
    if(!isDesignOverrides(draft)){setError(say(lang,"Check the draft fields first.","تحقق من حقول المسودة."));return;}
    setProfiles(old=>old.map(p=>p.id===selected?{...p,design:normalizeDesignSnapshot({...extra,overrides:draft})}:p));
    setNotice(say(lang,"Selected profile updated in draft.","تم تحديث الملف في المسودة."));
  }
  function deleteProfile(){
    setProfiles(old=>old.filter(p=>p.id!==selected));if(active===selected)setActive("");setSelected("");
  }
  async function save(){
    setBusy(true);setError("");setNotice("");
    try{
      if(!isDesignOverrides(draft,{preview:true}))throw new Error(say(lang,"Check the design fields and image URLs before saving.","تحقق من حقول التصميم وروابط الصور."));
      let applied=structuredClone(draft);
      for(const [slot,item] of pending.current){
        const [section,key]=slot.split(".");
        if(applied[section][key]!==item.url)continue;
        const url=await onUploadDesignAsset(item.file);
        applied[section][key]=url;
      }
      const current=designSnapshotFromSettings(currentSettings);
      const intended=normalizeDesignSnapshot({...current,...Object.fromEntries(dirtyKeys.map(key=>[key,extra[key]])),overrides:applied});
      const changed=JSON.stringify(intended)!==JSON.stringify(current);
      const nextDesign={version:1,activeProfileId:active,overrides:applied,profiles,previous:changed?current:saved.previous};
      if(!isWebsiteDesign(nextDesign))throw new Error(say(lang,"Check the design fields and image URLs before saving.","تحقق من حقول التصميم وروابط الصور."));
      const patch={websiteDesign:nextDesign};
      for(const key of dirtyKeys)patch[key]=extra[key];
      const result=await onSave(patch);
      if(!result)throw new Error(say(lang,"Unable to save; please try again.","تعذر الحفظ؛ حاول مرة أخرى."));
      const normalized=normalizeWebsiteDesign(result.websiteDesign);
      for(const item of pending.current.values())URL.revokeObjectURL(item.url);pending.current.clear();
      setSaved(normalized);setCurrentSettings(result);setDraft(normalized.overrides);setProfiles(normalized.profiles);setActive(normalized.activeProfileId);
      setExtra(designSnapshotFromSettings(result));setDirtyKeys([]);
      setNotice(say(lang,"Saved and applied to the website. No catalog or contact data was changed.","تم حفظ التصميم وتطبيقه دون تغيير بيانات الكتالوج أو الاتصال."));
    }catch(e){setError(e.message||say(lang,"Save failed","فشل الحفظ"));}finally{setBusy(false);}
  }
  const canRestore=Boolean(saved.previous);
  return <section className="advanced-design-editor" aria-label={say(lang,"Advanced Website Customization","تخصيص الموقع المتقدم")}>
    <div className="theme-panel design-intro-panel">
      <h2><UiIcon name="palette"/> {say(lang,"Advanced Website Customization","تخصيص الموقع المتقدم")}</h2>
      <p className="theme-hint">{say(lang,"All ten design areas are editable. Theme default leaves the original design untouched. Draft previews never publish or submit orders and forms.","يمكن تعديل أقسام التصميم العشرة. تبقى الإعدادات الافتراضية كما هي، ولا تنشر المعاينة المسودة.")}</p>
      <div className="theme-actions"><button type="button" className="btn btn-ghost" disabled={busy} onClick={resetAdvanced}>{say(lang,"Reset Advanced Design (draft)","إعادة ضبط التصميم المتقدم (مسودة)")}</button><button type="button" className="btn btn-ghost" disabled={busy||!canRestore} onClick={()=>setSnapshot(saved.previous)}>{say(lang,"Restore Previous Design (draft)","استعادة التصميم السابق (مسودة)")}</button><button type="button" className="btn btn-primary" disabled={busy} onClick={save}><UiIcon name="save"/> {busy?t.adminWorking:say(lang,"Save & Apply","حفظ وتطبيق")}</button></div>
      {notice&&<p className="design-notice" role="status">{notice}</p>}{error&&<p className="error-text" role="alert">{error}</p>}
    </div>
    <div className={"advanced-design-grid"+(expanded?" design-preview-expanded":"")}>
      <div className="theme-panel design-controls-panel" hidden={expanded}>
        <details className="card-settings-group" open><summary><span>{say(lang,"Custom theme profiles","ملفات التصميم المخصصة")}</span><small>{profiles.length}/{MAX_DESIGN_PROFILES}</small></summary>
          <div className="card-settings-group-body design-profile-controls">
            <label>{say(lang,"Select profile","اختر ملف التصميم")}<select aria-label={say(lang,"Select profile","اختر ملف التصميم")} value={selected} disabled={busy} onChange={e=>{setSelected(e.target.value);setProfileName(profiles.find(p=>p.id===e.target.value)?.name||"");}}><option value="">{say(lang,"Choose a profile","اختر ملفًا")}</option>{profiles.map(p=><option key={p.id} value={p.id}>{p.name}{active===p.id?" ✓":""}</option>)}</select></label>
            <label>{say(lang,"Profile name","اسم الملف")}<input aria-label={say(lang,"Profile name","اسم الملف")} value={profileName} onChange={e=>setProfileName(e.target.value)} maxLength={60} disabled={busy}/></label>
            <div className="design-profile-buttons">
              <button type="button" className="btn btn-ghost" disabled={busy||!profileName.trim()||profiles.length>=MAX_DESIGN_PROFILES} onClick={()=>createProfile()}>{say(lang,"Create from draft","إنشاء من المسودة")}</button>
              <button type="button" className="btn btn-ghost" disabled={busy||!selected||!profileName.trim()||profiles.length>=MAX_DESIGN_PROFILES} onClick={()=>createProfile(true)}>{say(lang,"Duplicate","نسخ")}</button>
              <button type="button" className="btn btn-ghost" disabled={busy||!selected||!profileName.trim()} onClick={renameProfile}>{say(lang,"Rename","إعادة تسمية")}</button>
              <button type="button" className="btn btn-ghost" disabled={busy||!selected} onClick={updateProfile}>{say(lang,"Update profile from draft","تحديث من المسودة")}</button>
              <button type="button" className="btn btn-primary" disabled={busy||!selected} onClick={()=>{const p=profiles.find(p=>p.id===selected);if(p)setSnapshot(p.design,p.id);}}>{say(lang,"Switch to profile (draft)","تبديل الملف (مسودة)")}</button>
              <button type="button" className="btn btn-ghost" disabled={busy||!selected} onClick={deleteProfile}>{say(lang,"Remove profile (draft)","حذف الملف (مسودة)")}</button>
            </div><small>{say(lang,"Profiles store appearance, not prices, services, owner names, contacts or credentials.","تحفظ ملفات التصميم المظهر دون الأسعار أو بيانات الاتصال.")}</small>
          </div>
        </details>
        <details className="card-settings-group"><summary><span>{say(lang,"Base theme & existing visual editors","التصميم الأساسي والإعدادات الحالية")}</span></summary><div className="card-settings-group-body">
          <Choice id="advanced-base-theme" label={say(lang,"Base website theme","التصميم الأساسي")} value={extra.websiteTheme.theme} options={WEBSITE_THEMES.map(x=>[x.id,say(lang,x.en,x.ar)])} onChange={theme=>changeExtra("websiteTheme",old=>({...old,theme,primaryColor:"",secondaryColor:"",cardOverride:false,footerOverride:false}))} busy={busy}/>
          <p className="theme-hint">{say(lang,"Save the current advanced draft before opening a separate existing editor.","احفظ المسودة قبل فتح الإعدادات الأخرى.")}</p>
          <div className="design-profile-buttons"><button type="button" className="btn btn-ghost" onClick={()=>onOpenTab("cardTheme")} disabled={busy}>{say(lang,"Full Subscription Card Controls","إعدادات البطاقات الكاملة")}</button><button type="button" className="btn btn-ghost" onClick={()=>onOpenTab("footerTheme")} disabled={busy}>{say(lang,"Full Footer Animation Controls","حركة التذييل الكاملة")}</button><button type="button" className="btn btn-ghost" onClick={()=>onOpenTab("websiteTheme")} disabled={busy}>{say(lang,"Existing Website Theme Controls","إعدادات تصميم الموقع")}</button></div>
          <Choice id="advanced-button-hover" label={say(lang,"Button hover effect","تأثير الأزرار")} value={extra.buttonHover} options={BUTTON_HOVER_EFFECTS.map(x=>[x.id,say(lang,x.en,x.ar)])} onChange={v=>changeExtra("buttonHover",v)} busy={busy}/>
        </div></details>
        {DESIGN_SECTIONS.map(s=><details key={s.id} className="card-settings-group design-section"><summary><span>{say(lang,s.en,s.ar)}</span><small>{s.fields.length}</small></summary><div className="card-settings-group-body">
          {s.fields.map(field=><Field key={field.key} section={s.id} field={field} value={draft[s.id][field.key]} onChange={v=>change(s.id,field.key,v)} onFile={f=>selectFile(s.id,field.key,f)} lang={lang} busy={busy}/>)}
          {s.id==="footer"&&<button type="button" className="btn btn-ghost" onClick={()=>onOpenTab("footerTheme")} disabled={busy}>{say(lang,"Edit footer animation styles, speed and colours","تعديل حركة التذييل وألوانها")}</button>}
          {s.id==="entrance"&&<>
            <label className="design-field">{say(lang,"Opening logo animation","حركة شعار الافتتاح")}<input id="advanced-intro-enabled" type="checkbox" checked={extra.websiteTheme.introEnabled} disabled={busy} onChange={e=>changeExtra("websiteTheme",old=>({...old,introEnabled:e.target.checked}))}/></label>
            <Choice id="advanced-intro-speed" label={say(lang,"Opening speed","سرعة الافتتاح")} value={extra.websiteTheme.introSpeed} options={["normal","slow","cinematic"].map(v=>[v,label(lang,v)])} onChange={v=>changeExtra("websiteTheme",old=>({...old,introSpeed:v}))} busy={busy}/>
            <label className="design-field">{say(lang,"Seasonal animation enabled","تشغيل حركة المواسم")}<input id="advanced-season-enabled" type="checkbox" checked={extra.seasonal.enabled} disabled={busy} onChange={e=>changeExtra("seasonal",old=>({...old,enabled:e.target.checked}))}/></label>
            {[[ "season",SEASONS],["speed",SEASON_SPEEDS],["size",SEASON_SIZES],["density",SEASON_DENSITIES]].map(([key,opts])=><Choice key={key} id={"advanced-season-"+key} label={say(lang,"Seasonal "+key,"الموسم "+key)} value={extra.seasonal[key]} options={opts.map(v=>[v,label(lang,v)])} onChange={v=>changeExtra("seasonal",old=>({...old,[key]:v}))} busy={busy}/>)}
          </>}
          <button type="button" className="btn btn-ghost" disabled={busy} onClick={()=>resetSection(s.id)}><UiIcon name="reset"/> {say(lang,"Reset section (draft only)","إعادة ضبط القسم (مسودة)")}</button>
        </div></details>)}
        <div className="theme-actions"><button type="button" className="btn btn-primary" disabled={busy} onClick={save}><UiIcon name="save"/> {busy?t.adminWorking:say(lang,"Save & Apply","حفظ وتطبيق")}</button></div>
      </div>
      <div className="theme-panel design-preview-panel">
        <div className="website-theme-preview-heading"><h2>{say(lang,"Live website preview","معاينة الموقع مباشرة")}</h2><button type="button" className="btn btn-ghost" onClick={()=>setExpanded(v=>!v)}>{expanded?say(lang,"Back to controls","العودة للإعدادات"):say(lang,"Expand preview","توسيع المعاينة")}</button><div className="theme-tabs">{["desktop","tablet","mobile"].map(v=><button type="button" key={v} className="btn btn-ghost" aria-pressed={device===v} onClick={()=>setDevice(v)}>{label(lang,v)}</button>)}</div></div>
        <label className="theme-quick-label">{say(lang,"Preview screen","شاشة المعاينة")}<select value={screen} onChange={e=>setScreen(e.target.value)}>{[["storefront","Storefront"],["login","Admin login"],["about","About Us"],["complaint","Complaint"]].map(([v,en])=><option value={v} key={v}>{en}</option>)}</select></label>
        <button type="button" className="btn btn-ghost" disabled={!extra.websiteTheme.introEnabled} onClick={()=>{storeAdvancedPreview(previewId.current,snapshot);setScreen("storefront");setReplay(n=>n+1);}}>{say(lang,"Replay Opening Animation","إعادة حركة الافتتاح")}</button>
        <p className="theme-hint">{say(lang,"Actual website in a read-only iframe. Scroll and open menus, cart and dialogs. Draft values are never saved until Save & Apply.","معاينة فعلية للقراءة فقط، لا تحفظ المسودة قبل التطبيق.")}</p>
        {previewReady&&<div ref={viewport} className={"website-theme-frame-wrap design-frame is-"+device} style={{height:Math.round(simulated[1]*scale)+"px"}}><iframe ref={frame} style={{width:simulated[0]+"px",height:simulated[1]+"px",minHeight:0,transform:"scale("+scale+")",transformOrigin:"top left"}} title={say(lang,"Advanced live design preview","معاينة التصميم المتقدم")} src={previewUrl} sandbox="allow-scripts allow-same-origin" referrerPolicy="same-origin" onLoad={()=>{publishAdvancedPreview(frame.current,previewId.current,snapshotRef.current);publishAdvancedScreen(frame.current,previewId.current,screen);}}/></div>}
      </div>
    </div>
  </section>;
}
