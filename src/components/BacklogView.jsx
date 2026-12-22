import React, { useMemo, useState } from 'react';
import { Calendar, ChevronDown, ChevronRight, Play, CheckCircle2, Plus } from 'lucide-react';
import { STATUS_MAP, formatShortDate, getDueDateState } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';

export default function BacklogView({
  project,
  issues,
  sprints,
  users,
  onSelectIssue,
  onUpdateIssue,
  onQuickCreate,
  onCreateSprint,
  onUpdateSprint,
}) {
  const [collapsed, setCollapsed] = useState({});
  const [quickTarget, setQuickTarget] = useState(null);
  const [quickTitle, setQuickTitle] = useState('');

  const projectSprints = useMemo(
    () => sprints.filter((s) => s.project_id === project.id && s.status !== 'closed'),
    [sprints, project.id]
  );

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);
  const topIssues = issues;

  const toggle = (key) => setCollapsed((p) => ({ ...p, [key]: !p[key] }));

  const handleQuickSubmit = async (e, sprintId) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onQuickCreate({
      project_id: project.id,
      sprint_id: sprintId || null,
      title: quickTitle.trim(),
      status: 'TODO',
      type: 'story',
    });
    setQuickTitle('');
    setQuickTarget(null);
  };

  const renderIssueRow = (iss) => {
    const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
    const due = getDueDateState(iss.due_date, iss.status);
    const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;

    return (
      <div
        key={iss.id}
        onClick={() => onSelectIssue(iss.id)}
        className="px-3 py-2 bg-white border-b border-[#EBECF0] last:border-b-0 hover:bg-[#FAFBFC] flex items-center justify-between gap-3 cursor-pointer"
      >
        <div className="flex items-center gap-2.5 min-w-0 flex-1">
          <IssueTypeIcon type={iss.type} size={13} />
          <span className="font-mono text-[12px] text-[#5E6C84] shrink-0 w-20">{iss.issue_key}</span>
          <span className="text-[13.5px] text-[#172B4D] truncate font-medium">{iss.title}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
          <div className="hidden sm:flex w-[126px] justify-end">
            {due && (
              <span
                className={`inline-flex items-center gap-1 text-[11px] px-1.5 py-0.5 rounded whitespace-nowrap ${
                  due.variant === 'overdue'
                    ? 'bg-[#FFEBE6] text-[#BF2600]'
                    : due.variant === 'soon'
                    ? 'bg-[#FFFAE6] text-[#974F0C]'
                    : 'bg-[#F4F5F7] text-[#42526E]'
                }`}
              >
                <Calendar size={10} />
                {due.label}
              </span>
            )}
          </div>

          {/* Sprint mover */}
          <JiraSelect
            value={iss.sprint_id || ''}
            onChange={(val) => onUpdateIssue(iss.id, { sprint_id: val || null })}
            className="h-7 px-2 text-[11.5px] bg-[#F4F5F7] w-36"
            menuWidth={200}
            options={[
              { value: '', label: 'Backlog' },
              ...projectSprints.map((s) => ({ value: s.id, label: s.name })),
            ]}
          />

          <span className={`w-[100px] text-center text-[10.5px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${st.bg} ${st.text}`}>
            {st.label}
          </span>

          <div className="w-8 flex justify-center">
            {iss.story_points !== null && iss.story_points !== undefined && (
              <span className="text-[11px] font-semibold bg-[#EBECF0] text-[#172B4D] px-1.5 py-0.2 rounded-full">
                {iss.story_points}
              </span>
            )}
          </div>

          <div className="w-5 flex justify-center">
            <PriorityIcon priority={iss.priority} size={14} />
          </div>
          <UserAvatar user={assignee} size={22} />
        </div>
      </div>
    );
  };

  const renderSection = (key, title, subtitle, list, sprint = null) => {
    const isCollapsed = !!collapsed[key];
    const totalPoints = list.reduce((acc, i) => acc + (i.story_points || 0), 0);

    return (
      <div key={key} className="bg-[#F4F5F7] rounded-[4px] border border-[#DFE1E6] overflow-hidden">
        <div className="px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <button
            onClick={() => toggle(key)}
            className="flex items-center gap-2 text-left cursor-pointer"
          >
            {isCollapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
            <span className="text-[13.5px] font-semibold text-[#172B4D]">{title}</span>
            <span className="text-[12px] text-[#5E6C84]">({list.length} issues)</span>
            {totalPoints > 0 && (
              <span className="text-[11px] font-semibold bg-[#DFE1E6] text-[#42526E] px-2 py-0.5 rounded-full">
                {totalPoints} pts
              </span>
            )}
            {subtitle && <span className="text-[12px] text-[#6B778C] hidden md:inline">• {subtitle}</span>}
          </button>

          <div className="flex items-center gap-2">
            {sprint && sprint.status === 'future' && (
              <button
                onClick={() => onUpdateSprint(sprint.id, { status: 'active' })}
                className="px-2.5 py-1 rounded-[3px] text-[12px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1 cursor-pointer"
              >
                <Play size={12} />
                Start sprint
              </button>
            )}
            {sprint && sprint.status === 'active' && (
              <span className="inline-flex items-center gap-1 text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[#E6F8F3] text-[#1E8A70]">
                <CheckCircle2 size={11} />
                Active
              </span>
            )}
            <button
              onClick={() => {
                setQuickTarget(key);
                setQuickTitle('');
              }}
              className="px-2 py-1 rounded-[3px] text-[12px] font-medium text-[#42526E] hover:bg-[#EBECF0] flex items-center gap-1 cursor-pointer"
            >
              <Plus size={13} />
              Create issue
            </button>
          </div>
        </div>

        {!isCollapsed && (
          <div className="border-t border-[#DFE1E6]">
            {list.length === 0 ? (
              <div className="bg-white py-5 text-center text-[12.5px] text-[#6B778C]">
                No issues in {title}. Move issues here or create a new one.
              </div>
            ) : (
              list.map(renderIssueRow)
            )}

            {quickTarget === key && (
              <form
                onSubmit={(e) => handleQuickSubmit(e, sprint?.id || null)}
                className="bg-white p-2.5 border-t border-[#45CCA9] flex items-center gap-2"
              >
                <input
                  type="text"
                  autoFocus
                  value={quickTitle}
                  onChange={(e) => setQuickTitle(e.target.value)}
                  placeholder={`Add issue to ${title}...`}
                  className="flex-1 text-[13px] px-2 py-1 border border-[#DFE1E6] rounded-[3px] focus:border-[#45CCA9] focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-3 py-1 text-[12px] font-semibold bg-[#2dbb99] text-white rounded cursor-pointer"
                >
                  Add
                </button>
                <button
                  type="button"
                  onClick={() => setQuickTarget(null)}
                  className="px-2.5 py-1 text-[12px] text-[#42526E] hover:bg-[#EBECF0] rounded cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    );
  };

  const backlogIssues = topIssues.filter((i) => !i.sprint_id);

  return (
    <div className="p-6 w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Projects / {project.name} / Backlog</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">Backlog & Sprints</h1>
        </div>
        <button
          onClick={() => onCreateSprint(project.id)}
          className="px-3.5 py-1.5 rounded-[5px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 shadow-xs transition cursor-pointer"
        >
          <Plus size={14} strokeWidth={2.5} />
          Create sprint
        </button>
      </div>

      <div className="space-y-4">
        {projectSprints.map((sp) => {
          const spIssues = topIssues.filter((i) => i.sprint_id === sp.id);
          const dateRange =
            sp.start_date && sp.end_date
              ? `${formatShortDate(sp.start_date)} – ${formatShortDate(sp.end_date)}`
              : sp.goal || '';
          return renderSection(sp.id, sp.name, dateRange, spIssues, sp);
        })}

        {renderSection('backlog', 'Backlog', 'Unscheduled work', backlogIssues, null)}
      </div>
    </div>
  );
}
