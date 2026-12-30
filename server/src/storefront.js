import { publicWebsiteDesign } from "../../shared/websiteDesign.js";
import fs from 'node:fs/promises';
import path from 'node:path';
import { normalizeWebsiteTheme } from '../../shared/websiteTheme.js';

// Only explicitly public catalog and the public website design are embedded.
// Load them concurrently so first-time visitors see the saved theme before the logo opens.
export async function sendStorefront(req, res, dist, publicServices, publicSettings) {
  let html = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
  const complaint = /^\/complaint\/?$/.test(req.path);
  const json = data => JSON.stringify(data).replace(/</g, '\\u003c');
  const readCatalog = async () => {
    try { return await publicServices(); }
    catch (error) { console.error('Initial catalog unavailable:', error.code || error.name); return null; }
  };
  const readTheme = async () => {
    if (!publicSettings) return null;
    try { const settings=await publicSettings();return {theme:normalizeWebsiteTheme(settings.websiteTheme),design:publicWebsiteDesign(settings.websiteDesign)}; }
    catch (error) { console.error('Initial website theme unavailable:', error.code || error.name); return null; }
  };
  const [catalog, appearance] = await Promise.all([complaint ? null : readCatalog(), readTheme()]);
  const theme=appearance?.theme;
  let bootstrap = theme ? '<script type="application/json" id="initial-website-theme">' + json(theme) + '</script>' : '';
  if(appearance?.design)bootstrap+='<script type="application/json" id="initial-website-design">'+json(appearance.design)+'</script>';
  // The original HTML preloads only its static wallpaper. The selected theme CSS
  // will load the matching responsive image; avoid fetching the original too.
  if ((theme && theme.theme !== "original") || appearance?.design?.overrides?.palette?.wallpaper || req.query?.websiteThemePreview) {
    html = html.replace(/<link rel="preload" as="image"[^>]*>/g, "");
  }
  if (complaint) {
    html = html.replaceAll('https://globalstorekw.com/"', 'https://globalstorekw.com/complaint"')
      .replace(/<title>.*?<\/title>/, '<title>Submit a Complaint — Global Store Kuwait</title>')
      .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Contact Global Store Kuwait about an issue with your subscription." />')
      .replace(/<link rel="preload" as="image"[^>]*>/g, '');
  } else {
    bootstrap += '<script type="application/json" id="initial-public-catalog">' + json(catalog) + '</script>';
  }
  res.set('Cache-Control', 'no-store').type('html').send(html.replace('<head>', () => '<head>' + bootstrap));
}
