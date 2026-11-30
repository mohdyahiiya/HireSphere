import User from '../models/User.js';

function serializeProfile(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    skills: user.skills,
    resume: user.resume,
    createdAt: user.createdAt,
  };
}

export async function getProfile(req, res) {
  return res.status(200).json({
    success: true,
    user: serializeProfile(req.user),
  });
}

export async function updateProfile(req, res) {
  const allowedFields = ['name', 'phone', 'skills', 'resume'];
  const updates = Object.fromEntries(
    allowedFields
      .filter((field) => Object.hasOwn(req.body, field))
      .map((field) => [field, req.body[field]]),
  );

  const user = await User.findByIdAndUpdate(
    req.user._id,
    { $set: updates },
    { new: true, runValidators: true },
  );

  return res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: serializeProfile(user),
  });
}
