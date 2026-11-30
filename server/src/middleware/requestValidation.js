import { validationResult } from 'express-validator';

const validationMessage = 'Please check the provided information.';

function sendValidationErrors(res, errors) {
  return res.status(400).json({
    success: false,
    message: validationMessage,
    errors,
  });
}

export function validateBodyFields(allowedFields, { requireAtLeastOne = false } = {}) {
  const allowed = new Set(allowedFields);

  return (req, res, next) => {
    if (!req.body || typeof req.body !== 'object' || Array.isArray(req.body)) {
      return sendValidationErrors(res, [{
        field: 'body',
        message: 'Request body must be a JSON object.',
      }]);
    }

    const unexpectedFields = Object.keys(req.body).filter((field) => !allowed.has(field));
    if (unexpectedFields.length > 0) {
      return sendValidationErrors(res, unexpectedFields.map((field) => ({
        field,
        message: 'This field is not allowed.',
      })));
    }

    if (requireAtLeastOne && !allowedFields.some((field) => Object.hasOwn(req.body, field))) {
      return sendValidationErrors(res, [{
        field: 'body',
        message: 'Provide at least one supported field to update.',
      }]);
    }

    return next();
  };
}

export function validateQueryFields(allowedFields) {
  const allowed = new Set(allowedFields);

  return (req, res, next) => {
    const unexpectedFields = Object.keys(req.query || {}).filter((field) => !allowed.has(field));
    if (unexpectedFields.length > 0) {
      return sendValidationErrors(res, unexpectedFields.map((field) => ({
        field,
        message: 'This query parameter is not supported.',
      })));
    }

    return next();
  };
}

function requestValidation(req, res, next) {
  const result = validationResult(req);

  if (!result.isEmpty()) {
    return sendValidationErrors(
      res,
      result.array({ onlyFirstError: true }).map(({ path, msg }) => ({ field: path, message: msg })),
    );
  }

  return next();
}

export default requestValidation;
