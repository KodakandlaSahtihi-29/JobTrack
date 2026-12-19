import { useMemo, useState } from 'react';
import { PieChart } from 'lucide-react';
import { APPLICATION_STATUSES, STATUS_META } from '../constants/statuses.js';

const RADIUS = 62;
const STROKE = 18;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export function StatusChart({ stats, activeStatus, onSelectStatus, isLoading }) {
  const [hovered, setHovered] = useState(null);

  const distribution = useMemo(() => {
    if (!stats?.statusDistribution) {
      return APPLICATION_STATUSES.map((status) => ({
        status,
        count: 0,
        percentage: 0,
      }));
    }
    return stats.statusDistribution;
  }, [stats]);

  const total = stats?.total ?? 0;

  const segments = useMemo(() => {
    if (total === 0) return [];
    let cumulative = 0;
    return distribution
      .filter((item) => item.count > 0)
      .map((item) => {
        const fraction = item.count / total;
        const length = fraction * CIRCUMFERENCE;
        const gap = distribution.filter((d) => d.count > 0).length > 1 ? 2.5 : 0;
        const segment = {
          ...item,
          color: STATUS_META[item.status]?.color || '#64748b',
          dashArray: `${Math.max(length - gap, 0)} ${CIRCUMFERENCE}`,
          dashOffset: -cumulative,
        };
        cumulative += length;
        return segment;
      });
  }, [distribution, total]);

  const focusItem = hovered
    ? distribution.find((d) => d.status === hovered)
    : activeStatus !== 'All'
      ? distribution.find((d) => d.status === activeStatus)
      : null;

  return (
    <aside className="card chart-card" aria-label="Status distribution">
      <div className="card-head">
        <div>
          <h2 className="card-title">Status Distribution</h2>
          <p className="card-subtitle">Click a status to filter your pipeline</p>
        </div>
        <span className="card-icon-badge" aria-hidden="true">
          <PieChart size={16} />
        </span>
      </div>

      {isLoading ? (
        <div className="chart-loading">
          <span className="skeleton skeleton-circle" />
          <div className="skeleton-lines">
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
            <span className="skeleton skeleton-line" />
          </div>
        </div>
      ) : (
        <div className="chart-layout">
          <div className="donut-wrap">
            <svg
              viewBox="0 0 160 160"
              className="donut-svg"
              role="img"
              aria-label={
                total === 0
                  ? 'No applications yet'
                  : `Status distribution across ${total} applications`
              }
            >
              <circle
                cx="80"
                cy="80"
                r={RADIUS}
                fill="none"
                stroke="#eef2f7"
                strokeWidth={STROKE}
              />
              {segments.map((seg) => {
                const isSelected = activeStatus === seg.status;
                const isDimmed =
                  (hovered && hovered !== seg.status) ||
                  (!hovered && activeStatus !== 'All' && !isSelected);
                return (
                  <circle
                    key={seg.status}
                    cx="80"
                    cy="80"
                    r={RADIUS}
                    fill="none"
                    stroke={seg.color}
                    strokeWidth={hovered === seg.status || isSelected ? STROKE + 4 : STROKE}
                    strokeDasharray={seg.dashArray}
                    strokeDashoffset={seg.dashOffset}
                    transform="rotate(-90 80 80)"
                    className="donut-segment"
                    style={{ opacity: isDimmed ? 0.3 : 1 }}
                    onMouseEnter={() => setHovered(seg.status)}
                    onMouseLeave={() => setHovered(null)}
                    onClick={() =>
                      onSelectStatus(activeStatus === seg.status ? 'All' : seg.status)
                    }
                  />
                );
              })}
            </svg>
            <div className="donut-center">
              <span className="donut-value">{focusItem ? focusItem.count : total}</span>
              <span className="donut-label">
                {focusItem ? focusItem.status : 'Total'}
              </span>
              {focusItem && (
                <span className="donut-pct">{focusItem.percentage}%</span>
              )}
            </div>
          </div>

          <div className="legend-list">
            {distribution.map((item) => {
              const meta = STATUS_META[item.status];
              const isSelected = activeStatus === item.status;
              return (
                <button
                  key={item.status}
                  type="button"
                  className={`legend-item ${isSelected ? 'is-active' : ''}`}
                  onMouseEnter={() => setHovered(item.status)}
                  onMouseLeave={() => setHovered(null)}
                  onClick={() => onSelectStatus(isSelected ? 'All' : item.status)}
                >
                  <div className="legend-row">
                    <span className="legend-name">
                      <span
                        className="legend-dot"
                        style={{ backgroundColor: meta.color }}
                        aria-hidden="true"
                      />
                      {item.status}
                    </span>
                    <span className="legend-nums">
                      <strong>{item.count}</strong>
                      <span className="legend-pct">{item.percentage}%</span>
                    </span>
                  </div>
                  <div className="legend-track" aria-hidden="true">
                    <div
                      className="legend-fill"
                      style={{
                        width: `${item.percentage}%`,
                        backgroundColor: meta.bar,
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </aside>
  );
}
