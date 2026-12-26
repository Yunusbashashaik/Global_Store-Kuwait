import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import request from 'supertest';
import { managedSession, displayCache } from '../src/mysql/continuity.js';
import { createApp } from '../src/mysql/app.js';
import { createPool } from '../src/mysql/store.js';

test('a new physical session requires the Kuwait marker and never replays a failed write', async () => {
  let checks = 0, writes = 0, releases = 0, destroyed = 0;
  const db = {
    connection: {},
    async execute(sql) {
      if (sql.startsWith('SELECT')) return [[{ value: ++checks === 1 ? 'true' : 'false' }]];
      writes++;
      throw new Error('write failed');
    },
    query() { return 'ready'; },
    release() { releases++; }, destroy() { destroyed++; }
  };
  const pool = managedSession({ getConnection: async () => db });
  assert.equal(await pool.query('SELECT 1'), 'ready');
  await assert.rejects(pool.execute('UPDATE'), /write failed/);
  db.connection = {};
  await assert.rejects(pool.execute('UPDATE'), { code: 'KUWAIT_TARGET_INVALID' });
  assert.deepEqual([checks, writes, releases, destroyed], [2, 1, 2, 1]);
});

test('cached public data expires, filters expired offers and isolates databases', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kw-cache-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const cache = displayCache(dir, 'one');
  await cache.save([{ id: 'ok' }, { id: 'old', offerType: 'special', offerExpiresAt: '2020-01-01' }]);
  assert.deepEqual(await cache.read(), [{ id: 'ok' }]);
  assert.equal(await displayCache(dir, 'two').read(), null);
  await cache.invalidate();
  assert.equal(await cache.read(), null);
  await cache.save([{ id: 'ok' }]);
  await fs.utimes(path.join(dir, (await fs.readdir(dir))[0]), 1, 1);
  assert.equal(await cache.read(), null);
});

test('a blocked cold connection backs off and resumes after the provider recovers', async t => {
  t.mock.timers.enable({ apis: ['Date'], now: 100000 });
  let tries = 0;
  const pool = managedSession({ async getConnection() {
    if (++tries === 1) throw Object.assign(new Error('blocked'), { code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' });
    return { connection: {}, execute: () => [[{ value: 'true' }]], query: () => 'online', release() {} };
  } });
  for (let i=0; i<3; i++) await assert.rejects(pool.query('SELECT 1'), { code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' });
  assert.equal(tries, 1);
  t.mock.timers.tick(16000);
  assert.equal(await pool.query('SELECT 1'), 'online');
});

test('a restarted storefront shows the saved public list while authenticated operations stay unavailable', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'kw-restart-'));
  t.after(() => fs.rm(dir, { recursive: true, force: true }));
  const live = await createApp({ query: async () => [[{ id: 'trial', name_en: 'Live product', password_hash: 'never-copy' }]] }, dir);
  await live.locals.refreshCatalog();
  live.locals.cleanup();
  const offline = async () => { throw Object.assign(new Error('offline'), { code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' }); };
  const app = await createApp({ query: offline, execute: offline }, dir);
  t.after(app.locals.cleanup);
  await request(app).get('/api/health').expect(503);
  await request(app).get('/api/services').expect(503);
  await request(app).post('/api/admin/login').send({ username: 'trial' }).expect(503);
  const records = await displayCache(dir, process.env.DB_NAME || 'local').read();
  assert.equal(records[0].nameEn, 'Live product');
  assert.ok(!JSON.stringify(records).includes('never-copy'));
});

test('managed single-connection queue serves simultaneous queries using one live session', { skip: process.env.TEST_MYSQL !== '1' }, async () => {
  assert.match(process.env.DB_NAME, /_test$/);
  const native = createPool(process.env, true);
  try {
    const db = await native.getConnection();
    await db.query('CREATE TEMPORARY TABLE settings (`key` VARCHAR(32), value VARCHAR(32))');
    await db.execute('INSERT INTO settings VALUES (?,?)', ['kuwaitMigrated', 'true']);
    db.release();
    const pool = managedSession(native);
    await pool.heartbeat();
    const results = await Promise.all(Array.from({ length: 12 }, () => pool.query('SELECT CONNECTION_ID() AS id')));
    assert.equal(new Set(results.map(result => result[0][0].id)).size, 1);
  } finally { await native.end(); }
});
