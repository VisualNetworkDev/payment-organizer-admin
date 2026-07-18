const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('administrative JavaScript parses', () => {
  for (const file of ['admin-config.js', 'admin-api.js', 'admin-app.js']) {
    assert.doesNotThrow(() => new Function(read(file)), `${file} does not parse`);
  }
});

test('login uses one private email and password form', () => {
  const html = read('index.html');
  assert.match(html, /data-admin-login-form/);
  assert.match(html, /name="email"[^>]*type="email"[^>]*required/i);
  assert.match(html, /name="password"[^>]*type="password"[^>]*required/i);
  assert.doesNotMatch(html, /name="code"|solicitar c[oÃ³]digo|verificar c[oÃ³]digo/i);
});

test('login calls only the dedicated administrator password action', () => {
  const script = read('admin-app.js');
  assert.match(script, /api\.request\("adminPasswordLogin",\s*\{\s*email,\s*password\s*\}\)/);
  assert.doesNotMatch(script, /requestLoginCode|confirmLogin|requestRegistrationCode|confirmRegistration/);
});

test('the administrator password is never persisted by the browser', () => {
  const script = read('admin-app.js');
  assert.match(script, /form\.reset\(\)/);
  assert.doesNotMatch(script, /setItem\([^\n]*(?:password|credential)|saveSession\([^\n]*password/i);
});

test('the API validates an ADMIN session before storing it', () => {
  const script = read('admin-api.js');
  assert.match(script, /session\.sessionType !== "ADMIN"/);
  assert.match(script, /new Date\(stored\.expiresAt\)\.getTime\(\) <= Date\.now\(\)/);
});

test('admin page is noindex and has a restrictive content policy', () => {
  const html = read('index.html');
  assert.match(html, /name="robots" content="noindex,nofollow"/i);
  assert.match(html, /Content-Security-Policy/i);
  assert.doesNotMatch(html, /<script(?![^>]*\bsrc=)[^>]*>/i);
  assert.doesNotMatch(html, /\son[a-z]+\s*=/i);
});

test('no public-site navigation or administrator identity is embedded', () => {
  const files = ['index.html', 'admin-config.js', 'admin-api.js', 'admin-app.js'].map(read).join('\n');
  assert.doesNotMatch(files, /href="(?:https?:\/\/[^\"]+|\.\.\/|\/)(?:index\.html)?"/i);
  assert.doesNotMatch(files, /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/i);
  assert.match(read('admin-config.js'), /apiUrl:\s*"https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec"/);
  assert.doesNotMatch(files, /ADMIN_PASSWORD_HASH|ADMIN_EMAILS/i);
  assert.doesNotMatch(read('index.html'), /type="password"[^>]*\bvalue=/i);
});

test('sessions are tab-scoped and server data is inserted as text', () => {
  const scripts = [read('admin-api.js'), read('admin-app.js')].join('\n');
  assert.match(scripts, /sessionStorage/);
  assert.doesNotMatch(scripts, /localStorage|innerHTML|outerHTML|insertAdjacentHTML|eval\s*\(/);
  assert.match(scripts, /textContent/);
});

test('all required administrative sections are present', () => {
  const html = read('index.html');
  for (const section of ['dashboard', 'users', 'versions', 'announcements', 'settings', 'audit', 'errors', 'contact']) {
    assert.match(html, new RegExp(`data-section="${section}"`));
  }
});

test('all required administrative API actions are connected', () => {
  const script = read('admin-app.js');
  for (const action of [
    'adminPasswordLogin',
    'adminDashboard', 'adminListUsers', 'adminGetUser', 'adminUpdateUserName',
    'adminChangePlan', 'adminChangeStatus', 'adminChangeRole', 'adminRevokeSessions',
    'adminRevokeDevices', 'adminAddUserNote', 'adminListVersions', 'adminSaveVersion',
    'adminListSettings', 'adminUpdateSetting', 'adminListAnnouncements',
    'adminSaveAnnouncement', 'adminListAuditLogs', 'adminListSystemErrors',
    'adminResolveSystemError', 'adminListContactMessages', 'adminUpdateContactMessage'
  ]) assert.match(script, new RegExp(`"${action}"`), `${action} is not connected`);
});

test('buttons explicitly declare their behavior', () => {
  const html = read('index.html');
  for (const match of html.matchAll(/<button\b([^>]*)>/gi)) {
    assert.match(match[1], /\btype="(?:button|submit)"/i);
  }
});

test('local assets resolve', () => {
  for (const file of ['index.html', 'styles.css', 'admin-config.js', 'admin-api.js', 'admin-app.js', 'assets/payment-organizer-logo.png']) {
    assert.equal(fs.existsSync(path.join(root, file)), true, `${file} is missing`);
  }
});
