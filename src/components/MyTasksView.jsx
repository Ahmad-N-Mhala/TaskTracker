import React, { useMemo, useState } from 'react';
import {
  CheckSquare,
  Search,
  AlertTriangle,
  Clock,
  CheckCircle2,
  ListChecks,
  RotateCcw,
  ShieldCheck,
  Check,
  Undo2,
} from 'lucide-react';
import {
  ISSUE_TYPES,
  PRIORITIES,
  STATUSES,
  STATUS_MAP,
  formatDateTime,
  formatMinutes,
  getDueDateState,
  matchesIssueSearch,
} from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, LabelChip } from './Icons';
import StatusDropdown from './StatusDropdown';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';

export default function MyTasksView({
  currentUser,
  projects = [],
  teams = [],
  users = [],
  projectLabels = [],
  allIssues = [],
  onSelectIssue,
  onUpdateIssue,
  onApproveIssue,
  onReturnIssue,
}) {
  const [returningId, setReturningId] = useState(null);
  const [returnReason, setReturnReason] = useState('');
  const [actionBusyId, setActionBusyId] = useState(null);
  const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get('task_q') || '');
  const [statusFilter, setStatusFilter] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('task_status');
    return raw && raw !== 'ALL' ? raw.split(',').filter(Boolean) : [];
  });
  const [priorityFilter, setPriorityFilter] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('task_priority');
    return raw && raw !== 'ALL' ? raw.split(',').filter(Boolean) : [];
  });
  const [projectFilter, setProjectFilter] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('task_project');
    return raw && raw !== 'ALL' ? raw.split(',').filter(Boolean) : [];
  });
  const [typeFilter, setTypeFilter] = useState([]);
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [filterDrawerOpen, setFilterDrawerOpen] = useState(false);

  const activeFilterCount = [
    search.trim() !== '',
    statusFilter.length > 0,
    priorityFilter.length > 0,
    projectFilter.length > 0,
    typeFilter.length > 0,
    dueFrom !== '',
    dueTo !== '',
    createdFrom !== '',
    createdTo !== '',
  ].filter(Boolean).length;

  const syncParam = (key, val, defaultVal = 'ALL') => {
    const url = new URL(window.location.href);
    if (!val || val === defaultVal || (Array.isArray(val) && val.length === 0)) url.searchParams.delete(key);
    else url.searchParams.set(key, Array.isArray(val) ? val.join(',') : val);
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const pendingApprovalTasks = useMemo(() => {
    if (!currentUser) return [];
    const role = currentUser.system_role;
    if (!['super_admin', 'director', 'vertical_lead'].includes(role)) return [];
    return allIssues.filter((i) => {
      if (i.status !== 'PENDING_APPROVAL') return false;
      if (role === 'super_admin' || role === 'director') return true;
      return teams.some(
        (t) =>
          t.vertical_lead_id === currentUser.id &&
          (t.id === i.approval_team_id || (t.project_ids || []).includes(i.project_id))
      );
    });
  }, [allIssues, currentUser, teams]);

  const myAllTasks = useMemo(() => {
    if (!currentUser) return [];
    return allIssues.filter(
      (i) =>
        (i.assignee_id === currentUser.id ||
          (i.participants || []).some((p) => p.user_id === currentUser.id)) &&
        i.status !== 'DONE'
    );
  }, [allIssues, currentUser]);

  const filteredTasks = useMemo(() => {
    return myAllTasks.filter((iss) => {
      if (statusFilter.length > 0 && !statusFilter.includes(iss.status)) return false;
      if (priorityFilter.length > 0 && !priorityFilter.includes(iss.priority)) return false;
      if (projectFilter.length > 0 && !projectFilter.includes(iss.project_id)) return false;
      if (typeFilter.length > 0 && !typeFilter.includes(iss.type)) return false;
      if (dueFrom && (!iss.due_date || iss.due_date < dueFrom)) return false;
      if (dueTo && (!iss.due_date || iss.due_date > dueTo)) return false;
      const cDate = (iss.created_at || '').slice(0, 10);
      if (createdFrom && (!cDate || cDate < createdFrom)) return false;
      if (createdTo && (!cDate || cDate > createdTo)) return false;
      if (search.trim() && !matchesIssueSearch(iss, search, {})) {
        return false;
      }
      return true;
    });
  }, [myAllTasks, statusFilter, priorityFilter, projectFilter, typeFilter, dueFrom, dueTo, createdFrom, createdTo, search]);

  const stats = useMemo(() => {
    const total = myAllTasks.length;
    const open = myAllTasks.filter((i) => i.status !== 'DONE').length;
    const done = myAllTasks.filter((i) => i.status === 'DONE').length;
    const overdue = myAllTasks.filter(
      (i) => getDueDateState(i.due_date, i.status)?.variant === 'overdue'
    ).length;
    const workingHours = myAllTasks.reduce((acc, i) => acc + (i.working_hours || 0), 0);
    return { total, open, done, overdue, workingHours };
  }, [myAllTasks]);

  const resetFilters = () => {
    setSearch('');
    setStatusFilter([]);
    setPriorityFilter([]);
    setProjectFilter([]);
    setTypeFilter([]);
    setDueFrom('');
    setDueTo('');
    setCreatedFrom('');
    setCreatedTo('');
    const url = new URL(window.location.href);
    ['task_q', 'task_status', 'task_priority', 'task_project'].forEach((k) => url.searchParams.delete(k));
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };

  return (
    <div className="p-6 w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <CheckSquare size={22} className="text-[#2dbb99]" />
            My Tasks
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            All open tasks assigned to <span className="font-semibold text-[#172B4D]">{currentUser?.name}</span> across your projects.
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
        </div>
      </div>

      {/* Vertical Lead / Director / Admin Pending Approval Section */}
      {pendingApprovalTasks.length > 0 && (
        <div className="bg-white border border-[#FF991F]/60 rounded-[6px] overflow-hidden shadow-xs">
          <div className="px-4 py-3 bg-[#FFFAE6] border-b border-[#FF991F]/40 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck size={17} className="text-[#974F0C]" />
              <span className="text-[14px] font-semibold text-[#172B4D]">
                Pending Approval ({pendingApprovalTasks.length})
              </span>
              <span className="text-[12px] text-[#974F0C] hidden sm:inline">
                Completed by team members and awaiting your confirmation or return
              </span>
            </div>
          </div>

          <div className="divide-y divide-[#EBECF0]">
            {pendingApprovalTasks.map((iss) => {
              const submitter = userMap[iss.approval_requested_by || iss.assignee_id];
              const isReturning = returningId === iss.id;
              const isBusy = actionBusyId === iss.id;
              return (
                <div key={iss.id} className="px-4 py-3 hover:bg-[#F4F5F7]/60 transition space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      onClick={() => onSelectIssue(iss.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 cursor-pointer"
                    >
                      <IssueTypeIcon type={iss.type} size={14} />
                      <span className="font-mono text-[12px] text-[#5E6C84] shrink-0">{iss.issue_key}</span>
                      <span className="text-[13.5px] font-semibold text-[#172B4D] truncate hover:text-[#2dbb99]">
                        {iss.title}
                      </span>
                      <span className="text-[11.5px] text-[#6B778C] shrink-0 hidden md:inline">
                        • {iss.project_name}
                      </span>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                      {submitter && (
                        <span className="text-[12px] text-[#5E6C84] hidden sm:inline">
                          By <strong className="text-[#172B4D]">{submitter.name}</strong>
                        </span>
                      )}
                      {iss.working_hours !== null && iss.working_hours !== undefined && (
                        <span className="text-[11.5px] font-mono px-2 py-0.5 rounded bg-[#EBECF0] text-[#42526E]">
                          {iss.working_hours}h
                        </span>
                      )}
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setActionBusyId(iss.id);
                          try {
                            await onApproveIssue?.(iss.id);
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#00875A] hover:bg-[#006644] text-white flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Check size={13} />
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => {
                          setReturningId(isReturning ? null : iss.id);
                          setReturnReason('');
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#FFEBE6] hover:bg-[#FFBDAD]/40 text-[#BF2600] border border-[#FF8F73]/50 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Undo2 size={13} />
                        Return
                      </button>
                    </div>
                  </div>

                  {isReturning && (
                    <div className="flex flex-wrap items-center gap-2 pt-1 pl-6">
                      <input
                        type="text"
                        value={returnReason}
                        onChange={(e) => setReturnReason(e.target.value)}
                        placeholder="Optional reason for returning (sent to the user)..."
                        className="flex-1 min-w-[220px] h-8 px-2.5 text-[12.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                      />
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={async () => {
                          setActionBusyId(iss.id);
                          try {
                            await onReturnIssue?.(iss.id, returnReason);
                            setReturningId(null);
                            setReturnReason('');
                          } finally {
                            setActionBusyId(null);
                          }
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#DE350B] text-white cursor-pointer disabled:opacity-60"
                      >
                        Confirm Return
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setReturningId(null);
                          setReturnReason('');
                        }}
                        className="px-2.5 py-1 rounded-[4px] text-[12px] text-[#5E6C84] hover:bg-[#EBECF0] cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      <TableFilterDrawer
        open={filterDrawerOpen}
        onClose={() => setFilterDrawerOpen(false)}
        title="My Tasks Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Key / Summary</label>
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              syncParam('task_q', e.target.value, '');
            }}
            placeholder="Search key or summary..."
            className="w-full h-8 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Project</label>
          <JiraSelect
            multiple
            searchable
            value={projectFilter}
            onChange={(val) => {
              setProjectFilter(val);
              syncParam('task_project', val);
            }}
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
            onChange={(val) => {
              setStatusFilter(val);
              syncParam('task_status', val);
            }}
            placeholder="All Open Statuses"
            className="w-full h-8 px-2.5 text-[12.5px]"
            options={STATUSES.filter((s) => s.id !== 'DONE').map((s) => ({ value: s.id, label: s.label }))}
          />
        </div>
        <div>
          <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1">Priority</label>
          <JiraSelect
            multiple
            value={priorityFilter}
            onChange={(val) => {
              setPriorityFilter(val);
              syncParam('task_priority', val);
            }}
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

      {/* KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
            <span>Open Tasks</span>
            <ListChecks size={16} className="text-[#2dbb99]" />
          </div>
          <div className="text-[24px] font-bold text-[#172B4D] mt-1">{stats.open}</div>
          <div className="text-[12px] text-[#6B778C]">{stats.total} total assigned</div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
            <span>Completed</span>
            <CheckCircle2 size={16} className="text-[#00875A]" />
          </div>
          <div className="text-[24px] font-bold text-[#006644] mt-1">{stats.done}</div>
          <div className="text-[12px] text-[#6B778C]">
            {stats.total ? Math.round((stats.done / stats.total) * 100) : 0}% completion
          </div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
            <span>Overdue</span>
            <AlertTriangle size={16} className="text-[#DE350B]" />
          </div>
          <div
            className={`text-[24px] font-bold mt-1 ${
              stats.overdue > 0 ? 'text-[#BF2600]' : 'text-[#172B4D]'
            }`}
          >
            {stats.overdue}
          </div>
          <div className="text-[12px] text-[#6B778C]">Needs attention</div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
            <span>Working Hours</span>
            <Clock size={16} className="text-[#6554C0]" />
          </div>
          <div className="text-[24px] font-bold text-[#172B4D] mt-1">{stats.workingHours}h</div>
          <div className="text-[12px] text-[#6B778C]">Assigned workload</div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Search</label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                syncParam('task_q', e.target.value, '');
              }}
              placeholder="Search by key or summary..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Status</label>
          <JiraSelect
            multiple
            value={statusFilter}
            onChange={(val) => {
              setStatusFilter(val);
              syncParam('task_status', val);
            }}
            placeholder="All Open Statuses"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={190}
            options={STATUSES.filter((s) => s.id !== 'DONE').map((s) => ({
              value: s.id,
              label: s.label,
            }))}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Priority</label>
          <JiraSelect
            multiple
            value={priorityFilter}
            onChange={(val) => {
              setPriorityFilter(val);
              syncParam('task_priority', val);
            }}
            placeholder="All Priorities"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={170}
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
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Project</label>
          <JiraSelect
            multiple
            searchable
            value={projectFilter}
            onChange={(val) => {
              setProjectFilter(val);
              syncParam('task_project', val);
            }}
            placeholder="All Projects"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={220}
            options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` }))}
          />
        </div>
      </div>

      {/* Tasks Table */}
      <div className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-x-auto">
        <table className="w-full text-left border-collapse min-w-[900px]">
          <thead>
            <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
              <th className="py-2.5 px-3">Key</th>
              <th className="py-2.5 px-3">Summary</th>
              <th className="py-2.5 px-3">Project</th>
              <th className="py-2.5 px-3">Status</th>
              <th className="py-2.5 px-3">Priority</th>
              <th className="py-2.5 px-3">Labels</th>
              <th className="py-2.5 px-3">Deadline</th>
              <th className="py-2.5 px-3">Working Hrs</th>
              <th className="py-2.5 px-3">Logged</th>
              <th className="py-2.5 px-3">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EBECF0] text-[13px]">
            {filteredTasks.length === 0 ? (
              <tr>
                <td colSpan={10} className="py-10 text-center text-[#6B778C]">
                  No tasks assigned to you match these filters.
                </td>
              </tr>
            ) : (
              filteredTasks.map((iss) => {
                const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                const due = getDueDateState(iss.due_date, iss.status);
                const projLabels = projectLabels.filter((l) => l.project_id === iss.project_id);
                return (
                  <tr
                    key={iss.id}
                    onClick={() => onSelectIssue(iss.id)}
                    className="hover:bg-[#F4F5F7]/70 cursor-pointer transition"
                  >
                    <td className="py-2.5 px-3 font-mono text-[12px] text-[#5E6C84]">
                      <div className="flex items-center gap-1.5">
                        <IssueTypeIcon type={iss.type} size={13} />
                        <span>{iss.issue_key}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3 font-medium text-[#172B4D] max-w-xs truncate">
                      {iss.title}
                    </td>
                    <td className="py-2.5 px-3 text-[12.5px] text-[#42526E]">
                      {iss.project_name}
                    </td>
                    <td className="py-2.5 px-3" onClick={(e) => e.stopPropagation()}>
                      <StatusDropdown
                        value={iss.status}
                        onChange={(nextStatus) => onUpdateIssue(iss.id, { status: nextStatus })}
                      />
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex items-center gap-1.5">
                        <PriorityIcon priority={iss.priority} size={14} />
                        <span className="capitalize text-[12.5px]">{iss.priority}</span>
                      </div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="flex flex-wrap gap-1">
                        {(iss.labels || []).slice(0, 2).map((lbl) => {
                          const meta = projLabels.find((l) => l.name === lbl);
                          return <LabelChip key={lbl} name={lbl} color={meta?.color || '#42526E'} />;
                        })}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-[12px]">
                      {due ? (
                        <span
                          className={`px-2 py-0.5 rounded-full font-medium ${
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
                        '—'
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-[12px] text-[#42526E]">
                      {iss.working_hours !== null && iss.working_hours !== undefined ? `${iss.working_hours}h` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-[12px] text-[#5E6C84]">
                      {iss.total_logged_minutes > 0 ? formatMinutes(iss.total_logged_minutes) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-[11.5px] text-[#6B778C]">
                      {formatDateTime(iss.created_at)}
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
