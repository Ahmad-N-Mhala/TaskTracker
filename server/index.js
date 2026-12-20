import express from 'express';
import cors from 'cors';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';
import { fileURLToPath } from 'node:url';
import { db, uid, hashPassword, verifyPassword } from './db.js';
import { seedIfEmpty } from './seed.js';

seedIfEmpty();

const app = express();
const PORT = process.env.PORT || 3001;
const __dirname = path.dirname(fileURLToPath(import.meta.url));

app.use(cors());
app.use(express.json());

const AVATAR_COLORS = ['#0052CC', '#6554C0', '#00875A', '#FF5630', '#FF991F', '#00B8D9'];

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
  const session = db.prepare("SELECT * FROM sessions WHERE token = ? AND expires_at > datetime('now')").get(token);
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

function requireAdminOrPM(req, res, next) {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Authentication required.' });
  if (!['super_admin', 'project_manager'].includes(user.system_role)) {
    return res.status(403).json({ error: 'Super Admin or Project Manager privileges required.' });
  }
  req.user = user;
  next();
}

function createSession(userId) {
  const token = crypto.randomBytes(32).toString('hex');
  db.prepare("INSERT INTO sessions (token, user_id, expires_at) VALUES (?, ?, datetime('now', '+30 days'))").run(
    token,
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
       JOIN team_members tm ON tm.team_id = tp.team_id
       WHERE tm.user_id = ?`
    )
    .all(user.id)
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
  };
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
    subject: '[TaskTracker] {{issue_key}} assigned to you: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} assigned {{issue_key}} ("{{issue_title}}") in {{project_name}} to you.\n\nDetails: {{message}}\nView task: {{issue_url}}\n\n— TaskTracker',
  },
  {
    id: 'updated',
    name: 'Task Updated',
    description: 'Sent when status, priority, deadline, branch, or fields change on an assigned task.',
    subject: '[TaskTracker] {{issue_key}} updated: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— TaskTracker',
  },
  {
    id: 'commented',
    name: 'New Comment',
    description: 'Sent when someone comments on a task assigned to a user.',
    subject: '[TaskTracker] New comment on {{issue_key}}: {{issue_title}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— TaskTracker',
  },
  {
    id: 'worklog',
    name: 'Work Logged',
    description: 'Sent when someone logs working time on an assigned task.',
    subject: '[TaskTracker] Work logged on {{issue_key}}',
    body: 'Hi {{recipient_name}},\n\n{{message}}\n\nProject: {{project_name}}\nView task: {{issue_url}}\n\n— TaskTracker',
  },
  {
    id: 'welcome',
    name: 'New User Added',
    description: 'Sent to a new user when their account is created from the Users page.',
    subject: '[TaskTracker] Welcome to TaskTracker, {{recipient_name}}!',
    body: 'Hi {{recipient_name}},\n\n{{actor_name}} created an account for you on TaskTracker ({{system_role}}).\n\nEmail: {{user_email}}\nTemporary Password: {{temp_password}}\nSign in: {{login_url}}\n\n— TaskTracker',
  },
  {
    id: 'password_reset',
    name: 'Password Reset',
    description: 'Sent when a user requests a password reset link.',
    subject: '[TaskTracker] Reset your password',
    body: 'Hi {{recipient_name}},\n\nWe received a request to reset your TaskTracker password.\n\nReset your password here: {{reset_url}}\n\nThis link expires in 1 hour. If you did not request this, you can ignore this email.\n\n— TaskTracker',
  },
  {
    id: 'test',
    name: 'Test Email',
    description: 'Used when sending a test email from Email Configuration.',
    subject: '[TaskTracker] Test Email Configuration',
    body: 'Hello {{recipient_name}},\n\nThis is a test email from TaskTracker confirming your sender email configuration.\n\nSent by: {{actor_name}}\n\n— TaskTracker',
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
      const transporter = nodemailer.createTransport({
        host: s.smtp_host,
        port: Number(s.smtp_port) || 587,
        secure: Boolean(s.smtp_secure),
        auth: s.smtp_user ? { user: s.smtp_user, pass: s.smtp_pass } : undefined,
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

function createNotification(userId, actorId, issueId, projectId, type, message) {
  if (!userId || userId === actorId) return;
  db.prepare(`
    INSERT INTO notifications (id, user_id, actor_id, issue_id, project_id, type, message)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(uid('ntf'), userId, actorId || null, issueId, projectId, type, message);

  const targetUser = db.prepare('SELECT email, name FROM users WHERE id = ?').get(userId);
  if (targetUser?.email) {
    const actorUser = actorId ? db.prepare('SELECT name FROM users WHERE id = ?').get(actorId) : null;
    const iss = issueId ? db.prepare('SELECT issue_key, title FROM issues WHERE id = ?').get(issueId) : null;
    const proj = projectId ? db.prepare('SELECT name FROM projects WHERE id = ?').get(projectId) : null;
    const vars = {
      recipient_name: targetUser.name || 'User',
      actor_name: actorUser?.name || 'Someone',
      issue_key: iss?.issue_key || '',
      issue_title: iss?.title || '',
      project_name: proj?.name || '',
      message,
      issue_url: iss?.issue_key ? `http://localhost:${PORT}/browse/${iss.issue_key}` : `http://localhost:${PORT}`,
    };
    dispatchEmail({
      to: targetUser.email,
      subject: `[TaskTracker] ${message.slice(0, 70)}`,
      text: message,
      triggerType: type,
      vars,
    }).catch(() => {});
  }
}

// ==================== AUTH ROUTES ====================

app.post('/api/auth/register', (req, res) => {
  const { name, email, password, role = 'Developer' } = req.body;
  if (!name?.trim() || !email?.trim() || !password || password.length < 6) {
    return res.status(400).json({ error: 'Name, valid email, and password (min 6 chars) are required.' });
  }
  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (existing) {
    return res.status(400).json({ error: 'An account with this email already exists.' });
  }

  const parts = name.trim().split(/\s+/);
  const initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const id = uid('u');

  db.prepare(`
    INSERT INTO users (id, name, email, initials, avatar_color, role, system_role, password_hash, is_active)
    VALUES (?, ?, ?, ?, ?, ?, 'user', ?, 1)
  `).run(id, name.trim(), cleanEmail, initials, color, role.trim() || 'Developer', hashPassword(password));

  const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  const token = createSession(id);
  res.status(201).json({ token, user });
});

app.post('/api/auth/login', (req, res) => {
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
  if (token) db.prepare('DELETE FROM sessions WHERE token = ?').run(token);
  res.json({ ok: true });
});

app.get('/api/auth/me', (req, res) => {
  const user = getAuthUser(req);
  if (!user) return res.status(401).json({ error: 'Not authenticated' });
  res.json({ user });
});

app.post('/api/auth/forgot-password', (req, res) => {
  const email = (req.body.email || '').trim().toLowerCase();
  if (!email) return res.status(400).json({ error: 'Email is required.' });

  const user = db.prepare('SELECT * FROM users WHERE LOWER(email) = ? AND is_active = 1').get(email);
  if (user) {
    const token = crypto.randomBytes(24).toString('hex');
    db.prepare(
      "INSERT INTO password_resets (token, user_id, expires_at, used) VALUES (?, ?, datetime('now', '+1 hour'), 0)"
    ).run(token, user.id);

    const resetUrl = `http://localhost:${PORT}/reset-password?token=${token}`;
    dispatchEmail({
      to: user.email,
      subject: '[TaskTracker] Reset your password',
      text: `Reset your password: ${resetUrl}`,
      triggerType: 'password_reset',
      vars: {
        recipient_name: user.name,
        user_email: user.email,
        reset_url: resetUrl,
        login_url: `http://localhost:${PORT}/`,
      },
    }).catch(() => {});
  }

  res.json({
    ok: true,
    message: 'If an account exists for that email, a password reset link has been sent.',
  });
});

app.post('/api/auth/reset-password', (req, res) => {
  const { token, password } = req.body;
  if (!token || !password || password.length < 6) {
    return res.status(400).json({ error: 'Valid reset token and new password (min 6 chars) are required.' });
  }
  const row = db
    .prepare("SELECT * FROM password_resets WHERE token = ? AND used = 0 AND expires_at > datetime('now')")
    .get(token.trim());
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

// ==================== SUPER ADMIN & PROJECT MANAGER: USER & TEAM MANAGEMENT ====================

app.get('/api/admin/users', requireAdminOrPM, (_req, res) => {
  const users = db.prepare('SELECT * FROM users ORDER BY created_at ASC, name ASC').all().map(sanitizeUser);
  res.json(users);
});

app.post('/api/admin/users', requireAdminOrPM, (req, res) => {
  const { name, email, password, role = 'Developer', system_role = 'user', team_id = null } = req.body;
  if (!name?.trim() || !email?.trim()) {
    return res.status(400).json({ error: 'Name and email are required.' });
  }
  if (password && password.length < 6) {
    return res.status(400).json({ error: 'Password must be at least 6 characters.' });
  }
  const tempPassword = password && password.trim().length >= 6 ? password.trim() : generateRandomTempPassword(12);
  if (!['super_admin', 'project_manager', 'user'].includes(system_role)) {
    return res.status(400).json({ error: 'Role must be super_admin, project_manager, or user.' });
  }
  if (req.user.system_role === 'project_manager' && system_role !== 'user') {
    return res.status(403).json({ error: 'Project Managers can only create standard User accounts.' });
  }
  if (req.user.system_role === 'project_manager' && team_id) {
    const isMember = db.prepare('SELECT 1 FROM team_members WHERE team_id = ? AND user_id = ?').get(team_id, req.user.id);
    if (!isMember) {
      return res.status(403).json({ error: 'You can only add users to teams you belong to.' });
    }
  }

  const cleanEmail = email.trim().toLowerCase();
  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(cleanEmail);
  if (existing) return res.status(400).json({ error: 'Email already in use.' });

  const parts = name.trim().split(/\s+/);
  const initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
  const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
  const id = uid('u');

  db.prepare(`
    INSERT INTO users (id, name, email, initials, avatar_color, role, system_role, password_hash, is_active)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)
  `).run(id, name.trim(), cleanEmail, initials, color, role.trim() || 'Developer', system_role, hashPassword(tempPassword));

  if (team_id) {
    db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)').run(team_id, id);
  }

  const created = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(id));
  dispatchEmail({
    to: cleanEmail,
    subject: `[TaskTracker] Welcome to TaskTracker, ${name.trim()}!`,
    text: `Your account has been created.`,
    triggerType: 'welcome',
    vars: {
      recipient_name: name.trim(),
      actor_name: req.user.name,
      user_email: cleanEmail,
      temp_password: tempPassword,
      system_role: system_role === 'super_admin' ? 'Super Admin' : system_role === 'project_manager' ? 'Project Manager' : 'User',
      login_url: `http://localhost:${PORT}/`,
    },
  }).catch(() => {});
  res.status(201).json({ ...created, generated_temp_password: tempPassword });
});

app.patch('/api/admin/users/:id', requireSuperAdmin, (req, res) => {
  const target = db.prepare('SELECT * FROM users WHERE id = ?').get(req.params.id);
  if (!target) return res.status(404).json({ error: 'User not found' });

  const { name, role, system_role, is_active, password } = req.body;
  if (system_role && !['super_admin', 'project_manager', 'user'].includes(system_role)) {
    return res.status(400).json({ error: 'Invalid system_role' });
  }
  if (target.id === req.user.id && system_role && system_role !== 'super_admin') {
    return res.status(400).json({ error: 'You cannot demote yourself from Super Admin.' });
  }
  if (target.id === req.user.id && is_active === 0) {
    return res.status(400).json({ error: 'You cannot deactivate your own account.' });
  }

  db.prepare(`
    UPDATE users
    SET name = COALESCE(?, name),
        role = COALESCE(?, role),
        system_role = COALESCE(?, system_role),
        is_active = COALESCE(?, is_active),
        password_hash = COALESCE(?, password_hash)
    WHERE id = ?
  `).run(
    name?.trim() || null,
    role?.trim() || null,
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
  const member_ids = db.prepare('SELECT user_id FROM team_members WHERE team_id = ?').all(team.id).map((r) => r.user_id);
  const project_ids = db.prepare('SELECT project_id FROM team_projects WHERE team_id = ?').all(team.id).map((r) => r.project_id);
  return { ...team, member_ids, project_ids };
}

app.get('/api/admin/teams', requireAdminOrPM, (req, res) => {
  if (req.user.system_role === 'super_admin') {
    const teams = db.prepare('SELECT * FROM teams ORDER BY created_at ASC, name ASC').all().map(hydrateTeam);
    return res.json(teams);
  }
  const teams = db
    .prepare(
      `SELECT t.* FROM teams t
       JOIN team_members tm ON tm.team_id = t.id
       WHERE tm.user_id = ?
       ORDER BY t.created_at ASC, t.name ASC`
    )
    .all(req.user.id)
    .map(hydrateTeam);
  res.json(teams);
});

app.post('/api/admin/teams', requireSuperAdmin, (req, res) => {
  const { name, description = '', color = '#0052CC', member_ids = [], project_ids = [] } = req.body;
  if (!name?.trim()) return res.status(400).json({ error: 'Team name is required.' });
  const id = uid('team');
  try {
    db.prepare('INSERT INTO teams (id, name, description, color) VALUES (?, ?, ?, ?)').run(
      id,
      name.trim(),
      description.trim(),
      color
    );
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

  if (req.user.system_role === 'project_manager') {
    const isMember = db
      .prepare('SELECT 1 FROM team_members WHERE team_id = ? AND user_id = ?')
      .get(existing.id, req.user.id);
    if (!isMember) {
      return res.status(403).json({ error: 'Project Managers can only manage their own teams.' });
    }
  }

  const { name, description, color, member_ids, project_ids } = req.body;
  try {
    db.prepare(`
      UPDATE teams
      SET name = COALESCE(?, name),
          description = COALESCE(?, description),
          color = COALESCE(?, color)
      WHERE id = ?
    `).run(name?.trim() || null, description !== undefined ? description.trim() : null, color || null, existing.id);

    if (Array.isArray(member_ids)) {
      const nextMembers =
        req.user.system_role === 'project_manager'
          ? Array.from(new Set([...member_ids, req.user.id]))
          : member_ids;
      db.prepare('DELETE FROM team_members WHERE team_id = ?').run(existing.id);
      const insMember = db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)');
      for (const uId of nextMembers) insMember.run(existing.id, uId);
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
    smtp_pass ? String(smtp_pass) : current.smtp_pass,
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
    subject: '[TaskTracker] Test Email Configuration',
    text: `Hello,\n\nThis is a test email from TaskTracker confirming your sender email configuration.`,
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

  res.json({ users, spaces, projects, sprints, projectLabels, projectFields, recentActivity });
});

app.post('/api/spaces', requireAuth, (req, res) => {
  const { name, key, description = '', color = '#0052CC' } = req.body;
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
    name,
    key,
    description = '',
    lead_id = null,
    type = 'scrum',
    avatar_color = '#0052CC',
    github_repo = '',
    github_default_branch = 'main',
  } = req.body;
  if (!space_id || !name?.trim() || !key?.trim()) {
    return res.status(400).json({ error: 'Space, project name, and key are required.' });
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
      space_id,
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

    if (req.user.system_role === 'project_manager') {
      const pmTeams = db.prepare('SELECT team_id FROM team_members WHERE user_id = ?').all(req.user.id);
      const insProj = db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)');
      for (const t of pmTeams) insProj.run(t.team_id, id);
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
    github_token !== undefined ? github_token.trim() : null,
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
  } = req.body;

  if (!project_id || !title?.trim()) {
    return res.status(400).json({ error: 'Project and summary title are required.' });
  }

  const project = db.prepare('SELECT * FROM projects WHERE id = ?').get(project_id);
  if (!project) return res.status(404).json({ error: 'Project not found' });
  if (!canAccessProject(req.user, project.id)) {
    return res.status(403).json({ error: 'You do not have team access to this project.' });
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
    working_hours !== '' && working_hours !== null ? Number(working_hours) : null,
    JSON.stringify(Array.isArray(labels) ? labels : []),
    JSON.stringify(custom_fields && typeof custom_fields === 'object' ? custom_fields : {}),
    position
  );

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

  if (updates.length > 0) {
    updates.push("updated_at = datetime('now')");
    params.push(existing.id);
    db.prepare(`UPDATE issues SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id);
    if (Object.prototype.hasOwnProperty.call(req.body, 'assignee_id') && updated.assignee_id && updated.assignee_id !== existing.assignee_id) {
      createNotification(
        updated.assignee_id,
        actorId,
        updated.id,
        updated.project_id,
        'assigned',
        `${req.user.name} assigned ${updated.issue_key}: "${updated.title}" to you`
      );
    } else if (updated.assignee_id) {
      const changedFields = updates
        .map((u) => u.split(' = ')[0])
        .filter((f) => f !== 'updated_at' && f !== 'position');
      if (changedFields.length > 0) {
        createNotification(
          updated.assignee_id,
          actorId,
          updated.id,
          updated.project_id,
          'updated',
          `${req.user.name} updated ${changedFields.join(', ').replace(/_id/g, '')} on ${updated.issue_key}`
        );
      }
    }
  }

  res.json(parseIssue(db.prepare('SELECT * FROM issues WHERE id = ?').get(existing.id)));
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
  const tokenOverride = (req.body.github_token || project?.github_token || '').trim();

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
          'User-Agent': 'TaskTracker-Jira',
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
          'User-Agent': 'TaskTracker-Jira',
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
  if (issue.assignee_id) {
    createNotification(
      issue.assignee_id,
      req.user.id,
      issue.id,
      issue.project_id,
      'updated',
      `${req.user.name} created branch ${branchName} on ${issue.issue_key}`
    );
  }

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
  if (issue.assignee_id) {
    createNotification(
      issue.assignee_id,
      req.user.id,
      issue.id,
      issue.project_id,
      'commented',
      `${req.user.name} commented on ${issue.issue_key}: "${body.trim().slice(0, 50)}"`
    );
  }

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
  if (issue.assignee_id) {
    createNotification(
      issue.assignee_id,
      req.user.id,
      issue.id,
      issue.project_id,
      'worklog',
      `${req.user.name} logged ${display} on ${issue.issue_key}`
    );
  }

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

app.post('/api/notifications/read-all', requireAuth, (req, res) => {
  db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.user.id);
  res.json({ ok: true });
});

// ==================== PROJECT LABELS & CUSTOM FIELDS ====================

app.post('/api/projects/:projectId/labels', requireAuth, (req, res) => {
  const { name, color = '#0052CC' } = req.body;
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
  console.log(`TaskTracker Jira server running on http://localhost:${PORT}`);
});
