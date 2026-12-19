import mongoose from 'mongoose';

export const APPLICATION_STATUSES = ['Applied', 'Interview', 'Offer', 'Rejected'];

export const SORT_OPTIONS = {
  newest: { applicationDate: -1, createdAt: -1 },
  oldest: { applicationDate: 1, createdAt: 1 },
  company: { company: 1, createdAt: -1 },
  status: { status: 1, applicationDate: -1 },
  updated: { updatedAt: -1 },
};

export const isValidObjectId = (id) => {
  return typeof id === 'string' && mongoose.Types.ObjectId.isValid(id) && new mongoose.Types.ObjectId(id).toString() === id;
};

export const isValidHttpUrl = (value) => {
  if (!value) return true;
  try {
    const parsed = new URL(value);
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const escapeRegex = (value) => {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
};

const parseDateInput = (value) => {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? null : value;
  }
  if (typeof value !== 'string' || !value.trim()) {
    return null;
  }
  const trimmed = value.trim();
  // Normalize bare YYYY-MM-DD strings to UTC noon to prevent timezone drift.
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    const date = new Date(`${trimmed}T12:00:00.000Z`);
    if (Number.isNaN(date.getTime())) return null;
    // Verify calendar date round-trip (e.g., reject 2026-02-31).
    return date.toISOString().slice(0, 10) === trimmed ? date : null;
  }
  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
};

/**
 * Validates and sanitizes an application payload for create or update.
 * Returns { errors: Record<string, string>, sanitized: object }.
 */
export const validateApplicationPayload = (payload, { partial = false } = {}) => {
  const errors = {};
  const sanitized = {};

  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return {
      errors: { body: 'Request body must be a JSON object.' },
      sanitized,
    };
  }

  const hasOwn = (key) => Object.prototype.hasOwnProperty.call(payload, key);

  // Company
  if (!partial || hasOwn('company')) {
    const rawCompany = payload.company;
    if (typeof rawCompany !== 'string' || !rawCompany.trim()) {
      errors.company = 'Company name is required.';
    } else {
      const trimmed = rawCompany.trim();
      if (trimmed.length > 120) {
        errors.company = 'Company name must be 120 characters or fewer.';
      } else {
        sanitized.company = trimmed;
      }
    }
  }

  // Role
  if (!partial || hasOwn('role')) {
    const rawRole = payload.role;
    if (typeof rawRole !== 'string' || !rawRole.trim()) {
      errors.role = 'Role title is required.';
    } else {
      const trimmed = rawRole.trim();
      if (trimmed.length > 120) {
        errors.role = 'Role title must be 120 characters or fewer.';
      } else {
        sanitized.role = trimmed;
      }
    }
  }

  // Status
  if (hasOwn('status') && payload.status !== undefined && payload.status !== '') {
    if (typeof payload.status !== 'string' || !APPLICATION_STATUSES.includes(payload.status.trim())) {
      errors.status = `Status must be one of: ${APPLICATION_STATUSES.join(', ')}.`;
    } else {
      sanitized.status = payload.status.trim();
    }
  } else if (!partial) {
    sanitized.status = 'Applied';
  }

  // Application date
  if (hasOwn('applicationDate') && payload.applicationDate !== undefined && payload.applicationDate !== '') {
    const parsedDate = parseDateInput(payload.applicationDate);
    if (!parsedDate) {
      errors.applicationDate = 'Please provide a valid application date.';
    } else {
      const maxFuture = new Date();
      maxFuture.setDate(maxFuture.getDate() + 365);
      if (parsedDate > maxFuture) {
        errors.applicationDate = 'Application date cannot be more than 1 year in the future.';
      } else {
        sanitized.applicationDate = parsedDate;
      }
    }
  } else if (!partial) {
    sanitized.applicationDate = new Date();
  }

  // Job URL (optional)
  if (hasOwn('jobUrl')) {
    if (payload.jobUrl === null || payload.jobUrl === undefined || payload.jobUrl === '') {
      sanitized.jobUrl = '';
    } else if (typeof payload.jobUrl !== 'string') {
      errors.jobUrl = 'Job URL must be a string.';
    } else {
      const trimmed = payload.jobUrl.trim();
      if (trimmed.length > 500) {
        errors.jobUrl = 'Job URL must be 500 characters or fewer.';
      } else if (!isValidHttpUrl(trimmed)) {
        errors.jobUrl = 'Job URL must start with http:// or https://.';
      } else {
        sanitized.jobUrl = trimmed;
      }
    }
  }

  // Notes (optional)
  if (hasOwn('notes')) {
    if (payload.notes === null || payload.notes === undefined) {
      sanitized.notes = '';
    } else if (typeof payload.notes !== 'string') {
      errors.notes = 'Notes must be a string.';
    } else {
      const trimmed = payload.notes.trim();
      if (trimmed.length > 2000) {
        errors.notes = 'Notes must be 2000 characters or fewer.';
      } else {
        sanitized.notes = trimmed;
      }
    }
  }

  if (partial && Object.keys(errors).length === 0 && Object.keys(sanitized).length === 0) {
    errors.body = 'Provide at least one field to update.';
  }

  return { errors, sanitized };
};
