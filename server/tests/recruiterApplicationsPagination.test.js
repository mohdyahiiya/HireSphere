import assert from 'node:assert/strict';
import test from 'node:test';
import { validationResult } from 'express-validator';
import mongoose from 'mongoose';
import { getRecruiterApplications } from '../src/controllers/application.controller.js';
import Application from '../src/models/Application.js';
import { recruiterApplicationsPaginationRules } from '../src/routes/application.routes.js';

async function validatePaginationQuery(query) {
  const req = { body: {}, params: {}, query, headers: {} };
  await Promise.all(recruiterApplicationsPaginationRules.map((rule) => rule.run(req)));
  return validationResult(req).array();
}

test('recruiter pagination accepts supported page and limit values', async () => {
  const errors = await validatePaginationQuery({ page: '2', limit: '25' });
  assert.deepEqual(errors, []);
});

test('recruiter pagination rejects values outside the supported ranges', async () => {
  const errors = await validatePaginationQuery({ page: '0', limit: '51' });
  assert.deepEqual(
    errors.map(({ path }) => path).sort(),
    ['limit', 'page'],
  );
});

test('recruiter applications use filtered count and bounded database pagination', async () => {
  const recruiterId = new mongoose.Types.ObjectId();
  const jobId = new mongoose.Types.ObjectId();
  const syntheticApplications = [{ _id: new mongoose.Types.ObjectId(), status: 'Accepted' }];
  const calls = { populate: [] };
  let responseStatus;
  let responseBody;
  const query = {
    populate(field, projection) {
      calls.populate.push({ field, projection });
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
      calls.lean = true;
      return Promise.resolve(syntheticApplications);
    },
  };
  const originalFind = Application.find;
  const originalCountDocuments = Application.countDocuments;
  Application.find = (filter) => {
    calls.findFilter = filter;
    return query;
  };
  Application.countDocuments = (filter) => {
    calls.countFilter = filter;
    return Promise.resolve(23);
  };

  try {
    await getRecruiterApplications(
      {
        user: { _id: recruiterId },
        query: { status: 'Accepted', jobId: jobId.toString(), page: '2', limit: '10' },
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
    Application.find = originalFind;
    Application.countDocuments = originalCountDocuments;
  }

  assert.equal(responseStatus, 200);
  assert.deepEqual(calls.findFilter, {
    recruiter: recruiterId,
    status: 'Accepted',
    job: jobId.toString(),
  });
  assert.deepEqual(calls.countFilter, calls.findFilter);
  assert.deepEqual(calls.sort, { appliedAt: -1 });
  assert.equal(calls.skip, 10);
  assert.equal(calls.limit, 10);
  assert.equal(calls.lean, true);
  assert.equal(calls.populate.length, 2);
  assert.match(calls.populate[0].projection, /resumeFile\.filename/);
  assert.doesNotMatch(calls.populate[0].projection, /storageKey|\sresume(?:\s|$)/);
  assert.deepEqual(responseBody.applications, syntheticApplications);
  assert.deepEqual(responseBody.pagination, {
    page: 2,
    limit: 10,
    total: 23,
    pages: 3,
  });
});

test('empty recruiter results return an empty list and zero pages', async () => {
  const originalFind = Application.find;
  const originalCountDocuments = Application.countDocuments;
  Application.find = () => ({
    populate() { return this; },
    sort() { return this; },
    skip() { return this; },
    limit() { return this; },
    lean() { return Promise.resolve([]); },
  });
  Application.countDocuments = () => Promise.resolve(0);
  let responseBody;

  try {
    await getRecruiterApplications(
      { user: { _id: new mongoose.Types.ObjectId() }, query: {} },
      {
        status() { return this; },
        json(body) {
          responseBody = body;
          return this;
        },
      },
    );
  } finally {
    Application.find = originalFind;
    Application.countDocuments = originalCountDocuments;
  }

  assert.deepEqual(responseBody.applications, []);
  assert.deepEqual(responseBody.pagination, {
    page: 1,
    limit: 20,
    total: 0,
    pages: 0,
  });
});
