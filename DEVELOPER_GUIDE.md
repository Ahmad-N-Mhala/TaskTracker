# TaskTracker (Jira-Style Project & Task Management) — Developer Guide

This document provides everything a developer needs to understand, run, and extend **TaskTracker**.

---

## 1. Tech Stack & Runtime Environment

| Layer | Technology | Version / Notes |
| --- | --- | --- |
| **Runtime** | Node.js | `v25.2.1` (ES Modules `"type": "module"`) |
| **Package Manager** | npm | `11.6.2` |
| **Backend Framework** | Express.js | `^4.21.2` |
| **Database** | SQLite (built-in `node:sqlite`) | Uses `DatabaseSync` with WAL mode (`data/tasktracker.db`) — zero native C++ build dependencies |
| **Email Transport** | Nodemailer | SMTP support + local fallback queue (`email_logs`) |
| **Frontend Framework** | React | `^19.0.0` |
| **Build Tool / Dev Server** | Vite | `^6.0.5` (`@vitejs/plugin-react`) |
| **Styling** | Tailwind CSS | `^4.0.0` (`@tailwindcss/vite`) |
| **Icons** | Lucide React | `^0.468.0` |
| **Languages** | JavaScript (JSX / ESM), SQL (SQLite), CSS | No TypeScript compilation step |

---

## 2. Running Locally

### Prerequisites
- **Node.js 22.5+** (tested on **v25.2.1**, required for built-in `node:sqlite`)
- **npm**

### Install Dependencies
```bash
npm install
```

### Option A: Production / Single-Server Mode (Recommended for testing)
Builds the React frontend into `dist/` and serves both the API (`/api/*`) and the SPA from Express on port **3001**:
```bash
npm run build
npm start
# App available at http://localhost:3001
```

### Option B: Development Mode (Hot Module Replacement)
Run the Express API on port **3001** and the Vite dev server on port **5173** (Vite proxies `/api/*` to `localhost:3001` via `vite.config.js`):
```bash
# Terminal 1 (Backend)
npm run dev

# Terminal 2 (Frontend)
npm run dev:client
# App available at http://localhost:5173
```

---

## 3. Project Structure

```text
TaskTracker/
├── data/
│   └── tasktracker.db             # Auto-created SQLite database (WAL mode)
├── dist/                          # Production Vite build output
├── server/
│   ├── db.js                      # SQLite connection, schema creation, migrations, scrypt password helpers
│   ├── seed.js                    # Initial demo data seeding (users, spaces, projects, sprints, issues, teams)
│   └── index.js                   # Express API server, auth/role middleware, GitHub & email dispatchers
├── src/
│   ├── api/
│   │   └── client.js              # Fetch wrapper with Bearer token handling & all API methods
│   ├── constants/
│   │   └── jira.js                # Statuses, Priorities, Issue Types, date/time formatters
│   ├── components/
│   │   ├── AuthScreen.jsx         # Login, Forgot Password, and Reset Password views
│   │   ├── TopNav.jsx             # Top bar, global search, notification bell, account menu, Reset Password modal
│   │   ├── Sidebar.jsx            # Collapsible Space -> Project tree & planning navigation
│   │   ├── YourWorkView.jsx       # Personal dashboard (assigned tasks & recent projects)
│   │   ├── BoardView.jsx          # Drag-and-drop Kanban/Sprint board with filters & quick-create
│   │   ├── BacklogView.jsx        # Scrum sprint planning & backlog management
│   │   ├── ListView.jsx           # Sortable table with inline status/assignee/priority editing
│   │   ├── TimelineView.jsx       # Chronological deadlines view (Overdue, Due Soon, Upcoming)
│   │   ├── SummaryView.jsx        # Project KPIs, status/priority charts, deadlines, and activity feed
│   │   ├── ReportsView.jsx        # Customizable reports (multi-project scope, filters, groupings, CSV export)
│   │   ├── ProjectSettingsView.jsx# Per-project editable Labels & Custom Fields manager
│   │   ├── IssueDetailModal.jsx   # Jira-style issue modal (subtasks, comments, worklog, history, GitHub branch)
│   │   ├── CreateBranchModal.jsx  # Create GitHub branch modal (REST API or local tracked)
│   │   ├── CreateModals.jsx       # Modals for creating Issues, Projects, and Spaces
│   │   ├── UserManagementView.jsx # Users, Roles, and Teams & Project Access (Super Admin / PM)
│   │   ├── DeletedTasksView.jsx   # Soft-deleted tasks audit, restore, purge, CSV/JSON export (Super Admin)
│   │   ├── EmailSettingsView.jsx  # SMTP config, Test Email, and customizable Email Templates (Super Admin)
│   │   ├── EmailLogsView.jsx      # Server-side paginated Email Delivery Logs table (Super Admin)
│   │   └── Icons.jsx              # IssueTypeIcon, PriorityIcon, UserAvatar, LabelChip
│   ├── App.jsx                    # Root state, URL router (/projects/:key/:view, /browse/:key, /admin/*)
│   ├── index.css                  # Tailwind v4 import + global dropdown/input & scrollbar styles
│   └── main.jsx                   # React 19 entry point
├── index.html                     # HTML shell + Inter / JetBrains Mono fonts
├── vite.config.js                 # Vite + Tailwind v4 + /api proxy config
└── package.json
```

