import React, { useEffect, useMemo, useState } from 'react';
import {
  Trash2,
  RotateCcw,
  Download,
  Search,
  Ban,
  FileJson,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../api/client';
import { ISSUE_TYPES, STATUSES, STATUS_MAP, formatDateTime } from '../constants/jira';
import { IssueTypeIcon, UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';
import PageLoader from './PageLoader';

export default function DeletedTasksView({ currentUser, projects = [], users = [], onRestored }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchText, setSearchText] = useState('');
  const [projectFilter, setProjectFilter] = useState([]);
  const [deletedByFilter, setDeletedByFilter] = useState([]);
  const [typeFilter, setTypeFilter] = useState([]);
  const [statusFilter, setStatusFilter] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const activeFilterCount = [
    searchText.trim() !== '',
    projectFilter.length > 0,
    deletedByFilter.length > 0,
    typeFilter.length > 0,
    statusFilter.length > 0,
    dateFrom !== '',
    dateTo !== '',
  ].filter(Boolean).length;

  const isSuperAdmin = currentUser?.system_role === 'super_admin';

  const loadDeleted = async () => {
    setLoading(true);
    setError('');
    try {
      const list = await api.adminListDeletedIssues();
      setItems(list);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) loadDeleted();
    else setLoading(false);
  }, [isSuperAdmin]);

  const filtered = useMemo(() => {
    return items.filter((iss) => {
      if (projectFilter.length > 0 && !projectFilter.includes(iss.project_id)) return false;
      if (deletedByFilter.length > 0 && !deletedByFilter.includes(iss.deleted_by)) return false;
      if (typeFilter.length > 0 && !typeFilter.includes(iss.type)) return false;
      if (statusFilter.length > 0 && !statusFilter.includes(iss.status)) return false;
      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        if (
          !iss.title.toLowerCase().includes(q) &&
          !iss.issue_key.toLowerCase().includes(q) &&
          !(iss.description || '').toLowerCase().includes(q) &&
          !(iss.assignee_name || '').toLowerCase().includes(q) &&
          !(iss.deleted_by_name || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }
      const delDate = (iss.deleted_at || '').slice(0, 10);
      if (dateFrom && (!delDate || delDate < dateFrom)) return false;
      if (dateTo && (!delDate || delDate > dateTo)) return false;
      return true;
    });
  }, [items, projectFilter, deletedByFilter, typeFilter, statusFilter, searchText, dateFrom, dateTo]);

  if (!isSuperAdmin) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Super Admin Access Required</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins can view and restore deleted tasks.
        </p>
      </div>
    );
  }

  const handleRestore = async (iss) => {
    setError('');
    try {
      await api.adminRestoreIssue(iss.id);
      await loadDeleted();
      await onRestored?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handlePurge = async (iss) => {
    if (!window.confirm(`Permanently delete ${iss.issue_key}? This cannot be undone.`)) return;
    setError('');
    try {
      await api.adminPurgeIssue(iss.id);
      await loadDeleted();
    } catch (err) {
      setError(err.message);
    }
  };

  const resetFilters = () => {
    setSearchText('');
    setProjectFilter([]);
    setDeletedByFilter([]);
    setTypeFilter([]);
    setStatusFilter([]);
    setDateFrom('');
    setDateTo('');
  };

  const exportCsv = () => {
    const headers = [
      'Key',
      'Project',
      'Type',
      'Summary',
      'Status',
      'Priority',
      'Assignee',
      'Deleted By',
      'Deleted At',
      'Created At',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const lines = [
      headers.join(','),
      ...filtered.map((i) =>
        [
          esc(i.issue_key),
          esc(i.project_key),
          esc(i.type),
          esc(i.title),
          esc(i.status),
          esc(i.priority),
          esc(i.assignee_name || 'Unassigned'),
          esc(i.deleted_by_name || 'Unknown'),
          esc(i.deleted_at || ''),
          esc(i.created_at || ''),
        ].join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deleted-tasks-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(filtered, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `deleted-tasks-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Deleted Tasks</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <Trash2 size={21} className="text-[#DE350B]" />
            Deleted Tasks ({filtered.length})
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Audit who deleted tasks and when, restore them back to their projects, or export the log.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <FilterButton activeCount={activeFilterCount} onClick={() => setFilterDrawerOpen(true)} />
          <button
            onClick={resetFilters}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-medium bg-white text-[#42526E] border border-[#DFE1E6] hover:bg-[#F4F5F7] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            Export CSV
          </button>
          <button
            onClick={exportJson}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-medium bg-white text-[#172B4D] border border-[#DFE1E6] hover:bg-[#F4F5F7] flex items-center gap-1.5 cursor-pointer"
          >
            <FileJson size={14} />
            Export JSON
          </button>
        </div>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}

      <TableFilterDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="Deleted Tasks Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Search</label>
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Key, summary, deleted by..."
            className="w-full h-8 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Project</label>
          <JiraSelect
            multiple
            searchable
            value={projectFilter}
            onChange={setProjectFilter}
            placeholder="All Projects"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` }))}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Type</label>
          <JiraSelect
            multiple
            value={typeFilter}
            onChange={setTypeFilter}
            placeholder="All Types"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={ISSUE_TYPES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Status</label>
          <JiraSelect
            multiple
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="All Statuses"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Deleted By</label>
          <JiraSelect
            multiple
            value={deletedByFilter}
            onChange={setDeletedByFilter}
            searchable
            placeholder="All Users"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={users.map((u) => ({ value: u.id, label: u.name }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deleted From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deleted To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>
      </TableFilterDrawer>

      {/* Filters */}
      <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-4 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div className="col-span-2 sm:col-span-1 lg:col-span-2">
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Search</label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="Key, summary, deleted by..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Project</label>
          <JiraSelect
            multiple
            searchable
            value={projectFilter}
            onChange={setProjectFilter}
            placeholder="All Projects"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={210}
            options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` }))}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deleted By</label>
          <JiraSelect
            multiple
            value={deletedByFilter}
            onChange={setDeletedByFilter}
            searchable
            placeholder="All Users"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={210}
            options={users.map((u) => ({ value: u.id, label: u.name }))}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Type</label>
          <JiraSelect
            multiple
            value={typeFilter}
            onChange={setTypeFilter}
            placeholder="All Types"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={160}
            options={ISSUE_TYPES.map((t) => ({ value: t.id, label: t.label }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-8 px-1.5 text-[11.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-8 px-1.5 text-[11.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead>
            <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
              <th className="py-2.5 px-3">Key</th>
              <th className="py-2.5 px-3">Summary</th>
              <th className="py-2.5 px-3">Project</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Deleted By</th>
              <th className="py-2.5 px-3">Deleted At</th>
              <th className="py-2.5 px-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBECF0] text-[13px]">
            {loading ? (
              <tr>
                <td colSpan={7} className="p-0">
                  <PageLoader compact label="Loading deleted tasks..." />
                </td>
              </tr>
            ) : filtered.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-10 text-center text-[#6B778C]">
                  No deleted tasks found.
                </td>
              </tr>
            ) : (
              filtered.map((iss) => {
                const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                return (
                  <tr key={iss.id} className="hover:bg-[#F4F5F7]/60">
                    <td className="py-2.5 px-3 font-mono text-[12px] text-[#5E6C84]">
                      <div className="flex items-center gap-1.5">
                        <IssueTypeIcon type={iss.type} size={13} />
                        <span>{iss.issue_key}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172B4D] max-w-xs truncate">{iss.title}</td>
                    <td className="py-2.5 px-3 text-[12.5px] text-[#42526E]">
                      {iss.project_name} ({iss.project_key})
                    </td>
                    <td className="py-2.5 px-3">
                      <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${st.bg} ${st.text}`}>
                        {st.label}
                      </span>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-2">
                        <UserAvatar
                          user={
                            iss.deleted_by_name
                              ? {
                                  name: iss.deleted_by_name,
                                  initials: iss.deleted_by_initials,
                                  avatar_color: iss.deleted_by_color,
                                }
                              : null
                          }
                          size={22}
                        />
                        <span className="text-[12.5px] text-[#172B4D]">
                          {iss.deleted_by_name || 'Unknown'}
                        </span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[12px] text-[#5E6C84]">
                      {formatDateTime(iss.deleted_at)}
                    </td>
                    <td className="py-2.5 px-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          onClick={() => handleRestore(iss)}
                          className="px-2.5 py-1 rounded-[4px] text-[12px] font-semibold bg-[#E3FCEF] hover:bg-[#ABF5D1] text-[#006644] inline-flex items-center gap-1 cursor-pointer"
                        >
                          <RotateCcw size={12} />
                          Restore
                        </button>
                        <button
                          onClick={() => handlePurge(iss)}
                          title="Delete permanently"
                          className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
