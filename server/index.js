import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { fileURLToPath } from 'node:url';
import { db, uid, hashPassword, verifyPassword } from './db.js';
import { seedIfEmpty } from './seed.js';
import { encryptSecret, decryptSecret, hashToken } from './crypto.js';

seedIfEmpty();

function migrateSecretsAtRest() {
  try {
    const emailRow = db.prepare('SELECT id, smtp_pass FROM email_settings WHERE id = 1').get();
    if (emailRow?.smtp_pass && !emailRow.smtp_pass.startsWith('enc:v1:')) {
      db.prepare('UPDATE email_settings SET smtp_pass = ? WHERE id = 1').run(encryptSecret(emailRow.smtp_pass));
    }
    const projectsWithToken = db
      .prepare("SELECT id, github_token FROM projects WHERE github_token IS NOT NULL AND github_token != ''")
      .all();
    const updProj = db.prepare('UPDATE projects SET github_token = ? WHERE id = ?');
    for (const p of projectsWithToken) {
      if (!p.github_token.startsWith('enc:v1:')) {
        updProj.run(encryptSecret(p.github_token), p.id);
      }
    }
    const rawSessions = db.prepare('SELECT token FROM sessions').all();
    const updSess = db.prepare('UPDATE sessions SET token = ? WHERE token = ?');
    for (const s of rawSessions) {
      if (s.token && !s.token.startsWith('sha256:')) {
        updSess.run(hashToken(s.token), s.token);
      }
    }
    db.prepare("DELETE FROM sessions WHERE expires_at <= datetime('now')").run();
  } catch (err) {
    console.error('Secret migration error:', err.message);
  }
}
migrateSecretsAtRest();

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT || 3001;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin) ||
        allowedOrigins.includes(origin)
      ) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);
app.use(express.json({ limit: '5mb' }));
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('X-Permitted-Cross-Domain-Policies', 'none');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: https:; connect-src 'self' https://api.github.com;"
  );
  next();
});

const apiRateMap = new Map();
function apiRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 60 * 1000;
  const maxRequests = 300;
  const rec = apiRateMap.get(ip);
  if (!rec || now - rec.start > windowMs) {
    apiRateMap.set(ip, { start: now, count: 1 });
    return next();
  }
  rec.count += 1;
  if (rec.count > maxRequests) {
    return res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
  }
  next();
}
app.use('/api', apiRateLimit);

// Lightweight in-memory rate limiter for auth endpoints
const authRateMap = new Map();
function authRateLimit(req, res, next) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const maxAttempts = 25;
  const rec = authRateMap.get(ip);
  if (!rec || now - rec.start > windowMs) {
    authRateMap.set(ip, { start: now, count: 1 });
    return next();
  }
  rec.count += 1;
  if (rec.count > maxAttempts) {
    return res.status(429).json({ error: 'Too many authentication attempts. Please wait a few minutes and try again.' });
  }
  next();
}

const AVATAR_COLORS = ['#2dbb99', '#6554C0', '#00875A', '#FF5630', '#FF991F', '#00B8D9'];

function sanitizeUser(u) {
  if (!u) return null;
  const { password_hash, ...safe } = u;
  return safe;
}

function sanitizeProject(p) {
  if (!p) return null;
  const { github_token, ...safe } = p;
  return { ...safe, has_github_token: Boolean(github_token) };
}

function getAuthUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;
  const hashed = hashToken(token);
  const session = db
    .prepare("SELECT * FROM sessions WHERE (token = ? OR token = ?) AND expires_at > datetime('now')")
    .get(hashed, token);
  if (!session) return null;
  const user = db.prepare('SELECT * FROM users WHERE id = ? AND is_active = 1').get(session.user_id);
  return sanitizeUser(user);
}

function requireAuth(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required. Please sign in.' });
  req.user = user;
  next();
}

function requireSuperAdmin(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  if (user.system_role !== 'super_admin') {
    return res.status(403).json({ error: 'Super Admin privileges required.' });
  }
  req.user = user;
  next();
}

const VALID_ROLES = ['super_admin', 'director', 'vertical_lead', 'user'];

function formatSystemRole(role) {
  if (role === 'super_admin') return 'Super Admin';
  if (role === 'director') return 'Director';
  if (role === 'vertical_lead') return 'Vertical Lead';
  return 'User';
}

function getUserManagedTeamIds(userId) {
  return db
    .prepare(
      `SELECT DISTINCT id FROM (
         SELECT team_id as id FROM team_members WHERE user_id = ?
         UNION
         SELECT team_id as id FROM team_directors WHERE user_id = ?
         UNION
         SELECT id FROM teams WHERE vertical_lead_id = ?
       )`
    )
    .all(userId, userId, userId)
    .map((r) => r.id);
}

function requireAdminOrPM(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  if (!['super_admin', 'director', 'vertical_lead'].includes(user.system_role)) {
    return res.status(403).json({ error: 'Super Admin, Director, or Vertical Lead privileges required.' });
  }
  req.user = user;
  next();
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))").run(
    hashToken(token),
    userId
  );
  return token;
}

function generateRandomTempPassword(length = 12) {
  const upper = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const lower = 'abcdefghijkmnopqrstuvwxyz';
  const digits = '23456789';
  const symbols = '!@#$%&*';
  const all = upper + lower + digits + symbols;
  const chars = [
    upper[crypto.randomInt(upper.length)],
    lower[crypto.randomInt(lower.length)],
    digits[crypto.randomInt(digits.length)],
    symbols[crypto.randomInt(symbols.length)],
  ];
  for (let i = chars.length; i < length; i++) {
    chars.push(all[crypto.randomInt(all.length)]);
  }
  for (let i = chars.length - 1; i > 0; i--) {
    const j = crypto.randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join('');
}

function getAccessibleProjectIds(user) {
  if (!user) return [];
  if (user.system_role === 'super_admin') return null; // null = all projects
  return db
    .prepare(
      `SELECT DISTINCT tp.project_id
       FROM team_projects tp
       WHERE tp.team_id IN (
         SELECT team_id FROM team_members WHERE user_id = ?
         UNION
         SELECT team_id FROM team_directors WHERE user_id = ?
         UNION
         SELECT id FROM teams WHERE vertical_lead_id = ?
       )`
    )
    .all(user.id, user.id, user.id)
    .map((r) => r.project_id);
}

function canAccessProject(user, projectId) {
  if (!user) return false;
  if (user.system_role === 'super_admin') return true;
  const allowed = getAccessibleProjectIds(user);
  return allowed.includes(projectId);
}

function parseIssue(row) {
  if (!row) return null;
  return {
    ...row,
    labels: (() => {
      try {
        return JSON.parse(row.labels || '[]');
      } catch {
        return [];
      }
    })(),
    custom_fields: (() => {
      try {
        return JSON.parse(row.custom_fields || '{}');
      } catch {
        return {};
      }
    })(),
    participants: db
      .prepare(
        `SELECT ip.user_id, ip.working_hours, u.name, u.email, u.initials, u.avatar_color, u.avatar_url, u.role
         FROM issue_participants ip
         JOIN users u ON u.id = ip.user_id
         WHERE ip.issue_id = ?
         ORDER BY ip.created_at ASC, u.name ASC`
      )
      .all(row.id),
  };
}

function syncIssueParticipants(issueId, participants, defaultWorkingHours = null) {
  if (!Array.isArray(participants)) return { addedUserIds: [] };
  const prevIds = new Set(
    db.prepare('SELECT user_id FROM issue_participants WHERE issue_id = ?').all(issueId).map((r) => r.user_id)
  );
  const seen = new Set();
  const normalized = [];
  for (const item of participants) {
    const uid = typeof item === 'string' ? item : item?.user_id;
    if (!uid || seen.has(uid)) continue;
    seen.add(uid);
    const rawWh = typeof item === 'object' && item !== null ? item.working_hours : undefined;
    const wh =
      rawWh !== undefined && rawWh !== null && rawWh !== '' && !Number.isNaN(Number(rawWh))
        ? Number(rawWh)
        : defaultWorkingHours !== undefined && defaultWorkingHours !== null && defaultWorkingHours !== ''
        ? Number(defaultWorkingHours)
        : null;
    normalized.push({ user_id: uid, working_hours: wh });
  }

  db.prepare('DELETE FROM issue_participants WHERE issue_id = ?').run(issueId);
  const ins = db.prepare(
    'INSERT INTO issue_participants (issue_id, user_id, working_hours) VALUES (?, ?, ?)'
  );
  const addedUserIds = [];
  for (const p of normalized) {
    ins.run(issueId, p.user_id, p.working_hours);
    if (!prevIds.has(p.user_id)) addedUserIds.push(p.user_id);
  }
  return { addedUserIds };
}

function parseField(row) {
  if (!row) return null;
  return {
    ...row,
    options: (() => {
      try {
        return JSON.parse(row.options || '[]');
      } catch {
        return [];
      }
    })(),
  };
}

function getUserName(userId) {
  if (!userId) return 'Unassigned';
  const u = db.prepare('SELECT name FROM users WHERE id = ?').get(userId);
  return u ? u.name : 'Unknown';
}

function getSprintName(sprintId) {
  if (!sprintId) return 'Backlog';
  const s = db.prepare('SELECT name FROM sprints WHERE id = ?').get(sprintId);
  return s ? s.name : 'Backlog';
}

function logActivity(issueId, projectId, actorId, action, field = null, oldValue = null, newValue = null) {
  db.prepare(`
    INSERT INTO activity_logs (id, issue_id, project_id, actor_id, action, field, old_value, new_value)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `).run(uid('log'), issueId, projectId, actorId || null, action, field, oldValue, newValue);
}

const DEFAULT_EMAIL_TEMPLATES = [
  {
    id: 'assigned',
    name: 'Task Assigned',
    description: 'Sent when a task is assigned to a user.',
    subject: '[HNW Task Tracker] {{issue_key}} assigned to you: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} assigned {{issue_key}} ("{{issue_title}}") in {{project_name}} to you.\n\nDetails: {{message}}\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'participated',
    name: 'Added as Participated',
    description: 'Sent when a user is added as Participated on a task.',
    subject: '[HNW Task Tracker] Added as Participated on {{issue_key}}: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} added you as Participated on {{issue_key}} ("{{issue_title}}") in {{project_name}}.\n\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'updated',
    name: 'Task Updated',
    description: 'Sent when status, priority, deadline, or fields change on a task.',
    subject: '[HNW Task Tracker] {{issue_key}} updated: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'commented',
    name: 'New Comment',
    description: 'Sent when someone comments on a task you are part of.',
    subject: '[HNW Task Tracker] New comment on {{issue_key}}: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'worklog',
    name: 'Work Logged',
    description: 'Sent when someone logs working time on a task you are part of.',
    subject: '[HNW Task Tracker] Work logged on {{issue_key}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'branch_created',
    name: 'GitHub Branch Created',
    description: 'Sent when a GitHub branch is created from a task.',
    subject: '[HNW Task Tracker] Branch created on {{issue_key}}: {{branch_name}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} created branch {{branch_name}} for {{issue_key}} ("{{issue_title}}") in {{project_name}}.\n\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'approval_requested',
    name: 'Task Pending Lead Approval',
    description: 'Sent to the Vertical Lead when a team member marks a task as completed.',
    subject: '[HNW Task Tracker] Approval needed for {{issue_key}}: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} marked {{issue_key}} ("{{issue_title}}") in {{project_name}} as completed and sent it to you for approval.\n\nReview in Tasks or view task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'approval_confirmed',
    name: 'Task Completion Confirmed',
    description: 'Sent when the Vertical Lead confirms task completion.',
    subject: '[HNW Task Tracker] {{issue_key}} completion confirmed',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} confirmed completion of {{issue_key}} ("{{issue_title}}") in {{project_name}}.\n\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'approval_returned',
    name: 'Task Returned by Lead',
    description: 'Sent when the Vertical Lead returns a task for rework.',
    subject: '[HNW Task Tracker] {{issue_key}} returned for rework',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} returned {{issue_key}} ("{{issue_title}}") in {{project_name}}{{reason}}.\n\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'task_deleted',
    name: 'Task Deleted',
    description: 'Sent when a task you are part of is moved to Deleted Tasks.',
    subject: '[HNW Task Tracker] {{issue_key}} moved to Deleted Tasks',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} moved {{issue_key}} ("{{issue_title}}") in {{project_name}} to Deleted Tasks.\n\n— HNW Task Tracker',
  },
  {
    id: 'task_restored',
    name: 'Task Restored',
    description: 'Sent when a deleted task you are part of is restored.',
    subject: '[HNW Task Tracker] {{issue_key}} restored: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} restored {{issue_key}} ("{{issue_title}}") in {{project_name}}.\n\nView task: {{issue_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'welcome',
    name: 'New User Added',
    description: 'Sent to a new user when their account is created from the Users page.',
    subject: '[HNW Task Tracker] Welcome to HNW Task Tracker, {{recipient_name}}!',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} created an account for you on HNW Task Tracker ({{system_role}}).\n\nEmail: {{user_email}}\nTemporary Password: {{temp_password}}\nSign in: {{login_url}}\n\n— HNW Task Tracker',
  },
  {
    id: 'password_reset',
    name: 'Password Reset',
    description: 'Sent when a user requests a password reset link.',
    subject: '[HNW Task Tracker] Reset your password',
    body: 'Hi {{recipient_name}},\n\nWe received a request to reset your HNW Task Tracker password.\n\nReset your password here: {{reset_url}}\n\nThis link expires in 1 hour. If you did not request this, you can ignore this email.\n\n— HNW Task Tracker',
  },
  {
    id: 'test',
    name: 'Test Email',
    description: 'Used when sending a test email from Email Configuration.',
    subject: '[HNW Task Tracker] Test Email Configuration',
    body: 'Hello {{recipient_name}},\n\nThis is a test email from HNW Task Tracker confirming your sender email configuration.\n\nSent by: {{actor_name}}\n\n— HNW Task Tracker',
  },
];

