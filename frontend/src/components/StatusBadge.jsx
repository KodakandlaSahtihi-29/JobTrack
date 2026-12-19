import { STATUS_META } from '../constants/statuses.js';

export function StatusBadge({ status }) {
  const meta = STATUS_META[status] || STATUS_META.Applied;
  return (
    <span
      className="status-badge"
      style={{
        backgroundColor: meta.bg,
        borderColor: meta.border,
        color: meta.text,
      }}
    >
      <span
        className="status-dot"
        style={{ backgroundColor: meta.color }}
        aria-hidden="true"
      />
      {meta.label}
    </span>
  );
}
