import React, { useMemo, useState } from 'react';
import {
  GanttChartSquare,
  ChevronDown,
  ChevronRight,
  Search,
  Calendar,
  ChevronsUpDown,
} from 'lucide-react';
import {
  ISSUE_TYPES,
  PRIORITIES,
  STATUSES,
  STATUS_MAP,
  formatShortDate,
  getDueDateState,
  matchesIssueSearch,
} from '../constants/jira';
import { IssueTypeIcon, UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';

function parseYMD(str) {
  if (!str) return null;
  const clean = str.slice(0, 10);
  const d = new Date(`${clean}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function addDays(date, days) {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  return d;
}

function diffDays(a, b) {
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

function getBarColor(status, isOverdue) {
  if (isOverdue) return { bar: '#DE350B', bg: '#FFEBE6', text: '#BF2600' };
  switch (status) {
    case 'DONE':
      return { bar: '#00875A', bg: '#E3FCEF', text: '#006644' };
    case 'IN_REVIEW':
      return { bar: '#6554C0', bg: '#EAE6FF', text: '#403294' };
    case 'IN_PROGRESS':
      return { bar: '#0052CC', bg: '#DEEBFF', text: '#0747A6' };
    default:
      return { bar: '#6B778C', bg: '#EBECF0', text: '#42526E' };
  }
}

export default function GanttChartView({
  currentUser,
  projects = [],
  teams = [],
  allIssues = [],
  users = [],
  onSelectIssue,
}) {
  const isStandardUser = currentUser?.system_role === 'user';
  const isPM = ['director', 'vertical_lead'].includes(currentUser?.system_role);

  const visibleIssues = useMemo(() => {
    if (isStandardUser && currentUser) {
      return allIssues.filter((i) => i.assignee_id === currentUser.id);
    }
    return allIssues;
  }, [allIssues, isStandardUser, currentUser]);
  const [expandedProjects, setExpandedProjects] = useState({});
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState([]);
  const [projectFilter, setProjectFilter] = useState([]);
  const [typeFilter, setTypeFilter] = useState([]);
  const [statusFilter, setStatusFilter] = useState([]);
  const [assigneeFilter, setAssigneeFilter] = useState([]);
  const [priorityFilter, setPriorityFilter] = useState([]);
  const [deadlineFilter, setDeadlineFilter] = useState([]);
  const [scale, setScale] = useState('month'); // 'day' | 'week' | 'month' | 'year'
  const [filtersOpen, setFiltersOpen] = useState(false);

  const activeFilterCount =
    (search ? 1 : 0) +
    (teamFilter.length > 0 ? 1 : 0) +
    (projectFilter.length > 0 ? 1 : 0) +
    (typeFilter.length > 0 ? 1 : 0) +
    (statusFilter.length > 0 ? 1 : 0) +
    (assigneeFilter.length > 0 ? 1 : 0) +
    (priorityFilter.length > 0 ? 1 : 0) +
    (deadlineFilter.length > 0 ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setTeamFilter([]);
    setProjectFilter([]);
    setTypeFilter([]);
    setStatusFilter([]);
    setAssigneeFilter([]);
    setPriorityFilter([]);
    setDeadlineFilter([]);
  };

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const pxPerDay = scale === 'day' ? 34 : scale === 'week' ? 12 : scale === 'month' ? 4 : 0.75;

  const { rangeStart, totalDays, columns, todayOffset } = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    let minD = addDays(today, -14);
    let maxD = addDays(today, 30);

    for (const iss of visibleIssues) {
      const s = parseYMD(iss.start_date) || parseYMD(iss.created_at);
      const e = parseYMD(iss.due_date) || (s ? addDays(s, 3) : null);
      if (s && s < minD) minD = addDays(s, -3);
      if (e && e > maxD) maxD = addDays(e, 5);
    }

    let rStart = new Date(minD);
    let rEnd = new Date(maxD);

    if (scale === 'week') {
      const day = rStart.getDay();
      const diffToMon = day === 0 ? -6 : 1 - day;
      rStart = addDays(rStart, diffToMon);
      const endDay = rEnd.getDay();
      const diffToSun = endDay === 0 ? 0 : 7 - endDay;
      rEnd = addDays(rEnd, diffToSun);
    } else if (scale === 'month') {
      rStart = new Date(rStart.getFullYear(), rStart.getMonth(), 1);
      rEnd = new Date(rEnd.getFullYear(), rEnd.getMonth() + 1, 0);
    } else if (scale === 'year') {
      rStart = new Date(rStart.getFullYear(), 0, 1);
      rEnd = new Date(rEnd.getFullYear(), 11, 31);
    }

    const total = Math.max(1, diffDays(rStart, rEnd) + 1);
    const cols = [];

    if (scale === 'day') {
      for (let i = 0; i < total; i++) {
        const d = addDays(rStart, i);
        const isToday = d.getTime() === today.getTime();
        const isWeekend = d.getDay() === 0 || d.getDay() === 6;
        cols.push({
          key: d.toISOString(),
          width: pxPerDay,
          labelTop: d.toLocaleDateString('en-US', { month: 'short' }),
          labelBottom: String(d.getDate()),
          isToday,
          isWeekend,
        });
      }
    } else if (scale === 'week') {
      let cur = new Date(rStart);
      while (cur <= rEnd) {
        const weekEnd = addDays(cur, 6);
        const isToday = today >= cur && today <= weekEnd;
        cols.push({
          key: cur.toISOString(),
          width: 7 * pxPerDay,
          labelTop: `${cur.toLocaleDateString('en-US', { month: 'short' })} ${cur.getDate()}`,
          labelBottom: String(cur.getFullYear()),
          isToday,
          isWeekend: false,
        });
        cur = addDays(cur, 7);
      }
    } else if (scale === 'month') {
      let cur = new Date(rStart.getFullYear(), rStart.getMonth(), 1);
      while (cur <= rEnd) {
        const daysInMonth = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
        const isToday =
          today.getFullYear() === cur.getFullYear() && today.getMonth() === cur.getMonth();
        cols.push({
          key: `${cur.getFullYear()}-${cur.getMonth()}`,
          width: daysInMonth * pxPerDay,
          labelTop: cur.toLocaleDateString('en-US', { month: 'short' }),
          labelBottom: String(cur.getFullYear()),
          isToday,
          isWeekend: false,
        });
        cur = new Date(cur.getFullYear(), cur.getMonth() + 1, 1);
      }
    } else {
      let y = rStart.getFullYear();
      const endY = rEnd.getFullYear();
      while (y <= endY) {
        const isLeap = (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
        const daysInYear = isLeap ? 366 : 365;
        cols.push({
          key: String(y),
          width: daysInYear * pxPerDay,
          labelTop: 'YEAR',
          labelBottom: String(y),
          isToday: today.getFullYear() === y,
          isWeekend: false,
        });
        y++;
      }
    }

    return {
      rangeStart: rStart,
      totalDays: total,
      columns: cols,
      todayOffset: diffDays(rStart, today),
    };
  }, [visibleIssues, scale, pxPerDay]);

  const projectRows = useMemo(() => {
    const q = search.trim().toLowerCase();
    const selectedTeams = teams.filter((t) => teamFilter.includes(t.id));
    const teamProjSet = new Set(selectedTeams.flatMap((t) => t.project_ids || []));
    const teamUserSet = new Set(
      selectedTeams.flatMap((t) => [
        ...(t.member_ids || []),
        ...(t.director_ids || []),
        ...(t.vertical_lead_id ? [t.vertical_lead_id] : []),
      ])
    );
    const hasTeamFilter = teamFilter.length > 0;
    const hasTaskFilters =
      hasTeamFilter ||
      typeFilter.length > 0 ||
      statusFilter.length > 0 ||
      assigneeFilter.length > 0 ||
      priorityFilter.length > 0 ||
      deadlineFilter.length > 0;

    return projects
      .filter((proj) => projectFilter.length === 0 || projectFilter.includes(proj.id))
      .filter((proj) => !hasTeamFilter || teamProjSet.size === 0 || teamProjSet.has(proj.id))
      .map((proj) => {
        const projIssues = visibleIssues.filter((iss) => {
          if (iss.project_id !== proj.id) return false;
          if (hasTeamFilter && !teamProjSet.has(proj.id)) {
            const matchesTeamUser =
              teamUserSet.has(iss.assignee_id) ||
              (iss.participants || []).some((p) => teamUserSet.has(p.user_id));
            if (!matchesTeamUser) return false;
          }
          if (typeFilter.length > 0 && !typeFilter.includes(iss.type)) return false;
          if (statusFilter.length > 0 && !statusFilter.includes(iss.status)) return false;
          if (priorityFilter.length > 0 && !priorityFilter.includes(iss.priority)) return false;
          if (assigneeFilter.length > 0) {
            const matchA = assigneeFilter.some((af) => {
              if (af === 'ME') return currentUser && iss.assignee_id === currentUser.id;
              if (af === 'UNASSIGNED') return iss.assignee_id === null;
              return iss.assignee_id === af;
            });
            if (!matchA) return false;
          }
          if (deadlineFilter.length > 0) {
            const dueState = getDueDateState(iss.due_date, iss.status);
            const matchD = deadlineFilter.some((df) => {
              if (df === 'OVERDUE') return dueState?.variant === 'overdue';
              if (df === 'SOON') return dueState?.variant === 'soon';
              if (df === 'NONE') return !iss.due_date;
              return false;
            });
            if (!matchD) return false;
          }
          if (q) {
            const matchesProj =
              proj.name.toLowerCase().includes(q) || proj.key.toLowerCase().includes(q);
            const matchesIss = matchesIssueSearch(iss, q, userMap);
            if (!matchesProj && !matchesIss) return false;
          }
          return true;
        });

        let projStart = null;
        let projEnd = null;
        for (const iss of projIssues) {
          const s = parseYMD(iss.start_date) || parseYMD(iss.created_at);
          const e = parseYMD(iss.due_date) || (s ? addDays(s, 2) : null);
          if (s && (!projStart || s < projStart)) projStart = s;
          if (e && (!projEnd || e > projEnd)) projEnd = e;
        }
        const doneCount = projIssues.filter((i) => i.status === 'DONE').length;
        const pct = projIssues.length ? Math.round((doneCount / projIssues.length) * 100) : 0;

        return {
          project: proj,
          issues: projIssues,
          start: projStart,
          end: projEnd,
          doneCount,
          pct,
        };
      })
      .filter((row) => {
        if ((isStandardUser || hasTaskFilters) && row.issues.length === 0) return false;
        if (!q) return true;
        return (
          row.issues.length > 0 ||
          row.project.name.toLowerCase().includes(q) ||
          row.project.key.toLowerCase().includes(q)
        );
      });
  }, [
    projects,
    teams,
    teamFilter,
    visibleIssues,
    search,
    projectFilter,
    typeFilter,
    statusFilter,
    assigneeFilter,
    priorityFilter,
    deadlineFilter,
    isStandardUser,
    currentUser,
  ]);

  const toggleProject = (projId) => {
    setExpandedProjects((prev) => ({ ...prev, [projId]: !prev[projId] }));
  };

  const expandAll = () => {
    const allOpen = projectRows.every((r) => expandedProjects[r.project.id]);
    if (allOpen) {
      setExpandedProjects({});
    } else {
      setExpandedProjects(Object.fromEntries(projectRows.map((r) => [r.project.id, true])));
    }
  };

  const timelineWidth = useMemo(
    () => columns.reduce((sum, c) => sum + c.width, 0),
    [columns]
  );

  const getBarGeometry = (startDate, endDate) => {
    if (!startDate) return null;
    const s = startDate;
    const e = endDate && endDate >= s ? endDate : addDays(s, 2);
    const leftDays = Math.max(0, diffDays(rangeStart, s));
    const spanDays = Math.max(1, diffDays(s, e) + 1);
    return {
      left: leftDays * pxPerDay + 1,
      width: Math.max(8, spanDays * pxPerDay - 2),
    };
  };

  return (
    <div className="p-6 max-w-[1440px] mx-auto space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <GanttChartSquare size={22} className="text-[#0052CC]" />
            Project Gantt Chart
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            {isStandardUser
              ? 'Showing only projects and tasks assigned to you. Click a project to expand its tasks.'
              : isPM
              ? 'Showing your team’s projects and tasks. Click any project to expand or collapse its tasks.'
              : 'Click any project to expand or collapse its tasks along the timeline. Click a task bar to inspect or edit dates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter project, task, user, description..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>

          <JiraSelect
            multiple
            value={statusFilter}
            onChange={setStatusFilter}
            placeholder="All Statuses"
            className="h-8 px-2.5 text-[12.5px] bg-white w-40"
            menuWidth={180}
            options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
          />

          <JiraSelect
            value={scale}
            onChange={setScale}
            className="h-8 px-2.5 text-[12.5px] bg-white w-36"
            menuWidth={160}
            options={[
              { value: 'day', label: 'Day Scale' },
              { value: 'week', label: 'Week Scale' },
              { value: 'month', label: 'Month Scale' },
              { value: 'year', label: 'Year Scale' },
            ]}
          />

          <FilterButton activeCount={activeFilterCount} onClick={() => setFiltersOpen(true)} />

          <button
            onClick={expandAll}
            className="h-8 px-3 rounded-[4px] text-[12.5px] font-medium bg-white border border-[#DFE1E6] hover:bg-[#F4F5F7] text-[#42526E] flex items-center gap-1.5 cursor-pointer"
          >
            <ChevronsUpDown size={13} />
            Toggle All
          </button>
        </div>
      </div>

      {/* Legend */}
      <div className="flex flex-wrap items-center gap-4 text-[12px] text-[#5E6C84]">
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-[#6B778C]" /> To Do
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-[#0052CC]" /> In Progress
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-[#6554C0]" /> In Review
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-[#00875A]" /> Done
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-3 h-2 rounded-sm bg-[#DE350B]" /> Overdue
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-0.5 h-3 bg-[#DE350B]" /> Today
        </span>
      </div>

      {/* Gantt Grid Container */}
      <div className="bg-white border border-[#DFE1E6] rounded-[8px] overflow-hidden shadow-[0_1px_2px_rgba(9,30,66,0.04)]">
        <div className="overflow-x-auto">
          <div style={{ minWidth: 340 + timelineWidth }}>
            {/* Header Row */}
            <div className="flex border-b border-[#DFE1E6] bg-[#FAFBFC]">
              <div className="w-[340px] shrink-0 sticky left-0 z-20 bg-[#FAFBFC] border-r border-[#DFE1E6] px-4 py-2.5 text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84] flex items-center justify-between">
                <span>Project / Task</span>
                <span>Progress</span>
              </div>

              <div className="relative flex" style={{ width: timelineWidth }}>
                {columns.map((col) => (
                  <div
                    key={col.key}
                    style={{ width: col.width }}
                    className={`shrink-0 border-r border-[#EBECF0] py-2 text-center text-[10.5px] ${
                      col.isToday
                        ? 'bg-[#FFEBE6] text-[#BF2600] font-bold'
                        : col.isWeekend
                        ? 'bg-[#F4F5F7]/70 text-[#97A0AF]'
                        : 'text-[#5E6C84]'
                    }`}
                  >
                    <div className="text-[9.5px] uppercase">{col.labelTop}</div>
                    <div>{col.labelBottom}</div>
                  </div>
                ))}
              </div>
            </div>

            {/* Project & Task Rows */}
            {projectRows.length === 0 ? (
              <div className="p-10 text-center text-[13px] text-[#6B778C]">
                No projects or tasks match your filter.
              </div>
            ) : (
              projectRows.map(({ project, issues, start, end, doneCount, pct }) => {
                const isExpanded = !!expandedProjects[project.id];
                const projGeom = getBarGeometry(start, end);

                return (
                  <div key={project.id} className="border-b border-[#DFE1E6] last:border-b-0">
                    {/* Project Summary Row */}
                    <div
                      onClick={() => toggleProject(project.id)}
                      className="flex items-center hover:bg-[#F4F5F7]/80 cursor-pointer transition bg-[#FAFBFC]/50"
                    >
                      <div className="w-[340px] shrink-0 sticky left-0 z-10 bg-white border-r border-[#DFE1E6] px-4 py-3 flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {isExpanded ? (
                            <ChevronDown size={15} className="text-[#42526E] shrink-0" />
                          ) : (
                            <ChevronRight size={15} className="text-[#42526E] shrink-0" />
                          )}
                          <span
                            className="w-6 h-6 rounded-[4px] text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                            style={{ backgroundColor: project.avatar_color || '#0052CC' }}
                          >
                            {project.key.slice(0, 3)}
                          </span>
                          <div className="min-w-0">
                            <div className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                              {project.name}
                            </div>
                            <div className="text-[11px] text-[#6B778C]">
                              {issues.length} tasks • {doneCount} done
                            </div>
                          </div>
                        </div>

                        <span className="text-[11.5px] font-bold px-2 py-0.5 rounded-full bg-[#E9F2FF] text-[#0747A6] shrink-0">
                          {pct}%
                        </span>
                      </div>

                      {/* Project Timeline Bar */}
                      <div className="relative h-12 flex items-center" style={{ width: timelineWidth }}>
                        {todayOffset >= 0 && todayOffset < totalDays && (
                          <div
                            className="absolute top-0 bottom-0 w-[2px] bg-[#DE350B]/50 z-10 pointer-events-none"
                            style={{ left: todayOffset * pxPerDay + pxPerDay / 2 }}
                          />
                        )}
                        {projGeom ? (
                          <div
                            className="absolute h-6 rounded-[4px] border border-[#0052CC]/30 bg-[#DEEBFF] overflow-hidden flex items-center shadow-2xs"
                            style={{ left: projGeom.left, width: projGeom.width }}
                            title={`${project.name}: ${formatShortDate(start?.toISOString().slice(0, 10))} – ${formatShortDate(end?.toISOString().slice(0, 10))} (${pct}%)`}
                          >
                            <div
                              className="h-full bg-[#0052CC] transition-all"
                              style={{ width: `${pct}%` }}
                            />
                            <span className="absolute inset-0 px-2 flex items-center text-[11px] font-semibold text-[#172B4D] truncate">
                              {project.key} ({pct}%)
                            </span>
                          </div>
                        ) : (
                          <span className="ml-4 text-[11.5px] text-[#97A0AF] italic">
                            No scheduled tasks
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Expanded Tasks Collapse */}
                    {isExpanded && (
                      <div className="bg-white divide-y divide-[#EBECF0] border-t border-[#EBECF0]">
                        {issues.length === 0 ? (
                          <div className="px-10 py-4 text-[12.5px] text-[#6B778C]">
                            No tasks in this project match your filter.
                          </div>
                        ) : (
                          issues.map((iss) => {
                            const s = parseYMD(iss.start_date) || parseYMD(iss.created_at);
                            const e = parseYMD(iss.due_date) || (s ? addDays(s, 2) : null);
                            const geom = getBarGeometry(s, e);
                            const dueState = getDueDateState(iss.due_date, iss.status);
                            const isOverdue = dueState?.variant === 'overdue';
                            const colors = getBarColor(iss.status, isOverdue);
                            const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                            const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;

                            return (
                              <div
                                key={iss.id}
                                onClick={() => onSelectIssue(iss.id)}
                                className="flex items-center hover:bg-[#F4F5F7]/70 cursor-pointer transition"
                              >
                                <div className="w-[340px] shrink-0 sticky left-0 z-10 bg-white border-r border-[#DFE1E6] pl-9 pr-4 py-2 flex items-center justify-between gap-2">
                                  <div className="flex items-center gap-2 min-w-0">
                                    <IssueTypeIcon type={iss.type} size={13} />
                                    <span className="font-mono text-[11.5px] text-[#5E6C84] shrink-0">
                                      {iss.issue_key}
                                    </span>
                                    <span className="text-[12.5px] text-[#172B4D] truncate">
                                      {iss.title}
                                    </span>
                                  </div>
                                  <div className="flex items-center gap-1.5 shrink-0">
                                    <span
                                      className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${st.bg} ${st.text}`}
                                    >
                                      {st.label}
                                    </span>
                                    <UserAvatar user={assignee} size={20} />
                                  </div>
                                </div>

                                <div
                                  className="relative h-9 flex items-center"
                                  style={{ width: timelineWidth }}
                                >
                                  {todayOffset >= 0 && todayOffset < totalDays && (
                                    <div
                                      className="absolute top-0 bottom-0 w-[2px] bg-[#DE350B]/40 z-10 pointer-events-none"
                                      style={{ left: todayOffset * pxPerDay + pxPerDay / 2 }}
                                    />
                                  )}
                                  {geom && (
                                    <div
                                      className="absolute h-5 rounded-full px-2 flex items-center gap-1 text-[10.5px] font-medium shadow-2xs truncate"
                                      style={{
                                        left: geom.left,
                                        width: geom.width,
                                        backgroundColor: colors.bar,
                                        color: '#FFFFFF',
                                      }}
                                      title={`${iss.issue_key}: ${iss.title} (${s?.toISOString().slice(0, 10)} → ${e?.toISOString().slice(0, 10)})`}
                                    >
                                      <Calendar size={10} className="shrink-0 opacity-85" />
                                      <span className="truncate">{iss.issue_key}</span>
                                    </div>
                                  )}
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      </div>

      <TableFilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Gantt Chart Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Search (Project / Key / Task)
          </label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter project, task, user, description..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
            />
          </div>
        </div>

        {teams.length > 0 && (
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Team</label>
            <JiraSelect
              multiple
              searchable
              value={teamFilter}
              onChange={setTeamFilter}
              placeholder="All Teams"
              className="w-full h-8 px-2.5 text-[12.5px] bg-white"
              menuWidth={260}
              options={teams.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
        )}

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Project</label>
          <JiraSelect
            multiple
            searchable
            value={projectFilter}
            onChange={setProjectFilter}
            placeholder="All Projects"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` }))}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Type</label>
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

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Status</label>
            <JiraSelect
              multiple
              value={statusFilter}
              onChange={setStatusFilter}
              placeholder="All Statuses"
              className="w-full h-8 px-2.5 text-[12.5px] bg-white"
              menuWidth={160}
              options={STATUSES.map((s) => ({ value: s.id, label: s.label }))}
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Assignee</label>
          <JiraSelect
            multiple
            searchable
            value={assigneeFilter}
            onChange={setAssigneeFilter}
            placeholder="All Assignees"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              ...(currentUser ? [{ value: 'ME', label: 'Assigned to me' }] : []),
              { value: 'UNASSIGNED', label: 'Unassigned' },
              ...users.map((u) => ({ value: u.id, label: u.name })),
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Priority</label>
            <JiraSelect
              multiple
              value={priorityFilter}
              onChange={setPriorityFilter}
              placeholder="All Priorities"
              className="w-full h-8 px-2.5 text-[12.5px] bg-white"
              menuWidth={160}
              options={PRIORITIES.map((p) => ({ value: p.id, label: p.label }))}
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Deadline</label>
            <JiraSelect
              multiple
              value={deadlineFilter}
              onChange={setDeadlineFilter}
              placeholder="Any Deadline"
              className="w-full h-8 px-2.5 text-[12.5px] bg-white"
              menuWidth={160}
              options={[
                { value: 'OVERDUE', label: 'Overdue' },
                { value: 'SOON', label: 'Due Soon' },
                { value: 'NONE', label: 'No Deadline' },
              ]}
            />
          </div>
        </div>
      </TableFilterDrawer>
    </div>
  );
}
