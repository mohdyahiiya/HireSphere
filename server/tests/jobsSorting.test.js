import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import { validationResult } from 'express-validator';
import app from '../src/app.js';
import { listJobs } from '../src/controllers/job.controller.js';
import Job from '../src/models/Job.js';
import { jobListQueryRules } from '../src/routes/job.routes.js';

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

async function validateJobListQuery(query) {
  const req = { body: {}, params: {}, query, headers: {} };
  await Promise.all(jobListQueryRules.map((rule) => rule.run(req)));
  return validationResult(req).array();
}

test('job listing accepts supported sort orders alongside existing filters', async () => {
  const errors = await validateJobListQuery({
    search: 'designer',
    location: 'remote',
    jobType: 'Full-time',
    sort: 'recentlyAdded',
    page: '2',
    limit: '12',
  });
  assert.deepEqual(errors, []);

  const oldestErrors = await validateJobListQuery({ sort: 'oldestFirst' });
  assert.deepEqual(oldestErrors, []);
});

test('job listing rejects unsupported sort values with a safe 400 response', async () => {
  const response = await fetch(`${baseUrl}/api/jobs?sort=untrusted`);
  const data = await response.json();

  assert.equal(response.status, 400);
  assert.equal(data.success, false);
  assert.deepEqual(data.errors, [{
    field: 'sort',
    message: 'Choose a supported job sort order.',
  }]);
});

test('recently added jobs sort by createdAt descending with filters and pagination', async () => {
  const syntheticJobs = [{ _id: 'synthetic-newest', createdAt: new Date('2026-03-02T00:00:00Z') }];
  const calls = {};
  const query = {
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
    then(resolve, reject) {
      return Promise.resolve(syntheticJobs).then(resolve, reject);
    },
  };
  const originalFind = Job.find;
  const originalCountDocuments = Job.countDocuments;
  Job.find = (filter) => {
    calls.findFilter = filter;
    return query;
  };
  Job.countDocuments = (filter) => {
    calls.countFilter = filter;
    return Promise.resolve(21);
  };
  let responseStatus;
  let responseBody;

  try {
    await listJobs(
      {
        query: {
          search: 'designer',
          location: 'Remote',
          jobType: 'Full-time',
          sort: 'recentlyAdded',
          page: '2',
          limit: '10',
        },
      },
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
  } finally {
    Job.find = originalFind;
    Job.countDocuments = originalCountDocuments;
  }

  assert.equal(responseStatus, 200);
  assert.deepEqual(calls.findFilter.$or.map((field) => Object.keys(field)[0]), [
    'title',
    'company',
    'location',
    'description',
    'skills',
  ]);
  assert.equal(calls.findFilter.location instanceof RegExp, true);
  assert.equal(calls.findFilter.location.source, 'Remote');
  assert.equal(calls.findFilter.jobType, 'Full-time');
  assert.deepEqual(calls.countFilter, calls.findFilter);
  assert.deepEqual(calls.sort, { createdAt: -1, _id: -1 });
  assert.equal(calls.skip, 10);
  assert.equal(calls.limit, 10);
  assert.deepEqual(responseBody.jobs, syntheticJobs);
  assert.deepEqual(responseBody.pagination, {
    page: 2,
    limit: 10,
    total: 21,
    pages: 3,
  });
});

test('oldest-first sorting keeps pagination and synthetic data isolated', async () => {
  const calls = {};
  const originalFind = Job.find;
  const originalCountDocuments = Job.countDocuments;
  Job.find = () => ({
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
      return Promise.resolve([]);
    },
  });
  Job.countDocuments = () => Promise.resolve(0);

  try {
    await listJobs(
      { query: { sort: 'oldestFirst', page: '1', limit: '12' } },
      {
        status() { return this; },
        json() { return this; },
      },
    );
  } finally {
    Job.find = originalFind;
    Job.countDocuments = originalCountDocuments;
  }

  assert.deepEqual(calls.sort, { createdAt: 1, _id: 1 });
  assert.equal(calls.skip, 0);
  assert.equal(calls.limit, 12);
});
