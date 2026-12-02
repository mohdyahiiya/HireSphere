import assert from 'node:assert/strict';
import test from 'node:test';
import mongoose from 'mongoose';
import Application from '../src/models/Application.js';
import ContactMessage from '../src/models/ContactMessage.js';
import Job from '../src/models/Job.js';
import User from '../src/models/User.js';

test('User validates account roles and rejects malformed email addresses', async () => {
  const user = new User({
    name: 'Jordan Lee',
    email: 'not-an-email',
    password: 'valid-password',
    role: 'administrator',
  });

  await assert.rejects(user.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.email);
    assert.ok(error.errors.role);
    return true;
  });
});

test('private resume metadata validates size and keeps the storage key excluded by default', async () => {
  assert.equal(User.schema.path('resumeFile.storageKey').options.select, false);

  const user = new User({
    name: 'Jordan Lee',
    email: 'jordan@example.test',
    password: 'valid-password',
    resumeFile: {
      storageKey: '../../public/resume.pdf',
      filename: 'resume.pdf',
      mimeType: 'application/pdf',
      size: 5 * 1024 * 1024 + 1,
    },
  });

  await assert.rejects(user.validate(), (error) => {
    assert.ok(error.errors['resumeFile.storageKey']);
    assert.ok(error.errors['resumeFile.size']);
    return true;
  });
});

test('Job requires its core fields and a supported job type', async () => {
  const job = new Job({
    title: 'Frontend Engineer',
    company: 'HireSphere',
    location: 'Remote',
    jobType: 'Permanent',
    description: 'Build accessible web experiences with a collaborative product team.',
    recruiter: new mongoose.Types.ObjectId(),
  });

  await assert.rejects(job.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.jobType);
    return true;
  });
});

test('Application defaults to Pending and prevents duplicate candidate/job pairs', async () => {
  const application = new Application({
    candidate: new mongoose.Types.ObjectId(),
    job: new mongoose.Types.ObjectId(),
    recruiter: new mongoose.Types.ObjectId(),
  });

  await application.validate();
  assert.equal(application.status, 'Pending');
  assert.ok(application.appliedAt instanceof Date);
  assert.ok(Application.schema.indexes().some(([fields, options]) => (
    fields.candidate === 1 && fields.job === 1 && options.unique === true
  )));
});

test('Contact messages require valid contact details and a supported topic', async () => {
  const message = new ContactMessage({
    name: 'Taylor Green',
    email: 'invalid-email',
    topic: 'Other',
    message: 'Please help me with my account.',
  });

  await assert.rejects(message.validate(), (error) => {
    assert.ok(error instanceof mongoose.Error.ValidationError);
    assert.ok(error.errors.email);
    assert.ok(error.errors.topic);
    return true;
  });
});
