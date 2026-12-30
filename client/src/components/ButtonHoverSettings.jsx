import { UiIcon } from "./UiIcon.jsx";
import { useEffect, useRef } from "react";
import { BUTTON_HOVER_EFFECTS } from "@shared/buttonHover.js";
import { installButtonHoverEffects } from "../lib/buttonHoverEffects.js";

const say = (lang, en, ar) => lang === "ar" ? ar : en;
export default function ButtonHoverSettings({ value, setValue, lang, busy, onSave, onReset, t }) {
  const previewRef = useRef(null);
  useEffect(() => installButtonHoverEffects(previewRef.current, value, { preview: true }), [value]);
  const current = BUTTON_HOVER_EFFECTS.find(item => item.id === value) || BUTTON_HOVER_EFFECTS[0];
  return (
    <div className="theme-settings-grid">
      <div className="theme-panel">
        <h2>{say(lang,"Button Hover Effects","تأثيرات الأزرار عند المرور")}</h2>
        <p className="theme-hint">{say(lang,"Select a style for all website action buttons. The header menu and icons are excluded.","اختر تأثيراً لأزرار الموقع. تستثنى قائمة الرأس والأيقونات.")}</p>
        <div className="button-hover-options" role="group" aria-label={say(lang,"Hover style","نمط التأثير")}>
          {BUTTON_HOVER_EFFECTS.map(effect=><button type="button" key={effect.id} disabled={busy}
            className="button-hover-choice" aria-pressed={value===effect.id} onClick={()=>setValue(effect.id)}>
            <span className="button-hover-radio" aria-hidden="true"/>
            <span><strong>{lang==="ar"?effect.ar:effect.en}</strong><small>{lang==="ar"?effect.descriptionAr:effect.description}</small></span>
          </button>)}
        </div>
        <div className="theme-actions">
          <button className="btn btn-ghost" type="button" onClick={onReset} disabled={busy}><UiIcon name="reset" />{say(lang,"Reset Button Effects","إعادة ضبط تأثيرات الأزرار")}</button>
          <button className="btn btn-primary" type="button" onClick={onSave} disabled={busy}><UiIcon name="save" />{busy?t.adminWorking:say(lang,"Save & Apply","حفظ وتطبيق")}</button>
        </div>
      </div>
      <div className="theme-panel theme-preview-panel button-hover-preview" ref={previewRef}>
        <h2>{say(lang,"Live Button Preview","معاينة الأزرار")}</h2>
        <label className="theme-quick-label">{say(lang,"Choose hover effect","اختر التأثير")}
          <select className="theme-quick-select" disabled={busy} value={value} onChange={e=>setValue(e.target.value)}>
            {BUTTON_HOVER_EFFECTS.map(effect=><option key={effect.id} value={effect.id}>{lang==="ar"?effect.ar:effect.en}</option>)}
          </select>
        </label>
        <h3>{lang==="ar"?current.ar:current.en}</h3>
        <p className="theme-hint">{say(lang,"Hover, focus or tap these sample buttons. No order or action is submitted.","مرر المؤشر أو اضغط على الأزرار التجريبية دون تنفيذ طلب.")}</p>
        <div className="button-hover-menu-sample" aria-label={say(lang,"Header menu unchanged","قائمة الرأس دون تغيير")}>
          <span>{t.navHome}</span><span>{t.navSubscriptions}</span><span>{t.aboutTitle}</span>
          <small>{say(lang,"Menu unchanged","القائمة دون تغيير")}</small>
        </div>
        <div className="button-hover-samples">
          <button type="button" className="btn btn-primary hover-preview-action">{t.heroCta}</button>
          <button type="button" className="btn btn-outline hover-preview-action">{t.viewPlans} →</button>
          <button type="button" className="btn btn-primary hover-preview-action">{say(lang,"Add to Cart","أضف إلى السلة")}</button>
          <button type="button" className="btn btn-whatsapp hover-preview-action">{t.order}</button>
        </div>
        <p className="theme-hint">{say(lang,"Your existing button sizes, menu, prices and catalog remain unchanged. Save to apply; reset restores the original buttons.","تبقى أحجام الأزرار والقائمة والأسعار والكتالوج كما هي. احفظ للتطبيق أو أعد الضبط لاستعادة الأصل.")}</p>
      </div>
    </div>
  );
}
