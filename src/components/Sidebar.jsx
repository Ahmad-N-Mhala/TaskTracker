import React, { useMemo, useState } from 'react';
import {
  Kanban,
  ListTodo,
  Table2,
  CalendarClock,
  BarChart3,
  PieChart,
  Settings,
  Plus,
  ChevronRight,
  ChevronDown,
  Layers,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
} from 'lucide-react';
import { getDueDateState } from '../constants/jira';

const PLANNING_VIEWS = [
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'backlog', label: 'Backlog', icon: ListTodo },
  { id: 'list', label: 'List', icon: Table2 },
  { id: 'timeline', label: 'Deadlines', icon: CalendarClock },
];

const INSIGHTS_VIEWS = [
  { id: 'summary', label: 'Summary', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: PieChart },
  { id: 'settings', label: 'Fields & Labels', icon: Settings },
];

const ALL_VIEWS = [...PLANNING_VIEWS, ...INSIGHTS_VIEWS];

export default function Sidebar({
  spaces,
  teams = [],
  projects,
  activeProject,
  projectIssues = [],
  onSelectProject,
  activeView,
  onSelectView,
  onOpenCreateSpace,
  onOpenCreateProject,
  collapsed,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}) {
  const [expandedTeams, setExpandedTeams] = useState({});
  const [projectSearch, setProjectSearch] = useState('');

  const counts = useMemo(() => {
    const total = projectIssues.length;
    const open = projectIssues.filter((i) => i.status !== 'DONE').length;
    const overdue = projectIssues.filter(
      (i) => getDueDateState(i.due_date, i.status)?.variant === 'overdue'
    ).length;
    return { total, open, overdue };
  }, [projectIssues]);

  const toggleTeam = (teamId) => {
    setExpandedTeams((prev) => ({ ...prev, [teamId]: prev[teamId] === false ? true : false }));
  };

  if (collapsed && !mobileOpen) {
    return (
      <aside className="hidden md:flex w-14 bg-[#FAFBFC] border-r border-[#DFE1E6] flex-col items-center py-3.5 gap-2 shrink-0">
        <button
          onClick={onToggleCollapse}
          className="p-2 rounded-[6px] hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
          title="Expand sidebar"
        >
          <PanelLeftOpen size={16} />
        </button>
        <div className="w-7 border-t border-[#DFE1E6] my-1" />
        {ALL_VIEWS.map((v) => {
          const Icon = v.icon;
          const active = activeView === v.id;
          return (
            <button
              key={v.id}
              onClick={() => onSelectView(v.id)}
              title={v.label}
              className={`relative p-2 rounded-[6px] transition cursor-pointer ${
                active
                  ? 'bg-[#EBF9F5] text-[#2dbb99]'
                  : 'text-[#5E6C84] hover:bg-[#EBECF0] hover:text-[#172B4D]'
              }`}
            >
              <Icon size={16} />
              {v.id === 'timeline' && counts.overdue > 0 && (
                <span className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-[#DE350B]" />
              )}
            </button>
          );
        })}
      </aside>
    );
  }

  const renderViewButton = (v) => {
    const Icon = v.icon;
    const active = activeView === v.id;

    let badge = null;
    if (v.id === 'board' && counts.open > 0) {
      badge = (
        <span className="text-[10.5px] font-semibold px-1.5 py-0.2 rounded-full bg-[#EBECF0] text-[#42526E]">
          {counts.open}
        </span>
      );
    } else if (v.id === 'list' && counts.total > 0) {
      badge = (
        <span className="text-[10.5px] font-semibold px-1.5 py-0.2 rounded-full bg-[#EBECF0] text-[#42526E]">
          {counts.total}
        </span>
      );
    } else if (v.id === 'timeline' && counts.overdue > 0) {
      badge = (
        <span
          title="Overdue tasks"
          className="text-[10.5px] font-bold px-1.5 py-0.2 rounded-full bg-[#FFEBE6] text-[#BF2600]"
        >
          {counts.overdue}
        </span>
      );
    }

    return (
      <button
        key={v.id}
        onClick={() => {
          onSelectView(v.id);
          onCloseMobile?.();
        }}
        className={`relative w-full px-2.5 py-2 rounded-[6px] text-[13px] flex items-center justify-between gap-2 transition cursor-pointer ${
          active
            ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
            : 'text-[#42526E] font-medium hover:bg-[#EBECF0]/70 hover:text-[#172B4D]'
        }`}
      >
        {active && <span className="absolute left-0 top-1.5 bottom-1.5 w-[3px] rounded-r bg-[#2dbb99]" />}
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon size={15} className={active ? 'text-[#2dbb99]' : 'text-[#5E6C84]'} />
          <span className="truncate">{v.label}</span>
        </div>
        {badge}
      </button>
    );
  };

  const q = projectSearch.trim().toLowerCase();

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#091E42]/50 md:hidden"
          onClick={() => onCloseMobile?.()}
        />
      )}
      <aside
        className={`${
          mobileOpen
            ? 'fixed inset-y-0 left-0 z-50 w-72 flex shadow-2xl md:static md:w-64 md:shadow-none'
            : 'hidden md:flex w-64'
        } bg-[#FAFBFC] border-r border-[#DFE1E6] flex-col shrink-0 select-none overflow-hidden`}
      >
      {/* Active Project Header Card */}
      {activeProject && (
        <div className="p-3.5 border-b border-[#DFE1E6] shrink-0">
          <div className="bg-white border border-[#DFE1E6] rounded-[8px] p-2.5 shadow-[0_1px_2px_rgba(9,30,66,0.04)] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <span
                className="w-8 h-8 rounded-[6px] flex items-center justify-center text-white font-bold text-[11px] shrink-0 shadow-xs"
                style={{ backgroundColor: activeProject.avatar_color || '#2dbb99' }}
              >
                {activeProject.key.slice(0, 3)}
              </span>
              <div className="min-w-0">
                <div className="text-[13.5px] font-semibold text-[#172B4D] truncate">
                  {activeProject.name}
                </div>
                <div className="text-[11px] text-[#6B778C] capitalize flex items-center gap-1.5">
                  <span>{activeProject.type}</span>
                  <span>•</span>
                  <span className="font-mono">{activeProject.key}</span>
                </div>
              </div>
            </div>
            <button
              onClick={onToggleCollapse}
              className="p-1.5 rounded-[5px] hover:bg-[#F4F5F7] text-[#6B778C] hover:text-[#172B4D] cursor-pointer"
              title="Collapse sidebar"
            >
              <PanelLeftClose size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Scrollable Middle */}
      <div className="flex-1 overflow-y-auto">
        {/* Planning Views */}
        <div className="px-3 py-3 border-b border-[#DFE1E6]">
          <div className="px-2 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#6B778C]">
            Planning
          </div>
          <nav className="space-y-0.5">{PLANNING_VIEWS.map(renderViewButton)}</nav>
        </div>

        {/* Insights & Config */}
        <div className="px-3 py-3 border-b border-[#DFE1E6]">
          <div className="px-2 pb-1.5 text-[10.5px] font-bold uppercase tracking-wider text-[#6B778C]">
            Insights &amp; Settings
          </div>
          <nav className="space-y-0.5">{INSIGHTS_VIEWS.map(renderViewButton)}</nav>
        </div>

        {/* Teams & Projects Tree */}
        <div className="px-3 py-3">
          <div className="px-2 pb-2 flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-[#6B778C]">
              Teams &amp; Projects ({projects.length})
            </span>
            <div className="flex items-center gap-1">
              <button
                onClick={onOpenCreateProject}
                title="New Project"
                className="p-1 rounded-[4px] hover:bg-[#EBECF0] text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
              >
                <Plus size={14} />
              </button>
            </div>
          </div>

          {projects.length > 3 && (
            <div className="relative mb-2.5">
              <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
              <input
                type="text"
                value={projectSearch}
                onChange={(e) => setProjectSearch(e.target.value)}
                placeholder="Filter teams or projects..."
                className="w-full h-7 pl-7 pr-2 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px]"
              />
            </div>
          )}

          <div className="space-y-2 mt-1">
            {(() => {
              const assignedProjectIds = new Set(teams.flatMap((t) => t.project_ids || []));
              const unassignedProjects = projects.filter((p) => !assignedProjectIds.has(p.id));
              const groups = [
                ...teams.map((t) => ({
                  id: t.id,
                  name: t.name,
                  color: t.color || '#2dbb99',
                  projects: projects.filter((p) => (t.project_ids || []).includes(p.id)),
                })),
                ...(unassignedProjects.length > 0
                  ? [
                      {
                        id: '__unassigned__',
                        name: 'Unassigned Projects',
                        color: '#6B778C',
                        projects: unassignedProjects,
                      },
                    ]
                  : []),
              ];

              return groups.map((group) => {
                const groupProjects = group.projects.filter((p) => {
                  if (!q) return true;
                  return (
                    p.name.toLowerCase().includes(q) ||
                    p.key.toLowerCase().includes(q) ||
                    group.name.toLowerCase().includes(q)
                  );
                });
                if (q && groupProjects.length === 0) return null;
                const isOpen = q ? true : expandedTeams[group.id] !== false;

                return (
                  <div key={group.id}>
                    <button
                      onClick={() => toggleTeam(group.id)}
                      className="w-full px-2 py-1.5 rounded-[5px] hover:bg-[#EBECF0]/70 flex items-center justify-between gap-1.5 text-[12px] font-semibold text-[#42526E] cursor-pointer"
                    >
                      <span className="flex items-center gap-1.5 min-w-0">
                        {isOpen ? (
                          <ChevronDown size={13} className="text-[#6B778C] shrink-0" />
                        ) : (
                          <ChevronRight size={13} className="text-[#6B778C] shrink-0" />
                        )}
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: group.color }}
                        />
                        <span className="truncate">{group.name}</span>
                      </span>
                      <span className="text-[10.5px] font-medium text-[#6B778C] shrink-0">
                        {groupProjects.length}
                      </span>
                    </button>

                    {isOpen && (
                      <div className="ml-3 pl-2.5 border-l border-[#DFE1E6] mt-1 space-y-0.5">
                        {groupProjects.length === 0 ? (
                          <div className="px-2 py-1 text-[11px] text-[#97A0AF] italic">No projects</div>
                        ) : (
                          groupProjects.map((proj) => {
                            const isSelected = activeProject?.id === proj.id;
                            return (
                              <button
                                key={`${group.id}-${proj.id}`}
                                onClick={() => onSelectProject(proj)}
                                className={`w-full px-2 py-1.5 rounded-[5px] text-[12.5px] flex items-center justify-between gap-2 transition cursor-pointer ${
                                  isSelected
                                    ? 'bg-[#EBF9F5] text-[#2dbb99] font-semibold'
                                    : 'text-[#42526E] hover:bg-[#EBECF0]/70 hover:text-[#172B4D]'
                                }`}
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <span
                                    className="w-4 h-4 rounded-[3px] text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                                    style={{ backgroundColor: proj.avatar_color || '#2dbb99' }}
                                  >
                                    {proj.key.slice(0, 2)}
                                  </span>
                                  <span className="truncate">{proj.name}</span>
                                </div>
                                <span
                                  className={`font-mono text-[10px] px-1.5 py-0.2 rounded shrink-0 ${
                                    isSelected ? 'bg-[#E6F8F3] text-[#1E8A70]' : 'text-[#6B778C]'
                                  }`}
                                >
                                  {proj.key}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>

      {/* Subtle Keyboard Hints Footer */}
      <div className="px-4 py-2.5 border-t border-[#DFE1E6] bg-[#F4F5F7]/60 text-[11px] text-[#6B778C] flex items-center justify-between shrink-0">
        <span>
          <kbd className="px-1.5 py-0.5 bg-white border border-[#DFE1E6] rounded text-[10px] font-mono">/</kbd> Search
        </span>
        <span>
          <kbd className="px-1.5 py-0.5 bg-white border border-[#DFE1E6] rounded text-[10px] font-mono">c</kbd> Create task
        </span>
      </div>
    </aside>
    </>
  );
}
