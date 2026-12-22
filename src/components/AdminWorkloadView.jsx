import React, { useEffect, useMemo, useState } from 'react';
import {
  Clock,
  Users,
  BarChart3,
  ChevronDown,
  ChevronRight,
  Search,
  Ban,
  FileSpreadsheet,
  RefreshCw,
  Layers,
} from 'lucide-react';
import { api } from '../api/client';
import { formatMinutes } from '../constants/jira';
import { UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';
import TableFilterDrawer, { FilterButton } from './TableFilterDrawer';
import PageLoader from './PageLoader';

export default function AdminWorkloadView({ currentUser, projects = [], onSelectIssue }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [search, setSearch] = useState('');
  const [teamFilter, setTeamFilter] = useState([]);
  const [projectFilter, setProjectFilter] = useState('ALL');
  const [labelFilter, setLabelFilter] = useState([]);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [createdFrom, setCreatedFrom] = useState('');
  const [createdTo, setCreatedTo] = useState('');
  const [startFrom, setStartFrom] = useState('');
  const [startTo, setStartTo] = useState('');
  const [dueFrom, setDueFrom] = useState('');
  const [dueTo, setDueTo] = useState('');
  const [minHours, setMinHours] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [collapsedTeams, setCollapsedTeams] = useState({});

  const loadWorkload = async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await api.adminGetWorkload({
        from: dateFrom,
        to: dateTo,
        projectId: projectFilter,
        labels: labelFilter,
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

  useEffect(() => {
    loadWorkload();
  }, [isSuperAdmin, dateFrom, dateTo, projectFilter, labelFilter, createdFrom, createdTo, startFrom, startTo, dueFrom, dueTo]);

  const activeFilterCount =
    (search ? 1 : 0) +
    (teamFilter.length > 0 ? 1 : 0) +
    (projectFilter !== 'ALL' ? 1 : 0) +
    (labelFilter.length > 0 ? 1 : 0) +
    (dateFrom ? 1 : 0) +
    (dateTo ? 1 : 0) +
    (createdFrom ? 1 : 0) +
    (createdTo ? 1 : 0) +
    (startFrom ? 1 : 0) +
    (startTo ? 1 : 0) +
    (dueFrom ? 1 : 0) +
    (dueTo ? 1 : 0) +
    (minHours !== '' ? 1 : 0);

  const resetFilters = () => {
    setSearch('');
    setTeamFilter([]);
    setProjectFilter('ALL');
    setLabelFilter([]);
    setDateFrom('');
    setDateTo('');
    setCreatedFrom('');
    setCreatedTo('');
    setStartFrom('');
    setStartTo('');
    setDueFrom('');
    setDueTo('');
    setMinHours('');
  };

  const filteredTeams = useMemo(() => {
    if (!data?.teams) return [];
    const q = search.trim().toLowerCase();
    const minMins = minHours !== '' && !Number.isNaN(Number(minHours)) ? Number(minHours) * 60 : null;

    return data.teams
      .filter((t) => teamFilter.length === 0 || teamFilter.includes(t.id))
      .map((t) => {
        const teamMatches = !q || t.name.toLowerCase().includes(q);
        const matchingMembers = t.members.filter((m) => {
          if (q && !teamMatches && !m.name.toLowerCase().includes(q) && !m.email.toLowerCase().includes(q)) {
            return false;
          }
          if (minMins !== null && m.loggedMinutes < minMins) return false;
          return true;
        });

        if (minMins !== null && matchingMembers.length === 0) return null;
        if (q && !teamMatches && matchingMembers.length === 0) return null;

        const visibleMembers = q && !teamMatches ? matchingMembers : minMins !== null ? matchingMembers : t.members;
        const totalLoggedMinutes = visibleMembers.reduce((sum, m) => sum + m.loggedMinutes, 0);
        const totalEntries = visibleMembers.reduce((sum, m) => sum + m.entriesCount, 0);

        return {
          ...t,
          members: visibleMembers.map((m) => ({
            ...m,
            sharePct: totalLoggedMinutes > 0 ? Math.round((m.loggedMinutes / totalLoggedMinutes) * 100) : 0,
          })),
          totalLoggedMinutes,
          totalEntries,
        };
      })
      .filter(Boolean);
  }, [data, search, teamFilter, minHours]);

  const maxTeamMinutes = useMemo(
    () => Math.max(1, ...filteredTeams.map((t) => t.totalLoggedMinutes || 0)),
    [filteredTeams]
  );

  const visibleOverall = useMemo(() => {
    const totalLoggedMinutes = filteredTeams.reduce((s, t) => s + t.totalLoggedMinutes, 0);
    const totalEntries = filteredTeams.reduce((s, t) => s + t.totalEntries, 0);
    const activeMembers = new Set();
    for (const t of filteredTeams) {
      for (const m of t.members) {
        if (m.loggedMinutes > 0) activeMembers.add(m.id);
      }
    }
    return {
      teamCount: filteredTeams.length,
      totalLoggedMinutes,
      totalEntries,
      activeMembersCount: activeMembers.size,
    };
  }, [filteredTeams]);

  if (!isSuperAdmin) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Super Admin Access Required</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins can view the Team &amp; Member Workload Report.
        </p>
      </div>
    );
  }

  const toggleTeam = (id) => setCollapsedTeams((prev) => ({ ...prev, [id]: !prev[id] }));

  const exportCsv = () => {
    if (!filteredTeams.length) return;
    const headers = [
      'Team',
      'Team Member',
      'Email',
      'Job Title',
      'Logged Working Hours (Team)',
      'Logged Minutes (Team)',
      'Total Logged Hours (All Projects)',
      'Workload Share %',
      'Worklog Entries',
      'Tasks Assigned',
      'Tasks Done',
    ];
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = [headers.join(',')];

    for (const t of filteredTeams) {
      if (t.members.length === 0) {
        rows.push([esc(t.name), esc('No members'), '', '', '0m', 0, '0m', '0%', 0, 0, 0].join(','));
      } else {
        for (const m of t.members) {
          rows.push(
            [
              esc(t.name),
              esc(m.name),
              esc(m.email),
              esc(m.role),
              esc(formatMinutes(m.loggedMinutes)),
              m.loggedMinutes,
              esc(formatMinutes(m.allLoggedMinutes)),
              `${m.sharePct}%`,
              m.entriesCount,
              m.tasksAssigned,
              m.tasksDone,
            ].join(',')
          );
        }
      }
    }

    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `team-workload-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Team Workload Report</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <Clock size={22} className="text-[#0052CC]" />
            Team &amp; Member Workload Report
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Workload distribution per team and breakdown per team member based on logged working hours.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-56">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team or member..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
          <FilterButton activeCount={activeFilterCount} onClick={() => setFiltersOpen(true)} />
          <button
            onClick={loadWorkload}
            className="px-3 py-1.5 rounded-[4px] text-[13px] font-medium bg-white text-[#42526E] border border-[#DFE1E6] hover:bg-[#F4F5F7] flex items-center gap-1.5 cursor-pointer"
          >
            <RefreshCw size={13} />
            Refresh
          </button>
          <button
            onClick={exportCsv}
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

      {loading ? (
        <PageLoader label="Loading team workload report..." />
      ) : (
        <>
          {/* Overall KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Total Logged Hours</span>
                <Clock size={16} className="text-[#0052CC]" />
              </div>
              <div className="text-[24px] font-bold text-[#172B4D] mt-1">
                {formatMinutes(visibleOverall.totalLoggedMinutes)}
              </div>
              <div className="text-[12px] text-[#6B778C]">
                Across {visibleOverall.totalEntries} worklog {visibleOverall.totalEntries === 1 ? 'entry' : 'entries'}
              </div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Teams Shown</span>
                <Layers size={16} className="text-[#6554C0]" />
              </div>
              <div className="text-[24px] font-bold text-[#172B4D] mt-1">{visibleOverall.teamCount}</div>
              <div className="text-[12px] text-[#6B778C]">Team workload groups</div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Active Contributors</span>
                <Users size={16} className="text-[#00875A]" />
              </div>
              <div className="text-[24px] font-bold text-[#006644] mt-1">
                {visibleOverall.activeMembersCount}
              </div>
              <div className="text-[12px] text-[#6B778C]">Members with logged hours</div>
            </div>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-4">
              <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold">
                <span>Avg per Team</span>
                <BarChart3 size={16} className="text-[#FF991F]" />
              </div>
              <div className="text-[24px] font-bold text-[#172B4D] mt-1">
                {visibleOverall.teamCount > 0
                  ? formatMinutes(Math.round(visibleOverall.totalLoggedMinutes / visibleOverall.teamCount))
                  : '0m'}
              </div>
              <div className="text-[12px] text-[#6B778C]">Logged working hours</div>
            </div>
          </div>

          {/* Team Comparison Overview Bar */}
          {filteredTeams.length > 0 && (
            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-[14px] font-semibold text-[#172B4D]">Workload Comparison by Team</h2>
                <div className="flex flex-wrap items-center gap-3 text-[11.5px] text-[#5E6C84]">
                  {filteredTeams.map((t) => (
                    <span key={t.id} className="inline-flex items-center gap-1.5">
                      <span
                        className="w-2.5 h-2.5 rounded-full inline-block"
                        style={{ backgroundColor: t.color || '#0052CC' }}
                      />
                      <span className="text-[#172B4D] font-medium">{t.name}</span>
                    </span>
                  ))}
                </div>
              </div>
              <div className="space-y-2.5">
                {filteredTeams.map((t) => {
                  const pct = Math.round(((t.totalLoggedMinutes || 0) / maxTeamMinutes) * 100);
                  return (
                    <div key={t.id} className="space-y-1">
                      <div className="flex items-center justify-between text-[12.5px]">
                        <span className="font-medium text-[#172B4D] flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: t.color || '#0052CC' }}
                          />
                          {t.name}
                          <span className="text-[11.5px] text-[#6B778C]">({t.members.length} members)</span>
                        </span>
                        <span className="font-semibold text-[#172B4D] tabular-nums">
                          {formatMinutes(t.totalLoggedMinutes)}
                        </span>
                      </div>
                      <div className="h-2.5 bg-[#F4F5F7] rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all"
                          style={{
                            width: `${t.totalLoggedMinutes > 0 ? Math.max(2, pct) : 0}%`,
                            backgroundColor: t.color || '#0052CC',
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Per-Team & Per-Member Breakdown */}
          {filteredTeams.length === 0 ? (
            <div className="bg-white border border-[#DFE1E6] rounded-[6px] py-12 text-center text-[#6B778C]">
              No teams or members match your filters.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredTeams.map((team) => {
                const isCollapsed = collapsedTeams[team.id];
                return (
                  <div key={team.id} className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-hidden">
                    <div
                      onClick={() => toggleTeam(team.id)}
                      className="px-5 py-4 bg-[#FAFBFC] border-b border-[#EBECF0] flex flex-wrap items-center justify-between gap-4 cursor-pointer hover:bg-[#F4F5F7] transition"
                    >
                      <div className="flex items-center gap-3">
                        {isCollapsed ? (
                          <ChevronRight size={17} className="text-[#5E6C84]" />
                        ) : (
                          <ChevronDown size={17} className="text-[#5E6C84]" />
                        )}
                        <span
                          className="w-3.5 h-3.5 rounded-full shrink-0"
                          style={{ backgroundColor: team.color || '#0052CC' }}
                        />
                        <div>
                          <div className="text-[15.5px] font-semibold text-[#172B4D]">{team.name}</div>
                          <div className="text-[12px] text-[#5E6C84]">
                            {team.members.length} member{team.members.length === 1 ? '' : 's'} • {team.projectCount}{' '}
                            project{team.projectCount === 1 ? '' : 's'} • {team.totalEntries} worklog{' '}
                            {team.totalEntries === 1 ? 'entry' : 'entries'}
                          </div>
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-[18px] font-bold text-[#172B4D] tabular-nums">
                          {formatMinutes(team.totalLoggedMinutes)}
                        </div>
                        <div className="text-[11.5px] text-[#6B778C]">
                          Avg {formatMinutes(team.avgMinutesPerMember)} / member
                        </div>
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="overflow-x-auto">
                        {team.members.length === 0 ? (
                          <div className="px-5 py-6 text-center text-[13px] text-[#6B778C]">
                            No members assigned to {team.name} yet.
                          </div>
                        ) : (
                          <table className="w-full text-left border-collapse min-w-[820px]">
                            <thead>
                              <tr className="border-b border-[#EBECF0] text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] bg-white">
                                <th className="py-2.5 px-5">Team Member</th>
                                <th className="py-2.5 px-3">Role</th>
                                <th className="py-2.5 px-3 text-center">Entries</th>
                                <th className="py-2.5 px-3 text-center">Assigned / Done</th>
                                <th className="py-2.5 px-3">Top Logged Tasks</th>
                                <th className="py-2.5 px-4 text-right">Logged Hours</th>
                                <th className="py-2.5 px-5 w-44">Team Share</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-[#EBECF0] text-[13px]">
                              {team.members.map((m) => (
                                <tr key={m.id} className="hover:bg-[#F4F5F7]/60">
                                  <td className="py-3 px-5">
                                    <div className="flex items-center gap-2.5">
                                      <UserAvatar user={m} size={28} />
                                      <div>
                                        <div className="font-semibold text-[#172B4D]">{m.name}</div>
                                        <div className="text-[11.5px] text-[#6B778C]">{m.email}</div>
                                      </div>
                                    </div>
                                  </td>
                                  <td className="py-3 px-3 text-[12.5px] text-[#42526E]">{m.role || 'Member'}</td>
                                  <td className="py-3 px-3 text-center font-medium text-[#172B4D]">
                                    {m.entriesCount}
                                  </td>
                                  <td className="py-3 px-3 text-center text-[12.5px] text-[#42526E]">
                                    <span className="font-semibold text-[#172B4D]">{m.tasksAssigned}</span> /{' '}
                                    <span className="text-[#006644] font-semibold">{m.tasksDone}</span>
                                  </td>
                                  <td className="py-3 px-3">
                                    {m.topTasks && m.topTasks.length > 0 ? (
                                      <div className="flex flex-wrap gap-1.5">
                                        {m.topTasks.map((tk) => (
                                          <button
                                            key={tk.issue_id}
                                            type="button"
                                            onClick={() => onSelectIssue?.(tk.issue_id)}
                                            title={`${tk.issue_title} (${formatMinutes(tk.minutes)})`}
                                            className="px-2 py-0.5 rounded bg-[#F4F5F7] hover:bg-[#DEEBFF] text-[11px] font-mono text-[#172B4D] hover:text-[#0052CC] border border-[#DFE1E6] cursor-pointer"
                                          >
                                            {tk.issue_key} · {formatMinutes(tk.minutes)}
                                          </button>
                                        ))}
                                      </div>
                                    ) : (
                                      <span className="text-[12px] text-[#8993A4]">—</span>
                                    )}
                                  </td>
                                  <td className="py-3 px-4 text-right">
                                    <div className="font-bold text-[#172B4D] tabular-nums">
                                      {formatMinutes(m.loggedMinutes)}
                                    </div>
                                    {m.allLoggedMinutes !== m.loggedMinutes && (
                                      <div className="text-[11px] text-[#6B778C]">
                                        All projects: {formatMinutes(m.allLoggedMinutes)}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-5">
                                    <div className="flex items-center gap-2">
                                      <div className="flex-1 h-2 bg-[#DFE1E6] rounded-full overflow-hidden">
                                        <div
                                          className="h-full rounded-full"
                                          style={{
                                            width: `${m.sharePct}%`,
                                            backgroundColor: team.color || '#0052CC',
                                          }}
                                        />
                                      </div>
                                      <span className="text-[12px] font-semibold text-[#172B4D] w-9 text-right tabular-nums">
                                        {m.sharePct}%
                                      </span>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}

      <TableFilterDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Workload Report Filters"
        activeCount={activeFilterCount}
        onReset={resetFilters}
      >
        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Search (Team / Member / Email)
          </label>
          <div className="relative">
            <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter team or member..."
              className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
            />
          </div>
        </div>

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
            options={(data?.teams || []).map((t) => ({ value: t.id, label: t.name }))}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Project Scope</label>
          <JiraSelect
            value={projectFilter}
            onChange={setProjectFilter}
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              { value: 'ALL', label: 'Team Assigned Projects' },
              ...projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` })),
            ]}
          />
        </div>

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Task Labels</label>
          <JiraSelect
            multiple
            searchable
            value={labelFilter}
            onChange={setLabelFilter}
            placeholder="All Labels"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white"
            menuWidth={260}
            options={[
              { value: 'UNLABELED', label: 'Unlabeled' },
              ...(data?.availableLabels || []).map((lbl) => ({ value: lbl, label: lbl })),
            ]}
          />
        </div>

        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Worklog From</label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>

          <div>
            <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">Worklog To</label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full h-8 px-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
            />
          </div>
        </div>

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

        <div>
          <label className="block text-[11px] font-bold uppercase text-[#5E6C84] mb-1.5">
            Minimum Logged Hours
          </label>
          <input
            type="number"
            min="0"
            step="0.5"
            value={minHours}
            onChange={(e) => setMinHours(e.target.value)}
            placeholder="e.g. 2"
            className="w-full h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#0052CC]"
          />
        </div>
      </TableFilterDrawer>
    </div>
  );
}
