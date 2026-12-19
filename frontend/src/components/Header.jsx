import { BriefcaseBusiness, Plus, RefreshCw } from 'lucide-react';

export function Header({ health, onAddClick, onRefresh, isRefreshing }) {
  const statusLabel =
    health.status === 'ok'
      ? 'API & DB connected'
      : health.status === 'checking'
        ? 'Checking status…'
        : health.status === 'degraded'
          ? 'Database offline'
          : 'API unreachable';

  const statusTone =
    health.status === 'ok'
      ? 'ok'
      : health.status === 'checking'
        ? 'checking'
        : 'error';

  return (
    <header className="topbar">
      <div className="container topbar-inner">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <BriefcaseBusiness size={20} strokeWidth={2.2} />
          </div>
          <div className="brand-copy">
            <span className="brand-name">JobTrack</span>
            <span className="brand-tagline">Application Pipeline</span>
          </div>
        </div>

        <div className="topbar-actions">
          <div
            className={`health-pill health-${statusTone}`}
            title={
              health.database?.state
                ? `Database state: ${health.database.state}`
                : 'Backend connection status'
            }
            role="status"
            aria-live="polite"
          >
            <span className="health-dot" aria-hidden="true" />
            <span className="health-text">{statusLabel}</span>
          </div>

          <button
            type="button"
            className="btn btn-ghost btn-icon-only"
            onClick={onRefresh}
            disabled={isRefreshing}
            aria-label="Refresh applications"
            title="Refresh data"
          >
            <RefreshCw size={17} className={isRefreshing ? 'spin' : ''} />
          </button>

          <button type="button" className="btn btn-primary" onClick={onAddClick}>
            <Plus size={18} strokeWidth={2.4} />
            <span>Add Application</span>
          </button>
        </div>
      </div>
    </header>
  );
}
