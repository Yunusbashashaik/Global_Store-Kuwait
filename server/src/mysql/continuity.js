import fs from 'node:fs/promises';
import path from 'node:path';
import { randomUUID, createHash } from 'node:crypto';
import { isExpiredOffer } from '../../../shared/offers.js';

// Only for a previously initialized Kuwait database. Check each new physical
// session before allowing queries. A failed checkout never replays an operation.
export function managedSession(pool, prepareSchema) {
  let schemaReady = false;
  const verified = new WeakSet();
  let busy = false;
  let retryAt = 0;
  async function getConnection() {
    if (Date.now() < retryAt) throw Object.assign(new Error('MySQL temporarily unavailable'), { code: 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED' });
    let db;
    try {
      db = await pool.getConnection();
      const identity = db.connection;
      if (!verified.has(identity)) {
        const [rows] = await db.execute('SELECT value FROM settings WHERE `key`=?', ['kuwaitMigrated']);
        if (rows[0]?.value !== 'true') throw Object.assign(new Error('Kuwait migration marker missing'), { code: 'KUWAIT_TARGET_INVALID' });
        if (!schemaReady && prepareSchema) { await prepareSchema(db); schemaReady = true; }
        verified.add(identity);
      }
      return db;
    } catch (error) {
      db?.destroy();
      if (error.code === 'PUBLIC_KEY_RETRIEVAL_NOT_ALLOWED') retryAt = Date.now() + 15000;
      throw error;
    }
  }
  async function run(method, args) {
    const db = await getConnection();
    try { return await db[method](...args); }
    finally { db.release(); }
  }
  let refreshed = 0;
  async function heartbeat(refresh) {
    if (busy) return;
    busy = true;
    try {
      if (refresh && Date.now() - refreshed > 300000) {
        await refresh();
        refreshed = Date.now();
      } else await run('query', [{ sql: 'SELECT 1', timeout: 5000 }]);
    }
    catch (error) { refreshed = 0; console.warn('Kuwait database heartbeat:', error.code || error.name); }
    finally { busy = false; }
  }
  return {
    getConnection, heartbeat,
    query: (...args) => run('query', args),
    execute: (...args) => run('execute', args)
  };
}

// This is only the public display list, never a restore source or an admin API.
export function displayCache(dir, database) {
  const id = createHash('sha256').update(database).digest('hex');
  const file = path.join(dir, '.public-catalog-' + id + '.json');
  let last = '', saved = 0;
  let pending = Promise.resolve();
  return {
    save(services) {
      const json = JSON.stringify(services);
      pending = pending.then(async () => {
        if (json === last && Date.now() - saved < 300000) return;
        const tmp = file + '.' + randomUUID();
        try {
          await fs.writeFile(tmp, json, { mode: 0o600, flag: 'wx' });
          await fs.rename(tmp, file);
          last = json;
          saved = Date.now();
        } finally { await fs.rm(tmp, { force: true }); }
      }).catch(error => console.warn('Public catalog cache unavailable:', error.code || error.name));
      return pending;
    },
    invalidate() {
      pending = pending.then(async () => {
        last = '';
        await fs.rm(file, { force: true });
      }).catch(() => console.warn('Could not clear public catalog cache'));
      return pending;
    },
    async read() {
      try {
        if (Date.now() - (await fs.stat(file)).mtimeMs > 86400000) return null;
        const rows = JSON.parse(await fs.readFile(file, 'utf8'));
        return Array.isArray(rows) ? rows.filter(row => !isExpiredOffer(row)) : null;
      } catch { return null; }
    }
  };
}
