const API_BASE = (
  typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
    ? import.meta.env.VITE_API_BASE_URL
    : ''
).replace(/\/$/, '');

class ApiError extends Error {
  constructor(message, status, details = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.details = details;
  }
}

export const buildApplicationsQuery = ({
  search = '',
  status = 'All',
  sort = 'newest',
  page,
  limit,
} = {}) => {
  const params = new URLSearchParams();
  if (typeof search === 'string' && search.trim()) {
    params.set('search', search.trim());
  }
  if (status && status !== 'All') {
    params.set('status', status);
  }
  if (sort) {
    params.set('sort', sort);
  }
  if (Number.isInteger(page) && page >= 1) {
    params.set('page', String(page));
  }
  if (Number.isInteger(limit) && limit >= 1) {
    params.set('limit', String(limit));
  }
  return params.toString();
};

export const parseApiResponse = async (response) => {
  let payload = null;
  let hadMalformedJson = false;
  const contentType = response.headers?.get?.('content-type') || '';

  if (contentType.includes('application/json')) {
    try {
      payload = await response.json();
    } catch {
      payload = null;
      hadMalformedJson = true;
    }
  }

  if (!response.ok) {
    let fallbackMessage = `Request failed with status ${response.status}.`;
    if (hadMalformedJson) {
      fallbackMessage = `The server returned an invalid error response (status ${response.status}).`;
    } else if (!payload && [500, 502, 503, 504].includes(response.status)) {
      fallbackMessage =
        'Unable to reach the JobTrack API server on port 5000. Make sure the backend is running.';
    }

    const message =
      payload && typeof payload.error === 'string' && payload.error.trim()
        ? payload.error
        : fallbackMessage;
    const details =
      payload && payload.details && typeof payload.details === 'object'
        ? payload.details
        : null;

    throw new ApiError(message, response.status, details);
  }

  if (hadMalformedJson) {
    throw new ApiError(
      'Received an invalid JSON response from the server.',
      response.status
    );
  }

  return payload;
};

const request = async (endpoint, options = {}) => {
  const url = `${API_BASE}${endpoint}`;
  const headers = {
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...(options.headers || {}),
  };

  let response;
  try {
    response = await fetch(url, {
      ...options,
      headers,
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch (error) {
    if (error.name === 'AbortError') throw error;
    throw new ApiError(
      'Unable to reach the JobTrack API server. Make sure the backend is running.',
      0
    );
  }

  return parseApiResponse(response);
};

export const api = {
  getHealth: (signal) => request('/api/health', { signal }),

  getApplications: (
    { search = '', status = 'All', sort = 'newest', page, limit } = {},
    signal
  ) => {
    const qs = buildApplicationsQuery({ search, status, sort, page, limit });
    return request(`/api/applications${qs ? `?${qs}` : ''}`, { signal });
  },

  getStats: (signal) => request('/api/applications/stats', { signal }),

  createApplication: (data) =>
    request('/api/applications', {
      method: 'POST',
      body: data,
    }),

  updateApplication: (id, data) =>
    request(`/api/applications/${id}`, {
      method: 'PUT',
      body: data,
    }),

  deleteApplication: (id) =>
    request(`/api/applications/${id}`, {
      method: 'DELETE',
    }),
};

export { ApiError };
