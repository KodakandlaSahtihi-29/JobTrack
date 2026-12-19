import { useRef } from 'react';
import {
  Calendar,
  Clock,
  ExternalLink,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useModalAccessibility } from '../hooks/useModalAccessibility.js';
import {
  formatDate,
  formatDateTime,
  getCompanyInitials,
} from '../utils/formatters.js';
import { StatusBadge } from './StatusBadge.jsx';

export function ApplicationDetailModal({
  application,
  onClose,
  onEdit,
  onDelete,
}) {
  const dialogRef = useRef(null);
  const closeButtonRef = useRef(null);

  useModalAccessibility({
    isOpen: Boolean(application),
    onClose,
    containerRef: dialogRef,
    initialFocusRef: closeButtonRef,
  });

  if (!application) return null;

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogRef}
        tabIndex={-1}
        className="modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detail-modal-title"
      >
        <div className="modal-header">
          <div className="detail-head">
            <span className="company-avatar company-avatar-lg" aria-hidden="true">
              {getCompanyInitials(application.company)}
            </span>
            <div>
              <h2 id="detail-modal-title" className="modal-title">
                {application.company}
              </h2>
              <p className="modal-subtitle">{application.role}</p>
            </div>
          </div>
          <button
            ref={closeButtonRef}
            type="button"
            className="icon-btn"
            onClick={onClose}
            aria-label="Close details"
          >
            <X size={20} />
          </button>
        </div>

        <div className="modal-body detail-body">
          <div className="detail-meta-grid">
            <div className="detail-meta-item">
              <span className="detail-label">Current Status</span>
              <StatusBadge status={application.status} />
            </div>

            <div className="detail-meta-item">
              <span className="detail-label">Application Date</span>
              <span className="detail-value">
                <Calendar size={15} aria-hidden="true" />
                {formatDate(application.applicationDate)}
              </span>
            </div>
          </div>

          <div className="detail-section">
            <span className="detail-label">Job Posting Link</span>
            {application.jobUrl ? (
              <a
                href={application.jobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="detail-url"
              >
                <span>{application.jobUrl}</span>
                <ExternalLink size={15} aria-hidden="true" />
              </a>
            ) : (
              <p className="detail-empty">No job posting URL provided.</p>
            )}
          </div>

          <div className="detail-section">
            <span className="detail-label">Notes</span>
            {application.notes ? (
              <p className="detail-notes">{application.notes}</p>
            ) : (
              <p className="detail-empty">No notes added yet.</p>
            )}
          </div>

          <div className="detail-timestamps">
            <span>
              <Clock size={13} aria-hidden="true" />
              Added {formatDateTime(application.createdAt)}
            </span>
            <span>Updated {formatDateTime(application.updatedAt)}</span>
          </div>
        </div>

        <div className="modal-footer modal-footer-between">
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => onDelete(application)}
          >
            <Trash2 size={16} />
            <span>Delete</span>
          </button>
          <div className="footer-right">
            <button type="button" className="btn btn-secondary" onClick={onClose}>
              Close
            </button>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => onEdit(application)}
            >
              <Pencil size={16} />
              <span>Edit Application</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
