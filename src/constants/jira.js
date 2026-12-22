export const STATUSES = [
  { id: 'TODO', label: 'TO DO', bg: 'bg-[#DFE1E6]', text: 'text-[#42526E]', dot: 'bg-[#42526E]' },
  { id: 'IN_PROGRESS', label: 'IN PROGRESS', bg: 'bg-[#E6F8F3]', text: 'text-[#1E8A70]', dot: 'bg-[#2dbb99]' },
  { id: 'IN_REVIEW', label: 'IN REVIEW', bg: 'bg-[#EAE6FF]', text: 'text-[#403294]', dot: 'bg-[#6554C0]' },
  { id: 'PENDING_APPROVAL', label: 'PENDING APPROVAL', bg: 'bg-[#FFFAE6]', text: 'text-[#974F0C]', dot: 'bg-[#FF8B00]', systemOnly: true },
  { id: 'DONE', label: 'DONE', bg: 'bg-[#E3FCEF]', text: 'text-[#006644]', dot: 'bg-[#00875A]' },
];

export const STATUS_MAP = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

export const PRIORITIES = [
  { id: 'highest', label: 'Highest', color: '#CD1317' },
  { id: 'high', label: 'High', color: '#E97F33' },
  { id: 'medium', label: 'Medium', color: '#E2A02E' },
  { id: 'low', label: 'Low', color: '#2A8735' },
  { id: 'lowest', label: 'Lowest', color: '#57A55A' },
];

export const PRIORITY_MAP = Object.fromEntries(PRIORITIES.map((p) => [p.id, p]));

export const ISSUE_TYPES = [
  { id: 'story', label: 'Story', color: '#63BA3C' },
  { id: 'task', label: 'Task', color: '#4BADE8' },
  { id: 'bug', label: 'Bug', color: '#E5493A' },
  { id: 'epic', label: 'Epic', color: '#904EE2' },
  { id: 'subtask', label: 'Subtask', color: '#4BADE8' },
];

export const ISSUE_TYPE_MAP = Object.fromEntries(ISSUE_TYPES.map((t) => [t.id, t]));

export function getDueDateState(dueDate, status) {
  if (!dueDate) return null;
  if (status === 'DONE') return { label: formatShortDate(dueDate), variant: 'done' };

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const due = new Date(`${dueDate}T00:00:00`);
  const diffDays = Math.round((due - today) / (1000 * 60 * 60 * 24));

  if (diffDays < 0) {
    return { label: `${formatShortDate(dueDate)} (Overdue)`, variant: 'overdue' };
  }
  if (diffDays === 0) {
    return { label: 'Today', variant: 'soon' };
  }
  if (diffDays <= 2) {
    return { label: formatShortDate(dueDate), variant: 'soon' };
  }
  return { label: formatShortDate(dueDate), variant: 'normal' };
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function formatDateTime(dtStr) {
  if (!dtStr) return '';
  const normalized = dtStr.includes('T') ? dtStr : dtStr.replace(' ', 'T') + 'Z';
  const d = new Date(normalized);
  if (Number.isNaN(d.getTime())) return dtStr;
  return d.toLocaleString('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export function formatMinutes(mins) {
  if (!mins || mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export function matchesIssueSearch(iss, query, userMap = {}) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return true;
  if ((iss.issue_key || '').toLowerCase().includes(q)) return true;
  if ((iss.title || '').toLowerCase().includes(q)) return true;
  if ((iss.description || '').toLowerCase().includes(q)) return true;
  const assignee = iss.assignee_id ? userMap[iss.assignee_id] : null;
  if (assignee && ((assignee.name || '').toLowerCase().includes(q) || (assignee.email || '').toLowerCase().includes(q))) {
    return true;
  }
  const reporter = iss.reporter_id ? userMap[iss.reporter_id] : null;
  if (reporter && ((reporter.name || '').toLowerCase().includes(q) || (reporter.email || '').toLowerCase().includes(q))) {
    return true;
  }
  if ((iss.participants || []).some((p) => (p.name || '').toLowerCase().includes(q))) {
    return true;
  }
  return false;
}
