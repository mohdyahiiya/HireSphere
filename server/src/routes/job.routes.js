import { Router } from 'express';
import { body, param, query } from 'express-validator';
import { createJob, deleteJob, getJob, listJobs, listRecruiterJobs, updateJob } from '../controllers/job.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';
import { requireCsrf } from '../middleware/csrf.js';
import requestValidation, {
  validateBodyFields,
  validateQueryFields,
} from '../middleware/requestValidation.js';

const router = Router();

const jobFieldsValidation = [
  body('title').isString().trim().isLength({ min: 2, max: 120 }).withMessage('Title must be between 2 and 120 characters.'),
  body('company').isString().trim().isLength({ min: 1, max: 120 }).withMessage('Company name is required and must be at most 120 characters.'),
  body('location').isString().trim().isLength({ min: 1, max: 120 }).withMessage('Location is required and must be at most 120 characters.'),
  body('jobType').isIn(['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary']).withMessage('Choose a supported job type.'),
  body('salary').optional({ nullable: true }).isString().trim().isLength({ max: 120 }).withMessage('Salary must be at most 120 characters.'),
  body('description').isString().trim().isLength({ min: 20, max: 10000 }).withMessage('Description must be between 20 and 10000 characters.'),
  body('requirements').optional().isArray({ max: 40 }).withMessage('Requirements must be a list of up to 40 items.'),
  body('requirements.*').isString().trim().isLength({ min: 1, max: 250 }).withMessage('Each requirement must be between 1 and 250 characters.'),
  body('skills').optional().isArray({ max: 30 }).withMessage('Skills must be a list of up to 30 items.'),
  body('skills.*').isString().trim().isLength({ min: 1, max: 60 }).withMessage('Each skill must be between 1 and 60 characters.'),
];

const jobIdValidation = param('id').isMongoId().withMessage('Job ID is invalid.');
const jobBodyFields = ['title', 'company', 'location', 'jobType', 'salary', 'description', 'requirements', 'skills'];

export const jobListQueryRules = [
  query('search').optional().isString().trim().isLength({ max: 100 }).withMessage('Search must be at most 100 characters.'),
  query('location').optional().isString().trim().isLength({ max: 120 }).withMessage('Location filter must be at most 120 characters.'),
  query('jobType').optional().isIn(['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary']).withMessage('Choose a supported job type.'),
  query('page').optional().isInt({ min: 1, max: 10000 }).withMessage('Page must be a positive number.'),
  query('limit').optional().isInt({ min: 1, max: 50 }).withMessage('Limit must be between 1 and 50.'),
  query('sort').optional().isIn(['recentlyAdded', 'oldestFirst']).withMessage('Choose a supported job sort order.'),
];

router.get(
  '/',
  validateQueryFields(['search', 'location', 'jobType', 'page', 'limit', 'sort']),
  ...jobListQueryRules,
  requestValidation,
  asyncHandler(listJobs),
);

router.get('/mine', authenticate, requireRole('recruiter'), asyncHandler(listRecruiterJobs));

router.get(
  '/:id',
  jobIdValidation,
  requestValidation,
  asyncHandler(getJob),
);

router.post(
  '/',
  authenticate,
  requireRole('recruiter'),
  requireCsrf,
  validateBodyFields(jobBodyFields),
  jobFieldsValidation,
  requestValidation,
  asyncHandler(createJob),
);

router.put(
  '/:id',
  authenticate,
  requireRole('recruiter'),
  requireCsrf,
  validateBodyFields(jobBodyFields),
  jobIdValidation,
  jobFieldsValidation,
  requestValidation,
  asyncHandler(updateJob),
);

router.delete(
  '/:id',
  authenticate,
  requireRole('recruiter'),
  requireCsrf,
  jobIdValidation,
  requestValidation,
  asyncHandler(deleteJob),
);

export default router;
