# HNW Task Tracker — System & Developer Documentation

**HNW Task Tracker** is a full-stack, Jira-style project and task management web application with role-based access control, team-scoped project visibility, GitHub branch creation, customizable fields/labels/reports, in-app notifications, soft-delete audit/restore, and configurable SMTP email notifications & templates.

---

## 1. GitHub Repository & Cloning

| Property | Value |
| --- | --- |
| **HTTPS URL** | `https://github.com/Ahmad-N-Mhala/TaskTracker.git` |
| **SSH URL** | `git@github.com:Ahmad-N-Mhala/TaskTracker.git` |
| **Default Branch** | `main` |
| **Ignored Paths (`.gitignore`)** | `node_modules/`, `dist/`, `data/`, `.DS_Store`, `*.log`, `.env` |

### Clone & Setup
```bash
# Clone via HTTPS (or use git@github.com:Ahmad-N-Mhala/TaskTracker.git for SSH)
git clone https://github.com/Ahmad-N-Mhala/TaskTracker.git
cd TaskTracker

# Install dependencies
npm install
```

### Standard Git Workflow
```bash
git checkout main
git pull origin main
git checkout -b feature/<ISSUE-KEY>-short-description
# ...make changes...
git add .
git commit -m "Describe your change"
git push -u origin feature/<ISSUE-KEY>-short-description
```

---

## 2. Environments, Languages & Tech Stack

| Layer | Technology | Version / Details |
| --- | --- | --- |
| **Runtime** | Node.js | `v25.2.1` (minimum `v22.5+` for built-in `node:sqlite`; ES Modules `"type": "module"`) |
| **Package Manager** | npm | `v11.6.2` |
| **Backend** | Express.js | `^4.21.2` |
| **Database** | SQLite (`node:sqlite`) | `DatabaseSync` in WAL mode (`data/tasktracker.db`), zero native C++ bindings |
| **Email** | Nodemailer | `^7.x` (SMTP transport + local `email_logs` fallback queue) |
| **Frontend** | React | `^19.0.0` |
| **Bundler / Dev Server** | Vite | `^6.0.5` (`@vitejs/plugin-react`) |
| **Styling** | Tailwind CSS | `^4.0.0` (`@tailwindcss/vite`) |
| **Icons** | Lucide React | `^0.468.0` |
| **Languages** | JavaScript (JSX / ESM), SQL (SQLite), CSS, HTML | No TypeScript compilation step |

---

## 3. Running Locally

### Option A: Single-Server Production Mode (Port `3001`)
Builds the React app into `dist/` and serves both `/api/*` and the SPA from Express:
```bash
npm run build
npm start
# Open http://localhost:3001
```

### Option B: Development Mode with Hot Reload (Ports `5173` + `3001`)
`vite.config.js` proxies all `/api` requests from `http://localhost:5173` to `http://localhost:3001`:
```bash
# Terminal 1 — Backend API
npm run dev

# Terminal 2 — Vite Frontend
npm run dev:client
# Open http://localhost:5173
```

---

## 4. Project Structure

```text
TaskTracker/
├── .gitignore                     # Excludes node_modules/, dist/, data/, .env, *.log
├── DEVELOPER_GUIDE.md             # This documentation
├── index.html                     # HTML entry (Inter & JetBrains Mono fonts)
├── package.json                   # Scripts & dependencies
├── vite.config.js                 # Vite + Tailwind v4 + /api proxy
├── data/
│   └── tasktracker.db             # Auto-created SQLite DB (WAL mode, not in git)
├── dist/                          # Production frontend bundle (not in git)
├── server/
│   ├── db.js                      # SQLite schema, indexes, ensureColumn migrations, scrypt helpers
│   ├── seed.js                    # Seeds demo users, spaces, projects, sprints, issues, labels, fields, teams
│   └── index.js                   # Express API, RBAC middleware, GitHub API, email dispatcher
└── src/
    ├── main.jsx                   # React 19 entry point
    ├── index.css                  # Tailwind v4 + unified custom dropdown/input & scrollbar styles
    ├── App.jsx                    # Root state, History API URL router, auth gate, modals
    ├── api/
    │   └── client.js              # Fetch client with Bearer token auth & all API wrappers
    ├── constants/
    │   └── jira.js                # Statuses, priorities, issue types, date/time formatters
    └── components/
        ├── AuthScreen.jsx         # Login, Forgot Password, Reset Password (public registration hidden)
        ├── TopNav.jsx             # Top nav, global search, notification bell, account menu, Reset Password modal
        ├── Sidebar.jsx            # Collapsible Space -> Project tree & planning views
        ├── YourWorkView.jsx       # Personal dashboard (assigned tasks & accessible projects)
        ├── BoardView.jsx          # Drag-and-drop Kanban/Sprint board, filters, quick create
        ├── BacklogView.jsx        # Scrum sprint planning, start/complete sprints, backlog
        ├── ListView.jsx           # Sortable table with inline status/assignee/priority editing
        ├── TimelineView.jsx       # Deadline buckets (Overdue, Due Soon, Upcoming, Completed)
        ├── SummaryView.jsx        # Project KPIs, status/priority charts, deadlines, activity log
        ├── ReportsView.jsx        # Multi-project customizable reports, pivot charts, CSV export
        ├── ProjectSettingsView.jsx# Per-project editable Labels & Custom Fields
        ├── IssueDetailModal.jsx   # Issue modal (subtasks, working hours, comments, worklog, history, GitHub branch)
        ├── CreateBranchModal.jsx  # Create GitHub branch modal (GitHub API or local tracked)
        ├── CreateModals.jsx       # Create Issue, Create Project, and Create Space modals
        ├── UserManagementView.jsx # Users, Roles, and Teams & Project Access (Super Admin / PM)
        ├── DeletedTasksView.jsx   # Soft-deleted tasks audit, restore, purge, CSV/JSON export (Super Admin)
        ├── EmailSettingsView.jsx  # SMTP settings, Test Email, customizable Email Templates (Super Admin)
        ├── EmailLogsView.jsx      # Server-side paginated Email Delivery Logs table (Super Admin)
        └── Icons.jsx              # IssueTypeIcon, PriorityIcon, UserAvatar, LabelChip
```