function ensureEmailTemplates() {
  const ins = db.prepare(
    'INSERT OR IGNORE INTO email_templates (id, name, description, subject, body, enabled) VALUES (?, ?, ?, ?, ?, 1)'
  );
  for (const t of DEFAULT_EMAIL_TEMPLATES) {
    ins.run(t.id, t.name, t.description, t.subject, t.body);
  }
}

function renderTemplate(str, vars) {
  return String(str || '').replace(/\{\{(\w+)\}\}/g, (_m, k) => (vars[k] !== undefined ? String(vars[k]) : ''));
}

function getEmailSettings() {
  let row = db.prepare("SELECT * FROM email_settings WHERE id = 'default'").get();
  if (!row) {
    db.prepare("INSERT INTO email_settings (id) VALUES ('default')").run();
    row = db.prepare("SELECT * FROM email_settings WHERE id = 'default'").get();
  }
  return row;
}

async function dispatchEmail({ to, subject, text, triggerType = 'test', vars = {} }) {
  ensureEmailTemplates();
  const s = getEmailSettings();
  if (triggerType !== 'test') {
    if (!s.enabled) return null;
    if (triggerType === 'assigned' && !s.notify_on_assign) return null;
    if ((triggerType === 'updated' || triggerType === 'worklog') && !s.notify_on_update) return null;
    if (triggerType === 'commented' && !s.notify_on_comment) return null;
  }

  const tpl = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(triggerType);
  if (tpl && !tpl.enabled) return null;
  const finalSubject = tpl ? renderTemplate(tpl.subject, vars) : subject;
  const finalText = tpl ? renderTemplate(tpl.body, vars) : text;

  let status = 'queued_local';
  let errorMessage = '';

  if (s.smtp_host && s.from_email) {
    try {
      const smtpPass = decryptSecret(s.smtp_pass);
      const transporter = nodemailer.createTransport({
        host: s.smtp_host,
        port: Number(s.smtp_port) || 587,
        secure: Boolean(s.smtp_secure),
        auth: s.smtp_user ? { user: s.smtp_user, pass: smtpPass } : undefined,
      });
      await transporter.sendMail({
        from: s.from_name ? `"${s.from_name}" <${s.from_email}>` : s.from_email,
        replyTo: s.reply_to || undefined,
        to,
        subject: finalSubject,
        text: finalText,
      });
      status = 'sent';
    } catch (err) {
      status = 'failed';
      errorMessage = err.message || 'SMTP error';
    }
  }

  const logId = uid('eml');
  db.prepare(`
    INSERT INTO email_logs (id, to_email, subject, body, status, error_message)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(logId, to, finalSubject, finalText, status, errorMessage);

  return db.prepare('SELECT * FROM email_logs WHERE id = ?').get(logId);
}

const DEFAULT_NOTIFICATION_TEMPLATES = [
  {
    id: 'assigned',
    name: 'Task Assigned',
    description: 'Bell notification when a task is assigned to a user',
    message_template: '{{actor_name}} assigned {{issue_key}}: "{{issue_title}}" to you',
  },
  {
    id: 'participated',
    name: 'Added as Participated',
    description: 'Bell notification when a user is added as Participated on a task',
    message_template: '{{actor_name}} added you as Participated on {{issue_key}}: "{{issue_title}}"',
  },
  {
    id: 'updated',
    name: 'Task Updated',
    description: 'Bell notification when a task is updated (status, priority, deadline, etc.)',
    message_template: '{{actor_name}} updated {{fields}} on {{issue_key}}',
  },
  {
    id: 'commented',
    name: 'New Comment',
    description: 'Bell notification when someone comments on a task',
    message_template: '{{actor_name}} commented on {{issue_key}}: "{{comment_preview}}"',
  },
  {
    id: 'worklog',
    name: 'Work Logged',
    description: 'Bell notification when working hours are logged on a task',
    message_template: '{{actor_name}} logged {{time_spent}} on {{issue_key}}',
  },
  {
    id: 'approval_requested',
    name: 'Task Pending Lead Approval',
    description: 'Bell notification sent to the Vertical Lead when a team member marks a task as completed',
    message_template: '{{actor_name}} completed {{issue_key}} ("{{issue_title}}") and sent it to you for approval',
  },
  {
    id: 'approval_confirmed',
    name: 'Task Completion Confirmed',
    description: 'Bell notification sent to the user when the Vertical Lead confirms task completion',
    message_template: '{{actor_name}} confirmed completion of {{issue_key}}: "{{issue_title}}"',
  },
  {
    id: 'approval_returned',
    name: 'Task Returned by Lead',
    description: 'Bell notification sent to the user when the Vertical Lead returns a task for rework',
    message_template: '{{actor_name}} returned {{issue_key}} ("{{issue_title}}"){{reason}}',
  },
  {
    id: 'branch_created',
    name: 'GitHub Branch Created',
    description: 'Bell notification when a GitHub branch is created on a task',
    message_template: '{{actor_name}} created branch {{branch_name}} on {{issue_key}}',
  },
  {
    id: 'task_deleted',
    name: 'Task Deleted',
    description: 'Bell notification when a task is moved to Deleted Tasks',
    message_template: '{{actor_name}} deleted {{issue_key}}: "{{issue_title}}"',
  },
  {
    id: 'task_restored',
    name: 'Task Restored',
    description: 'Bell notification when a deleted task is restored',
    message_template: '{{actor_name}} restored {{issue_key}}: "{{issue_title}}"',
  },
];

function ensureNotificationTemplates() {
  const ins = db.prepare(
    'INSERT OR IGNORE INTO notification_templates (id, name, description, message_template, enabled) VALUES (?, ?, ?, ?, 1)'
  );
  for (const t of DEFAULT_NOTIFICATION_TEMPLATES) {
    ins.run(t.id, t.name, t.description, t.message_template);
  }
}

function createNotification(userId, actorId, issueId, projectId, type, fallbackMessage, extraVars = {}) {
  if (!userId || userId === actorId) return;
  ensureNotificationTemplates();

  const targetUser = db.prepare('SELECT email, name FROM users WHERE id = ?').get(userId);
  const actorUser = actorId ? db.prepare('SELECT name FROM users WHERE id = ?').get(actorId) : null;
  const iss = issueId ? db.prepare('SELECT issue_key, title FROM issues WHERE id = ?').get(issueId) : null;
  const proj = projectId ? db.prepare('SELECT name FROM projects WHERE id = ?').get(projectId) : null;

  const appBase = (process.env.APP_URL || `http://localhost:${PORT}`).replace(/\/+$/, '');
  const vars = {
    recipient_name: targetUser?.name || 'User',
    actor_name: actorUser?.name || 'Someone',
    issue_key: iss?.issue_key || '',
    issue_title: iss?.title || '',
    project_name: proj?.name || '',
    message: fallbackMessage,
    issue_url: iss?.issue_key ? `${appBase}/browse/${iss.issue_key}` : `${appBase}/`,
    ...extraVars,
  };

  const ntfTpl = db.prepare('SELECT * FROM notification_templates WHERE id = ?').get(type);
  const finalBellMsg = ntfTpl ? renderTemplate(ntfTpl.message_template, vars) : fallbackMessage;
  vars.message = finalBellMsg;

  if (!ntfTpl || ntfTpl.enabled) {
    db.prepare(`
      INSERT INTO notifications (id, user_id, actor_id, issue_id, project_id, type, message)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(uid('ntf'), userId, actorId || null, issueId, projectId, type, finalBellMsg);
  }

  if (targetUser?.email) {
    dispatchEmail({
      to: targetUser.email,
      subject: `[HNW Task Tracker] ${finalBellMsg.slice(0, 70)}`,
      text: finalBellMsg,
      triggerType: type,
      vars,
    }).catch(() => {});
  }
}

function notifyIssueStakeholders(issue, actorId, type, fallbackMessage, extraVars = {}) {
  if (!issue) return;
  const recipientIds = new Set();
  if (issue.assignee_id) recipientIds.add(issue.assignee_id);
  if (issue.reporter_id) recipientIds.add(issue.reporter_id);
  const parts = db.prepare('SELECT user_id FROM issue_participants WHERE issue_id = ?').all(issue.id);
  for (const p of parts) recipientIds.add(p.user_id);
  for (const uidVal of recipientIds) {
    createNotification(uidVal, actorId, issue.id, issue.project_id, type, fallbackMessage, extraVars);
  }
}

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', (_req, res) => {
  return res.status(403).json({ error: 'Public registration is disabled. Please contact your Super Admin or Director.' });
});

app.post('/api/auth/login', authRateLimit, (req, res) => {
  const { email, password } = req.body;
  if (!email?.trim() || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = ?').get(email.trim().toLowerCase());
  if (!user || !verifyPassword(password, user.password_hash)) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  if (!user.is_active) {
    return res.status(403).json({ error: 'This account has been deactivated by a Super Admin.' });
  }
  const token = createSession(user.id);
  res.json({ token, user: sanitizeUser(user) });
});

app.post('/api/auth/logout', (req, res) => {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : '';
  if (token) db.prepare('DELETE FROM sessions WHERE token = ? OR token = ?').run(hashToken(token), token);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user });
});

app.post('/api/auth/forgot-password', authRateLimit, (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email is required.' });

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = ? AND is_active = 1').get(email);
  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    db.prepare(
      "INSERT INTO password_resets (token, user_id, expires_at, used) VALUES (?, ?, datetime('now', '+1 hour'), 0)"
    ).run(hashToken(token), user.id);

    const appBaseUrl = (
      process.env.APP_URL ||
      req.headers.origin ||
      `${req.protocol}://${req.get('host') || `localhost:${PORT}`}`
    ).replace(/\/+$/, '');
    const resetUrl = `${appBaseUrl}/reset-password?token=${token}`;
    dispatchEmail({
      to: user.email,
      subject: '[HNW Task Tracker] Reset your password',
      text: `Reset your password: ${resetUrl}`,
      triggerType: 'password_reset',
      vars: {
        recipient_name: user.name,
        user_email: user.email,
        reset_url: resetUrl,
        login_url: `${appBaseUrl}/`,
      },
    }).catch(() => {});
  }

  res.json({
    ok: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
  });
});

app.post('/api/auth/reset-password', authRateLimit, (req, res) => {
  const { token, password } = req.body;
  if (!token || !password || password.length < 6) {
    return res.status(400).json({ error: 'Valid reset token and new password (min 6 chars) are required.' });
  }
  const trimmedToken = token.trim();
  const row = db
    .prepare(
      "SELECT * FROM password_resets WHERE (token = ? OR token = ?) AND used = 0 AND expires_at > datetime('now')"
    )
    .get(hashToken(trimmedToken), trimmedToken);
  if (!row) {
    return res.status(400).json({ error: 'Reset link is invalid or has expired.' });
  }

  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(password), row.user_id);
  db.prepare('UPDATE password_resets SET used = 1 WHERE token = ?').run(row.token);
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(row.user_id);
  res.json({ ok: true, message: 'Password has been reset successfully. You can now log in.' });
});

app.post('/api/auth/change-password', requireAuth, (req, res) => {
  const { current_password, new_password } = req.body;
  if (!current_password || !new_password || new_password.length < 6) {
    return res.status(400).json({ error: 'Current password and new password (min 6 chars) are required.' });
  }
  const user = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!user || !verifyPassword(current_password, user.password_hash)) {
    return res.status(400).json({ error: 'Current password is incorrect.' });
  }
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hashPassword(new_password), user.id);
  res.json({ ok: true, message: 'Your password has been updated.' });
});

