import React, { useEffect, useState } from 'react';
import {
  X,
  Trash2,
  Plus,
  Clock,
  MessageSquare,
  History,
  CheckSquare,
  Square,
  Calendar,
  GitBranch,
  Copy,
  Check,
  ExternalLink,
  Link2,
  AlertCircle,
  ShieldCheck,
  Undo2,
} from 'lucide-react';
import { api } from '../api/client';
import {
  ISSUE_TYPES,
  PRIORITIES,
  STATUSES,
  STATUS_MAP,
  formatDateTime,
  formatMinutes,
  getDueDateState,
} from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar, LabelChip } from './Icons';
import CreateBranchModal from './CreateBranchModal';
import StatusDropdown from './StatusDropdown';
import JiraSelect from './JiraSelect';
import PageLoader from './PageLoader';

export default function IssueDetailModal({
  issueId,
  onClose,
  onSelectIssue,
  onSelectUser,
  allIssues = [],
  users,
  sprints,
  projectLabels = [],
  projectFields = [],
  currentUser,
  onIssueUpdated,
  onIssueDeleted,
}) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [editingTitle, setEditingTitle] = useState(false);
  const [titleDraft, setTitleDraft] = useState('');
  const [editingDesc, setEditingDesc] = useState(false);
  const [descDraft, setDescDraft] = useState('');
  const [activeTab, setActiveTab] = useState('comments');
  const [commentBody, setCommentBody] = useState('');
  const [workTime, setWorkTime] = useState('');
  const [workDesc, setWorkDesc] = useState('');
  const [workError, setWorkError] = useState('');
  const [patchError, setPatchError] = useState('');
  const [approvalBusy, setApprovalBusy] = useState(false);
  const [showReturnBox, setShowReturnBox] = useState(false);
  const [returnReasonDraft, setReturnReasonDraft] = useState('');
  const [subtaskTitle, setSubtaskTitle] = useState('');
  const [newLabel, setNewLabel] = useState('');
  const [showCreateBranch, setShowCreateBranch] = useState(false);
  const [copiedBranchId, setCopiedBranchId] = useState(null);
  const [copiedLink, setCopiedLink] = useState(false);

  const load = async () => {
    if (!issueId) return;
    setLoading(true);
    setPatchError('');
    try {
      const res = await api.getIssue(issueId);
      setData(res);
      setTitleDraft(res.issue.title);
      setDescDraft(res.issue.description || '');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [issueId]);

  useEffect(() => {
    if (!issueId) return;
    const onKey = (e) => {
      if (e.key === 'Escape' && !showCreateBranch) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [issueId, showCreateBranch, onClose]);

  if (!issueId) return null;

  const patch = async (fields) => {
    setPatchError('');
    try {
      const updated = await api.updateIssue(issueId, {
        ...fields,
        actor_id: currentUser?.id || 'u_ahmad',
      });
      await load();
      onIssueUpdated?.(updated);
    } catch (err) {
      setPatchError(err.message || 'Failed to update task');
    }
  };

  const handleSaveTitle = async () => {
    setEditingTitle(false);
    if (titleDraft.trim() && titleDraft.trim() !== data.issue.title) {
      await patch({ title: titleDraft.trim() });
    }
  };

  const handleSaveDesc = async () => {
    setEditingDesc(false);
    if (descDraft !== (data.issue.description || '')) {
      await patch({ description: descDraft });
    }
  };

  const handleAddComment = async (e) => {
    e.preventDefault();
    if (!commentBody.trim()) return;
    await api.addComment(issueId, {
      author_id: currentUser?.id || 'u_ahmad',
      body: commentBody.trim(),
    });
    setCommentBody('');
    await load();
    onIssueUpdated?.();
  };

  const handleAddWorklog = async (e) => {
    e.preventDefault();
    setWorkError('');
    try {
      await api.addWorklog(issueId, {
        author_id: currentUser?.id || 'u_ahmad',
        time_spent: workTime,
        description: workDesc,
      });
      setWorkTime('');
      setWorkDesc('');
      await load();
      onIssueUpdated?.();
    } catch (err) {
      setWorkError(err.message);
    }
  };

  const handleAddSubtask = async (e) => {
    e.preventDefault();
    if (!subtaskTitle.trim() || !data) return;
    await api.createIssue({
      project_id: data.issue.project_id,
      parent_id: data.issue.id,
      sprint_id: data.issue.sprint_id,
      type: 'subtask',
      title: subtaskTitle.trim(),
      status: 'TODO',
      reporter_id: currentUser?.id || 'u_ahmad',
      actor_id: currentUser?.id || 'u_ahmad',
    });
    setSubtaskTitle('');
    await load();
    onIssueUpdated?.();
  };

  const handleToggleSubtask = async (sub) => {
    setPatchError('');
    try {
      await api.updateIssue(sub.id, {
        status: sub.status === 'DONE' ? 'TODO' : 'DONE',
        actor_id: currentUser?.id || 'u_ahmad',
      });
      await load();
      onIssueUpdated?.();
    } catch (err) {
      setPatchError(err.message || 'Failed to update subtask');
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(`Move ${data?.issue?.issue_key} to Deleted Tasks? A Super Admin can restore it later.`)) return;
    await api.deleteIssue(issueId);
    onIssueDeleted?.(issueId);
    onClose();
  };

  const issue = data?.issue;
  const userMap = Object.fromEntries((users || []).map((u) => [u.id, u]));
  const projectSprints = issue
    ? sprints.filter((s) => s.project_id === issue.project_id && s.status !== 'closed')
    : [];
  const availableLabels = issue ? projectLabels.filter((l) => l.project_id === issue.project_id) : [];
  const availableFields = issue ? projectFields.filter((f) => f.project_id === issue.project_id) : [];
  const totalLogged = (data?.worklogs || []).reduce((sum, w) => sum + w.time_spent_minutes, 0);
  const dueState = issue ? getDueDateState(issue.due_date, issue.status) : null;
  const st = issue ? STATUS_MAP[issue.status] || STATUS_MAP.TODO : STATUS_MAP.TODO;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#091E42]/55 flex items-start justify-center pt-8 pb-8 px-4 overflow-y-auto"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-5xl rounded-[4px] shadow-2xl border border-[#DFE1E6] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {loading || !issue ? (
          <PageLoader compact label="Loading issue details..." />
        ) : (
          <>
            {/* Top Bar */}
            <div className="px-6 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between gap-4 bg-[#FAFBFC]">
              <div className="flex items-center gap-2 text-[13px] text-[#5E6C84] min-w-0">
                <span className="truncate hidden sm:inline">{issue.space_name}</span>
                <span className="hidden sm:inline">/</span>
                <span className="truncate">{issue.project_name}</span>
                <span>/</span>
                {issue.parent_id && (() => {
                  const parentIss = allIssues.find((i) => i.id === issue.parent_id);
                  return parentIss ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onSelectIssue?.(parentIss.id)}
                        className="font-mono text-[12px] font-semibold text-[#2dbb99] hover:underline shrink-0 cursor-pointer"
                        title={`Back to parent ${parentIss.issue_key}`}
                      >
                        {parentIss.issue_key}
                      </button>
                      <span>/</span>
                    </>
                  ) : null;
                })()}
                <div className="flex items-center gap-1.5">
                  <JiraSelect
                    value={issue.type}
                    onChange={(val) => patch({ type: val })}
                    menuWidth={180}
                    className="h-7 px-2 text-[12.5px] font-mono font-semibold border-transparent bg-transparent hover:bg-[#EBECF0]"
                    renderTrigger={() => (
                      <span className="flex items-center gap-1.5">
                        <IssueTypeIcon type={issue.type} size={13} />
                        <span>{issue.issue_key}</span>
                      </span>
                    )}
                    options={ISSUE_TYPES.map((t) => ({
                      value: t.id,
                      label: t.label,
                      render: () => (
                        <span className="flex items-center gap-2">
                          <IssueTypeIcon type={t.id} size={13} />
                          <span>{t.label}</span>
                        </span>
                      ),
                    }))}
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  onClick={() => {
                    const url = `${window.location.origin}/browse/${issue.issue_key}`;
                    navigator.clipboard?.writeText(url);
                    setCopiedLink(true);
                    setTimeout(() => setCopiedLink(false), 1800);
                  }}
                  title={`Copy link (/browse/${issue.issue_key})`}
                  className="px-2.5 py-1 rounded-[4px] hover:bg-[#EBECF0] text-[#42526E] text-[12px] font-medium flex items-center gap-1.5 transition cursor-pointer"
                >
                  {copiedLink ? <Check size={14} className="text-[#00875A]" /> : <Link2 size={14} />}
                  <span>{copiedLink ? 'Copied!' : 'Copy link'}</span>
                </button>
                <button
                  onClick={handleDelete}
                  title="Delete issue"
                  className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] transition cursor-pointer"
                >
                  <Trash2 size={16} />
                </button>
                <button
                  onClick={onClose}
                  title="Close"
                  className="p-1.5 rounded hover:bg-[#EBECF0] text-[#42526E] transition cursor-pointer"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Body */}
            {issue.status === 'PENDING_APPROVAL' &&
              ['super_admin', 'director', 'vertical_lead'].includes(currentUser?.system_role) && (
                <div className="px-6 py-3 bg-[#FFFAE6] border-b border-[#FF991F]/40 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2 text-[13px] text-[#974F0C] font-medium">
                      <ShieldCheck size={16} className="shrink-0" />
                      <span>This task is awaiting Vertical Lead approval before final completion.</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={async () => {
                          setApprovalBusy(true);
                          setPatchError('');
                          try {
                            const updated = await api.approveIssue(issue.id);
                            await load();
                            onIssueUpdated?.(updated);
                          } catch (err) {
                            setPatchError(err.message || 'Failed to approve task');
                          } finally {
                            setApprovalBusy(false);
                          }
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#00875A] hover:bg-[#006644] text-white flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Check size={13} />
                        Confirm Completion
                      </button>
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={() => {
                          setShowReturnBox((v) => !v);
                          setReturnReasonDraft('');
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#FFEBE6] text-[#BF2600] border border-[#FF8F73]/60 flex items-center gap-1 cursor-pointer disabled:opacity-60"
                      >
                        <Undo2 size={13} />
                        Return to User
                      </button>
                    </div>
                  </div>
                  {showReturnBox && (
                    <div className="flex flex-wrap items-center gap-2">
                      <input
                        type="text"
                        value={returnReasonDraft}
                        onChange={(e) => setReturnReasonDraft(e.target.value)}
                        placeholder="Optional reason for returning..."
                        className="flex-1 min-w-[200px] h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[4px]"
                      />
                      <button
                        type="button"
                        disabled={approvalBusy}
                        onClick={async () => {
                          setApprovalBusy(true);
                          setPatchError('');
                          try {
                            const updated = await api.returnIssue(issue.id, returnReasonDraft);
                            setShowReturnBox(false);
                            setReturnReasonDraft('');
                            await load();
                            onIssueUpdated?.(updated);
                          } catch (err) {
                            setPatchError(err.message || 'Failed to return task');
                          } finally {
                            setApprovalBusy(false);
                          }
                        }}
                        className="px-3 py-1 rounded-[4px] text-[12px] font-semibold bg-[#DE350B] text-white cursor-pointer disabled:opacity-60"
                      >
                        Send Back
                      </button>
                    </div>
                  )}
                </div>
              )}
            {issue.return_reason && issue.status !== 'DONE' && (
              <div className="px-6 py-2.5 bg-[#FFEBE6]/60 border-b border-[#FF8F73]/40 text-[#BF2600] text-[12.5px] flex items-center gap-2">
                <Undo2 size={14} className="shrink-0" />
                <span>
                  <strong>Returned by Lead:</strong> {issue.return_reason}
                </span>
              </div>
            )}
            {patchError && (
              <div
                role="alert"
                className="px-6 py-3 bg-[#FFEBE6] border-b border-[#FF8F73] text-[#BF2600] text-[13px] font-medium flex items-center justify-between gap-3"
              >
                <div className="flex items-center gap-2">
                  <AlertCircle size={16} className="text-[#DE350B] shrink-0" />
                  <span>{patchError}</span>
                </div>
                <button
                  type="button"
                  onClick={() => setPatchError('')}
                  className="text-[#BF2600] hover:underline text-[12px] font-semibold cursor-pointer shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            <div className="grid grid-cols-1 lg:grid-cols-12">
              {/* Left Column */}
              <div className="lg:col-span-7 p-6 space-y-6 border-b lg:border-b-0 lg:border-r border-[#DFE1E6]">
                {/* Title */}
                {editingTitle ? (
                  <div className="space-y-2">
                    <input
                      type="text"
                      autoFocus
                      value={titleDraft}
                      onChange={(e) => setTitleDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTitle();
                        if (e.key === 'Escape') setEditingTitle(false);
                      }}
                      className="w-full text-[20px] font-semibold text-[#172B4D] px-2.5 py-1.5 border border-[#45CCA9] rounded-[3px] focus:outline-none"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={handleSaveTitle}
                        className="px-3 py-1 bg-[#2dbb99] text-white text-[12px] font-semibold rounded cursor-pointer"
                      >
                        Save
                      </button>
                      <button
                        onClick={() => {
                          setTitleDraft(issue.title);
                          setEditingTitle(false);
                        }}
                        className="px-3 py-1 text-[12px] text-[#42526E] hover:bg-[#EBECF0] rounded cursor-pointer"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <h2
                    onClick={() => setEditingTitle(true)}
                    className="text-[20px] font-semibold text-[#172B4D] leading-snug hover:bg-[#F4F5F7] rounded px-1.5 py-1 -mx-1.5 cursor-text"
                  >
                    {issue.title}
                  </h2>
                )}

                {/* Description */}
                <div>
                  <h4 className="text-[13px] font-semibold text-[#172B4D] mb-1.5">Description</h4>
                  {editingDesc ? (
                    <div className="space-y-2">
                      <textarea
                        rows={5}
                        autoFocus
                        value={descDraft}
                        onChange={(e) => setDescDraft(e.target.value)}
                        className="w-full p-2.5 text-[13.5px] border border-[#45CCA9] rounded-[3px] focus:outline-none"
                        placeholder="Add a description..."
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={handleSaveDesc}
                          className="px-3 py-1 bg-[#2dbb99] text-white text-[12px] font-semibold rounded cursor-pointer"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => {
                            setDescDraft(issue.description || '');
                            setEditingDesc(false);
                          }}
                          className="px-3 py-1 text-[12px] text-[#42526E] hover:bg-[#EBECF0] rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => setEditingDesc(true)}
                      className="text-[13.5px] text-[#172B4D] whitespace-pre-wrap rounded-[3px] p-2 -mx-2 hover:bg-[#F4F5F7] cursor-text min-h-[56px]"
                    >
                      {issue.description ? (
                        issue.description
                      ) : (
                        <span className="text-[#6B778C]">Click to add a description...</span>
                      )}
                    </div>
                  )}
                </div>

                {/* Subtasks */}
                {issue.type !== 'subtask' && (
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h4 className="text-[13px] font-semibold text-[#172B4D]">
                        Subtasks ({data.subtasks.filter((s) => s.status === 'DONE').length}/{data.subtasks.length})
                      </h4>
                    </div>
                    <div className="space-y-1.5 mb-2">
                      {data.subtasks.map((sub) => {
                        const subStatus = STATUS_MAP[sub.status] || STATUS_MAP.TODO;
                        const subAssignee = sub.assignee_id ? userMap[sub.assignee_id] : null;
                        return (
                          <div
                            key={sub.id}
                            className="flex items-center justify-between gap-2 px-2.5 py-1.5 bg-[#FAFBFC] hover:bg-[#F4F5F7] border border-[#DFE1E6] rounded-[4px] transition"
                          >
                            <div className="flex items-center gap-2 min-w-0 flex-1">
                              <button
                                type="button"
                                onClick={() => handleToggleSubtask(sub)}
                                title={sub.status === 'DONE' ? 'Mark To Do' : 'Mark Done'}
                                className="shrink-0 cursor-pointer"
                              >
                                {sub.status === 'DONE' ? (
                                  <CheckSquare size={15} className="text-[#00875A]" />
                                ) : (
                                  <Square size={15} className="text-[#6B778C]" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => onSelectIssue?.(sub.id)}
                                className="flex items-center gap-2 text-left min-w-0 flex-1 cursor-pointer group"
                              >
                                <IssueTypeIcon type="subtask" size={14} />
                                <span className="font-mono text-[11.5px] font-medium text-[#5E6C84] group-hover:text-[#2dbb99] shrink-0">
                                  {sub.issue_key}
                                </span>
                                <span
                                  className={`text-[13px] truncate group-hover:text-[#2dbb99] ${
                                    sub.status === 'DONE' ? 'line-through text-[#6B778C]' : 'text-[#172B4D]'
                                  }`}
                                >
                                  {sub.title}
                                </span>
                              </button>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              <PriorityIcon priority={sub.priority} size={13} />
                              <span className={`px-1.5 py-0.5 rounded-[3px] text-[10px] font-bold uppercase ${subStatus.badge}`}>
                                {subStatus.label}
                              </span>
                              <UserAvatar user={subAssignee} size={20} />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <form onSubmit={handleAddSubtask} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={subtaskTitle}
                        onChange={(e) => setSubtaskTitle(e.target.value)}
                        placeholder="Add a subtask..."
                        className="flex-1 h-8 px-2.5 text-[12.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#45CCA9] focus:outline-none"
                      />
                      <button
                        type="submit"
                        className="h-8 px-2.5 bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#42526E] text-[12px] font-medium rounded-[3px] border border-[#DFE1E6] flex items-center gap-1 cursor-pointer"
                      >
                        <Plus size={13} /> Add
                      </button>
                    </form>
                  </div>
                )}

                {/* Activity Tabs: Comments, History, Worklog */}
                <div>
                  <div className="flex items-center gap-1 border-b border-[#DFE1E6] mb-4">
                    <button
                      onClick={() => setActiveTab('comments')}
                      className={`px-3 py-2 text-[13px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'comments'
                          ? 'border-[#2dbb99] text-[#2dbb99]'
                          : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
                      }`}
                    >
                      <MessageSquare size={14} />
                      Comments ({data.comments.length})
                    </button>
                    <button
                      onClick={() => setActiveTab('history')}
                      className={`px-3 py-2 text-[13px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'history'
                          ? 'border-[#2dbb99] text-[#2dbb99]'
                          : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
                      }`}
                    >
                      <History size={14} />
                      History ({data.activity.length})
                    </button>
                    <button
                      onClick={() => setActiveTab('worklog')}
                      className={`px-3 py-2 text-[13px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
                        activeTab === 'worklog'
                          ? 'border-[#2dbb99] text-[#2dbb99]'
                          : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
                      }`}
                    >
                      <Clock size={14} />
                      Work log ({formatMinutes(totalLogged)})
                    </button>
                  </div>

                  {activeTab === 'comments' && (
                    <div className="space-y-4">
                      <form onSubmit={handleAddComment} className="flex items-start gap-2.5">
                        <UserAvatar user={currentUser} size={28} />
                        <div className="flex-1 space-y-2">
                          <textarea
                            rows={2}
                            value={commentBody}
                            onChange={(e) => setCommentBody(e.target.value)}
                            placeholder="Add a comment..."
                            className="w-full p-2.5 text-[13px] border border-[#DFE1E6] rounded-[3px] focus:border-[#45CCA9] focus:outline-none"
                          />
                          {commentBody.trim() && (
                            <button
                              type="submit"
                              className="px-3 py-1 bg-[#2dbb99] hover:bg-[#1E8A70] text-white text-[12.5px] font-semibold rounded-[3px] cursor-pointer"
                            >
                              Save
                            </button>
                          )}
                        </div>
                      </form>

                      <div className="space-y-3">
                        {data.comments.map((c) => (
                          <div key={c.id} className="flex items-start gap-2.5">
                            <button
                              type="button"
                              onClick={() => c.author_id && onSelectUser?.(c.author_id)}
                              className="shrink-0 cursor-pointer hover:opacity-85"
                              title={`View ${c.author_name}'s profile`}
                            >
                              <UserAvatar
                                user={{
                                  name: c.author_name,
                                  initials: c.author_initials,
                                  avatar_color: c.author_color,
                                }}
                                size={28}
                              />
                            </button>
                            <div className="flex-1 bg-[#FAFBFC] border border-[#EBECF0] rounded-[4px] px-3 py-2">
                              <div className="flex items-center justify-between gap-2 mb-1">
                                <button
                                  type="button"
                                  onClick={() => c.author_id && onSelectUser?.(c.author_id)}
                                  className="text-[12.5px] font-semibold text-[#172B4D] hover:text-[#2dbb99] hover:underline cursor-pointer"
                                >
                                  {c.author_name}
                                </button>
                                <span className="text-[11px] text-[#6B778C]">
                                  {formatDateTime(c.created_at)}
                                </span>
                              </div>
                              <p className="text-[13px] text-[#172B4D] whitespace-pre-wrap">{c.body}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activeTab === 'history' && (
                    <div className="space-y-2.5 max-h-72 overflow-y-auto">
                      {data.activity.map((log) => (
                        <div key={log.id} className="flex items-start gap-2.5 text-[12.5px] py-1">
                          <button
                            type="button"
                            onClick={() => log.actor_id && onSelectUser?.(log.actor_id)}
                            className="shrink-0 cursor-pointer hover:opacity-85"
                            title={log.actor_name ? `View ${log.actor_name}'s profile` : undefined}
                          >
                            <UserAvatar
                              user={
                                log.actor_name
                                  ? {
                                      name: log.actor_name,
                                      initials: log.actor_initials,
                                      avatar_color: log.actor_color,
                                    }
                                  : null
                              }
                              size={22}
                            />
                          </button>
                          <div>
                            <button
                              type="button"
                              onClick={() => log.actor_id && onSelectUser?.(log.actor_id)}
                              className="font-semibold text-[#172B4D] hover:text-[#2dbb99] hover:underline cursor-pointer"
                            >
                              {log.actor_name || 'Someone'}
                            </button>{' '}
                            {log.action === 'created' && 'created this issue'}
                            {log.action === 'updated' && (
                              <>
                                updated <span className="font-medium">{log.field?.replace('_id', '')}</span>{' '}
                                from <span className="line-through text-[#6B778C]">{log.old_value}</span> to{' '}
                                <span className="font-semibold">{log.new_value}</span>
                              </>
                            )}
                            {log.action === 'commented' && 'added a comment'}
                            {log.action === 'logged_work' && (
                              <>
                                logged <span className="font-semibold">{log.new_value}</span> of work
                              </>
                            )}
                            {log.action === 'created_branch' && (
                              <>
                                created GitHub branch{' '}
                                <span className="font-mono font-semibold text-[#2dbb99]">{log.new_value}</span> from{' '}
                                <span className="font-mono">{log.old_value}</span>
                              </>
                            )}
                            <div className="text-[11px] text-[#6B778C]">{formatDateTime(log.created_at)}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {activeTab === 'worklog' && (
                    <div className="space-y-4">
                      <form onSubmit={handleAddWorklog} className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] p-3 space-y-2.5">
                        <div className="text-[12px] font-semibold text-[#42526E]">Log Time Spent</div>
                        {workError && <div className="text-[12px] text-[#BF2600]">{workError}</div>}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                          <input
                            type="text"
                            value={workTime}
                            onChange={(e) => setWorkTime(e.target.value)}
                            placeholder="e.g. 2h 30m, 45m"
                            className="h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[3px]"
                          />
                          <input
                            type="text"
                            value={workDesc}
                            onChange={(e) => setWorkDesc(e.target.value)}
                            placeholder="Work description..."
                            className="sm:col-span-2 h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[3px]"
                          />
                        </div>
                        <button
                          type="submit"
                          className="px-3 py-1 bg-[#2dbb99] hover:bg-[#1E8A70] text-white text-[12px] font-semibold rounded-[3px] cursor-pointer"
                        >
                          Log work
                        </button>
                      </form>

                      <div className="space-y-2">
                        {data.worklogs.map((w) => (
                          <div
                            key={w.id}
                            className="flex items-center justify-between gap-3 px-3 py-2 border border-[#EBECF0] rounded-[3px]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <button
                                type="button"
                                onClick={() => w.author_id && onSelectUser?.(w.author_id)}
                                className="shrink-0 cursor-pointer hover:opacity-85"
                                title={`View ${w.author_name}'s profile`}
                              >
                                <UserAvatar
                                  user={{
                                    name: w.author_name,
                                    initials: w.author_initials,
                                    avatar_color: w.author_color,
                                  }}
                                  size={22}
                                />
                              </button>
                              <div className="min-w-0">
                                <div className="text-[12.5px] text-[#172B4D]">
                                  <button
                                    type="button"
                                    onClick={() => w.author_id && onSelectUser?.(w.author_id)}
                                    className="font-semibold hover:text-[#2dbb99] hover:underline cursor-pointer"
                                  >
                                    {w.author_name}
                                  </button>{' '}
                                  logged{' '}
                                  <span className="font-semibold text-[#2dbb99]">{w.time_spent_display}</span>
                                </div>
                                {w.description && (
                                  <div className="text-[12px] text-[#5E6C84] truncate">{w.description}</div>
                                )}
                              </div>
                            </div>
                            <span className="text-[11px] text-[#6B778C] shrink-0">
                              {formatDateTime(w.created_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Details */}
              <div className="lg:col-span-5 p-6 bg-[#FAFBFC] space-y-4">
                {/* Status */}
                <div>
                  <label className="block text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] mb-1.5">
                    Status
                  </label>
                  <StatusDropdown
                    size="md"
                    value={issue.status}
                    onChange={(nextStatus) => patch({ status: nextStatus })}
                  />
                  {patchError && patchError.toLowerCase().includes('working hours') && (
                    <div className="mt-1.5 text-[12px] font-medium text-[#BF2600] flex items-center gap-1.5">
                      <AlertCircle size={13} className="shrink-0" />
                      <span>{patchError}</span>
                    </div>
                  )}
                </div>

                <div className="border border-[#DFE1E6] rounded-[4px] bg-white divide-y divide-[#EBECF0]">
                  {/* Assignee */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Assignee</span>
                    <div className="flex items-center gap-2">
                      <JiraSelect
                        value={issue.assignee_id || ''}
                        onChange={(val) => patch({ assignee_id: val || null })}
                        searchable
                        align="right"
                        menuWidth={230}
                        className="h-8 px-2 text-[13px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-44"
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
                      {currentUser && issue.assignee_id !== currentUser.id && (
                        <button
                          onClick={() => patch({ assignee_id: currentUser.id })}
                          className="text-[11px] text-[#2dbb99] hover:underline cursor-pointer"
                        >
                          Me
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Participated (Multiple assignees with per-user working hours) */}
                  <div className="p-3 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[12.5px] font-semibold text-[#5E6C84]">
                        Participated ({(issue.participants || []).length})
                      </span>
                      <div className="w-44">
                        <JiraSelect
                          value=""
                          searchable
                          align="right"
                          placeholder="+ Add..."
                          menuWidth={230}
                          className="h-7 px-2 text-[12px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-full"
                          onChange={(uid) => {
                            if (!uid) return;
                            const cur = issue.participants || [];
                            if (cur.some((p) => p.user_id === uid)) return;
                            const next = [
                              ...cur.map((p) => ({ user_id: p.user_id, working_hours: p.working_hours })),
                              { user_id: uid, working_hours: issue.working_hours ?? null },
                            ];
                            patch({ participants: next });
                          }}
                          options={users
                            .filter((u) => !(issue.participants || []).some((p) => p.user_id === u.id))
                            .map((u) => ({
                              value: u.id,
                              label: u.name,
                              render: () => (
                                <span className="flex items-center gap-2 truncate">
                                  <UserAvatar user={u} size={18} />
                                  <span className="truncate">{u.name}</span>
                                </span>
                              ),
                            }))}
                        />
                      </div>
                    </div>

                    {(issue.participants || []).length > 0 && (
                      <div className="space-y-1.5">
                        {(issue.participants || []).map((p) => (
                          <div
                            key={p.user_id}
                            className="flex items-center justify-between gap-2 px-2 py-1 rounded-[4px] bg-[#FAFBFC] border border-[#EBECF0]"
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <UserAvatar user={p} size={20} />
                              <span className="text-[12px] font-medium text-[#172B4D] truncate">{p.name}</span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <input
                                type="number"
                                min="0"
                                step="0.5"
                                defaultValue={p.working_hours ?? ''}
                                key={`${p.user_id}-${p.working_hours}`}
                                onBlur={(e) => {
                                  const raw = e.target.value;
                                  const nextWh = raw === '' ? null : Number(raw);
                                  if (nextWh === (p.working_hours ?? null)) return;
                                  const next = (issue.participants || []).map((item) => ({
                                    user_id: item.user_id,
                                    working_hours: item.user_id === p.user_id ? nextWh : item.working_hours,
                                  }));
                                  patch({ participants: next });
                                }}
                                placeholder="0"
                                title="Participant working hours"
                                className="w-16 h-6 px-1.5 text-[11.5px] bg-white border border-[#DFE1E6] rounded-[3px] text-right focus:border-[#2dbb99] focus:outline-none"
                              />
                              <span className="text-[11px] text-[#6B778C]">h</span>
                              <button
                                type="button"
                                onClick={() => {
                                  const next = (issue.participants || [])
                                    .filter((item) => item.user_id !== p.user_id)
                                    .map((item) => ({
                                      user_id: item.user_id,
                                      working_hours: item.working_hours,
                                    }));
                                  patch({ participants: next });
                                }}
                                className="p-0.5 rounded hover:bg-[#FFEBE6] text-[#6B778C] hover:text-[#BF2600] cursor-pointer"
                                title="Remove participant"
                              >
                                <X size={12} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Reporter */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Reporter</span>
                    <JiraSelect
                      value={issue.reporter_id || ''}
                      onChange={(val) => patch({ reporter_id: val || null })}
                      searchable
                      align="right"
                      menuWidth={230}
                      className="h-8 px-2 text-[13px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-44"
                      options={users.map((u) => ({
                        value: u.id,
                        label: u.name,
                        render: () => (
                          <span className="flex items-center gap-2 truncate">
                            <UserAvatar user={u} size={20} />
                            <span className="truncate">{u.name}</span>
                          </span>
                        ),
                      }))}
                    />
                  </div>

                  {/* Priority */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Priority</span>
                    <JiraSelect
                      value={issue.priority}
                      onChange={(val) => patch({ priority: val })}
                      align="right"
                      menuWidth={170}
                      className="h-8 px-2 text-[13px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-36"
                      options={PRIORITIES.map((p) => ({
                        value: p.id,
                        label: p.label,
                        render: () => (
                          <span className="flex items-center gap-1.5">
                            <PriorityIcon priority={p.id} size={15} />
                            <span>{p.label}</span>
                          </span>
                        ),
                      }))}
                    />
                  </div>

                  {/* Deadline / Due Date */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84] flex items-center gap-1">
                      <Calendar size={13} />
                      Deadline
                    </span>
                    <div className="flex items-center gap-2">
                      {dueState?.variant === 'overdue' && (
                        <span className="text-[10.5px] font-bold px-1.5 py-0.5 rounded bg-[#FFEBE6] text-[#BF2600]">
                          OVERDUE
                        </span>
                      )}
                      <input
                        type="date"
                        value={issue.due_date || ''}
                        onChange={(e) => patch({ due_date: e.target.value || null })}
                        className="text-[12.5px] text-[#172B4D] border border-[#DFE1E6] rounded px-2 py-1 bg-white"
                      />
                    </div>
                  </div>

                  {/* Start Date */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Start Date</span>
                    <input
                      type="date"
                      value={issue.start_date || ''}
                      onChange={(e) => patch({ start_date: e.target.value || null })}
                      className="text-[12.5px] text-[#172B4D] border border-[#DFE1E6] rounded px-2 py-1 bg-white"
                    />
                  </div>

                  {/* Creation Date */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Creation Date</span>
                    <span className="text-[12.5px] text-[#172B4D] font-medium">
                      {formatDateTime(issue.created_at)}
                    </span>
                  </div>

                  {/* Sprint */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Sprint</span>
                    <JiraSelect
                      value={issue.sprint_id || ''}
                      onChange={(val) => patch({ sprint_id: val || null })}
                      align="right"
                      menuWidth={200}
                      className="h-8 px-2 text-[13px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-44"
                      options={[
                        { value: '', label: 'Backlog' },
                        ...projectSprints.map((s) => ({ value: s.id, label: s.name })),
                      ]}
                    />
                  </div>

                  {/* Working Hours */}
                  <div
                    className={`p-3 flex items-center justify-between gap-2 transition ${
                      patchError && patchError.toLowerCase().includes('working hours')
                        ? 'bg-[#FFEBE6]/60'
                        : ''
                    }`}
                  >
                    <span
                      className={`text-[12.5px] font-semibold ${
                        patchError && patchError.toLowerCase().includes('working hours')
                          ? 'text-[#BF2600]'
                          : 'text-[#5E6C84]'
                      }`}
                    >
                      Working Hours
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min="0"
                        step="0.5"
                        value={issue.working_hours ?? ''}
                        onChange={(e) =>
                          patch({ working_hours: e.target.value === '' ? null : Number(e.target.value) })
                        }
                        placeholder="—"
                        className={`w-20 text-right text-[13px] border rounded px-2 py-0.5 bg-white ${
                          patchError && patchError.toLowerCase().includes('working hours')
                            ? 'border-[#DE350B] ring-1 ring-[#DE350B]'
                            : 'border-[#DFE1E6]'
                        }`}
                      />
                      <span className="text-[12px] text-[#6B778C]">hrs</span>
                    </div>
                  </div>

                  {/* Story Points */}
                  <div className="p-3 flex items-center justify-between gap-2">
                    <span className="text-[12.5px] font-semibold text-[#5E6C84]">Story Points</span>
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={issue.story_points ?? ''}
                      onChange={(e) =>
                        patch({ story_points: e.target.value === '' ? null : Number(e.target.value) })
                      }
                      placeholder="—"
                      className="w-16 text-right text-[13px] border border-[#DFE1E6] rounded px-2 py-0.5 bg-white"
                    />
                  </div>

                  {/* Custom Project Fields */}
                  {availableFields.map((fld) => {
                    const val = (issue.custom_fields || {})[fld.id] ?? '';
                    const updateCustom = (nextVal) =>
                      patch({ custom_fields: { ...(issue.custom_fields || {}), [fld.id]: nextVal } });
                    return (
                      <div key={fld.id} className="p-3 flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[#5E6C84]">{fld.name}</span>
                        {fld.field_type === 'select' ? (
                          <JiraSelect
                            value={val}
                            onChange={updateCustom}
                            align="right"
                            menuWidth={190}
                            className="h-8 px-2 text-[13px] border-transparent bg-transparent hover:bg-[#F4F5F7] w-44"
                            options={[
                              { value: '', label: 'None' },
                              ...(fld.options || []).map((opt) => ({ value: opt, label: opt })),
                            ]}
                          />
                        ) : (
                          <input
                            type={fld.field_type === 'number' ? 'number' : fld.field_type === 'date' ? 'date' : 'text'}
                            defaultValue={val}
                            onBlur={(e) => {
                              if (e.target.value !== String(val)) updateCustom(e.target.value);
                            }}
                            placeholder="—"
                            className="w-40 text-right text-[12.5px] border border-[#DFE1E6] rounded px-2 py-1 bg-white"
                          />
                        )}
                      </div>
                    );
                  })}

                  {/* Labels */}
                  <div className="p-3 space-y-2">
                    <span className="block text-[12.5px] font-semibold text-[#5E6C84]">Labels</span>
                    <div className="flex flex-wrap gap-1.5">
                      {(issue.labels || []).map((lbl) => {
                        const meta = availableLabels.find((l) => l.name === lbl);
                        return (
                          <LabelChip
                            key={lbl}
                            name={lbl}
                            color={meta?.color || '#42526E'}
                            onRemove={() => patch({ labels: issue.labels.filter((l) => l !== lbl) })}
                          />
                        );
                      })}
                    </div>

                    {availableLabels.length > 0 && (
                      <JiraSelect
                        value=""
                        onChange={(val) => {
                          if (!val) return;
                          const next = Array.from(new Set([...(issue.labels || []), val]));
                          patch({ labels: next });
                        }}
                        placeholder="Select from project labels..."
                        className="w-full h-7 px-2 text-[12px] bg-white"
                        menuWidth={220}
                        options={availableLabels
                          .filter((l) => !(issue.labels || []).includes(l.name))
                          .map((l) => ({
                            value: l.name,
                            label: l.name,
                            render: () => <LabelChip name={l.name} color={l.color} />,
                          }))}
                      />
                    )}

                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newLabel.trim()) return;
                        const name = newLabel.trim();
                        setNewLabel('');
                        if (!availableLabels.some((l) => l.name === name)) {
                          await api.createLabel(issue.project_id, { name }).catch(() => {});
                        }
                        const next = Array.from(new Set([...(issue.labels || []), name]));
                        await patch({ labels: next });
                      }}
                      className="flex gap-1.5"
                    >
                      <input
                        type="text"
                        value={newLabel}
                        onChange={(e) => setNewLabel(e.target.value)}
                        placeholder="Create or add label..."
                        className="flex-1 h-7 px-2 text-[12px] border border-[#DFE1E6] rounded bg-white"
                      />
                      <button
                        type="submit"
                        className="px-2 h-7 text-[11.5px] bg-[#F4F5F7] hover:bg-[#EBECF0] border border-[#DFE1E6] rounded cursor-pointer"
                      >
                        Add
                      </button>
                    </form>
                  </div>
                </div>

                {/* Development (GitHub Branches) */}
                <div className="border border-[#DFE1E6] rounded-[4px] bg-white p-3 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12.5px] font-semibold text-[#172B4D] flex items-center gap-1.5">
                      <GitBranch size={14} className="text-[#2dbb99]" />
                      Development
                    </span>
                    <button
                      onClick={() => setShowCreateBranch(true)}
                      className="text-[12px] font-semibold text-[#2dbb99] hover:bg-[#E6F8F3] px-2 py-1 rounded-[3px] flex items-center gap-1 cursor-pointer"
                    >
                      <Plus size={12} />
                      Create branch
                    </button>
                  </div>

                  {(data.branches || []).length === 0 ? (
                    <div className="text-[12px] text-[#6B778C]">
                      No branches linked yet. Create a GitHub branch to start development.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {data.branches.map((b) => (
                        <div
                          key={b.id}
                          className="p-2 rounded-[3px] bg-[#FAFBFC] border border-[#EBECF0] space-y-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <a
                              href={b.branch_url}
                              target="_blank"
                              rel="noreferrer"
                              className="font-mono text-[12px] font-medium text-[#2dbb99] hover:underline truncate flex items-center gap-1"
                            >
                              {b.branch_name}
                              <ExternalLink size={10} className="shrink-0" />
                            </a>
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                onClick={() => {
                                  navigator.clipboard?.writeText(`git checkout -b ${b.branch_name}`);
                                  setCopiedBranchId(b.id);
                                  setTimeout(() => setCopiedBranchId(null), 1500);
                                }}
                                title="Copy git checkout -b command"
                                className="p-1 rounded hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
                              >
                                {copiedBranchId === b.id ? (
                                  <Check size={12} className="text-[#00875A]" />
                                ) : (
                                  <Copy size={12} />
                                )}
                              </button>
                              <button
                                onClick={async () => {
                                  await api.deleteBranch(b.id);
                                  await load();
                                  onIssueUpdated?.();
                                }}
                                title="Remove branch"
                                className="p-1 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                              >
                                <Trash2 size={11} />
                              </button>
                            </div>
                          </div>
                          <div className="flex items-center justify-between text-[10.5px] text-[#6B778C]">
                            <span>{b.repo}</span>
                            <span
                              className={`px-1.5 py-0.2 rounded font-medium ${
                                b.synced_to_github
                                  ? 'bg-[#E3FCEF] text-[#006644]'
                                  : 'bg-[#EBECF0] text-[#42526E]'
                              }`}
                            >
                              {b.synced_to_github ? 'GitHub Synced' : 'Local Tracked'}
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="text-[11.5px] text-[#6B778C] space-y-0.5 pt-1">
                  <div className="font-mono text-[11px]">ID: {issue.id} • /browse/{issue.issue_key}</div>
                  <div>Created {formatDateTime(issue.created_at)}</div>
                  <div>Updated {formatDateTime(issue.updated_at)}</div>
                </div>
              </div>
            </div>
          </>
        )}
      </div>

      <CreateBranchModal
        open={showCreateBranch}
        onClose={() => setShowCreateBranch(false)}
        issue={issue}
        onCreated={async () => {
          await load();
          onIssueUpdated?.();
        }}
      />
    </div>
  );
}
