import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import test, { after, before } from 'node:test';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import ContactMessage from '../src/models/ContactMessage.js';
import User from '../src/models/User.js';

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

function createTestToken(role) {
  return jwt.sign(
    { sub: `synthetic-${role}-user`, csrf: 'synthetic-csrf-token' },
    env.jwtSecret,
    { expiresIn: '2m', issuer: 'hiresphere-api', audience: 'hiresphere-web' },
  );
}

async function adminRequest(path, { role = 'admin', method = 'GET', body } = {}) {
  const headers = { Authorization: `Bearer ${createTestToken(role)}` };
  const options = { method, headers };
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json';
    options.body = JSON.stringify(body);
  }
  return fetch(`${baseUrl}${path}`, options);
}

function stubUserLookup() {
  const originalFindById = User.findById;
  User.findById = async (id) => ({
    _id: id,
    name: 'Synthetic Test User',
    role: id.replace('synthetic-', '').replace('-user', ''),
  });
  return () => { User.findById = originalFindById; };
}

test('admin contact APIs reject unauthenticated, candidate, and recruiter access', async () => {
  const restoreUserLookup = stubUserLookup();
  const originalFind = ContactMessage.find;
  const originalFindByIdAndUpdate = ContactMessage.findByIdAndUpdate;
  let databaseQueries = 0;
  ContactMessage.find = () => {
    databaseQueries += 1;
    throw new Error('Admin authorization must run before message queries.');
  };
  ContactMessage.findByIdAndUpdate = () => {
    databaseQueries += 1;
    throw new Error('Admin authorization must run before message updates.');
  };

  try {
    const unauthenticated = await fetch(`${baseUrl}/api/admin/contact-messages`);
    assert.equal(unauthenticated.status, 401);

    for (const role of ['candidate', 'recruiter']) {
      const listResponse = await adminRequest('/api/admin/contact-messages', { role });
      assert.equal(listResponse.status, 403);

      const updateResponse = await adminRequest(
        `/api/admin/contact-messages/${new mongoose.Types.ObjectId()}/read-status`,
        { role, method: 'PATCH', body: { isRead: true } },
      );
      assert.equal(updateResponse.status, 403);
    }

    assert.equal(databaseQueries, 0);
  } finally {
    restoreUserLookup();
    ContactMessage.find = originalFind;
    ContactMessage.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test('admin inbox returns synthetic messages with bounded pagination and safe fields', async () => {
  const restoreUserLookup = stubUserLookup();
  const messageId = new mongoose.Types.ObjectId();
  const submittedAt = new Date('2026-11-20T14:30:00.000Z');
  const syntheticMessages = [{
    _id: messageId,
    name: 'Synthetic Contact',
    email: 'contact@example.test',
    topic: 'Finding a job',
    message: 'Please help me find an accessible role.',
    createdAt: submittedAt,
    isRead: true,
    readAt: submittedAt,
  }];
  const calls = {};
  const originalFind = ContactMessage.find;
  const originalCountDocuments = ContactMessage.countDocuments;
  const query = {
    select(fields) {
      calls.select = fields;
      return this;
    },
    sort(value) {
      calls.sort = value;
      return this;
    },
    skip(value) {
      calls.skip = value;
      return this;
    },
    limit(value) {
      calls.limit = value;
      return this;
    },
    lean() {
      return Promise.resolve(syntheticMessages);
    },
  };
  ContactMessage.find = (filter) => {
    calls.findFilter = filter;
    return query;
  };
  ContactMessage.countDocuments = (filter) => {
    calls.countFilter = filter;
    return Promise.resolve(21);
  };

  try {
    const response = await adminRequest('/api/admin/contact-messages?page=2&limit=10');
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(calls.findFilter, {});
    assert.deepEqual(calls.countFilter, {});
    assert.match(calls.select, /name email topic message createdAt isRead readAt/);
    assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
    assert.equal(calls.skip, 10);
    assert.equal(calls.limit, 10);
    assert.deepEqual(data.messages, [{
      _id: messageId.toString(),
      name: 'Synthetic Contact',
      email: 'contact@example.test',
      subject: 'Finding a job',
      message: 'Please help me find an accessible role.',
      submittedAt: submittedAt.toISOString(),
      isRead: true,
      readAt: submittedAt.toISOString(),
    }]);
    assert.deepEqual(data.pagination, {
      page: 2,
      limit: 10,
      total: 21,
      pages: 3,
    });
    assert.equal(JSON.stringify(data).includes('password'), false);
  } finally {
    restoreUserLookup();
    ContactMessage.find = originalFind;
    ContactMessage.countDocuments = originalCountDocuments;
  }
});

test('admin inbox rejects invalid pagination before querying messages', async () => {
  const restoreUserLookup = stubUserLookup();
  const originalFind = ContactMessage.find;
  let databaseQueries = 0;
  ContactMessage.find = () => {
    databaseQueries += 1;
    throw new Error('Invalid pagination must be rejected before message queries.');
  };

  try {
    const response = await adminRequest('/api/admin/contact-messages?page=0&limit=51');
    const data = await response.json();
    assert.equal(response.status, 400);
    assert.deepEqual(data.errors.map(({ field }) => field).sort(), ['limit', 'page']);
    assert.equal(databaseQueries, 0);
  } finally {
    restoreUserLookup();
    ContactMessage.find = originalFind;
  }
});

test('admin can update read status and timestamps through the protected API', async () => {
  const restoreUserLookup = stubUserLookup();
  const messageId = new mongoose.Types.ObjectId();
  const submittedAt = new Date('2026-11-20T14:30:00.000Z');
  const calls = {};
  const syntheticUpdatedMessage = {
    _id: messageId,
    name: 'Synthetic Contact',
    email: 'contact@example.test',
    topic: 'Something else',
    message: 'Please contact me about my submission.',
    createdAt: submittedAt,
    isRead: true,
    readAt: submittedAt,
  };
  const originalFindByIdAndUpdate = ContactMessage.findByIdAndUpdate;
  ContactMessage.findByIdAndUpdate = (id, update, options) => {
    calls.id = id;
    calls.update = update;
    calls.options = options;
    return {
      select(fields) {
        calls.select = fields;
        return this;
      },
      lean() {
        return Promise.resolve(syntheticUpdatedMessage);
      },
    };
  };

  try {
    const response = await adminRequest(
      `/api/admin/contact-messages/${messageId}/read-status`,
      { method: 'PATCH', body: { isRead: true } },
    );
    const data = await response.json();

    assert.equal(response.status, 200);
    assert.equal(calls.id, messageId.toString());
    assert.equal(calls.update.$set.isRead, true);
    assert.ok(calls.update.$set.readAt instanceof Date);
    assert.deepEqual(calls.options, { new: true, runValidators: true });
    assert.equal(data.contactMessage.isRead, true);
    assert.equal(data.contactMessage.subject, 'Something else');
  } finally {
    restoreUserLookup();
    ContactMessage.findByIdAndUpdate = originalFindByIdAndUpdate;
  }
});

test('public registration rejects admin role without creating an account', async () => {
  const response = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: 'Synthetic Admin',
      email: 'synthetic-admin@example.test',
      password: 'synthetic-password-never-returned',
      role: 'admin',
    }),
  });
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.errors[0].field, 'role');
});
