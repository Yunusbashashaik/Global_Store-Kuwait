import { publicWebsiteDesign } from "../../../shared/websiteDesign.js";
import { registerDesignAssetRoutes } from "./designAssets.js";
import { managedSession, displayCache } from './continuity.js';
import { migrateOnce } from './migrate.js';
import express from 'express';
import cors from 'cors';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs/promises';
import { randomUUID, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { normalizeWebsiteTheme } from '../../../shared/websiteTheme.js';
import { createPool, createSchema, ensurePopularColumn, transaction, listServices, serviceFromRow, getService, saveService, getSettings, putSettings, validateService, validateSettings } from './store.js';
import { verifyPassword, hashPassword } from './auth.js';
import { isExpiredOffer } from '../../../shared/offers.js';
import { translateEnglishToArabic } from '../services/translate.js';
import { sendComplaintEmail } from '../services/mail.js';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
const fail = (status, message) => { const e = new Error(message); e.status = status; throw e; };

// Import is explicit and transactional. Startup NEVER imports repository defaults or backups.
export async function importState(pool, snapshot, restorePreview = false) {
  if (!snapshot || !Array.isArray(snapshot.services) || !snapshot.settings || typeof snapshot.settings !== 'object') fail(400, 'Expected an exported catalog containing services and settings.');
  validateSettings(snapshot.settings);
  const ids = new Set();
  for (const service of snapshot.services) {
    if (!service.imageBase64 && typeof service.imageData === 'string') service.imageBase64 = service.imageData.split(',').pop();
    if (typeof service.id !== 'string' || !/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,99}$/.test(service.id) || ids.has(service.id)) fail(400, 'Invalid or duplicate service ID.');
    ids.add(service.id); validateService(service);
    if (service.imageBase64 && Buffer.byteLength(service.imageBase64, 'base64') > 5 * 1024 * 1024) fail(400, 'Image exceeds 5 MB.');
  }
  await transaction(pool, async db => {
    if (restorePreview) {
      if (!snapshot.services.length) fail(400, 'Choose a non-empty Kuwait backup.');
      const [flags] = await db.execute('SELECT value FROM settings WHERE `key`=? FOR UPDATE', ['kuwaitMigrated']);
      if (flags[0]?.value !== 'awaitingRestore') fail(409, 'Preview restore already completed.');
      const [[row]] = await db.query('SELECT COUNT(*) AS n FROM services');
      if (Number(row.n) !== 0) fail(409, 'Preview restore requires an empty catalog.');
      await db.execute('UPDATE settings SET value=? WHERE `key`=?', ['true', 'kuwaitMigrated']);
    } else {
      await db.query('DELETE FROM services');
    }
    for (const service of snapshot.services) await saveService(db, service.id, service, null,
      service.imageBase64 ? Buffer.from(service.imageBase64, 'base64') : null);
    await putSettings(db, snapshot.settings);
    await db.execute('INSERT INTO settings (`key`,value) VALUES (?,?) ON DUPLICATE KEY UPDATE value=VALUES(value)', ['catalogSeeded', 'true']);
  });
}

