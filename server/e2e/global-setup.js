import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import mongoose from 'mongoose';
import Application from '../src/models/Application.js';
import ContactMessage from '../src/models/ContactMessage.js';
import Job from '../src/models/Job.js';
import User from '../src/models/User.js';
import { assertDatabaseUriMatchesName } from '../../e2e/databaseIsolation.js';

export default async function globalSetup() {
  const mongoUri = process.env.E2E_MONGODB_URI;
  const databaseName = process.env.E2E_DATABASE_NAME;
  const runId = process.env.E2E_RUN_ID;
  assertDatabaseUriMatchesName(mongoUri, databaseName);
  console.log(`Playwright isolated database: ${databaseName}`);

  if (!runId || !/^[a-z0-9]+_[a-f0-9]{16}$/.test(runId)) {
    throw new Error('E2E run identity is missing or invalid.');
  }

  const accounts = {
    admin: {
      email: `admin-${runId}@example.com`,
      password: randomBytes(24).toString('base64url'),
    },
    candidate: {
      password: randomBytes(24).toString('base64url'),
    },
    recruiter: {
      password: randomBytes(24).toString('base64url'),
    },
  };
  process.env.E2E_ADMIN_EMAIL = accounts.admin.email;
  process.env.E2E_ADMIN_PASSWORD = accounts.admin.password;
  process.env.E2E_CANDIDATE_PASSWORD = accounts.candidate.password;
  process.env.E2E_RECRUITER_PASSWORD = accounts.recruiter.password;

  try {
    await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
  } catch {
    throw new Error('Could not connect to the isolated E2E MongoDB endpoint. Check local MongoDB availability and E2E_MONGODB_URI.');
  }

  try {
    if (mongoose.connection.name !== databaseName) {
      throw new Error('MongoDB connected to a database other than the isolated E2E database.');
    }

    await Promise.all([
      User.init(),
      Job.init(),
      Application.init(),
      ContactMessage.init(),
    ]);
    await User.create({
      name: `E2E Admin ${runId}`,
      email: accounts.admin.email,
      password: await bcrypt.hash(accounts.admin.password, 12),
      role: 'admin',
    });
  } finally {
    await mongoose.disconnect();
  }
}
