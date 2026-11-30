import { env } from '../config/env.js';

function sendError(res, statusCode, message, errors) {
  const response = { success: false, message };
  if (errors) {
    response.errors = errors;
  }
  return res.status(statusCode).json(response);
}

export function notFoundHandler(req, res) {
  return sendError(res, 404, 'Route not found.');
}

export function errorHandler(error, req, res, next) {
  if (res.headersSent) {
    return next(error);
  }

  if (error?.name === 'ValidationError' && error.errors) {
    const errors = Object.entries(error.errors).map(([field]) => ({
      field,
      message: 'This field is invalid.',
    }));
    return sendError(res, 400, 'Please check the provided information.', errors);
  }

  if (error?.code === 11000) {
    return sendError(res, 409, 'A record with a unique value already exists.');
  }

  if (error?.name === 'CastError') {
    return sendError(res, 400, 'One or more values are invalid.', [{
      field: typeof error.path === 'string' ? error.path : 'value',
      message: 'This field contains an invalid value.',
    }]);
  }

  if (error?.type === 'entity.parse.failed') {
    return sendError(res, 400, 'Request body must contain valid JSON.', [{
      field: 'body',
      message: 'Malformed JSON.',
    }]);
  }

  if (error?.type === 'entity.too.large') {
    return sendError(res, 413, 'Request payload is too large.');
  }

  if (error?.type === 'charset.unsupported' || error?.type === 'encoding.unsupported') {
    return sendError(res, 415, 'Request encoding is not supported.');
  }

  const proposedStatus = Number.isInteger(error?.statusCode)
    ? error.statusCode
    : error?.status;
  const statusCode = Number.isInteger(proposedStatus) && proposedStatus >= 400 && proposedStatus < 500
    ? proposedStatus
    : 500;

  if (statusCode >= 500) {
    if (env.isProduction) {
      console.error('Unhandled API error', {
        name: error?.name || 'Error',
        code: error?.code,
        method: req.method,
        path: req.path,
      });
    } else {
      console.error(error);
    }
    return sendError(res, 500, 'An unexpected server error occurred.');
  }

  return sendError(res, statusCode, 'Request could not be processed.');
}