app.patch('/api/auth/profile', requireAuth, (req, res) => {
  const { name, role, phone, avatar_color, avatar_url, theme } = req.body;
  const current = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!current) return res.status(404).json({ error: 'User not found.' });

  const nextName = name !== undefined ? String(name).trim() : current.name;
  if (!nextName) return res.status(400).json({ error: 'Name is required.' });

  if (theme !== undefined && !['light', 'dark'].includes(theme)) {
    return res.status(400).json({ error: 'Invalid theme option. Must be light or dark.' });
  }
  const nextTheme = theme !== undefined ? theme : current.theme || 'light';
  const nextPhone = phone !== undefined ? String(phone || '').trim() : current.phone || '';

  const nextInitials = nextName
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .toUpperCase()
    .slice(0, 2);

  const nextRole = role !== undefined ? String(role).trim() || 'Member' : current.role;
  const nextColor = avatar_color !== undefined ? String(avatar_color).trim() || current.avatar_color : current.avatar_color;

  let nextAvatarUrl = current.avatar_url || '';
  if (avatar_url !== undefined) {
    const trimmedUrl = String(avatar_url || '').trim();
    if (trimmedUrl && !trimmedUrl.startsWith('data:image/') && !/^https?:\/\//i.test(trimmedUrl)) {
      return res.status(400).json({ error: 'Invalid profile photo format.' });
    }
    if (trimmedUrl.length > 2 * 1024 * 1024) {
      return res.status(400).json({ error: 'Profile photo is too large (max 2MB).' });
    }
    nextAvatarUrl = trimmedUrl;
  }

  db.prepare(
    'UPDATE users SET name = ?, initials = ?, role = ?, phone = ?, avatar_color = ?, avatar_url = ?, theme = ? WHERE id = ?'
  ).run(nextName, nextInitials, nextRole, nextPhone, nextColor, nextAvatarUrl, nextTheme, current.id);

  const updated = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(current.id));
  res.json({ user: updated });
});

app.get('/api/users/:id/profile', requireAuth, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found.' });
  const safeUser = sanitizeUser(target);

  const teamRows = db
    .prepare(
      `SELECT DISTINCT t.*
       FROM teams t
       LEFT JOIN team_members tm ON tm.team_id = t.id AND tm.user_id = ?
       LEFT JOIN team_directors td ON td.team_id = t.id AND td.user_id = ?
       WHERE tm.user_id IS NOT NULL OR td.user_id IS NOT NULL OR t.vertical_lead_id = ?
       ORDER BY t.name ASC`
    )
    .all(target.id, target.id, target.id);

  const teams = teamRows.map((t) => {
    const verticalLead = t.vertical_lead_id
      ? sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(t.vertical_lead_id))
      : null;
    const directors = db
      .prepare(
        `SELECT u.* FROM users u
         JOIN team_directors td ON td.user_id = u.id
         WHERE td.team_id = ? AND u.is_active = 1
         ORDER BY u.name ASC`
      )
      .all(t.id)
      .map(sanitizeUser);
    const isMember = Boolean(
      db.prepare('SELECT 1 FROM team_members WHERE team_id = ? AND user_id = ?').get(t.id, target.id)
    );
    return {
      id: t.id,
      name: t.name,
      color: t.color,
      require_lead_approval: Boolean(t.require_lead_approval),
      is_member: isMember,
      is_vertical_lead: t.vertical_lead_id === target.id,
      is_director: directors.some((d) => d.id === target.id),
      vertical_lead: verticalLead,
      directors,
    };
  });

  const directReportsMap = new Map();
  for (const t of teams) {
    if (t.is_vertical_lead) {
      const members = db
        .prepare(
          `SELECT u.* FROM users u
           JOIN team_members tm ON tm.user_id = u.id
           WHERE tm.team_id = ? AND u.id != ? AND u.is_active = 1`
        )
        .all(t.id, target.id);
      for (const m of members) directReportsMap.set(m.id, sanitizeUser(m));
    }
    if (t.is_director && t.vertical_lead && t.vertical_lead.id !== target.id) {
      directReportsMap.set(t.vertical_lead.id, t.vertical_lead);
    }
  }

  res.json({
    user: safeUser,
    teams,
    direct_reports: Array.from(directReportsMap.values()),
  });
});

// ==================== SUPER ADMIN & PROJECT MANAGER: USER & TEAM MANAGEMENT ====================

app.get('/api/admin/users', requireAdminOrPM, (_req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY created_at ASC, name ASC').all().map(sanitizeUser);
  res.json(users);
});

app.post('/api/admin/users', requireAdminOrPM, (req, res) => {
  const { name, email, phone = '', password, role = 'Developer', system_role = 'user', team_id = null, team_ids = [] } = req.body;
  if (!name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: 'Name and email are required.' });
  }
  if (password && password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const tempPassword = password && password.trim().length >= 6 ? password.trim() : generateRandomTempPassword(12);
  if (!VALID_ROLES.includes(system_role)) {
    return res.status(400).json({ error: 'Role must be super_admin, director, vertical_lead, or user.' });
  }
  if (req.user.system_role === 'vertical_lead' && system_role !== 'user') {
    return res.status(403).json({ error: 'Vertical Leads can only create User accounts.' });
  }
  if (req.user.system_role === 'director' && !['vertical_lead', 'user'].includes(system_role)) {
    return res.status(403).json({ error: 'Directors can only create Vertical Lead or User accounts.' });
  }
  let targetTeamIds = Array.from(
    new Set([
      ...(Array.isArray(team_ids) ? team_ids.filter(Boolean) : []),
      ...(team_id ? [team_id] : []),
    ])
  );
  if (req.user.system_role === 'director' || req.user.system_role === 'vertical_lead') {
    const allowedTeams = getUserManagedTeamIds(req.user.id);
    if (allowedTeams.length === 0) {
      return res.status(403).json({ error: 'You are not assigned to manage any team.' });
    }
    if (targetTeamIds.length === 0) {
      if (req.user.system_role === 'vertical_lead') {
        targetTeamIds = [allowedTeams[0]];
      } else {
        return res.status(400).json({ error: 'Please select at least one team you manage.' });
      }
    }
    if (targetTeamIds.some((tid) => !allowedTeams.includes(tid))) {
      return res.status(403).json({ error: 'You can only add users to teams you manage.' });
    }
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (existing) return res.status(409).json({ error: 'A user with this email already exists in the system.' });

  const parts = name.trim().split(/\s+/);
  const initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const id = uid('u');

  db.prepare(`
    INSERT INTO users (id, name, email, phone, initials, avatar_color, role, system_role, password_hash, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(id, name.trim(), cleanEmail, String(phone || '').trim(), initials, color, role.trim() || 'Developer', system_role, hashPassword(tempPassword));
  if (system_role === 'director') {
    const insDir = db.prepare('INSERT OR IGNORE INTO team_directors (team_id, user_id) VALUES (?, ?)');
    for (const tid of targetTeamIds) insDir.run(tid, id);
  } else {
    const insMem = db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
    for (const tid of targetTeamIds) {
      insMem.run(tid, id);
      if (system_role === 'vertical_lead') {
        db.prepare("UPDATE teams SET vertical_lead_id = ? WHERE id = ? AND (vertical_lead_id IS NULL OR vertical_lead_id = '')").run(id, tid);
      }
    }
  }

  const created = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  dispatchEmail({
    to: cleanEmail,
    subject: `[HNW Task Tracker] Welcome to HNW Task Tracker, ${name.trim()}!`,
    text: `Your account has been created.`,
    triggerType: 'welcome',
    vars: {
      recipient_name: name.trim(),
      actor_name: req.user.name,
      user_email: cleanEmail,
      temp_password: tempPassword,
      system_role: formatSystemRole(system_role),
      login_url: `http://localhost:${PORT}/`,
    },
  }).catch(() => {});
  res.status(201).json({ ...created, generated_temp_password: tempPassword });
});

