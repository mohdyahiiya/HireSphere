import multer from 'multer';

const MAX_RESUME_SIZE = 5 * 1024 * 1024;
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_RESUME_SIZE,
    files: 1,
    fields: 0,
    parts: 1,
  },
  fileFilter(req, file, callback) {
    if (
      file.mimetype.toLowerCase() !== 'application/pdf'
      || !file.originalname.toLowerCase().endsWith('.pdf')
    ) {
      const error = new Error('Resume must use the PDF format.');
      error.code = 'UNSUPPORTED_RESUME_TYPE';
      return callback(error);
    }
    return callback(null, true);
  },
});

export function handleResumeUpload(req, res, next) {
  upload.single('resume')(req, res, (error) => {
    if (error?.code === 'LIMIT_FILE_SIZE') {
      return res.status(413).json({
        success: false,
        message: 'Resume cannot exceed 5 MB.',
      });
    }
    if (error?.code === 'UNSUPPORTED_RESUME_TYPE') {
      return res.status(415).json({
        success: false,
        message: 'Resume must be a PDF file.',
      });
    }
    if (error instanceof multer.MulterError) {
      return res.status(400).json({
        success: false,
        message: 'Resume upload request is invalid.',
      });
    }
    if (error) return next(error);
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Choose a PDF resume to upload.',
      });
    }
    return next();
  });
}

export { MAX_RESUME_SIZE };
