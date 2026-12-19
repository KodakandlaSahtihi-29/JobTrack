import { ArrowUpDown, Search, X } from 'lucide-react';
import { APPLICATION_STATUSES, SORT_OPTIONS } from '../constants/statuses.js';

export function Toolbar({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusChange,
  sortBy,
  onSortChange,
  resultCount,
  hasActiveFilters,
  onResetFilters,
}) {
  const filterTabs = ['All', ...APPLICATION_STATUSES];

  return (
    <div className="toolbar">
      <div className="toolbar-top">
        <div className="search-box">
          <Search size={17} className="search-icon" aria-hidden="true" />
          <input
            type="search"
            className="search-input"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search by company or role…"
            aria-label="Search applications by company or role"
          />
          {searchQuery && (
            <button
              type="button"
              className="search-clear"
              onClick={() => onSearchChange('')}
              aria-label="Clear search"
            >
              <X size={15} />
            </button>
          )}
        </div>

        <div className="toolbar-right">
          <label className="sort-control" aria-label="Sort applications">
            <ArrowUpDown size={15} className="sort-icon" aria-hidden="true" />
            <select
              className="sort-select"
              value={sortBy}
              onChange={(e) => onSortChange(e.target.value)}
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="toolbar-bottom">
        <div className="filter-pills" role="tablist" aria-label="Filter by status">
          {filterTabs.map((tab) => {
            const active = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={active}
                className={`filter-pill ${active ? 'is-active' : ''}`}
                onClick={() => onStatusChange(tab)}
              >
                {tab}
              </button>
            );
          })}
        </div>

        <div className="toolbar-meta">
          <span className="result-count">
            {resultCount} {resultCount === 1 ? 'application' : 'applications'}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              className="link-btn"
              onClick={onResetFilters}
            >
              Clear filters
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
