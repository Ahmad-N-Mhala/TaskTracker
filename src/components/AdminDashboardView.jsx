import React, { useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Users,
  FolderKanban,
  CheckCircle2,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronRight,
  Search,
  ExternalLink,
  Ban,
  FileSpreadsheet,
} from 'lucide-react';
import { api } from '../api/client';
import { formatMinutes } from '../constants/jira';
import { UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';
import PageLoader from './PageLoader';

export default function AdminDashboardView({ currentUser, onOpenProject }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [projectTypeFilter, setProjectTypeFilter] = useState('ALL');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const [minCompletion, setMinCompletion] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [startFrom, setStartFrom] = useState('');
  const [startTo, setStartTo] = useState('');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [collapsedTeams, setCollapsedTeams] = useState({});

  const activeFilterCount =
    (search ? 1 : 0) +
    (projectTypeFilter !== 'ALL' ? 1 : 0) +
    (overdueOnly ? 1 : 0) +
    (minCompletion !== '' ? 1 : 0) +
    (createdFrom ? 1 : 0) +
    (createdTo ? 1 : 0) +
    (startFrom ? 1 : 0) +
    (startTo ? 1 : 0) +
    (dueFrom ? 1 : 0) +
    (dueTo ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setProjectTypeFilter('ALL');
    setOverdueOnly(false);
    setMinCompletion('');
    setCreatedFrom('');
    setCreatedTo('');
    setStartFrom('');
    setStartTo('');
    setDueFrom('');
    setDueTo('');
  };

  useEffect(() => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const res = await api.adminGetDashboard({
          createdFrom,
          createdTo,
          startFrom,
          startTo,
          dueFrom,
          dueTo,
        });
        setData(res);
      } catch (err) {
        setError(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isSuperAdmin, createdFrom, createdTo, startFrom, startTo, dueFrom, dueTo]);

  const filteredTeams = useMemo(() => {
    if (!data?.teams) return [];
    const q = search.trim().toLowerCase();
    const minPct = minCompletion !== '' ? Number(minCompletion) : null;
    const hasProjFilter = projectTypeFilter !== 'ALL' || overdueOnly || minPct !== null;

    return data.teams
      .map((t) => {
        const teamMatchesQuery = !q || t.name.toLowerCase().includes(q);
        const matchingProjects = t.projects.filter((p) => {
          if (q && !teamMatchesQuery && !p.name.toLowerCase().includes(q) && !p.key.toLowerCase().includes(q)) {
            return false;
          }
          if (projectTypeFilter !== 'ALL' && p.type !== projectTypeFilter) return false;
          if (overdueOnly && !(p.stats?.overdue > 0)) return false;
          if (minPct !== null && !Number.isNaN(minPct) && (p.stats?.completionPct ?? 0) < minPct) return false;
          return true;
        });

        if (hasProjFilter && matchingProjects.length === 0) return null;
        if (q && !teamMatchesQuery && matchingProjects.length === 0) return null;
        return {
          ...t,
          projects: hasProjFilter || (q && !teamMatchesQuery) ? matchingProjects : t.projects,
        };
      })
      .filter(Boolean);
  }, [data, search, projectTypeFilter, overdueOnly, minCompletion]);

  if (!isSuperAdmin) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Super Admin Access Required</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins can view the organization-wide Team &amp; Project Progress Dashboard.
        </p>
      </div>
    );
  }

  const toggleTeam = (id) => setCollapsedTeams((p) => ({ ...p, [id]: !p[id] }));

  const exportCsv = () => {
    if (!filteredTeams.length) return;
    const headers = [
      'Team',
      'Project Key',
      'Project Name',
      'Total Tasks',
      'To Do',
      'In Progress',
      'In Review',
      'Done',
      'Overdue',
      'Completion %',
      'Working Hours',
      'Logged Minutes',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [headers.join(',')];
    for (const t of filteredTeams) {
      if (t.projects.length === 0) {
        rows.push(
          [esc(t.name), esc('—'), esc('No projects'), 0, 0, 0, 0, 0, 0, '0%', 0, 0].join(',')
        );
      } else {
        for (const p of t.projects) {
          rows.push(
            [
              esc(t.name),
              esc(p.key),
              esc(p.name),
              p.stats.total,
              p.stats.todo,
              p.stats.inProgress,
              p.stats.inReview,
              p.stats.done,
              p.stats.overdue,
              `${p.stats.completionPct}%`,
              p.stats.workingHours,
              p.stats.loggedMinutes,
            ].join(',')
          );
        }
      }
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-team-progress-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const overall = data?.overall || {
    teamCount: 0,
    projectCount: 0,
    totalIssues: 0,
    doneIssues: 0,
    overdueIssues: 0,
    workingHours: 0,
    loggedMinutes: 0,
    completionPct: 0,
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Executive Dashboard</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <BarChart3 size={22} className="text-[#0052CC]" />
            Teams &amp; Projects Progress
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Track task completion, bottlenecks, overdue work, and logged hours across every team and project.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <div className="relative w-60">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team or project..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <FilterButton activeCount={activeFilterCount} onClick={() => setFiltersOpen(true)} />
          <button
            onClick={exportCsv}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <FileSpreadsheet size={14} />
            Export CSV
          </button>
        </div>
      </div>

      <TableFilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Dashboard Table Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Team or Project Name / Key
          </label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team or project..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Project Type</label>
          <JiraSelect
            value={projectTypeFilter}
            onChange={setProjectTypeFilter}
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              { value: 'ALL', label: 'All Types' },
              { value: 'scrum', label: 'Scrum' },
              { value: 'kanban', label: 'Kanban' },
            ]}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Minimum Completion %
          </label>
          <input
            type="number"
            min="0"
            max="100"
            value={minCompletion}
            onChange={(e) => setMinCompletion(e.target.value)}
            placeholder="e.g. 50"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
          />
        </div>

        <label className="flex items-center gap-2.5 px-3 py-2.5 rounded-[4px] border border-[#DFE1E6] bg-[#FAFBFC] cursor-pointer">
          <input
            type="checkbox"
            checked={overdueOnly}
            onChange={(e) => setOverdueOnly(e.target.checked)}
            className="rounded border-[#DFE1E6] text-[#0052CC] focus:ring-[#0052CC]"
          />
          <span className="text-[12.5px] font-medium text-[#172B4D]">
            Show only projects with overdue tasks
          </span>
        </label>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task Created From
            </label>
            <input
              type="date"
              value={createdFrom}
              onChange={(e) => setCreatedFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task Created To
            </label>
            <input
              type="date"
              value={createdTo}
              onChange={(e) => setCreatedTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task Start From
            </label>
            <input
              type="date"
              value={startFrom}
              onChange={(e) => setStartFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task Start To
            </label>
            <input
              type="date"
              value={startTo}
              onChange={(e) => setStartTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task End (Due) From
            </label>
            <input
              type="date"
              value={dueFrom}
              onChange={(e) => setDueFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
              Task End (Due) To
            </label>
            <input
              type="date"
              value={dueTo}
              onChange={(e) => setDueTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>
      </TableFilterDrawer>

      {error && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}

      {loading ? (
        <PageLoader label="Loading team & project progress..." />
      ) : (
        <>
          {/* Overall KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Teams &amp; Projects</span>
                <Users size={16} className="text-[#0052CC]" />
              </div>
              <div className="text-[24px] font-bold text-[#172B4D] mt-1">
                {overall.teamCount}{' '}
                <span className="text-[14px] font-medium text-[#5E6C84]">teams / {overall.projectCount} projects</span>
              </div>
              <div className="text-[12px] text-[#6B778C]">{overall.totalIssues} active tasks total</div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Overall Completion</span>
                <CheckCircle2 size={16} className="text-[#00875A]" />
              </div>
              <div className="text-[24px] font-bold text-[#006644] mt-1">{overall.completionPct}%</div>
              <div className="text-[12px] text-[#6B778C]">
                {overall.doneIssues} of {overall.totalIssues} tasks done
              </div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Overdue Tasks</span>
                <AlertTriangle size={16} className="text-[#DE350B]" />
              </div>
              <div
                className={`text-[24px] font-bold mt-1 ${
                  overall.overdueIssues > 0 ? 'text-[#BF2600]' : 'text-[#172B4D]'
                }`}
              >
                {overall.overdueIssues}
              </div>
              <div className="text-[12px] text-[#6B778C]">Across all teams</div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Working / Logged</span>
                <Clock size={16} className="text-[#6554C0]" />
              </div>
              <div className="text-[24px] font-bold text-[#172B4D] mt-1">
                {overall.workingHours}h{' '}
                <span className="text-[14px] font-medium text-[#5E6C84]">
                  / {formatMinutes(overall.loggedMinutes)}
                </span>
              </div>
              <div className="text-[12px] text-[#6B778C]">Estimated vs logged</div>
            </div>
          </div>

          {/* Progress Color Legend */}
          <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
            <span className="font-semibold text-[#42526E]">Progress Bar Legend:</span>
            <div className="flex flex-wrap items-center gap-4">
              <span className="inline-flex items-center gap-1.5 text-[#172B4D]">
                <span className="w-3 h-3 rounded-[2px] bg-[#00875A] inline-block" />
                Done
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#172B4D]">
                <span className="w-3 h-3 rounded-[2px] bg-[#6554C0] inline-block" />
                In Review
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#172B4D]">
                <span className="w-3 h-3 rounded-[2px] bg-[#0052CC] inline-block" />
                In Progress
              </span>
              <span className="inline-flex items-center gap-1.5 text-[#172B4D]">
                <span className="w-3 h-3 rounded-[2px] bg-[#DFE1E6] border border-[#C1C7D0] inline-block" />
                To Do
              </span>
            </div>
          </div>

          {/* Per-Team Progress Cards */}
          <div className="space-y-4">
            {filteredTeams.length === 0 ? (
              <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-10 text-center text-[#6B778C]">
                No teams match your filter.
              </div>
            ) : (
              filteredTeams.map((team) => {
                const isCollapsed = !!collapsedTeams[team.id];
                const st = team.stats;
                const total = Math.max(1, st.total);
                return (
                  <div
                    key={team.id}
                    className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-hidden shadow-[0_1px_2px_rgba(9,30,66,0.04)]"
                  >
                    {/* Team Header */}
                    <div
                      onClick={() => toggleTeam(team.id)}
                      className="px-5 py-4 bg-[#FAFBFC] border-b border-[#DFE1E6] flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-[#F4F5F7] transition"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        {isCollapsed ? <ChevronRight size={16} /> : <ChevronDown size={16} />}
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: team.color || '#0052CC' }}
                        />
                        <div>
                          <div className="flex items-center gap-2">
                            <h2 className="text-[16px] font-semibold text-[#172B4D]">{team.name}</h2>
                            <span className="text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-[#EBECF0] text-[#42526E]">
                              {team.memberCount} members
                            </span>
                            <span className="text-[11.5px] font-medium px-2 py-0.5 rounded-full bg-[#E9F2FF] text-[#0747A6]">
                              {team.projects.length} projects
                            </span>
                            {st.overdue > 0 && (
                              <span className="text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-[#FFEBE6] text-[#BF2600]">
                                {st.overdue} overdue
                              </span>
                            )}
                          </div>
                          {team.description && (
                            <p className="text-[12px] text-[#5E6C84] mt-0.5">{team.description}</p>
                          )}
                        </div>
                      </div>

                      {/* Team Progress Bar */}
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-right text-[12px] text-[#5E6C84]">
                          <div>
                            <span className="font-semibold text-[#172B4D]">{st.done}</span> / {st.total} tasks done
                          </div>
                          <div>
                            {st.workingHours}h est • {formatMinutes(st.loggedMinutes)} logged
                          </div>
                        </div>
                        <div className="w-36">
                          <div className="flex items-center justify-between text-[11.5px] font-semibold mb-1">
                            <span className="text-[#42526E]">Progress</span>
                            <span className="text-[#006644]">{st.completionPct}%</span>
                          </div>
                          <div className="h-2.5 bg-[#DFE1E6] rounded-full overflow-hidden flex">
                            <div
                              className="h-full bg-[#00875A]"
                              style={{ width: `${(st.done / total) * 100}%` }}
                              title={`Done: ${st.done}`}
                            />
                            <div
                              className="h-full bg-[#6554C0]"
                              style={{ width: `${(st.inReview / total) * 100}%` }}
                              title={`In Review: ${st.inReview}`}
                            />
                            <div
                              className="h-full bg-[#0052CC]"
                              style={{ width: `${(st.inProgress / total) * 100}%` }}
                              title={`In Progress: ${st.inProgress}`}
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Projects Under This Team */}
                    {!isCollapsed && (
                      <div className="overflow-x-auto">
                        {team.projects.length === 0 ? (
                          <div className="px-5 py-6 text-center text-[13px] text-[#6B778C]">
                            No projects assigned to {team.name} yet.
                          </div>
                        ) : (
                          <table className="w-full text-left border-collapse min-w-[820px]">
                            <thead>
                              <tr className="border-b border-[#EBECF0] text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] bg-white">
                                <th className="py-2.5 px-5">Project</th>
                                <th className="py-2.5 px-3 text-center">To Do</th>
                                <th className="py-2.5 px-3 text-center">In Progress</th>
                                <th className="py-2.5 px-3 text-center">In Review</th>
                                <th className="py-2.5 px-3 text-center">Done</th>
                                <th className="py-2.5 px-3 text-center">Overdue</th>
                                <th className="py-2.5 px-3 text-right">Hours (Est / Logged)</th>
                                <th className="py-2.5 px-4 w-44">Completion</th>
                                <th className="py-2.5 px-4 text-right">Action</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EBECF0] text-[13px]">
                              {team.projects.map((p) => {
                                const ps = p.stats;
                                const pTotal = Math.max(1, ps.total);
                                return (
                                  <tr key={p.id} className="hover:bg-[#F4F5F7]/60">
                                    <td className="py-3 px-5">
                                      <div className="flex items-center gap-2.5">
                                        <span
                                          className="w-6 h-6 rounded-[4px] text-[10px] font-bold text-white flex items-center justify-center shrink-0"
                                          style={{ backgroundColor: p.avatar_color || '#0052CC' }}
                                        >
                                          {p.key.slice(0, 3)}
                                        </span>
                                        <div>
                                          <div className="font-semibold text-[#172B4D]">{p.name}</div>
                                          <div className="text-[11px] text-[#6B778C] capitalize">
                                            {p.key} • {p.type} • {ps.total} tasks
                                          </div>
                                        </div>
                                      </div>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <span className="px-2 py-0.5 rounded bg-[#DFE1E6] text-[#42526E] text-[11.5px] font-semibold">
                                        {ps.todo}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <span className="px-2 py-0.5 rounded bg-[#DEEBFF] text-[#0747A6] text-[11.5px] font-semibold">
                                        {ps.inProgress}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <span className="px-2 py-0.5 rounded bg-[#EAE6FF] text-[#403294] text-[11.5px] font-semibold">
                                        {ps.inReview}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      <span className="px-2 py-0.5 rounded bg-[#E3FCEF] text-[#006644] text-[11.5px] font-semibold">
                                        {ps.done}
                                      </span>
                                    </td>
                                    <td className="py-3 px-3 text-center">
                                      {ps.overdue > 0 ? (
                                        <span className="px-2 py-0.5 rounded bg-[#FFEBE6] text-[#BF2600] text-[11.5px] font-semibold">
                                          {ps.overdue}
                                        </span>
                                      ) : (
                                        <span className="text-[#97A0AF] text-[12px]">0</span>
                                      )}
                                    </td>
                                    <td className="py-3 px-3 text-right text-[12px] text-[#42526E]">
                                      {ps.workingHours}h / {formatMinutes(ps.loggedMinutes)}
                                    </td>
                                    <td className="py-3 px-4">
                                      <div className="flex items-center gap-2">
                                        <div className="flex-1 h-2 bg-[#F4F5F7] rounded-full overflow-hidden flex">
                                          <div
                                            className="h-full bg-[#00875A]"
                                            style={{ width: `${(ps.done / pTotal) * 100}%` }}
                                          />
                                          <div
                                            className="h-full bg-[#6554C0]"
                                            style={{ width: `${(ps.inReview / pTotal) * 100}%` }}
                                          />
                                          <div
                                            className="h-full bg-[#0052CC]"
                                            style={{ width: `${(ps.inProgress / pTotal) * 100}%` }}
                                          />
                                        </div>
                                        <span className="w-9 text-right text-[12px] font-semibold text-[#172B4D]">
                                          {ps.completionPct}%
                                        </span>
                                      </div>
                                    </td>
                                    <td className="py-3 px-4 text-right">
                                      <button
                                        onClick={() => onOpenProject?.(p)}
                                        className="px-2.5 py-1 rounded-[4px] text-[12px] font-medium text-[#0052CC] hover:bg-[#E9F2FF] inline-flex items-center gap-1 cursor-pointer"
                                      >
                                        <FolderKanban size={12} />
                                        Open
                                        <ExternalLink size={10} />
                                      </button>
                                    </td>
                                  </tr>
                                );
                              })}
                            </tbody>
                          </table>
                        )}

                        {/* Team Members Work Breakdown */}
                        <div className="border-t border-[#DFE1E6]">
                          <div className="px-5 py-2.5 bg-[#FAFBFC] border-b border-[#EBECF0] flex items-center justify-between">
                            <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                              Team Members Work ({(team.members || []).length})
                            </span>
                            <span className="text-[11.5px] text-[#6B778C]">
                              Tasks assigned &amp; logged working hours per member
                            </span>
                          </div>
                          {!team.members || team.members.length === 0 ? (
                            <div className="px-5 py-4 text-center text-[12.5px] text-[#6B778C]">
                              No members assigned to {team.name} yet.
                            </div>
                          ) : (
                            <table className="w-full text-left border-collapse min-w-[820px]">
                              <thead>
                                <tr className="border-b border-[#EBECF0] text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] bg-white">
                                  <th className="py-2 px-5">Member</th>
                                  <th className="py-2 px-3 text-center">To Do</th>
                                  <th className="py-2 px-3 text-center">In Progress</th>
                                  <th className="py-2 px-3 text-center">In Review</th>
                                  <th className="py-2 px-3 text-center">Done</th>
                                  <th className="py-2 px-3 text-center">Overdue</th>
                                  <th className="py-2 px-3 text-right">Hours (Est / Logged)</th>
                                  <th className="py-2 px-4 w-44">Completion</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-[#EBECF0] text-[13px]">
                                {team.members.map((m) => {
                                  const ms = m.stats || {};
                                  const mTotal = Math.max(1, ms.total || 0);
                                  return (
                                    <tr key={m.id} className="hover:bg-[#F4F5F7]/60">
                                      <td className="py-2.5 px-5">
                                        <div className="flex items-center gap-2.5">
                                          <UserAvatar user={m} size={26} />
                                          <div>
                                            <div className="font-semibold text-[#172B4D]">{m.name}</div>
                                            <div className="text-[11px] text-[#6B778C]">
                                              {m.role || 'Member'} • {ms.total || 0} tasks
                                            </div>
                                          </div>
                                        </div>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        <span className="px-2 py-0.5 rounded bg-[#DFE1E6] text-[#42526E] text-[11.5px] font-semibold">
                                          {ms.todo || 0}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        <span className="px-2 py-0.5 rounded bg-[#DEEBFF] text-[#0747A6] text-[11.5px] font-semibold">
                                          {ms.inProgress || 0}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        <span className="px-2 py-0.5 rounded bg-[#EAE6FF] text-[#403294] text-[11.5px] font-semibold">
                                          {ms.inReview || 0}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        <span className="px-2 py-0.5 rounded bg-[#E3FCEF] text-[#006644] text-[11.5px] font-semibold">
                                          {ms.done || 0}
                                        </span>
                                      </td>
                                      <td className="py-2.5 px-3 text-center">
                                        {ms.overdue > 0 ? (
                                          <span className="px-2 py-0.5 rounded bg-[#FFEBE6] text-[#BF2600] text-[11.5px] font-semibold">
                                            {ms.overdue}
                                          </span>
                                        ) : (
                                          <span className="text-[#97A0AF] text-[12px]">0</span>
                                        )}
                                      </td>
                                      <td className="py-2.5 px-3 text-right text-[12px] text-[#42526E]">
                                        {ms.workingHours || 0}h / {formatMinutes(ms.loggedMinutes || 0)}
                                      </td>
                                      <td className="py-2.5 px-4">
                                        <div className="flex items-center gap-2">
                                          <div className="flex-1 h-2 bg-[#DFE1E6] rounded-full overflow-hidden flex">
                                            <div
                                              className="h-full bg-[#00875A]"
                                              style={{ width: `${((ms.done || 0) / mTotal) * 100}%` }}
                                              title={`Done: ${ms.done || 0}`}
                                            />
                                            <div
                                              className="h-full bg-[#6554C0]"
                                              style={{ width: `${((ms.inReview || 0) / mTotal) * 100}%` }}
                                              title={`In Review: ${ms.inReview || 0}`}
                                            />
                                            <div
                                              className="h-full bg-[#0052CC]"
                                              style={{ width: `${((ms.inProgress || 0) / mTotal) * 100}%` }}
                                              title={`In Progress: ${ms.inProgress || 0}`}
                                            />
                                          </div>
                                          <span className="w-9 text-right text-[12px] font-semibold text-[#172B4D]">
                                            {ms.completionPct || 0}%
                                          </span>
                                        </div>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </>
      )}
    </div>
  );
}