---

## 5. Database Schema (`server/db.js`)

Tables are initialized on startup, with forward-compatible `ensureColumn` migrations:

- **Auth & Password Reset**:
  - `users`: `id`, `name`, `email`, `initials`, `avatar_color`, `role`, `system_role` (`super_admin` | `project_manager` | `user`), `password_hash`, `is_active`, `created_at`
  - `sessions`: `token`, `user_id`, `expires_at`, `created_at`
  - `password_resets`: `token`, `user_id`, `expires_at`, `used`, `created_at`
- **Teams & Project Isolation**:
  - `teams`: `id`, `name`, `description`, `color`, `created_at`
  - `team_members`: `(team_id, user_id)`
  - `team_projects`: `(team_id, project_id)`
- **Spaces, Projects & Configuration**:
  - `spaces`: `id`, `name`, `key`, `description`, `color`, `created_at`
  - `projects`: `id`, `space_id`, `name`, `key`, `description`, `lead_id`, `type` (`scrum` | `kanban`), `avatar_color`, `issue_counter`, `github_repo`, `github_default_branch`, `github_token`, `created_at`
  - `project_labels`: `id`, `project_id`, `name`, `color`
  - `project_fields`: `id`, `project_id`, `name`, `field_type` (`text` | `number` | `date` | `select`), `options`, `position`
  - `sprints`: `id`, `project_id`, `name`, `goal`, `start_date`, `end_date`, `status` (`future` | `active` | `closed`)
- **Tasks, GitHub & Audit**:
  - `issues`: `id`, `project_id`, `sprint_id`, `parent_id`, `epic_id`, `issue_key`, `type`, `title`, `description`, `status`, `priority`, `assignee_id`, `reporter_id`, `due_date`, `start_date`, `story_points`, `working_hours`, `labels` (JSON), `custom_fields` (JSON), `position`, `deleted_at`, `deleted_by`, `created_at`, `updated_at`
  - `issue_branches`: `id`, `issue_id`, `project_id`, `created_by`, `repo`, `source_branch`, `branch_name`, `branch_url`, `synced_to_github`
  - `comments`, `worklogs`, `activity_logs`, `notifications`
- **Email System**:
  - `email_settings`: singleton row `'default'` (`enabled`, `from_name`, `from_email`, `reply_to`, `smtp_host`, `smtp_port`, `smtp_secure`, `smtp_user`, `smtp_pass`, `notify_on_assign`, `notify_on_update`, `notify_on_comment`)
  - `email_templates`: `id`, `name`, `description`, `subject`, `body`, `enabled`, `updated_at`
  - `email_logs`: `id`, `to_email`, `subject`, `body`, `status`, `error_message`, `created_at` (indexed on `created_at DESC` and `status`)

---

## 6. Authentication, Roles & Permissions

- **Password Hashing**: `crypto.scryptSync` with random 16-byte salt and `crypto.timingSafeEqual`.
- **Sessions**: 30-day Bearer tokens stored in `sessions` and sent via `Authorization: Bearer <token>`.
- **Login Page**: Public account registration is hidden from the login UI; accounts are provisioned by **Super Admins** or **Project Managers**.
- **Random Temporary Passwords**: When creating a user in **Users & Teams**, leaving password blank (default **Auto-generate random**) generates a unique 12-character random password (`generateRandomTempPassword`) and emails it via the `welcome` template.
- **Self-Service Password Reset**: Every user has **Reset Password** in the top-right Account Menu (`POST /api/auth/change-password` or email reset link via `/forgot-password` and `/reset-password?token=...`).

