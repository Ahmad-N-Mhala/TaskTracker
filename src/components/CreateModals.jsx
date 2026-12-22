import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ISSUE_TYPES, PRIORITIES, STATUSES } from '../constants/jira';
import JiraSelect from './JiraSelect';
import StatusDropdown from './StatusDropdown';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';

export function CreateIssueModal({
  open,
  onClose,
  projects,
  activeProject,
  sprints,
  projectLabels = [],
  projectFields = [],
  users,
  currentUser,
  defaultStatus = 'TODO',
  defaultSprintId = null,
  onCreated,
}) {
  const [projectId, setProjectId] = useState(activeProject?.id || projects[0]?.id || '');
  const [type, setType] = useState('task');
  const [status, setStatus] = useState(defaultStatus);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState('');
  const [priority, setPriority] = useState('medium');
  const [dueDate, setDueDate] = useState('');
  const [storyPoints, setStoryPoints] = useState('');
  const [workingHours, setWorkingHours] = useState('');
  const [sprintId, setSprintId] = useState(defaultSprintId || '');
  const [selectedLabels, setSelectedLabels] = useState([]);
  const [customValues, setCustomValues] = useState({});
  const [participants, setParticipants] = useState([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setProjectId(activeProject?.id || projects[0]?.id || '');
      setStatus(defaultStatus || 'TODO');
      setSprintId(defaultSprintId || '');
      setWorkingHours('');
      setSelectedLabels([]);
      setCustomValues({});
      setParticipants([]);
      setError('');
    }
  }, [open, activeProject?.id, projects, defaultStatus, defaultSprintId]);

  if (!open) return null;

  const projectSprints = sprints.filter((s) => s.project_id === projectId && s.status !== 'closed');
  const availableLabels = projectLabels.filter((l) => l.project_id === projectId);
  const availableFields = projectFields.filter((f) => f.project_id === projectId);

  const toggleLabel = (name) => {
    setSelectedLabels((prev) =>
      prev.includes(name) ? prev.filter((l) => l !== name) : [...prev, name]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!title.trim()) {
      setError('Summary is required.');
      return;
    }
    if (status === 'DONE' && (workingHours === '' || workingHours === null)) {
      setError('Working hours must have a value before marking a task as completed.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreated({
        project_id: projectId,
        type,
        status,
        title: title.trim(),
        description: description.trim(),
        assignee_id: assigneeId || null,
        reporter_id: currentUser?.id || 'u_ahmad',
        priority,
        due_date: dueDate || null,
        story_points: storyPoints ? Number(storyPoints) : null,
        working_hours: workingHours !== '' ? Number(workingHours) : null,
        sprint_id: sprintId || null,
        labels: selectedLabels,
        custom_fields: customValues,
        participants: participants.map((p) => ({
          user_id: p.user_id,
          working_hours: p.working_hours !== '' && p.working_hours !== null ? Number(p.working_hours) : null,
        })),
        actor_id: currentUser?.id || 'u_ahmad',
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-[8px] shadow-2xl border border-[#DFE1E6] flex flex-col overflow-hidden">
        <div className="px-6 py-4 border-b border-[#DFE1E6] flex items-center justify-between bg-white shrink-0">
          <h2 className="text-[18px] font-semibold text-[#172B4D]">Create issue</h2>
          <button onClick={onClose} className="p-1.5 rounded-[4px] hover:bg-[#EBECF0] text-[#42526E] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0">
          {error && (
            <div
              role="alert"
              className="mx-6 mt-4 px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] border border-[#FF8F73] text-[#BF2600] text-[13px] font-medium flex items-center justify-between gap-3 shrink-0"
            >
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError('')}
                className="text-[#BF2600] hover:underline text-[12px] font-semibold cursor-pointer shrink-0"
              >
                Dismiss
              </button>
            </div>
          )}
          <div className="p-6 space-y-4 overflow-y-auto flex-1">

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Project *</label>
              <JiraSelect
                value={projectId}
                onChange={(val) => {
                  setProjectId(val);
                  setSprintId('');
                }}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={260}
                options={projects.map((p) => ({ value: p.id, label: `${p.name} (${p.key})` }))}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Issue Type *</label>
              <JiraSelect
                value={type}
                onChange={setType}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={200}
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

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Summary *</label>
            <input
              type="text"
              autoFocus
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="What needs to be done?"
              className="w-full h-9 px-3 text-[13.5px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Description</label>
            <textarea
              rows={4}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add acceptance criteria, context, or steps to reproduce..."
              className="w-full p-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Status</label>
              <div>
                <StatusDropdown
                  size="md"
                  value={status}
                  onChange={(nextStatus) => {
                    if (nextStatus === 'DONE' && (workingHours === '' || workingHours === null)) {
                      setError('Cannot mark task as completed: Please add Working Hours first.');
                      return;
                    }
                    setError('');
                    setStatus(nextStatus);
                  }}
                />
              </div>
              {error && error.toLowerCase().includes('working hours') && (
                <p className="mt-1 text-[11.5px] text-[#BF2600] font-medium">
                  Add Working Hours below before marking as Done.
                </p>
              )}
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Priority</label>
              <JiraSelect
                value={priority}
                onChange={setPriority}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={180}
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
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                Deadline / Due Date
              </label>
              <input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-semibold text-[#42526E]">Assignee</label>
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => setAssigneeId(currentUser.id)}
                    className="text-[11px] font-medium text-[#0052CC] hover:underline cursor-pointer"
                  >
                    Assign to me
                  </button>
                )}
              </div>
              <JiraSelect
                value={assigneeId}
                onChange={setAssigneeId}
                searchable
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={260}
                options={[
                  {
                    value: '',
                    label: 'Unassigned',
                    render: () => (
                      <span className="flex items-center gap-2 text-[#6B778C]">
                        <UserAvatar user={null} size={18} />
                        <span>Unassigned</span>
                      </span>
                    ),
                  },
                  ...users.map((u) => ({
                    value: u.id,
                    label: u.name,
                    render: () => (
                      <span className="flex items-center gap-2">
                        <UserAvatar user={u} size={18} />
                        <span>{u.name}</span>
                      </span>
                    ),
                  })),
                ]}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Sprint</label>
              <JiraSelect
                value={sprintId}
                onChange={setSprintId}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={240}
                options={[
                  { value: '', label: 'Backlog' },
                  ...projectSprints.map((s) => ({ value: s.id, label: `${s.name} (${s.status})` })),
                ]}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">

            <div>
              <label
                className={`block text-[12px] font-semibold mb-1 ${
                  error && error.toLowerCase().includes('working hours')
                    ? 'text-[#BF2600]'
                    : 'text-[#42526E]'
                }`}
              >
                Working Hours {status === 'DONE' ? '*' : ''}
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={workingHours}
                onChange={(e) => {
                  const val = e.target.value;
                  setWorkingHours(val);
                  if (val !== '' && error && error.toLowerCase().includes('working hours')) {
                    setError('');
                  }
                  setParticipants((prev) =>
                    prev.map((p) => (p.customEdited ? p : { ...p, working_hours: val }))
                  );
                }}
                placeholder="e.g. 4.5"
                className={`w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none ${
                  error && error.toLowerCase().includes('working hours')
                    ? 'border-[#DE350B] ring-1 ring-[#DE350B]'
                    : 'border-[#DFE1E6]'
                }`}
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Story Points</label>
              <input
                type="number"
                min="0"
                max="100"
                value={storyPoints}
                onChange={(e) => setStoryPoints(e.target.value)}
                placeholder="e.g. 3"
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              />
            </div>
          </div>

          {/* Participated (Multiple assignees with per-user working hours) */}
          <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-3.5 space-y-2.5">
            <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="min-w-0">
                <label className="block text-[12px] font-semibold text-[#42526E]">
                  Participated ({participants.length})
                </label>
                <span className="text-[11px] text-[#6B778C] block">
                  Multi-user assignment across teams · defaults to task hours, editable per user.
                </span>
              </div>
              <div className="w-full sm:w-52 shrink-0">
                <JiraSelect
                  value=""
                  searchable
                  placeholder="+ Add participant..."
                  className="w-full h-8 px-2.5 text-[12.5px] bg-white"
                  menuWidth={240}
                  onChange={(uid) => {
                    if (!uid || participants.some((p) => p.user_id === uid)) return;
                    setParticipants((prev) => [
                      ...prev,
                      { user_id: uid, working_hours: workingHours, customEdited: false },
                    ]);
                  }}
                  options={users
                    .filter((u) => !participants.some((p) => p.user_id === u.id))
                    .map((u) => ({
                      value: u.id,
                      label: u.name,
                      render: () => (
                        <span className="flex items-center gap-2 min-w-0">
                          <UserAvatar user={u} size={18} />
                          <span className="truncate">{u.name}</span>
                          {u.role && <span className="text-[10.5px] text-[#6B778C] truncate">({u.role})</span>}
                        </span>
                      ),
                    }))}
                />
              </div>
            </div>

            {participants.length > 0 && (
              <div className="space-y-1.5 pt-1">
                {participants.map((p) => {
                  const u = users.find((x) => x.id === p.user_id);
                  if (!u) return null;
                  return (
                    <div
                      key={p.user_id}
                      className="flex items-center justify-between gap-2 bg-white border border-[#DFE1E6] rounded-[4px] px-2.5 py-1.5"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <UserAvatar user={u} size={22} />
                        <span className="text-[12.5px] font-medium text-[#172B4D] truncate">{u.name}</span>
                        {u.role && <span className="text-[11px] text-[#6B778C] truncate hidden sm:inline">• {u.role}</span>}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min="0"
                            step="0.5"
                            value={p.working_hours ?? ''}
                            onChange={(e) => {
                              const val = e.target.value;
                              setParticipants((prev) =>
                                prev.map((x) =>
                                  x.user_id === p.user_id ? { ...x, working_hours: val, customEdited: true } : x
                                )
                              );
                            }}
                            placeholder="0"
                            className="w-20 h-7 px-2 text-[12px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#0052CC] focus:outline-none text-right"
                          />
                          <span className="text-[11.5px] text-[#5E6C84]">hrs</span>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setParticipants((prev) => prev.filter((x) => x.user_id !== p.user_id))
                          }
                          className="p-1 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                          title="Remove participant"
                        >
                          <X size={13} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1.5">Labels</label>
            {availableLabels.length === 0 ? (
              <div className="text-[12px] text-[#6B778C]">No project labels yet (add them in Fields &amp; Labels).</div>
            ) : (
              <div className="flex flex-wrap gap-1.5">
                {availableLabels.map((lbl) => {
                  const active = selectedLabels.includes(lbl.name);
                  return (
                    <button
                      key={lbl.id}
                      type="button"
                      onClick={() => toggleLabel(lbl.name)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] font-medium border transition cursor-pointer"
                      style={
                        active
                          ? {
                              backgroundColor: `${lbl.color}18`,
                              borderColor: lbl.color,
                              color: lbl.color,
                            }
                          : {
                              backgroundColor: '#FFFFFF',
                              borderColor: '#DFE1E6',
                              color: '#42526E',
                            }
                      }
                    >
                      <span
                        className="w-1.5 h-1.5 rounded-full"
                        style={{ backgroundColor: lbl.color }}
                      />
                      {lbl.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {availableFields.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[#EBECF0]">
              {availableFields.map((fld) => (
                <div key={fld.id}>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">{fld.name}</label>
                  {fld.field_type === 'select' ? (
                    <JiraSelect
                      value={customValues[fld.id] || ''}
                      onChange={(val) => setCustomValues((p) => ({ ...p, [fld.id]: val }))}
                      className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                      menuWidth={220}
                      options={[
                        { value: '', label: `Select ${fld.name}...` },
                        ...(fld.options || []).map((opt) => ({ value: opt, label: opt })),
                      ]}
                    />
                  ) : (
                    <input
                      type={fld.field_type === 'number' ? 'number' : fld.field_type === 'date' ? 'date' : 'text'}
                      value={customValues[fld.id] || ''}
                      onChange={(e) => setCustomValues((p) => ({ ...p, [fld.id]: e.target.value }))}
                      className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
                    />
                  )}
                </div>
              ))}
            </div>
          )}

          </div>

          <div className="px-6 py-3.5 border-t border-[#DFE1E6] bg-[#FAFBFC] flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-1.5 rounded-[4px] text-[13px] font-medium text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

const COLORS = ['#0052CC', '#00875A', '#6554C0', '#FF5630', '#FF991F', '#00B8D9'];

export function CreateProjectModal({ open, onClose, spaces = [], teams = [], users, onCreated }) {
  const [selectedTeamIds, setSelectedTeamIds] = useState([]);
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [type, setType] = useState('scrum');
  const [leadId, setLeadId] = useState(users[0]?.id || '');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#0052CC');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleNameChange = (val) => {
    setName(val);
    if (!key || key === name.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4)) {
      setKey(val.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 4));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !key.trim()) {
      setError('Project name and key are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreated({
        space_id: spaces[0]?.id || 'sp_hnw',
        team_ids: selectedTeamIds,
        name: name.trim(),
        key: key.trim().toUpperCase(),
        type,
        lead_id: leadId || null,
        description: description.trim(),
        avatar_color: color,
      });
      setSelectedTeamIds([]);
      setName('');
      setKey('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4">
      <div className="bg-white w-full max-w-md rounded-[4px] shadow-2xl border border-[#DFE1E6]">
        <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#172B4D]">Create project</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12.5px]">{error}</div>}

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Teams (Multi-select)</label>
            <JiraSelect
              multiple
              searchable
              value={selectedTeamIds}
              onChange={setSelectedTeamIds}
              placeholder="Select teams..."
              className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
              menuWidth={260}
              options={teams.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Project Name *</label>
              <input
                type="text"
                autoFocus
                value={name}
                onChange={(e) => handleNameChange(e.target.value)}
                placeholder="e.g. Mobile App"
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Key *</label>
              <input
                type="text"
                value={key}
                onChange={(e) => setKey(e.target.value.toUpperCase())}
                placeholder="MOB"
                maxLength={8}
                className="w-full h-9 px-2.5 text-[13px] font-mono uppercase bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Template</label>
              <JiraSelect
                value={type}
                onChange={setType}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={220}
                options={[
                  { value: 'scrum', label: 'Scrum (Sprints + Board)' },
                  { value: 'kanban', label: 'Kanban (Continuous Board)' },
                ]}
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Project Lead</label>
              <JiraSelect
                value={leadId}
                onChange={setLeadId}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={220}
                options={users.map((u) => ({ value: u.id, label: u.name }))}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Color</label>
            <div className="flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer ${
                    color === c ? 'ring-2 ring-offset-2 ring-[#0052CC]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
          </div>

          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-[3px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-[3px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create project'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function CreateSpaceModal({ open, onClose, onCreated }) {
  const [name, setName] = useState('');
  const [key, setKey] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState('#0052CC');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!name.trim() || !key.trim()) {
      setError('Space name and key are required.');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onCreated({
        name: name.trim(),
        key: key.trim().toUpperCase(),
        description: description.trim(),
        color,
      });
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4">
      <div className="bg-white w-full max-w-md rounded-[4px] shadow-2xl border border-[#DFE1E6]">
        <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#172B4D]">Create space</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12.5px]">{error}</div>}
          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Space Name *</label>
            <input
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Marketing & Growth"
              className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Space Key *</label>
            <input
              type="text"
              value={key}
              onChange={(e) => setKey(e.target.value.toUpperCase())}
              placeholder="MKT-SPACE"
              className="w-full h-9 px-2.5 text-[13px] font-mono uppercase bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Color</label>
            <div className="flex items-center gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={`w-6 h-6 rounded-full cursor-pointer ${
                    color === c ? 'ring-2 ring-offset-2 ring-[#0052CC]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full p-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
          </div>
          <div className="pt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-1.5 rounded-[3px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-[3px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer"
            >
              {saving ? 'Creating...' : 'Create space'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
