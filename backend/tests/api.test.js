import assert from 'node:assert/strict';
import mongoose from 'mongoose';
import { after, before, describe, it } from 'node:test';
import { createApp } from '../src/app.js';

/**
 * Minimal in-memory Mongoose-compatible model double so API integration tests
 * run deterministically and offline without mutating production MongoDB data.
 */
const createInMemoryModel = () => {
  let docs = [];

  const matchesFilter = (doc, filter = {}) => {
    if (filter.status && doc.status !== filter.status) return false;
    if (Array.isArray(filter.$or)) {
      const hit = filter.$or.some((clause) => {
        const [[field, regex]] = Object.entries(clause);
        return regex.test(doc[field] || '');
      });
      if (!hit) return false;
    }
    return true;
  };

  const sortDocs = (list, sortSpec = {}) => {
    const entries = Object.entries(sortSpec);
    return [...list].sort((a, b) => {
      for (const [key, dir] of entries) {
        const av = a[key] instanceof Date ? a[key].getTime() : String(a[key] ?? '');
        const bv = b[key] instanceof Date ? b[key].getTime() : String(b[key] ?? '');
        if (av < bv) return dir === -1 ? 1 : -1;
        if (av > bv) return dir === -1 ? -1 : 1;
      }
      return 0;
    });
  };

  const wrapQuery = (resultFactory) => ({
    sort(sortSpec) {
      return wrapQuery(() => sortDocs(resultFactory(), sortSpec));
    },
    skip(count) {
      return wrapQuery(() => {
        const res = resultFactory();
        return Array.isArray(res) ? res.slice(count) : res;
      });
    },
    limit(count) {
      return wrapQuery(() => {
        const res = resultFactory();
        return Array.isArray(res) ? res.slice(0, count) : res;
      });
    },
    async lean() {
      return structuredClone(resultFactory());
    },
  });

  return {
    reset() {
      docs = [];
    },
    async countDocuments(filter) {
      return docs.filter((d) => matchesFilter(d, filter)).length;
    },
    find(filter) {
      return wrapQuery(() => docs.filter((d) => matchesFilter(d, filter)));
    },
    findById(id) {
      return wrapQuery(() => docs.find((d) => d._id.toString() === id) || null);
    },
    async create(data) {
      const now = new Date();
      const _id = new mongoose.Types.ObjectId();
      const doc = {
        _id,
        id: _id.toString(),
        company: data.company,
        role: data.role,
        status: data.status || 'Applied',
        applicationDate: data.applicationDate || now,
        jobUrl: data.jobUrl || '',
        notes: data.notes || '',
        createdAt: now,
        updatedAt: now,
      };
      docs.push(doc);
      return {
        ...doc,
        toJSON: () => structuredClone(doc),
      };
    },
    findByIdAndUpdate(id, update) {
      return wrapQuery(() => {
        const idx = docs.findIndex((d) => d._id.toString() === id);
        if (idx === -1) return null;
        docs[idx] = {
          ...docs[idx],
          ...(update.$set || {}),
          updatedAt: new Date(),
        };
        return docs[idx];
      });
    },
    findByIdAndDelete(id) {
      return wrapQuery(() => {
        const idx = docs.findIndex((d) => d._id.toString() === id);
        if (idx === -1) return null;
        const [removed] = docs.splice(idx, 1);
        return removed;
      });
    },
    async aggregate() {
      const counts = docs.reduce((acc, doc) => {
        acc[doc.status] = (acc[doc.status] || 0) + 1;
        return acc;
      }, {});
      return Object.entries(counts).map(([_id, count]) => ({ _id, count }));
    },
  };
};

