import { useEffect } from "react";
import { useSettings } from "../context/SettingsContext.jsx";
import { normalizeButtonHover } from "@shared/buttonHover.js";
import { installButtonHoverEffects } from "../lib/buttonHoverEffects.js";

export default function ButtonHoverEffects() {
  const { settings } = useSettings();
  const effect = normalizeButtonHover(settings.buttonHover);
  useEffect(() => installButtonHoverEffects(document, effect), [effect]);
  return null;
}
