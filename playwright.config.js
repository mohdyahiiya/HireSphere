import { randomBytes } from 'node:crypto';
import { defineConfig } from '@playwright/test';
import { createIsolatedDatabaseConfig } from './e2e/databaseIsolation.js';

const database = createIsolatedDatabaseConfig();
const apiPort = 5017;
const webPort = 5177;
const apiUrl = `http://127.0.0.1:${apiPort}/api`;
const webUrl = `http://127.0.0.1:${webPort}`;

process.env.E2E_MONGODB_URI = database.mongoUri;
process.env.E2E_MONGODB_ENDPOINT = database.mongoEndpoint;
process.env.E2E_DATABASE_NAME = database.databaseName;
process.env.E2E_RUN_ID = database.runId;
process.env.E2E_API_URL = apiUrl;

export default defineConfig({
  testDir: './e2e',
  testMatch: '**/*.spec.js',
  globalSetup: './server/e2e/global-setup.js',
  fullyParallel: false,
  forbidOnly: true,
  workers: 1,
  retries: 0,
  timeout: 60000,
  expect: { timeout: 12000 },
  reporter: 'list',
  outputDir: 'test-results/e2e',
  use: {
    baseURL: webUrl,
    trace: 'off',
    screenshot: 'off',
    video: 'off',
    actionTimeout: 12000,
    navigationTimeout: 20000,
  },
  projects: [
    {
      name: 'desktop-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 1440, height: 1000 },
      },
    },
    {
      name: 'mobile-chromium',
      use: {
        browserName: 'chromium',
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  webServer: [
    {
      command: 'node server/src/server.js',
      url: `${apiUrl}/health`,
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        NODE_ENV: 'test',
        PORT: String(apiPort),
        CLIENT_URL: webUrl,
        TRUST_PROXY_HOPS: '0',
        AUTH_COOKIE_SAME_SITE: 'strict',
        MONGODB_URI: database.mongoUri,
        JWT_SECRET: randomBytes(48).toString('hex'),
        JWT_EXPIRES_IN: '2h',
      },
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${webPort} --strictPort`,
      url: webUrl,
      reuseExistingServer: false,
      timeout: 120000,
      env: {
        VITE_API_URL: apiUrl,
      },
    },
  ],
});
