import Application from '../models/Application.js';
import Job from '../models/Job.js';

export async function getCandidateDashboard(req, res) {
  const [totalApplications, pendingApplications, acceptedApplications, rejectedApplications, recentApplications] = await Promise.all([
    Application.countDocuments({ candidate: req.user._id }),
    Application.countDocuments({ candidate: req.user._id, status: 'Pending' }),
    Application.countDocuments({ candidate: req.user._id, status: 'Accepted' }),
    Application.countDocuments({ candidate: req.user._id, status: 'Rejected' }),
    Application.find({ candidate: req.user._id })
      .populate('job', 'title company location jobType salary')
      .sort({ appliedAt: -1 })
      .limit(5),
  ]);

  return res.status(200).json({
    success: true,
    stats: {
      totalApplications,
      pendingApplications,
      acceptedApplications,
      rejectedApplications,
    },
    recentApplications,
  });
}

export async function getRecruiterDashboard(req, res) {
  const [totalJobs, totalApplications, pendingApplications, acceptedApplications, recentJobs, applicationCounts] = await Promise.all([
    Job.countDocuments({ recruiter: req.user._id }),
    Application.countDocuments({ recruiter: req.user._id }),
    Application.countDocuments({ recruiter: req.user._id, status: 'Pending' }),
    Application.countDocuments({ recruiter: req.user._id, status: 'Accepted' }),
    Job.find({ recruiter: req.user._id }).sort({ createdAt: -1 }).limit(5),
    Application.aggregate([
      { $match: { recruiter: req.user._id } },
      { $group: { _id: '$job', count: { $sum: 1 } } },
    ]),
  ]);
  const countsByJob = new Map(applicationCounts.map(({ _id, count }) => [_id.toString(), count]));

  return res.status(200).json({
    success: true,
    stats: {
      totalJobs,
      totalApplications,
      pendingApplications,
      acceptedApplications,
    },
    recentJobs: recentJobs.map((job) => ({
      ...job.toObject(),
      applicationCount: countsByJob.get(job._id.toString()) || 0,
    })),
  });
}
