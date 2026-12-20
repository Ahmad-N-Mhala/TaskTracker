import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  SlidersHorizontal,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ListChecks,
  Search,
  RotateCcw,
  ChevronDown,
  Check,
} from 'lucide-react';
import {
  ISSUE_TYPES,
  ISSUE_TYPE_MAP,
  PRIORITIES,
  PRIORITY_MAP,
  STATUSES,
  STATUS_MAP,
  formatDateTime,
  formatMinutes,
  getDueDateState,
} from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar, LabelChip } from './Icons';

function getUrlParam(key, fallback = '') {
  return new URLSearchParams(window.location.search).get(key) ?? fallback;
}

function setUrlParams(updates) {
  const url = new URL(window.location.href);
  for (const [k, v] of Object.entries(updates)) {
    if (v === '' || v === null || v === undefined || v === 'ALL' || v === false) {
      url.searchParams.delete(k);
    } else {
      url.searchParams.set(k, String(v));
    }
  }
  window.history.replaceState(window.history.state, '', url.pathname + url.search);
}

export default function ReportsView({
  project,
  projects,
  sprints = [],
  allIssues,
  users,
  currentUser,
  projectLabels = [],
  projectFields = [],
  onSelectIssue,
}) {
  const [scopeOpen, setScopeOpen] = useState(false);
  const [selectedProjectIds, setSelectedProjectIds] = useState(() => {
    const raw = getUrlParam('projects', '');
    if (raw === 'ALL') return projects.map((p) => p.id);
    if (raw) {
      const keys = raw.split(',').map((s) => s.trim().toUpperCase());
      const matched = projects.filter((p) => keys.includes(p.key.toUpperCase())).map((p) => p.id);
      if (matched.length > 0) return matched;
    }
    return project ? [project.id] : projects.map((p) => p.id);
  });
  const [searchText, setSearchText] = useState(() => getUrlParam('report_q', ''));
  const [assigneeFilter, setAssigneeFilter] = useState(() => getUrlParam('assignee', 'ALL'));
  const [reporterFilter, setReporterFilter] = useState(() => getUrlParam('reporter', 'ALL'));
  const [statusFilter, setStatusFilter] = useState(() => getUrlParam('status', 'ALL'));
  const [priorityFilter, setPriorityFilter] = useState(() => getUrlParam('priority', 'ALL'));
  const [typeFilter, setTypeFilter] = useState(() => getUrlParam('type', 'ALL'));
  const [labelFilter, setLabelFilter] = useState(() => getUrlParam('label', 'ALL'));
  const [deadlineFilter, setDeadlineFilter] = useState(() => getUrlParam('deadline', 'ALL'));
  const [dateField, setDateField] = useState(() => getUrlParam('dateField', 'due_date'));
  const [dateFrom, setDateFrom] = useState(() => getUrlParam('from', ''));
  const [dateTo, setDateTo] = useState(() => getUrlParam('to', ''));

  // Customization state
  const [showCustomize, setShowCustomize] = useState(true);
  const [groupBy, setGroupBy] = useState(() => getUrlParam('groupBy', 'status'));
  const [metric, setMetric] = useState(() => getUrlParam('metric', 'count'));

  const updateFilter = (setter, paramKey, val, defaultVal = 'ALL') => {
    setter(val);
    setUrlParams({ [paramKey]: val === defaultVal ? '' : val });
  };
  const [widgets, setWidgets] = useState({
    kpis: true,
    pivot: true,
    workload: true,
    deadlines: true,
    table: true,
  });

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const projectMap = useMemo(() => Object.fromEntries(projects.map((p) => [p.id, p])), [projects]);
  const sprintMap = useMemo(() => Object.fromEntries(sprints.map((s) => [s.id, s])), [sprints]);

  const updateSelectedProjects = (nextIds) => {
    setSelectedProjectIds(nextIds);
    if (nextIds.length === projects.length) {
      setUrlParams({ projects: 'ALL' });
    } else if (nextIds.length === 1 && project && nextIds[0] === project.id) {
      setUrlParams({ projects: '' });
    } else {
      const keys = projects.filter((p) => nextIds.includes(p.id)).map((p) => p.key);
      setUrlParams({ projects: keys.join(',') });
    }
  };

  const toggleProjectScope = (projId) => {
    const exists = selectedProjectIds.includes(projId);
    const next = exists
      ? selectedProjectIds.filter((id) => id !== projId)
      : [...selectedProjectIds, projId];
    if (next.length === 0) return; // keep at least 1 selected
    updateSelectedProjects(next);
  };

  const activeFields = useMemo(() => {
    return projectFields.filter((f) => selectedProjectIds.includes(f.project_id));
  }, [projectFields, selectedProjectIds]);

  const activeLabels = useMemo(() => {
    const seen = new Set();
    return projectLabels
      .filter((l) => selectedProjectIds.includes(l.project_id))
      .filter((l) => {
        if (seen.has(l.name)) return false;
        seen.add(l.name);
        return true;
      });
  }, [projectLabels, selectedProjectIds]);

  const resetFilters = () => {
    setSearchText('');
    setAssigneeFilter('ALL');
    setReporterFilter('ALL');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setTypeFilter('ALL');
    setLabelFilter('ALL');
    setDeadlineFilter('ALL');
    setDateFrom('');
    setDateTo('');
    setUrlParams({
      report_q: '',
      assignee: '',
      reporter: '',
      status: '',
      priority: '',
      type: '',
      label: '',
      deadline: '',
      from: '',
      to: '',
    });
  };

  const filteredIssues = useMemo(() => {
    return allIssues.filter((iss) => {
      if (!selectedProjectIds.includes(iss.project_id)) return false;

      if (searchText.trim()) {
        const q = searchText.toLowerCase();
        if (
          !iss.title.toLowerCase().includes(q) &&
          !iss.issue_key.toLowerCase().includes(q) &&
          !(iss.description || '').toLowerCase().includes(q)
        ) {
          return false;
        }
      }

      if (assigneeFilter === 'ME' && currentUser && iss.assignee_id !== currentUser.id) return false;
      if (assigneeFilter === 'UNASSIGNED' && iss.assignee_id !== null) return false;
      if (
        assigneeFilter !== 'ALL' &&
        assigneeFilter !== 'ME' &&
        assigneeFilter !== 'UNASSIGNED' &&
        iss.assignee_id !== assigneeFilter
      ) {
        return false;
      }

      if (reporterFilter !== 'ALL' && iss.reporter_id !== reporterFilter) return false;
      if (statusFilter !== 'ALL' && iss.status !== statusFilter) return false;
      if (priorityFilter !== 'ALL' && iss.priority !== priorityFilter) return false;
      if (typeFilter !== 'ALL' && iss.type !== typeFilter) return false;

      if (labelFilter === 'UNLABELED' && (iss.labels || []).length > 0) return false;
      if (labelFilter !== 'ALL' && labelFilter !== 'UNLABELED' && !(iss.labels || []).includes(labelFilter)) {
        return false;
      }

      const dueState = getDueDateState(iss.due_date, iss.status);
      if (deadlineFilter === 'OVERDUE' && dueState?.variant !== 'overdue') return false;
      if (deadlineFilter === 'SOON' && dueState?.variant !== 'soon') return false;
      if (deadlineFilter === 'NONE' && iss.due_date) return false;

      const rawDate = dateField === 'created_at' ? (iss.created_at || '').slice(0, 10) : iss.due_date || '';
      if (dateFrom && (!rawDate || rawDate < dateFrom)) return false;
      if (dateTo && (!rawDate || rawDate > dateTo)) return false;

      return true;
    });
  }, [
    allIssues,
    selectedProjectIds,
    searchText,
    assigneeFilter,
    reporterFilter,
    currentUser,
    statusFilter,
    priorityFilter,
    typeFilter,
    labelFilter,
    deadlineFilter,
    dateField,
    dateFrom,
    dateTo,
  ]);

  const kpis = useMemo(() => {
    const total = filteredIssues.length;
    const done = filteredIssues.filter((i) => i.status === 'DONE').length;
    const overdue = filteredIssues.filter(
      (i) => getDueDateState(i.due_date, i.status)?.variant === 'overdue'
    ).length;
    const totalMins = filteredIssues.reduce((acc, i) => acc + (i.total_logged_minutes || 0), 0);
    const totalPoints = filteredIssues.reduce((acc, i) => acc + (i.story_points || 0), 0);
    const totalWorkingHours = filteredIssues.reduce((acc, i) => acc + (i.working_hours || 0), 0);
    return { total, done, overdue, totalMins, totalPoints, totalWorkingHours };
  }, [filteredIssues]);

  const pivotRows = useMemo(() => {
    const buckets = new Map();

    const getGroupMetas = (iss) => {
      if (groupBy === 'status') {
        const s = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
        return [{ key: s.id, label: s.label, color: '#0052CC' }];
      }
      if (groupBy === 'assignee') {
        const u = iss.assignee_id ? userMap[iss.assignee_id] : null;
        return [{
          key: u ? u.id : 'unassigned',
          label: u ? u.name : 'Unassigned',
          color: u?.avatar_color || '#97A0AF',
        }];
      }
      if (groupBy === 'reporter') {
        const u = iss.reporter_id ? userMap[iss.reporter_id] : null;
        return [{
          key: u ? u.id : 'unknown',
          label: u ? u.name : 'Unknown',
          color: u?.avatar_color || '#97A0AF',
        }];
      }
      if (groupBy === 'priority') {
        const p = PRIORITY_MAP[iss.priority] || PRIORITY_MAP.medium;
        return [{ key: p.id, label: p.label, color: p.color }];
      }
      if (groupBy === 'type') {
        const t = ISSUE_TYPE_MAP[iss.type] || ISSUE_TYPE_MAP.task;
        return [{ key: t.id, label: t.label, color: t.color }];
      }
      if (groupBy === 'sprint') {
        const sp = iss.sprint_id ? sprintMap[iss.sprint_id] : null;
        return [{
          key: sp ? sp.id : 'backlog',
          label: sp ? sp.name : 'Backlog',
          color: sp?.status === 'active' ? '#0052CC' : '#6B778C',
        }];
      }
      if (groupBy === 'created_month') {
        const month = (iss.created_at || '').slice(0, 7) || 'Unknown';
        return [{ key: month, label: month, color: '#00875A' }];
      }
      if (groupBy === 'label') {
        const lbls = iss.labels || [];
        if (lbls.length === 0) {
          return [{ key: 'unlabeled', label: 'Unlabeled', color: '#97A0AF' }];
        }
        return lbls.map((name) => {
          const meta = activeLabels.find((l) => l.name === name);
          return { key: name, label: name, color: meta?.color || '#0052CC' };
        });
      }
      if (groupBy.startsWith('field:')) {
        const fldId = groupBy.slice(6);
        const val = (iss.custom_fields || {})[fldId];
        return [{
          key: val || 'unset',
          label: val || 'Not Set',
          color: '#6554C0',
        }];
      }
      const p = projectMap[iss.project_id];
      return [{
        key: p?.id || 'unknown',
        label: p ? `${p.name} (${p.key})` : 'Unknown',
        color: p?.avatar_color || '#0052CC',
      }];
    };

    for (const iss of filteredIssues) {
      const metas = getGroupMetas(iss);
      const isOverdue = getDueDateState(iss.due_date, iss.status)?.variant === 'overdue';
      for (const meta of metas) {
        if (!buckets.has(meta.key)) {
          buckets.set(meta.key, {
            ...meta,
            count: 0,
            doneCount: 0,
            overdueCount: 0,
            points: 0,
            minutes: 0,
            workingHours: 0,
          });
        }
        const b = buckets.get(meta.key);
        b.count += 1;
        b.points += iss.story_points || 0;
        b.minutes += iss.total_logged_minutes || 0;
        b.workingHours += iss.working_hours || 0;
        if (iss.status === 'DONE') b.doneCount += 1;
        if (isOverdue) b.overdueCount += 1;
      }
    }

    const rows = Array.from(buckets.values()).map((r) => ({
      ...r,
      completionPct: r.count ? Math.round((r.doneCount / r.count) * 100) : 0,
    }));

    const getVal = (r) => {
      switch (metric) {
        case 'done':
          return r.doneCount;
        case 'completionPct':
          return r.completionPct;
        case 'overdue':
          return r.overdueCount;
        case 'points':
          return r.points;
        case 'workingHours':
          return r.workingHours;
        case 'time':
          return r.minutes;
        case 'count':
        default:
          return r.count;
      }
    };

    const maxVal = Math.max(1, ...rows.map(getVal));
    return rows
      .map((r) => ({ ...r, value: getVal(r), pct: Math.round((getVal(r) / maxVal) * 100) }))
      .sort((a, b) => b.value - a.value);
  }, [filteredIssues, groupBy, metric, userMap, projectMap, sprintMap, activeLabels]);

  const formatMetricValue = (val) => {
    if (metric === 'time') return formatMinutes(val);
    if (metric === 'workingHours') return `${val}h`;
    if (metric === 'completionPct') return `${val}%`;
    return val;
  };

  const deadlineHealth = useMemo(() => {
    let overdue = 0;
    let soon = 0;
    let onTrack = 0;
    let noDeadline = 0;
    for (const iss of filteredIssues) {
      if (iss.status === 'DONE') continue;
      const st = getDueDateState(iss.due_date, iss.status);
      if (!st) noDeadline += 1;
      else if (st.variant === 'overdue') overdue += 1;
      else if (st.variant === 'soon') soon += 1;
      else onTrack += 1;
    }
    return { overdue, soon, onTrack, noDeadline };
  }, [filteredIssues]);

  const exportCsv = () => {
    const headers = [
      'Key',
      'Project',
      'Type',
      'Summary',
      'Status',
      'Priority',
      'Assignee',
      'Reporter',
      'Labels',
      'Created Date',
      'Due Date',
      'Working Hours',
      'Story Points',
      'Logged Minutes',
      ...activeFields.map((f) => f.name),
    ];
    const lines = [
      headers.join(','),
      ...filteredIssues.map((i) => {
        const assignee = i.assignee_id ? userMap[i.assignee_id]?.name || '' : 'Unassigned';
        const reporter = i.reporter_id ? userMap[i.reporter_id]?.name || '' : '';
        const proj = projectMap[i.project_id]?.key || '';
        const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        return [
          esc(i.issue_key),
          esc(proj),
          esc(i.type),
          esc(i.title),
          esc(i.status),
          esc(i.priority),
          esc(assignee),
          esc(reporter),
          esc((i.labels || []).join('; ')),
          esc(i.created_at || ''),
          esc(i.due_date || ''),
          esc(i.working_hours ?? ''),
          esc(i.story_points ?? ''),
          esc(i.total_logged_minutes || 0),
          ...activeFields.map((f) => esc((i.custom_fields || {})[f.id] ?? '')),
        ].join(',');
      }),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tasktracker-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const toggleWidget = (key) => setWidgets((prev) => ({ ...prev, [key]: !prev[key] }));

  const groupLabel = groupBy.startsWith('field:')
    ? activeFields.find((f) => `field:${f.id}` === groupBy)?.name || 'Custom Field'
    : groupBy.replace('_', ' ');

  const scopeSummary = useMemo(() => {
    if (selectedProjectIds.length === projects.length && projects.length > 1) {
      return `All Projects (${projects.length})`;
    }
    if (selectedProjectIds.length === 1) {
      const p = projectMap[selectedProjectIds[0]];
      return p ? `${p.name} (${p.key})` : '1 Project';
    }
    const keys = projects.filter((p) => selectedProjectIds.includes(p.id)).map((p) => p.key);
    return `${selectedProjectIds.length} Projects (${keys.join(', ')})`;
  }, [selectedProjectIds, projects, projectMap]);

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">
            {scopeSummary} / Reports
          </div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <BarChart3 size={22} className="text-[#0052CC]" />
            Custom Reports
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={resetFilters}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-medium bg-white text-[#42526E] border border-[#DFE1E6] hover:bg-[#F4F5F7] flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw size={13} />
            Reset
          </button>
          <button
            onClick={() => setShowCustomize((v) => !v)}
            className={`px-3 py-1.5 rounded-[4px] text-[13px] font-medium border flex items-center gap-1.5 cursor-pointer ${
              showCustomize
                ? 'bg-[#E9F2FF] text-[#0052CC] border-[#B3D4FF]'
                : 'bg-white text-[#42526E] border-[#DFE1E6] hover:bg-[#F4F5F7]'
            }`}
          >
            <SlidersHorizontal size={14} />
            Customize
          </button>
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <Download size={14} />
            Export CSV
          </button>
        </div>
      </div>

      {/* Filters & Customization Builder */}
      {showCustomize && (
        <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-4 space-y-4">
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
            <div className="col-span-2 sm:col-span-2 lg:col-span-2">
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Search</label>
              <div className="relative">
                <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => updateFilter(setSearchText, 'report_q', e.target.value, '')}
                  placeholder="Key, summary, description..."
                  className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
            </div>

            <div className="relative">
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Scope (Projects)</label>
              <button
                type="button"
                onClick={() => setScopeOpen((v) => !v)}
                className="w-full h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] hover:border-[#B3D4FF] rounded-[4px] flex items-center justify-between gap-2 text-left cursor-pointer"
              >
                <span className="truncate text-[#172B4D]">{scopeSummary}</span>
                <ChevronDown size={13} className="text-[#5E6C84] shrink-0" />
              </button>

              {scopeOpen && (
                <>
                  <div className="fixed inset-0 z-30" onClick={() => setScopeOpen(false)} />
                  <div className="absolute left-0 top-14 w-64 bg-white border border-[#DFE1E6] rounded-[6px] shadow-xl py-1.5 z-40">
                    <div className="px-3 py-1 flex items-center justify-between border-b border-[#EBECF0] text-[11px] font-semibold">
                      <button
                        type="button"
                        onClick={() => updateSelectedProjects(projects.map((p) => p.id))}
                        className="text-[#0052CC] hover:underline cursor-pointer"
                      >
                        Select all
                      </button>
                      {project && (
                        <button
                          type="button"
                          onClick={() => updateSelectedProjects([project.id])}
                          className="text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
                        >
                          Current only
                        </button>
                      )}
                    </div>
                    <div className="max-h-56 overflow-y-auto py-1">
                      {projects.map((p) => {
                        const checked = selectedProjectIds.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => toggleProjectScope(p.id)}
                            className="w-full px-3 py-1.5 text-left hover:bg-[#F4F5F7] flex items-center justify-between gap-2 text-[12.5px] cursor-pointer"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-3.5 h-3.5 rounded-[3px] flex items-center justify-center border shrink-0"
                                style={{
                                  backgroundColor: checked ? '#0052CC' : '#FFFFFF',
                                  borderColor: checked ? '#0052CC' : '#C1C7D0',
                                }}
                              >
                                {checked && <Check size={10} className="text-white" strokeWidth={3} />}
                              </span>
                              <span className="truncate text-[#172B4D]">{p.name}</span>
                            </div>
                            <span className="font-mono text-[11px] text-[#6B778C] shrink-0">{p.key}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </>
              )}
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Assignee</label>
              <select
                value={assigneeFilter}
                onChange={(e) => updateFilter(setAssigneeFilter, 'assignee', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Users</option>
                <option value="ME">Assigned to Me</option>
                <option value="UNASSIGNED">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Reporter</label>
              <select
                value={reporterFilter}
                onChange={(e) => updateFilter(setReporterFilter, 'reporter', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Reporters</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => updateFilter(setStatusFilter, 'status', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Statuses</option>
                {STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Priority</label>
              <select
                value={priorityFilter}
                onChange={(e) => updateFilter(setPriorityFilter, 'priority', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Issue Type</label>
              <select
                value={typeFilter}
                onChange={(e) => updateFilter(setTypeFilter, 'type', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Types</option>
                {ISSUE_TYPES.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Label</label>
              <select
                value={labelFilter}
                onChange={(e) => updateFilter(setLabelFilter, 'label', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All Labels</option>
                <option value="UNLABELED">Unlabeled</option>
                {activeLabels.map((l) => (
                  <option key={l.id} value={l.name}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Deadline State</label>
              <select
                value={deadlineFilter}
                onChange={(e) => updateFilter(setDeadlineFilter, 'deadline', e.target.value)}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="ALL">All</option>
                <option value="OVERDUE">Overdue Only</option>
                <option value="SOON">Due Today / 48h</option>
                <option value="NONE">No Deadline</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">Date Field</label>
              <select
                value={dateField}
                onChange={(e) => updateFilter(setDateField, 'dateField', e.target.value, 'due_date')}
                className="w-full h-8 px-2 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
              >
                <option value="due_date">Due Date</option>
                <option value="created_at">Creation Date</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-1.5 col-span-2 sm:col-span-2 lg:col-span-1">
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">From</label>
                <input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => updateFilter(setDateFrom, 'from', e.target.value, '')}
                  className="w-full h-8 px-1.5 text-[11.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1">To</label>
                <input
                  type="date"
                  value={dateTo}
                  onChange={(e) => updateFilter(setDateTo, 'to', e.target.value, '')}
                  className="w-full h-8 px-1.5 text-[11.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#EBECF0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#42526E]">Group by:</span>
                <select
                  value={groupBy}
                  onChange={(e) => updateFilter(setGroupBy, 'groupBy', e.target.value, 'status')}
                  className="h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                >
                  <option value="status">Status</option>
                  <option value="assignee">Assignee</option>
                  <option value="reporter">Reporter</option>
                  <option value="priority">Priority</option>
                  <option value="type">Issue Type</option>
                  <option value="label">Label</option>
                  <option value="sprint">Sprint</option>
                  <option value="project">Project</option>
                  <option value="created_month">Creation Month</option>
                  {activeFields.map((f) => (
                    <option key={f.id} value={`field:${f.id}`}>
                      {f.name} (Custom)
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[12px] font-semibold text-[#42526E]">Metric:</span>
                <select
                  value={metric}
                  onChange={(e) => updateFilter(setMetric, 'metric', e.target.value, 'count')}
                  className="h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                >
                  <option value="count">Issue Count</option>
                  <option value="done">Completed Count</option>
                  <option value="completionPct">Completion %</option>
                  <option value="overdue">Overdue Count</option>
                  <option value="workingHours">Working Hours</option>
                  <option value="points">Story Points</option>
                  <option value="time">Time Logged</option>
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[12.5px] text-[#42526E]">
              <span className="font-semibold">Widgets:</span>
              {[
                ['kpis', 'KPIs'],
                ['pivot', 'Custom Chart'],
                ['workload', 'Team Workload'],
                ['deadlines', 'Deadlines & Priority'],
                ['table', 'Issue Table'],
              ].map(([k, lbl]) => (
                <label key={k} className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={widgets[k]}
                    onChange={() => toggleWidget(k)}
                    className="rounded accent-[#0052CC]"
                  />
                  {lbl}
                </label>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* KPIs */}
      {widgets.kpis && (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
            <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
              <span>Matching Tasks</span>
              <ListChecks size={16} className="text-[#0052CC]" />
            </div>
            <div className="text-[24px] font-bold text-[#172B4D] mt-1">{kpis.total}</div>
            <div className="text-[12px] text-[#6B778C]">{kpis.totalPoints} story points</div>
          </div>

          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
            <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
              <span>Completed</span>
              <CheckCircle2 size={16} className="text-[#00875A]" />
            </div>
            <div className="text-[24px] font-bold text-[#006644] mt-1">{kpis.done}</div>
            <div className="text-[12px] text-[#6B778C]">
              {kpis.total ? Math.round((kpis.done / kpis.total) * 100) : 0}% completion
            </div>
          </div>

          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
            <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
              <span>Overdue</span>
              <AlertTriangle size={16} className="text-[#DE350B]" />
            </div>
            <div className={`text-[24px] font-bold mt-1 ${kpis.overdue > 0 ? 'text-[#BF2600]' : 'text-[#172B4D]'}`}>
              {kpis.overdue}
            </div>
            <div className="text-[12px] text-[#6B778C]">Past deadline &amp; open</div>
          </div>

          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
            <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
              <span>Working / Logged</span>
              <Clock size={16} className="text-[#6554C0]" />
            </div>
            <div className="text-[24px] font-bold text-[#172B4D] mt-1">
              {kpis.totalWorkingHours}h <span className="text-[14px] font-medium text-[#5E6C84]">/ {formatMinutes(kpis.totalMins)}</span>
            </div>
            <div className="text-[12px] text-[#6B778C]">Estimated vs logged</div>
          </div>
        </div>
      )}

      {/* Custom Pivot Chart + Team Workload */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {widgets.pivot && (
          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
            <h3 className="text-[14px] font-semibold text-[#172B4D] capitalize">
              {metric === 'count'
                ? 'Issue Count'
                : metric === 'done'
                ? 'Completed Count'
                : metric === 'completionPct'
                ? 'Completion %'
                : metric === 'overdue'
                ? 'Overdue Count'
                : metric === 'points'
                ? 'Story Points'
                : metric === 'workingHours'
                ? 'Working Hours'
                : 'Time Logged'}{' '}
              by {groupLabel}
            </h3>
            {pivotRows.length === 0 ? (
              <div className="py-8 text-center text-[13px] text-[#6B778C]">No matching data.</div>
            ) : (
              <>
                <div className="space-y-3">
                  {pivotRows.map((row) => (
                    <div key={row.key}>
                      <div className="flex items-center justify-between text-[12.5px] mb-1">
                        <span className="font-medium text-[#172B4D]">{row.label}</span>
                        <span className="text-[#5E6C84] font-semibold">
                          {formatMetricValue(row.value)}
                        </span>
                      </div>
                      <div className="h-2.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{ width: `${row.pct}%`, backgroundColor: row.color }}
                        />
                      </div>
                    </div>
                  ))}
                </div>

                {/* Pivot Breakdown Mini Table */}
                <div className="pt-3 border-t border-[#EBECF0] overflow-x-auto">
                  <table className="w-full text-left text-[12px]">
                    <thead>
                      <tr className="text-[#5E6C84] border-b border-[#EBECF0]">
                        <th className="py-1.5 pr-2">Group</th>
                        <th className="py-1.5 px-2 text-right">Total</th>
                        <th className="py-1.5 px-2 text-right">Done</th>
                        <th className="py-1.5 px-2 text-right">Hrs</th>
                        <th className="py-1.5 pl-2 text-right">Logged</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#F4F5F7]">
                      {pivotRows.map((r) => (
                        <tr key={r.key}>
                          <td className="py-1.5 pr-2 font-medium text-[#172B4D]">{r.label}</td>
                          <td className="py-1.5 px-2 text-right">{r.count}</td>
                          <td className="py-1.5 px-2 text-right text-[#006644]">{r.doneCount}</td>
                          <td className="py-1.5 px-2 text-right">{r.workingHours}h</td>
                          <td className="py-1.5 pl-2 text-right text-[#5E6C84]">{formatMinutes(r.minutes)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        )}

        {widgets.workload && (
          <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5">
            <h3 className="text-[14px] font-semibold text-[#172B4D] mb-4">Team Workload</h3>
            <div className="space-y-2.5">
              {users.map((u) => {
                const uIssues = filteredIssues.filter((i) => i.assignee_id === u.id);
                const open = uIssues.filter((i) => i.status !== 'DONE').length;
                const done = uIssues.filter((i) => i.status === 'DONE').length;
                const hrs = uIssues.reduce((acc, i) => acc + (i.working_hours || 0), 0);
                return (
                  <div key={u.id} className="flex items-center justify-between gap-3 py-1.5 border-b border-[#F4F5F7] last:border-b-0">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserAvatar user={u} size={24} />
                      <span className="text-[13px] font-medium text-[#172B4D] truncate">{u.name}</span>
                    </div>
                    <div className="flex items-center gap-1.5 text-[11.5px] shrink-0">
                      <span className="px-2 py-0.5 rounded bg-[#F4F5F7] text-[#42526E] font-medium">
                        {hrs}h
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#DEEBFF] text-[#0747A6] font-medium">
                        {open} open
                      </span>
                      <span className="px-2 py-0.5 rounded bg-[#E3FCEF] text-[#006644] font-medium">
                        {done} done
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Deadlines & Priority Health */}
      {widgets.deadlines && (
        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
          <h3 className="text-[14px] font-semibold text-[#172B4D]">Deadline &amp; Priority Health</h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="p-3 rounded-[4px] bg-[#FFEBE6]/60 border border-[#FFBDAD] flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[#BF2600]">Overdue</span>
              <span className="text-[16px] font-bold text-[#BF2600]">{deadlineHealth.overdue}</span>
            </div>
            <div className="p-3 rounded-[4px] bg-[#FFFAE6]/70 border border-[#FFE380] flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[#974F0C]">Due Soon</span>
              <span className="text-[16px] font-bold text-[#974F0C]">{deadlineHealth.soon}</span>
            </div>
            <div className="p-3 rounded-[4px] bg-[#E3FCEF]/60 border border-[#ABF5D1] flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[#006644]">On Track</span>
              <span className="text-[16px] font-bold text-[#006644]">{deadlineHealth.onTrack}</span>
            </div>
            <div className="p-3 rounded-[4px] bg-[#FAFBFC] border border-[#DFE1E6] flex items-center justify-between">
              <span className="text-[12.5px] font-medium text-[#5E6C84]">No Deadline</span>
              <span className="text-[16px] font-bold text-[#42526E]">{deadlineHealth.noDeadline}</span>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
            {PRIORITIES.map((p) => {
              const count = filteredIssues.filter((i) => i.priority === p.id && i.status !== 'DONE').length;
              return (
                <div key={p.id} className="p-2.5 rounded-[4px] bg-[#FAFBFC] border border-[#EBECF0] flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <PriorityIcon priority={p.id} size={14} />
                    <span className="text-[12.5px] font-medium text-[#172B4D]">{p.label}</span>
                  </div>
                  <span className="text-[14px] font-bold text-[#172B4D]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Table */}
      {widgets.table && (
        <div className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[920px]">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                <th className="py-2.5 px-3">Key</th>
                <th className="py-2.5 px-3">Summary</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Assignee</th>
                <th className="py-2.5 px-3">Priority</th>
                <th className="py-2.5 px-3">Labels</th>
                <th className="py-2.5 px-3">Created</th>
                <th className="py-2.5 px-3">Deadline</th>
                <th className="py-2.5 px-3">Working Hrs</th>
                <th className="py-2.5 px-3">Logged</th>
                {activeFields.map((f) => (
                  <th key={f.id} className="py-2.5 px-3">
                    {f.name}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBECF0] text-[13px]">
              {filteredIssues.length === 0 ? (
                <tr>
                  <td colSpan={10 + activeFields.length} className="py-8 text-center text-[#6B778C]">
                    No issues match these filters.
                  </td>
                </tr>
              ) : (
                filteredIssues.map((iss) => {
                  const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                  const due = getDueDateState(iss.due_date, iss.status);
                  const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                  return (
                    <tr
                      key={iss.id}
                      onClick={() => onSelectIssue(iss.id)}
                      className="hover:bg-[#F4F5F7]/70 cursor-pointer"
                    >
                      <td className="py-2 px-3 font-mono text-[12px] text-[#5E6C84] flex items-center gap-1.5">
                        <IssueTypeIcon type={iss.type} size={13} />
                        {iss.issue_key}
                      </td>
                      <td className="py-2 px-3 font-medium text-[#172B4D] max-w-xs truncate">{iss.title}</td>
                      <td className="py-2 px-3">
                        <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${st.bg} ${st.text}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-2">
                          <UserAvatar user={assignee} size={20} />
                          <span className="text-[12.5px] text-[#42526E]">
                            {assignee ? assignee.name : 'Unassigned'}
                          </span>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex items-center gap-1.5">
                          <PriorityIcon priority={iss.priority} size={14} />
                          <span className="capitalize text-[12.5px]">{iss.priority}</span>
                        </div>
                      </td>
                      <td className="py-2 px-3">
                        <div className="flex flex-wrap gap-1">
                          {(iss.labels || []).map((lbl) => {
                            const meta = activeLabels.find((l) => l.name === lbl);
                            return <LabelChip key={lbl} name={lbl} color={meta?.color || '#42526E'} />;
                          })}
                        </div>
                      </td>
                      <td className="py-2 px-3 text-[11.5px] text-[#6B778C]">
                        {formatDateTime(iss.created_at)}
                      </td>
                      <td className="py-2 px-3 text-[12px]">
                        {due ? (
                          <span
                            className={`px-1.5 py-0.5 rounded ${
                              due.variant === 'overdue'
                                ? 'bg-[#FFEBE6] text-[#BF2600]'
                                : 'text-[#42526E]'
                            }`}
                          >
                            {due.label}
                          </span>
                        ) : (
                          '—'
                        )}
                      </td>
                      <td className="py-2 px-3 text-[12px] text-[#42526E]">
                        {iss.working_hours !== null && iss.working_hours !== undefined ? `${iss.working_hours}h` : '—'}
                      </td>
                      <td className="py-2 px-3 text-[12px] text-[#5E6C84]">
                        {iss.total_logged_minutes > 0 ? formatMinutes(iss.total_logged_minutes) : '—'}
                      </td>
                      {activeFields.map((f) => (
                        <td key={f.id} className="py-2 px-3 text-[12.5px] text-[#42526E]">
                          {(iss.custom_fields || {})[f.id] || '—'}
                        </td>
                      ))}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
