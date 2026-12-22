import React, { useMemo } from 'react';
import { Calendar, FolderKanban } from 'lucide-react';
import { STATUS_MAP, getDueDateState } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon } from './Icons';

export default function YourWorkView({
  currentUser,
  projects,
  allIssues,
  onSelectProject,
  onSelectIssue,
}) {
  const myIssues = useMemo(() => {
    if (!currentUser) return [];
    return allIssues.filter(
      (i) =>
        i.assignee_id === currentUser.id ||
        (i.participants || []).some((p) => p.user_id === currentUser.id)
    );
  }, [allIssues, currentUser]);

  return (
    <div className="p-6 w-full space-y-6">
      <div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">Your work</h1>
        <p className="text-[13px] text-[#5E6C84]">
          Signed in as <span className="font-semibold text-[#172B4D]">{currentUser?.name}</span>
        </p>
      </div>

      {/* Recent Projects */}
      <div>
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#5E6C84] mb-3">
          Recent projects
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {projects.map((p) => {
            const count = allIssues.filter((i) => i.project_id === p.id && i.status !== 'DONE').length;
            return (
              <button
                key={p.id}
                onClick={() => onSelectProject(p)}
                className="bg-white border border-[#DFE1E6] hover:border-[#45CCA9] rounded-[4px] p-4 text-left transition shadow-xs cursor-pointer flex items-start gap-3"
              >
                <span
                  className="w-9 h-9 rounded-[4px] flex items-center justify-center text-white font-bold text-[12px] shrink-0"
                  style={{ backgroundColor: p.avatar_color || '#2dbb99' }}
                >
                  {p.key.slice(0, 3)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-[14px] font-semibold text-[#172B4D] truncate">{p.name}</div>
                  <div className="text-[12px] text-[#6B778C] capitalize">
                    {p.type} • {count} open issues
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Assigned to me */}
      <div>
        <h2 className="text-[13px] font-bold uppercase tracking-wider text-[#5E6C84] mb-3">
          Assigned to me ({myIssues.length})
        </h2>
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] divide-y divide-[#EBECF0]">
          {myIssues.length === 0 ? (
            <div className="p-8 text-center text-[13px] text-[#6B778C]">
              You have no tasks assigned to you.
            </div>
          ) : (
            myIssues.map((iss) => {
              const st = STATUS_MAP[iss.status] || STATUS_MAP.TODO;
              const due = getDueDateState(iss.due_date, iss.status);
              return (
                <button
                  key={iss.id}
                  onClick={() => onSelectIssue(iss.id)}
                  className="w-full px-4 py-2.5 text-left hover:bg-[#FAFBFC] flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-2.5 min-w-0 flex-1">
                    <IssueTypeIcon type={iss.type} size={14} />
                    <span className="font-mono text-[12px] text-[#5E6C84] shrink-0 w-20">{iss.issue_key}</span>
                    <span className="text-[13.5px] font-medium text-[#172B4D] truncate">{iss.title}</span>
                    <span className="hidden sm:inline-flex items-center gap-1 text-[11.5px] text-[#6B778C] shrink-0">
                      <FolderKanban size={11} />
                      {iss.project_name}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <div className="hidden sm:flex w-[126px] justify-end">
                      {due && (
                        <span
                          className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded whitespace-nowrap ${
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
                    <span className={`w-[100px] text-center text-[10.5px] font-bold px-2 py-0.5 rounded whitespace-nowrap ${st.bg} ${st.text}`}>
                      {st.label}
                    </span>
                    <div className="w-5 flex justify-center">
                      <PriorityIcon priority={iss.priority} size={14} />
                    </div>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
