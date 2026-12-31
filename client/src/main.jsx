import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import App from "./App.jsx";
import "@fontsource-variable/plus-jakarta-sans";
import "@fontsource/tajawal/arabic-400.css";
import "@fontsource/tajawal/arabic-500.css";
import "@fontsource/tajawal/arabic-700.css";
import "./index.css";
import "./storefront-glass.css";
import "./button-hover.css";
import "./motion-enhancements.css";
import "./website-theme.css";
import "./website-entrance.css";
import "./admin-premium.css";
import "./card-glass.css";
import "./advanced-website-design.css";
import "./advanced-design-editor.css";
import "./kuwait-design-adapter.css";
import "./scroll-performance.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
