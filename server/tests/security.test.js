import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { requireCsrf } from '../src/middleware/csrf.js';

let server;
let baseUrl;

before(async () => {
  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('API responses include security headers and credentialed CORS for the configured client', async () => {
  const response = await fetch(`${baseUrl}/api/health`, {
    headers: { Origin: env.clientUrl },
  });

  assert.equal(response.status, 200);
  assert.equal(response.headers.get('access-control-allow-origin'), env.clientUrl);
  assert.equal(response.headers.get('access-control-allow-credentials'), 'true');
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
  assert.match(response.headers.get('content-security-policy'), /default-src 'none'/);
});

test('unsafe requests from a different origin are rejected', async () => {
  const response = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      Origin: 'https://untrusted.example',
      'Content-Type': 'application/json',
    },
    body: '{}',
  });

  assert.equal(response.status, 403);
});

test('login validation failures are rate limited before database access', async () => {
  const request = () => fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ email: 'not-an-email', password: '' }),
  });

  for (let attempt = 0; attempt < 10; attempt += 1) {
    const response = await request();
    assert.equal(response.status, 400);
  }

  const limitedResponse = await request();
  assert.equal(limitedResponse.status, 429);
});

function runCsrfMiddleware({ authType, csrf, supplied }) {
  let nextCalled = false;
  let responseStatus;
  const req = {
    authType,
    auth: csrf ? { csrf } : {},
    get(name) {
      return name.toLowerCase() === 'x-csrf-token' ? supplied : undefined;
    },
  };
  const res = {
    status(status) {
      responseStatus = status;
      return this;
    },
    json() {
      return this;
    },
  };

  requireCsrf(req, res, () => {
    nextCalled = true;
  });

  return { nextCalled, responseStatus };
}

test('cookie-authenticated writes require the matching CSRF token', () => {
  const token = 'a'.repeat(64);

  assert.deepEqual(runCsrfMiddleware({
    authType: 'cookie',
    csrf: token,
    supplied: token,
  }), { nextCalled: true, responseStatus: undefined });

  assert.deepEqual(runCsrfMiddleware({
    authType: 'cookie',
    csrf: token,
    supplied: 'b'.repeat(64),
  }), { nextCalled: false, responseStatus: 403 });
});

test('explicit Bearer authentication does not require cookie CSRF protection', () => {
  assert.deepEqual(runCsrfMiddleware({
    authType: 'bearer',
    csrf: undefined,
    supplied: undefined,
  }), { nextCalled: true, responseStatus: undefined });
});
