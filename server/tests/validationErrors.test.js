import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, test } from 'node:test';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import { errorHandler, notFoundHandler } from '../src/middleware/errorHandler.js';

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

async function postJson(path, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(body),
  });
}

test('unsupported body fields return a consistent 400 before controller execution', async () => {
  const response = await postJson('/api/contact', {
    name: 'Test User',
    email: 'test@example.com',
    topic: 'Something else',
    message: 'A valid length message.',
    unexpected: 'must not be reflected',
  });
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.equal(data.message, 'Please check the provided information.');
  assert.deepEqual(data.errors, [{
    field: 'unexpected',
    message: 'This field is not allowed.',
  }]);
  assert.equal(JSON.stringify(data).includes('must not be reflected'), false);
});

test('unsupported query parameters return a consistent 400 before database access', async () => {
  const response = await fetch(`${baseUrl}/api/jobs?unsupported=value`);
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.equal(data.errors[0].field, 'unsupported');
});

test('malformed JSON returns 400 without echoing parser details', async () => {
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: '{"password":',
  });
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.message, 'Request body must contain valid JSON.');
  assert.equal(JSON.stringify(data).includes('password'), false);
});

test('oversized JSON requests return 413 without reflecting payload content', async () => {
  const marker = 'payload-secret-marker';
  const response = await fetch(`${baseUrl}/api/contact`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ message: marker + 'x'.repeat(1024 * 1024) }),
  });
  const data = await response.json();

  assert.equal(response.status, 413);
  assert.equal(data.message, 'Request payload is too large.');
  assert.equal(JSON.stringify(data).includes(marker), false);
});

function runErrorHandler(error) {
  let responseStatus;
  let responseBody;
  let nextCalled = false;
  const req = { method: 'GET', path: '/test' };
  const res = {
    headersSent: false,
    status(status) {
      responseStatus = status;
      return this;
    },
    json(body) {
      responseBody = body;
      return this;
    },
  };
  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    errorHandler(error, req, res, () => {
      nextCalled = true;
    });
  } finally {
    console.error = originalConsoleError;
  }
  return { responseStatus, responseBody, nextCalled };
}

test('Mongoose validation errors map to safe 400 field errors', () => {
  const error = new Error('validation leaked secret-value');
  error.name = 'ValidationError';
  error.errors = {
    email: { message: 'invalid email with secret-value' },
  };
  const result = runErrorHandler(error);

  assert.equal(result.responseStatus, 400);
  assert.deepEqual(result.responseBody.errors, [{
    field: 'email',
    message: 'This field is invalid.',
  }]);
  assert.equal(JSON.stringify(result.responseBody).includes('secret-value'), false);
});

test('duplicate-key errors map to 409 without returning indexed values', () => {
  const error = new Error('duplicate key with secret-value');
  error.code = 11000;
  error.keyValue = { email: 'secret-value' };
  const result = runErrorHandler(error);

  assert.equal(result.responseStatus, 409);
  assert.equal(result.responseBody.message, 'A record with a unique value already exists.');
  assert.equal(JSON.stringify(result.responseBody).includes('secret-value'), false);
});

test('Mongo cast errors map to 400 without returning the rejected value', () => {
  const error = new Error('cast failed for secret-value');
  error.name = 'CastError';
  error.path = '_id';
  error.value = 'secret-value';
  const result = runErrorHandler(error);

  assert.equal(result.responseStatus, 400);
  assert.equal(result.responseBody.errors[0].field, '_id');
  assert.equal(JSON.stringify(result.responseBody).includes('secret-value'), false);
});

test('unexpected errors return generic 500 responses without stack or error details', () => {
  const error = new Error('internal secret-value');
  const result = runErrorHandler(error);

  assert.equal(result.responseStatus, 500);
  assert.deepEqual(result.responseBody, {
    success: false,
    message: 'An unexpected server error occurred.',
  });
  assert.equal(JSON.stringify(result.responseBody).includes('secret-value'), false);
  assert.equal(JSON.stringify(result.responseBody).includes('stack'), false);
});

test('404 responses do not reflect the requested URL or query string', () => {
  let responseBody;
  let responseStatus;
  notFoundHandler(
    { method: 'GET', originalUrl: '/missing?password=secret-value' },
    {
      status(status) {
        responseStatus = status;
        return this;
      },
      json(body) {
        responseBody = body;
        return this;
      },
    },
  );

  assert.equal(responseStatus, 404);
  assert.deepEqual(responseBody, { success: false, message: 'Route not found.' });
  assert.equal(JSON.stringify(responseBody).includes('secret-value'), false);
});