app.patch('/api/admin/users/:id', requireSuperAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const { name, email, role, phone, system_role, is_active, password } = req.body;
  if (system_role && !VALID_ROLES.includes(system_role)) {
    return res.status(400).json({ error: 'Invalid system_role' });
  }
  if (target.id === req.user.id && system_role && system_role !== 'super_admin') {
    return res.status(400).json({ error: 'You cannot demote yourself from Super Admin.' });
  }
  if (target.id === req.user.id && is_active === 0) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  let nextEmail = null;
  if (email !== undefined) {
    const clean = String(email || '').trim().toLowerCase();
    if (!clean) return res.status(400).json({ error: 'Email cannot be empty.' });
    const dup = db.prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?').get(clean, target.id);
    if (dup) return res.status(409).json({ error: 'A user with this email already exists in the system.' });
    nextEmail = clean;
  }

  let nextInitials = null;
  if (name !== undefined && name.trim()) {
    const parts = name.trim().split(/\s+/);
    nextInitials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  }

  db.prepare(`
    UPDATE users
    SET name = COALESCE(?, name),
        initials = COALESCE(?, initials),
        email = COALESCE(?, email),
        role = COALESCE(?, role),
        phone = COALESCE(?, phone),
        system_role = COALESCE(?, system_role),
        is_active = COALESCE(?, is_active),
        password_hash = COALESCE(?, password_hash)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    nextInitials,
    nextEmail,
    role?.trim() || null,
    phone !== undefined ? String(phone || '').trim() : null,
    system_role || null,
    typeof is_active === 'number' || typeof is_active === 'boolean' ? (is_active ? 1 : 0) : null,
    password && password.length >= 6 ? hashPassword(password) : null,
    target.id
  );

  res.json(sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(target.id)));
});

app.delete('/api/admin/users/:id', requireSuperAdmin, (req, res) => {
  if (req.params.id === req.user.id) {
    return res.status(400).json({ error: 'You cannot delete your own account.' });
  }
  const target = db.prepare('SELECT id FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });
  db.prepare('DELETE FROM users WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ==================== SUPER ADMIN: TEAM MANAGEMENT ====================

function hydrateTeam(team) {
  if (!team) return null;
  const director_ids = db.prepare('SELECT user_id FROM team_directors WHERE team_id = ?').all(team.id).map((r) => r.user_id);
  const member_ids = db.prepare('SELECT user_id FROM team_members WHERE team_id = ?').all(team.id).map((r) => r.user_id);
  const project_ids = db.prepare('SELECT project_id FROM team_projects WHERE team_id = ?').all(team.id).map((r) => r.project_id);
  return {
    ...team,
    require_lead_approval: Boolean(team.require_lead_approval),
    director_ids,
    vertical_lead_id: team.vertical_lead_id || null,
    member_ids,
    project_ids,
  };
}

function findApprovalTeamForIssue(projectId, actorId, assigneeId) {
  const candidates = db
    .prepare(
      `SELECT t.*
       FROM teams t
       JOIN team_projects tp ON tp.team_id = t.id
       WHERE tp.project_id = ?
         AND t.require_lead_approval = 1
         AND t.vertical_lead_id IS NOT NULL
         AND t.vertical_lead_id != ''`
    )
    .all(projectId);
  if (candidates.length === 0) return null;

  for (const t of candidates) {
    const hasActor = actorId
      ? db.prepare('SELECT 1 FROM team_members WHERE team_id = ? AND user_id = ?').get(t.id, actorId)
      : null;
    const hasAssignee = assigneeId
      ? db.prepare('SELECT 1 FROM team_members WHERE team_id = ? AND user_id = ?').get(t.id, assigneeId)
      : null;
    if (hasActor || hasAssignee) return t;
  }
  return candidates[0];
}

app.get('/api/admin/teams', requireAdminOrPM, (req, res) => {
  if (req.user.system_role === 'super_admin') {
    const teams = db.prepare('SELECT * FROM teams ORDER BY created_at ASC, name ASC').all().map(hydrateTeam);
    return res.json(teams);
  }
  const teamIds = getUserManagedTeamIds(req.user.id);
  if (teamIds.length === 0) return res.json([]);
  const placeholders = teamIds.map(() => '?').join(',');
  const teams = db
    .prepare(`SELECT * FROM teams WHERE id IN (${placeholders}) ORDER BY created_at ASC, name ASC`)
    .all(...teamIds)
    .map(hydrateTeam);
  res.json(teams);
});

app.post('/api/admin/teams', requireSuperAdmin, (req, res) => {
  const { name, description = '', color = '#2dbb99', director_ids = [], vertical_lead_id = null, member_ids = [], project_ids = [], require_lead_approval = false } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Team name is required.' });
  const id = uid('team');
  try {
    db.prepare('INSERT INTO teams (id, name, description, color, vertical_lead_id, require_lead_approval) VALUES (?, ?, ?, ?, ?, ?)').run(
      id,
      name.trim(),
      description.trim(),
      color,
      vertical_lead_id || null,
      require_lead_approval ? 1 : 0
    );
    const insDir = db.prepare('INSERT OR IGNORE INTO team_directors (team_id, user_id) VALUES (?, ?)');
    for (const dId of director_ids) insDir.run(id, dId);

    const insMember = db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
    for (const uId of member_ids) insMember.run(id, uId);

    const insProj = db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)');
    for (const pId of project_ids) insProj.run(id, pId);

    res.status(201).json(hydrateTeam(db.prepare('SELECT * FROM teams WHERE id = ?').get(id)));
  } catch (err) {
    res.status(400).json({ error: 'Team name already exists.' });
  }
});

app.patch('/api/admin/teams/:id', requireAdminOrPM, (req, res) => {
  const existing = db.prepare('SELECT * FROM teams WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Team not found' });

  if (req.user.system_role !== 'super_admin') {
    const allowedTeams = getUserManagedTeamIds(req.user.id);
    if (!allowedTeams.includes(existing.id)) {
      return res.status(403).json({ error: 'You can only manage teams assigned to you.' });
    }
  }

  const { name, description, color, director_ids, vertical_lead_id, member_ids, project_ids, require_lead_approval } = req.body;
  try {
    db.prepare(`
      UPDATE teams
      SET name = COALESCE(?, name),
          description = COALESCE(?, description),
          color = COALESCE(?, color),
          vertical_lead_id = ?,
          require_lead_approval = COALESCE(?, require_lead_approval)
      WHERE id = ?
    `).run(
      name?.trim() || null,
      description !== undefined ? description.trim() : null,
      color || null,
      vertical_lead_id !== undefined ? vertical_lead_id || null : existing.vertical_lead_id || null,
      require_lead_approval !== undefined ? (require_lead_approval ? 1 : 0) : null,
      existing.id
    );

    if (Array.isArray(director_ids) && req.user.system_role === 'super_admin') {
      db.prepare('DELETE FROM team_directors WHERE team_id = ?').run(existing.id);
      const insDir = db.prepare('INSERT OR IGNORE INTO team_directors (team_id, user_id) VALUES (?, ?)');
      for (const dId of director_ids) insDir.run(existing.id, dId);
    }

    if (Array.isArray(member_ids)) {
      db.prepare('DELETE FROM team_members WHERE team_id = ?').run(existing.id);
      const insMember = db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
      for (const uId of member_ids) insMember.run(existing.id, uId);
    }

    if (Array.isArray(project_ids)) {
      db.prepare('DELETE FROM team_projects WHERE team_id = ?').run(existing.id);
      const insProj = db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)');
      for (const pId of project_ids) insProj.run(existing.id, pId);
    }

    res.json(hydrateTeam(db.prepare('SELECT * FROM teams WHERE id = ?').get(existing.id)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/admin/teams/:id', requireSuperAdmin, (req, res) => {
  db.prepare('DELETE FROM teams WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ==================== SUPER ADMIN: DELETED TASKS (TRASH & RESTORE) ====================

app.get('/api/admin/deleted-issues', requireSuperAdmin, (_req, res) => {
  const rows = db.prepare(`
    SELECT i.*,
           p.key as project_key, p.name as project_name,
           du.name as deleted_by_name, du.initials as deleted_by_initials, du.avatar_color as deleted_by_color,
           au.name as assignee_name, ru.name as reporter_name
    FROM issues i
    JOIN projects p ON p.id = i.project_id
    LEFT JOIN users du ON du.id = i.deleted_by
    LEFT JOIN users au ON au.id = i.assignee_id
    LEFT JOIN users ru ON ru.id = i.reporter_id
    WHERE i.deleted_at IS NOT NULL
    ORDER BY i.deleted_at DESC
  `).all().map(parseIssue);
  res.json(rows);
});

app.post('/api/admin/deleted-issues/:id/restore', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Deleted task not found' });

  db.prepare("UPDATE issues SET deleted_at = NULL, deleted_by = NULL, updated_at = datetime('now') WHERE id = ?").run(
    existing.id
  );
  logActivity(existing.id, existing.project_id, req.user.id, 'restored', null, null, existing.issue_key);
  notifyIssueStakeholders(
    existing,
    req.user.id,
    'task_restored',
    `${req.user.name} restored ${existing.issue_key}: "${existing.title}"`
  );
  res.json(parseIssue(db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id)));
});

app.delete('/api/admin/deleted-issues/:id', requireSuperAdmin, (req, res) => {
  const existing = db.prepare('SELECT id FROM issues WHERE id = ? AND deleted_at IS NOT NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Deleted task not found' });
  db.prepare('DELETE FROM issues WHERE id = ?').run(existing.id);
  res.json({ purged: true });
});

// ==================== SUPER ADMIN: EMAIL CONFIGURATION ====================

app.get('/api/admin/email-settings', requireSuperAdmin, (_req, res) => {
  const s = getEmailSettings();
  const { smtp_pass, ...safe } = s;
  res.json({ ...safe, has_smtp_pass: Boolean(smtp_pass) });
});

app.patch('/api/admin/email-settings', requireSuperAdmin, (req, res) => {
  const current = getEmailSettings();
  const {
    enabled,
    from_name,
    from_email,
    reply_to,
    smtp_host,
    smtp_port,
    smtp_secure,
    smtp_user,
    smtp_pass,
    notify_on_assign,
    notify_on_update,
    notify_on_comment,
  } = req.body;

  db.prepare(`
    UPDATE email_settings
    SET enabled = ?,
        from_name = ?,
        from_email = ?,
        reply_to = ?,
        smtp_host = ?,
        smtp_port = ?,
        smtp_secure = ?,
        smtp_user = ?,
        smtp_pass = ?,
        notify_on_assign = ?,
        notify_on_update = ?,
        notify_on_comment = ?,
        updated_at = datetime('now')
    WHERE id = 'default'
  `).run(
    enabled !== undefined ? (enabled ? 1 : 0) : current.enabled,
    from_name !== undefined ? String(from_name).trim() : current.from_name,
    from_email !== undefined ? String(from_email).trim() : current.from_email,
    reply_to !== undefined ? String(reply_to).trim() : current.reply_to,
    smtp_host !== undefined ? String(smtp_host).trim() : current.smtp_host,
    smtp_port !== undefined ? Number(smtp_port) || 587 : current.smtp_port,
    smtp_secure !== undefined ? (smtp_secure ? 1 : 0) : current.smtp_secure,
    smtp_user !== undefined ? String(smtp_user).trim() : current.smtp_user,
    smtp_pass ? encryptSecret(String(smtp_pass)) : current.smtp_pass,
    notify_on_assign !== undefined ? (notify_on_assign ? 1 : 0) : current.notify_on_assign,
    notify_on_update !== undefined ? (notify_on_update ? 1 : 0) : current.notify_on_update,
    notify_on_comment !== undefined ? (notify_on_comment ? 1 : 0) : current.notify_on_comment
  );

  const updated = getEmailSettings();
  const { smtp_pass: _p, ...safe } = updated;
  res.json({ ...safe, has_smtp_pass: Boolean(_p) });
});

app.post('/api/admin/email-settings/test', requireSuperAdmin, async (req, res) => {
  const to = (req.body.to_email || req.user.email || '').trim();
  if (!to) return res.status(400).json({ error: 'Recipient email is required.' });
  const log = await dispatchEmail({
    to,
    subject: '[HNW Task Tracker] Test Email Configuration',
    text: `Hello,\n\nThis is a test email from HNW Task Tracker confirming your sender email configuration.`,
    triggerType: 'test',
    vars: {
      recipient_name: to,
      actor_name: `${req.user.name} (${req.user.email})`,
      issue_key: 'CORE-1',
      issue_title: 'Sample Task',
      project_name: 'Core Platform',
      message: 'Test email configuration check',
      issue_url: `http://localhost:${PORT}`,
    },
  });
  res.json(log);
});

app.get('/api/admin/email-logs', requireSuperAdmin, (req, res) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(req.query.pageSize, 10) || 25));
  const q = (req.query.q || '').trim().toLowerCase();
  const status = (req.query.status || 'ALL').trim();
  const from = (req.query.from || '').trim();
  const to = (req.query.to || '').trim();

  const where = ['1=1'];
  const params = [];

  if (status && status !== 'ALL') {
    where.push('status = ?');
    params.push(status);
  }
  if (q) {
    where.push('(LOWER(to_email) LIKE ? OR LOWER(subject) LIKE ? OR LOWER(body) LIKE ?)');
    const like = `%${q}%`;
    params.push(like, like, like);
  }
  if (from) {
    where.push("substr(created_at, 1, 10) >= ?");
    params.push(from);
  }
  if (to) {
    where.push("substr(created_at, 1, 10) <= ?");
    params.push(to);
  }

  const whereSql = where.join(' AND ');
  const total = db.prepare(`SELECT COUNT(*) as c FROM email_logs WHERE ${whereSql}`).get(...params).c;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * pageSize;

  const items = db
    .prepare(
      `SELECT id, to_email, subject, body, status, error_message, created_at
       FROM email_logs
       WHERE ${whereSql}
       ORDER BY created_at DESC, rowid DESC
       LIMIT ? OFFSET ?`
    )
    .all(...params, pageSize, offset);

  res.json({ items, total, page: safePage, pageSize, totalPages });
});

// ==================== SUPER ADMIN: TEAM & PROJECT PROGRESS DASHBOARD ====================

function buildIssueDateWhere(query, alias = 'i') {
  const clauses = [];
  const params = [];
  const createdFrom = String(query.createdFrom || '').trim();
  const createdTo = String(query.createdTo || '').trim();
  const startFrom = String(query.startFrom || '').trim();
  const startTo = String(query.startTo || '').trim();
  const dueFrom = String(query.dueFrom || '').trim();
  const dueTo = String(query.dueTo || '').trim();

  if (createdFrom) {
    clauses.push(`substr(${alias}.created_at, 1, 10) >= ?`);
    params.push(createdFrom);
  }
  if (createdTo) {
    clauses.push(`substr(${alias}.created_at, 1, 10) <= ?`);
    params.push(createdTo);
  }
  if (startFrom) {
    clauses.push(`${alias}.start_date IS NOT NULL AND ${alias}.start_date != '' AND ${alias}.start_date >= ?`);
    params.push(startFrom);
  }
  if (startTo) {
    clauses.push(`${alias}.start_date IS NOT NULL AND ${alias}.start_date != '' AND ${alias}.start_date <= ?`);
    params.push(startTo);
  }
  if (dueFrom) {
    clauses.push(`${alias}.due_date IS NOT NULL AND ${alias}.due_date != '' AND ${alias}.due_date >= ?`);
    params.push(dueFrom);
  }
  if (dueTo) {
    clauses.push(`${alias}.due_date IS NOT NULL AND ${alias}.due_date != '' AND ${alias}.due_date <= ?`);
    params.push(dueTo);
  }
  return { clauses, params };
}