describe('JobTrack REST API', () => {
  const model = createInMemoryModel();
  let dbConnected = true;
  let server;
  let baseUrl;
  let createdId;

  before(async () => {
    const app = createApp({
      ApplicationModel: model,
      getDbState: () => ({
        code: dbConnected ? 1 : 0,
        state: dbConnected ? 'connected' : 'disconnected',
        connected: dbConnected,
      }),
    });

    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', resolve);
    });
    const { port } = server.address();
    baseUrl = `http://127.0.0.1:${port}`;
  });

  after(async () => {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
  });

  it('GET /api/health reports connected and degraded states accurately', async () => {
    dbConnected = true;
    const okRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(okRes.status, 200);
    const okBody = await okRes.json();
    assert.equal(okBody.status, 'ok');
    assert.equal(okBody.database.connected, true);

    dbConnected = false;
    const degRes = await fetch(`${baseUrl}/api/health`);
    assert.equal(degRes.status, 503);
    const degBody = await degRes.json();
    assert.equal(degBody.status, 'degraded');
    assert.equal(degBody.database.connected, false);

    const degListRes = await fetch(`${baseUrl}/api/applications`);
    assert.equal(degListRes.status, 503);
    const degListBody = await degListRes.json();
    assert.equal(degListBody.database.connected, false);
    assert.ok(degListBody.error);

    const degStatsRes = await fetch(`${baseUrl}/api/applications/stats`);
    assert.equal(degStatsRes.status, 503);
    dbConnected = true;
  });

  it('POST /api/applications validates input and rejects malformed JSON', async () => {
    const badJsonRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"company": broken}',
    });
    assert.equal(badJsonRes.status, 400);

    const invalidRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: '', status: 'Unknown', jobUrl: 'ftp://bad' }),
    });
    assert.equal(invalidRes.status, 400);
    const body = await invalidRes.json();
    assert.ok(body.details.company);
    assert.ok(body.details.role);
    assert.ok(body.details.status);
    assert.ok(body.details.jobUrl);
  });

  it('executes full CRUD workflow, search, filter, and stats accurately', async () => {
    model.reset();

    // Create 3 applications
    const createOne = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: 'Stripe',
        role: 'Software Engineer Intern',
        status: 'Interview',
        applicationDate: '2026-12-01',
        jobUrl: 'https://stripe.com/jobs',
        notes: 'Passed OA',
      }),
    });
    assert.equal(createOne.status, 201);
    const createdJson = await createOne.json();
    createdId = createdJson.data.id;
    assert.equal(createdJson.data.company, 'Stripe');

    await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: 'C++ Systems',
        role: 'Backend Intern',
        status: 'Offer',
        applicationDate: '2026-12-05',
      }),
    });

    await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: 'Datadog',
        role: 'Frontend Intern',
        status: 'Rejected',
        applicationDate: '2026-11-28',
      }),
    });

    // List all (checks default pagination metadata)
    const listRes = await fetch(`${baseUrl}/api/applications`);
    assert.equal(listRes.status, 200);
    const listBody = await listRes.json();
    assert.equal(listBody.data.length, 3);
    assert.equal(listBody.meta.total, 3);
    assert.equal(listBody.meta.page, 1);
    assert.equal(listBody.meta.limit, 50);
    assert.equal(listBody.meta.totalPages, 1);

    // Explicit pagination slice
    const page2Res = await fetch(`${baseUrl}/api/applications?page=2&limit=2`);
    assert.equal(page2Res.status, 200);
    const page2Body = await page2Res.json();
    assert.equal(page2Body.data.length, 1);
    assert.equal(page2Body.meta.total, 3);
    assert.equal(page2Body.meta.page, 2);
    assert.equal(page2Body.meta.limit, 2);
    assert.equal(page2Body.meta.totalPages, 2);

    // Limit clamping at 100
    const clampedRes = await fetch(`${baseUrl}/api/applications?limit=500`);
    assert.equal(clampedRes.status, 200);
    const clampedBody = await clampedRes.json();
    assert.equal(clampedBody.meta.limit, 100);

    // Invalid pagination params return 400
    const badPageRes = await fetch(`${baseUrl}/api/applications?page=0`);
    assert.equal(badPageRes.status, 400);
    const badLimitRes = await fetch(`${baseUrl}/api/applications?limit=abc`);
    assert.equal(badLimitRes.status, 400);

    // Search with regex metacharacters
    const searchRes = await fetch(`${baseUrl}/api/applications?search=${encodeURIComponent('C++')}`);
    assert.equal(searchRes.status, 200);
    const searchBody = await searchRes.json();
    assert.equal(searchBody.data.length, 1);
    assert.equal(searchBody.data[0].company, 'C++ Systems');

    // Filter by status
    const filterRes = await fetch(`${baseUrl}/api/applications?status=Offer`);
    assert.equal(filterRes.status, 200);
    const filterBody = await filterRes.json();
    assert.equal(filterBody.data.length, 1);

    // Invalid status filter returns 400
    const badFilterRes = await fetch(`${baseUrl}/api/applications?status=Invalid`);
    assert.equal(badFilterRes.status, 400);

    // Stats endpoint
    const statsRes = await fetch(`${baseUrl}/api/applications/stats`);
    assert.equal(statsRes.status, 200);
    const statsBody = await statsRes.json();
    assert.equal(statsBody.data.total, 3);
    assert.equal(statsBody.data.applied, 0);
    assert.equal(statsBody.data.interviews, 1);
    assert.equal(statsBody.data.offers, 1);
    assert.equal(statsBody.data.rejections, 1);
    assert.equal(statsBody.data.interviewRate, 66.7);
    assert.equal(statsBody.data.offerRate, 33.3);

    // Get by ID
    const singleRes = await fetch(`${baseUrl}/api/applications/${createdId}`);
    assert.equal(singleRes.status, 200);
    const singleBody = await singleRes.json();
    assert.equal(singleBody.data.company, 'Stripe');

    // Update
    const updateRes = await fetch(`${baseUrl}/api/applications/${createdId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Offer', notes: 'Received offer!' }),
    });
    assert.equal(updateRes.status, 200);
    const updateBody = await updateRes.json();
    assert.equal(updateBody.data.status, 'Offer');
    assert.equal(updateBody.data.notes, 'Received offer!');

    // Delete
    const delRes = await fetch(`${baseUrl}/api/applications/${createdId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);

    // Deleted record returns 404
    const missingRes = await fetch(`${baseUrl}/api/applications/${createdId}`);
    assert.equal(missingRes.status, 404);
  });

  it('returns 400 for invalid ObjectIds and 404 for unknown routes', async () => {
    const badIdRes = await fetch(`${baseUrl}/api/applications/not-a-valid-id`);
    assert.equal(badIdRes.status, 400);

    const unknownRoute = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(unknownRoute.status, 404);
  });

  it('returns 404 for PUT, PATCH, and DELETE with a valid nonexistent ObjectId', async () => {
    model.reset();
    const missingId = new mongoose.Types.ObjectId().toString();

    const putRes = await fetch(`${baseUrl}/api/applications/${missingId}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Interview' }),
    });
    assert.equal(putRes.status, 404);
    const putBody = await putRes.json();
    assert.match(putBody.error, /not found/i);

    const patchRes = await fetch(`${baseUrl}/api/applications/${missingId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notes: 'Follow up sent' }),
    });
    assert.equal(patchRes.status, 404);
    const patchBody = await patchRes.json();
    assert.match(patchBody.error, /not found/i);

    const delRes = await fetch(`${baseUrl}/api/applications/${missingId}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 404);
    const delBody = await delRes.json();
    assert.match(delBody.error, /not found/i);
  });

  it('GET /api/applications/stats returns zeroed counts and rates for an empty dataset', async () => {
    model.reset();

    const statsRes = await fetch(`${baseUrl}/api/applications/stats`);
    assert.equal(statsRes.status, 200);
    const { data } = await statsRes.json();

    assert.equal(data.total, 0);
    assert.equal(data.applied, 0);
    assert.equal(data.interviews, 0);
    assert.equal(data.offers, 0);
    assert.equal(data.rejections, 0);
    assert.equal(data.interviewRate, 0);
    assert.equal(data.offerRate, 0);
    assert.deepEqual(data.statusDistribution, [
      { status: 'Applied', count: 0, percentage: 0 },
      { status: 'Interview', count: 0, percentage: 0 },
      { status: 'Offer', count: 0, percentage: 0 },
      { status: 'Rejected', count: 0, percentage: 0 },
    ]);
  });

  it('PATCH updates only the provided field and preserves all other fields', async () => {
    model.reset();

    const createRes = await fetch(`${baseUrl}/api/applications`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        company: 'Acme Labs',
        role: 'Platform Intern',
        status: 'Applied',
        applicationDate: '2026-12-10',
        jobUrl: 'https://acme.example/jobs/platform',
        notes: 'Initial application submitted',
      }),
    });
    assert.equal(createRes.status, 201);
    const { data: original } = await createRes.json();

    const patchRes = await fetch(`${baseUrl}/api/applications/${original.id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status: 'Interview' }),
    });
    assert.equal(patchRes.status, 200);
    const { data: updated } = await patchRes.json();

    assert.equal(updated.status, 'Interview');
    assert.equal(updated.company, original.company);
    assert.equal(updated.role, original.role);
    assert.equal(updated.applicationDate, original.applicationDate);
    assert.equal(updated.jobUrl, original.jobUrl);
    assert.equal(updated.notes, original.notes);

    // Clean up isolated record
    const delRes = await fetch(`${baseUrl}/api/applications/${original.id}`, {
      method: 'DELETE',
    });
    assert.equal(delRes.status, 200);
    model.reset();
  });
});
