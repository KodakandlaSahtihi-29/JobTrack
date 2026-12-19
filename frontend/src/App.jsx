import { useCallback, useEffect, useRef, useState } from 'react';
import { ApplicationDetailModal } from './components/ApplicationDetailModal.jsx';
import { ApplicationList } from './components/ApplicationList.jsx';
import { ApplicationModal } from './components/ApplicationModal.jsx';
import { ConfirmDialog } from './components/ConfirmDialog.jsx';
import { Header } from './components/Header.jsx';
import { Pagination } from './components/Pagination.jsx';
import { StatsCards } from './components/StatsCards.jsx';
import { StatusChart } from './components/StatusChart.jsx';
import { ToastContainer } from './components/ToastContainer.jsx';
import { Toolbar } from './components/Toolbar.jsx';
import { api } from './services/api.js';

const DEFAULT_PAGE_SIZE = 20;

export default function App() {
  const [applications, setApplications] = useState([]);
  const [stats, setStats] = useState(null);
  const [health, setHealth] = useState({ status: 'checking', database: null });

  const [searchInput, setSearchInput] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('newest');
  const [page, setPage] = useState(1);
  const [pagination, setPagination] = useState({
    total: 0,
    page: 1,
    limit: DEFAULT_PAGE_SIZE,
    totalPages: 0,
  });

  const [isLoadingList, setIsLoadingList] = useState(true);
  const [isLoadingStats, setIsLoadingStats] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [listError, setListError] = useState('');

  const [formModal, setFormModal] = useState({
    isOpen: false,
    mode: 'create',
    application: null,
  });
  const [isSaving, setIsSaving] = useState(false);

  const [viewingApp, setViewingApp] = useState(null);
  const [deletingApp, setDeletingApp] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef(new Map());

  const addToast = useCallback((message, type = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    const timer = window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id));
      toastTimersRef.current.delete(id);
    }, 4200);
    toastTimersRef.current.set(id, timer);
  }, []);

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Debounce search input for smooth querying and reset to page 1 on new terms.
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedSearch(searchInput);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const handleSearchChange = useCallback((value) => {
    setSearchInput(value);
    setPage(1);
  }, []);

  const handleStatusChange = useCallback((nextStatus) => {
    setStatusFilter(nextStatus);
    setPage(1);
  }, []);

  const handleSortChange = useCallback((nextSort) => {
    setSortBy(nextSort);
    setPage(1);
  }, []);

  const checkHealth = useCallback(async (signal) => {
    try {
      const payload = await api.getHealth(signal);
      setHealth({
        status: payload.status === 'ok' ? 'ok' : 'degraded',
        database: payload.database || null,
      });
    } catch (error) {
      if (error.name === 'AbortError') return;
      if (error.status === 503) {
        setHealth({ status: 'degraded', database: { state: 'disconnected', connected: false } });
      } else {
        setHealth({ status: 'error', database: null });
      }
    }
  }, []);

  const fetchStats = useCallback(async (signal) => {
    setIsLoadingStats(true);
    try {
      const payload = await api.getStats(signal);
      setStats(payload.data);
    } catch (error) {
      if (error.name === 'AbortError') return;
      setStats(null);
    } finally {
      setIsLoadingStats(false);
    }
  }, []);

  const fetchApplications = useCallback(
    async (signal) => {
      setIsLoadingList(true);
      setListError('');
      try {
        const payload = await api.getApplications(
          {
            search: debouncedSearch,
            status: statusFilter,
            sort: sortBy,
            page,
            limit: DEFAULT_PAGE_SIZE,
          },
          signal
        );
        const rows = payload?.data || [];
        const meta = payload?.meta || {};
        const nextTotal = typeof meta.total === 'number' ? meta.total : rows.length;
        const nextLimit = typeof meta.limit === 'number' ? meta.limit : DEFAULT_PAGE_SIZE;
        const nextTotalPages =
          typeof meta.totalPages === 'number'
            ? meta.totalPages
            : nextTotal === 0
              ? 0
              : Math.ceil(nextTotal / nextLimit);

        // If the current page is now past the last page (e.g., after deleting the final row), step back.
        if (nextTotalPages > 0 && page > nextTotalPages) {
          setPage(nextTotalPages);
          return;
        }

        setApplications(rows);
        setPagination({
          total: nextTotal,
          page: typeof meta.page === 'number' ? meta.page : page,
          limit: nextLimit,
          totalPages: nextTotalPages,
        });
      } catch (error) {
        if (error.name === 'AbortError') return;
        setListError(error.message || 'Unable to load applications.');
      } finally {
        setIsLoadingList(false);
      }
    },
    [debouncedSearch, statusFilter, sortBy, page]
  );

  // Initial health & stats fetch
  useEffect(() => {
    const controller = new AbortController();
    checkHealth(controller.signal);
    fetchStats(controller.signal);
    return () => controller.abort();
  }, [checkHealth, fetchStats]);

  // Fetch list when filters/search/sort change
  useEffect(() => {
    const controller = new AbortController();
    fetchApplications(controller.signal);
    return () => controller.abort();
  }, [fetchApplications]);

  const refreshAll = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([checkHealth(), fetchStats(), fetchApplications()]);
    } finally {
      setIsRefreshing(false);
    }
  }, [checkHealth, fetchStats, fetchApplications]);

  const handleOpenCreate = () => {
    setFormModal({ isOpen: true, mode: 'create', application: null });
  };

  const handleOpenEdit = (application) => {
    setViewingApp(null);
    setFormModal({ isOpen: true, mode: 'edit', application });
  };

  const handleCloseForm = () => {
    if (isSaving) return;
    setFormModal({ isOpen: false, mode: 'create', application: null });
  };

  const handleSubmitForm = async (formData) => {
    setIsSaving(true);
    try {
      if (formModal.mode === 'edit' && formModal.application) {
        await api.updateApplication(formModal.application.id, formData);
        addToast(`Updated ${formData.company} — ${formData.role}.`, 'success');
      } else {
        await api.createApplication(formData);
        addToast(`Added ${formData.company} — ${formData.role}.`, 'success');
      }
      setFormModal({ isOpen: false, mode: 'create', application: null });
      await Promise.all([fetchApplications(), fetchStats()]);
    } catch (error) {
      addToast(error.message || 'Failed to save application.', 'error');
      throw error;
    } finally {
      setIsSaving(false);
    }
  };

  const handleRequestDelete = (application) => {
    setViewingApp(null);
    setDeletingApp(application);
  };

  const handleConfirmDelete = async () => {
    if (!deletingApp) return;
    setIsDeleting(true);
    try {
      await api.deleteApplication(deletingApp.id);
      addToast(`Deleted ${deletingApp.company} — ${deletingApp.role}.`, 'success');
      setDeletingApp(null);
      await Promise.all([fetchApplications(), fetchStats()]);
    } catch (error) {
      addToast(error.message || 'Failed to delete application.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const handleResetFilters = () => {
    setSearchInput('');
    setDebouncedSearch('');
    setStatusFilter('All');
    setSortBy('newest');
    setPage(1);
  };

  const hasActiveFilters = Boolean(searchInput.trim() || statusFilter !== 'All');

  return (
    <div className="app-shell">
      <Header
        health={health}
        onAddClick={handleOpenCreate}
        onRefresh={refreshAll}
        isRefreshing={isRefreshing}
      />

      <main className="container main-content">
        <section className="hero-intro">
          <div>
            <h1 className="page-title">Job Applications</h1>
            <p className="page-subtitle">
              Track every application, interview stage, and offer from submission to decision.
            </p>
          </div>
        </section>

        <StatsCards
          stats={stats}
          activeStatus={statusFilter}
          onSelectStatus={handleStatusChange}
          isLoading={isLoadingStats}
        />

        <div className="dashboard-grid">
          <section className="card list-card" aria-label="Applications list">
            <Toolbar
              searchQuery={searchInput}
              onSearchChange={handleSearchChange}
              statusFilter={statusFilter}
              onStatusChange={handleStatusChange}
              sortBy={sortBy}
              onSortChange={handleSortChange}
              resultCount={pagination.total}
              hasActiveFilters={hasActiveFilters}
              onResetFilters={handleResetFilters}
            />

            <ApplicationList
              applications={applications}
              isLoading={isLoadingList}
              error={listError}
              hasActiveFilters={hasActiveFilters}
              onRetry={refreshAll}
              onAddClick={handleOpenCreate}
              onClearFilters={handleResetFilters}
              onView={setViewingApp}
              onEdit={handleOpenEdit}
              onDelete={handleRequestDelete}
            />

            {!isLoadingList && !listError && (
              <Pagination
                page={pagination.page}
                limit={pagination.limit}
                total={pagination.total}
                totalPages={pagination.totalPages}
                isLoading={isLoadingList}
                onPageChange={setPage}
              />
            )}
          </section>

          <StatusChart
            stats={stats}
            activeStatus={statusFilter}
            onSelectStatus={handleStatusChange}
            isLoading={isLoadingStats}
          />
        </div>
      </main>

      <footer className="app-footer">
        <div className="container footer-inner">
          <span>JobTrack — Built with React, Express &amp; MongoDB</span>
          <span>Live data synced from MongoDB Atlas</span>
        </div>
      </footer>

      <ApplicationModal
        isOpen={formModal.isOpen}
        mode={formModal.mode}
        application={formModal.application}
        isSaving={isSaving}
        onClose={handleCloseForm}
        onSubmit={handleSubmitForm}
      />

      <ApplicationDetailModal
        application={viewingApp}
        onClose={() => setViewingApp(null)}
        onEdit={handleOpenEdit}
        onDelete={handleRequestDelete}
      />

      <ConfirmDialog
        isOpen={Boolean(deletingApp)}
        title="Delete application?"
        message={
          deletingApp
            ? `Are you sure you want to remove your application for ${deletingApp.role} at ${deletingApp.company}? This action cannot be undone.`
            : ''
        }
        confirmLabel="Delete Application"
        isBusy={isDeleting}
        onCancel={() => {
          if (!isDeleting) setDeletingApp(null);
        }}
        onConfirm={handleConfirmDelete}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