app.get('/api/admin/dashboard', requireSuperAdmin, (req, res) => {
  const teams = db.prepare('SELECT * FROM teams ORDER BY created_at ASC, name ASC').all();
  const projects = db.prepare('SELECT * FROM projects ORDER BY created_at ASC').all().map(sanitizeProject);
  const users = db.prepare('SELECT * FROM users WHERE is_active = 1 ORDER BY name ASC').all().map(sanitizeUser);
  const userMap = new Map(users.map((u) => [u.id, u]));
  const dateFilter = buildIssueDateWhere(req.query, 'i');
  const issueWhere = ['i.deleted_at IS NULL', ...dateFilter.clauses].join(' AND ');
  const issues = db
    .prepare(
      `SELECT i.id, i.project_id, i.assignee_id, i.status, i.priority, i.due_date, i.story_points, i.working_hours,
              (SELECT COALESCE(SUM(w.time_spent_minutes), 0) FROM worklogs w WHERE w.issue_id = i.id) as logged_minutes
       FROM issues i
       WHERE ${issueWhere}`
    )
    .all(...dateFilter.params);

  const today = new Date().toISOString().slice(0, 10);

  const projectStatsMap = new Map();
  for (const p of projects) {
    const pIssues = issues.filter((i) => i.project_id === p.id);
    const total = pIssues.length;
    const todo = pIssues.filter((i) => i.status === 'TODO').length;
    const inProgress = pIssues.filter((i) => i.status === 'IN_PROGRESS').length;
    const inReview = pIssues.filter((i) => i.status === 'IN_REVIEW').length;
    const done = pIssues.filter((i) => i.status === 'DONE').length;
    const overdue = pIssues.filter((i) => i.status !== 'DONE' && i.due_date && i.due_date < today).length;
    const workingHours = pIssues.reduce((acc, i) => acc + (i.working_hours || 0), 0);
    const loggedMinutes = pIssues.reduce((acc, i) => acc + (i.logged_minutes || 0), 0);
    const storyPoints = pIssues.reduce((acc, i) => acc + (i.story_points || 0), 0);
    const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;

    projectStatsMap.set(p.id, {
      ...p,
      stats: {
        total,
        todo,
        inProgress,
        inReview,
        done,
        overdue,
        workingHours,
        loggedMinutes,
        storyPoints,
        completionPct,
      },
    });
  }

  const teamCards = teams.map((t) => {
    const memberIds = db.prepare('SELECT user_id FROM team_members WHERE team_id = ?').all(t.id).map((r) => r.user_id);
    const memberCount = memberIds.length;
    const projIds = db.prepare('SELECT project_id FROM team_projects WHERE team_id = ?').all(t.id).map((r) => r.project_id);
    const projSet = new Set(projIds);
    const teamProjects = projIds.map((pid) => projectStatsMap.get(pid)).filter(Boolean);

    const members = memberIds
      .map((uid) => userMap.get(uid))
      .filter(Boolean)
      .map((u) => {
        const mIssues = issues.filter(
          (i) => i.assignee_id === u.id && (projSet.size === 0 || projSet.has(i.project_id))
        );
        const total = mIssues.length;
        const todo = mIssues.filter((i) => i.status === 'TODO').length;
        const inProgress = mIssues.filter((i) => i.status === 'IN_PROGRESS').length;
        const inReview = mIssues.filter((i) => i.status === 'IN_REVIEW').length;
        const done = mIssues.filter((i) => i.status === 'DONE').length;
        const overdue = mIssues.filter((i) => i.status !== 'DONE' && i.due_date && i.due_date < today).length;
        const workingHours = mIssues.reduce((acc, i) => acc + (i.working_hours || 0), 0);
        const loggedMinutes = mIssues.reduce((acc, i) => acc + (i.logged_minutes || 0), 0);
        const completionPct = total > 0 ? Math.round((done / total) * 100) : 0;
        return {
          ...u,
          stats: { total, todo, inProgress, inReview, done, overdue, workingHours, loggedMinutes, completionPct },
        };
      });

    const agg = teamProjects.reduce(
      (acc, p) => {
        acc.total += p.stats.total;
        acc.todo += p.stats.todo;
        acc.inProgress += p.stats.inProgress;
        acc.inReview += p.stats.inReview;
        acc.done += p.stats.done;
        acc.overdue += p.stats.overdue;
        acc.workingHours += p.stats.workingHours;
        acc.loggedMinutes += p.stats.loggedMinutes;
        acc.storyPoints += p.stats.storyPoints;
        return acc;
      },
      { total: 0, todo: 0, inProgress: 0, inReview: 0, done: 0, overdue: 0, workingHours: 0, loggedMinutes: 0, storyPoints: 0 }
    );
    agg.completionPct = agg.total > 0 ? Math.round((agg.done / agg.total) * 100) : 0;

    return {
      ...t,
      memberCount,
      projects: teamProjects,
      members,
      stats: agg,
    };
  });

  const overall = {
    teamCount: teams.length,
    projectCount: projects.length,
    totalIssues: issues.length,
    doneIssues: issues.filter((i) => i.status === 'DONE').length,
    overdueIssues: issues.filter((i) => i.status !== 'DONE' && i.due_date && i.due_date < today).length,
    workingHours: issues.reduce((acc, i) => acc + (i.working_hours || 0), 0),
    loggedMinutes: issues.reduce((acc, i) => acc + (i.logged_minutes || 0), 0),
  };
  overall.completionPct = overall.totalIssues > 0 ? Math.round((overall.doneIssues / overall.totalIssues) * 100) : 0;

  res.json({ overall, teams: teamCards });
});

// ==================== SUPER ADMIN: TEAM WORKLOAD REPORT (LOGGED WORKING HOURS) ====================

app.get('/api/admin/workload', requireSuperAdmin, (req, res) => {
  const from = String(req.query.from || '').trim();
  const to = String(req.query.to || '').trim();
  const projectId = String(req.query.projectId || '').trim();
  const rawLabels = String(req.query.labels || '').trim();
  const labelFilterList = rawLabels ? rawLabels.split(',').map((s) => s.trim()).filter(Boolean) : [];

  const teams = db.prepare('SELECT * FROM teams ORDER BY created_at ASC, name ASC').all();
  const users = db.prepare('SELECT * FROM users WHERE is_active = 1 ORDER BY name ASC').all().map(sanitizeUser);
  const userMap = new Map(users.map((u) => [u.id, u]));

  const taskDateFilter = buildIssueDateWhere(req.query, 'i');
  const where = ['i.deleted_at IS NULL', ...taskDateFilter.clauses];
  const params = [...taskDateFilter.params];
  if (from) {
    where.push('substr(w.created_at, 1, 10) >= ?');
    params.push(from);
  }
  if (to) {
    where.push('substr(w.created_at, 1, 10) <= ?');
    params.push(to);
  }
  if (projectId && projectId !== 'ALL') {
    where.push('i.project_id = ?');
    params.push(projectId);
  }

  let worklogs = db
    .prepare(
      `SELECT w.id, w.issue_id, w.author_id, w.time_spent_minutes, w.time_spent_display, w.description, w.created_at,
              i.project_id, i.issue_key, i.title as issue_title, i.labels as issue_labels
       FROM worklogs w
       JOIN issues i ON i.id = w.issue_id
       WHERE ${where.join(' AND ')}
       ORDER BY w.created_at DESC`
    )
    .all(...params);

  const issueWhere = ['i.deleted_at IS NULL', ...taskDateFilter.clauses].join(' AND ');
  let issues = db
    .prepare(`SELECT i.id, i.project_id, i.assignee_id, i.status, i.labels FROM issues i WHERE ${issueWhere}`)
    .all(...taskDateFilter.params);

  if (labelFilterList.length > 0) {
    const matchesLabels = (raw) => {
      let arr = [];
      try {
        arr = JSON.parse(raw || '[]');
      } catch {
        arr = [];
      }
      return labelFilterList.some((lf) => (lf === 'UNLABELED' ? arr.length === 0 : arr.includes(lf)));
    };
    worklogs = worklogs.filter((w) => matchesLabels(w.issue_labels));
    issues = issues.filter((i) => matchesLabels(i.labels));
  }

  const availableLabels = db
    .prepare('SELECT DISTINCT name FROM project_labels ORDER BY LOWER(name) ASC')
    .all()
    .map((r) => r.name);

  const teamRows = teams.map((t) => {
    const memberIds = db.prepare('SELECT user_id FROM team_members WHERE team_id = ?').all(t.id).map((r) => r.user_id);
    const projIds = db.prepare('SELECT project_id FROM team_projects WHERE team_id = ?').all(t.id).map((r) => r.project_id);
    const projSet = new Set(projIds);

    const teamWorklogs = worklogs.filter((w) =>
      projectId && projectId !== 'ALL'
        ? w.project_id === projectId
        : projSet.size > 0
        ? projSet.has(w.project_id)
        : true
    );

    const memberBreakdownRaw = memberIds
      .map((uid) => userMap.get(uid))
      .filter(Boolean)
      .map((u) => {
        const userTeamLogs = teamWorklogs.filter((w) => w.author_id === u.id);
        const userAllLogs = worklogs.filter((w) => w.author_id === u.id);
        const loggedMinutes = userTeamLogs.reduce((sum, w) => sum + (w.time_spent_minutes || 0), 0);
        const allLoggedMinutes = userAllLogs.reduce((sum, w) => sum + (w.time_spent_minutes || 0), 0);

        const userIssues = issues.filter(
          (i) => i.assignee_id === u.id && (projectId && projectId !== 'ALL' ? i.project_id === projectId : projSet.has(i.project_id))
        );
        const tasksAssigned = userIssues.length;
        const tasksDone = userIssues.filter((i) => i.status === 'DONE').length;

        // Top tasks by logged minutes
        const taskMap = new Map();
        for (const w of userTeamLogs) {
          const cur = taskMap.get(w.issue_id) || {
            issue_id: w.issue_id,
            issue_key: w.issue_key,
            issue_title: w.issue_title,
            minutes: 0,
          };
          cur.minutes += w.time_spent_minutes || 0;
          taskMap.set(w.issue_id, cur);
        }
        const topTasks = Array.from(taskMap.values())
          .sort((a, b) => b.minutes - a.minutes)
          .slice(0, 5);

        return {
          ...u,
          loggedMinutes,
          allLoggedMinutes,
          entriesCount: userTeamLogs.length,
          tasksAssigned,
          tasksDone,
          topTasks,
        };
      });

    const totalLoggedMinutes = memberBreakdownRaw.reduce((sum, m) => sum + m.loggedMinutes, 0);
    const totalEntries = memberBreakdownRaw.reduce((sum, m) => sum + m.entriesCount, 0);
    const avgMinutesPerMember =
      memberBreakdownRaw.length > 0 ? Math.round(totalLoggedMinutes / memberBreakdownRaw.length) : 0;

    const members = memberBreakdownRaw
      .map((m) => ({
        ...m,
        sharePct: totalLoggedMinutes > 0 ? Math.round((m.loggedMinutes / totalLoggedMinutes) * 100) : 0,
      }))
      .sort((a, b) => b.loggedMinutes - a.loggedMinutes || a.name.localeCompare(b.name));

    return {
      ...t,
      projectIds: projIds,
      projectCount: projIds.length,
      memberCount: members.length,
      totalLoggedMinutes,
      totalEntries,
      avgMinutesPerMember,
      members,
    };
  });

  const activeMemberIds = new Set();
  let totalLoggedMinutes = 0;
  let totalEntries = 0;
  for (const t of teamRows) {
    totalLoggedMinutes += t.totalLoggedMinutes;
    totalEntries += t.totalEntries;
    for (const m of t.members) {
      if (m.loggedMinutes > 0) activeMemberIds.add(m.id);
    }
  }

  res.json({
    availableLabels,
    overall: {
      teamCount: teamRows.length,
      totalLoggedMinutes,
      totalEntries,
      activeMembersCount: activeMemberIds.size,
    },
    teams: teamRows,
  });
});

app.get('/api/admin/email-templates', requireSuperAdmin, (_req, res) => {
  ensureEmailTemplates();
  res.json(db.prepare('SELECT * FROM email_templates ORDER BY rowid ASC').all());
});

app.patch('/api/admin/email-templates/:id', requireSuperAdmin, (req, res) => {
  ensureEmailTemplates();
  const existing = db.prepare('SELECT * FROM email_templates WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Template not found' });
  const { subject, body, enabled } = req.body;
  if (subject !== undefined && !subject.trim()) {
    return res.status(400).json({ error: 'Subject cannot be empty.' });
  }
  if (body !== undefined && !body.trim()) {
    return res.status(400).json({ error: 'Body cannot be empty.' });
  }
  db.prepare("UPDATE email_templates SET subject = ?, body = ?, enabled = ?, updated_at = datetime('now') WHERE id = ?").run(
    subject !== undefined ? subject.trim() : existing.subject,
    body !== undefined ? body : existing.body,
    enabled !== undefined ? (enabled ? 1 : 0) : existing.enabled,
    existing.id
  );
  res.json(db.prepare('SELECT * FROM email_templates WHERE id = ?').get(existing.id));
});

app.post('/api/admin/email-templates/:id/reset', requireSuperAdmin, (req, res) => {
  ensureEmailTemplates();
  const def = DEFAULT_EMAIL_TEMPLATES.find((t) => t.id === req.params.id);
  if (!def) return res.status(404).json({ error: 'Default template not found' });
  db.prepare("UPDATE email_templates SET subject = ?, body = ?, enabled = 1, updated_at = datetime('now') WHERE id = ?").run(
    def.subject,
    def.body,
    def.id
  );
  res.json(db.prepare('SELECT * FROM email_templates WHERE id = ?').get(def.id));
});

app.get('/api/admin/notification-templates', requireSuperAdmin, (_req, res) => {
  ensureNotificationTemplates();
  res.json(db.prepare('SELECT * FROM notification_templates ORDER BY rowid ASC').all());
});

app.patch('/api/admin/notification-templates/:id', requireSuperAdmin, (req, res) => {
  ensureNotificationTemplates();
  const existing = db.prepare('SELECT * FROM notification_templates WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Notification template not found' });
  const { message_template, enabled } = req.body;
  if (message_template !== undefined && !String(message_template).trim()) {
    return res.status(400).json({ error: 'Notification message template cannot be empty.' });
  }
  db.prepare(
    "UPDATE notification_templates SET message_template = ?, enabled = ?, updated_at = datetime('now') WHERE id = ?"
  ).run(
    message_template !== undefined ? String(message_template).trim() : existing.message_template,
    enabled !== undefined ? (enabled ? 1 : 0) : existing.enabled,
    existing.id
  );
  res.json(db.prepare('SELECT * FROM notification_templates WHERE id = ?').get(existing.id));
});

app.post('/api/admin/notification-templates/:id/reset', requireSuperAdmin, (req, res) => {
  ensureNotificationTemplates();
  const def = DEFAULT_NOTIFICATION_TEMPLATES.find((t) => t.id === req.params.id);
  if (!def) return res.status(404).json({ error: 'Default notification template not found' });
  db.prepare(
    "UPDATE notification_templates SET message_template = ?, enabled = 1, updated_at = datetime('now') WHERE id = ?"
  ).run(def.message_template, def.id);
  res.json(db.prepare('SELECT * FROM notification_templates WHERE id = ?').get(def.id));
});

