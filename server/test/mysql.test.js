import assert from 'node:assert/strict';
import { test } from 'node:test';
import { generateKeyPairSync } from 'node:crypto';
import { rootCertificates } from 'node:tls';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { createPool, createSchema, validateService, validateSettings, getSettings } from '../src/mysql/store.js';
import { createApp, importState, checkKuwaitTarget } from '../src/mysql/app.js';
import { hashPassword, verifyPassword } from '../src/mysql/auth.js';
import { seasonalParticleCount, winterSnowflakeCount } from '../../shared/seasonal.js';

test('MySQL configuration fails closed instead of falling back to JSON', () => {
  assert.throws(() => createPool({}), /DB_HOST/);
});
test('prices, Arabic content, offers and settings validate before writing', () => {
  assert.throws(() => validateService({ nameEn: 'Test', prices: { month: -1, year: 2 } }), /prices/);
  assert.throws(() => validateService({ nameEn: 'Test', prices: { month: 1, year: 2 }, offerType: 'eid' }), /expiry/);
  const s = validateService({ nameEn: 'Test', nameAr: 'اختبار', prices: { month: 1.125, year: 15 } });
  assert.equal(s.nameAr, 'اختبار'); assert.equal(s.prices.month, 1.125);
  assert.throws(() => validateSettings({ complaintEmail: 'invalid', aboutEn: 'Must not partially save' }), /email/);
  assert.throws(() => validateSettings({ socialLinks: { instagram: 'javascript:alert(1)' } }), /http/);
});
test('seasonal settings accept only complete valid admin choices', async () => {
  for (const season of ['spring', 'summer', 'autumn', 'winter']) {
    for (const speed of ['slow', 'normal', 'fast']) {
      for (const enabled of [true, false]) {
        for (const size of ['small', 'medium', 'large']) {
          for (const density of ['low', 'medium', 'high']) {
            const seasonal = { season, speed, enabled, size, density };
            assert.deepEqual(validateSettings({ seasonal }), { seasonal });
          }
        }
      }
    }
  }
  for (const seasonal of [null, {}, { enabled: 'false', season: 'winter', speed: 'slow' },
    { enabled: true, season: 'monsoon', speed: 'slow' },
    { enabled: true, season: 'winter', speed: 'turbo' },
    { enabled: true, season: 'winter', speed: 'slow', size: 'huge' },
    { enabled: true, season: 'winter', speed: 'slow', size: null },
    { enabled: true, season: 'winter', speed: 'slow', density: 'invalid' },
    { enabled: true, season: 'winter', speed: 'slow', density: null }]) {
    assert.throws(() => validateSettings({ seasonal }), /Invalid seasonal settings/);
  }
  const db = { query: async () => [[]] };
  assert.deepEqual((await getSettings(db)).seasonal, { enabled: false, season: 'winter', speed: 'normal', size: 'small', density: 'medium' });
  const legacy = { enabled: true, season: 'autumn', speed: 'fast' };
  const oldDb = { query: async () => [[{ key: 'seasonal', value: JSON.stringify(legacy) }]] };
  assert.deepEqual((await getSettings(oldDb)).seasonal, { ...legacy, size: 'small', density: 'medium' });
  assert.deepEqual(validateSettings({ seasonal: legacy }), { seasonal: { ...legacy, size: 'small', density: 'medium' } });
});

test('density increases particles for every season and winter maintains a mixed snowfall', () => {
  for (const baseCount of [32, 45, 26, 78]) {
    const low = seasonalParticleCount(baseCount, 1332, 'low');
    const medium = seasonalParticleCount(baseCount, 1332, 'medium');
    const high = seasonalParticleCount(baseCount, 1332, 'high');
    assert.equal(low, baseCount);
    assert.ok(low < medium && medium < high);
    assert.ok(seasonalParticleCount(baseCount, 390, 'high') < high);
    for (const count of [low, medium, high, 10, 18]) {
      const flakes = winterSnowflakeCount(count);
      assert.ok(Math.abs(flakes - count * 0.2) <= 0.5);
      assert.ok(flakes > 0 && flakes < count);
    }
  }
});

