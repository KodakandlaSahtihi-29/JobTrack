/**
 * Format an ISO date string into a readable local calendar date without
 * shifting days due to timezone offsets.
 */
export const formatDate = (value) => {
  if (!value) return '—';
  const iso = typeof value === 'string' ? value : new Date(value).toISOString();
  const datePart = iso.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(datePart)) {
    const [year, month, day] = datePart.split('-').map(Number);
    const localDate = new Date(year, month - 1, day);
    return localDate.toLocaleDateString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  }
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
};

export const formatDateTime = (value) => {
  if (!value) return '—';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '—';
  return parsed.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
};

export const toDateInputValue = (value) => {
  if (!value) {
    const now = new Date();
    const y = now.getFullYear();
    const m = String(now.getMonth() + 1).padStart(2, '0');
    const d = String(now.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const iso = typeof value === 'string' ? value : new Date(value).toISOString();
  return iso.slice(0, 10);
};

export const getHostname = (url) => {
  if (!url) return '';
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
};

export const getCompanyInitials = (company) => {
  if (!company || typeof company !== 'string') return '?';
  const parts = company.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[1][0]).toUpperCase();
};

export const isValidHttpUrl = (value) => {
  if (!value || !value.trim()) return true;
  try {
    const parsed = new URL(value.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
};

export const validateApplicationForm = (form) => {
  const errors = {};

  if (!form.company.trim()) {
    errors.company = 'Company name is required.';
  } else if (form.company.trim().length > 120) {
    errors.company = 'Company name must be 120 characters or fewer.';
  }

  if (!form.role.trim()) {
    errors.role = 'Role title is required.';
  } else if (form.role.trim().length > 120) {
    errors.role = 'Role title must be 120 characters or fewer.';
  }

  if (!form.applicationDate) {
    errors.applicationDate = 'Application date is required.';
  } else {
    const parsed = new Date(`${form.applicationDate}T12:00:00.000Z`);
    if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== form.applicationDate) {
      errors.applicationDate = 'Please enter a valid date.';
    } else {
      const maxFuture = new Date();
      maxFuture.setDate(maxFuture.getDate() + 365);
      if (parsed > maxFuture) {
        errors.applicationDate = 'Date cannot be more than 1 year in the future.';
      }
    }
  }

  if (form.jobUrl.trim()) {
    if (form.jobUrl.trim().length > 500) {
      errors.jobUrl = 'Job URL must be 500 characters or fewer.';
    } else if (!isValidHttpUrl(form.jobUrl)) {
      errors.jobUrl = 'URL must start with http:// or https://.';
    }
  }

  if (form.notes.length > 2000) {
    errors.notes = 'Notes must be 2000 characters or fewer.';
  }

  return errors;
};
