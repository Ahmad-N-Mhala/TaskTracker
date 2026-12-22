import React from 'react';
import {
  Bookmark,
  CheckSquare,
  Bug,
  Zap,
  GitBranch,
  ChevronsUp,
  ChevronUp,
  Equal,
  ChevronDown,
  ChevronsDown,
} from 'lucide-react';

export function IssueTypeIcon({ type = 'task', size = 14 }) {
  switch (type) {
    case 'story':
      return (
        <span
          title="Story"
          className="inline-flex items-center justify-center rounded-[3px] bg-[#63BA3C] text-white shrink-0"
          style={{ width: size + 4, height: size + 4 }}
        >
          <Bookmark size={size - 2} strokeWidth={2.5} fill="currentColor" />
        </span>
      );
    case 'bug':
      return (
        <span
          title="Bug"
          className="inline-flex items-center justify-center rounded-[3px] bg-[#E5493A] text-white shrink-0"
          style={{ width: size + 4, height: size + 4 }}
        >
          <Bug size={size - 2} strokeWidth={2.5} />
        </span>
      );
    case 'epic':
      return (
        <span
          title="Epic"
          className="inline-flex items-center justify-center rounded-[3px] bg-[#904EE2] text-white shrink-0"
          style={{ width: size + 4, height: size + 4 }}
        >
          <Zap size={size - 2} strokeWidth={2.5} fill="currentColor" />
        </span>
      );
    case 'subtask':
      return (
        <span
          title="Subtask"
          className="inline-flex items-center justify-center rounded-[3px] bg-[#4BADE8] text-white shrink-0"
          style={{ width: size + 4, height: size + 4 }}
        >
          <GitBranch size={size - 2} strokeWidth={2.5} />
        </span>
      );
    case 'task':
    default:
      return (
        <span
          title="Task"
          className="inline-flex items-center justify-center rounded-[3px] bg-[#4BADE8] text-white shrink-0"
          style={{ width: size + 4, height: size + 4 }}
        >
          <CheckSquare size={size - 2} strokeWidth={2.5} />
        </span>
      );
  }
}

export function PriorityIcon({ priority = 'medium', size = 15 }) {
  switch (priority) {
    case 'highest':
      return <ChevronsUp size={size} className="text-[#CD1317] shrink-0" strokeWidth={2.5} title="Highest" />;
    case 'high':
      return <ChevronUp size={size} className="text-[#E97F33] shrink-0" strokeWidth={2.5} title="High" />;
    case 'low':
      return <ChevronDown size={size} className="text-[#2A8735] shrink-0" strokeWidth={2.5} title="Low" />;
    case 'lowest':
      return <ChevronsDown size={size} className="text-[#57A55A] shrink-0" strokeWidth={2.5} title="Lowest" />;
    case 'medium':
    default:
      return <Equal size={size} className="text-[#E2A02E] shrink-0" strokeWidth={2.5} title="Medium" />;
  }
}

export function UserAvatar({ user, size = 24 }) {
  if (!user) {
    return (
      <span
        title="Unassigned"
        className="inline-flex items-center justify-center rounded-full bg-[#EBECF0] text-[#6B778C] font-medium border border-[#DFE1E6] shrink-0"
        style={{ width: size, height: size, fontSize: Math.max(9, size * 0.4) }}
      >
        ?
      </span>
    );
  }
  if (user.avatar_url) {
    return (
      <img
        src={user.avatar_url}
        alt={user.name}
        title={`${user.name} (${user.role || 'Member'})`}
        className="inline-block rounded-full object-cover shrink-0 ring-2 ring-white bg-[#EBECF0]"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      title={`${user.name} (${user.role || 'Member'})`}
      className="inline-flex items-center justify-center rounded-full text-white font-semibold shrink-0 ring-2 ring-white"
      style={{
        width: size,
        height: size,
        backgroundColor: user.avatar_color || '#0052CC',
        fontSize: Math.max(9, size * 0.4),
      }}
    >
      {user.initials}
    </span>
  );
}

export function LabelChip({ name, color = '#42526E', onRemove }) {
  const safeColor = color || '#42526E';
  return (
    <span
      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium border leading-tight shrink-0"
      style={{
        backgroundColor: `${safeColor}14`,
        borderColor: `${safeColor}38`,
        color: safeColor,
      }}
    >
      <span className="w-1.5 h-1.5 rounded-full shrink-0" style={{ backgroundColor: safeColor }} />
      <span>{name}</span>
      {onRemove && (
        <button
          type="button"
          onClick={onRemove}
          className="ml-0.5 hover:opacity-70 cursor-pointer leading-none text-[13px]"
          title={`Remove ${name}`}
        >
          ×
        </button>
      )}
    </span>
  );
}
