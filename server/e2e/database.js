import mongoose from 'mongoose';
import Application from '../src/models/Application.js';
import ContactMessage from '../src/models/ContactMessage.js';
import Job from '../src/models/Job.js';
import User from '../src/models/User.js';
import { assertDatabaseUriMatchesName } from '../../e2e/databaseIsolation.js';

export { Application, ContactMessage, Job, User };

export async function connectToE2EDatabase() {
  const mongoUri = process.env.E2E_MONGODB_URI;
  const databaseName = assertDatabaseUriMatchesName(
    mongoUri,
    process.env.E2E_DATABASE_NAME,
  );

  if (mongoose.connection.readyState === 1) {
    if (mongoose.connection.name !== databaseName) {
      throw new Error('E2E persistence check found a non-isolated MongoDB connection.');
    }
    return;
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 15000 });
  if (mongoose.connection.name !== databaseName) {
    await mongoose.disconnect();
    throw new Error('E2E persistence check connected to an unexpected database.');
  }
}

export async function disconnectFromE2EDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
