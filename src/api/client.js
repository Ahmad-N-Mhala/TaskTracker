const TOKEN_KEY = 'tasktracker_token';

export function getStoredToken() {
  return localStorage.getItem(TOKEN_KEY) || '';
}

export function setStoredToken(token) {
  if (token) {
    localStorage.setItem(TOKEN_KEY, token);
  } else {
    localStorage.removeItem(TOKEN_KEY);
  }
}

async function request(url, options = {}) {
  const token = getStoredToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(url, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  me: () => request('/api/auth/me'),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: JSON.stringify(payload) }),
  register: (payload) => request('/api/auth/register', { method: 'POST', body: JSON.stringify(payload) }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  forgotPassword: (email) =>
    request('/api/auth/forgot-password', { method: 'POST', body: JSON.stringify({ email }) }),
  resetPassword: (payload) =>
    request('/api/auth/reset-password', { method: 'POST', body: JSON.stringify(payload) }),
  changePassword: (payload) =>
    request('/api/auth/change-password', { method: 'POST', body: JSON.stringify(payload) }),
  updateProfile: (payload) =>
    request('/api/auth/profile', { method: 'PATCH', body: JSON.stringify(payload) }),
  getUserProfile: (id) => request(`/api/users/${id}/profile`),

  // Super Admin User Management
  adminListUsers: () => request('/api/admin/users'),
  adminCreateUser: (payload) => request('/api/admin/users', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateUser: (id, payload) => request(`/api/admin/users/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminDeleteUser: (id) => request(`/api/admin/users/${id}`, { method: 'DELETE' }),

  // Super Admin Team Management
  adminListTeams: () => request('/api/admin/teams'),
  adminCreateTeam: (payload) => request('/api/admin/teams', { method: 'POST', body: JSON.stringify(payload) }),
  adminUpdateTeam: (id, payload) => request(`/api/admin/teams/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminDeleteTeam: (id) => request(`/api/admin/teams/${id}`, { method: 'DELETE' }),

  // Super Admin Deleted Tasks
  adminListDeletedIssues: () => request('/api/admin/deleted-issues'),
  adminRestoreIssue: (id) => request(`/api/admin/deleted-issues/${id}/restore`, { method: 'POST' }),
  adminPurgeIssue: (id) => request(`/api/admin/deleted-issues/${id}`, { method: 'DELETE' }),

  // Super Admin Email Configuration
  adminGetEmailSettings: () => request('/api/admin/email-settings'),
  adminUpdateEmailSettings: (payload) =>
    request('/api/admin/email-settings', { method: 'PATCH', body: JSON.stringify(payload) }),
  adminSendTestEmail: (to_email) =>
    request('/api/admin/email-settings/test', { method: 'POST', body: JSON.stringify({ to_email }) }),
  adminGetEmailLogs: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    if (params.q) qs.set('q', params.q);
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    return request(`/api/admin/email-logs?${qs.toString()}`);
  },
  adminGetDashboard: (params = {}) => {
    const qs = new URLSearchParams();
    for (const k of ['createdFrom', 'createdTo', 'startFrom', 'startTo', 'dueFrom', 'dueTo']) {
      if (params[k]) qs.set(k, params[k]);
    }
    const q = qs.toString();
    return request(`/api/admin/dashboard${q ? `?${q}` : ''}`);
  },
  adminGetWorkload: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.projectId && params.projectId !== 'ALL') qs.set('projectId', params.projectId);
    if (Array.isArray(params.labels) && params.labels.length > 0) qs.set('labels', params.labels.join(','));
    for (const k of ['createdFrom', 'createdTo', 'startFrom', 'startTo', 'dueFrom', 'dueTo']) {
      if (params[k]) qs.set(k, params[k]);
    }
    const q = qs.toString();
    return request(`/api/admin/workload${q ? `?${q}` : ''}`);
  },
  adminGetEmailTemplates: () => request('/api/admin/email-templates'),
  adminUpdateEmailTemplate: (id, payload) =>
    request(`/api/admin/email-templates/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminResetEmailTemplate: (id) =>
    request(`/api/admin/email-templates/${id}/reset`, { method: 'POST' }),
  adminGetNotificationTemplates: () => request('/api/admin/notification-templates'),
  adminUpdateNotificationTemplate: (id, payload) =>
    request(`/api/admin/notification-templates/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  adminResetNotificationTemplate: (id) =>
    request(`/api/admin/notification-templates/${id}/reset`, { method: 'POST' }),

  // Workspace
  bootstrap: () => request('/api/bootstrap'),
  createSpace: (payload) => request('/api/spaces', { method: 'POST', body: JSON.stringify(payload) }),
  createProject: (payload) => request('/api/projects', { method: 'POST', body: JSON.stringify(payload) }),
  updateProjectGithub: (projectId, payload) =>
    request(`/api/projects/${projectId}/github`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Issues
  listIssues: (params = {}) => {
    const qs = new URLSearchParams();
    if (params.projectId) qs.set('projectId', params.projectId);
    if (params.q) qs.set('q', params.q);
    if (params.assigneeId) qs.set('assigneeId', params.assigneeId);
    return request(`/api/issues?${qs.toString()}`);
  },
  getIssue: (id) => request(`/api/issues/${id}`),
  createIssue: (payload) => request('/api/issues', { method: 'POST', body: JSON.stringify(payload) }),
  updateIssue: (id, payload) => request(`/api/issues/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  approveIssue: (id) => request(`/api/issues/${id}/approve`, { method: 'POST' }),
  returnIssue: (id, reason = '') =>
    request(`/api/issues/${id}/return`, { method: 'POST', body: JSON.stringify({ reason }) }),
  deleteIssue: (id) => request(`/api/issues/${id}`, { method: 'DELETE' }),

  // GitHub Branches (Development panel)
  createBranch: (issueId, payload) =>
    request(`/api/issues/${issueId}/branches`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteBranch: (branchId) => request(`/api/branches/${branchId}`, { method: 'DELETE' }),

  // Comments & Worklogs
  addComment: (issueId, payload) =>
    request(`/api/issues/${issueId}/comments`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteComment: (commentId) => request(`/api/comments/${commentId}`, { method: 'DELETE' }),

  addWorklog: (issueId, payload) =>
    request(`/api/issues/${issueId}/worklogs`, { method: 'POST', body: JSON.stringify(payload) }),
  deleteWorklog: (worklogId) => request(`/api/worklogs/${worklogId}`, { method: 'DELETE' }),

  // Sprints
  createSprint: (projectId, payload) =>
    request(`/api/projects/${projectId}/sprints`, { method: 'POST', body: JSON.stringify(payload) }),
  updateSprint: (sprintId, payload) =>
    request(`/api/sprints/${sprintId}`, { method: 'PATCH', body: JSON.stringify(payload) }),

  // Notifications
  getNotifications: () => request('/api/notifications'),
  markNotificationRead: (id) => request(`/api/notifications/${id}/read`, { method: 'PATCH' }),
  markNotificationUnread: (id) => request(`/api/notifications/${id}/unread`, { method: 'PATCH' }),
  markAllNotificationsRead: () => request('/api/notifications/read-all', { method: 'POST' }),

  // Project Labels & Custom Fields
  createLabel: (projectId, payload) =>
    request(`/api/projects/${projectId}/labels`, { method: 'POST', body: JSON.stringify(payload) }),
  updateLabel: (id, payload) =>
    request(`/api/labels/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteLabel: (id) => request(`/api/labels/${id}`, { method: 'DELETE' }),

  createField: (projectId, payload) =>
    request(`/api/projects/${projectId}/fields`, { method: 'POST', body: JSON.stringify(payload) }),
  updateField: (id, payload) =>
    request(`/api/fields/${id}`, { method: 'PATCH', body: JSON.stringify(payload) }),
  deleteField: (id) => request(`/api/fields/${id}`, { method: 'DELETE' }),
};
