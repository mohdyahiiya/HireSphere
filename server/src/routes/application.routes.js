import { Router } from 'express';
import { body, param, query } from 'express-validator';
import {
  applyForJob,
  getMyApplications,
  getRecruiterApplications,
  downloadApplicantResume,
  updateApplicationStatus,
} from '../controllers/application.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { requireCsrf } from '../middleware/csrf.js';
import requestValidation, {
  validateBodyFields,
  validateQueryFields,
} from '../middleware/requestValidation.js';

const router = Router();

export const recruiterApplicationsPaginationRules = [
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('Page must be between 1 and 10000.'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50.'),
];

router.post(
  '/',
  authenticate,
  requireRole('candidate'),
  requireCsrf,
  validateBodyFields(['jobId']),
  body('jobId').isMongoId().withMessage('Job ID is invalid.'),
  requestValidation,
  asyncHandler(applyForJob),
);

router.get('/my', authenticate, requireRole('candidate'), asyncHandler(getMyApplications));
router.get(
  '/:id/resume',
  authenticate,
  requireRole('recruiter'),
  param('id').isMongoId().withMessage('Application ID is invalid.'),
  requestValidation,
  asyncHandler(downloadApplicantResume),
);

router.get(
  '/recruiter',
  authenticate,
  requireRole('recruiter'),
  validateQueryFields(['status', 'jobId', 'page', 'limit']),
  query('status').optional().isIn(['Pending', 'Accepted', 'Rejected']).withMessage('Choose a supported application status.'),
  query('jobId').optional().isMongoId().withMessage('Job ID is invalid.'),
  ...recruiterApplicationsPaginationRules,
  requestValidation,
  asyncHandler(getRecruiterApplications),
);

router.patch(
  '/:id/status',
  authenticate,
  requireRole('recruiter'),
  requireCsrf,
  validateBodyFields(['status']),
  param('id').isMongoId().withMessage('Application ID is invalid.'),
  body('status').isIn(['Pending', 'Accepted', 'Rejected']).withMessage('Choose a supported application status.'),
  requestValidation,
  asyncHandler(updateApplicationStatus),
);

export default router;
