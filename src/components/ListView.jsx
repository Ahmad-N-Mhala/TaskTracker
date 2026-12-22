import React, { useMemo, useState } from 'react';
import { ArrowUpDown, Search, Plus } from 'lucide-react';
import { ISSUE_TYPES, PRIORITIES, STATUSES, STATUS_MAP, formatDateTime, formatMinutes, getDueDateState, matchesIssueSearch } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';
import StatusDropdown from './StatusDropdown';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';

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
  const [statusFilter, setStatusFilter] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('list_status');
    return raw && raw !== 'ALL' ? raw.split(',').filter(Boolean) : [];
  });
  const [typeFilter, setTypeFilter] = useState([]);
  const [assigneeFilter, setAssigneeFilter] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState([]);
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const handleStatusFilterChange = (val) => {
    const arr = Array.isArray(val) ? val : [];
    setStatusFilter(arr);
    const url = new URL(window.location.href);
    if (arr.length > 0) url.searchParams.set('list_status', arr.join(','));
    else url.searchParams.delete('list_status');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };
  const [sortBy, setSortBy] = useState('created_at');
  const [sortDir, setSortDir] = useState('desc');

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const activeFilterCount = [
    search.trim() !== '',
    statusFilter.length > 0,
    typeFilter.length > 0,
    assigneeFilter.length > 0,
    priorityFilter.length > 0,
    dueFrom !== '',
    dueTo !== '',
    createdFrom !== '',
    createdTo !== '',
  ].filter(Boolean).length;

  const resetAllFilters = () => {
    handleSearchChange('');
    handleStatusFilterChange([]);
    setTypeFilter([]);
    setAssigneeFilter([]);
    setPriorityFilter([]);
    setDueFrom('');
    setDueTo('');
    setCreatedFrom('');
    setCreatedTo('');
  };

  const filtered = useMemo(() => {
    const list = issues.filter((iss) => {
      if (statusFilter.length > 0 && !statusFilter.includes(iss.status)) return false;
      if (typeFilter.length > 0 && !typeFilter.includes(iss.type)) return false;
      if (assigneeFilter.length > 0) {
        const matchA = assigneeFilter.some((a) =>
          a === 'UNASSIGNED' ? iss.assignee_id === null : iss.assignee_id === a
        );
        if (!matchA) return false;
      }
      if (priorityFilter.length > 0 && !priorityFilter.includes(iss.priority)) return false;
      if (dueFrom && (!iss.due_date || iss.due_date < dueFrom)) return false;
      if (dueTo && (!iss.due_date || iss.due_date > dueTo)) return false;
      const cDate = (iss.created_at || '').slice(0, 10);
      if (createdFrom && (!cDate || cDate < createdFrom)) return false;
      if (createdTo && (!cDate || cDate > createdTo)) return false;
      if (search.trim() && !matchesIssueSearch(iss, search, userMap)) {
        return false;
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
  }, [issues, statusFilter, typeFilter, assigneeFilter, priorityFilter, dueFrom, dueTo, createdFrom, createdTo, search, sortBy, sortDir]);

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
            placeholder="Search task, user, description..."
            className="w-full h-8 pl-8 pr-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
          />
        </div>
        <JiraSelect
          multiple
          value={statusFilter}
          onChange={handleStatusFilterChange}
          placeholder="All statuses"
          className="h-8 px-2.5 text-[13px] bg-[#FAFBFC] w-44"
          menuWidth={190}
          options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
        />
        <FilterButton activeCount={activeFilterCount} onClick={() => setFilterDrawerOpen(true)} />
        <span className="text-[12px] text-[#6B778C] ml-auto">
          Showing {filtered.length} of {issues.length} issues
        </span>
      </div>

      <TableFilterDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="List Table Filters"
        activeCount={activeFilterCount}
        onReset={resetAllFilters}
      >
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Key / Summary</label>
          <input
            type="text"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
            placeholder="Search key or summary..."
            className="w-full h-8 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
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
            onChange={handleStatusFilterChange}
            placeholder="All Statuses"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Assignee</label>
          <JiraSelect
            multiple
            value={assigneeFilter}
            onChange={setAssigneeFilter}
            searchable
            placeholder="All Assignees"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={[
              { value: 'UNASSIGNED', label: 'Unassigned' },
              ...users.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Priority</label>
          <JiraSelect
            multiple
            value={priorityFilter}
            onChange={setPriorityFilter}
            placeholder="All Priorities"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={PRIORITIES.map((p) => ({ value: p.id, label: p.label }))}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deadline From</label>
            <input
              type="date"
              value={dueFrom}
              onChange={(e) => setDueFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deadline To</label>
            <input
              type="date"
              value={dueTo}
              onChange={(e) => setDueTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Created From</label>
            <input
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Created To</label>
            <input
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>
      </TableFilterDrawer>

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
                      <StatusDropdown
                        value={iss.status}
                        onChange={(nextStatus) => onUpdateIssue(iss.id, { status: nextStatus })}
                      />
                    </td>
                    <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                      <JiraSelect
                        value={iss.assignee_id || ''}
                        onChange={(val) => onUpdateIssue(iss.id, { assignee_id: val || null })}
                        searchable
                        menuWidth={230}
                        className="h-7 px-1.5 text-[12.5px] border-transparent bg-transparent hover:bg-[#EBECF0] w-40"
                        options={[
                          {
                            value: '',
                            label: 'Unassigned',
                            render: () => (
                              <span className="flex items-center gap-2 text-[#6B778C]">
                                <UserAvatar user={null} size={20} />
                                <span>Unassigned</span>
                              </span>
                            ),
                          },
                          ...users.map((u) => ({
                            value: u.id,
                            label: u.name,
                            render: () => (
                              <span className="flex items-center gap-2 truncate">
                                <UserAvatar user={u} size={20} />
                                <span className="truncate">{u.name}</span>
                              </span>
                            ),
                          })),
                        ]}
                      />
                    </td>
                    <td className="py-2 px-3" onClick={(e) => e.stopPropagation()}>
                      <JiraSelect
                        value={iss.priority}
                        onChange={(val) => onUpdateIssue(iss.id, { priority: val })}
                        menuWidth={170}
                        className="h-7 px-1.5 text-[12.5px] border-transparent bg-transparent hover:bg-[#EBECF0] w-28"
                        options={PRIORITIES.map((p) => ({
                          value: p.id,
                          label: p.label,
                          render: () => (
                            <span className="flex items-center gap-1.5">
                              <PriorityIcon priority={p.id} size={14} />
                              <span>{p.label}</span>
                            </span>
                          ),
                        }))}
                      />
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