---

## 4. Database Schema (`server/db.js`)

All tables are created automatically on startup in `server/db.js`, with safe `ALTER TABLE` helpers (`ensureColumn`) for forward migrations:

- **Auth & RBAC**:
  - `users` (`id`, `name`, `email`, `initials`, `avatar_color`, `role`, `system_role` [`super_admin` | `project_manager` | `user`], `password_hash`, `is_active`, `created_at`)
  - `sessions` (`token`, `user_id`, `expires_at`, `created_at`)
  - `password_resets` (`token`, `user_id`, `expires_at`, `used`, `created_at`)
- **Teams & Project Access**:
  - `teams` (`id`, `name`, `description`, `color`, `created_at`)
  - `team_members` (`team_id`, `user_id`)
  - `team_projects` (`team_id`, `project_id`)
- **Workspace & Projects**:
  - `spaces` (`id`, `name`, `key`, `description`, `color`, `created_at`)
  - `projects` (`id`, `space_id`, `name`, `key`, `description`, `lead_id`, `type` [`scrum` | `kanban`], `avatar_color`, `issue_counter`, `github_repo`, `github_default_branch`, `github_token`, `created_at`)
  - `project_labels` (`id`, `project_id`, `name`, `color`)
  - `project_fields` (`id`, `project_id`, `name`, `field_type` [`text` | `number` | `date` | `select`], `options`, `position`)
  - `sprints` (`id`, `project_id`, `name`, `goal`, `start_date`, `end_date`, `status` [`future` | `active` | `closed`])
- **Issues & Logging**:
  - `issues` (`id`, `project_id`, `sprint_id`, `parent_id`, `epic_id`, `issue_key`, `type`, `title`, `description`, `status`, `priority`, `assignee_id`, `reporter_id`, `due_date`, `start_date`, `story_points`, `working_hours`, `labels`, `custom_fields`, `position`, `deleted_at`, `deleted_by`, `created_at`, `updated_at`)
  - `issue_branches` (`id`, `issue_id`, `project_id`, `created_by`, `repo`, `source_branch`, `branch_name`, `branch_url`, `synced_to_github`)
  - `comments`, `worklogs`, `activity_logs`, `notifications`
- **Email System**:
  - `email_settings` (singleton row `'default'` storing SMTP host/port/auth, sender identity, and trigger flags)
  - `email_templates` (`id`, `name`, `description`, `subject`, `body`, `enabled`)
  - `email_logs` (indexed by `created_at DESC` and `status` for fast pagination)

---

## 5. Authentication, Roles & Permissions

Authentication uses **scrypt** password hashing (`salt:hash`) and 30-day Bearer tokens stored in `sessions` (sent via `Authorization: Bearer <token>` from `localStorage`).

### Roles (`users.system_role`)
1. **`super_admin` (Super Admin)**:
   - Sees **all** spaces, projects, and issues regardless of team membership.
   - Full access to `/admin/users` (create/edit/deactivate/delete users, assign any role, create/delete teams), `/admin/deleted-tasks` (restore or purge soft-deleted issues), `/admin/email` (SMTP & email templates), and `/admin/email-logs` (paginated email logs).
2. **`project_manager` (Project Manager)**:
   - Sees only projects assigned to their team(s).
   - Can access **My Team** (`/admin/users`) to add/remove standard `user` accounts and projects within their own team(s), or create new `user` accounts under their team.
   - Any new project created by a Project Manager is automatically linked to their team(s).
