import { Router } from 'express';
import { body } from 'express-validator';
import {
  downloadMyResume,
  getMyResume,
  getProfile,
  replaceMyResume,
  updateProfile,
} from '../controllers/profile.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { requireCsrf } from '../middleware/csrf.js';
import { handleResumeUpload } from '../middleware/resumeUpload.js';
import requestValidation, { validateBodyFields } from '../middleware/requestValidation.js';

const router = Router();
const profileFields = ['name', 'phone', 'skills'];

router.get('/', authenticate, asyncHandler(getProfile));
router.get('/resume', authenticate, requireRole('candidate'), asyncHandler(getMyResume));
router.get('/resume/download', authenticate, requireRole('candidate'), asyncHandler(downloadMyResume));
router.post(
  '/resume',
  authenticate,
  requireRole('candidate'),
  requireCsrf,
  handleResumeUpload,
  asyncHandler(replaceMyResume),
);

router.put(
  '/',
  authenticate,
  requireCsrf,
  validateBodyFields(profileFields, { requireAtLeastOne: true }),
  body('name').optional().isString().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be between 2 and 80 characters.'),
  body('phone').optional().isString().trim().isLength({ max: 30 }).withMessage('Phone number must be at most 30 characters.'),
  body('skills').optional().isArray({ max: 30 }).withMessage('Skills must be a list of up to 30 items.'),
  body('skills.*').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each skill must be between 1 and 60 characters.'),
  requestValidation,
  asyncHandler(updateProfile),
);

export default router;
