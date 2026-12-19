import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { Application } from '../src/models/Application.js';
import {
  escapeRegex,
  isValidHttpUrl,
  isValidObjectId,
  validateApplicationPayload,
} from '../src/utils/validation.js';

describe('Validation helpers', () => {
  it('validates HTTP and HTTPS URLs and rejects unsafe schemes', () => {
    assert.equal(isValidHttpUrl(''), true);
    assert.equal(isValidHttpUrl('https://stripe.com/jobs/123'), true);
    assert.equal(isValidHttpUrl('http://localhost:3000/apply'), true);
    assert.equal(isValidHttpUrl('javascript:alert(1)'), false);
    assert.equal(isValidHttpUrl('ftp://example.com/file'), false);
    assert.equal(isValidHttpUrl('not-a-url'), false);
  });

  it('escapes regex metacharacters safely for search queries', () => {
    assert.equal(escapeRegex('C++ (Intern) [2026]?'), 'C\\+\\+ \\(Intern\\) \\[2026\\]\\?');
  });

  it('validates strict 24-hex ObjectIds', () => {
    assert.equal(isValidObjectId('507f1f77bcf86cd799439011'), true);
    assert.equal(isValidObjectId('not-an-id'), false);
    assert.equal(isValidObjectId('123456789012'), false);
    assert.equal(isValidObjectId(''), false);
  });

  it('sanitizes valid create payloads and applies defaults', () => {
    const { errors, sanitized } = validateApplicationPayload({
      company: '  Acme Corp  ',
      role: '  Software Engineer Intern  ',
      applicationDate: '2026-12-01',
      jobUrl: '  https://acme.example/jobs/1  ',
      notes: '  Referred by mentor  ',
    });

    assert.deepEqual(errors, {});
    assert.equal(sanitized.company, 'Acme Corp');
    assert.equal(sanitized.role, 'Software Engineer Intern');
    assert.equal(sanitized.status, 'Applied');
    assert.equal(sanitized.jobUrl, 'https://acme.example/jobs/1');
    assert.equal(sanitized.notes, 'Referred by mentor');
    assert.equal(sanitized.applicationDate.toISOString(), '2026-12-01T12:00:00.000Z');
  });

  it('rejects missing required fields and invalid values on create', () => {
    const { errors } = validateApplicationPayload({
      company: '   ',
      role: '',
      status: 'Hired',
      applicationDate: '2026-02-31',
      jobUrl: 'ftp://invalid.test',
      notes: 'x'.repeat(2005),
    });

    assert.ok(errors.company);
    assert.ok(errors.role);
    assert.ok(errors.status);
    assert.ok(errors.applicationDate);
    assert.ok(errors.jobUrl);
    assert.ok(errors.notes);
  });

  it('rejects non-object bodies and empty partial updates', () => {
    assert.ok(validateApplicationPayload(null).errors.body);
    assert.ok(validateApplicationPayload([]).errors.body);
    assert.ok(validateApplicationPayload({}, { partial: true }).errors.body);
  });

  it('allows partial updates without requiring untouched fields', () => {
    const { errors, sanitized } = validateApplicationPayload(
      { status: 'Offer', notes: 'Received offer!' },
      { partial: true }
    );

    assert.deepEqual(errors, {});
    assert.deepEqual(sanitized, { status: 'Offer', notes: 'Received offer!' });
  });
});

describe('Mongoose Application model schema', () => {
  it('accepts a valid application document', async () => {
    const doc = new Application({
      company: 'Stripe',
      role: 'Backend Intern',
      status: 'Interview',
      applicationDate: new Date('2026-11-15'),
      jobUrl: 'https://stripe.com/jobs',
      notes: 'Phone screen complete.',
    });

    await assert.doesNotReject(() => doc.validate());
    assert.equal(doc.status, 'Interview');
  });

  it('enforces required fields, enum status, and URL validator', async () => {
    const doc = new Application({
      status: 'Ghost',
      jobUrl: 'javascript:void(0)',
    });

    await assert.rejects(
      () => doc.validate(),
      (err) => {
        assert.ok(err?.errors?.company);
        assert.ok(err?.errors?.role);
        assert.ok(err?.errors?.status);
        assert.ok(err?.errors?.jobUrl);
        return true;
      }
    );
  });
});
