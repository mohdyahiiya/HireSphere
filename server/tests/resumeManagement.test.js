import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { createServer } from 'node:http';
import test, { after, before } from 'node:test';
import jwt from 'jsonwebtoken';
import mongoose from 'mongoose';
import app from '../src/app.js';
import { env } from '../src/config/env.js';
import Application from '../src/models/Application.js';
import User from '../src/models/User.js';
import { resolveResumePath } from '../src/services/resumeStorage.js';

const candidateId = new mongoose.Types.ObjectId();
const otherCandidateId = new mongoose.Types.ObjectId();
const recruiterId = new mongoose.Types.ObjectId();
const otherRecruiterId = new mongoose.Types.ObjectId();
const applicationId = new mongoose.Types.ObjectId();
const users = new Map();
const storedKeys = new Set();
let originalFindById;
let originalFindOne;
let server;
let baseUrl;
let recruiterApplication;

function createUser(id, role) {
  const user = {
    _id: id,
    name: 'Synthetic User',
    email: `${id.toString()}@example.test`,
    role,
    phone: '',
    skills: [],
    resume: 'https://legacy.example.test/resume.pdf',
    resumeFile: undefined,
    async save() {
      if (this.resumeFile?.storageKey) storedKeys.add(this.resumeFile.storageKey);
      return this;
    },
  };
  users.set(id.toString(), user);
  return user;
}

function tokenFor(id) {
  return jwt.sign({ sub: id.toString() }, env.jwtSecret, {
    expiresIn: '5m',
    issuer: 'hiresphere-api',
    audience: 'hiresphere-web',
  });
}

function requestHeaders(id) {
  return {
    Authorization: `Bearer ${tokenFor(id)}`,
    Origin: env.clientUrl,
  };
}

function pdfBuffer(label = 'synthetic resume') {
  return Buffer.from(`%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<<>>\n% ${label}\n%%EOF\n`, 'ascii');
}

function uploadForm(name, bytes, mimeType = 'application/pdf') {
  const form = new FormData();
  form.append('resume', new Blob([bytes], { type: mimeType }), name);
  return form;
}

async function uploadResume(id, name, bytes, mimeType) {
  return fetch(`${baseUrl}/api/profile/resume`, {
    method: 'POST',
    headers: requestHeaders(id),
    body: uploadForm(name, bytes, mimeType),
  });
}

before(async () => {
  createUser(candidateId, 'candidate');
  createUser(otherCandidateId, 'candidate');
  createUser(recruiterId, 'recruiter');
  createUser(otherRecruiterId, 'recruiter');
  originalFindById = User.findById;
  originalFindOne = Application.findOne;
  User.findById = (id) => {
    const user = users.get(id.toString());
    return {
      then(resolve, reject) {
        return Promise.resolve(user).then(resolve, reject);
      },
      select() {
        return Promise.resolve(user);
      },
    };
  };
  recruiterApplication = {
    _id: applicationId,
    recruiter: recruiterId,
    candidate: candidateId,
    job: { recruiter: recruiterId },
  };
  Application.findOne = (filter) => ({
    populate() {
      const ownerMatches = filter.recruiter.toString() === recruiterId.toString();
      const idMatches = filter._id.toString() === applicationId.toString();
      return Promise.resolve(ownerMatches && idMatches ? recruiterApplication : null);
    },
  });

  server = createServer(app);
  await new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  User.findById = originalFindById;
  Application.findOne = originalFindOne;
  if (server) {
    await new Promise((resolve, reject) => {
      server.close((error) => (error ? reject(error) : resolve()));
    });
  }
  for (const storageKey of storedKeys) {
    const filePath = resolveResumePath(storageKey);
    if (existsSync(filePath)) {
      const { removeResume } = await import('../src/services/resumeStorage.js');
      await removeResume(storageKey);
    }
  }
});