export async function createApp(pool, dataDir, restorePreview = false) {
  if (!dataDir || !path.isAbsolute(dataDir)) throw new Error('DATA_DIR must be an absolute persistent storage path.');
  const relative = path.relative(root, dataDir);
  if (!relative.startsWith('..') && !path.isAbsolute(relative)) throw new Error('DATA_DIR must be outside the deployed project.');
  const uploads = path.join(dataDir, 'uploads', 'services');
  const screenshots = path.join(dataDir, 'complaints');
  await fs.mkdir(uploads, { recursive: true }); await fs.mkdir(screenshots, { recursive: true });
  const app = express();
  app.set('trust proxy', 1);
  app.use(cors({ origin: true })); app.use(express.json({ limit: '50mb' })); app.use(express.urlencoded({ extended: true }));
  app.use('/api', (_req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (/^image\/(jpeg|png|webp|gif)$/.test(file.mimetype)) return cb(null, true);
      const error = new Error('Upload a JPG, PNG, WEBP or GIF image.'); error.status = 400; cb(error);
    } });
  const complaintUpload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 },
    fileFilter: (_req, file, cb) => {
      if (/^image\/(jpeg|png|webp|gif|heic|heif|bmp)$/.test(file.mimetype)) return cb(null, true);
      const error = new Error('Upload an image screenshot.'); error.status = 400; cb(error);
    } });
  const sessions = new Map();
  const attempts = new Map();
  const cleanup = setInterval(() => {
    for (const [key, session] of sessions) if (session.expires < Date.now()) sessions.delete(key);
    for (const [key, attempt] of attempts) if (attempt.until < Date.now()) attempts.delete(key);
  }, 60000); cleanup.unref();
  app.locals.cleanup = () => clearInterval(cleanup);
  const auth = wrap(async (req, _res, next) => {
    const session = sessions.get(String(req.headers.authorization || '').replace(/^Bearer /, ''));
    if (!session || session.expires < Date.now()) fail(401, 'Please sign in again.');
    const [rows] = await pool.execute('SELECT id FROM admin_users WHERE id=? AND is_active=1', [session.id]);
    if (!rows.length) fail(401, 'Account disabled.');
    next();
  });
  app.get('/api/health', wrap(async (_req, res) => { await pool.query('SELECT 1'); res.json({ ok: true, dbEngine: 'mysql', automaticCatalogSync: false }); }));
  app.post('/api/admin/login', wrap(async (req, res) => {
    const key = req.ip;
    const attempt = attempts.get(key);
    if (attempt && attempt.until > Date.now() && attempt.count >= 20) fail(429, 'Too many login attempts. Try again in 15 minutes.');
    attempts.set(key, { count: (attempt && attempt.until > Date.now() ? attempt.count : 0) + 1, until: Date.now() + 900000 });
    const { username, password } = req.body || {};
    if (typeof username !== 'string' || username.length > 100) fail(401, 'Invalid username or password.');
    const [rows] = await pool.execute('SELECT * FROM admin_users WHERE username=? AND is_active=1', [username]);
    if (!rows.length || !await verifyPassword(password, rows[0].password_hash)) fail(401, 'Invalid username or password.');
    const token = randomBytes(32).toString('hex');
    sessions.set(token, { id: rows[0].id, expires: Date.now() + 12 * 60 * 60 * 1000 }); attempts.delete(key);
    res.json({ token });
  }));
  app.use('/api/admin', auth);
  if (restorePreview) app.use('/api', (req, res, next) => {
    if (['GET','HEAD','OPTIONS'].includes(req.method) ||
        (req.method === 'POST' && req.path === '/admin/catalog-backup')) return next();
    res.status(409).json({ error: 'Preview setup only allows a one-time catalog restore.' });
  });
  registerDesignAssetRoutes(app,pool);
  app.get('/api/admin/me', (_req, res) => res.json({ ok: true, role: 'admin' }));
  // Public catalog metadata only: fetch uploaded images separately through the existing image endpoint.
  const cache = restorePreview ? null : displayCache(dataDir, process.env.DB_NAME || 'local');
  const publicServices = async () => {
    const [rows] = await pool.query('SELECT id, icon, accent, type_en, type_ar, name_en, name_ar, description_en, description_ar, image_url, sort_order, price_month, price_year, out_of_stock, popular, offer_type, offer_expires_at, image_blob IS NOT NULL AS has_blob FROM services ORDER BY sort_order, name_en');
    const services = rows.map(row => ({
      ...serviceFromRow(row),
      hasCustomImage: Boolean(row.image_url || row.has_blob),
      imageSrc: row.has_blob ? '/api/services/' + encodeURIComponent(row.id) + '/image' : null
    })).filter(s => !isExpiredOffer(s));
    await cache?.save(services);
    return services;
  };
  app.locals.refreshCatalog = publicServices;
  app.get('/api/services', wrap(async (_req, res) => res.json({ services: await publicServices() })));
  app.get('/api/admin/services', wrap(async (_req, res) => res.json({ services: await listServices(pool) })));
  app.get('/api/settings', wrap(async (_req, res) => { const settings=await getSettings(pool);res.json({settings:{...settings,websiteDesign:publicWebsiteDesign(settings.websiteDesign)}}); }));
  app.get('/api/admin/settings', wrap(async (_req, res) => res.json({ settings: { ...await getSettings(pool), complaintManagement: true } })));
  app.put('/api/admin/settings', wrap(async (req, res) => res.json({ settings: { ...await transaction(pool, db => putSettings(db, req.body)), complaintManagement: true } })));
  const refreshAfterWrite = async () => {
    if (cache) await publicServices().catch(() => cache.invalidate());
  };
  const save = create => wrap(async (req, res) => {
    let uploadedPath;
    try {
      const id = create ? `service-${randomUUID()}` : req.params.id;
      const current = create ? null : await getService(pool, id);
      if (!create && !current) fail(404, 'Service not found.');
      const input = { ...req.body };
      if (create) { const [rows] = await pool.query('SELECT COALESCE(MIN(sort_order),0)-1 AS n FROM services'); input.sortOrder = rows[0].n; }
      if (req.file) {
        const ext = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp', 'image/gif': '.gif' }[req.file.mimetype];
        const name = randomUUID() + ext;
        input.imageUrl = `/api/uploads/services/${name}`; uploadedPath = path.join(uploads, name);
        await fs.writeFile(uploadedPath, req.file.buffer);
      }
      const service = await saveService(pool, id, input, current, req.file?.buffer);
      await refreshAfterWrite();
      res.status(create ? 201 : 200).json({ service });
    } catch (error) { if (uploadedPath) await fs.rm(uploadedPath, { force: true }); throw error; }
  });
  app.post('/api/admin/services', upload.single('image'), save(true));
  app.put('/api/admin/services/:id', upload.single('image'), save(false));
  app.delete('/api/admin/services/:id', wrap(async (req, res) => {
    const [result] = await pool.execute('DELETE FROM services WHERE id=?', [req.params.id]);
    if (!result.affectedRows) fail(404, 'Service not found.');
    await refreshAfterWrite();
    res.json({ ok: true, id: req.params.id });
  }));
  function sendImage(res, bytes) {
    const mime = bytes[0] === 0x89 ? 'image/png' : bytes[0] === 0x47 ? 'image/gif' : bytes[0] === 0x52 ? 'image/webp' : 'image/jpeg';
    res.type(mime).send(bytes);
  }
  app.get('/api/services/:id/image', wrap(async (req, res) => {
    const [rows] = await pool.execute('SELECT image_blob FROM services WHERE id=?', [req.params.id]);
    if (!rows[0]?.image_blob) fail(404, 'Image not found.');
    // Revalidate public artwork with Express ETags so admin replacements appear immediately.
    res.set('Cache-Control', 'public, no-cache');
    sendImage(res, rows[0].image_blob);
  }));

  app.get('/api/uploads/services/:name', wrap(async (req, res) => {
    const [rows] = await pool.execute('SELECT image_blob FROM services WHERE image_url=?', [`/api/uploads/services/${req.params.name}`]);
    if (!rows[0]?.image_blob) fail(404, 'Image not found.'); sendImage(res, rows[0].image_blob);
  }));
  app.post('/api/admin/translate', wrap(async (req, res) => {
    const text = String(req.body.text || '').trim(); if (!text) fail(400, 'Text is required.');
    res.json({ text: await translateEnglishToArabic(text) });
  }));
  app.post('/api/admin/catalog/sync', (_req, res) => res.status(409).json({ error: 'GitHub sync is disabled to protect saved admin changes. Use an explicit catalog import instead.' }));
  app.get(['/api/admin/state', '/api/admin/catalog-backup'], wrap(async (_req, res) => {
    const services = await listServices(pool);
    const [rows] = await pool.query('SELECT id,image_blob FROM services');
    const blobs = new Map(rows.map(r => [r.id, r.image_blob]));
    for (const service of services) { delete service.imageSrc; service.imageBase64 = blobs.get(service.id)?.toString('base64'); }
    res.attachment('admin-state.json').json({ version: 1, savedAt: new Date().toISOString(), services, settings: await getSettings(pool) });
  }));
  const backup = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });
  app.post('/api/admin/catalog-backup', backup.single('snapshot'), wrap(async (req, res) => {
    let snapshot;
    try { snapshot = JSON.parse(req.file.buffer.toString('utf8')); }
    catch { fail(400, 'Choose an exported Kuwait catalog JSON file.'); }
    await importState(pool, snapshot, restorePreview);
    await refreshAfterWrite();
    res.json({ ok: true, services: snapshot.services.length });
  }));
  app.post('/api/admin/state', wrap(async (req, res) => { await importState(pool, req.body); await refreshAfterWrite(); res.json({ ok: true, services: req.body.services.length, savedAt: new Date().toISOString() }); }));
  app.post('/api/complaints', complaintUpload.single('screenshot'), wrap(async (req, res) => {
    const ticket = { id: `GS-${randomUUID()}` };
    for (const key of ['fullName', 'phone', 'subject', 'details']) {
      ticket[key] = String(req.body[key] || '').trim(); if (!ticket[key]) fail(400, `${key} is required.`);
    }
    if (ticket.fullName.length > 255 || ticket.phone.length > 30 || ticket.subject.length > 255) fail(400, 'Complaint fields are too long.');
    if (!req.file) fail(400, 'An image screenshot is required.');
    const name = randomUUID(); const file = path.join(screenshots, name);
    await fs.writeFile(file, req.file.buffer);
    try { await pool.execute('INSERT INTO complaints (id,full_name,phone,subject,details,screenshot_path,original_filename) VALUES (?,?,?,?,?,?,?)',
      [ticket.id, ticket.fullName, ticket.phone, ticket.subject, ticket.details, name, req.file.originalname.slice(0,255)]); }
    catch (error) { await fs.rm(file, { force: true }); throw error; }
    let emailSent = false;
    try { const result = await sendComplaintEmail(ticket, file, (await getSettings(pool)).complaintEmail); emailSent = result.mode === 'smtp'; }
    catch { console.error('Complaint saved; email delivery failed for', ticket.id); }
    res.json({ success: true, ticketId: ticket.id, emailSent });
  }));
  app.get('/api/admin/complaints', wrap(async (req, res) => {
    const offset = Math.max(0, Number.parseInt(req.query.offset, 10) || 0);
    const [rows] = await pool.query('SELECT * FROM complaints ORDER BY created_at DESC LIMIT 50 OFFSET ?', [offset]);
    res.json({ complaints: rows, nextOffset: rows.length === 50 ? offset + 50 : null });
  }));
  app.put('/api/admin/complaints/:id', wrap(async (req, res) => {
    const { status, adminNote = '' } = req.body;
    if (!['open', 'in_progress', 'resolved'].includes(status) || typeof adminNote !== 'string') fail(400, 'Invalid complaint update.');
    const [result] = await pool.execute('UPDATE complaints SET status=?,admin_note=?,resolved_at=? WHERE id=?',
      [status, adminNote, status === 'resolved' ? new Date() : null, req.params.id]);
    if (!result.affectedRows) fail(404, 'Complaint not found.'); res.json({ ok: true });
  }));
  app.get('/api/admin/complaints/:id/screenshot', wrap(async (req, res) => {
    const [rows] = await pool.execute('SELECT screenshot_path FROM complaints WHERE id=?', [req.params.id]);
    if (!rows[0]?.screenshot_path) fail(404, 'Screenshot not found.');
    const bytes = await fs.readFile(path.join(screenshots, path.basename(rows[0].screenshot_path)));
    if (bytes.toString('ascii', 4, 8) === 'ftyp') return res.type('image/heif').send(bytes);
    if (bytes.toString('ascii', 0, 2) === 'BM') return res.type('image/bmp').send(bytes);
    sendImage(res, bytes);
  }));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'API route not found.' }));
  const dist = path.join(root, 'client/dist');
  const sendPage = wrap(async (req, res) => {
    let html = await fs.readFile(path.join(dist, 'index.html'), 'utf8');
    if (/^\/complaint\/?$/.test(req.path)) {
      html = html.replaceAll('https://globalstorekw.com/"', 'https://globalstorekw.com/complaint"')
        .replace(/<title>.*?<\/title>/, '<title>Submit a Complaint — Global Store Kuwait</title>')
        .replace(/<meta name="description"[^>]*>/, '<meta name="description" content="Contact Global Store Kuwait about an issue with your subscription." />')
        .replace(/<link rel="preload" as="image"[^>]*>/g, '');
      return res.set('Cache-Control', 'no-store').type('html').send(html);
    }
    let theme = null;
    try { theme = normalizeWebsiteTheme((await getSettings(pool)).websiteTheme); } catch { /* last known settings remain in the browser */ }
    if ((theme && theme.theme !== 'original') || req.query.websiteThemePreview) html = html.replace(/<link rel="preload" as="image"[^>]*>/g, '');
    let catalog = null;
    try { catalog = await publicServices(); }
    catch (error) {
      console.error('Initial catalog unavailable:', error.code || error.name);
      if (cache && unavailable.has(error.code) && error.code !== 'KUWAIT_TARGET_INVALID') {
        catalog = await cache.read();
        if (catalog) html = html.replace('<head>', '<head><meta name="catalog-stale" content="true">');
      }
    }
    const json = JSON.stringify(catalog).replace(/</g, '\\u003c');
    const themeBootstrap = theme ? '<script type="application/json" id="initial-website-theme">' + JSON.stringify(theme).replace(/</g, '\\u003c') + '</script>' : '';
    const bootstrap = themeBootstrap + '<script type="application/json" id="initial-public-catalog">' + json + '</script>';
    res.set('Cache-Control', 'no-store').type('html').send(html.replace('<head>', () => '<head>' + bootstrap));
  });
  app.get(['/', '/index.html'], sendPage);
  app.use(express.static(dist, { index: false }));
  app.get('*', sendPage);
  const unavailable = new Set([
    'POOL_ENQUEUELIMIT', 'KUWAIT_TARGET_INVALID', 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED', 'HANDSHAKE_NO_SSL_SUPPORT', 'ER_ACCESS_DENIED_ERROR',
    'ER_CON_COUNT_ERROR', 'ER_USER_LIMIT_REACHED', 'PROTOCOL_CONNECTION_LOST', 'ECONNRESET',
    'ECONNREFUSED', 'ETIMEDOUT', 'EAI_AGAIN', 'ENOTFOUND', 'ERR_TLS_CERT_ALTNAME_INVALID',
    'DEPTH_ZERO_SELF_SIGNED_CERT', 'SELF_SIGNED_CERT_IN_CHAIN', 'HANDSHAKE_SSL_ERROR',
    'UNABLE_TO_VERIFY_LEAF_SIGNATURE', 'CERT_HAS_EXPIRED'
  ]);
  app.use((error, _req, res, _next) => {
    if (unavailable.has(error.code)) {
      console.error('Database unavailable:', error.code);
      return res.status(503).set('Retry-After', '30').json({
        error: 'The store database is temporarily unavailable. Please try again later.'
      });
    }
    const status = error.status || (error instanceof multer.MulterError ? 400 : 500);
    if (status === 500) console.error('API operation failed:', error.code || error.name);
    res.status(status).json({ error: status === 500 ? 'Unable to complete the operation. Please try again.' : error.message });
  });
  return app;
}

