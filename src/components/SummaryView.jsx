import React, { useMemo } from 'react';
import { CheckCircle2, AlertTriangle, Clock, ListChecks, Calendar } from 'lucide-react';
import { PRIORITIES, STATUSES, formatDateTime, formatMinutes, getDueDateState } from '../constants/jira';
import { IssueTypeIcon, PriorityIcon, UserAvatar } from './Icons';

export default function SummaryView({ project, issues, users, recentActivity, onSelectIssue }) {
  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const stats = useMemo(() => {
    const total = issues.length;
    const done = issues.filter((i) => i.status === 'DONE').length;
    const inProgress = issues.filter((i) => i.status === 'IN_PROGRESS' || i.status === 'IN_REVIEW').length;
    const overdue = issues.filter((i) => getDueDateState(i.due_date, i.status)?.variant === 'overdue').length;
    const totalMinutes = issues.reduce((acc, i) => acc + (i.total_logged_minutes || 0), 0);
    return { total, done, inProgress, overdue, totalMinutes };
  }, [issues]);

  const upcomingDeadlines = useMemo(() => {
    return issues
      .filter((i) => i.due_date && i.status !== 'DONE')
      .sort((a, b) => a.due_date.localeCompare(b.due_date))
      .slice(0, 6);
  }, [issues]);

  const projectActivity = useMemo(
    () => recentActivity.filter((a) => a.project_key === project.key).slice(0, 10),
    [recentActivity, project.key]
  );

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-6">
      <div>
        <div className="text-[12px] text-[#6B778C] mb-0.5">Projects / {project.name} / Summary</div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight">Project Summary</h1>
        {project.description && <p className="text-[13px] text-[#5E6C84] mt-1">{project.description}</p>}
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold uppercase">
            <span>Total Issues</span>
            <ListChecks size={16} className="text-[#0052CC]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-1">{stats.total}</div>
          <div className="text-[12px] text-[#6B778C]">{stats.inProgress} actively in progress</div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold uppercase">
            <span>Completed</span>
            <CheckCircle2 size={16} className="text-[#00875A]" />
          </div>
          <div className="text-[26px] font-bold text-[#006644] mt-1">{stats.done}</div>
          <div className="text-[12px] text-[#6B778C]">
            {stats.total ? Math.round((stats.done / stats.total) * 100) : 0}% completion rate
          </div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold uppercase">
            <span>Overdue Deadlines</span>
            <AlertTriangle size={16} className="text-[#DE350B]" />
          </div>
          <div className={`text-[26px] font-bold mt-1 ${stats.overdue > 0 ? 'text-[#BF2600]' : 'text-[#172B4D]'}`}>
            {stats.overdue}
          </div>
          <div className="text-[12px] text-[#6B778C]">Needs immediate attention</div>
        </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-4">
          <div className="flex items-center justify-between text-[#5E6C84] text-[12px] font-semibold uppercase">
            <span>Time Logged</span>
            <Clock size={16} className="text-[#6554C0]" />
          </div>
          <div className="text-[26px] font-bold text-[#172B4D] mt-1">
            {formatMinutes(stats.totalMinutes)}
          </div>
          <div className="text-[12px] text-[#6B778C]">Across all project tasks</div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Status Breakdown */}
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-5">
          <h3 className="text-[14px] font-semibold text-[#172B4D] mb-4">Status overview</h3>
          <div className="space-y-3">
            {STATUSES.map((st) => {
              const count = issues.filter((i) => i.status === st.id).length;
              const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={st.id}>
                  <div className="flex items-center justify-between text-[12.5px] mb-1">
                    <span className="font-medium text-[#42526E]">{st.label}</span>
                    <span className="text-[#5E6C84]">
                      {count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                    <div className={`h-full ${st.dot} transition-all`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority Breakdown */}
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-5">
          <h3 className="text-[14px] font-semibold text-[#172B4D] mb-4">Priority breakdown</h3>
          <div className="space-y-2.5">
            {PRIORITIES.map((p) => {
              const count = issues.filter((i) => i.priority === p.id).length;
              const pct = stats.total ? Math.round((count / stats.total) * 100) : 0;
              return (
                <div key={p.id} className="flex items-center gap-3">
                  <PriorityIcon priority={p.id} size={15} />
                  <span className="w-16 text-[12.5px] font-medium text-[#42526E]">{p.label}</span>
                  <div className="flex-1 h-2 bg-[#F4F5F7] rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${pct}%`, backgroundColor: p.color }}
                    />
                  </div>
                  <span className="w-8 text-right text-[12px] text-[#5E6C84]">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Upcoming & Overdue Deadlines */}
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-5">
          <h3 className="text-[14px] font-semibold text-[#172B4D] mb-3">Upcoming & overdue deadlines</h3>
          {upcomingDeadlines.length === 0 ? (
            <div className="text-[13px] text-[#6B778C] py-4">No open tasks with deadlines.</div>
          ) : (
            <div className="divide-y divide-[#EBECF0]">
              {upcomingDeadlines.map((iss) => {
                const due = getDueDateState(iss.due_date, iss.status);
                const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
                return (
                  <button
                    key={iss.id}
                    onClick={() => onSelectIssue(iss.id)}
                    className="w-full py-2.5 text-left hover:bg-[#FAFBFC] flex items-center justify-between gap-3 cursor-pointer"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <IssueTypeIcon type={iss.type} size={13} />
                      <span className="font-mono text-[11.5px] text-[#5E6C84] shrink-0">{iss.issue_key}</span>
                      <span className="text-[13px] text-[#172B4D] truncate">{iss.title}</span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium px-1.5 py-0.5 rounded ${
                          due?.variant === 'overdue'
                            ? 'bg-[#FFEBE6] text-[#BF2600]'
                            : due?.variant === 'soon'
                            ? 'bg-[#FFFAE6] text-[#974F0C]'
                            : 'bg-[#F4F5F7] text-[#42526E]'
                        }`}
                      >
                        <Calendar size={10} />
                        {due?.label}
                      </span>
                      <UserAvatar user={assignee} size={20} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Recent Activity */}
        <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-5">
          <h3 className="text-[14px] font-semibold text-[#172B4D] mb-3">Recent activity</h3>
          {projectActivity.length === 0 ? (
            <div className="text-[13px] text-[#6B778C] py-4">No activity logged yet.</div>
          ) : (
            <div className="space-y-3 max-h-72 overflow-y-auto pr-1">
              {projectActivity.map((log) => (
                <div key={log.id} className="flex items-start gap-2.5 text-[12.5px]">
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
                  <div className="min-w-0 flex-1">
                    <p className="text-[#172B4D] leading-snug">
                      <span className="font-semibold">{log.actor_name || 'Someone'}</span>{' '}
                      {log.action === 'created' && (
                        <>
                          created <span className="font-mono font-medium">{log.issue_key}</span>
                        </>
                      )}
                      {log.action === 'updated' && (
                        <>
                          changed <span className="font-medium">{log.field?.replace('_id', '')}</span> on{' '}
                          <span className="font-mono font-medium">{log.issue_key}</span> from{' '}
                          <span className="line-through text-[#6B778C]">{log.old_value}</span> to{' '}
                          <span className="font-semibold">{log.new_value}</span>
                        </>
                      )}
                      {log.action === 'commented' && (
                        <>
                          commented on <span className="font-mono font-medium">{log.issue_key}</span>
                        </>
                      )}
                      {log.action === 'logged_work' && (
                        <>
                          logged <span className="font-semibold">{log.new_value}</span> on{' '}
                          <span className="font-mono font-medium">{log.issue_key}</span>
                        </>
                      )}
                    </p>
                    <span className="text-[11px] text-[#6B778C]">{formatDateTime(log.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
