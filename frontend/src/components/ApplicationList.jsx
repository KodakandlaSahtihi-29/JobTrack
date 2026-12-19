import {
  AlertCircle,
  Briefcase,
  Calendar,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  RotateCcw,
  SearchX,
  Trash2,
} from 'lucide-react';
import { formatDate, getCompanyInitials, getHostname } from '../utils/formatters.js';
import { StatusBadge } from './StatusBadge.jsx';

export function ApplicationList({
  applications,
  isLoading,
  error,
  hasActiveFilters,
  onRetry,
  onAddClick,
  onClearFilters,
  onView,
  onEdit,
  onDelete,
}) {
  if (isLoading) {
    return (
      <div className="state-block" aria-busy="true" aria-label="Loading applications">
        {[1, 2, 3, 4].map((row) => (
          <div key={row} className="skeleton-row">
            <span className="skeleton skeleton-avatar" />
            <div className="skeleton-row-main">
              <span className="skeleton skeleton-line w-40" />
              <span className="skeleton skeleton-line w-25" />
            </div>
            <span className="skeleton skeleton-pill" />
            <span className="skeleton skeleton-line w-18" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="empty-state error-state" role="alert">
        <div className="empty-icon error-icon" aria-hidden="true">
          <AlertCircle size={26} />
        </div>
        <h3>Could not load applications</h3>
        <p>{error}</p>
        <button type="button" className="btn btn-secondary" onClick={onRetry}>
          <RotateCcw size={16} />
          <span>Try Again</span>
        </button>
      </div>
    );
  }

  if (!applications.length) {
    if (hasActiveFilters) {
      return (
        <div className="empty-state">
          <div className="empty-icon" aria-hidden="true">
            <SearchX size={26} />
          </div>
          <h3>No matching applications</h3>
          <p>Try adjusting your search query or switching the status filter.</p>
          <button type="button" className="btn btn-secondary" onClick={onClearFilters}>
            Clear Filters
          </button>
        </div>
      );
    }

    return (
      <div className="empty-state">
        <div className="empty-icon" aria-hidden="true">
          <Briefcase size={26} />
        </div>
        <h3>No applications yet</h3>
        <p>
          Keep your internship and job search organized in one place. Add your first
          application to start tracking progress.
        </p>
        <button type="button" className="btn btn-primary" onClick={onAddClick}>
          <Plus size={18} />
          <span>Add First Application</span>
        </button>
      </div>
    );
  }

  return (
    <>
      {/* Desktop Table */}
      <div className="table-wrap desktop-only">
        <table className="apps-table">
          <thead>
            <tr>
              <th>Company &amp; Role</th>
              <th>Status</th>
              <th>Applied</th>
              <th>Posting</th>
              <th className="th-actions">Actions</th>
            </tr>
          </thead>
          <tbody>
            {applications.map((app) => (
              <tr key={app.id} onClick={() => onView(app)} className="app-row">
                <td>
                  <div className="company-cell">
                    <span className="company-avatar" aria-hidden="true">
                      {getCompanyInitials(app.company)}
                    </span>
                    <div className="company-info">
                      <span className="company-name">{app.company}</span>
                      <span className="role-title">{app.role}</span>
                    </div>
                  </div>
                </td>
                <td>
                  <StatusBadge status={app.status} />
                </td>
                <td className="date-cell">{formatDate(app.applicationDate)}</td>
                <td onClick={(e) => e.stopPropagation()}>
                  {app.jobUrl ? (
                    <a
                      href={app.jobUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="ext-link"
                      title={app.jobUrl}
                    >
                      <span>{getHostname(app.jobUrl)}</span>
                      <ExternalLink size={13} aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="muted-dash">—</span>
                  )}
                </td>
                <td className="actions-cell" onClick={(e) => e.stopPropagation()}>
                  <div className="row-actions">
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onView(app)}
                      aria-label={`View ${app.company} ${app.role}`}
                      title="View details"
                    >
                      <Eye size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={() => onEdit(app)}
                      aria-label={`Edit ${app.company} ${app.role}`}
                      title="Edit"
                    >
                      <Pencil size={16} />
                    </button>
                    <button
                      type="button"
                      className="icon-btn icon-btn-danger"
                      onClick={() => onDelete(app)}
                      aria-label={`Delete ${app.company} ${app.role}`}
                      title="Delete"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile Cards */}
      <div className="mobile-cards mobile-only">
        {applications.map((app) => (
          <article key={app.id} className="app-card" onClick={() => onView(app)}>
            <div className="app-card-head">
              <div className="company-cell">
                <span className="company-avatar" aria-hidden="true">
                  {getCompanyInitials(app.company)}
                </span>
                <div className="company-info">
                  <span className="company-name">{app.company}</span>
                  <span className="role-title">{app.role}</span>
                </div>
              </div>
              <StatusBadge status={app.status} />
            </div>

            <div className="app-card-meta">
              <span className="meta-chip">
                <Calendar size={14} aria-hidden="true" />
                {formatDate(app.applicationDate)}
              </span>
              {app.jobUrl && (
                <a
                  href={app.jobUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ext-link"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>{getHostname(app.jobUrl)}</span>
                  <ExternalLink size={13} aria-hidden="true" />
                </a>
              )}
            </div>

            <div className="app-card-actions" onClick={(e) => e.stopPropagation()}>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onView(app)}
              >
                <Eye size={14} />
                <span>View</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => onEdit(app)}
              >
                <Pencil size={14} />
                <span>Edit</span>
              </button>
              <button
                type="button"
                className="btn btn-ghost btn-sm btn-text-danger"
                onClick={() => onDelete(app)}
              >
                <Trash2 size={14} />
                <span>Delete</span>
              </button>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
