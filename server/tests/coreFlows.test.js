import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import bcrypt from 'bcryptjs';
import test, { after, before } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import Application from '../src/models/Application.js';
import Job from '../src/models/Job.js';
import User from '../src/models/User.js';

const users = new Map();
const jobs = new Map();
let originalUserCreate;
let originalUserFindOne;
let originalUserFindById;
let originalJobCreate;
let originalJobFindById;
let originalApplicationCreate;
let server;
let baseUrl;
let candidate;
let recruiter;
let job;
let applicationsCreated = 0;

function tokenFor(user) {
  return jwt.sign({ sub: user._id.toString() }, env.jwtSecret, {
    expiresIn: '5m',
    issuer: 'hiresphere-api',
    audience: 'hiresphere-web',
  });
}

function headersFor(user) {
  return {
    Authorization: `Bearer ${tokenFor(user)}`,
    Origin: env.clientUrl,
    'Content-Type': 'application/json',
  };
}

async function postJson(path, user, body) {
  return fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: headersFor(user),
    body: JSON.stringify(body),
  });
}

before(async () => {
  originalUserCreate = User.create;
  originalUserFindOne = User.findOne;
  originalUserFindById = User.findById;
  originalJobCreate = Job.create;
  originalJobFindById = Job.findById;
  originalApplicationCreate = Application.create;

  User.create = async (fields) => {
    const user = {
      ...fields,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
    };
    users.set(user._id.toString(), user);
    return user;
  };
  User.findOne = (filter) => ({
    select() {
      return Promise.resolve([...users.values()].find((user) => user.email === filter.email) || null);
    },
  });
  User.findById = async (id) => users.get(id.toString()) || null;

  Job.create = async (fields) => {
    job = {
      ...fields,
      _id: new mongoose.Types.ObjectId(),
      createdAt: new Date(),
    };
    jobs.set(job._id.toString(), job);
    return job;
  };
  Job.findById = async (id) => jobs.get(id.toString()) || null;
  Application.create = async (fields) => {
    applicationsCreated += 1;
    if (applicationsCreated > 1) {
      const error = new Error('Synthetic duplicate application.');
      error.code = 11000;
      throw error;
    }
    return {
      ...fields,
      _id: new mongoose.Types.ObjectId(),
      status: 'Pending',
      appliedAt: new Date(),
    };
  };

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  User.create = originalUserCreate;
  User.findOne = originalUserFindOne;
  User.findById = originalUserFindById;
  Job.create = originalJobCreate;
  Job.findById = originalJobFindById;
  Application.create = originalApplicationCreate;
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
});

test('candidate registration and login still work without returning passwords or JWTs in JSON', async () => {
  const registrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Synthetic Candidate',
      email: 'candidate@example.test',
      password: 'synthetic-only-password',
      role: 'candidate',
    }),
  });
  const registration = await registrationResponse.json();
  assert.equal(registrationResponse.status, 201);
  assert.equal(registration.user.role, 'candidate');
  assert.equal(Object.hasOwn(registration.user, 'password'), false);
  assert.equal(Object.hasOwn(registration, 'token'), false);

  candidate = users.get(registration.user.id);
  candidate.password = await bcrypt.hash('synthetic-only-password', 4);
  const loginResponse = await postJson('/api/auth/login', candidate, {
    email: candidate.email,
    password: 'synthetic-only-password',
  });
  const login = await loginResponse.json();
  assert.equal(loginResponse.status, 200);
  assert.equal(login.user.id, candidate._id.toString());
  assert.equal(Object.hasOwn(login.user, 'password'), false);
  assert.equal(Object.hasOwn(login, 'token'), false);

  const recruiterRegistrationResponse = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: {
      Origin: env.clientUrl,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: 'Synthetic Recruiter',
      email: 'recruiter@example.test',
      password: 'synthetic-recruiter-password',
      role: 'recruiter',
    }),
  });
  const recruiterRegistration = await recruiterRegistrationResponse.json();
  assert.equal(recruiterRegistrationResponse.status, 201);
  recruiter = users.get(recruiterRegistration.user.id);
  recruiter.password = await bcrypt.hash('synthetic-recruiter-password', 4);

  const recruiterLoginResponse = await postJson('/api/auth/login', recruiter, {
    email: recruiter.email,
    password: 'synthetic-recruiter-password',
  });
  const recruiterLogin = await recruiterLoginResponse.json();
  assert.equal(recruiterLoginResponse.status, 200);
  assert.equal(recruiterLogin.user.role, 'recruiter');
  assert.equal(Object.hasOwn(recruiterLogin.user, 'password'), false);
  assert.equal(Object.hasOwn(recruiterLogin, 'token'), false);
});

test('recruiter can post a job and candidate can apply once', async () => {
  const jobResponse = await postJson('/api/jobs', recruiter, {
    title: 'Synthetic Engineer',
    company: 'Synthetic Company',
    location: 'Remote',
    jobType: 'Full-time',
    description: 'Build reliable product features with a collaborative team.',
    skills: ['Node.js'],
  });
  const jobResult = await jobResponse.json();
  assert.equal(jobResponse.status, 201);
  assert.equal(jobResult.job.recruiter, recruiter._id.toString());

  const applicationResponse = await postJson('/api/applications', candidate, {
    jobId: job._id.toString(),
  });
  const application = await applicationResponse.json();
  assert.equal(applicationResponse.status, 201);
  assert.equal(application.application.candidate, candidate._id.toString());
  assert.equal(application.application.job, job._id.toString());

  const duplicateResponse = await postJson('/api/applications', candidate, {
    jobId: job._id.toString(),
  });
  assert.equal(duplicateResponse.status, 409);
  assert.equal(applicationsCreated, 2);
});
