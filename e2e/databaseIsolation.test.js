import assert from 'node:assert/strict';
import test from 'node:test';
import {
  assertDatabaseUriMatchesName,
  assertIsolatedDatabaseName,
  createIsolatedDatabaseConfig,
} from './databaseIsolation.js';

test('creates a unique database name under the isolated E2E prefix', () => {
  const first = createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017');
  const second = createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017');

  assert.match(first.databaseName, /^hiresphere_e2e_[a-z0-9]+_[a-f0-9]{16}$/);
  assert.notEqual(first.databaseName, second.databaseName);
  assert.equal(new URL(first.mongoUri).pathname, `/${first.databaseName}`);
  assertDatabaseUriMatchesName(first.mongoUri, first.databaseName);
});

test('rejects existing database paths and database names outside the isolated namespace', () => {
  assert.throws(
    () => createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017/HireSphereApp'),
    /database-path-free/,
  );
  assert.throws(
    () => createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017/HireSpherePhase7Test'),
    /database-path-free/,
  );
  assert.throws(
    () => assertIsolatedDatabaseName('HireSphereApp'),
    /not an allowed isolated/,
  );
  assert.throws(
    () => assertIsolatedDatabaseName('hiresphere_e2e_phase7_abcdef0123456789'),
    /not an allowed isolated/,
  );
});

test('rejects a URI that does not match the generated isolated database', () => {
  const { mongoUri, databaseName } = createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017');

  assert.throws(
    () => assertDatabaseUriMatchesName(mongoUri, 'hiresphereapp'),
    /not an allowed isolated/,
  );
  assert.throws(
    () => assertDatabaseUriMatchesName('mongodb://127.0.0.1:27017/HireSphereApp', databaseName),
    /does not target the isolated/,
  );
});

test('reuses the same generated database configuration when a Playwright worker reloads config', () => {
  const environmentKeys = [
    'E2E_MONGODB_URI',
    'E2E_MONGODB_ENDPOINT',
    'E2E_DATABASE_NAME',
    'E2E_RUN_ID',
  ];
  const previousEnvironment = Object.fromEntries(
    environmentKeys.map((key) => [key, process.env[key]]),
  );

  try {
    const generated = createIsolatedDatabaseConfig('mongodb://127.0.0.1:27017');
    process.env.E2E_MONGODB_URI = generated.mongoUri;
    process.env.E2E_MONGODB_ENDPOINT = generated.mongoEndpoint;
    process.env.E2E_DATABASE_NAME = generated.databaseName;
    process.env.E2E_RUN_ID = generated.runId;

    assert.deepEqual(createIsolatedDatabaseConfig(), generated);
  } finally {
    for (const key of environmentKeys) {
      if (previousEnvironment[key] === undefined) {
        delete process.env[key];
      } else {
        process.env[key] = previousEnvironment[key];
      }
    }
  }
});