test('seasonal API requires admin authentication and persists complete settings using the existing row', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'premium-seasonal-'));
  const rows = new Map();
  const hash = await hashPassword('test-only-password-123');
  const db = {
    query: async (sql) => {
      assert.match(sql, /SELECT .key., value FROM settings/);
      return [[...rows].map(([key, value]) => ({ key, value }))];
    },
    execute: async (sql, args) => {
      if (sql.startsWith('SELECT * FROM admin_users')) return [[{ id: 1, password_hash: hash }]];
      if (sql.startsWith('SELECT id FROM admin_users')) return [[{ id: 1 }]];
      assert.match(sql, /INSERT INTO settings/);
      rows.set(args[0], args[1]);
      return [{ affectedRows: 1 }];
    },
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
  };
  const pool = { ...db, getConnection: async () => db };
  let app;
  try {
    app = await createApp(pool, dir);
    const seasonal = { enabled: true, season: 'spring', speed: 'slow', size: 'large', density: 'high' };
    await request(app).put('/api/admin/settings').send({ seasonal }).expect(401);
    assert.equal(rows.size, 0);
    const login = await request(app).post('/api/admin/login').send({ username: 'testadmin', password: 'test-only-password-123' }).expect(200);
    const auth = { Authorization: `Bearer ${login.body.token}` };
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal }).expect(200);
    assert.deepEqual(JSON.parse(rows.get('seasonal')), seasonal);
    assert.deepEqual((await request(app).get('/api/settings').expect(200)).body.settings.seasonal, seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, enabled: 'false' } }).expect(400);
    assert.deepEqual(JSON.parse(rows.get('seasonal')), seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, size: 'invalid' } }).expect(400);
    assert.deepEqual(JSON.parse(rows.get('seasonal')), seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, density: 'invalid' } }).expect(400);
    assert.deepEqual(JSON.parse(rows.get('seasonal')), seasonal);
    // Simulate a save from the previous UI: preserve the already-selected size and density.
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { enabled: true, season: 'spring', speed: 'slow' } }).expect(200);
    assert.deepEqual(JSON.parse(rows.get('seasonal')), seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, enabled: false } }).expect(200);
    app.locals.cleanup();
    app = await createApp(pool, dir);
    assert.deepEqual((await request(app).get('/api/settings').expect(200)).body.settings.seasonal, { ...seasonal, enabled: false });
  } finally {
    app?.locals.cleanup();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('database admin credentials are hashed and verify correctly', async () => {
  const hash = await hashPassword('test-only-password-123');
  assert.equal(await verifyPassword('test-only-password-123', hash), true);
  assert.equal(await verifyPassword('incorrect-password', hash), false);
  assert.equal(await verifyPassword('anything', 'invalid'), false);
});

test('MySQL end-to-end: edits, deletion, images, import rollback, complaint resolution and restart', { skip: process.env.TEST_MYSQL !== '1' }, async () => {
  assert.match(process.env.DB_NAME || '', /_test$/, 'Integration test must use a disposable database ending in _test.');
  const pool = createPool();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'premium-mysql-'));
  let app;
  try {
    await createSchema(pool);
    for (const table of ['services', 'settings', 'complaints', 'admin_users']) await pool.query(`DELETE FROM ${table}`);
    await pool.execute('INSERT INTO admin_users (username,password_hash) VALUES (?,?)', ['testadmin', await hashPassword('test-only-password-123')]);
    app = await createApp(pool, dir);
    const login = async () => (await request(app).post('/api/admin/login').send({ username: 'testadmin', password: 'test-only-password-123' }).expect(200)).body.token;
    const token = await login(); const auth = { Authorization: `Bearer ${token}` };
    await request(app).put('/api/admin/settings').send({ aboutEn: 'Unauthorized' }).expect(401);
    const seasonal = { enabled: true, season: 'autumn', speed: 'slow', size: 'medium', density: 'high' };
    await request(app).put('/api/admin/settings').send({ seasonal }).expect(401);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal }).expect(200);
    assert.deepEqual((await request(app).get('/api/settings')).body.settings.seasonal, seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, speed: 'invalid' } }).expect(400);
    assert.deepEqual((await request(app).get('/api/settings')).body.settings.seasonal, seasonal);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal: { ...seasonal, enabled: false } }).expect(200);
    assert.equal((await request(app).get('/api/settings')).body.settings.seasonal.enabled, false);
    await request(app).put('/api/admin/settings').set(auth).send({ seasonal }).expect(200);
    const created = await request(app).post('/api/admin/services').set(auth).send({ nameEn: 'Custom', nameAr: 'اختبار', prices: { month: 7.125, year: 77 } }).expect(201);
    const id = created.body.service.id;
    await request(app).put(`/api/admin/services/${id}`).set(auth).send({ prices: { month: 11, year: 111 }, offerType: 'special', offerExpiresAt: '2099-01-01T00:00:00Z' }).expect(200);
    const png = Buffer.from('89504e470d0a1a0a00000000', 'hex');
    const uploaded = await request(app).put(`/api/admin/services/${id}`).set(auth).attach('image', png, { filename: 'image.png', contentType: 'image/png' }).expect(200);
    await request(app).get(uploaded.body.service.imageUrl).expect(200);
    // Even loss of the local image copy does not lose uploaded service artwork.
    await fs.rm(path.join(dir, 'uploads'), { recursive: true });
    await request(app).get(uploaded.body.service.imageUrl).expect('Content-Type', /image\/png/).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({ aboutEn: 'Saved text', complaintEmail: 'test@example.com', whatsappNumbers: ['+96512345678'], socialLinks: { instagram: 'https://instagram.com/test' } }).expect(200);
    await request(app).put('/api/admin/settings').set(auth).send({ aboutEn: 'Bad partial write', complaintEmail: 'invalid' }).expect(400);
    assert.equal((await getSettings(pool)).aboutEn, 'Saved text');
    await request(app).post('/api/admin/catalog/sync').set(auth).expect(409);
    const snapshot = (await request(app).get('/api/admin/state').set(auth).expect(200)).body;
    assert.equal(snapshot.services[0].prices.month, 11); assert.ok(snapshot.services[0].imageBase64);
    const backup = await request(app).get('/api/admin/catalog-backup').set(auth).expect(200);
    const legacy = structuredClone(backup.body);
    legacy.services[0].imageData = legacy.services[0].imageBase64;
    delete legacy.services[0].imageBase64;
    await request(app).post('/api/admin/catalog-backup').set(auth)
      .attach('snapshot', Buffer.from(JSON.stringify(legacy)), 'admin-state.json').expect(200);
    await request(app).get('/api/services/' + id + '/image').expect('Content-Type', /image\/png/).expect(200);
    const invalid = structuredClone(snapshot); invalid.services.push({ ...invalid.services[0] });
    await request(app).post('/api/admin/state').set(auth).send(invalid).expect(400);
    assert.equal((await request(app).get('/api/services')).body.services.length, 1);
    // Failure after DELETE and an earlier INSERT must roll the whole import back.
    const rollback = structuredClone(snapshot);
    rollback.services.push({ ...rollback.services[0], id: 'too-long', descriptionEn: 'x'.repeat(70000) });
    await assert.rejects(() => importState(pool, rollback));
    assert.equal((await request(app).get('/api/services')).body.services.length, 1);
    await request(app).post('/api/admin/state').set(auth).send(snapshot).expect(200);
    const complaint = await request(app).post('/api/complaints').field('fullName', 'Customer').field('phone', '12345').field('subject', 'Help').field('details', 'Test complaint').attach('screenshot', png, { filename: 'screen.png', contentType: 'image/png' }).expect(200);
    const ticketId = complaint.body.ticketId;
    await request(app).get(`/api/admin/complaints/${ticketId}/screenshot`).expect(401);
    await request(app).put(`/api/admin/complaints/${ticketId}`).set(auth).send({ status: 'resolved', adminNote: 'Done' }).expect(200);
    app.locals.cleanup();
    await createSchema(pool); // Simulate a redeploy: schema is idempotent and no imports run.
    app = await createApp(pool, dir);
    const freshAuth = { Authorization: `Bearer ${await login()}` };
    const live = (await request(app).get('/api/services').expect(200)).body.services;
    assert.equal(live[0].prices.month, 11); assert.equal(live[0].nameAr, 'اختبار');
    assert.equal((await request(app).get('/api/settings')).body.settings.aboutEn, 'Saved text');
    assert.deepEqual((await request(app).get('/api/settings')).body.settings.seasonal, seasonal);
    const complaints = (await request(app).get('/api/admin/complaints').set(freshAuth).expect(200)).body.complaints;
    assert.equal(complaints[0].status, 'resolved'); assert.equal(complaints[0].admin_note, 'Done');
    await request(app).get(`/api/admin/complaints/${ticketId}/screenshot`).set(freshAuth).expect(200);
    await request(app).delete(`/api/admin/services/${id}`).set(freshAuth).expect(200);
    app.locals.cleanup(); app = await createApp(pool, dir);
    assert.deepEqual((await request(app).get('/api/services')).body.services, []);
  } finally { app?.locals.cleanup(); await pool.end(); await fs.rm(dir, { recursive: true, force: true }); }
});

