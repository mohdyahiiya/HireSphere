import { fileTypeFromBuffer } from 'file-type';
import User from '../models/User.js';
import { saveResume, removeResume } from '../services/resumeStorage.js';
import { streamPrivateResume } from '../services/resumeAccess.js';

function serializeResume(resumeFile) {
  if (!resumeFile) return null;
  return {
    filename: resumeFile.filename,
    mimeType: resumeFile.mimeType,
    size: resumeFile.size,
    uploadedAt: resumeFile.uploadedAt,
  };
}

function serializeProfile(user) {
  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    role: user.role,
    phone: user.phone,
    skills: user.skills,
    resumeFile: serializeResume(user.resumeFile),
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
  const allowedFields = ['name', 'phone', 'skills'];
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

export async function getMyResume(req, res) {
  return res.status(200).json({
    success: true,
    resume: serializeResume(req.user.resumeFile),
  });
}

export async function downloadMyResume(req, res) {
  const user = await User.findById(req.user._id).select('+resumeFile.storageKey');
  if (!user?.resumeFile) {
    return res.status(404).json({ success: false, message: 'No resume is available.' });
  }
  return streamPrivateResume(res, user.resumeFile);
}

export async function replaceMyResume(req, res) {
  const file = req.file;
  const buffer = file.buffer;
  const detectedType = await fileTypeFromBuffer(buffer);
  const tail = buffer.subarray(Math.max(0, buffer.length - 2048)).toString('latin1');
  if (
    buffer.subarray(0, 5).toString('ascii') !== '%PDF-'
    || detectedType?.ext !== 'pdf'
    || detectedType?.mime !== 'application/pdf'
    || !tail.includes('%%EOF')
  ) {
    return res.status(415).json({ success: false, message: 'Resume must contain a valid PDF file.' });
  }

  const user = await User.findById(req.user._id).select('+resumeFile.storageKey');
  if (!user) {
    return res.status(404).json({ success: false, message: 'Account could not be found.' });
  }

  const storageKey = await saveResume(buffer);
  const previousStorageKey = user.resumeFile?.storageKey;
  const filename = file.originalname
    .replace(/[\\/\u0000-\u001f\u007f]/g, '_')
    .trim()
    .slice(0, 180) || 'resume.pdf';

  user.resumeFile = {
    storageKey,
    filename,
    mimeType: 'application/pdf',
    size: buffer.length,
    uploadedAt: new Date(),
  };

  try {
    await user.save();
  } catch (error) {
    await removeResume(storageKey);
    throw error;
  }

  let cleanupWarning = false;
  if (previousStorageKey && previousStorageKey !== storageKey) {
    try {
      await removeResume(previousStorageKey);
    } catch (error) {
      cleanupWarning = true;
      console.error('Previous resume cleanup failed', { name: error?.name || 'Error' });
    }
  }

  return res.status(200).json({
    success: true,
    message: cleanupWarning
      ? 'Resume updated, but the previous private file could not be removed.'
      : 'Resume uploaded successfully.',
    resume: serializeResume(user.resumeFile),
    cleanupWarning,
  });
}

