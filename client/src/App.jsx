import { BrowserRouter, Route, Routes } from "react-router-dom";
import SeasonalEffect from "./components/SeasonalEffect.jsx";
import ButtonHoverEffects from "./components/ButtonHoverEffects.jsx";
import Layout from "./components/Layout.jsx";
import { CartProvider } from "./cart/CartContext.jsx";
import { SettingsProvider } from "./context/SettingsContext.jsx";
import { COPY } from "./data/copy.js";
import ComplaintPage from "./pages/ComplaintPage.jsx";
import HomePage from "./pages/HomePage.jsx";
import { websiteThemePreview } from "./lib/websiteThemeRuntime.js";
import { useEffect, useState } from "react";

const LANG_KEY = "globalstores_lang";

function useLanguage() {
  const [lang, setLang] = useState(() => {
    const saved = localStorage.getItem(LANG_KEY);
    return saved === "ar" ? "ar" : "en";
  });

  useEffect(() => {
    if(!websiteThemePreview)localStorage.setItem(LANG_KEY, lang);
    document.documentElement.lang = lang === "ar" ? "ar" : "en";
    document.body.classList.toggle("rtl", lang === "ar");
  }, [lang]);

  return [lang, setLang];
}

export default function App() {
  const [lang, setLang] = useLanguage();
  const t = COPY[lang];
  useEffect(()=>{
    if(!websiteThemePreview)return;
    const stop=e=>{
      const link=e.target.closest?.("a[href]");
      const outbound=link && !link.getAttribute("href").startsWith("#") && (link.protocol==="mailto:" || link.origin!==location.origin);
      if(e.type==="submit" || outbound || e.target.closest?.(".header-whatsapp,.btn-whatsapp,.header-admin")){
        e.preventDefault();e.stopPropagation();
      }
    };
    document.addEventListener("click",stop,true);
    document.addEventListener("submit",stop,true);
    return ()=>{document.removeEventListener("click",stop,true);document.removeEventListener("submit",stop,true);};
  },[]);

  return (
    <SettingsProvider>
      <SeasonalEffect />
      <ButtonHoverEffects />
      <CartProvider preview={Boolean(websiteThemePreview)}>
        <BrowserRouter basename={import.meta.env.BASE_URL}>
          <Routes>
            <Route element={<Layout lang={lang} setLang={setLang} t={t} />}>
              <Route index element={<HomePage lang={lang} t={t} />} />
              <Route path="complaint" element={<ComplaintPage t={t} />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </SettingsProvider>
  );
}
