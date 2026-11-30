import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  listContactMessages,
  updateContactMessageReadStatus,
} from '../controllers/admin.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { requireCsrf } from '../middleware/csrf.js';
import requestValidation, {
  validateBodyFields,
  validateQueryFields,
} from '../middleware/requestValidation.js';

const router = Router();

router.get(
  '/contact-messages',
  authenticate,
  requireRole('admin'),
  validateQueryFields(['page', 'limit']),
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('Page must be a positive number.'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50.'),
  requestValidation,
  asyncHandler(listContactMessages),
);

router.patch(
  '/contact-messages/:id/read-status',
  authenticate,
  requireRole('admin'),
  requireCsrf,
  validateBodyFields(['isRead']),
  param('id').isMongoId().withMessage('Contact message ID is invalid.'),
  body('isRead').isBoolean().toBoolean().withMessage('Read status must be true or false.'),
  requestValidation,
  asyncHandler(updateContactMessageReadStatus),
);

export default router;
