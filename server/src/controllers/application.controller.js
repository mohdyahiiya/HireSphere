import Application from '../models/Application.js';
import Job from '../models/Job.js';
import User from '../models/User.js';
import { downloadResumeForApplication } from '../services/resumeAccess.js';

export async function applyForJob(req, res, next) {
  const job = await Job.findById(req.body.jobId);
  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found.' });
  }

  try {
    const application = await Application.create({
      candidate: req.user._id,
      job: job._id,
      recruiter: job.recruiter,
    });

    return res.status(201).json({ success: true, application });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'You have already applied for this job.' });
    }

    return next(error);
  }
}

export async function getMyApplications(req, res) {
  const applications = await Application.find({ candidate: req.user._id })
    .populate('job', 'title company location jobType salary')
    .sort({ appliedAt: -1 });

  return res.status(200).json({ success: true, applications });
}

export async function getRecruiterApplications(req, res) {
  const filter = { recruiter: req.user._id };
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  if (req.query.status) {
    filter.status = req.query.status;
  }
  if (req.query.jobId) {
    filter.job = req.query.jobId;
  }

  const [applications, total] = await Promise.all([
    Application.find(filter)
      .populate('candidate', 'name email phone skills resumeFile.filename resumeFile.mimeType resumeFile.size resumeFile.uploadedAt')
      .populate('job', 'title company location jobType salary')
      .sort({ appliedAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Application.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    applications,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}

export async function downloadApplicantResume(req, res) {
  return downloadResumeForApplication(req, res, {
    Application,
    User,
  });
}

export async function updateApplicationStatus(req, res) {
  const application = await Application.findOneAndUpdate(
    { _id: req.params.id, recruiter: req.user._id },
    { status: req.body.status },
    { new: true, runValidators: true },
  )
    .populate('candidate', 'name email phone skills resumeFile.filename resumeFile.mimeType resumeFile.size resumeFile.uploadedAt')
    .populate('job', 'title company location jobType salary');

  if (!application) {
    return res.status(404).json({ success: false, message: 'Application not found.' });
  }

  return res.status(200).json({ success: true, application });
}
