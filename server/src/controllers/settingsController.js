import { publicWebsiteDesign } from "../../../shared/websiteDesign.js";
import { getAllSettings } from "../models/Settings.js";

export function getPublicSettings(_req, res) {
  try {
    const settings=getAllSettings();
    res.json({ settings: {...settings,websiteDesign:publicWebsiteDesign(settings.websiteDesign)} });
  } catch (err) {
    console.error("Failed to load settings:", err);
    res.status(500).json({ error: "Failed to load settings" });
  }
}