// ==================== BOOTSTRAP & SPACES/PROJECTS ====================

app.get('/api/bootstrap', requireAuth, (req, res) => {
  const allowedIds = getAccessibleProjectIds(req.user);
  const users = db.prepare('SELECT * FROM users WHERE is_active = 1 ORDER BY name ASC').all().map(sanitizeUser);
  let spaces = db.prepare('SELECT * FROM spaces ORDER BY created_at ASC').all();
  let projects = db.prepare('SELECT * FROM projects ORDER BY created_at ASC').all().map(sanitizeProject);
  let sprints = db.prepare('SELECT * FROM sprints ORDER BY created_at ASC').all();
  let projectLabels = db.prepare('SELECT * FROM project_labels ORDER BY name ASC').all();
  let projectFields = db.prepare('SELECT * FROM project_fields ORDER BY position ASC, created_at ASC').all().map(parseField);
  let recentActivity = db.prepare(`
    SELECT a.*, u.name as actor_name, u.initials as actor_initials, u.avatar_color as actor_color,
           i.issue_key, i.title as issue_title, p.key as project_key
    FROM activity_logs a
    LEFT JOIN users u ON u.id = a.actor_id
    LEFT JOIN issues i ON i.id = a.issue_id
    LEFT JOIN projects p ON p.id = a.project_id
    ORDER BY a.created_at DESC
    LIMIT 30
  `).all();

  if (allowedIds !== null) {
    const allowedSet = new Set(allowedIds);
    projects = projects.filter((p) => allowedSet.has(p.id));
    const visibleSpaceIds = new Set(projects.map((p) => p.space_id));
    spaces = spaces.filter((s) => visibleSpaceIds.has(s.id));
    sprints = sprints.filter((s) => allowedSet.has(s.project_id));
    projectLabels = projectLabels.filter((l) => allowedSet.has(l.project_id));
    projectFields = projectFields.filter((f) => allowedSet.has(f.project_id));
    recentActivity = recentActivity.filter((a) => allowedSet.has(a.project_id));
  }

  let teams = db.prepare('SELECT * FROM teams ORDER BY created_at ASC, name ASC').all().map(hydrateTeam);
  if (req.user.system_role !== 'super_admin') {
    const myTeamIds = new Set(getUserManagedTeamIds(req.user.id));
    teams = teams.filter((t) => myTeamIds.has(t.id));
  }

  res.json({ users, spaces, projects, sprints, projectLabels, projectFields, recentActivity, teams });
});

