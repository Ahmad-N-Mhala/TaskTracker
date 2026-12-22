import React, { useState } from 'react';
import { Tag, Sliders, Plus, Trash2, Pencil, Check, X } from 'lucide-react';
import { api } from '../api/client';
import { LabelChip } from './Icons';
import JiraSelect from './JiraSelect';

const LABEL_COLORS = ['#0052CC', '#00875A', '#6554C0', '#DE350B', '#FF991F', '#00B8D9', '#42526E'];

export default function ProjectSettingsView({ project, labels, fields, onChanged }) {
  // Label state
  const [newLabelName, setNewLabelName] = useState('');
  const [newLabelColor, setNewLabelColor] = useState('#0052CC');
  const [editingLabelId, setEditingLabelId] = useState(null);
  const [editLabelName, setEditLabelName] = useState('');
  const [editLabelColor, setEditLabelColor] = useState('#0052CC');

  // Field state
  const [newFieldName, setNewFieldName] = useState('');
  const [newFieldType, setNewFieldType] = useState('text');
  const [newFieldOptions, setNewFieldOptions] = useState('');
  const [editingFieldId, setEditingFieldId] = useState(null);
  const [editFieldName, setEditFieldName] = useState('');
  const [editFieldType, setEditFieldType] = useState('text');
  const [editFieldOptions, setEditFieldOptions] = useState('');

  const [error, setError] = useState('');

  const projectLabels = labels.filter((l) => l.project_id === project.id);
  const projectFields = fields.filter((f) => f.project_id === project.id);

  const handleAddLabel = async (e) => {
    e.preventDefault();
    if (!newLabelName.trim()) return;
    setError('');
    try {
      await api.createLabel(project.id, { name: newLabelName.trim(), color: newLabelColor });
      setNewLabelName('');
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveLabel = async (id) => {
    setError('');
    try {
      await api.updateLabel(id, { name: editLabelName.trim(), color: editLabelColor });
      setEditingLabelId(null);
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteLabel = async (id) => {
    await api.deleteLabel(id);
    await onChanged?.();
  };

  const handleAddField = async (e) => {
    e.preventDefault();
    if (!newFieldName.trim()) return;
    setError('');
    try {
      await api.createField(project.id, {
        name: newFieldName.trim(),
        field_type: newFieldType,
        options: newFieldType === 'select' ? newFieldOptions : [],
      });
      setNewFieldName('');
      setNewFieldType('text');
      setNewFieldOptions('');
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveField = async (id) => {
    setError('');
    try {
      await api.updateField(id, {
        name: editFieldName.trim(),
        field_type: editFieldType,
        options: editFieldType === 'select' ? editFieldOptions : [],
      });
      setEditingFieldId(null);
      await onChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteField = async (id) => {
    if (!window.confirm('Delete this custom field?')) return;
    await api.deleteField(id);
    await onChanged?.();
  };

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-6">
      <div>
        <div className="text-[12px] text-[#6B778C] mb-0.5">Projects / {project.name} / Settings</div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">
          Fields & Labels ({project.key})
        </h1>
        <p className="text-[13px] text-[#5E6C84] mt-0.5">
          Customize labels and add custom fields for {project.name}. Changes automatically appear on tasks and in Reports.
        </p>
      </div>

      {error && (
        <div className="px-3.5 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Editable Labels List */}
        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Tag size={16} className="text-[#0052CC]" />
            <h2 className="text-[15px] font-semibold text-[#172B4D]">Project Labels</h2>
          </div>

          <form onSubmit={handleAddLabel} className="space-y-2.5 bg-[#FAFBFC] p-3 rounded-[4px] border border-[#EBECF0]">
            <div className="flex gap-2">
              <input
                type="text"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                placeholder="New label name..."
                className="flex-1 h-8 px-2.5 text-[13px] bg-white border border-[#DFE1E6] rounded-[3px]"
              />
              <button
                type="submit"
                className="h-8 px-3 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[12.5px] font-semibold rounded-[3px] flex items-center gap-1 cursor-pointer"
              >
                <Plus size={14} /> Add
              </button>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11.5px] text-[#5E6C84] mr-1">Color:</span>
              {LABEL_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewLabelColor(c)}
                  className={`w-5 h-5 rounded-full cursor-pointer ${
                    newLabelColor === c ? 'ring-2 ring-offset-1 ring-[#172B4D]' : ''
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </form>

          <div className="divide-y divide-[#EBECF0]">
            {projectLabels.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-[#6B778C]">No labels configured yet.</div>
            ) : (
              projectLabels.map((lbl) => (
                <div key={lbl.id} className="py-2.5 flex items-center justify-between gap-2">
                  {editingLabelId === lbl.id ? (
                    <div className="flex-1 flex items-center gap-2">
                      <input
                        type="text"
                        value={editLabelName}
                        onChange={(e) => setEditLabelName(e.target.value)}
                        className="flex-1 h-8 px-2 text-[13px] border border-[#4C9AFF] rounded-[3px]"
                      />
                      <JiraSelect
                        value={editLabelColor}
                        onChange={setEditLabelColor}
                        className="h-8 px-2 text-[12px] bg-white"
                        menuWidth={130}
                        options={LABEL_COLORS.map((c) => ({
                          value: c,
                          label: c,
                          dotColor: c,
                        }))}
                      />
                      <button
                        onClick={() => handleSaveLabel(lbl.id)}
                        className="p-1.5 rounded bg-[#E3FCEF] text-[#006644] cursor-pointer"
                      >
                        <Check size={14} />
                      </button>
                      <button
                        onClick={() => setEditingLabelId(null)}
                        className="p-1.5 rounded hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ) : (
                    <>
                      <LabelChip name={lbl.name} color={lbl.color} />
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingLabelId(lbl.id);
                            setEditLabelName(lbl.name);
                            setEditLabelColor(lbl.color);
                          }}
                          className="p-1.5 rounded hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
                          title="Edit label"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteLabel(lbl.id)}
                          className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                          title="Delete label"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Custom Fields per Project */}
        <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Sliders size={16} className="text-[#0052CC]" />
            <h2 className="text-[15px] font-semibold text-[#172B4D]">Custom Task Fields</h2>
          </div>

          <form onSubmit={handleAddField} className="space-y-2.5 bg-[#FAFBFC] p-3 rounded-[4px] border border-[#EBECF0]">
            <div className="grid grid-cols-3 gap-2">
              <input
                type="text"
                value={newFieldName}
                onChange={(e) => setNewFieldName(e.target.value)}
                placeholder="Field name (e.g. Client)"
                className="col-span-2 h-8 px-2.5 text-[13px] bg-white border border-[#DFE1E6] rounded-[3px]"
              />
              <JiraSelect
                value={newFieldType}
                onChange={setNewFieldType}
                className="h-8 px-2 text-[12.5px] bg-white"
                menuWidth={140}
                options={[
                  { value: 'text', label: 'Text' },
                  { value: 'number', label: 'Number' },
                  { value: 'date', label: 'Date' },
                  { value: 'select', label: 'Dropdown' },
                ]}
              />
            </div>
            {newFieldType === 'select' && (
              <input
                type="text"
                value={newFieldOptions}
                onChange={(e) => setNewFieldOptions(e.target.value)}
                placeholder="Dropdown options (comma separated, e.g. Prod, Staging, Dev)"
                className="w-full h-8 px-2.5 text-[12.5px] bg-white border border-[#DFE1E6] rounded-[3px]"
              />
            )}
            <button
              type="submit"
              className="h-8 px-3 bg-[#0052CC] hover:bg-[#0747A6] text-white text-[12.5px] font-semibold rounded-[3px] flex items-center gap-1 cursor-pointer"
            >
              <Plus size={14} /> Add Field
            </button>
          </form>

          <div className="divide-y divide-[#EBECF0]">
            {projectFields.length === 0 ? (
              <div className="py-6 text-center text-[13px] text-[#6B778C]">No custom fields added yet.</div>
            ) : (
              projectFields.map((fld) => (
                <div key={fld.id} className="py-2.5">
                  {editingFieldId === fld.id ? (
                    <div className="space-y-2">
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={editFieldName}
                          onChange={(e) => setEditFieldName(e.target.value)}
                          className="flex-1 h-8 px-2 text-[13px] border border-[#4C9AFF] rounded-[3px]"
                        />
                        <JiraSelect
                          value={editFieldType}
                          onChange={setEditFieldType}
                          className="h-8 px-2 text-[12px] bg-white"
                          menuWidth={140}
                          options={[
                            { value: 'text', label: 'Text' },
                            { value: 'number', label: 'Number' },
                            { value: 'date', label: 'Date' },
                            { value: 'select', label: 'Dropdown' },
                          ]}
                        />
                        <button
                          onClick={() => handleSaveField(fld.id)}
                          className="p-1.5 rounded bg-[#E3FCEF] text-[#006644] cursor-pointer"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          onClick={() => setEditingFieldId(null)}
                          className="p-1.5 rounded hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
                        >
                          <X size={14} />
                        </button>
                      </div>
                      {editFieldType === 'select' && (
                        <input
                          type="text"
                          value={editFieldOptions}
                          onChange={(e) => setEditFieldOptions(e.target.value)}
                          placeholder="Comma separated options..."
                          className="w-full h-8 px-2 text-[12.5px] border border-[#DFE1E6] rounded-[3px]"
                        />
                      )}
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[13.5px] font-medium text-[#172B4D]">{fld.name}</div>
                        <div className="text-[11.5px] text-[#6B778C] capitalize">
                          Type: {fld.field_type}
                          {fld.field_type === 'select' && fld.options?.length > 0 && ` (${fld.options.join(', ')})`}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => {
                            setEditingFieldId(fld.id);
                            setEditFieldName(fld.name);
                            setEditFieldType(fld.field_type);
                            setEditFieldOptions((fld.options || []).join(', '));
                          }}
                          className="p-1.5 rounded hover:bg-[#EBECF0] text-[#5E6C84] cursor-pointer"
                          title="Edit field"
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          onClick={() => handleDeleteField(fld.id)}
                          className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                          title="Delete field"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
