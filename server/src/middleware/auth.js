import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';
import asyncHandler from './asyncHandler.js';

export const authenticate = asyncHandler(async (req, res, next) => {
  const authorization = req.get('authorization') || '';
  const bearerMatch = authorization.match(/^Bearer\s+(.+)$/i);
  const cookieToken = req.cookies?.[env.authCookieName];
  const token = cookieToken || bearerMatch?.[1];
  const authType = cookieToken ? 'cookie' : 'bearer';

  if (!token) {
    return res.status(401).json({ success: false, message: 'Authentication is required.' });
  }

  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, {
      issuer: 'hiresphere-api',
      audience: 'hiresphere-web',
      algorithms: ['HS256'],
    });
  } catch {
    return res.status(401).json({ success: false, message: 'Your session is invalid or has expired.' });
  }

  if (typeof payload !== 'object' || typeof payload.sub !== 'string') {
    return res.status(401).json({ success: false, message: 'Your session is invalid or has expired.' });
  }

  const user = await User.findById(payload.sub);
  if (!user) {
    return res.status(401).json({ success: false, message: 'Your account could not be found.' });
  }

  req.user = user;
  req.auth = payload;
  req.authType = authType;
  return next();
});

export function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({ success: false, message: 'You do not have permission to access this resource.' });
    }

    return next();
  };
}