app.post('/api/spaces', requireAuth, (req, res) => {
  const { name, key, description = '', color = '#2dbb99' } = req.body;
  if (!name?.trim() || !key?.trim()) {
    return res.status(400).json({ error: 'Space name and key are required.' });
  }
  const cleanKey = key.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
  const id = uid('sp');
  try {
    db.prepare('INSERT INTO spaces (id, name, key, description, color) VALUES (?, ?, ?, ?, ?)').run(
      id,
      name.trim(),
      cleanKey,
      description.trim(),
      color
    );
    res.status(201).json(db.prepare('SELECT * FROM spaces WHERE id = ?').get(id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.post('/api/projects', requireAuth, (req, res) => {
  const {
    space_id,
    team_ids = [],
    name,
    key,
    description = '',
    lead_id = null,
    type = 'scrum',
    avatar_color = '#2dbb99',
    github_repo = '',
    github_default_branch = 'main',
  } = req.body;
  const resolvedSpaceId = space_id || db.prepare('SELECT id FROM spaces LIMIT 1').get()?.id;
  if (!resolvedSpaceId || !name?.trim() || !key?.trim()) {
    return res.status(400).json({ error: 'Project name and key are required.' });
  }
  const cleanKey = key.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 10);
  if (!cleanKey) {
    return res.status(400).json({ error: 'Project key must contain alphanumeric characters.' });
  }
  const id = uid('proj');
  try {
    db.prepare(`
      INSERT INTO projects (id, space_id, name, key, description, lead_id, type, avatar_color, issue_counter, github_repo, github_default_branch)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      resolvedSpaceId,
      name.trim(),
      cleanKey,
      description.trim(),
      lead_id || req.user.id,
      type,
      avatar_color,
      github_repo.trim(),
      github_default_branch.trim() || 'main'
    );

    if (type === 'scrum') {
      db.prepare(`
        INSERT INTO sprints (id, project_id, name, goal, status)
        VALUES (?, ?, ?, ?, 'active')
      `).run(uid('spr'), id, `${cleanKey} Sprint 1`, 'Initial sprint');
    }

    const insProj = db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)');
    if (Array.isArray(team_ids) && team_ids.length > 0) {
      for (const tid of team_ids) insProj.run(tid, id);
    }
    if (req.user.system_role === 'director' || req.user.system_role === 'vertical_lead') {
      const managedTeams = getUserManagedTeamIds(req.user.id);
      for (const tid of managedTeams) insProj.run(tid, id);
    }

    res.status(201).json(sanitizeProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(id)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.patch('/api/projects/:id/github', requireAuth, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const { github_repo, github_default_branch, github_token } = req.body;
  db.prepare(`
    UPDATE projects
    SET github_repo = COALESCE(?, github_repo),
        github_default_branch = COALESCE(?, github_default_branch),
        github_token = COALESCE(?, github_token)
    WHERE id = ?
  `).run(
    github_repo !== undefined ? github_repo.trim() : null,
    github_default_branch !== undefined ? github_default_branch.trim() || 'main' : null,
    github_token !== undefined ? (github_token.trim() ? encryptSecret(github_token.trim()) : '') : null,
    project.id
  );
  res.json(sanitizeProject(db.prepare('SELECT * FROM projects WHERE id = ?').get(project.id)));
});

// ==================== ISSUES ====================

app.get('/api/issues', requireAuth, (req, res) => {
  const { projectId, q, assigneeId } = req.query;
  let sql = `
    SELECT i.*,
           p.key as project_key, p.name as project_name,
           (SELECT COUNT(*) FROM comments c WHERE c.issue_id = i.id) as comment_count,
           (SELECT COUNT(*) FROM issues sub WHERE sub.parent_id = i.id) as subtask_count,
           (SELECT COUNT(*) FROM issues sub WHERE sub.parent_id = i.id AND sub.status = 'DONE') as subtask_done_count,
           (SELECT COUNT(*) FROM issue_branches b WHERE b.issue_id = i.id) as branch_count,
           (SELECT COALESCE(SUM(w.time_spent_minutes), 0) FROM worklogs w WHERE w.issue_id = i.id) as total_logged_minutes
    FROM issues i
    JOIN projects p ON p.id = i.project_id
    WHERE i.deleted_at IS NULL
  `;
  const params = [];
  if (projectId) {
    sql += ' AND i.project_id = ?';
    params.push(projectId);
  }
  if (assigneeId) {
    sql += ' AND i.assignee_id = ?';
    params.push(assigneeId);
  }
  if (q && q.trim()) {
    sql += ' AND (LOWER(i.title) LIKE ? OR LOWER(i.issue_key) LIKE ? OR LOWER(i.description) LIKE ?)';
    const like = `%${q.trim().toLowerCase()}%`;
    params.push(like, like, like);
  }
  sql += ' ORDER BY i.position ASC, i.created_at DESC';
  let rows = db.prepare(sql).all(...params).map(parseIssue);
  const allowedIds = getAccessibleProjectIds(req.user);
  if (allowedIds !== null) {
    const allowedSet = new Set(allowedIds);
    rows = rows.filter((r) => allowedSet.has(r.project_id));
  }
  res.json(rows);
});

app.get('/api/issues/:id', requireAuth, (req, res) => {
  const issue = db.prepare(`
    SELECT i.*, p.key as project_key, p.name as project_name, p.github_repo, p.github_default_branch, s.name as space_name
    FROM issues i
    JOIN projects p ON p.id = i.project_id
    JOIN spaces s ON s.id = p.space_id
    WHERE (i.id = ? OR UPPER(i.issue_key) = UPPER(?)) AND i.deleted_at IS NULL
  `).get(req.params.id, req.params.id);

  if (!issue) return res.status(404).json({ error: 'Issue not found' });
  if (!canAccessProject(req.user, issue.project_id)) {
    return res.status(403).json({ error: 'You do not have team access to this project.' });
  }

  const subtasks = db.prepare('SELECT * FROM issues WHERE parent_id = ? AND deleted_at IS NULL ORDER BY created_at ASC').all(issue.id).map(parseIssue);
  const branches = db.prepare(`
    SELECT b.*, u.name as creator_name
    FROM issue_branches b
    LEFT JOIN users u ON u.id = b.created_by
    WHERE b.issue_id = ?
    ORDER BY b.created_at DESC
  `).all(issue.id);

  const comments = db.prepare(`
    SELECT c.*, u.name as author_name, u.initials as author_initials, u.avatar_color as author_color
    FROM comments c
    JOIN users u ON u.id = c.author_id
    WHERE c.issue_id = ?
    ORDER BY c.created_at ASC
  `).all(issue.id);

  const worklogs = db.prepare(`
    SELECT w.*, u.name as author_name, u.initials as author_initials, u.avatar_color as author_color
    FROM worklogs w
    JOIN users u ON u.id = w.author_id
    WHERE w.issue_id = ?
    ORDER BY w.created_at DESC
  `).all(issue.id);

  const activity = db.prepare(`
    SELECT a.*, u.name as actor_name, u.initials as actor_initials, u.avatar_color as actor_color
    FROM activity_logs a
    LEFT JOIN users u ON u.id = a.actor_id
    WHERE a.issue_id = ?
    ORDER BY a.created_at DESC
  `).all(issue.id);

  res.json({
    issue: parseIssue(issue),
    subtasks,
    branches,
    comments,
    worklogs,
    activity,
  });
});

app.post('/api/issues', requireAuth, (req, res) => {
  const {
    project_id,
    sprint_id = null,
    parent_id = null,
    epic_id = null,
    type = 'task',
    title,
    description = '',
    status = 'TODO',
    priority = 'medium',
    assignee_id = null,
    reporter_id = req.user.id,
    due_date = null,
    start_date = null,
    story_points = null,
    working_hours = null,
    labels = [],
    custom_fields = {},
    participants = [],
  } = req.body;

  if (!project_id || !title?.trim()) {
    return res.status(400).json({ error: 'Project and summary title are required.' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (!canAccessProject(req.user, project.id)) {
    return res.status(403).json({ error: 'You do not have team access to this project.' });
  }

  const parsedWorkingHours =
    working_hours !== '' && working_hours !== null && working_hours !== undefined && !Number.isNaN(Number(working_hours))
      ? Number(working_hours)
      : null;
  if (status === 'PENDING_APPROVAL') {
    return res.status(400).json({ error: 'Pending Approval cannot be set manually. Mark a task as Done to trigger the approval workflow.' });
  }
  if (status === 'DONE' && parsedWorkingHours === null) {
    return res.status(400).json({ error: 'Cannot mark task as completed: Please add Working Hours first.' });
  }

  const nextCounter = project.issue_counter + 1;
  db.prepare('UPDATE projects SET issue_counter = ? WHERE id = ?').run(nextCounter, project_id);

  const issueKey = `${project.key}-${nextCounter}`;
  const id = uid('iss');
  const maxPosRow = db.prepare('SELECT COALESCE(MAX(position), -1) as m FROM issues WHERE project_id = ? AND status = ?').get(project_id, status);
  const position = (maxPosRow?.m ?? -1) + 1;
  db.prepare(`
    INSERT INTO issues (
      id, project_id, sprint_id, parent_id, epic_id, issue_key, type, title,
      description, status, priority, assignee_id, reporter_id, due_date, start_date,
      story_points, working_hours, labels, custom_fields, position
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    project_id,
    sprint_id || null,
    parent_id || null,
    epic_id || null,
    issueKey,
    type,
    title.trim(),
    description,
    status,
    priority,
    assignee_id || null,
    reporter_id || req.user.id,
    due_date || null,
    start_date || null,
    story_points !== '' && story_points !== null ? Number(story_points) : null,
    parsedWorkingHours,
    JSON.stringify(Array.isArray(labels) ? labels : []),
    JSON.stringify(custom_fields && typeof custom_fields === 'object' ? custom_fields : {}),
    position
  );

  if (Array.isArray(participants) && participants.length > 0) {
    const { addedUserIds } = syncIssueParticipants(id, participants, parsedWorkingHours);
    for (const pUid of addedUserIds) {
      if (pUid !== assignee_id) {
        createNotification(
          pUid,
          req.user.id,
          id,
          project_id,
          'participated',
          `${req.user.name} added you as Participated on ${issueKey}: "${title.trim()}"`
        );
      }
    }
  }

  logActivity(id, project_id, req.user.id, 'created', null, null, issueKey);
  if (assignee_id) {
    createNotification(
      assignee_id,
      req.user.id,
      id,
      project_id,
      'assigned',
      `${req.user.name} assigned ${issueKey}: "${title.trim()}" to you`
    );
  }
  res.status(201).json(parseIssue(db.prepare('SELECT * FROM issues WHERE id = ?').get(id)));
});

app.patch('/api/issues/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });
  if (!canAccessProject(req.user, existing.project_id)) {
    return res.status(403).json({ error: 'You do not have team access to this project.' });
  }

  const actorId = req.user.id;
  if (
    Object.prototype.hasOwnProperty.call(req.body, 'status') &&
    req.body.status === 'PENDING_APPROVAL' &&
    existing.status !== 'PENDING_APPROVAL'
  ) {
    return res.status(400).json({ error: 'Pending Approval cannot be set manually. Mark the task as Done to trigger the approval workflow.' });
  }

  let routedApprovalTeam = null;
  const requestedStatus = Object.prototype.hasOwnProperty.call(req.body, 'status')
    ? req.body.status
    : existing.status;
  const nextWorkingHours = Object.prototype.hasOwnProperty.call(req.body, 'working_hours')
    ? req.body.working_hours === '' || req.body.working_hours === null || req.body.working_hours === undefined
      ? null
      : Number(req.body.working_hours)
    : existing.working_hours;
  if (
    (requestedStatus === 'DONE' || requestedStatus === 'PENDING_APPROVAL') &&
    (nextWorkingHours === null || nextWorkingHours === undefined || Number.isNaN(nextWorkingHours)) &&
    (Object.prototype.hasOwnProperty.call(req.body, 'status') ||
      Object.prototype.hasOwnProperty.call(req.body, 'working_hours'))
  ) {
    const msg =
      (existing.status === 'DONE' || existing.status === 'PENDING_APPROVAL') &&
      Object.prototype.hasOwnProperty.call(req.body, 'working_hours')
        ? 'Cannot remove Working Hours while the task is marked as completed.'
        : 'Cannot mark task as completed: Please add Working Hours first.';
    return res.status(400).json({ error: msg });
  }

  if (
    req.user.system_role === 'user' &&
    Object.prototype.hasOwnProperty.call(req.body, 'status') &&
    req.body.status === 'DONE' &&
    existing.status !== 'DONE'
  ) {
    const approvalTeam = findApprovalTeamForIssue(existing.project_id, actorId, existing.assignee_id);
    if (approvalTeam) {
      req.body.status = 'PENDING_APPROVAL';
      routedApprovalTeam = approvalTeam;
    }
  }

  const updatable = [
    'title',
    'description',
    'status',
    'priority',
    'type',
    'assignee_id',
    'reporter_id',
    'due_date',
    'start_date',
    'story_points',
    'working_hours',
    'sprint_id',
    'epic_id',
    'position',
    'labels',
    'custom_fields',
  ];

  const updates = [];
  const params = [];

  for (const field of updatable) {
    if (Object.prototype.hasOwnProperty.call(req.body, field)) {
      let newVal = req.body[field];
      let oldVal = existing[field];

      if (field === 'labels') {
        newVal = JSON.stringify(Array.isArray(newVal) ? newVal : []);
      } else if (field === 'custom_fields') {
        newVal = JSON.stringify(newVal && typeof newVal === 'object' ? newVal : {});
      } else if (field === 'story_points' || field === 'working_hours') {
        newVal = newVal === '' || newVal === null ? null : Number(newVal);
      } else if (['assignee_id', 'reporter_id', 'due_date', 'start_date', 'sprint_id', 'epic_id'].includes(field)) {
        newVal = newVal || null;
      }

      if (newVal !== oldVal) {
        updates.push(`${field} = ?`);
        params.push(newVal);

        if (field !== 'position') {
          let logOld = oldVal === null || oldVal === '' ? 'None' : String(oldVal);
          let logNew = newVal === null || newVal === '' ? 'None' : String(newVal);

          if (field === 'assignee_id' || field === 'reporter_id') {
            logOld = getUserName(oldVal);
            logNew = getUserName(newVal);
          } else if (field === 'sprint_id') {
            logOld = getSprintName(oldVal);
            logNew = getSprintName(newVal);
          }
          logActivity(existing.id, existing.project_id, actorId, 'updated', field, logOld, logNew);
        }
      }
    }
  }

  if (Array.isArray(req.body.participants)) {
    const baseWh = Object.prototype.hasOwnProperty.call(req.body, 'working_hours')
      ? req.body.working_hours === '' || req.body.working_hours === null
        ? null
        : Number(req.body.working_hours)
      : existing.working_hours;
    const { addedUserIds } = syncIssueParticipants(existing.id, req.body.participants, baseWh);
    if (addedUserIds.length > 0) {
      logActivity(
        existing.id,
        existing.project_id,
        actorId,
        'updated',
        'participants',
        null,
        addedUserIds.map((id) => getUserName(id)).join(', ')
      );
      for (const pUid of addedUserIds) {
        createNotification(
          pUid,
          actorId,
          existing.id,
          existing.project_id,
          'participated',
          `${req.user.name} added you as Participated on ${existing.issue_key}: "${existing.title}"`
        );
      }
    }
    updates.push("updated_at = datetime('now')");
  }

  if (routedApprovalTeam) {
    updates.push('approval_requested_by = ?', 'approval_team_id = ?', 'return_reason = ?');
    params.push(actorId, routedApprovalTeam.id, '');
  } else if (Object.prototype.hasOwnProperty.call(req.body, 'status') && req.body.status === 'DONE') {
    updates.push('return_reason = ?');
    params.push('');
  }

  if (updates.length > 0) {
    if (!updates.includes("updated_at = datetime('now')")) {
      updates.push("updated_at = datetime('now')");
    }
    params.push(existing.id);
    db.prepare(`UPDATE issues SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id);
    if (routedApprovalTeam && routedApprovalTeam.vertical_lead_id) {
      createNotification(
        routedApprovalTeam.vertical_lead_id,
        actorId,
        updated.id,
        updated.project_id,
        'approval_requested',
        `${req.user.name} completed ${updated.issue_key} ("${updated.title}") and sent it to you for approval`
      );
    } else if (Object.prototype.hasOwnProperty.call(req.body, 'assignee_id') && updated.assignee_id && updated.assignee_id !== existing.assignee_id) {
      createNotification(
        updated.assignee_id,
        actorId,
        updated.id,
        updated.project_id,
        'assigned',
        `${req.user.name} assigned ${updated.issue_key}: "${updated.title}" to you`
      );
    } else {
      const changedFields = updates
        .map((u) => u.split(' = ')[0])
        .filter((f) => f !== 'updated_at' && f !== 'position');
      if (changedFields.length > 0) {
        const fieldsText = changedFields.join(', ').replace(/_id/g, '');
        notifyIssueStakeholders(
          updated,
          actorId,
          'updated',
          `${req.user.name} updated ${fieldsText} on ${updated.issue_key}`,
          { fields: fieldsText }
        );
      }
    }
  }

  res.json(parseIssue(db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id)));
});

function canApproveIssue(user, issue) {
  if (!user || !issue) return false;
  if (user.system_role === 'super_admin' || user.system_role === 'director') return true;
  if (user.system_role !== 'vertical_lead') return false;
  if (issue.approval_team_id) {
    const team = db.prepare('SELECT vertical_lead_id FROM teams WHERE id = ?').get(issue.approval_team_id);
    if (team?.vertical_lead_id === user.id) return true;
  }
  const leadTeam = db
    .prepare(
      `SELECT t.id FROM teams t
       JOIN team_projects tp ON tp.team_id = t.id
       WHERE tp.project_id = ? AND t.vertical_lead_id = ? LIMIT 1`
    )
    .get(issue.project_id, user.id);
  return Boolean(leadTeam);
}

app.post('/api/issues/:id/approve', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });
  if (!canApproveIssue(req.user, existing)) {
    return res.status(403).json({ error: 'Only the team Vertical Lead, Director, or Super Admin can confirm completion.' });
  }
  if (existing.working_hours === null || existing.working_hours === undefined || Number.isNaN(Number(existing.working_hours))) {
    return res.status(400).json({ error: 'Cannot mark task as completed: Working Hours must have a value.' });
  }

  db.prepare(
    `UPDATE issues SET status = 'DONE', return_reason = '', updated_at = datetime('now') WHERE id = ?`
  ).run(existing.id);
  logActivity(existing.id, existing.project_id, req.user.id, 'updated', 'status', existing.status, 'DONE');

  const updated = db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id);
  const recipients = new Set();
  if (existing.approval_requested_by) recipients.add(existing.approval_requested_by);
  if (updated.assignee_id) recipients.add(updated.assignee_id);
  if (updated.reporter_id) recipients.add(updated.reporter_id);
  const parts = db.prepare('SELECT user_id FROM issue_participants WHERE issue_id = ?').all(existing.id);
  for (const p of parts) recipients.add(p.user_id);
  for (const rUid of recipients) {
    createNotification(
      rUid,
      req.user.id,
      updated.id,
      updated.project_id,
      'approval_confirmed',
      `${req.user.name} confirmed completion of ${updated.issue_key}: "${updated.title}"`
    );
  }

  res.json(parseIssue(updated));
});

app.post('/api/issues/:id/return', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });
  if (!canApproveIssue(req.user, existing)) {
    return res.status(403).json({ error: 'Only the team Vertical Lead, Director, or Super Admin can return a task.' });
  }
  const reason = String(req.body?.reason || '').trim();
  db.prepare(
    `UPDATE issues SET status = 'IN_PROGRESS', return_reason = ?, updated_at = datetime('now') WHERE id = ?`
  ).run(reason, existing.id);
  logActivity(
    existing.id,
    existing.project_id,
    req.user.id,
    'updated',
    'status',
    existing.status,
    reason ? `IN_PROGRESS (Returned: ${reason})` : 'IN_PROGRESS (Returned)'
  );

  const updated = db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id);
  const recipients = new Set();
  if (existing.approval_requested_by) recipients.add(existing.approval_requested_by);
  if (updated.assignee_id) recipients.add(updated.assignee_id);
  if (updated.reporter_id) recipients.add(updated.reporter_id);
  const parts = db.prepare('SELECT user_id FROM issue_participants WHERE issue_id = ?').all(existing.id);
  for (const p of parts) recipients.add(p.user_id);
  const reasonSuffix = reason ? `: ${reason}` : '';
  for (const rUid of recipients) {
    createNotification(
      rUid,
      req.user.id,
      updated.id,
      updated.project_id,
      'approval_returned',
      `${req.user.name} returned ${updated.issue_key} ("${updated.title}")${reasonSuffix}`,
      { reason: reasonSuffix }
    );
  }

  res.json(parseIssue(updated));
});

app.delete('/api/issues/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM issues WHERE id = ? AND deleted_at IS NULL').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Issue not found' });
  if (!canAccessProject(req.user, existing.project_id)) {
    return res.status(403).json({ error: 'You do not have team access to this project.' });
  }
  db.prepare("UPDATE issues SET deleted_at = datetime('now'), deleted_by = ? WHERE id = ?").run(
    req.user.id,
    req.params.id
  );
  logActivity(existing.id, existing.project_id, req.user.id, 'deleted', null, null, existing.issue_key);
  notifyIssueStakeholders(
    existing,
    req.user.id,
    'task_deleted',
    `${req.user.name} deleted ${existing.issue_key}: "${existing.title}"`
  );
  res.json({ deleted: true });
});

// ==================== GITHUB BRANCH CREATION ====================

app.post('/api/issues/:id/branches', requireAuth, async (req, res) => {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(issue.project_id);
  const repo = (req.body.repo || project?.github_repo || '').trim();
  const sourceBranch = (req.body.source_branch || project?.github_default_branch || 'main').trim();
  const branchName = (req.body.branch_name || '').trim().replace(/\s+/g, '-');
  const tokenOverride = (req.body.github_token || decryptSecret(project?.github_token) || '').trim();

  if (!repo || !branchName) {
    return res.status(400).json({ error: 'GitHub repository (owner/repo) and branch name are required.' });
  }

  let syncedToGithub = 0;
  let githubMessage = '';
  const branchUrl = `https://github.com/${repo}/tree/${branchName}`;

  if (tokenOverride && repo.includes('/')) {
    try {
      const refRes = await fetch(`https://api.github.com/repos/${repo}/git/ref/heads/${encodeURIComponent(sourceBranch)}`, {
        headers: {
          Authorization: `Bearer ${tokenOverride}`,
          Accept: 'application/vnd.github+json',
          'User-Agent': 'HNW-Task-Tracker',
        },
      });
      if (!refRes.ok) {
        const errBody = await refRes.json().catch(() => ({}));
        throw new Error(errBody.message || `GitHub source branch '${sourceBranch}' lookup failed (${refRes.status})`);
      }
      const refData = await refRes.json();
      const sha = refData.object?.sha;

      const createRes = await fetch(`https://api.github.com/repos/${repo}/git/refs`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${tokenOverride}`,
          Accept: 'application/vnd.github+json',
          'Content-Type': 'application/json',
          'User-Agent': 'HNW-Task-Tracker',
        },
        body: JSON.stringify({
          ref: `refs/heads/${branchName}`,
          sha,
        }),
      });
      if (!createRes.ok) {
        const errBody = await createRes.json().catch(() => ({}));
        throw new Error(errBody.message || `GitHub branch creation failed (${createRes.status})`);
      }
      syncedToGithub = 1;
      githubMessage = 'Branch created on GitHub.';
    } catch (err) {
      return res.status(400).json({ error: `GitHub API error: ${err.message}` });
    }
  } else {
    githubMessage = 'Branch tracked in Jira Development panel (no GitHub PAT configured on project).';
  }

  const id = uid('br');
  db.prepare(`
    INSERT INTO issue_branches (id, issue_id, project_id, created_by, repo, source_branch, branch_name, branch_url, synced_to_github)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, issue.id, issue.project_id, req.user.id, repo, sourceBranch, branchName, branchUrl, syncedToGithub);

  logActivity(issue.id, issue.project_id, req.user.id, 'created_branch', 'branch', sourceBranch, branchName);
  notifyIssueStakeholders(
    issue,
    req.user.id,
    'branch_created',
    `${req.user.name} created branch ${branchName} on ${issue.issue_key}`,
    { branch_name: branchName }
  );

  const created = db.prepare(`
    SELECT b.*, u.name as creator_name
    FROM issue_branches b
    LEFT JOIN users u ON u.id = b.created_by
    WHERE b.id = ?
  `).get(id);

  res.status(201).json({ branch: created, message: githubMessage });
});

app.delete('/api/branches/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM issue_branches WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ==================== COMMENTS & WORKLOGS ====================

app.post('/api/issues/:id/comments', requireAuth, (req, res) => {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });
  const { body } = req.body;
  if (!body?.trim()) return res.status(400).json({ error: 'Comment cannot be empty.' });

  const id = uid('cmt');
  db.prepare('INSERT INTO comments (id, issue_id, author_id, body) VALUES (?, ?, ?, ?)').run(
    id,
    issue.id,
    req.user.id,
    body.trim()
  );
  logActivity(issue.id, issue.project_id, req.user.id, 'commented', 'comment', null, body.trim().slice(0, 80));
  const preview = body.trim().slice(0, 50);
  notifyIssueStakeholders(
    issue,
    req.user.id,
    'commented',
    `${req.user.name} commented on ${issue.issue_key}: "${preview}"`,
    { comment_preview: preview }
  );

  const created = db.prepare(`
    SELECT c.*, u.name as author_name, u.initials as author_initials, u.avatar_color as author_color
    FROM comments c JOIN users u ON u.id = c.author_id WHERE c.id = ?
  `).get(id);
  res.status(201).json(created);
});

app.delete('/api/comments/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM comments WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

function parseTimeToMinutes(input) {
  if (typeof input === 'number') return input;
  const str = String(input).trim().toLowerCase();
  if (/^\d+$/.test(str)) return Number(str);
  let total = 0;
  const w = str.match(/(\d+)\s*w/);
  const d = str.match(/(\d+)\s*d/);
  const h = str.match(/(\d+)\s*h/);
  const m = str.match(/(\d+)\s*m/);
  if (w) total += Number(w[1]) * 5 * 8 * 60;
  if (d) total += Number(d[1]) * 8 * 60;
  if (h) total += Number(h[1]) * 60;
  if (m) total += Number(m[1]);
  return total;
}

function formatMinutes(mins) {
  if (!mins || mins <= 0) return '0m';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

app.post('/api/issues/:id/worklogs', requireAuth, (req, res) => {
  const issue = db.prepare('SELECT * FROM issues WHERE id = ?').get(req.params.id);
  if (!issue) return res.status(404).json({ error: 'Issue not found' });

  const { time_spent, description = '' } = req.body;
  const minutes = parseTimeToMinutes(time_spent);
  if (!minutes || minutes <= 0) {
    return res.status(400).json({ error: 'Enter valid time (e.g. "2h 30m", "45m", "1d").' });
  }
  const display = formatMinutes(minutes);
  const id = uid('wl');
  db.prepare(`
    INSERT INTO worklogs (id, issue_id, author_id, time_spent_minutes, time_spent_display, description)
    VALUES (?, ?, ?, ?, ?, ?)
  `).run(id, issue.id, req.user.id, minutes, display, description.trim());

  logActivity(issue.id, issue.project_id, req.user.id, 'logged_work', 'worklog', null, display);
  notifyIssueStakeholders(
    issue,
    req.user.id,
    'worklog',
    `${req.user.name} logged ${display} on ${issue.issue_key}`,
    { time_spent: display }
  );

  const created = db.prepare(`
    SELECT w.*, u.name as author_name, u.initials as author_initials, u.avatar_color as author_color
    FROM worklogs w JOIN users u ON u.id = w.author_id WHERE w.id = ?
  `).get(id);
  res.status(201).json(created);
});

app.delete('/api/worklogs/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM worklogs WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

// ==================== SPRINTS ====================

app.post('/api/projects/:projectId/sprints', requireAuth, (req, res) => {
  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(req.params.projectId);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  const count = db.prepare('SELECT COUNT(*) as c FROM sprints WHERE project_id = ?').get(project.id).c;
  const { name = `${project.key} Sprint ${count + 1}`, goal = '', start_date = null, end_date = null } = req.body;
  const id = uid('spr');
  db.prepare(`
    INSERT INTO sprints (id, project_id, name, goal, start_date, end_date, status)
    VALUES (?, ?, ?, ?, ?, ?, 'future')
  `).run(id, project.id, name.trim(), goal.trim(), start_date, end_date);
  res.status(201).json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(id));
});

app.patch('/api/sprints/:id', requireAuth, (req, res) => {
  const sprint = db.prepare('SELECT * FROM sprints WHERE id = ?').get(req.params.id);
  if (!sprint) return res.status(404).json({ error: 'Sprint not found' });

  const { name, goal, start_date, end_date, status } = req.body;
  if (status === 'active') {
    db.prepare("UPDATE sprints SET status = 'future' WHERE project_id = ? AND status = 'active' AND id != ?").run(
      sprint.project_id,
      sprint.id
    );
  }
  if (status === 'closed') {
    db.prepare("UPDATE issues SET sprint_id = NULL WHERE sprint_id = ? AND status != 'DONE'").run(sprint.id);
  }

  db.prepare(`
    UPDATE sprints
    SET name = COALESCE(?, name),
        goal = COALESCE(?, goal),
        start_date = COALESCE(?, start_date),
        end_date = COALESCE(?, end_date),
        status = COALESCE(?, status)
    WHERE id = ?
  `).run(name ?? null, goal ?? null, start_date ?? null, end_date ?? null, status ?? null, sprint.id);

  res.json(db.prepare('SELECT * FROM sprints WHERE id = ?').get(sprint.id));
});

// ==================== NOTIFICATIONS ====================

app.get('/api/notifications', requireAuth, (req, res) => {
  const rows = db.prepare(`
    SELECT n.*, u.name as actor_name, u.initials as actor_initials, u.avatar_color as actor_color,
           i.issue_key, i.title as issue_title
    FROM notifications n
    LEFT JOIN users u ON u.id = n.actor_id
    LEFT JOIN issues i ON i.id = n.issue_id
    WHERE n.user_id = ?
    ORDER BY n.created_at DESC
    LIMIT 40
  `).all(req.user.id);
  const unreadCount = rows.filter((r) => !r.is_read).length;
  res.json({ notifications: rows, unreadCount });
});

app.patch('/api/notifications/:id/read', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

app.patch('/api/notifications/:id/unread', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 0 WHERE id = ? AND user_id = ?').run(req.params.id, req.user.id);
  res.json({ ok: true });
});

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// ==================== PROJECT LABELS & CUSTOM FIELDS ====================

app.post('/api/projects/:projectId/labels', requireAuth, (req, res) => {
  const { name, color = '#2dbb99' } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Label name is required.' });
  const id = uid('lbl');
  try {
    db.prepare('INSERT INTO project_labels (id, project_id, name, color) VALUES (?, ?, ?, ?)').run(
      id,
      req.params.projectId,
      name.trim(),
      color
    );
    res.status(201).json(db.prepare('SELECT * FROM project_labels WHERE id = ?').get(id));
  } catch (err) {
    res.status(400).json({ error: 'Label already exists in this project.' });
  }
});

app.patch('/api/labels/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM project_labels WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Label not found' });
  const nextName = req.body.name?.trim() || existing.name;
  const nextColor = req.body.color || existing.color;

  try {
    db.prepare('UPDATE project_labels SET name = ?, color = ? WHERE id = ?').run(
      nextName,
      nextColor,
      existing.id
    );
    if (nextName !== existing.name) {
      const issues = db.prepare('SELECT id, labels FROM issues WHERE project_id = ?').all(existing.project_id);
      for (const iss of issues) {
        try {
          const arr = JSON.parse(iss.labels || '[]');
          if (arr.includes(existing.name)) {
            const updatedArr = Array.from(new Set(arr.map((l) => (l === existing.name ? nextName : l))));
            db.prepare('UPDATE issues SET labels = ? WHERE id = ?').run(JSON.stringify(updatedArr), iss.id);
          }
        } catch {
          // ignore
        }
      }
    }
    res.json(db.prepare('SELECT * FROM project_labels WHERE id = ?').get(existing.id));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

app.delete('/api/labels/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM project_labels WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Label not found' });
  db.prepare('DELETE FROM project_labels WHERE id = ?').run(existing.id);

  const issues = db.prepare('SELECT id, labels FROM issues WHERE project_id = ?').all(existing.project_id);
  for (const iss of issues) {
    try {
      const arr = JSON.parse(iss.labels || '[]');
      if (arr.includes(existing.name)) {
        const updatedArr = arr.filter((l) => l !== existing.name);
        db.prepare('UPDATE issues SET labels = ? WHERE id = ?').run(JSON.stringify(updatedArr), iss.id);
      }
    } catch {
      // ignore
    }
  }
  res.json({ deleted: true });
});

app.post('/api/projects/:projectId/fields', requireAuth, (req, res) => {
  const { name, field_type = 'text', options = [] } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Field name is required.' });
  if (!['text', 'number', 'date', 'select'].includes(field_type)) {
    return res.status(400).json({ error: 'Invalid field type.' });
  }
  const maxPos = db.prepare('SELECT COALESCE(MAX(position), -1) as m FROM project_fields WHERE project_id = ?').get(req.params.projectId).m;
  const id = uid('fld');
  const cleanOpts = Array.isArray(options)
    ? options.map((o) => String(o).trim()).filter(Boolean)
    : String(options || '')
        .split(',')
        .map((o) => o.trim())
        .filter(Boolean);

  db.prepare('INSERT INTO project_fields (id, project_id, name, field_type, options, position) VALUES (?, ?, ?, ?, ?, ?)').run(
    id,
    req.params.projectId,
    name.trim(),
    field_type,
    JSON.stringify(cleanOpts),
    maxPos + 1
  );
  res.status(201).json(parseField(db.prepare('SELECT * FROM project_fields WHERE id = ?').get(id)));
});

app.patch('/api/fields/:id', requireAuth, (req, res) => {
  const existing = db.prepare('SELECT * FROM project_fields WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Field not found' });
  const name = req.body.name?.trim() || existing.name;
  const field_type = req.body.field_type || existing.field_type;
  const options =
    req.body.options !== undefined
      ? JSON.stringify(
          Array.isArray(req.body.options)
            ? req.body.options.map((o) => String(o).trim()).filter(Boolean)
            : String(req.body.options)
                .split(',')
                .map((o) => o.trim())
                .filter(Boolean)
        )
      : existing.options;

  db.prepare('UPDATE project_fields SET name = ?, field_type = ?, options = ? WHERE id = ?').run(
    name,
    field_type,
    options,
    existing.id
  );
  res.json(parseField(db.prepare('SELECT * FROM project_fields WHERE id = ?').get(existing.id)));
});

app.delete('/api/fields/:id', requireAuth, (req, res) => {
  db.prepare('DELETE FROM project_fields WHERE id = ?').run(req.params.id);
  res.json({ deleted: true });
});

const distDir = path.join(__dirname, '..', 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

app.listen(PORT, () => {
  console.log(`HNW Task Tracker server running on http://localhost:${PORT}`);
});
