import { isWebsiteDesign, normalizeWebsiteDesign } from "../../../shared/websiteDesign.js";
import { isWebsiteTheme, normalizeWebsiteTheme } from "../../../shared/websiteTheme.js";
import { isButtonHover, normalizeButtonHover } from "../../../shared/buttonHover.js";
import { isThemeSettings, normalizeThemeSettings } from "../../../shared/themeCustomization.js";
import { isSeasonalSettings, normalizeSeasonalSettings } from "../../../shared/seasonal.js";
import { persistAdminState } from "../db/persist.js";
import { getDb } from "../db/connection.js";
import { DEFAULT_SETTINGS } from "../config/defaults.js";

function getRaw(key) {
  const row = getDb().prepare("SELECT value FROM settings WHERE key = ?").get(key);
  return row ? row.value : undefined;
}

function setRaw(key, value) {
  getDb()
    .prepare(
      `INSERT INTO settings (key, value, updated_at) VALUES (?, ?, datetime('now'))
       ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = datetime('now')`,
    )
    .run(key, typeof value === "string" ? value : JSON.stringify(value));
}

export function getSetting(key, fallback) {
  const raw = getRaw(key);
  if (raw === undefined) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

export function setSetting(key, value) {
  setRaw(key, value);
  return getSetting(key);
}

export function countSettings() {
  return getDb().prepare("SELECT COUNT(*) AS n FROM settings").get().n;
}

export function replaceAllSettings(settings = {}) {
  for (const [key, value] of Object.entries(settings || {})) {
    if (value === undefined) continue;
    if (key==="websiteDesign") { if(!isWebsiteDesign(value)) throw new Error("Invalid advanced website design settings"); setSetting(key,normalizeWebsiteDesign(value));continue; }
    setSetting(key, value);
  }
  return getAllSettings();
}

export function getAllSettings() {
  return {
    seasonal: normalizeSeasonalSettings(getSetting("seasonal")),
    cardTheme: normalizeThemeSettings("cardTheme", getSetting("cardTheme")),
    footerTheme: normalizeThemeSettings("footerTheme", getSetting("footerTheme")),
    buttonHover: normalizeButtonHover(getSetting("buttonHover")),
    websiteTheme: normalizeWebsiteTheme(getSetting("websiteTheme")),
    websiteDesign: normalizeWebsiteDesign(getSetting("websiteDesign")),
    complaintEmail: getSetting("complaintEmail", DEFAULT_SETTINGS.complaintEmail),
    whatsappNumbers: getSetting(
      "whatsappNumbers",
      DEFAULT_SETTINGS.whatsappNumbers,
    ),
    aboutEn: getSetting("aboutEn", DEFAULT_SETTINGS.aboutEn),
    aboutAr: getSetting("aboutAr", DEFAULT_SETTINGS.aboutAr),
    ownersEn: getSetting("ownersEn", DEFAULT_SETTINGS.ownersEn),
    ownersAr: getSetting("ownersAr", DEFAULT_SETTINGS.ownersAr),
    socialLinks: getSetting("socialLinks", DEFAULT_SETTINGS.socialLinks),
  };
}

export function updateSettings(patch = {}, options = {}) {
  if(patch.websiteDesign!==undefined&&!isWebsiteDesign(patch.websiteDesign))throw new Error("Invalid advanced website design settings");
  if (patch.websiteTheme !== undefined && !isWebsiteTheme(patch.websiteTheme)) throw new Error("Invalid website theme settings");
  if (patch.buttonHover !== undefined && !isButtonHover(patch.buttonHover)) throw new Error("Invalid button hover effect");
  for (const key of ["cardTheme", "footerTheme"]) {
    if (patch[key] !== undefined && !isThemeSettings(key, patch[key])) throw new Error("Invalid " + key + " settings");
  }
  for (const key of ["cardTheme", "footerTheme"]) {
    if (patch[key] !== undefined) setSetting(key, normalizeThemeSettings(key, patch[key], getSetting(key)));
  }
  if (patch.websiteDesign !== undefined) setSetting("websiteDesign", normalizeWebsiteDesign(patch.websiteDesign));
  if (patch.buttonHover !== undefined) setSetting("buttonHover", patch.buttonHover);
  if (patch.websiteTheme !== undefined) setSetting("websiteTheme", normalizeWebsiteTheme(patch.websiteTheme, getSetting("websiteTheme")));
  if (patch.seasonal !== undefined) {
    if (!isSeasonalSettings(patch.seasonal)) throw new Error("Invalid seasonal settings");
    setSetting("seasonal", normalizeSeasonalSettings(patch.seasonal));
  }
  if (typeof patch.complaintEmail === "string") {
    const email = patch.complaintEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Invalid email address");
    }
    setSetting("complaintEmail", email);
  }

  if (Array.isArray(patch.whatsappNumbers)) {
    const numbers = patch.whatsappNumbers
      .map((n) => String(n).replace(/\D/g, ""))
      .filter(Boolean);
    if (!numbers.length) {
      throw new Error("At least one WhatsApp number is required");
    }
    setSetting("whatsappNumbers", numbers);
  }

  if (typeof patch.aboutEn === "string") {
    setSetting("aboutEn", patch.aboutEn);
  }
  if (typeof patch.aboutAr === "string") {
    setSetting("aboutAr", patch.aboutAr);
  }
  if (typeof patch.ownersEn === "string") {
    setSetting("ownersEn", patch.ownersEn);
  }
  if (typeof patch.ownersAr === "string") {
    setSetting("ownersAr", patch.ownersAr);
  }

  if (patch.socialLinks && typeof patch.socialLinks === "object") {
    const current = getSetting("socialLinks", DEFAULT_SETTINGS.socialLinks);
    const next = { ...current };
    for (const key of ["whatsapp", "instagram", "tiktok", "youtube", "facebook"]) {
      if (typeof patch.socialLinks[key] === "string") {
        next[key] = patch.socialLinks[key].trim();
      }
    }
    setSetting("socialLinks", next);
  }

  if (options.persist !== false) persistAdminState();
  return getAllSettings();
}

export function seedSettingsIfEmpty() {
  const count = getDb().prepare("SELECT COUNT(*) AS n FROM settings").get().n;
  if (count > 0) return false;
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    setSetting(key, value);
  }
  return true;
}
