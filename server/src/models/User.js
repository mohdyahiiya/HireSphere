import mongoose from 'mongoose';

const resumeFileSchema = new mongoose.Schema(
  {
    storageKey: {
      type: String,
      required: true,
      select: false,
      match: [/^[0-9a-f-]{36}\.pdf$/, 'Resume storage key is invalid.'],
    },
    filename: {
      type: String,
      required: true,
      trim: true,
      maxlength: [180, 'Resume filename cannot exceed 180 characters.'],
    },
    mimeType: {
      type: String,
      enum: ['application/pdf'],
      default: 'application/pdf',
      required: true,
    },
    size: {
      type: Number,
      required: true,
      min: 1,
      max: 5 * 1024 * 1024,
    },
    uploadedAt: {
      type: Date,
      default: Date.now,
      required: true,
    },
  },
  { _id: false },
);

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required.'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters long.'],
      maxlength: [80, 'Name cannot exceed 80 characters.'],
    },
    email: {
      type: String,
      required: [true, 'Email is required.'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Enter a valid email address.'],
      maxlength: [254, 'Email cannot exceed 254 characters.'],
    },
    password: {
      type: String,
      required: [true, 'Password is required.'],
      minlength: [8, 'Password must be at least 8 characters long.'],
      select: false,
    },
    role: {
      type: String,
      enum: ['candidate', 'recruiter', 'admin'],
      default: 'candidate',
      required: true,
    },
    phone: {
      type: String,
      trim: true,
      maxlength: [30, 'Phone number cannot exceed 30 characters.'],
    },
    skills: {
      type: [{ type: String, trim: true }],
      default: [],
    },
    resume: {
      type: String,
      trim: true,
      maxlength: [2048, 'Resume link cannot exceed 2048 characters.'],
    },
    resumeFile: {
      type: resumeFileSchema,
      default: undefined,
    },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

export default User;
