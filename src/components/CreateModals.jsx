import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { ISSUE_TYPES, PRIORITIES, STATUSES } from '../constants/jira';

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
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setProjectId(activeProject?.id || projects[0]?.id || '');
      setStatus(defaultStatus || 'TODO');
      setSprintId(defaultSprintId || '');
      setSelectedLabels([]);
      setCustomValues({});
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
    <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-start justify-center pt-12 px-4 overflow-y-auto">
      <div className="bg-white w-full max-w-2xl rounded-[4px] shadow-2xl border border-[#DFE1E6] mb-10">
        <div className="px-6 py-4 border-b border-[#DFE1E6] flex items-center justify-between">
          <h2 className="text-[18px] font-semibold text-[#172B4D]">Create issue</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer">
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Project *</label>
              <select
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setSprintId('');
                }}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.key})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Issue Type *</label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                {ISSUE_TYPES.filter((t) => t.id !== 'subtask').map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.label}
                  </option>
                ))}
              </select>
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
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                {STATUSES.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                {PRIORITIES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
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

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[12px] font-semibold text-[#42526E]">Assignee</label>
                {currentUser && (
                  <button
                    type="button"
                    onClick={() => setAssigneeId(currentUser.id)}
                    className="text-[11px] text-[#0052CC] hover:underline cursor-pointer"
                  >
                    Assign to me
                  </button>
                )}
              </div>
              <select
                value={assigneeId}
                onChange={(e) => setAssigneeId(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                <option value="">Unassigned</option>
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Sprint</label>
              <select
                value={sprintId}
                onChange={(e) => setSprintId(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
              >
                <option value="">Backlog</option>
                {projectSprints.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} ({s.status})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Working Hours</label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={workingHours}
                onChange={(e) => setWorkingHours(e.target.value)}
                placeholder="e.g. 4.5"
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#4C9AFF] focus:outline-none"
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
                    <select
                      value={customValues[fld.id] || ''}
                      onChange={(e) => setCustomValues((p) => ({ ...p, [fld.id]: e.target.value }))}
                      className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
                    >
                      <option value="">Select {fld.name}...</option>
                      {(fld.options || []).map((opt) => (
                        <option key={opt} value={opt}>
                          {opt}
                        </option>
                      ))}
                    </select>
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

          <div className="pt-3 border-t border-[#DFE1E6] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-[3px] text-[13px] font-medium text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-1.5 rounded-[3px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white disabled:opacity-60 cursor-pointer"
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

export function CreateProjectModal({ open, onClose, spaces, users, onCreated }) {
  const [spaceId, setSpaceId] = useState(spaces[0]?.id || '');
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
        space_id: spaceId,
        name: name.trim(),
        key: key.trim().toUpperCase(),
        type,
        lead_id: leadId || null,
        description: description.trim(),
        avatar_color: color,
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
          <h2 className="text-[16px] font-semibold text-[#172B4D]">Create project</h2>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-3.5">
          {error && <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12.5px]">{error}</div>}

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Space</label>
            <select
              value={spaceId}
              onChange={(e) => setSpaceId(e.target.value)}
              className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            >
              {spaces.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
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
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
              >
                <option value="scrum">Scrum (Sprints + Board)</option>
                <option value="kanban">Kanban (Continuous Board)</option>
              </select>
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Project Lead</label>
              <select
                value={leadId}
                onChange={(e) => setLeadId(e.target.value)}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
              >
                {users.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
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
