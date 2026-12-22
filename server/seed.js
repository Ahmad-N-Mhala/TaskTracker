import { db, uid, hashPassword } from './db.js';

export function seedIfEmpty() {
  const userCount = db.prepare('SELECT COUNT(*) as c FROM users').get().c;
  const defaultHash = hashPassword('password123');

  if (userCount > 0) {
    // Backfill auth & GitHub fields on existing DB
    db.prepare("UPDATE users SET system_role = 'super_admin' WHERE id = 'u_ahmad' AND system_role != 'super_admin'").run();
    const missingPass = db.prepare("SELECT id FROM users WHERE password_hash = '' OR password_hash IS NULL").all();
    for (const u of missingPass) {
      db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(defaultHash, u.id);
    }
    db.prepare("UPDATE projects SET github_repo = 'acme/core-platform', github_default_branch = 'main' WHERE id = 'proj_core' AND (github_repo = '' OR github_repo IS NULL)").run();
    db.prepare("UPDATE projects SET github_repo = 'acme/web-app', github_default_branch = 'main' WHERE id = 'proj_web' AND (github_repo = '' OR github_repo IS NULL)").run();
    db.prepare("UPDATE projects SET github_repo = 'acme/design-system', github_default_branch = 'main' WHERE id = 'proj_ds' AND (github_repo = '' OR github_repo IS NULL)").run();
    seedLabelsAndFields();
    seedTeams();
    return;
  }

  const users = [
    { id: 'u_ahmad', name: 'Ahmad Mhala', email: 'ahmad@acme.dev', initials: 'AM', avatar_color: '#0052CC', role: 'Engineering Lead', system_role: 'super_admin' },
    { id: 'u_sarah', name: 'Sarah Chen', email: 'sarah@acme.dev', initials: 'SC', avatar_color: '#6554C0', role: 'Senior Frontend Engineer', system_role: 'user' },
    { id: 'u_marcus', name: 'Marcus Rivera', email: 'marcus@acme.dev', initials: 'MR', avatar_color: '#00875A', role: 'Backend Engineer', system_role: 'user' },
    { id: 'u_elena', name: 'Elena Rostova', email: 'elena@acme.dev', initials: 'ER', avatar_color: '#FF5630', role: 'Product Designer', system_role: 'user' },
    { id: 'u_devon', name: 'Devon Brooks', email: 'devon@acme.dev', initials: 'DB', avatar_color: '#FF991F', role: 'QA Engineer', system_role: 'user' },
  ];

  const insertUser = db.prepare(
    'INSERT INTO users (id, name, email, initials, avatar_color, role, system_role, password_hash, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)'
  );
  for (const u of users) {
    insertUser.run(u.id, u.name, u.email, u.initials, u.avatar_color, u.role, u.system_role, defaultHash);
  }

  const spaces = [
    { id: 'sp_eng', name: 'Engineering & Platform', key: 'ENG-SPACE', description: 'Core product engineering, API infrastructure, and platform reliability.', color: '#0052CC' },
    { id: 'sp_prod', name: 'Product & Design', key: 'PROD-SPACE', description: 'User research, design system, and roadmap initiatives.', color: '#6554C0' },
  ];
  const insertSpace = db.prepare(
    'INSERT INTO spaces (id, name, key, description, color) VALUES (?, ?, ?, ?, ?)'
  );
  for (const s of spaces) {
    insertSpace.run(s.id, s.name, s.key, s.description, s.color);
  }

  const projects = [
    {
      id: 'proj_core',
      space_id: 'sp_eng',
      name: 'Core Platform',
      key: 'CORE',
      description: 'Authentication, billing, and core workspace APIs.',
      lead_id: 'u_ahmad',
      type: 'scrum',
      avatar_color: '#0052CC',
      issue_counter: 9,
      github_repo: 'acme/core-platform',
      github_default_branch: 'main',
    },
    {
      id: 'proj_web',
      space_id: 'sp_eng',
      name: 'Web Application',
      key: 'WEB',
      description: 'Customer-facing React dashboard and real-time board UI.',
      lead_id: 'u_sarah',
      type: 'kanban',
      avatar_color: '#00875A',
      issue_counter: 4,
      github_repo: 'acme/web-app',
      github_default_branch: 'main',
    },
    {
      id: 'proj_ds',
      space_id: 'sp_prod',
      name: 'Design System',
      key: 'DS',
      description: 'Unified UI components, tokens, and accessibility standards.',
      lead_id: 'u_elena',
      type: 'scrum',
      avatar_color: '#6554C0',
      issue_counter: 3,
      github_repo: 'acme/design-system',
      github_default_branch: 'main',
    },
  ];

  const insertProject = db.prepare(
    'INSERT INTO projects (id, space_id, name, key, description, lead_id, type, avatar_color, issue_counter, github_repo, github_default_branch) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  for (const p of projects) {
    insertProject.run(p.id, p.space_id, p.name, p.key, p.description, p.lead_id, p.type, p.avatar_color, p.issue_counter, p.github_repo, p.github_default_branch);
  }

  const sprints = [
    {
      id: 'spr_core_1',
      project_id: 'proj_core',
      name: 'CORE Sprint 14',
      goal: 'Ship SSO authentication, webhook retries, and audit log export.',
      start_date: '2026-12-10',
      end_date: '2026-12-24',
      status: 'active',
    },
    {
      id: 'spr_core_2',
      project_id: 'proj_core',
      name: 'CORE Sprint 15',
      goal: 'Rate limiting v2 and multi-region read replicas.',
      start_date: '2026-12-25',
      end_date: '2027-01-08',
      status: 'future',
    },
    {
      id: 'spr_ds_1',
      project_id: 'proj_ds',
      name: 'DS Sprint 8',
      goal: 'Finalize modal, date picker, and data table tokens.',
      start_date: '2026-12-14',
      end_date: '2026-12-28',
      status: 'active',
    },
  ];

  const insertSprint = db.prepare(
    'INSERT INTO sprints (id, project_id, name, goal, start_date, end_date, status) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  for (const sp of sprints) {
    insertSprint.run(sp.id, sp.project_id, sp.name, sp.goal, sp.start_date, sp.end_date, sp.status);
  }

  const issues = [
    {
      id: 'iss_core_1',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: null,
      issue_key: 'CORE-1',
      type: 'epic',
      title: 'Enterprise SSO & Audit Compliance',
      description: 'Support SAML 2.0, OIDC, and immutable workspace audit logs for enterprise customers.',
      status: 'IN_PROGRESS',
      priority: 'high',
      assignee_id: 'u_ahmad',
      reporter_id: 'u_ahmad',
      due_date: '2026-12-28',
      start_date: '2026-12-01',
      story_points: 13,
      labels: JSON.stringify(['security', 'enterprise']),
      position: 0,
    },
    {
      id: 'iss_core_2',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: 'iss_core_1',
      issue_key: 'CORE-2',
      type: 'story',
      title: 'Implement SAML 2.0 assertion consumer service',
      description: 'Parse and validate IdP XML assertions, map user attributes, and provision sessions securely.',
      status: 'IN_REVIEW',
      priority: 'highest',
      assignee_id: 'u_marcus',
      reporter_id: 'u_ahmad',
      due_date: '2026-12-20',
      start_date: '2026-12-11',
      story_points: 5,
      labels: JSON.stringify(['auth', 'backend']),
      position: 1,
    },
    {
      id: 'iss_core_3',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: 'iss_core_1',
      issue_key: 'CORE-3',
      type: 'task',
      title: 'Add exponential backoff to webhook delivery worker',
      description: 'Retry failed 5xx webhook deliveries up to 6 times with jitter and dead-letter queue logging.',
      status: 'IN_PROGRESS',
      priority: 'high',
      assignee_id: 'u_ahmad',
      reporter_id: 'u_marcus',
      due_date: '2026-12-22',
      start_date: '2026-12-14',
      story_points: 3,
      labels: JSON.stringify(['webhooks', 'reliability']),
      position: 2,
    },
    {
      id: 'iss_core_4',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: null,
      issue_key: 'CORE-4',
      type: 'bug',
      title: 'Fix race condition in token refresh endpoint',
      description: 'Concurrent requests with an expired refresh token can invalidate the newly rotated token.',
      status: 'TODO',
      priority: 'highest',
      assignee_id: 'u_marcus',
      reporter_id: 'u_devon',
      due_date: '2026-12-18',
      start_date: '2026-12-16',
      story_points: 3,
      labels: JSON.stringify(['bug', 'auth']),
      position: 3,
    },
    {
      id: 'iss_core_5',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: 'iss_core_1',
      issue_key: 'CORE-5',
      type: 'story',
      title: 'Build CSV/JSON audit log exporter',
      description: 'Allow workspace admins to export filtered audit events for the last 90 days.',
      status: 'DONE',
      priority: 'medium',
      assignee_id: 'u_sarah',
      reporter_id: 'u_ahmad',
      due_date: '2026-12-17',
      start_date: '2026-12-10',
      story_points: 5,
      labels: JSON.stringify(['audit', 'compliance']),
      position: 4,
    },
    {
      id: 'iss_core_6',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: null,
      issue_key: 'CORE-6',
      type: 'task',
      title: 'Write integration tests for role-based permissions',
      description: 'Cover Admin, Member, and Viewer permission boundaries across all REST endpoints.',
      status: 'TODO',
      priority: 'medium',
      assignee_id: 'u_devon',
      reporter_id: 'u_ahmad',
      due_date: '2026-12-23',
      start_date: null,
      story_points: 2,
      labels: JSON.stringify(['qa', 'security']),
      position: 5,
    },
    {
      id: 'iss_core_7',
      project_id: 'proj_core',
      sprint_id: 'spr_core_2',
      epic_id: null,
      issue_key: 'CORE-7',
      type: 'story',
      title: 'Implement sliding-window API rate limiter',
      description: 'Use Redis-backed sliding window counters per API key and IP.',
      status: 'TODO',
      priority: 'high',
      assignee_id: null,
      reporter_id: 'u_ahmad',
      due_date: '2027-01-04',
      start_date: null,
      story_points: 5,
      labels: JSON.stringify(['infrastructure']),
      position: 0,
    },
    {
      id: 'iss_core_8',
      project_id: 'proj_core',
      sprint_id: null,
      epic_id: null,
      issue_key: 'CORE-8',
      type: 'task',
      title: 'Upgrade PostgreSQL connection pooler to PgBouncer 1.23',
      description: 'Test transaction pooling compatibility with prepared statements.',
      status: 'TODO',
      priority: 'low',
      assignee_id: null,
      reporter_id: 'u_marcus',
      due_date: null,
      start_date: null,
      story_points: 3,
      labels: JSON.stringify(['database']),
      position: 0,
    },
    {
      id: 'iss_core_9',
      project_id: 'proj_core',
      sprint_id: 'spr_core_1',
      epic_id: null,
      parent_id: 'iss_core_2',
      issue_key: 'CORE-9',
      type: 'subtask',
      title: 'Verify X.509 certificate rotation handling',
      description: 'Support dual active certificates during IdP cert rollover.',
      status: 'DONE',
      priority: 'medium',
      assignee_id: 'u_marcus',
      reporter_id: 'u_marcus',
      due_date: '2026-12-19',
      start_date: null,
      story_points: null,
      labels: JSON.stringify(['auth']),
      position: 6,
    },
    {
      id: 'iss_web_1',
      project_id: 'proj_web',
      sprint_id: null,
      epic_id: null,
      issue_key: 'WEB-1',
      type: 'story',
      title: 'Add keyboard shortcuts for board navigation',
      description: 'Support J/K to move between cards, C to create issue, and / to focus search.',
      status: 'IN_PROGRESS',
      priority: 'medium',
      assignee_id: 'u_sarah',
      reporter_id: 'u_elena',
      due_date: '2026-12-21',
      start_date: '2026-12-15',
      story_points: 3,
      labels: JSON.stringify(['ux', 'keyboard']),
      position: 0,
    },
    {
      id: 'iss_web_2',
      project_id: 'proj_web',
      sprint_id: null,
      epic_id: null,
      issue_key: 'WEB-2',
      type: 'bug',
      title: 'Drag-and-drop card flickers on Safari 18',
      description: 'Ghost element opacity resets briefly when dragging across column boundaries.',
      status: 'TODO',
      priority: 'high',
      assignee_id: 'u_sarah',
      reporter_id: 'u_devon',
      due_date: '2026-12-19',
      start_date: null,
      story_points: 2,
      labels: JSON.stringify(['bug', 'safari']),
      position: 1,
    },
    {
      id: 'iss_web_3',
      project_id: 'proj_web',
      sprint_id: null,
      epic_id: null,
      issue_key: 'WEB-3',
      type: 'task',
      title: 'Optimize bundle splitting for chart widgets',
      description: 'Lazy-load summary chart modules to reduce initial JS payload by 35%.',
      status: 'IN_REVIEW',
      priority: 'medium',
      assignee_id: 'u_ahmad',
      reporter_id: 'u_sarah',
      due_date: '2026-12-24',
      start_date: '2026-12-16',
      story_points: 3,
      labels: JSON.stringify(['performance']),
      position: 2,
    },
    {
      id: 'iss_web_4',
      project_id: 'proj_web',
      sprint_id: null,
      epic_id: null,
      issue_key: 'WEB-4',
      type: 'story',
      title: 'Dark mode contrast audit on status lozenges',
      description: 'Ensure WCAG AA contrast across all status badges and priority icons.',
      status: 'DONE',
      priority: 'low',
      assignee_id: 'u_elena',
      reporter_id: 'u_elena',
      due_date: '2026-12-16',
      start_date: '2026-12-12',
      story_points: 2,
      labels: JSON.stringify(['a11y']),
      position: 3,
    },
    {
      id: 'iss_ds_1',
      project_id: 'proj_ds',
      sprint_id: 'spr_ds_1',
      epic_id: null,
      issue_key: 'DS-1',
      type: 'story',
      title: 'Design accessible DatePicker & Deadline badge',
      description: 'Include overdue red state, due-soon amber state, and keyboard calendar grid.',
      status: 'IN_PROGRESS',
      priority: 'high',
      assignee_id: 'u_elena',
      reporter_id: 'u_ahmad',
      due_date: '2026-12-22',
      start_date: '2026-12-14',
      story_points: 5,
      labels: JSON.stringify(['design-system', 'components']),
      position: 0,
    },
    {
      id: 'iss_ds_2',
      project_id: 'proj_ds',
      sprint_id: 'spr_ds_1',
      epic_id: null,
      issue_key: 'DS-2',
      type: 'task',
      title: 'Publish Figma token sync script v2',
      description: 'Export semantic color tokens directly to CSS custom properties.',
      status: 'DONE',
      priority: 'medium',
      assignee_id: 'u_elena',
      reporter_id: 'u_sarah',
      due_date: '2026-12-18',
      start_date: '2026-12-14',
      story_points: 2,
      labels: JSON.stringify(['tokens']),
      position: 1,
    },
    {
      id: 'iss_ds_3',
      project_id: 'proj_ds',
      sprint_id: 'spr_ds_1',
      epic_id: null,
      issue_key: 'DS-3',
      type: 'bug',
      title: 'Tooltip clips inside overflow-hidden table cells',
      description: 'Portal tooltips to document.body so they render cleanly over sticky headers.',
      status: 'TODO',
      priority: 'medium',
      assignee_id: 'u_sarah',
      reporter_id: 'u_devon',
      due_date: '2026-12-26',
      start_date: null,
      story_points: 2,
      labels: JSON.stringify(['bug', 'ui']),
      position: 2,
    },
  ];

  const insertIssue = db.prepare(`
    INSERT INTO issues (
      id, project_id, sprint_id, parent_id, epic_id, issue_key, type, title,
      description, status, priority, assignee_id, reporter_id, due_date, start_date,
      story_points, labels, position
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const iss of issues) {
    insertIssue.run(
      iss.id,
      iss.project_id,
      iss.sprint_id ?? null,
      iss.parent_id ?? null,
      iss.epic_id ?? null,
      iss.issue_key,
      iss.type,
      iss.title,
      iss.description,
      iss.status,
      iss.priority,
      iss.assignee_id ?? null,
      iss.reporter_id ?? null,
      iss.due_date ?? null,
      iss.start_date ?? null,
      iss.story_points ?? null,
      iss.labels,
      iss.position
    );
  }

  const insertComment = db.prepare(
    'INSERT INTO comments (id, issue_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)'
  );
  insertComment.run(
    uid('cmt'),
    'iss_core_2',
    'u_marcus',
    'ACS endpoint is up in staging and verified with Okta test tenant. Ready for code review.',
    '2026-12-18 14:20:00'
  );
  insertComment.run(
    uid('cmt'),
    'iss_core_2',
    'u_ahmad',
    'Looks great! Let’s make sure clock skew tolerance is set to 120s.',
    '2026-12-18 15:05:00'
  );

  const insertWorklog = db.prepare(
    'INSERT INTO worklogs (id, issue_id, author_id, time_spent_minutes, time_spent_display, description, logged_at) VALUES (?, ?, ?, ?, ?, ?, ?)'
  );
  insertWorklog.run(
    uid('wl'),
    'iss_core_2',
    'u_marcus',
    210,
    '3h 30m',
    'Implemented XML signature verification and attribute mapping',
    '2026-12-18 13:00:00'
  );

  const insertLog = db.prepare(
    'INSERT INTO activity_logs (id, issue_id, project_id, actor_id, action, field, old_value, new_value, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  insertLog.run(uid('log'), 'iss_core_2', 'proj_core', 'u_ahmad', 'created', null, null, 'CORE-2', '2026-12-11 09:00:00');
  insertLog.run(uid('log'), 'iss_core_2', 'proj_core', 'u_marcus', 'updated', 'status', 'TODO', 'IN_PROGRESS', '2026-12-12 10:15:00');
  insertLog.run(uid('log'), 'iss_core_2', 'proj_core', 'u_marcus', 'updated', 'status', 'IN_PROGRESS', 'IN_REVIEW', '2026-12-18 14:21:00');
  seedLabelsAndFields();
  seedTeams();
}

function seedTeams() {
  const teamCount = db.prepare('SELECT COUNT(*) as c FROM teams').get().c;
  if (teamCount > 0) return;

  db.prepare('INSERT INTO teams (id, name, description, color) VALUES (?, ?, ?, ?)').run(
    'team_eng',
    'Engineering Team',
    'Core platform & web application engineers',
    '#0052CC'
  );
  db.prepare('INSERT INTO teams (id, name, description, color) VALUES (?, ?, ?, ?)').run(
    'team_design',
    'Design Team',
    'Product designers and design system team',
    '#6554C0'
  );

  // Assign projects to teams
  db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)').run('team_eng', 'proj_core');
  db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)').run('team_eng', 'proj_web');
  db.prepare('INSERT OR IGNORE INTO team_projects (team_id, project_id) VALUES (?, ?)').run('team_design', 'proj_ds');

  // Assign users to teams
  for (const uidVal of ['u_ahmad', 'u_sarah', 'u_marcus', 'u_devon']) {
    db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)').run('team_eng', uidVal);
  }
  db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)').run('team_design', 'u_elena');

  // Also add any existing dummy/registered users to Engineering Team by default if they exist
  const extraUsers = db.prepare("SELECT id FROM users WHERE id NOT IN ('u_ahmad','u_sarah','u_marcus','u_elena','u_devon')").all();
  for (const u of extraUsers) {
    db.prepare('INSERT OR IGNORE INTO team_members (team_id, user_id) VALUES (?, ?)').run('team_eng', u.id);
  }
}

function seedLabelsAndFields() {
  const hasCore = db.prepare("SELECT 1 FROM projects WHERE id = 'proj_core'").get();
  if (!hasCore) return;
  const lblCount = db.prepare('SELECT COUNT(*) as c FROM project_labels').get().c;
  if (lblCount === 0) {
    const defaults = [
      { project_id: 'proj_core', name: 'auth', color: '#0052CC' },
      { project_id: 'proj_core', name: 'security', color: '#DE350B' },
      { project_id: 'proj_core', name: 'backend', color: '#00875A' },
      { project_id: 'proj_core', name: 'enterprise', color: '#6554C0' },
      { project_id: 'proj_core', name: 'webhooks', color: '#FF991F' },
      { project_id: 'proj_core', name: 'bug', color: '#BF2600' },
      { project_id: 'proj_web', name: 'ux', color: '#6554C0' },
      { project_id: 'proj_web', name: 'performance', color: '#00875A' },
      { project_id: 'proj_web', name: 'bug', color: '#BF2600' },
      { project_id: 'proj_ds', name: 'design-system', color: '#6554C0' },
      { project_id: 'proj_ds', name: 'components', color: '#0052CC' },
      { project_id: 'proj_ds', name: 'tokens', color: '#00875A' },
    ];
    const ins = db.prepare('INSERT OR IGNORE INTO project_labels (id, project_id, name, color) VALUES (?, ?, ?, ?)');
    for (const l of defaults) {
      ins.run(uid('lbl'), l.project_id, l.name, l.color);
    }
  }

  const fldCount = db.prepare('SELECT COUNT(*) as c FROM project_fields').get().c;
  if (fldCount === 0) {
    const insFld = db.prepare(
      'INSERT INTO project_fields (id, project_id, name, field_type, options, position) VALUES (?, ?, ?, ?, ?, ?)'
    );
    insFld.run(
      'fld_core_env',
      'proj_core',
      'Environment',
      'select',
      JSON.stringify(['Production', 'Staging', 'Development']),
      0
    );
    insFld.run('fld_core_client', 'proj_core', 'Client / Team', 'text', '[]', 1);
    insFld.run(
      'fld_web_browser',
      'proj_web',
      'Target Browser',
      'select',
      JSON.stringify(['Chrome', 'Safari', 'Firefox', 'All']),
      0
    );
  }
}
