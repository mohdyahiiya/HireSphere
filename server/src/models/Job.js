import mongoose from 'mongoose';

const jobSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Job title is required.'],
      trim: true,
      minlength: [2, 'Job title must be at least 2 characters long.'],
      maxlength: [120, 'Job title cannot exceed 120 characters.'],
    },
    company: {
      type: String,
      required: [true, 'Company name is required.'],
      trim: true,
      maxlength: [120, 'Company name cannot exceed 120 characters.'],
    },
    location: {
      type: String,
      required: [true, 'Location is required.'],
      trim: true,
      maxlength: [120, 'Location cannot exceed 120 characters.'],
    },
    jobType: {
      type: String,
      enum: ['Full-time', 'Part-time', 'Contract', 'Internship', 'Temporary'],
      required: [true, 'Job type is required.'],
    },
    salary: {
      type: String,
      trim: true,
      maxlength: [120, 'Salary cannot exceed 120 characters.'],
    },
    description: {
      type: String,
      required: [true, 'Job description is required.'],
      trim: true,
      minlength: [20, 'Description must be at least 20 characters long.'],
      maxlength: [10000, 'Description cannot exceed 10000 characters.'],
    },
    requirements: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    skills: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    recruiter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Recruiter is required.'],
    },
  },
  { timestamps: true },
);

jobSchema.index({ title: 'text', company: 'text', description: 'text', skills: 'text' });
jobSchema.index({ location: 1, jobType: 1, createdAt: -1 });

const Job = mongoose.models.Job || mongoose.model('Job', jobSchema);

export default Job;
