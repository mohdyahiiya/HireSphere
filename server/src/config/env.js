import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import dotenv from 'dotenv';

dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)) });

const serverDirectory = fileURLToPath(new URL('../../', import.meta.url));
const resumeStorageSetting = process.env.RESUME_STORAGE_DIR || 'private-resumes';
const port = Number(process.env.PORT || 5000);
const nodeEnv = process.env.NODE_ENV || 'development';
const clientUrlValue = process.env.CLIENT_URL || 'http://localhost:5173';
const trustProxyHops = Number(process.env.TRUST_PROXY_HOPS || 0);
const authCookieSameSite = process.env.AUTH_COOKIE_SAME_SITE || 'strict';

if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be a valid TCP port between 1 and 65535.');
}

if (!Number.isInteger(trustProxyHops) || trustProxyHops < 0) {
  throw new Error('TRUST_PROXY_HOPS must be a non-negative integer.');
}

let clientUrl;
try {
  const parsedClientUrl = new URL(clientUrlValue);
  if (
    !['http:', 'https:'].includes(parsedClientUrl.protocol)
    || parsedClientUrl.username
    || parsedClientUrl.password
    || parsedClientUrl.pathname !== '/'
    || parsedClientUrl.search
    || parsedClientUrl.hash
  ) {
    throw new Error();
  }
  clientUrl = parsedClientUrl.origin;
} catch {
  throw new Error('CLIENT_URL must be a valid HTTP(S) origin without a path.');
}

if (nodeEnv === 'production' && !clientUrl.startsWith('https://')) {
  throw new Error('CLIENT_URL must use HTTPS in production.');
}

if (!['strict', 'lax', 'none'].includes(authCookieSameSite)) {
  throw new Error('AUTH_COOKIE_SAME_SITE must be strict, lax, or none.');
}

if (authCookieSameSite === 'none' && nodeEnv !== 'production') {
  throw new Error('AUTH_COOKIE_SAME_SITE=none is allowed only in production over HTTPS.');
}

export const env = {
  port,
  nodeEnv,
  isProduction: nodeEnv === 'production',
  clientUrl,
  trustProxyHops,
  authCookieSameSite,
  resumeStorageDir: resolve(serverDirectory, resumeStorageSetting),
  mongoUri: process.env.MONGODB_URI,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  authCookieName: 'hiresphere_auth',
};

if (!env.jwtSecret || Buffer.byteLength(env.jwtSecret, 'utf8') < 32 || env.jwtSecret.startsWith('replace-this-')) {
  throw new Error('JWT_SECRET must be set to a unique secret with at least 32 characters.');
}
