import React, { useEffect, useState } from 'react';
import {
  MailCheck,
  Search,
  RotateCcw,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Clock,
  Eye,
  X,
  Ban,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../api/client';
import { formatDateTime } from '../constants/jira';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';
import PageLoader from './PageLoader';

export default function EmailLogsView({ currentUser }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';

  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [totalPages, setTotalPages] = useState(1);

  const [searchInput, setSearchInput] = useState('');
  const [debouncedQ, setDebouncedQ] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [selectedLog, setSelectedLog] = useState(null);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (searchInput ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (pageSize !== 25 ? 1 : 0);

  // Debounce search input for smooth big-data querying
  useEffect(() => {
    const t = setTimeout(() => {
      setDebouncedQ(searchInput);
      setPage(1);
    }, 280);
    return () => clearTimeout(t);
  }, [searchInput]);

  const loadLogs = async () => {
    if (!isSuperAdmin) return;
    setLoading(true);
    setError('');
    try {
      const res = await api.adminGetEmailLogs({
        page,
        pageSize,
        q: debouncedQ,
        status: statusFilter,
        from: dateFrom,
        to: dateTo,
      });
      setItems(res.items || []);
      setTotal(res.total || 0);
      setTotalPages(res.totalPages || 1);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) loadLogs();
    else setLoading(false);
  }, [isSuperAdmin, page, pageSize, debouncedQ, statusFilter, dateFrom, dateTo]);

  if (!isSuperAdmin) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Super Admin Access Required</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins can view system email logs.
        </p>
      </div>
    );
  }

  const resetFilters = () => {
    setSearchInput('');
    setDebouncedQ('');
    setStatusFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const exportPageCsv = () => {
    const headers = ['ID', 'Recipient', 'Subject', 'Status', 'Error', 'Sent At'];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...items.map((l) =>
        [esc(l.id), esc(l.to_email), esc(l.subject), esc(l.status), esc(l.error_message), esc(l.created_at)].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `email-logs-page-${page}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const startIdx = total === 0 ? 0 : (page - 1) * pageSize + 1;
  const endIdx = Math.min(total, page * pageSize);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Email Logs</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <MailCheck size={22} className="text-[#0052CC]" />
            Email Delivery Logs ({total.toLocaleString()})
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Paginated audit log of all emails sent or queued by HNW Task Tracker.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FilterButton activeCount={activeFilterCount} onClick={() => setFiltersOpen(true)} />
          <button
            onClick={resetFilters}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-medium bg-white text-[#42526E] border border-[#DFE1E6] hover:bg-[#F4F5F7] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            onClick={exportPageCsv}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}

      {/* Quick Search Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[240px] max-w-sm">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => setSearchInput(e.target.value)}
            placeholder="Search recipient, subject, or body..."
            className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
          />
        </div>
        {activeFilterCount > 0 && (
          <button
            onClick={resetFilters}
            className="text-[12px] font-medium text-[#0052CC] hover:underline cursor-pointer"
          >
            Clear {activeFilterCount} filter{activeFilterCount === 1 ? '' : 's'}
          </button>
        )}
      </div>

      <TableFilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Email Log Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Search (Recipient / Subject / Body)
          </label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Recipient, subject, or body..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Status</label>
          <JiraSelect
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              setPage(1);
            }}
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              { value: 'ALL', label: 'All Statuses' },
              { value: 'sent', label: 'Sent (SMTP)' },
              { value: 'queued_local', label: 'Queued Local' },
              { value: 'failed', label: 'Failed' },
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Sent From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => {
                setDateFrom(e.target.value);
                setPage(1);
              }}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Sent To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => {
                setDateTo(e.target.value);
                setPage(1);
              }}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Rows / Page</label>
          <JiraSelect
            value={pageSize}
            onChange={(val) => {
              setPageSize(Number(val));
              setPage(1);
            }}
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              { value: 25, label: '25 rows' },
              { value: 50, label: '50 rows' },
              { value: 100, label: '100 rows' },
            ]}
          />
        </div>
      </TableFilterDrawer>

      {/* Table */}
      <div className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[820px]">
          <thead>
            <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
              <th className="py-2.5 px-3">Recipient</th>
              <th className="py-2.5 px-3">Subject</th>
              <th className="py-2.5 px-3 w-32">Status</th>
              <th className="py-2.5 px-3">Error</th>
              <th className="py-2.5 px-3 w-40">Sent At</th>
              <th className="py-2.5 px-3 w-20 text-right">View</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBECF0] text-[13px]">
            {loading ? (
              <tr>
                <td colSpan={6} className="p-0">
                  <PageLoader compact label="Loading email logs..." />
                </td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 text-center text-[#6B778C]">
                  No email logs match your filters.
                </td>
              </tr>
            ) : (
              items.map((l) => (
                <tr key={l.id} className="hover:bg-[#F4F5F7]/60">
                  <td className="py-2.5 px-3 font-medium text-[#172B4D]">{l.to_email}</td>
                  <td className="py-2.5 px-3 text-[#172B4D] max-w-sm truncate">{l.subject}</td>
                  <td className="py-2.5 px-3">
                    <span
                      className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        l.status === 'sent'
                          ? 'bg-[#E3FCEF] text-[#006644]'
                          : l.status === 'failed'
                          ? 'bg-[#FFEBE6] text-[#BF2600]'
                          : 'bg-[#DEEBFF] text-[#0747A6]'
                      }`}
                    >
                      {l.status === 'sent' ? (
                        <CheckCircle2 size={11} />
                      ) : l.status === 'failed' ? (
                        <AlertCircle size={11} />
                      ) : (
                        <Clock size={11} />
                      )}
                      {l.status}
                    </span>
                  </td>
                  <td className="py-2.5 px-3 text-[12px] text-[#BF2600] max-w-xs truncate">
                    {l.error_message || '—'}
                  </td>
                  <td className="py-2.5 px-3 text-[12px] text-[#5E6C84]">
                    {formatDateTime(l.created_at)}
                  </td>
                  <td className="py-2.5 px-3 text-right">
                    <button
                      onClick={() => setSelectedLog(l)}
                      className="px-2 py-1 rounded-[4px] text-[12px] font-medium text-[#0052CC] hover:bg-[#E9F2FF] inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Eye size={13} />
                      View
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

        {/* Pagination Bar */}
        <div className="px-4 py-3 bg-[#FAFBFC] border-t border-[#DFE1E6] flex flex-wrap items-center justify-between gap-3 text-[12.5px] text-[#5E6C84]">
          <div>
            Showing <span className="font-semibold text-[#172B4D]">{startIdx}</span>–
            <span className="font-semibold text-[#172B4D]">{endIdx}</span> of{' '}
            <span className="font-semibold text-[#172B4D]">{total.toLocaleString()}</span> emails
          </div>

          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="px-2.5 py-1 rounded-[4px] border border-[#DFE1E6] bg-white hover:bg-[#EBECF0] disabled:opacity-50 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              <ChevronLeft size={14} />
              Prev
            </button>
            <span className="px-2 font-medium text-[#172B4D]">
              Page {page} of {totalPages}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="px-2.5 py-1 rounded-[4px] border border-[#DFE1E6] bg-white hover:bg-[#EBECF0] disabled:opacity-50 flex items-center gap-1 cursor-pointer disabled:cursor-not-allowed"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Email Detail Modal */}
      {selectedLog && (
        <div
          className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4"
          onClick={() => setSelectedLog(null)}
        >
          <div
            className="bg-white w-full max-w-xl rounded-[6px] shadow-2xl border border-[#DFE1E6] overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between bg-[#FAFBFC]">
              <h3 className="text-[15px] font-semibold text-[#172B4D] truncate pr-4">
                {selectedLog.subject}
              </h3>
              <button
                onClick={() => setSelectedLog(null)}
                className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#5E6C84] pb-2 border-b border-[#EBECF0]">
                <div>
                  To: <span className="font-semibold text-[#172B4D]">{selectedLog.to_email}</span>
                </div>
                <div>{formatDateTime(selectedLog.created_at)}</div>
              </div>
              {selectedLog.error_message && (
                <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12px]">
                  Error: {selectedLog.error_message}
                </div>
              )}
              <pre className="p-3.5 bg-[#FAFBFC] border border-[#EBECF0] rounded-[4px] text-[13px] text-[#172B4D] whitespace-pre-wrap font-sans max-h-80 overflow-y-auto">
                {selectedLog.body}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
