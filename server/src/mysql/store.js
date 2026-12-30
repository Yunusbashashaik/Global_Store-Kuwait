import { isWebsiteDesign, normalizeWebsiteDesign } from "../../../shared/websiteDesign.js";
import { isWebsiteTheme, normalizeWebsiteTheme } from "../../../shared/websiteTheme.js";
import { isButtonHover, normalizeButtonHover } from "../../../shared/buttonHover.js";
import { isThemeSettings, normalizeThemeSettings, normalizePopular } from "../../../shared/themeCustomization.js";
import fs from 'node:fs/promises';
import { connect, isIP } from 'node:net';
import mysql from 'mysql2/promise';
import { createPublicKey, X509Certificate } from 'node:crypto';
import { DEFAULT_SETTINGS } from '../config/defaults.js';
import { normalizeOfferFields } from '../models/Service.js';
import { isSeasonalSettings, normalizeSeasonalSettings } from '../../../shared/seasonal.js';

// GoDaddy secrets may contain literal backslash-n sequences instead of line breaks.
function connectionSecurity(env) {
  if (env.GODADDY_DB_TLS && !['true', 'false'].includes(env.GODADDY_DB_TLS)) {
    throw new Error('GODADDY_DB_TLS must be true or false.');
  }
  if (env.GODADDY_DB_TLS === 'true') {
    // GoDaddy Hosted Database supplies a private address without a certificate hostname.
    if (isIP(env.DB_HOST) !== 4 || !/^(10\.|172\.(1[6-9]|2[0-9]|3[01])\.|192\.168\.)/.test(env.DB_HOST)) {
      throw new Error('GODADDY_DB_TLS requires a private IPv4 address from GoDaddy.');
    }
    if (env.DB_SSL || env.DB_TLS_SERVERNAME || env.DB_SSL_CA || env.DB_SERVER_PUBLIC_KEY) {
      throw new Error('Use GODADDY_DB_TLS separately from other DB SSL, TLS or public key settings.');
    }
    return { ssl: { rejectUnauthorized: true, verifyIdentity: false } };
  }
  const pem = value => value.trim().replaceAll('\\n', '\n');
  if (env.DB_SSL === 'true' || env.DB_SSL_CA || env.DB_TLS_SERVERNAME) {
    if (env.DB_SERVER_PUBLIC_KEY) throw new Error('Choose either verified TLS or DB_SERVER_PUBLIC_KEY.');
    const name = env.DB_TLS_SERVERNAME;
    if (name && (name.length > 253 || isIP(name) || !name.split('.').every(label =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label)))) {
      throw new Error('DB_TLS_SERVERNAME must be the DNS name confirmed by the database provider.');
    }
    const ssl = { rejectUnauthorized: true, verifyIdentity: true };
    if (env.DB_SSL_CA) {
      const ca = pem(env.DB_SSL_CA);
      try { new X509Certificate(ca); }
      catch { throw new Error('DB_SSL_CA must contain the trusted MySQL CA certificate in PEM format.'); }
      ssl.ca = ca;
    }
    // mysql2 uses host for SNI and certificate validation. Keep the TCP route
    // on the injected private endpoint even when its certificate uses a DNS name.
    if (name) {
      const host = env.DB_HOST, port = Number(env.DB_PORT || 3306);
      return { ssl, host: name, stream: () => connect({ host, port, keepAlive: true, noDelay: true }) };
    }
    return { ssl };
  }
  if (env.DB_SERVER_PUBLIC_KEY) {
    const key = pem(env.DB_SERVER_PUBLIC_KEY);
    if (/^-----BEGIN (RSA )?PUBLIC KEY-----/.test(key)) {
      try {
        const parsed = createPublicKey(key);
        if (parsed.asymmetricKeyType === 'rsa') {
          return { serverPublicKey: parsed.export({ type: 'spki', format: 'pem' }) };
        }
      } catch { /* Never echo malformed secrets in startup logs. */ }
    }
    throw new Error('DB_SERVER_PUBLIC_KEY must contain the trusted MySQL RSA public key in PEM format.');
  }
  return {};
}

export function createPool(env = process.env, reuseSession = false) {
  for (const key of ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD']) {
    if (!env[key]) throw new Error(`${key} must be configured; no file-storage fallback is allowed.`);
  }
  const options = { host: env.DB_HOST, port: Number(env.DB_PORT || 3306), database: env.DB_NAME,
    user: env.DB_USER, password: env.DB_PASSWORD, charset: 'utf8mb4', timezone: 'Z',
    connectionLimit: reuseSession ? 1 : 10, queueLimit: reuseSession ? 100 : 0, multipleStatements: false,
    ...connectionSecurity(env) };
  // Enable provider-compatible TLS only when explicitly configured.
  return mysql.createPool(options);
}

export async function createSchema(db) {
  const sql = await fs.readFile(new URL('../../sql/schema.sql', import.meta.url), 'utf8');
  for (const statement of sql.split(';').filter(s => s.trim())) await db.query(statement);
  await ensurePopularColumn(db);
}

