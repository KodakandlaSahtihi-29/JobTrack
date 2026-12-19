import {
  Award,
  CalendarClock,
  Layers,
  Send,
  XCircle,
} from 'lucide-react';

export function StatsCards({ stats, activeStatus, onSelectStatus, isLoading }) {
  const total = stats?.total ?? 0;
  const pct = (count) => (total === 0 ? '0%' : `${Math.round((count / total) * 100)}%`);

  const cards = [
    {
      key: 'All',
      label: 'Total Applications',
      value: total,
      hint: total > 0 ? `${stats?.interviewRate ?? 0}% reached interview+` : 'Start tracking roles',
      icon: Layers,
      accent: 'total',
    },
    {
      key: 'Applied',
      label: 'Applied',
      value: stats?.applied ?? 0,
      hint: total > 0 ? `${pct(stats?.applied ?? 0)} of pipeline` : 'Awaiting response',
      icon: Send,
      accent: 'applied',
    },
    {
      key: 'Interview',
      label: 'Interviews',
      value: stats?.interviews ?? 0,
      hint: total > 0 ? `${pct(stats?.interviews ?? 0)} of pipeline` : 'Active rounds',
      icon: CalendarClock,
      accent: 'interview',
    },
    {
      key: 'Offer',
      label: 'Offers',
      value: stats?.offers ?? 0,
      hint: total > 0 ? `${stats?.offerRate ?? 0}% offer rate` : 'Goal milestones',
      icon: Award,
      accent: 'offer',
    },
    {
      key: 'Rejected',
      label: 'Rejections',
      value: stats?.rejections ?? 0,
      hint: total > 0 ? `${pct(stats?.rejections ?? 0)} of pipeline` : 'Closed applications',
      icon: XCircle,
      accent: 'rejected',
    },
  ];

  return (
    <section className="stats-grid" aria-label="Application statistics">
      {cards.map((card) => {
        const Icon = card.icon;
        const isActive = activeStatus === card.key;
        return (
          <button
            key={card.key}
            type="button"
            className={`stat-card stat-${card.accent} ${isActive ? 'is-active' : ''}`}
            onClick={() => onSelectStatus(card.key)}
            aria-pressed={isActive}
          >
            <div className="stat-header">
              <span className="stat-label">{card.label}</span>
              <span className="stat-icon" aria-hidden="true">
                <Icon size={18} strokeWidth={2.1} />
              </span>
            </div>
            <div className="stat-value">
              {isLoading ? <span className="skeleton skeleton-num" /> : card.value}
            </div>
            <div className="stat-hint">{card.hint}</div>
          </button>
        );
      })}
    </section>
  );
}
