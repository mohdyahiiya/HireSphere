import { Router } from 'express';
import { body } from 'express-validator';
import { currentUser, login, logout, register } from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { requireCsrf } from '../middleware/csrf.js';
import { authRateLimit } from '../middleware/rateLimits.js';
import requestValidation, { validateBodyFields } from '../middleware/requestValidation.js';

const router = Router();

const emailRule = body('email')
  .trim()
  .isEmail()
  .withMessage('Enter a valid email address.')
  .normalizeEmail();

router.post(
  '/register',
  authRateLimit,
  validateBodyFields(['name', 'email', 'password', 'role']),
  body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters.'),
  emailRule,
  body('password')
    .isLength({ min: 8 })
    .withMessage('Password must be at least 8 characters long.')
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must be no more than 72 bytes.'),
  body('role').isIn(['candidate', 'recruiter']).withMessage('Choose candidate or recruiter as your account type.'),
  requestValidation,
  asyncHandler(register),
);

router.post(
  '/login',
  authRateLimit,
  validateBodyFields(['email', 'password']),
  emailRule,
  body('password')
    .isLength({ min: 1 })
    .withMessage('Password is required.')
    .custom((password) => Buffer.byteLength(password, 'utf8') <= 72)
    .withMessage('Password must be no more than 72 bytes.'),
  requestValidation,
  asyncHandler(login),
);

router.get('/me', authenticate, asyncHandler(currentUser));
router.post('/logout', authenticate, requireCsrf, asyncHandler(logout));

export default router;
