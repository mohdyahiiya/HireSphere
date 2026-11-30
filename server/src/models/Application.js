import mongoose from 'mongoose';

const applicationSchema = new mongoose.Schema({
  candidate: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Candidate is required.'],
  },
  job: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Job',
    required: [true, 'Job is required.'],
  },
  recruiter: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Recruiter is required.'],
  },
  status: {
    type: String,
    enum: ['Pending', 'Accepted', 'Rejected'],
    default: 'Pending',
    required: true,
  },
  appliedAt: {
    type: Date,
    default: Date.now,
  },
});

applicationSchema.index({ candidate: 1, job: 1 }, { unique: true });
applicationSchema.index({ candidate: 1, status: 1, appliedAt: -1 });
applicationSchema.index({ recruiter: 1, status: 1, appliedAt: -1 });

const Application = mongoose.models.Application || mongoose.model('Application', applicationSchema);

export default Application;