test('candidate can upload, replace and download only private PDF metadata', async () => {
  const legacyProfileResponse = await fetch(`${baseUrl}/api/profile`, {
    headers: requestHeaders(candidateId),
  });
  const legacyProfile = await legacyProfileResponse.json();
  assert.equal(legacyProfileResponse.status, 200);
  assert.equal(Object.hasOwn(legacyProfile.user, 'resume'), false);
  assert.equal(JSON.stringify(legacyProfile).includes('legacy.example.test'), false);

  const firstUploadResponse = await uploadResume(candidateId, 'first-resume.pdf', pdfBuffer('first'));
  const firstUpload = await firstUploadResponse.json();
  assert.equal(firstUploadResponse.status, 200);
  assert.equal(firstUpload.resume.filename, 'first-resume.pdf');
  assert.equal(Object.hasOwn(firstUpload.resume, 'storageKey'), false);
  assert.equal(JSON.stringify(firstUpload).includes(env.resumeStorageDir), false);
  const firstStorageKey = users.get(candidateId.toString()).resumeFile.storageKey;
  for (const publicPath of [`/${firstStorageKey}`, `/private-resumes/${firstStorageKey}`]) {
    const publicResponse = await fetch(`${baseUrl}${publicPath}`);
    assert.equal(publicResponse.status, 404);
  }

  const downloadResponse = await fetch(`${baseUrl}/api/profile/resume/download`, {
    headers: requestHeaders(candidateId),
  });
  assert.equal(downloadResponse.status, 200);
  assert.equal(downloadResponse.headers.get('content-type'), 'application/pdf');
  assert.match(downloadResponse.headers.get('cache-control'), /no-store/);
  assert.equal(Buffer.from(await downloadResponse.arrayBuffer()).toString('ascii'), pdfBuffer('first').toString('ascii'));

  const replacementResponse = await uploadResume(candidateId, 'replacement.pdf', pdfBuffer('replacement'));
  const replacement = await replacementResponse.json();
  assert.equal(replacementResponse.status, 200);
  assert.equal(replacement.resume.filename, 'replacement.pdf');
  assert.equal(existsSync(resolveResumePath(firstStorageKey)), false);
  assert.equal(existsSync(resolveResumePath(users.get(candidateId.toString()).resumeFile.storageKey)), true);
});

test('upload rejects wrong extension, MIME, PDF content and files over 5 MB', async () => {
  const wrongExtension = await uploadResume(candidateId, 'resume.txt', pdfBuffer());
  assert.equal(wrongExtension.status, 415);

  const wrongMime = await uploadResume(candidateId, 'resume.pdf', pdfBuffer(), 'text/plain');
  assert.equal(wrongMime.status, 415);

  const invalidPdf = await uploadResume(candidateId, 'spoofed.pdf', Buffer.from('not a PDF'));
  assert.equal(invalidPdf.status, 415);

  const oversized = await uploadResume(candidateId, 'large.pdf', Buffer.alloc(5 * 1024 * 1024 + 1, 0x41));
  assert.equal(oversized.status, 413);
});

test('resume endpoints reject unauthenticated and non-candidate access', async () => {
  const unauthenticated = await fetch(`${baseUrl}/api/profile/resume/download`);
  assert.equal(unauthenticated.status, 401);

  const recruiterAccess = await fetch(`${baseUrl}/api/profile/resume/download`, {
    headers: requestHeaders(recruiterId),
  });
  assert.equal(recruiterAccess.status, 403);

  const secondCandidateUpload = await uploadResume(otherCandidateId, 'second-candidate.pdf', pdfBuffer('second-candidate'));
  assert.equal(secondCandidateUpload.status, 200);
  const secondCandidateDownload = await fetch(
    `${baseUrl}/api/profile/resume/download?userId=${candidateId}&storageKey=${users.get(candidateId.toString()).resumeFile.storageKey}`,
    {
      headers: requestHeaders(otherCandidateId),
    },
  );
  assert.equal(secondCandidateDownload.status, 200);
  assert.equal(
    Buffer.from(await secondCandidateDownload.arrayBuffer()).toString('ascii'),
    pdfBuffer('second-candidate').toString('ascii'),
  );
});

test('only the owning recruiter can download a resume through an application', async () => {
  const uploadResponse = await uploadResume(candidateId, 'applicant.pdf', pdfBuffer('applicant'));
  assert.equal(uploadResponse.status, 200);

  const authorized = await fetch(`${baseUrl}/api/applications/${applicationId}/resume`, {
    headers: requestHeaders(recruiterId),
  });
  assert.equal(authorized.status, 200);
  assert.equal(Buffer.from(await authorized.arrayBuffer()).toString('ascii'), pdfBuffer('applicant').toString('ascii'));

  const unrelatedRecruiter = await fetch(`${baseUrl}/api/applications/${applicationId}/resume`, {
    headers: requestHeaders(otherRecruiterId),
  });
  assert.equal(unrelatedRecruiter.status, 404);

  recruiterApplication.job.recruiter = otherRecruiterId;
  const inconsistentJobOwner = await fetch(`${baseUrl}/api/applications/${applicationId}/resume`, {
    headers: requestHeaders(recruiterId),
  });
  assert.equal(inconsistentJobOwner.status, 404);
});

test('legacy resume URL updates are no longer accepted', async () => {
  const response = await fetch(`${baseUrl}/api/profile`, {
    method: 'PUT',
    headers: {
      ...requestHeaders(candidateId),
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({ resume: 'https://external.example.test/resume.pdf' }),
  });
  assert.equal(response.status, 400);
});