test('Kuwait SQLite cutover preserves pricing, artwork and complaints, then skips reimport', { skip: process.env.TEST_MYSQL !== '1' }, async () => {
  assert.match(process.env.DB_NAME || '', /_test$/);
  const { DatabaseSync } = await import('node:sqlite');
  const { migrateOnce } = await import('../src/mysql/migrate.js');
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kuwait-import-'));
  const source = path.join(dir, 'globalstore.db');
  const old = new DatabaseSync(source);
  const pool = createPool();
  try {
    await createSchema(pool);
    for (const table of ['services', 'settings', 'complaints']) await pool.query('DELETE FROM ' + table);
    await fs.mkdir(path.join(dir, 'uploads'));
    await fs.mkdir(path.join(dir, 'complaints'));
    await fs.writeFile(path.join(dir, 'uploads', 'example.jpg'), 'fixture');
    old.exec(`
      CREATE TABLE services AS SELECT 'vpn' id, 'VPN' name_en, 'اختبار' name_ar, 1.125 price_month, 10 price_year,
        1 sort_order, 'anBn' image_data, '/service-images/vpn.jpg' image_url, 'VPN' type_en, 'VPN' type_ar,
        '✨' icon, '#333' accent, '' description_en, '' description_ar;
      CREATE TABLE settings AS SELECT 'ownersEn' key, 'Test Owner' value;
      CREATE TABLE complaints AS SELECT 'GS-1' id, 'Tester' full_name, '111' phone, 'Help' subject, 'Issue' details,
        '/old/uploads/example.jpg' screenshot_path, 'example.jpg' original_filename, '2026-01-09 10:00:00' created_at;
    `);
    old.close();
    await migrateOnce(pool, dir, source);
    const [[product]] = await pool.query('SELECT * FROM services');
    assert.equal(Number(product.price_month), 1.125);
    assert.equal(product.image_blob.toString(), 'jpg');
    assert.equal((await getSettings(pool)).ownersEn, 'Test Owner');
    const [[ticket]] = await pool.query('SELECT * FROM complaints');
    assert.equal(await fs.readFile(path.join(dir,'complaints',ticket.screenshot_path),'utf8'), 'fixture');
    await pool.query("UPDATE settings SET value='Edited' WHERE `key`='ownersEn'");
    await pool.query('DELETE FROM services');
    await migrateOnce(pool, dir, source);
    assert.equal((await getSettings(pool)).ownersEn, 'Edited');
    assert.deepEqual((await pool.query('SELECT * FROM services'))[0], []);
  } finally {
    await pool.end();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('Kuwait accepts injected names only for vacant or already migrated hosted databases', async () => {
  const db = {
    query: async () => [[]],
    execute: async () => [[]],
  };
  await checkKuwaitTarget(db, 'db_hosted123');
  await checkKuwaitTarget(db, 'prefix_globalstorekw_db');
  await assert.rejects(checkKuwaitTarget(db, 'premiumstoreqar_db'));
  db.query = async () => [[{ table_name: 'settings' }]];
  await assert.rejects(checkKuwaitTarget(db, 'db_hosted123'), /not empty/);
  db.execute = async () => [[{ value: 'true' }]];
  await checkKuwaitTarget(db, 'db_hosted123');
});

test('Preview restore needs explicit opt-in, an empty target and a completed import before cutover', async () => {
  const { migrateOnce } = await import('../src/mysql/migrate.js');
  let records = 1, flag;
  const pool = {
    query: async sql => sql.includes('AS records') ? [[{ records }]] : [flag ? [{ value: flag }] : []],
    execute: async (_sql, values) => { flag = values[1]; },
  };
  await assert.rejects(migrateOnce(pool, '', ''), /KUWAIT_SQLITE_PATH/);
  await assert.rejects(migrateOnce(pool, '', '', true), /existing Kuwait data/);
  records = 0;
  await migrateOnce(pool, '', '', true);
  assert.equal(flag, 'awaitingRestore');
  await migrateOnce(pool, '', '', true);
  await assert.rejects(migrateOnce(pool, '', ''), /Finish/);
  flag = 'true';
  await migrateOnce(pool, '', '');
});

test('Preview rejects empty imports, duplicate imports and unauthenticated uploads', async () => {
  let rollbacks = 0;
  const db = {
    beginTransaction() {}, rollback() { rollbacks++; }, release() {},
    execute: async () => [[{ value: 'true' }]],
  };
  const pool = { getConnection: async () => db };
  await assert.rejects(importState(pool, { services: [], settings: {} }, true), /non-empty/);
  const service = { id: 'test', nameEn: 'Test', prices: { month: 1, year: 10 } };
  await assert.rejects(importState(pool, { services: [service], settings: {} }, true), /already completed/);
  assert.equal(rollbacks, 2);
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kw-preview-'));
  const app = await createApp(pool, dir, true);
  try {
    await request(app).post('/api/admin/catalog-backup').expect(401);
    await request(app).post('/api/complaints').expect(409);
  } finally {
    app.locals.cleanup();
    await fs.rm(dir, { recursive: true, force: true });
  }
});

test('MySQL keeps retrieval disabled and accepts a trusted GoDaddy public key', async () => {
  const env = { DB_HOST: 'db.example.org', DB_USER: 'test', DB_PASSWORD: 'fixture', DB_NAME: 'globalstorekw_test' };
  const { publicKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  const key = publicKey.export({ type: 'spki', format: 'pem' });
  for (const options of [{}, { DB_SERVER_PUBLIC_KEY: key }, { DB_SERVER_PUBLIC_KEY: key.replaceAll('\n', '\\n') }]) {
    const pool = createPool({ ...env, ...options });
    const config = pool.pool.config.connectionConfig;
    assert.ok(!config.ssl);
    assert.ok(!config.allowPublicKeyRetrieval);
    assert.equal(config.serverPublicKey, options.DB_SERVER_PUBLIC_KEY ? key : undefined);
    await pool.end();
  }
  assert.throws(() => createPool({ ...env, DB_SERVER_PUBLIC_KEY: 'invalid' }), /DB_SERVER_PUBLIC_KEY/);
});

test('MySQL verifies TLS identity and never downgrades on invalid CA configuration', async () => {
  const env = { DB_HOST: 'db.example.org', DB_USER: 'test', DB_PASSWORD: 'fixture', DB_NAME: 'globalstorekw_test' };
  for (const options of [{ DB_SSL: 'true' }, { DB_SSL_CA: rootCertificates[0] }]) {
    const pool = createPool({ ...env, ...options });
    const config = pool.pool.config.connectionConfig;
    assert.equal(config.ssl.rejectUnauthorized, true);
    assert.equal(config.ssl.verifyIdentity, true);
    assert.equal(config.ssl.ca, options.DB_SSL_CA);
    assert.ok(!config.allowPublicKeyRetrieval);
    await pool.end();
  }
  assert.throws(() => createPool({ ...env, DB_SSL_CA: 'invalid' }), /DB_SSL_CA/);
});

test('managed connections use native pooling and only an explicit trusted name enables SNI', async () => {
  const env = { DB_HOST: '127.0.0.1', DB_USER: 'test', DB_PASSWORD: 'fixture', DB_NAME: 'fixture_test' };
  const pool = createPool(env);
  assert.ok(!pool.pool.config.connectionConfig.ssl);
  assert.ok(!pool.pool.config.connectionConfig.allowPublicKeyRetrieval);
  assert.equal(Object.hasOwn(pool, 'getConnection'), false);
  await pool.end();
  for (const name of ['*.example.org', '127.0.0.1', 'ftp://example.org']) {
    assert.throws(() => createPool({ ...env, DB_TLS_SERVERNAME: name }), /DB_TLS_SERVERNAME/);
  }
  const secure = createPool({ ...env, DB_TLS_SERVERNAME: 'db.example.org' });
  const config = secure.pool.config.connectionConfig;
  assert.equal(config.host, 'db.example.org');
  assert.equal(typeof config.stream, 'function');
  assert.equal(config.ssl.verifyIdentity, true);
  assert.equal(config.ssl.rejectUnauthorized, true);
  await secure.end();
});

test('a database outage produces a safe 503 during sign-in and health checks', async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'db-outage-'));
  const unavailable = () => { throw Object.assign(new Error('private details'), { code: 'ECONNREFUSED' }); };
  const app = await createApp({ query: unavailable, execute: unavailable }, dir);
  try {
    await request(app).get('/api/health').expect(503);
    const response = await request(app).post('/api/admin/login').send({ username: 'fixture' }).expect(503);
    assert.match(response.body.error, /temporarily unavailable/);
    assert.doesNotMatch(response.text, /private details/);
  } finally {
    app.locals.cleanup();
    await fs.rm(dir, { recursive: true, force: true });
  }
});
