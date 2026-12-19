import { useEffect, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { APPLICATION_STATUSES } from '../constants/statuses.js';
import { useModalAccessibility } from '../hooks/useModalAccessibility.js';
import { toDateInputValue, validateApplicationForm } from '../utils/formatters.js';

const buildInitialForm = (application) => ({
  company: application?.company || '',
  role: application?.role || '',
  status: application?.status || 'Applied',
  applicationDate: toDateInputValue(application?.applicationDate),
  jobUrl: application?.jobUrl || '',
  notes: application?.notes || '',
});

export function ApplicationModal({
  isOpen,
  mode,
  application,
  isSaving,
  onClose,
  onSubmit,
}) {
  const [form, setForm] = useState(() => buildInitialForm(application));
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const dialogRef = useRef(null);
  const companyInputRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setForm(buildInitialForm(application));
      setErrors({});
      setServerError('');
    }
  }, [isOpen, application]);

  useModalAccessibility({
    isOpen,
    onClose,
    containerRef: dialogRef,
    initialFocusRef: companyInputRef,
    canClose: !isSaving,
  });

  if (!isOpen) return null;

  const handleChange = (field) => (event) => {
    const value = event.target.value;
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (serverError) setServerError('');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    const validationErrors = validateApplicationForm(form);
    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      await onSubmit({
        company: form.company.trim(),
        role: form.role.trim(),
        status: form.status,
        applicationDate: form.applicationDate,
        jobUrl: form.jobUrl.trim(),
        notes: form.notes.trim(),
      });
    } catch (error) {
      if (error.details && typeof error.details === 'object') {
        setErrors(error.details);
      }
      setServerError(error.message || 'Unable to save application.');
    }
  };

  const isEdit = mode === 'edit';

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !isSaving) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="app-modal-title"
      >
        <div className="modal-header">
          <div>
            <h2 id="app-modal-title" className="modal-title">
              {isEdit ? 'Edit Application' : 'Add Application'}
            </h2>
            <p className="modal-subtitle">
              {isEdit
                ? 'Update the details or stage for this role.'
                : 'Log a new job or internship application.'}
            </p>
          </div>
          <button
            type="button"
            className="icon-btn"
            onClick={onClose}
            disabled={isSaving}
            aria-label="Close modal"
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="modal-body" noValidate>
          {serverError && (
            <div className="form-alert" role="alert">
              {serverError}
            </div>
          )}

          <div className="form-grid">
            <div className="form-field">
              <label htmlFor="field-company">
                Company <span className="req">*</span>
              </label>
              <input
                ref={companyInputRef}
                id="field-company"
                type="text"
                value={form.company}
                onChange={handleChange('company')}
                placeholder="e.g., Stripe"
                maxLength={120}
                className={errors.company ? 'has-error' : ''}
              />
              {errors.company && <span className="field-error">{errors.company}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="field-role">
                Role <span className="req">*</span>
              </label>
              <input
                id="field-role"
                type="text"
                value={form.role}
                onChange={handleChange('role')}
                placeholder="e.g., Software Engineer Intern"
                maxLength={120}
                className={errors.role ? 'has-error' : ''}
              />
              {errors.role && <span className="field-error">{errors.role}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="field-status">Status</label>
              <select
                id="field-status"
                value={form.status}
                onChange={handleChange('status')}
                className={errors.status ? 'has-error' : ''}
              >
                {APPLICATION_STATUSES.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
              {errors.status && <span className="field-error">{errors.status}</span>}
            </div>

            <div className="form-field">
              <label htmlFor="field-date">
                Application Date <span className="req">*</span>
              </label>
              <input
                id="field-date"
                type="date"
                value={form.applicationDate}
                onChange={handleChange('applicationDate')}
                className={errors.applicationDate ? 'has-error' : ''}
              />
              {errors.applicationDate && (
                <span className="field-error">{errors.applicationDate}</span>
              )}
            </div>
          </div>

          <div className="form-field">
            <label htmlFor="field-url">Job Posting URL</label>
            <input
              id="field-url"
              type="url"
              value={form.jobUrl}
              onChange={handleChange('jobUrl')}
              placeholder="https://company.com/careers/role"
              maxLength={500}
              className={errors.jobUrl ? 'has-error' : ''}
            />
            {errors.jobUrl && <span className="field-error">{errors.jobUrl}</span>}
          </div>

          <div className="form-field">
            <div className="label-row">
              <label htmlFor="field-notes">Notes</label>
              <span className="char-count">{form.notes.length}/2000</span>
            </div>
            <textarea
              id="field-notes"
              rows={4}
              value={form.notes}
              onChange={handleChange('notes')}
              placeholder="Referral details, interview dates, assessment prep, or follow-up reminders…"
              maxLength={2000}
              className={errors.notes ? 'has-error' : ''}
            />
            {errors.notes && <span className="field-error">{errors.notes}</span>}
          </div>

          <div className="modal-footer">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={onClose}
              disabled={isSaving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving && <Loader2 size={16} className="spin" />}
              <span>{isEdit ? 'Save Changes' : 'Add Application'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