// GoDaddy supplies an opaque name. Never initialize over another store's tables.
export async function checkKuwaitTarget(db, name, restorePreview = false) {
  if (/(^|_)globalstorekw_db$/.test(name) ||
      (process.env.NODE_ENV === 'test' && name === 'globalstorekw_test')) return;
  if (!/^db_[a-zA-Z0-9_-]+$/.test(name)) throw new Error('Expected Kuwait hosted MySQL or globalstorekw_db.');
  const [tables] = await db.query('SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE()');
  if (!tables.length) return;
  if (tables.some(t => t.table_name === 'settings')) {
    const [flags] = await db.execute('SELECT value FROM settings WHERE `key`=?', ['kuwaitMigrated']);
    if (flags[0]?.value === 'true' || (restorePreview && flags[0]?.value === 'awaitingRestore')) return;
  }
  for (const { table_name: table } of tables) {
    if (['services','settings','complaints','admin_users'].includes(table)) {
      const [rows] = await db.query('SELECT 1 FROM `' + table + '` LIMIT 1');
      if (!rows.length) continue;
    }
    throw new Error('Hosted database is not empty and has no Kuwait migration marker. Check the attached database.');
  }
}

export async function startServer() {
  const restorePreview = process.env.KUWAIT_SETUP === 'restore-preview';
  const dir = process.env.DATA_DIR;
  // Only use the recovery path after a completed, persistent Kuwait cutover.
  // First installs and explicit migrations retain the normal bootstrap checks.
  const resumed = !restorePreview && dir && path.isAbsolute(dir) &&
    /^db_[a-zA-Z0-9_-]+$/.test(process.env.DB_NAME) &&
    await fs.readFile(path.join(dir, '.kuwait-mysql'), 'utf8').then(v => v === 'enabled', () => false);
  const native = createPool(process.env, Boolean(resumed));
  const pool = resumed ? managedSession(native, ensurePopularColumn) : native;
  try {
    const app = await createApp(pool, dir, restorePreview);
    if (resumed) {
      // Stay available to serve the last public list even during an auth outage.
      // All API operations still require a verified, live Kuwait session.
      const timer = setInterval(() => pool.heartbeat(app.locals.refreshCatalog), 30000);
      timer.unref();
      const cleanup = app.locals.cleanup;
      app.locals.cleanup = () => { clearInterval(timer); cleanup(); };
    } else {
      const lock = await pool.getConnection();
      try {
        const [locks] = await lock.execute('SELECT GET_LOCK(?, 30) AS acquired', ['global-store-kuwait-admin-bootstrap']);
        if (Number(locks[0].acquired) !== 1) throw new Error('Unable to acquire admin initialization lock.');
        await checkKuwaitTarget(lock, process.env.DB_NAME, restorePreview);
        await createSchema(lock);
        await migrateOnce(process.env.KUWAIT_SQLITE_PATH ? pool : lock, process.env.DATA_DIR, process.env.KUWAIT_SQLITE_PATH, restorePreview);
        const [rows] = await lock.query('SELECT COUNT(*) AS n FROM admin_users');
        if (!Number(rows[0].n)) {
          const username = process.env.ADMIN_USERNAME;
          if (!username || username.length > 100) throw new Error('Set ADMIN_USERNAME (maximum 100 characters).');
          const passwordHash = await hashPassword(process.env.ADMIN_PASSWORD);
          await lock.execute('INSERT INTO admin_users (username,password_hash) VALUES (?,?)', [username, passwordHash]);
        }
        await fs.writeFile(path.join(process.env.DATA_DIR, '.kuwait-mysql'), 'enabled');
      } finally {
        try { await lock.execute('SELECT RELEASE_LOCK(?)', ['global-store-kuwait-admin-bootstrap']); }
        finally { lock.release(); }
      }
    }
    if (typeof globalThis.PhusionPassenger !== 'undefined') {
      globalThis.PhusionPassenger.configure({ autoInstall: false }); app.listen('passenger');
    } else app.listen(Number(process.env.PORT) || 3001, process.env.HOST || '0.0.0.0');
    // Read-only diagnostics in hosting logs; never expose credentials or customer data.
    try {
      const [identity] = await pool.query('SELECT DATABASE() AS database_name, @@hostname AS server_hostname, @@port AS server_port, VERSION() AS server_version');
      const [tables] = await pool.query('SELECT TABLE_NAME AS table_name FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() ORDER BY TABLE_NAME');
      const [counts] = await pool.query('SELECT COUNT(*) AS service_count FROM services');
      if (resumed) await pool.heartbeat(app.locals.refreshCatalog);
      console.log('Kuwait database diagnostic:', JSON.stringify({
        configuredHost: process.env.DB_HOST,
        ...identity[0],
        tables: tables.map(row => row.table_name),
        serviceCount: Number(counts[0].service_count)
      }));
    } catch (error) {
      console.warn('Kuwait database diagnostic unavailable:', error.code || error.name);
    }
    console.log('Global Store HTTP server started in MySQL mode; automatic catalog imports disabled.');
    return app;
  } catch (error) {
    await native.end();
    // Avoid dumping certificate chains and connection details in hosting logs.
    if (error.code === 'ERR_TLS_CERT_ALTNAME_INVALID') {
      throw new Error('ERR_TLS_CERT_ALTNAME_INVALID: confirm DB_TLS_SERVERNAME with the database provider.');
    }
    if (error.code === 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED') {
      throw new Error('PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED: request the trusted MySQL caching_sha2_password public PEM from the provider for DB_SERVER_PUBLIC_KEY.');
    }
    throw error;
  }
}