// Additive update. For the resumed hosted DB, invoked only after checking its Kuwait migration marker.
export async function ensurePopularColumn(db) {
  const [columns] = await db.query("SHOW COLUMNS FROM services LIKE 'popular'");
  if (!columns.length) {
    try { await db.query("ALTER TABLE services ADD COLUMN popular TINYINT(1) NOT NULL DEFAULT 0"); }
    catch (error) { if (error.code !== "ER_DUP_FIELDNAME") throw error; }
  }
}

export async function transaction(pool, fn) {
  const db = await pool.getConnection();
  try { await db.beginTransaction(); const out = await fn(db); await db.commit(); return out; }
  catch (error) { await db.rollback(); throw error; }
  finally { db.release(); }
}

const columns = { icon: 'icon', accent: 'accent', typeEn: 'type_en', typeAr: 'type_ar',
  nameEn: 'name_en', nameAr: 'name_ar', descriptionEn: 'description_en', descriptionAr: 'description_ar',
  imageUrl: 'image_url', sortOrder: 'sort_order' };
export function serviceFromRow(row) {
  const result = { id: row.id };
  for (const [key, column] of Object.entries(columns)) result[key] = row[column];
  return { ...result, prices: { month: Number(row.price_month), year: Number(row.price_year) },
    outOfStock: Boolean(row.out_of_stock), popular: Boolean(row.popular), offerType: row.offer_type,
    offerExpiresAt: row.offer_expires_at ? new Date(row.offer_expires_at).toISOString() : null,
    hasCustomImage: Boolean(row.image_url || row.image_blob),
    imageSrc: row.image_blob ? `data:${row.image_blob[0] === 0x89 ? 'image/png' : row.image_blob[0] === 0x47 ? 'image/gif' : row.image_blob[0] === 0x52 ? 'image/webp' : 'image/jpeg'};base64,${row.image_blob.toString('base64')}` : null };
}
export async function listServices(db) {
  const [rows] = await db.query('SELECT * FROM services ORDER BY sort_order, name_en');
  return rows.map(serviceFromRow);
}
export async function getService(db, id) {
  const [rows] = await db.execute('SELECT * FROM services WHERE id = ?', [id]);
  return rows[0] ? serviceFromRow(rows[0]) : null;
}
function bad(message) { const error = new Error(message); error.status = 400; throw error; }
export function validateService(input, current = {}) {
  const out = { icon: '✨', accent: '#38bdf8', typeEn: 'Shared / Private', typeAr: 'مشترك / خاص',
    descriptionEn: '', descriptionAr: '', imageUrl: null, sortOrder: 0, ...current };
  for (const key of Object.keys(columns)) if (input[key] !== undefined) out[key] = input[key];
  out.nameEn = String(out.nameEn || '').trim();
  if (!out.nameEn || out.nameEn.length > 255) bad('Service name is required (maximum 255 characters).');
  out.nameAr = String(out.nameAr || out.nameEn);
  for (const key of ['nameAr', 'typeEn', 'typeAr']) if (String(out[key]).length > 255) bad(`${key} is too long.`);
  for (const key of ['month', 'year']) {
    const raw = input.prices?.[key] ?? input[key === 'month' ? 'priceMonth' : 'priceYear'] ?? current.prices?.[key];
    if (raw === undefined || raw === '' || !Number.isFinite(Number(raw)) || Number(raw) < 0 || Number(raw) > 9999999.999) bad('Both prices must be valid non-negative amounts.');
    out.prices = { ...out.prices, [key]: Math.round(Number(raw) * 1000) / 1000 };
  }
  const flag = input.outOfStock ?? input.out_of_stock;
  out.outOfStock = flag === undefined ? (out.prices.month === 0 || out.prices.year === 0) : [true, 1, '1', 'true'].includes(flag);

  try { out.popular = normalizePopular(input.popular, current.popular); Object.assign(out, normalizeOfferFields(input, current.offerType ? current : null)); }
  catch (error) { bad(error.message); }
  if (!Number.isInteger(Number(out.sortOrder))) bad('Invalid sort order.');
  if (out.imageUrl && !/^(\/|https?:\/\/)/.test(out.imageUrl)) bad('Invalid image URL.');
  return out;
}
export async function saveService(db, id, input, current = null, imageBlob) {
  const s = validateService(input, current || {});
  const fields = Object.values(columns).concat(['price_month', 'price_year', 'out_of_stock', 'popular', 'offer_type', 'offer_expires_at']);
  const values = Object.keys(columns).map(k => s[k]);
  values.push(s.prices.month, s.prices.year, Number(s.outOfStock), Number(s.popular), s.offerType,
    s.offerExpiresAt ? new Date(s.offerExpiresAt) : null);
  if (imageBlob === undefined && current && input.imageUrl !== undefined && input.imageUrl !== current.imageUrl) imageBlob = null;
  if (imageBlob !== undefined) { fields.push('image_blob'); values.push(imageBlob); }
  if (current) await db.execute(`UPDATE services SET ${fields.map(k => `${k}=?`).join(',')} WHERE id=?`, [...values, id]);
  else await db.execute(`INSERT INTO services (id,${fields.join(',')}) VALUES (${[id, ...values].map(() => '?').join(',')})`, [id, ...values]);
  return getService(db, id);
}
export async function getSettings(db) {
  const [rows] = await db.query("SELECT `key`, value FROM settings WHERE `key` NOT LIKE 'designAsset:%'");
  const settings = structuredClone(DEFAULT_SETTINGS);
  for (const row of rows) if (Object.hasOwn(settings, row.key)) {
    try { settings[row.key] = JSON.parse(row.value); } catch { settings[row.key] = row.value; }
  }
  settings.seasonal = normalizeSeasonalSettings(settings.seasonal);
  settings.buttonHover = normalizeButtonHover(settings.buttonHover);
  settings.websiteTheme = normalizeWebsiteTheme(settings.websiteTheme);
  settings.websiteDesign = normalizeWebsiteDesign(settings.websiteDesign);
  for (const key of ['cardTheme', 'footerTheme']) settings[key] = normalizeThemeSettings(key, settings[key]);
  return settings;
}
export function validateSettings(input) {
  const out = {};
  for (const key of Object.keys(DEFAULT_SETTINGS)) if (input[key] !== undefined) out[key] = input[key];
  if (out.websiteDesign !== undefined && !isWebsiteDesign(out.websiteDesign)) bad("Invalid advanced website design settings.");
  if (out.websiteDesign !== undefined) out.websiteDesign=normalizeWebsiteDesign(out.websiteDesign);
  if (out.websiteTheme !== undefined && !isWebsiteTheme(out.websiteTheme)) bad("Invalid website theme settings.");
  if (out.buttonHover !== undefined && !isButtonHover(out.buttonHover)) bad("Invalid button hover effect.");
  if (out.seasonal !== undefined) {
    if (!isSeasonalSettings(out.seasonal)) bad('Invalid seasonal settings: choose a season, animation ON/OFF, speed, size and density.');
    out.seasonal = normalizeSeasonalSettings(out.seasonal);
  }
  for (const key of ['cardTheme', 'footerTheme']) {
    if (out[key] !== undefined && !isThemeSettings(key, out[key])) bad('Invalid ' + key + ' settings.');
  }
  if (out.complaintEmail !== undefined && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(out.complaintEmail)) bad('Invalid email address.');
  if (out.whatsappNumbers !== undefined) {
    if (!Array.isArray(out.whatsappNumbers)) bad('WhatsApp numbers must be a list.');
    out.whatsappNumbers = out.whatsappNumbers.map(n => String(n).replace(/\D/g, '')).filter(Boolean);
    if (!out.whatsappNumbers.length) bad('At least one WhatsApp number is required.');
  }
  for (const key of ['aboutEn', 'aboutAr', 'ownersEn', 'ownersAr']) if (out[key] !== undefined && typeof out[key] !== 'string') bad(`Invalid ${key}.`);
  if (out.socialLinks !== undefined) {
    if (!out.socialLinks || typeof out.socialLinks !== 'object' || Array.isArray(out.socialLinks)) bad('Invalid social links.');
    const links = {};
    for (const key of Object.keys(DEFAULT_SETTINGS.socialLinks)) if (out.socialLinks[key] !== undefined) {
      const url = String(out.socialLinks[key]).trim();
      if (url && !/^https?:\/\//i.test(url)) bad('Social links must use http or https.');
      links[key] = url;
    }
    out.socialLinks = links;
  }
  return out;
}
export async function putSettings(db, input) {
  const patch = validateSettings(input);
  // Older clients or exports must not reset newer settings that they omit.
  if (patch.seasonal && (input.seasonal.size === undefined || input.seasonal.density === undefined)) {
    const current = (await getSettings(db)).seasonal;
    if (input.seasonal.size === undefined) patch.seasonal.size = current.size;
    if (input.seasonal.density === undefined) patch.seasonal.density = current.density;
  }
  if (patch.socialLinks) patch.socialLinks = { ...(await getSettings(db)).socialLinks, ...patch.socialLinks };
  for (const key of ['cardTheme', 'footerTheme']) {
    if (patch[key] !== undefined) patch[key] = normalizeThemeSettings(key, patch[key], (await getSettings(db))[key]);
  }
  if (patch.websiteTheme !== undefined) patch.websiteTheme = normalizeWebsiteTheme(patch.websiteTheme, (await getSettings(db)).websiteTheme);
  for (const [key, value] of Object.entries(patch)) await db.execute(
    'INSERT INTO settings (`key`,value) VALUES (?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)', [key, JSON.stringify(value)]);
  return getSettings(db);
}
