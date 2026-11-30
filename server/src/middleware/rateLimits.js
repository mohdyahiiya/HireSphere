import { rateLimit } from 'express-rate-limit';

function createRateLimit(windowMs, max, message) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message },
  });
}

export const apiRateLimit = createRateLimit(
  15 * 60 * 1000,
  300,
  'Too many requests. Please try again later.',
);

export const authRateLimit = createRateLimit(
  15 * 60 * 1000,
  10,
  'Too many account attempts. Please try again later.',
);

export const contactRateLimit = createRateLimit(
  60 * 60 * 1000,
  5,
  'Too many messages were submitted. Please try again later.',
);
