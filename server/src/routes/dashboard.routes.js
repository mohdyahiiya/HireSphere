import { Router } from 'express';
import { getCandidateDashboard, getRecruiterDashboard } from '../controllers/dashboard.controller.js';
import { authenticate, requireRole } from '../middleware/auth.js';
import asyncHandler from '../middleware/asyncHandler.js';

const router = Router();

router.get('/candidate', authenticate, requireRole('candidate'), asyncHandler(getCandidateDashboard));
router.get('/recruiter', authenticate, requireRole('recruiter'), asyncHandler(getRecruiterDashboard));

export default router;
