import { randomBytes } from 'node:crypto';

const defaultMongoEndpoint = 'mongodb://127.0.0.1:27017';
const isolatedDatabasePattern = /^hiresphere_e2e_[a-z0-9]+_[a-f0-9]{16}$/;
const forbiddenDatabaseNames = new Set([
  'hiresphereapp',
  'hiresphere_phase7_test',
  'hiresphere_test',
]);

export function assertIsolatedDatabaseName(name) {
  const normalizedName = typeof name === 'string' ? name.toLowerCase() : '';
  if (
    !isolatedDatabasePattern.test(normalizedName)
    || forbiddenDatabaseNames.has(normalizedName)
    || normalizedName.includes('phase7')
  ) {
    throw new Error('E2E database name is not an allowed isolated HireSphere E2E name.');
  }

  return normalizedName;
}

export function assertDatabaseUriMatchesName(uri, expectedName) {
  const databaseName = assertIsolatedDatabaseName(expectedName);
  let parsedUri;

  try {
    parsedUri = new URL(uri);
  } catch {
    throw new Error('E2E MongoDB URI is invalid or does not target the isolated E2E database.');
  }

  if (
    !['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol)
    || parsedUri.pathname !== `/${databaseName}`
  ) {
    throw new Error('E2E MongoDB URI does not target the isolated E2E database.');
  }

  return databaseName;
}

export function createIsolatedDatabaseConfig(baseUri) {
  if (baseUri === undefined && (process.env.E2E_RUN_ID || process.env.E2E_DATABASE_NAME)) {
    const runId = process.env.E2E_RUN_ID;
    const databaseName = process.env.E2E_DATABASE_NAME;
    if (
      typeof runId !== 'string'
      || !/^[a-z0-9]+_[a-f0-9]{16}$/.test(runId)
      || databaseName !== `hiresphere_e2e_${runId}`
    ) {
      throw new Error('E2E run identity is invalid; refusing to reuse a database configuration.');
    }

    assertIsolatedDatabaseName(databaseName);
    const mongoUri = process.env.E2E_MONGODB_URI;
    assertDatabaseUriMatchesName(mongoUri, databaseName);
    const endpointUrl = new URL(process.env.E2E_MONGODB_ENDPOINT || mongoUri);
    endpointUrl.pathname = '';
    const mongoEndpoint = endpointUrl.toString();

    return Object.freeze({ databaseName, mongoEndpoint, mongoUri, runId });
  }

  const configuredUri = baseUri === undefined
    ? process.env.E2E_MONGODB_ENDPOINT || process.env.E2E_MONGODB_URI || defaultMongoEndpoint
    : baseUri;
  let parsedUri;

  try {
    parsedUri = new URL(configuredUri);
  } catch {
    throw new Error('E2E_MONGODB_URI must be a valid MongoDB endpoint without a database path.');
  }

  if (
    !['mongodb:', 'mongodb+srv:'].includes(parsedUri.protocol)
    || !parsedUri.hostname
    || (parsedUri.pathname !== '' && parsedUri.pathname !== '/')
    || parsedUri.hash
  ) {
    throw new Error('E2E_MONGODB_URI must be a database-path-free MongoDB endpoint; existing database URIs are rejected.');
  }

  const runId = `${Date.now().toString(36)}_${randomBytes(8).toString('hex')}`;
  const databaseName = assertIsolatedDatabaseName(`hiresphere_e2e_${runId}`);
  const mongoEndpoint = parsedUri.toString();
  parsedUri.pathname = `/${databaseName}`;

  return Object.freeze({
    databaseName,
    mongoEndpoint,
    mongoUri: parsedUri.toString(),
    runId,
  });
}
