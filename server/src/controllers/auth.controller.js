import bcrypt from 'bcryptjs';
import { randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import User from '../models/User.js';

function serializeUser(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    skills: user.skills,
    resume: user.resume,
    createdAt: user.createdAt,
  };
}

function createSession(user, res) {
  const csrfToken = randomBytes(32).toString('hex');
  const token = jwt.sign({ sub: user._id.toString(), csrf: csrfToken }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    issuer: 'hiresphere-api',
    audience: 'hiresphere-web',
  });
  res.set('Cache-Control', 'no-store');
  res.cookie(env.authCookieName, token, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.authCookieSameSite,
    path: '/api',
  });
  return csrfToken;
}

function clearSessionCookie(res) {
  res.clearCookie(env.authCookieName, {
    httpOnly: true,
    secure: env.isProduction,
    sameSite: env.authCookieSameSite,
    path: '/api',
  });
}

export async function register(req, res, next) {
  try {
    const { name, email, password, role } = req.body;
    const hashedPassword = await bcrypt.hash(password, 12);
    const user = await User.create({ name, email, password: hashedPassword, role });
    const csrfToken = createSession(user, res);

    return res.status(201).json({
      success: true,
      csrfToken,
      user: serializeUser(user),
    });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.email) {
      return res.status(409).json({ success: false, message: 'An account with this email already exists.' });
    }

    return next(error);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await User.findOne({ email }).select('+password');

    if (!user || !(await bcrypt.compare(password, user.password))) {
      return res.status(401).json({ success: false, message: 'Invalid email or password.' });
    }

    const csrfToken = createSession(user, res);
    return res.status(200).json({
      success: true,
      csrfToken,
      user: serializeUser(user),
    });
  } catch (error) {
    return next(error);
  }
}

export async function currentUser(req, res) {
  res.set('Cache-Control', 'no-store');
  return res.status(200).json({
    success: true,
    user: serializeUser(req.user),
    csrfToken: typeof req.auth?.csrf === 'string' ? req.auth.csrf : null,
  });
}

export async function logout(req, res) {
  res.set('Cache-Control', 'no-store');
  clearSessionCookie(res);
  return res.status(200).json({ success: true, message: 'You have been logged out.' });
}
