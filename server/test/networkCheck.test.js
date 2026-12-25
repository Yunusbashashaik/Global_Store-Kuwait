import test from 'node:test';
import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import { checkNetwork } from '../src/networkCheck.js';

function fixture(event) {
  const socket = new EventEmitter();
  socket.destroy = () => { socket.closed = true; };
  socket.dial = options => {
    socket.options = options;
    if (event) queueMicrotask(() => socket.emit(event, { code: 'ENOTFOUND' }));
    return socket;
  };
  return socket;
}

test('only checks the fixed endpoints and closes the connection', async () => {
  const socket = fixture('connect');
  const result = await checkNetwork(async (url, options) => {
    assert.equal(url, 'https://api.ipify.org?format=json');
    assert.equal(options.redirect, 'error');
    return Response.json({ ip: '192.0.2.5' });
  }, socket.dial);
  assert.deepEqual(socket.options, { host: 'sg2plzcpnl509065.prod.sin2.secureserver.net', port: 3306, family: 4 });
  assert.equal(result.httpsIPv4, '192.0.2.5');
  assert.equal(result.tcp3306, 'connected');
  assert.ok(socket.closed);
});

test('limits time and omits invalid IP data', async () => {
  const socket = fixture();
  const result = await checkNetwork(async () => Response.json({ ip: 'secret' }), socket.dial, 10);
  assert.equal(result.httpsIPv4, 'invalid response');
  assert.equal(result.tcp3306, 'timeout');
  assert.ok(socket.closed);
});

test('reports independent failures without exposing exception messages', async () => {
  const socket = fixture('error');
  const result = await checkNetwork(async () => { throw Error('secret'); }, socket.dial);
  assert.equal(result.httpsIPv4, 'unavailable');
  assert.equal(result.tcp3306, 'ENOTFOUND');
  assert.ok(socket.closed);
});
