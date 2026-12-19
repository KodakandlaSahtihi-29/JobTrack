import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  ApiError,
  buildApplicationsQuery,
  parseApiResponse,
} from '../src/services/api.js';

const mockResponse = ({
  ok = true,
  status = 200,
  contentType = 'application/json; charset=utf-8',
  jsonImpl = async () => ({}),
} = {}) => ({
  ok,
  status,
  headers: {
    get: (name) => (name.toLowerCase() === 'content-type' ? contentType : null),
  },
  json: jsonImpl,
});

describe('Frontend API query builder (pagination & filters)', () => {
  it('builds query strings including page, limit, search, status, and sort', () => {
    const qs = buildApplicationsQuery({
      search: '  Stripe  ',
      status: 'Interview',
      sort: 'company',
      page: 2,
      limit: 20,
    });
    assert.equal(qs, 'search=Stripe&status=Interview&sort=company&page=2&limit=20');
  });

  it('omits empty search, All status, and invalid page/limit values', () => {
    const qs = buildApplicationsQuery({
      search: '   ',
      status: 'All',
      sort: 'newest',
      page: 0,
      limit: -5,
    });
    assert.equal(qs, 'sort=newest');
  });
});

describe('Frontend API response & error parsing', () => {
  it('returns parsed JSON payload for valid OK responses', async () => {
    const res = mockResponse({
      ok: true,
      status: 200,
      jsonImpl: async () => ({ data: [{ id: '1' }], meta: { total: 1, page: 1, limit: 20, totalPages: 1 } }),
    });
    const payload = await parseApiResponse(res);
    assert.equal(payload.data.length, 1);
    assert.equal(payload.meta.total, 1);
  });

  it('preserves status, message, and details on JSON API error responses', async () => {
    const res = mockResponse({
      ok: false,
      status: 400,
      jsonImpl: async () => ({
        error: 'Validation failed.',
        details: { company: 'Company name is required.' },
      }),
    });

    await assert.rejects(
      () => parseApiResponse(res),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 400);
        assert.equal(err.message, 'Validation failed.');
        assert.deepEqual(err.details, { company: 'Company name is required.' });
        return true;
      }
    );
  });

  it('safely handles malformed JSON on error responses without exposing parser details', async () => {
    const res = mockResponse({
      ok: false,
      status: 500,
      jsonImpl: async () => {
        throw new SyntaxError('Unexpected token < in JSON at position 0');
      },
    });

    await assert.rejects(
      () => parseApiResponse(res),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 500);
        assert.equal(err.details, null);
        assert.equal(err.message, 'The server returned an invalid error response (status 500).');
        assert.doesNotMatch(err.message, /Unexpected token/i);
        return true;
      }
    );
  });

  it('safely handles malformed JSON on 200 OK responses', async () => {
    const res = mockResponse({
      ok: true,
      status: 200,
      jsonImpl: async () => {
        throw new SyntaxError('Unexpected end of JSON input');
      },
    });

    await assert.rejects(
      () => parseApiResponse(res),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 200);
        assert.match(err.message, /invalid JSON response/i);
        return true;
      }
    );
  });

  it('returns clear unreachable message for empty 500/502/503/504 proxy responses', async () => {
    const res = mockResponse({
      ok: false,
      status: 502,
      contentType: 'text/plain',
    });

    await assert.rejects(
      () => parseApiResponse(res),
      (err) => {
        assert.ok(err instanceof ApiError);
        assert.equal(err.status, 502);
        assert.match(err.message, /port 5000/i);
        return true;
      }
    );
  });
});