### Roles (`users.system_role`)
1. **`super_admin` (Super Admin)**:
   - Full access to all spaces, projects, issues, teams, and users.
   - Exclusive access to `/admin/deleted-tasks`, `/admin/email`, and `/admin/email-logs`.
2. **`project_manager` (Project Manager)**:
   - Sees and manages only projects assigned to their team(s).
   - Can access **My Team** (`/admin/users`) to add/remove standard `user` accounts and projects in their own team(s), or create new `user` accounts under their team.
3. **`user` (Standard User)**:
   - Sees only projects assigned to teams they belong to; receives `403` on other projects and all `/api/admin/*` routes.

### Seeded Demo Accounts (Password: `password123`)
- **Super Admin**: `ahmad@acme.dev`
- **Standard Users**: `sarah@acme.dev`, `marcus@acme.dev`, `elena@acme.dev`, `devon@acme.dev`

---

## 7. Core Features Summary

- **Jira Views**: `Board` (drag-and-drop), `Backlog` (sprints), `List` (inline edit + sortable), `Deadlines` (timeline buckets), `Summary` (analytics), `Reports` (multi-project scope, all filters, custom groupings, metrics, CSV export), and `Fields & Labels` (per-project editable labels & custom fields).
- **Task Details**: Unique ID & `/browse/<KEY>` URL, `working_hours`, `created_at`, `due_date`, subtasks, comments, worklogs, activity history, and **Development → Create branch** (creates branches via GitHub REST API when a PAT is configured, or tracks locally with `git checkout -b` copy).
- **Notifications**: Real-time bell in `TopNav` + optional SMTP email dispatch when tasks are assigned, updated, or commented on.
- **Email Templates & Logs**: 7 customizable templates (`assigned`, `updated`, `commented`, `worklog`, `welcome`, `password_reset`, `test`) with per-template On/Off toggles, live preview, and a server-side paginated **Email Logs** table.
- **Deleted Tasks**: Soft-delete (`deleted_at`, `deleted_by`) with Super Admin restore, permanent purge, filters, and CSV/JSON export.

---

## 8. API Reference (`server/index.js`)

- **Auth**: `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `POST /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`
- **Workspace**: `GET /api/bootstrap`, `POST /api/spaces`, `POST /api/projects`, `PATCH /api/projects/:id/github`
- **Issues**: `GET /api/issues`, `GET /api/issues/:id` (by `id` or `issue_key`), `POST /api/issues`, `PATCH /api/issues/:id`, `DELETE /api/issues/:id`
- **Sub-resources**: `POST /api/issues/:id/comments`, `POST /api/issues/:id/worklogs`, `POST /api/issues/:id/branches`, `POST/PATCH /api/projects/:id/sprints`
- **Labels & Fields**: `POST /api/projects/:projectId/labels`, `PATCH/DELETE /api/labels/:id`, `POST /api/projects/:projectId/fields`, `PATCH/DELETE /api/fields/:id`
- **Notifications**: `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`
- **Admin**:
  - `GET/POST /api/admin/users`, `PATCH/DELETE /api/admin/users/:id`
  - `GET/POST /api/admin/teams`, `PATCH/DELETE /api/admin/teams/:id`
  - `GET /api/admin/deleted-issues`, `POST /api/admin/deleted-issues/:id/restore`, `DELETE /api/admin/deleted-issues/:id`
  - `GET/PATCH /api/admin/email-settings`, `POST /api/admin/email-settings/test`
  - `GET /api/admin/email-templates`, `PATCH /api/admin/email-templates/:id`, `POST /api/admin/email-templates/:id/reset`
  - `GET /api/admin/email-logs?page=1&pageSize=25&q=...&status=...&from=...&to=...`

---

## 9. Frontend URL Routes (`src/App.jsx`)

- `/your-work` — Personal dashboard
- `/projects/:projectKey/:view` — `board`, `backlog`, `list`, `timeline`, `summary`, `reports`, `settings`
- `/browse/:issueKey` — Direct task URL (preserves active query params)
- `/admin/users` — Users, Roles & Teams
- `/admin/deleted-tasks` — Deleted Tasks & Restore
- `/admin/email` — Email Configuration & Templates
- `/admin/email-logs` — Paginated Email Delivery Logs
- `/forgot-password` & `/reset-password?token=...` — Password reset flow

---

## 10. Resetting the Local Database
Stop the server, remove `data/tasktracker.db*`, and restart `node server/index.js` to re-run `seedIfEmpty()` with clean demo data.
