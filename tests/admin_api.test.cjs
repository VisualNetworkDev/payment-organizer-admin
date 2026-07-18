const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const crypto = require('node:crypto');

const source = fs.readFileSync(path.resolve(__dirname, '..', 'admin-api.js'), 'utf8');
const storage = new Map();
let lastRequest;

const context = vm.createContext({
  AbortController,
  Uint8Array,
  Date,
  JSON,
  String,
  Error,
  fetch: async (url, options) => {
    lastRequest = { url, options, body: JSON.parse(options.body) };
    return {
      async json() {
        return { ok: true, data: { users: { total: 1 } }, error: null, correlationId: 'corr_local' };
      },
    };
  },
  sessionStorage: {
    setItem: (key, value) => storage.set(key, value),
    getItem: (key) => storage.get(key) || null,
    removeItem: (key) => storage.delete(key),
  },
  window: {
    PAYMENT_ORGANIZER_ADMIN_CONFIG: { apiUrl: 'https://example.invalid/api' },
    setTimeout,
    clearTimeout,
    crypto: {
      randomUUID: () => crypto.randomUUID(),
      getRandomValues: (array) => crypto.webcrypto.getRandomValues(array),
    },
  },
});

vm.runInContext(source, context, { filename: 'admin-api.js' });

test('administrative requests use POST v1 and scoped bearer token', async () => {
  const result = await context.window.AdminApi.request('adminDashboard', {}, { token: 'adm_opaque' });
  assert.equal(result.users.total, 1);
  assert.equal(lastRequest.options.method, 'POST');
  assert.equal(lastRequest.options.headers['Content-Type'], 'text/plain;charset=UTF-8');
  assert.equal(lastRequest.body.version, 'v1');
  assert.equal(lastRequest.body.action, 'adminDashboard');
  assert.equal(lastRequest.body.token, 'adm_opaque');
});

test('valid ADMIN sessions are stored only for the browser tab', () => {
  context.window.AdminApi.saveSession({ token: 'adm_token', expiresAt: new Date(Date.now() + 60000).toISOString(), sessionType: 'ADMIN' }, { email: 'admin@example.com' });
  const session = context.window.AdminApi.getSession();
  assert.equal(session.token, 'adm_token');
  assert.equal(session.identity, 'admin@example.com');
});

test('non-administrative session types are rejected', () => {
  assert.throws(
    () => context.window.AdminApi.saveSession({ token: 'portal_token', expiresAt: new Date(Date.now() + 60000).toISOString(), sessionType: 'PORTAL' }, {}),
    (error) => error.code === 'INVALID_SESSION'
  );
});

test('expired sessions are removed', () => {
  storage.set('paymentOrganizer.adminSession', JSON.stringify({ token: 'expired', expiresAt: new Date(Date.now() - 1000).toISOString() }));
  assert.equal(context.window.AdminApi.getSession(), null);
  assert.equal(storage.has('paymentOrganizer.adminSession'), false);
});
