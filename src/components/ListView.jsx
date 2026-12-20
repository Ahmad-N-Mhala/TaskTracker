import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, Plus } from 'lucide-react';
import { PRIORITIES, STATUSES, STATUS_MAP, formatDateTime, formatMinutes, getDueDateState } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';

export default function ListView({
  project,
  issues,
  users,
  onSelectIssue,
  onUpdateIssue,
  onOpenCreateIssue,
}) {
  const [search, setSearch] = useState(
    () => new URLSearchParams(window.location.search).get('list_q') || ''
  );

  const handleSearchChange = (val) => {
    setSearch(val);
    const url = new URL(window.location.href);
    if (val.trim()) url.searchParams.set('list_q', val);
    else url.searchParams.delete('list_q');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };
  const [statusFilter, setStatusFilter] = useState(
    () => new URLSearchParams(window.location.search).get('list_status') || 'ALL'
  );

  const handleStatusFilterChange = (val) => {
    setStatusFilter(val);
    const url = new URL(window.location.href);
    if (val && val !== 'ALL') url.searchParams.set('list_status', val);
    else url.searchParams.delete('list_status');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const filtered = useMemo(() => {
    const list = issues.filter((iss) => {
      if (statusFilter !== 'ALL' && iss.status !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        if (!iss.title.toLowerCase().includes(q) && !iss.issue_key.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

    list.sort((a, b) => {
      const av = a[sortBy] ?? '';
      const bv = b[sortBy] ?? '';
      const cmp = String(av).localeCompare(String(bv));
      return sortDir === 'asc' ? cmp : -cmp;
    });
    return list;
  }, [issues, statusFilter, search, sortBy, sortDir]);

  const toggleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Projects / {project.name} / List</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">All Issues</h1>
        </div>
        <button
          onClick={onOpenCreateIssue}
          className="px-3 py-1.5 rounded-[3px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
        >
          <Plus size={14} />
          Create issue
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-64">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Filter by key or summary..."
            className="w-full h-8 pl-8 pr-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => handleStatusFilterChange(e.target.value)}
          className="h-8 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
        >
          <option value="ALL">All statuses</option>
          {STATUSES.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
        <span className="text-[12px] text-[#6B778C] ml-auto">
          Showing {filtered.length} of {issues.length} issues
        </span>
      </div>

      {/* Table */}
      <div className="border border-[#DFE1E6] rounded-[4px] overflow-x-auto bg-white">
        <table className="w-full text-left border-collapse min-w-[880px]">
          <thead>
            <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
              <th className="py-2.5 px-3 w-12">Type</th>
              <th className="py-2.5 px-3 w-24 cursor-pointer" onClick={() => toggleSort('issue_key')}>
                <span className="inline-flex items-center gap-1">
                  Key <ArrowUpDown size={11} />
                </span>
              </th>
              <th className="py-2.5 px-3 cursor-pointer" onClick={() => toggleSort('title')}>
                <span className="inline-flex items-center gap-1">
                  Summary <ArrowUpDown size={11} />
                </span>
              </th>
              <th className="py-2.5 px-3 w-36 cursor-pointer" onClick={() => toggleSort('status')}>
                <span className="inline-flex items-center gap-1">
                  Status <ArrowUpDown size={11} />
                </span>
              </th>
              <th className="py-2.5 px-3 w-44">Assignee</th>
              <th className="py-2.5 px-3 w-28">Priority</th>
              <th className="py-2.5 px-3 w-36 cursor-pointer" onClick={() => toggleSort('due_date')}>
                <span className="inline-flex items-center gap-1">
                  Deadline <ArrowUpDown size={11} />
                </span>
              </th>
              <th className="py-2.5 px-3 w-24">Working Hrs</th>
              <th className="py-2.5 px-3 w-20">Logged</th>
              <th className="py-2.5 px-3 w-36 cursor-pointer" onClick={() => toggleSort('created_at')}>
                <span className="inline-flex items-center gap-1">
                  Created <ArrowUpDown size={11} />
                </span>
              </th>
              <th className="py-2.5 px-3 w-32">Updated</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBECF0] text-[13px]">
            {filtered.length === 0 ? (
              <tr>
                <td colSpan={11} className="py-8 text-center text-[#6B778C]">
                  No issues match your current filters.
                </td>
              </tr>
            ) : (
              filtered.map((iss) => {
                const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                const due = getDueDateState(iss.due_date, iss.status);
                const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                return (
                  <tr
                    key={iss.id}
                    onClick={() => onSelectIssue(iss.id)}
                    className="hover:bg-[#F4F5F7]/70 cursor-pointer transition"
                  >
                    <td className="py-2 px-3">
                      <IssueTypeIcon type={iss.type} size={14} />
                    </td>
                    <td className="py-2 px-3 font-mono text-[12px] text-[#5E6C84] font-medium">
                      {iss.issue_key}
                    </td>
                    <td className="py-2 px-3 font-medium text-[#172B4D] max-w-xs truncate">
                      {iss.title}
                    </td>
                    <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                      <select
                        value={iss.status}
                        onChange={(e) => onUpdateIssue(iss.id, { status: e.target.value })}
                        className={`text-[11px] font-bold px-2 py-1 rounded-[3px] cursor-pointer focus:outline-none ${st.bg} ${st.text}`}
                      >
                        {STATUSES.map((s) => (
                          <option key={s.id} value={s.id} className="bg-white text-[#172B4D]">
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-2">
                        <UserAvatar user={assignee} size={20} />
                        <select
                          value={iss.assignee_id || ''}
                          onChange={(e) =>
                            onUpdateIssue(iss.id, { assignee_id: e.target.value || null })
                          }
                          className="text-[12.5px] text-[#172B4D] bg-transparent hover:bg-[#EBECF0] rounded px-1 py-0.5 cursor-pointer focus:outline-none max-w-[130px] truncate"
                        >
                          <option value="">Unassigned</option>
                          {users.map((u) => (
                            <option key={u.id} value={u.id}>
                              {u.name}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center gap-1.5">
                        <PriorityIcon priority={iss.priority} size={14} />
                        <select
                          value={iss.priority}
                          onChange={(e) => onUpdateIssue(iss.id, { priority: e.target.value })}
                          className="text-[12.5px] text-[#42526E] bg-transparent hover:bg-[#EBECF0] rounded px-1 py-0.5 cursor-pointer focus:outline-none"
                        >
                          {PRIORITIES.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.label}
                            </option>
                          ))}
                        </select>
                      </div>
                    </td>
                    <td className="py-2 px-3">
                      {due ? (
                        <span
                          className={`text-[11.5px] font-medium px-1.5 py-0.5 rounded ${
                            due.variant === 'overdue'
                              ? 'bg-[#FFEBE6] text-[#BF2600]'
                              : due.variant === 'soon'
                              ? 'bg-[#FFFAE6] text-[#974F0C]'
                              : due.variant === 'done'
                              ? 'bg-[#E3FCEF] text-[#006644]'
                              : 'text-[#42526E]'
                          }`}
                        >
                          {due.label}
                        </span>
                      ) : (
                        <span className="text-[#97A0AF] text-[12px]">—</span>
                      )}
                    </td>
                    <td className="py-2 px-3 text-[12px] text-[#42526E]">
                      {iss.working_hours !== null && iss.working_hours !== undefined ? `${iss.working_hours}h` : '—'}
                    </td>
                    <td className="py-2 px-3 text-[12px] text-[#5E6C84]">
                      {iss.total_logged_minutes > 0 ? formatMinutes(iss.total_logged_minutes) : '—'}
                    </td>
                    <td className="py-2 px-3 text-[11.5px] text-[#6B778C]">
                      {formatDateTime(iss.created_at)}
                    </td>
                    <td className="py-2 px-3 text-[11.5px] text-[#6B778C]">
                      {formatDateTime(iss.updated_at)}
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
