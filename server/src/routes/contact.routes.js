import { Router } from 'express';
import { body } from 'express-validator';
import { createContactMessage } from '../controllers/contact.controller.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { contactRateLimit } from '../middleware/rateLimits.js';
import requestValidation, { validateBodyFields } from '../middleware/requestValidation.js';

const router = Router();

router.post(
  '/',
  contactRateLimit,
  validateBodyFields(['name', 'email', 'topic', 'message']),
  body('name').isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters.'),
  body('email').isEmail().withMessage('Enter a valid email address.').normalizeEmail(),
  body('topic').isIn(['Finding a job', 'Hiring talent', 'Something else']).withMessage('Choose a supported contact topic.'),
  body('message').isString().trim().isLength({ min: 10, max: 5000 }).withMessage('Message must be between 10 and 5000 characters.'),
  requestValidation,
  asyncHandler(createContactMessage),
);

export default router;
