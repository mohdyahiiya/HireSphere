import Application from '../models/Application.js';
import Job from '../models/Job.js';

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function jobFields(body) {
  return {
    title: body.title,
    company: body.company,
    location: body.location,
    jobType: body.jobType,
    salary: body.salary || '',
    description: body.description,
    requirements: body.requirements || [],
    skills: body.skills || [],
  };
}

export async function listJobs(req, res) {
  const page = Number(req.query.page || 1);
  const limit = Number(req.query.limit || 20);
  const sortDirection = req.query.sort === 'oldestFirst' ? 1 : -1;
  const filter = {};
  const searchTerm = req.query.search;

  if (searchTerm) {
    const search = new RegExp(escapeRegex(searchTerm), 'i');
    filter.$or = [
      { title: search },
      { company: search },
      { location: search },
      { description: search },
      { skills: search },
    ];
  }

  if (req.query.location) {
    filter.location = new RegExp(escapeRegex(req.query.location), 'i');
  }

  if (req.query.jobType) {
    filter.jobType = req.query.jobType;
  }

  const [jobs, total] = await Promise.all([
    Job.find(filter).sort({ createdAt: sortDirection, _id: sortDirection }).skip((page - 1) * limit).limit(limit),
    Job.countDocuments(filter),
  ]);

  return res.status(200).json({
    success: true,
    jobs,
    pagination: {
      page,
      limit,
      total,
      pages: Math.ceil(total / limit),
    },
  });
}

export async function listRecruiterJobs(req, res) {
  const jobs = await Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 });
  const applicationCounts = await Application.aggregate([
    { $match: { recruiter: req.user._id } },
    { $group: { _id: '$job', count: { $sum: 1 } } },
  ]);
  const countsByJob = new Map(applicationCounts.map(({ _id, count }) => [_id.toString(), count]));

  return res.status(200).json({
    success: true,
    jobs: jobs.map((job) => ({
      ...job.toObject(),
      applicationCount: countsByJob.get(job._id.toString()) || 0,
    })),
  });
}

export async function getJob(req, res) {
  const job = await Job.findById(req.params.id);
  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found.' });
  }

  return res.status(200).json({ success: true, job });
}

export async function createJob(req, res) {
  const job = await Job.create({
    ...jobFields(req.body),
    recruiter: req.user._id,
  });

  return res.status(201).json({ success: true, job });
}

export async function updateJob(req, res) {
  const job = await Job.findOneAndUpdate(
    { _id: req.params.id, recruiter: req.user._id },
    jobFields(req.body),
    { new: true, runValidators: true },
  );

  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found.' });
  }

  return res.status(200).json({ success: true, job });
}

export async function deleteJob(req, res) {
  const job = await Job.findOne({ _id: req.params.id, recruiter: req.user._id });
  if (!job) {
    return res.status(404).json({ success: false, message: 'Job not found.' });
  }

  const hasApplications = await Application.exists({ job: job._id });
  if (hasApplications) {
    return res.status(409).json({
      success: false,
      message: 'This job has applications and cannot be deleted without removing application history.',
    });
  }

  await job.deleteOne();
  return res.status(200).json({ success: true, message: 'Job deleted successfully.' });
}
