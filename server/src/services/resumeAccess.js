import { createReadStream } from 'node:fs';
import { stat } from 'node:fs/promises';
import { basename } from 'node:path';
import { resolveResumePath } from './resumeStorage.js';

export async function streamPrivateResume(res, resumeFile) {
  if (!resumeFile?.storageKey) {
    return res.status(404).json({ success: false, message: 'No resume is available.' });
  }

  const filePath = resolveResumePath(resumeFile.storageKey);
  let fileInfo;
  try {
    fileInfo = await stat(filePath);
  } catch (error) {
    if (error.code === 'ENOENT') {
      return res.status(404).json({ success: false, message: 'Resume file was not found.' });
    }
    throw error;
  }
  if (!fileInfo.isFile()) {
    return res.status(404).json({ success: false, message: 'Resume file was not found.' });
  }

  const safeFilename = basename(resumeFile.filename || 'resume.pdf').replace(/["\\\r\n]/g, '_');
  res.set({
    'Cache-Control': 'private, no-store',
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="resume.pdf"; filename*=UTF-8''${encodeURIComponent(safeFilename)}`,
    'Content-Length': String(fileInfo.size),
    'X-Content-Type-Options': 'nosniff',
  });
  const stream = createReadStream(filePath);
  stream.on('error', (error) => {
    if (res.headersSent) {
      res.destroy(error);
      return;
    }
    res.status(500).json({ success: false, message: 'Resume could not be downloaded.' });
  });
  stream.pipe(res);
}

export async function downloadResumeForApplication(req, res, { Application, User }) {
  const application = await Application.findOne({
    _id: req.params.id,
    recruiter: req.user._id,
  }).populate('job', 'recruiter');

  const jobRecruiter = application?.job?.recruiter;
  if (
    !application
    || !jobRecruiter
    || jobRecruiter.toString() !== req.user._id.toString()
  ) {
    return res.status(404).json({ success: false, message: 'Application not found.' });
  }

  const candidate = await User.findById(application.candidate).select('+resumeFile.storageKey');
  if (!candidate?.resumeFile) {
    return res.status(404).json({ success: false, message: 'No resume is available.' });
  }
  return streamPrivateResume(res, candidate.resumeFile);
}
