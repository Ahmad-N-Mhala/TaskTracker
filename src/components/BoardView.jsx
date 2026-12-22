import React, { useMemo, useState } from 'react';
import { Calendar, Plus, CheckCircle2, GitBranch, MessageSquare, Clock, Search } from 'lucide-react';
import { STATUSES, getDueDateState, formatShortDate, formatMinutes, matchesIssueSearch } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar, LabelChip } from './Icons';
import JiraSelect from './JiraSelect';

export default function BoardView({
  project,
  issues,
  sprints,
  projectLabels = [],
  users,
  currentUser,
  onSelectIssue,
  onUpdateIssue,
  onQuickCreate,
  onCompleteSprint,
}) {
  const [filterText, setFilterText] = useState(
    () => new URLSearchParams(window.location.search).get('board_q') || ''
  );

  const handleFilterTextChange = (val) => {
    setFilterText(val);
    const url = new URL(window.location.href);
    if (val.trim()) url.searchParams.set('board_q', val);
    else url.searchParams.delete('board_q');
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };
  const [selectedAssignee, setSelectedAssignee] = useState(
    () => new URLSearchParams(window.location.search).get('board_assignee') || 'ALL'
  );
  const [onlyMyIssues, setOnlyMyIssues] = useState(
    () => new URLSearchParams(window.location.search).get('board_mine') === '1'
  );
  const [selectedPriority, setSelectedPriority] = useState(() => {
    const raw = new URLSearchParams(window.location.search).get('board_priority');
    return raw && raw !== 'ALL' ? raw.split(',').filter(Boolean) : [];
  });

  const syncBoardParam = (key, val) => {
    const url = new URL(window.location.href);
    if (!val || val === 'ALL' || (Array.isArray(val) && val.length === 0)) url.searchParams.delete(key);
    else url.searchParams.set(key, Array.isArray(val) ? val.join(',') : val);
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  };
  const [draggedIssueId, setDraggedIssueId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [quickAddCol, setQuickAddCol] = useState(null);
  const [quickTitle, setQuickTitle] = useState('');

  const activeSprint = useMemo(
    () => sprints.find((s) => s.project_id === project.id && s.status === 'active'),
    [sprints, project.id]
  );

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const boardIssues = useMemo(() => {
    return issues.filter((iss) => {
      if (project.type === 'scrum' && activeSprint) {
        if (iss.sprint_id !== activeSprint.id) return false;
      }
      if (filterText.trim() && !matchesIssueSearch(iss, filterText, userMap)) {
        return false;
      }
      if (onlyMyIssues && currentUser && iss.assignee_id !== currentUser.id) return false;
      if (selectedAssignee === 'UNASSIGNED' && iss.assignee_id !== null) return false;
      if (selectedAssignee !== 'ALL' && selectedAssignee !== 'UNASSIGNED' && iss.assignee_id !== selectedAssignee) {
        return false;
      }
      if (selectedPriority.length > 0 && !selectedPriority.includes(iss.priority)) return false;
      return true;
    });
  }, [issues, project.type, activeSprint, filterText, onlyMyIssues, currentUser, selectedAssignee, selectedPriority, userMap]);
  const labelColorMap = useMemo(
    () =>
      Object.fromEntries(
        projectLabels.filter((l) => l.project_id === project.id).map((l) => [l.name, l.color])
      ),
    [projectLabels, project.id]
  );

  const handleDrop = async (statusId) => {
    setDragOverCol(null);
    if (!draggedIssueId) return;
    if (statusId === 'PENDING_APPROVAL') {
      setDraggedIssueId(null);
      return;
    }
    const iss = issues.find((i) => i.id === draggedIssueId);
    setDraggedIssueId(null);
    if (iss && iss.status !== statusId) {
      await onUpdateIssue(iss.id, { status: statusId });
    }
  };

  const handleQuickSubmit = async (e, statusId) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;
    await onQuickCreate({
      project_id: project.id,
      status: statusId,
      title: quickTitle.trim(),
      sprint_id: project.type === 'scrum' && activeSprint ? activeSprint.id : null,
      type: 'task',
    });
    setQuickTitle('');
    setQuickAddCol(null);
  };

  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <div className="px-6 pt-5 pb-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">
            Projects / {project.name} / {project.type === 'scrum' && activeSprint ? activeSprint.name : 'Kanban Board'}
          </div>
          <div className="flex items-center gap-3">
            <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">
              {project.type === 'scrum' && activeSprint ? activeSprint.name : `${project.name} Board`}
            </h1>
            {activeSprint?.start_date && activeSprint?.end_date && (
              <span className="text-[12px] text-[#5E6C84] bg-[#F4F5F7] px-2 py-0.5 rounded">
                {formatShortDate(activeSprint.start_date)} – {formatShortDate(activeSprint.end_date)}
              </span>
            )}
          </div>
          {activeSprint?.goal && (
            <p className="text-[12.5px] text-[#5E6C84] mt-0.5">{activeSprint.goal}</p>
          )}
        </div>

        {project.type === 'scrum' && activeSprint && (
          <button
            onClick={() => onCompleteSprint(activeSprint)}
            className="px-3 py-1.5 rounded-[3px] text-[13px] font-medium bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#172B4D] border border-[#DFE1E6] flex items-center gap-1.5 cursor-pointer"
          >
            <CheckCircle2 size={14} className="text-[#00875A]" />
            Complete sprint
          </button>
        )}
      </div>

      {/* Filter Toolbar */}
      <div className="px-6 pb-4 flex flex-wrap items-center gap-3">
        <div className="relative w-52">
          <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
          <input
            type="text"
            value={filterText}
            onChange={(e) => handleFilterTextChange(e.target.value)}
            placeholder="Search task, user, description..."
            className="w-full h-8 pl-8 pr-2.5 text-[12.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#45CCA9] focus:outline-none"
          />
        </div>

        {/* Avatar Stack Filter */}
        <div className="flex items-center -space-x-1.5 pl-1">
          {users.map((u) => {
            const active = selectedAssignee === u.id;
            return (
              <button
                key={u.id}
                onClick={() => {
                  const next = active ? 'ALL' : u.id;
                  setSelectedAssignee(next);
                  syncBoardParam('board_assignee', next);
                }}
                title={`Filter by ${u.name}`}
                className={`rounded-full transition cursor-pointer ${
                  active ? 'ring-2 ring-[#2dbb99] z-10 scale-110' : 'hover:z-10 hover:scale-105'
                }`}
              >
                <UserAvatar user={u} size={28} />
              </button>
            );
          })}
        </div>

        <button
          onClick={() => {
            const next = !onlyMyIssues;
            setOnlyMyIssues(next);
            syncBoardParam('board_mine', next ? '1' : '');
          }}
          className={`h-8 px-2.5 rounded-[3px] text-[12.5px] font-medium transition cursor-pointer ${
            onlyMyIssues
              ? 'bg-[#E6F8F3] text-[#2dbb99]'
              : 'bg-[#F4F5F7] text-[#42526E] hover:bg-[#EBECF0]'
          }`}
        >
          Only my issues
        </button>

        <JiraSelect
          multiple
          value={selectedPriority}
          onChange={(val) => {
            setSelectedPriority(val);
            syncBoardParam('board_priority', val);
          }}
          placeholder="All priorities"
          className="h-8 px-2.5 text-[12.5px] bg-[#F4F5F7] border-transparent hover:bg-[#EBECF0] w-40"
          menuWidth={180}
          options={['highest', 'high', 'medium', 'low', 'lowest'].map((p) => ({
            value: p,
            label: p.charAt(0).toUpperCase() + p.slice(1),
            render: () => (
              <span className="flex items-center gap-1.5 capitalize">
                <PriorityIcon priority={p} size={14} />
                <span>{p}</span>
              </span>
            ),
          }))}
        />

        {(filterText || onlyMyIssues || selectedAssignee !== 'ALL' || selectedPriority.length > 0) && (
          <button
            onClick={() => {
              handleFilterTextChange('');
              setOnlyMyIssues(false);
              setSelectedAssignee('ALL');
              setSelectedPriority([]);
              const url = new URL(window.location.href);
              ['board_q', 'board_assignee', 'board_mine', 'board_priority'].forEach((k) =>
                url.searchParams.delete(k)
              );
              window.history.replaceState(window.history.state, '', url.pathname + url.search);
            }}
            className="text-[12px] text-[#2dbb99] hover:underline cursor-pointer"
          >
            Clear filters
          </button>
        )}
      </div>

      {/* Columns */}
      <div className="flex-1 px-6 pb-6 overflow-x-auto">
        <div className="grid grid-cols-4 gap-3 min-w-[920px] h-full items-start">
          {STATUSES.map((col) => {
            const colIssues = boardIssues.filter((i) => i.status === col.id);
            const isOver = dragOverCol === col.id;
            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragOverCol(col.id);
                }}
                onDragLeave={() => setDragOverCol(null)}
                onDrop={() => handleDrop(col.id)}
                className={`bg-[#F4F5F7]/90 rounded-[6px] p-2.5 flex flex-col min-h-[420px] transition ${
                  isOver ? 'ring-2 ring-[#45CCA9] bg-[#EBF9F5]' : ''
                }`}
              >
                {/* Column Header */}
                <div className="px-1.5 pb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${col.dot}`} />
                    <span className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                      {col.label}
                    </span>
                    <span className="text-[11px] font-semibold text-[#5E6C84] bg-[#DFE1E6] px-1.5 py-0.2 rounded-full">
                      {colIssues.length}
                    </span>
                  </div>
                </div>

                {/* Cards */}
                <div className="space-y-2.5 flex-1">
                  {colIssues.length === 0 ? (
                    <div className="h-24 rounded-[6px] border border-dashed border-[#DFE1E6] flex items-center justify-center text-[12px] text-[#97A0AF]">
                      Drop tasks here
                    </div>
                  ) : (
                    colIssues.map((iss) => {
                      const dueState = getDueDateState(iss.due_date, iss.status);
                      const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                      const isDragging = draggedIssueId === iss.id;
                      return (
                        <div
                          key={iss.id}
                          draggable
                          onDragStart={() => setDraggedIssueId(iss.id)}
                          onDragEnd={() => {
                            setDraggedIssueId(null);
                            setDragOverCol(null);
                          }}
                          onClick={() => onSelectIssue(iss.id)}
                          className={`bg-white rounded-[6px] p-3.5 shadow-[0_1px_2px_rgba(9,30,66,0.06)] border border-[#DFE1E6] hover:shadow-sm hover:border-[#A8E6D6] cursor-pointer transition-all group ${
                            isDragging ? 'opacity-50 scale-[0.98] ring-2 ring-[#45CCA9]' : ''
                          }`}
                        >
                        <div className="text-[13.5px] font-medium text-[#172B4D] leading-snug mb-2.5 group-hover:text-[#2dbb99]">
                          {iss.title}
                        </div>

                        {/* Labels + Due Date */}
                        {(iss.labels?.length > 0 || dueState) && (
                          <div className="flex flex-wrap items-center gap-1.5 mb-3">
                            {dueState && (
                              <span
                                className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded-full ${
                                  dueState.variant === 'overdue'
                                    ? 'bg-[#FFEBE6] text-[#BF2600] border border-[#FFBDAD]'
                                    : dueState.variant === 'soon'
                                    ? 'bg-[#FFFAE6] text-[#974F0C] border border-[#FFE380]'
                                    : dueState.variant === 'done'
                                    ? 'bg-[#E3FCEF] text-[#006644] border border-[#ABF5D1]'
                                    : 'bg-[#F4F5F7] text-[#42526E] border border-[#DFE1E6]'
                                }`}
                              >
                                <Calendar size={10} />
                                {dueState.label}
                              </span>
                            )}
                            {iss.labels?.slice(0, 2).map((lbl) => (
                              <LabelChip
                                key={lbl}
                                name={lbl}
                                color={labelColorMap[lbl] || '#42526E'}
                              />
                            ))}
                          </div>
                        )}

                        {/* Card Footer */}
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <div className="flex items-center gap-2 min-w-0">
                            <IssueTypeIcon type={iss.type} size={13} />
                            <span className="font-mono text-[11.5px] font-medium text-[#5E6C84]">
                              {iss.issue_key}
                            </span>
                            {iss.subtask_count > 0 && (
                              <span
                                title="Subtasks"
                                className="inline-flex items-center gap-0.5 text-[11px] text-[#5E6C84]"
                              >
                                <GitBranch size={11} />
                                {iss.subtask_done_count}/{iss.subtask_count}
                              </span>
                            )}
                            {iss.comment_count > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-[#5E6C84]">
                                <MessageSquare size={11} />
                                {iss.comment_count}
                              </span>
                            )}
                            {iss.total_logged_minutes > 0 && (
                              <span className="inline-flex items-center gap-0.5 text-[11px] text-[#5E6C84]">
                                <Clock size={11} />
                                {formatMinutes(iss.total_logged_minutes)}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1.5 shrink-0">
                            {iss.working_hours !== null && iss.working_hours !== undefined && (
                              <span
                                title="Working hours"
                                className="text-[11px] font-medium bg-[#EBF9F5] text-[#1E8A70] px-1.5 py-0.2 rounded"
                              >
                                {iss.working_hours}h
                              </span>
                            )}
                            {iss.story_points !== null && iss.story_points !== undefined && (
                              <span className="text-[11px] font-semibold bg-[#DFE1E6] text-[#172B4D] px-1.5 py-0.2 rounded-full">
                                {iss.story_points}
                              </span>
                            )}
                            <PriorityIcon priority={iss.priority} size={14} />
                            {(iss.participants || []).length > 0 && (
                              <div
                                className="flex items-center -space-x-1.5"
                                title={`Participated: ${iss.participants.map((p) => `${p.name}${p.working_hours != null ? ` (${p.working_hours}h)` : ''}`).join(', ')}`}
                              >
                                {iss.participants.slice(0, 3).map((p) => (
                                  <UserAvatar key={p.user_id} user={p} size={20} />
                                ))}
                                {iss.participants.length > 3 && (
                                  <span className="w-5 h-5 rounded-full bg-[#EBECF0] text-[#42526E] text-[9px] font-bold flex items-center justify-center ring-2 ring-white">
                                    +{iss.participants.length - 3}
                                  </span>
                                )}
                              </div>
                            )}
                            <UserAvatar user={assignee} size={22} />
                          </div>
                        </div>
                      </div>
                      );
                    })
                  )}
                </div>

                {/* Quick Create */}
                {quickAddCol === col.id ? (
                  <form onSubmit={(e) => handleQuickSubmit(e, col.id)} className="mt-2 bg-white p-2 rounded-[3px] border border-[#45CCA9] shadow-xs">
                    <input
                      type="text"
                      autoFocus
                      value={quickTitle}
                      onChange={(e) => setQuickTitle(e.target.value)}
                      placeholder="What needs to be done?"
                      className="w-full text-[13px] text-[#172B4D] focus:outline-none mb-2"
                    />
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setQuickAddCol(null);
                          setQuickTitle('');
                        }}
                        className="px-2 py-1 text-[12px] text-[#42526E] hover:bg-[#EBECF0] rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-1 text-[12px] font-semibold bg-[#2dbb99] text-white rounded cursor-pointer"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                ) : !col.systemOnly ? (
                  <button
                    onClick={() => {
                      setQuickAddCol(col.id);
                      setQuickTitle('');
                    }}
                    className="mt-2 w-full py-1.5 px-2 rounded-[3px] text-[12.5px] font-medium text-[#5E6C84] hover:bg-[#EBECF0] hover:text-[#172B4D] flex items-center gap-1.5 transition cursor-pointer"
                  >
                    <Plus size={14} />
                    Create issue
                  </button>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
