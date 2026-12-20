import React, { useMemo } from 'react';
import { Calendar, AlertCircle, Clock, CheckCircle2 } from 'lucide-react';
import { STATUS_MAP, getDueDateState } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';

export default function TimelineView({ project, issues, users, onSelectIssue, onUpdateIssue }) {
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const groups = useMemo(() => {
    const overdue = [];
    const dueSoon = [];
    const upcoming = [];
    const completed = [];
    const noDeadline = [];

    for (const iss of issues) {
      if (iss.status === 'DONE') {
        completed.push(iss);
        continue;
      }
      const state = getDueDateState(iss.due_date, iss.status);
      if (!state) {
        noDeadline.push(iss);
      } else if (state.variant === 'overdue') {
        overdue.push(iss);
      } else if (state.variant === 'soon') {
        dueSoon.push(iss);
      } else {
        upcoming.push(iss);
      }
    }

    const byDate = (a, b) => (a.due_date || '').localeCompare(b.due_date || '');
    overdue.sort(byDate);
    dueSoon.sort(byDate);
    upcoming.sort(byDate);

    return [
      { id: 'overdue', title: 'Overdue', icon: AlertCircle, color: 'text-[#BF2600]', items: overdue },
      { id: 'soon', title: 'Due Today & Next 48h', icon: Clock, color: 'text-[#974F0C]', items: dueSoon },
      { id: 'upcoming', title: 'Upcoming Deadlines', icon: Calendar, color: 'text-[#0052CC]', items: upcoming },
      { id: 'none', title: 'No Deadline Set', icon: Calendar, color: 'text-[#6B778C]', items: noDeadline },
      { id: 'done', title: 'Completed', icon: CheckCircle2, color: 'text-[#006644]', items: completed },
    ];
  }, [issues]);

  return (
    <div className="p-6 max-w-5xl mx-auto space-y-5">
      <div>
        <div className="text-[12px] text-[#6B778C] mb-0.5">Projects / {project.name} / Timeline</div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">Timeline & Deadlines</h1>
      </div>

      <div className="space-y-4">
        {groups.map((grp) => {
          const Icon = grp.icon;
          return (
            <div key={grp.id} className="bg-white border border-[#DFE1E6] rounded-[4px] overflow-hidden">
              <div className="px-4 py-2.5 bg-[#FAFBFC] border-b border-[#DFE1E6] flex items-center justify-between">
                <div className={`flex items-center gap-2 text-[13px] font-semibold ${grp.color}`}>
                  <Icon size={15} />
                  <span>{grp.title}</span>
                  <span className="text-[11.5px] font-medium text-[#5E6C84] bg-[#EBECF0] px-1.5 py-0.2 rounded-full">
                    {grp.items.length}
                  </span>
                </div>
              </div>

              {grp.items.length === 0 ? (
                <div className="px-4 py-4 text-[12.5px] text-[#6B778C]">No tasks in this bucket.</div>
              ) : (
                <div className="divide-y divide-[#EBECF0]">
                  {grp.items.map((iss) => {
                    const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
                    const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                    return (
                      <div
                        key={iss.id}
                        onClick={() => onSelectIssue(iss.id)}
                        className="px-4 py-2.5 hover:bg-[#F4F5F7]/60 flex flex-wrap items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <IssueTypeIcon type={iss.type} size={13} />
                          <span className="font-mono text-[12px] text-[#5E6C84] shrink-0">{iss.issue_key}</span>
                          <span className="text-[13.5px] font-medium text-[#172B4D] truncate">{iss.title}</span>
                        </div>
                        <div className="flex items-center gap-3 shrink-0" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="date"
                            value={iss.due_date || ''}
                            onChange={(e) => onUpdateIssue(iss.id, { due_date: e.target.value || null })}
                            className="text-[12px] px-2 py-1 border border-[#DFE1E6] rounded-[3px] bg-white text-[#172B4D]"
                          />
                          <span className={`text-[10.5px] font-bold px-2 py-0.5 rounded ${st.bg} ${st.text}`}>
                            {st.label}
                          </span>
                          <PriorityIcon priority={iss.priority} size={14} />
                          <UserAvatar user={assignee} size={22} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
