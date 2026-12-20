import React, { useState } from 'react';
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
} from 'lucide-react';

const PROJECT_VIEWS = [
  { id: 'board', label: 'Board', icon: Kanban },
  { id: 'backlog', label: 'Backlog', icon: ListTodo },
  { id: 'list', label: 'List', icon: Table2 },
  { id: 'timeline', label: 'Deadlines', icon: CalendarClock },
  { id: 'summary', label: 'Summary', icon: BarChart3 },
  { id: 'reports', label: 'Reports', icon: PieChart },
  { id: 'settings', label: 'Fields & Labels', icon: Settings },
];

export default function Sidebar({
  spaces,
  projects,
  activeProject,
  onSelectProject,
  activeView,
  onSelectView,
  onOpenCreateSpace,
  onOpenCreateProject,
  collapsed,
  onToggleCollapse,
}) {
  const [expandedSpaces, setExpandedSpaces] = useState(() =>
    Object.fromEntries(spaces.map((s) => [s.id, true]))
  );

  const toggleSpace = (spaceId) => {
    setExpandedSpaces((prev) => ({ ...prev, [spaceId]: !prev[spaceId] }));
  };

  if (collapsed) {
    return (
      <aside className="w-12 bg-[#F4F5F7] border-r border-[#DFE1E6] flex flex-col items-center py-3 gap-3 shrink-0">
        <button
          onClick={onToggleCollapse}
          className="p-1.5 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
          title="Expand sidebar"
        >
          <PanelLeftOpen size={16} />
        </button>
        {PROJECT_VIEWS.map((v) => {
          const Icon = v.icon;
          const active = activeView === v.id;
          return (
            <button
              key={v.id}
              onClick={() => onSelectView(v.id)}
              title={v.label}
              className={`p-2 rounded-[3px] transition cursor-pointer ${
                active ? 'bg-[#DEEBFF] text-[#0052CC]' : 'text-[#42526E] hover:bg-[#EBECF0]'
              }`}
            >
              <Icon size={16} />
            </button>
          );
        })}
      </aside>
    );
  }

  return (
    <aside className="w-60 bg-[#F4F5F7] border-r border-[#DFE1E6] flex flex-col shrink-0 select-none overflow-y-auto">
      {/* Active Project Header */}
      {activeProject && (
        <div className="px-4 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className="w-7 h-7 rounded-[4px] flex items-center justify-center text-white font-bold text-[11px] shrink-0"
              style={{ backgroundColor: activeProject.avatar_color || '#0052CC' }}
            >
              {activeProject.key.slice(0, 3)}
            </span>
            <div className="min-w-0">
              <div className="text-[13px] font-semibold text-[#172B4D] truncate">{activeProject.name}</div>
              <div className="text-[11px] text-[#6B778C] capitalize">{activeProject.type} project</div>
            </div>
          </div>
          <button
            onClick={onToggleCollapse}
            className="p-1 rounded hover:bg-[#EBECF0] text-[#6B778C] cursor-pointer"
            title="Collapse sidebar"
          >
            <PanelLeftClose size={15} />
          </button>
        </div>
      )}

      {/* Project Views */}
      <div className="px-2.5 py-3 border-b border-[#DFE1E6]">
        <div className="px-2 pb-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6B778C]">
          Planning
        </div>
        <nav className="space-y-0.5">
          {PROJECT_VIEWS.map((v) => {
            const Icon = v.icon;
            const active = activeView === v.id;
            return (
              <button
                key={v.id}
                onClick={() => onSelectView(v.id)}
                className={`w-full px-2.5 py-1.5 rounded-[3px] text-[13px] font-medium flex items-center gap-2.5 transition cursor-pointer ${
                  active
                    ? 'bg-[#E9F2FF] text-[#0052CC]'
                    : 'text-[#42526E] hover:bg-[#EBECF0]'
                }`}
              >
                <Icon size={15} className={active ? 'text-[#0052CC]' : 'text-[#5E6C84]'} />
                <span className="truncate">{v.label}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* Spaces & Projects Tree */}
      <div className="px-2.5 py-3 flex-1">
        <div className="px-2 pb-1.5 flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-[#6B778C]">
            Spaces & Projects
          </span>
          <div className="flex items-center gap-0.5">
            <button
              onClick={onOpenCreateSpace}
              title="New Space"
              className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
            >
              <Layers size={13} />
            </button>
            <button
              onClick={onOpenCreateProject}
              title="New Project"
              className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
            >
              <Plus size={14} />
            </button>
          </div>
        </div>

        <div className="space-y-2 mt-1">
          {spaces.map((space) => {
            const spaceProjects = projects.filter((p) => p.space_id === space.id);
            const isOpen = expandedSpaces[space.id] !== false;
            return (
              <div key={space.id}>
                <button
                  onClick={() => toggleSpace(space.id)}
                  className="w-full px-1.5 py-1 rounded-[3px] hover:bg-[#EBECF0] flex items-center gap-1.5 text-[12px] font-semibold text-[#42526E] cursor-pointer"
                >
                  {isOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: space.color || '#0052CC' }}
                  />
                  <span className="truncate">{space.name}</span>
                </button>

                {isOpen && (
                  <div className="ml-3 pl-2 border-l border-[#DFE1E6] mt-0.5 space-y-0.5">
                    {spaceProjects.length === 0 ? (
                      <div className="px-2 py-1 text-[11px] text-[#6B778C] italic">No projects</div>
                    ) : (
                      spaceProjects.map((proj) => {
                        const isSelected = activeProject?.id === proj.id;
                        return (
                          <button
                            key={proj.id}
                            onClick={() => onSelectProject(proj)}
                            className={`w-full px-2 py-1.5 rounded-[3px] text-[12.5px] flex items-center justify-between gap-2 transition cursor-pointer ${
                              isSelected
                                ? 'bg-[#DEEBFF] text-[#0052CC] font-semibold'
                                : 'text-[#42526E] hover:bg-[#EBECF0]'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <span
                                className="w-4 h-4 rounded-[3px] text-[9px] font-bold text-white flex items-center justify-center shrink-0"
                                style={{ backgroundColor: proj.avatar_color || '#0052CC' }}
                              >
                                {proj.key.slice(0, 2)}
                              </span>
                              <span className="truncate">{proj.name}</span>
                            </div>
                            <span className="font-mono text-[10px] text-[#6B778C] shrink-0">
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
          })}
        </div>
      </div>
    </aside>
  );
}