3. **`user` (Standard User)**:
   - Sees only projects assigned to teams they belong to (`getAccessibleProjectIds` in `server/index.js`).
   - Blocked (`403`) from accessing issues in other teams' projects and from all `/api/admin/*` endpoints.

### Seeded Demo Accounts (Password: `password123`)
- **Super Admin**: `ahmad@acme.dev`
- **Project Manager / Developers**: `marcus@acme.dev`, `sarah@acme.dev`, `elena@acme.dev`, `devon@acme.dev`

---

## 6. Key API Endpoints (`server/index.js`)

- **Auth**:
  - `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`
  - `POST /api/auth/change-password` (authenticated user changes own password)
  - `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` (token-based reset)
- **Workspace & Issues**:
  - `GET /api/bootstrap` (scoped to accessible projects)
  - `POST /api/spaces`, `POST /api/projects`, `PATCH /api/projects/:id/github`
  - `GET /api/issues`, `GET /api/issues/:id` (accepts `id` or `issue_key`), `POST /api/issues`, `PATCH /api/issues/:id`, `DELETE /api/issues/:id` (soft delete)
  - `POST /api/issues/:id/comments`, `POST /api/issues/:id/worklogs`, `POST /api/issues/:id/branches`
  - `POST /api/projects/:projectId/labels`, `PATCH /api/labels/:id`, `DELETE /api/labels/:id`
  - `POST /api/projects/:projectId/fields`, `PATCH /api/fields/:id`, `DELETE /api/fields/:id`
  - `GET /api/notifications`, `PATCH /api/notifications/:id/read`, `POST /api/notifications/read-all`
- **Admin (`requireSuperAdmin` / `requireAdminOrPM`)**:
  - `GET/POST /api/admin/users`, `PATCH/DELETE /api/admin/users/:id`
  - `GET/POST /api/admin/teams`, `PATCH/DELETE /api/admin/teams/:id`
  - `GET /api/admin/deleted-issues`, `POST /api/admin/deleted-issues/:id/restore`, `DELETE /api/admin/deleted-issues/:id`
  - `GET/PATCH /api/admin/email-settings`, `POST /api/admin/email-settings/test`
  - `GET /api/admin/email-templates`, `PATCH /api/admin/email-templates/:id`, `POST /api/admin/email-templates/:id/reset`
  - `GET /api/admin/email-logs?page=1&pageSize=25&q=...&status=...&from=...&to=...`

---

## 7. Frontend Routing & URL Synchronization

`src/App.jsx` manages client-side routing via the browser History API (`pushState`, `replaceState`, `popstate`), and Express serves `dist/index.html` for all non-API routes:

- `/your-work` — Personal work dashboard
- `/projects/:projectKey/:view` — `board`, `backlog`, `list`, `timeline`, `summary`, `reports`, `settings`
- `/browse/:issueKey` — Direct shareable URL for any task (preserves query params when opening/closing)
- `/admin/users` — Users & Teams management
- `/admin/deleted-tasks` — Deleted Tasks trash & restore
- `/admin/email` — SMTP & Email Templates configuration
- `/admin/email-logs` — Paginated Email Delivery Logs
- `/forgot-password` & `/reset-password?token=...` — Password reset flow

Filter states in **Global Search** (`?q=`), **Board** (`?board_q=`, `board_assignee`, `board_mine`, `board_priority`), **List** (`?list_q=`, `list_status`), and **Reports** (`?projects=`, `report_q`, `assignee`, `reporter`, `status`, `priority`, `type`, `label`, `deadline`, `dateField`, `from`, `to`, `groupBy`, `metric`) are synced directly to URL query parameters.

---

## 8. Common Extension Tasks

- **Adding a new Email Template**: Add an entry to `DEFAULT_EMAIL_TEMPLATES` in `server/index.js` and pass `triggerType: '<your_id>'` with `vars` to `dispatchEmail(...)`. It will automatically appear in the **Email Templates** tab on `/admin/email`.
- **Adding a new Project View**: Create a component in `src/components/`, add its tab entry in `PROJECT_VIEWS` in `src/components/Sidebar.jsx`, and add its `activeView === '...'` branch in `src/App.jsx`.
- **Resetting the Database**: Stop the server, delete `data/tasktracker.db*`, and restart (`node server/index.js`) to re-run `seedIfEmpty()` with fresh demo data.
