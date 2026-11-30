import { timingSafeEqual } from 'node:crypto';
import { env } from '../config/env.js';

const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

export function verifyRequestOrigin(req, res, next) {
  if (safeMethods.has(req.method)) {
    return next();
  }

  const origin = req.get('origin');
  if (origin && origin !== env.clientUrl) {
    return res.status(403).json({
      success: false,
      message: 'Requests from this origin are not allowed.',
    });
  }

  return next();
}

export function requireCsrf(req, res, next) {
  if (req.authType !== 'cookie') {
    return next();
  }

  const expected = req.auth?.csrf;
  const supplied = req.get('x-csrf-token');
  if (
    typeof expected !== 'string'
    || typeof supplied !== 'string'
    || expected.length !== supplied.length
    || !timingSafeEqual(Buffer.from(expected), Buffer.from(supplied))
  ) {
    return res.status(403).json({
      success: false,
      message: 'Your session verification failed. Please sign in again.',
    });
  }

  return next();
}
