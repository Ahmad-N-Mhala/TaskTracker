import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { api, getStoredToken, setStoredToken } from './api/client';
import { matchesIssueSearch } from './constants/jira';
import AuthScreen from './components/AuthScreen';
import TopNav from './components/TopNav';
import Sidebar from './components/Sidebar';
import BoardView from './components/BoardView';
import BacklogView from './components/BacklogView';
import ListView from './components/ListView';
import SummaryView from './components/SummaryView';
import TimelineView from './components/TimelineView';
import ReportsView from './components/ReportsView';
import ProjectSettingsView from './components/ProjectSettingsView';
import DeletedTasksView from './components/DeletedTasksView';
import EmailSettingsView from './components/EmailSettingsView';
import EmailLogsView from './components/EmailLogsView';
import AdminDashboardView from './components/AdminDashboardView';
import AdminWorkloadView from './components/AdminWorkloadView';
import MyTasksView from './components/MyTasksView';
import GanttChartView from './components/GanttChartView';
import YourWorkView from './components/YourWorkView';
import UserManagementView from './components/UserManagementView';
import ProfileView from './components/ProfileView';
import IssueDetailModal from './components/IssueDetailModal';
import UserProfileModal from './components/UserProfileModal';
import ErrorBoundary from './components/ErrorBoundary';
import FloatingGreetingWidget from './components/FloatingGreetingWidget';
import PageLoader, { TopProgressBar } from './components/PageLoader';
import { CreateIssueModal, CreateProjectModal, CreateSpaceModal } from './components/CreateModals';

export default function App() {
  const [authChecked, setAuthChecked] = useState(false);
  const [currentUser, setCurrentUser] = useState(null);
  const [theme, setTheme] = useState(() =>
    localStorage.getItem('hnw_theme') === 'dark' ? 'dark' : 'light'
  );

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    try {
      localStorage.setItem('hnw_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  const handleChangeTheme = useCallback(
    async (nextTheme) => {
      const normalized = nextTheme === 'dark' ? 'dark' : 'light';
      setTheme(normalized);
      if (currentUser) {
        try {
          const res = await api.updateProfile({ theme: normalized });
          if (res?.user) {
            setCurrentUser(res.user);
            setUsers((prev) =>
              prev.map((u) => (u.id === res.user.id ? res.user : u))
            );
          }
        } catch {
          // keep localStorage selection even if network fails
        }
      }
    },
    [currentUser]
  );

  const [users, setUsers] = useState([]);
  const [spaces, setSpaces] = useState([]);
  const [projects, setProjects] = useState([]);
  const [sprints, setSprints] = useState([]);
  const [projectLabels, setProjectLabels] = useState([]);
  const [projectFields, setProjectFields] = useState([]);
  const [recentActivity, setRecentActivity] = useState([]);
  const [teams, setTeams] = useState([]);
  const [allIssues, setAllIssues] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const [activeProject, setActiveProject] = useState(null);
  const [activeView, setActiveView] = useState('board');
  const [activeTopSection, setActiveTopSection] = useState('project');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [routeTransition, setRouteTransition] = useState(false);
  const [dataLoaded, setDataLoaded] = useState(false);
  const [dataRefreshing, setDataRefreshing] = useState(false);

  const [searchQuery, setSearchQuery] = useState(
    () => new URLSearchParams(window.location.search).get('q') || ''
  );
  const [selectedIssueId, setSelectedIssueId] = useState(null);
  const [viewingUserId, setViewingUserId] = useState(null);

  const buildPagePath = useCallback(
    (section = activeTopSection, proj = activeProject, view = activeView) => {
      if (section === 'your-work') return '/your-work';
      if (section === 'tasks') return '/tasks';
      if (section === 'gantt') return '/gantt';
      if (section === 'profile') return '/profile';
      if (section === 'admin-dashboard') return '/admin/dashboard';
      if (section === 'admin-workload') return '/admin/workload';
      if (section === 'admin-users') return '/admin/users';
      if (section === 'admin-deleted') return '/admin/deleted-tasks';
      if (section === 'admin-email') return '/admin/email';
      if (section === 'admin-email-logs') return '/admin/email-logs';
      if (proj) return `/projects/${proj.key}/${view}`;
      return '/';
    },
    [activeTopSection, activeProject, activeView]
  );

  const navigateTo = useCallback(
    (section, proj, view, replace = false) => {
      setRouteTransition(true);
      setTimeout(() => setRouteTransition(false), 480);
      setActiveTopSection(section);
      if (proj) setActiveProject(proj);
      if (view) setActiveView(view);
      const path = buildPagePath(section, proj, view);
      const nextUrl = path + window.location.search;
      if (window.location.pathname + window.location.search !== nextUrl) {
        if (replace) window.history.replaceState({}, '', nextUrl);
        else window.history.pushState({}, '', nextUrl);
      }
    },
    [buildPagePath]
  );

  const handleSearchChange = useCallback((value) => {
    setSearchQuery(value);
    const url = new URL(window.location.href);
    if (value && value.trim()) {
      url.searchParams.set('q', value);
    } else {
      url.searchParams.delete('q');
    }
    window.history.replaceState(window.history.state, '', url.pathname + url.search);
  }, []);

  const openIssue = useCallback(
    (idOrKey, issuesList = allIssues, projectsList = projects) => {
      if (!idOrKey) {
        setSelectedIssueId(null);
        const pagePath = buildPagePath();
        const nextUrl = pagePath + window.location.search;
        if (window.location.pathname + window.location.search !== nextUrl) {
          window.history.pushState({}, '', nextUrl);
        }
        return;
      }
      const found = issuesList.find(
        (i) => i.id === idOrKey || i.issue_key.toUpperCase() === String(idOrKey).toUpperCase()
      );
      if (found) {
        setSelectedIssueId(found.id);
        const proj = projectsList.find((p) => p.id === found.project_id);
        if (proj) setActiveProject(proj);
        const targetUrl = `/browse/${found.issue_key}${window.location.search}`;
        if (window.location.pathname + window.location.search !== targetUrl) {
          window.history.pushState({ issueId: found.id }, '', targetUrl);
        }
      } else {
        setSelectedIssueId(idOrKey);
      }
    },
    [allIssues, projects, buildPagePath]
  );

  const [showCreateIssue, setShowCreateIssue] = useState(false);
  const [showCreateProject, setShowCreateProject] = useState(false);
  const [showCreateSpace, setShowCreateSpace] = useState(false);
  const [toast, setToast] = useState(null);

  const showToast = useCallback((msg, variant = 'success') => {
    const entry = { msg, variant };
    setToast(entry);
    setTimeout(
      () => setToast((curr) => (curr === entry ? null : curr)),
      variant === 'error' ? 6000 : 2600
    );
  }, []);

  useEffect(() => {
    const onUnhandledRejection = (event) => {
      const msg = event?.reason?.message || (typeof event?.reason === 'string' ? event.reason : null);
      if (msg) showToast(msg, 'error');
    };
    const onWindowError = (event) => {
      const msg = event?.error?.message || event?.message;
      if (msg) showToast(msg, 'error');
    };
    window.addEventListener('unhandledrejection', onUnhandledRejection);
    window.addEventListener('error', onWindowError);
    return () => {
      window.removeEventListener('unhandledrejection', onUnhandledRejection);
      window.removeEventListener('error', onWindowError);
    };
  }, [showToast]);

  const refreshData = useCallback(async () => {
    setDataRefreshing(true);
    try {
    const [boot, issues, notifRes] = await Promise.all([
      api.bootstrap(),
      api.listIssues(),
      api.getNotifications().catch(() => ({ notifications: [], unreadCount: 0 })),
    ]);
    setUsers(boot.users);
    setSpaces(boot.spaces);
    setProjects(boot.projects);
    setSprints(boot.sprints);
    setProjectLabels(boot.projectLabels || []);
    setProjectFields(boot.projectFields || []);
    setRecentActivity(boot.recentActivity);
    setTeams(boot.teams || []);
    setAllIssues(issues);
    setNotifications(notifRes.notifications || []);
    setUnreadCount(notifRes.unreadCount || 0);
    setDataLoaded(true);

    const pathname = window.location.pathname;
    const issueMatch = pathname.match(/^\/(?:browse|issues)\/([^/]+)\/?$/i);
    const projMatch = pathname.match(/^\/projects\/([^/]+)(?:\/([^/]+))?\/?$/i);

    let resolvedProject = boot.projects[0] || null;

    if (pathname === '/your-work') {
      setActiveTopSection('your-work');
    } else if (pathname === '/tasks') {
      setActiveTopSection('tasks');
    } else if (pathname === '/gantt') {
      setActiveTopSection('gantt');
    } else if (pathname === '/admin/dashboard') {
      setActiveTopSection('admin-dashboard');
    } else if (pathname === '/admin/workload') {
      setActiveTopSection('admin-workload');
    } else if (pathname === '/profile') {
      setActiveTopSection('profile');
    } else if (pathname === '/admin/users') {
      setActiveTopSection('admin-users');
    } else if (pathname === '/admin/deleted-tasks') {
      setActiveTopSection('admin-deleted');
    } else if (pathname === '/admin/email') {
      setActiveTopSection('admin-email');
    } else if (pathname === '/admin/email-logs') {
      setActiveTopSection('admin-email-logs');
    } else if (projMatch) {
      const pKey = decodeURIComponent(projMatch[1]).toUpperCase();
      const vName = (projMatch[2] || 'board').toLowerCase();
      const matchedProj = boot.projects.find((p) => p.key.toUpperCase() === pKey);
      if (matchedProj) resolvedProject = matchedProj;
      setActiveTopSection('project');
      if (['board', 'backlog', 'list', 'timeline', 'summary', 'reports', 'settings'].includes(vName)) {
        setActiveView(vName);
      }
    } else if (issueMatch) {
      const keyOrId = decodeURIComponent(issueMatch[1]);
      const found = issues.find(
        (i) => i.id === keyOrId || i.issue_key.toUpperCase() === keyOrId.toUpperCase()
      );
      if (found) {
        setSelectedIssueId(found.id);
        const proj = boot.projects.find((p) => p.id === found.project_id);
        if (proj) resolvedProject = proj;
      }
    } else if (resolvedProject) {
      setActiveTopSection('project');
      setActiveView('board');
      if (pathname !== `/projects/${resolvedProject.key}/board`) {
        window.history.replaceState({}, '', `/projects/${resolvedProject.key}/board${window.location.search}`);
      }
    } else {
      setActiveTopSection('tasks');
      if (pathname !== '/tasks') {
        window.history.replaceState({}, '', `/tasks${window.location.search}`);
      }
    }

    if (projMatch && resolvedProject) {
      const pKey = decodeURIComponent(projMatch[1]).toUpperCase();
      const matchedProj = boot.projects.find((p) => p.key.toUpperCase() === pKey);
      if (!matchedProj) {
        setActiveTopSection('project');
        setActiveView('board');
        window.history.replaceState({}, '', `/projects/${resolvedProject.key}/board${window.location.search}`);
      }
    } else if (projMatch && !resolvedProject) {
      setActiveTopSection('tasks');
      window.history.replaceState({}, '', `/tasks${window.location.search}`);
    }

    setActiveProject((prev) => {
      if (projMatch || issueMatch) return resolvedProject;
      if (prev && boot.projects.some((p) => p.id === prev.id)) {
        return boot.projects.find((p) => p.id === prev.id);
      }
      return resolvedProject;
    });
    } finally {
      setDataRefreshing(false);
    }
  }, []);

  useEffect(() => {
    const onPopState = () => {
      const params = new URLSearchParams(window.location.search);
      setSearchQuery(params.get('q') || '');
      const pathname = window.location.pathname;
      const issueMatch = pathname.match(/^\/(?:browse|issues)\/([^/]+)\/?$/i);
      const projMatch = pathname.match(/^\/projects\/([^/]+)(?:\/([^/]+))?\/?$/i);

      if (issueMatch) {
        const keyOrId = decodeURIComponent(issueMatch[1]);
        const found = allIssues.find(
          (i) => i.id === keyOrId || i.issue_key.toUpperCase() === keyOrId.toUpperCase()
        );
        setSelectedIssueId(found ? found.id : null);
        return;
      }
      setSelectedIssueId(null);

      if (pathname === '/your-work') {
        setActiveTopSection('your-work');
      } else if (pathname === '/tasks') {
        setActiveTopSection('tasks');
      } else if (pathname === '/gantt') {
        setActiveTopSection('gantt');
      } else if (pathname === '/profile') {
        setActiveTopSection('profile');
      } else if (pathname === '/admin/dashboard') {
        setActiveTopSection('admin-dashboard');
      } else if (pathname === '/admin/workload') {
        setActiveTopSection('admin-workload');
      } else if (pathname === '/admin/users') {
        setActiveTopSection('admin-users');
      } else if (pathname === '/admin/deleted-tasks') {
        setActiveTopSection('admin-deleted');
      } else if (pathname === '/admin/email') {
        setActiveTopSection('admin-email');
      } else if (pathname === '/admin/email-logs') {
        setActiveTopSection('admin-email-logs');
      } else if (projMatch) {
        const pKey = decodeURIComponent(projMatch[1]).toUpperCase();
        const vName = (projMatch[2] || 'board').toLowerCase();
        const matchedProj = projects.find((p) => p.key.toUpperCase() === pKey);
        if (matchedProj) setActiveProject(matchedProj);
        setActiveTopSection('project');
        if (['board', 'backlog', 'list', 'timeline', 'summary', 'reports', 'settings'].includes(vName)) {
          setActiveView(vName);
        }
      }
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, [allIssues, projects]);

  useEffect(() => {
    if (!currentUser) return;
    const timer = setInterval(async () => {
      try {
        const notifRes = await api.getNotifications();
        setNotifications(notifRes.notifications || []);
        setUnreadCount(notifRes.unreadCount || 0);
      } catch {
        // ignore background poll errors
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [currentUser]);

  useEffect(() => {
    const init = async () => {
      if (getStoredToken()) {
        try {
          const res = await api.me();
          setCurrentUser(res.user);
          if (res.user?.theme === 'dark' || res.user?.theme === 'light') {
            setTheme(res.user.theme);
          }
          await refreshData();
        } catch {
          setStoredToken('');
          setCurrentUser(null);
        }
      }
      setAuthChecked(true);
    };
    init();
  }, [refreshData]);

  const handleAuthenticated = async (user) => {
    setCurrentUser(user);
    if (user?.theme === 'dark' || user?.theme === 'light') {
      setTheme(user.theme);
    }
    const p = window.location.pathname;
    if (p === '/' || p === '/login' || p === '/reset-password' || p === '/forgot-password') {
      window.history.replaceState({}, '', '/');
    }
    await refreshData();
  };

  // Poll in-app bell notifications every 15s while signed in
  useEffect(() => {
    if (!currentUser) return;
    const timer = setInterval(async () => {
      try {
        const res = await api.getNotifications();
        setNotifications(res.notifications || []);
        setUnreadCount(res.unreadCount || 0);
      } catch {
        // ignore transient polling errors
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [currentUser]);

  const handleLogout = async () => {
    setDataLoaded(false);
    try {
      await api.logout();
    } catch {
      // ignore
    }
    setStoredToken('');
    setCurrentUser(null);
    setSelectedIssueId(null);
  };

  const projectIssues = useMemo(() => {
    if (!activeProject) return [];
    return allIssues.filter((i) => i.project_id === activeProject.id);
  }, [allIssues, activeProject]);

  const userMap = useMemo(() => Object.fromEntries(users.map((u) => [u.id, u])), [users]);

  const searchResults = useMemo(() => {
    if (!searchQuery.trim()) return [];
    return allIssues
      .filter((i) => matchesIssueSearch(i, searchQuery, userMap))
      .slice(0, 12);
  }, [allIssues, searchQuery, userMap]);

  const handleCreateIssue = async (payload) => {
    const created = await api.createIssue({
      ...payload,
      reporter_id: payload.reporter_id || currentUser?.id,
    });
    await refreshData();
    showToast(`Created ${created.issue_key}`);
  };

  const handleQuickCreateIssue = async (payload) => {
    try {
      await handleCreateIssue(payload);
    } catch (err) {
      showToast(err.message || 'Failed to create task', 'error');
    }
  };

  const handleUpdateIssue = async (id, fields) => {
    try {
      const updated = await api.updateIssue(id, fields);
      await refreshData();
      if (fields.status) {
        if (updated.status === 'PENDING_APPROVAL' && fields.status === 'DONE') {
          showToast(`${updated.issue_key} sent to Vertical Lead for approval`);
        } else {
          showToast(`${updated.issue_key} moved to ${updated.status.replace(/_/g, ' ')}`);
        }
      } else {
        showToast(`Updated ${updated.issue_key}`);
      }
    } catch (err) {
      showToast(err.message || 'Failed to update task', 'error');
    }
  };

  const handleApproveIssue = async (id) => {
    try {
      const updated = await api.approveIssue(id);
      await refreshData();
      showToast(`Confirmed completion of ${updated.issue_key}`);
    } catch (err) {
      showToast(err.message || 'Failed to approve task', 'error');
    }
  };

  const handleReturnIssue = async (id, reason = '') => {
    try {
      const updated = await api.returnIssue(id, reason);
      await refreshData();
      showToast(`Returned ${updated.issue_key} for rework`);
    } catch (err) {
      showToast(err.message || 'Failed to return task', 'error');
    }
  };

  const handleCreateProject = async (payload) => {
    try {
      const created = await api.createProject(payload);
      await refreshData();
      setActiveProject(created);
      setActiveTopSection('project');
      setActiveView('board');
    } catch (err) {
      showToast(err.message || 'Failed to create project', 'error');
      throw err;
    }
  };

  const handleCreateSpace = async (payload) => {
    try {
      await api.createSpace(payload);
      await refreshData();
    } catch (err) {
      showToast(err.message || 'Failed to create space', 'error');
      throw err;
    }
  };

  const handleCreateSprint = async (projectId) => {
    try {
      await api.createSprint(projectId, {});
      await refreshData();
    } catch (err) {
      showToast(err.message || 'Failed to create sprint', 'error');
    }
  };

  const handleUpdateSprint = async (sprintId, payload) => {
    try {
      await api.updateSprint(sprintId, payload);
      await refreshData();
    } catch (err) {
      showToast(err.message || 'Failed to update sprint', 'error');
    }
  };

  const handleCompleteSprint = async (sprint) => {
    if (!window.confirm(`Complete "${sprint.name}"? Any unfinished issues will return to the Backlog.`)) {
      return;
    }
    try {
      await api.updateSprint(sprint.id, { status: 'closed' });
      await refreshData();
    } catch (err) {
      showToast(err.message || 'Failed to complete sprint', 'error');
    }
  };

  if (!authChecked) {
    return <PageLoader fullScreen label="Loading HNW Task Tracker..." />;
  }

  if (!currentUser || window.location.pathname === '/reset-password' || window.location.pathname === '/forgot-password') {
    return (
      <AuthScreen
        onAuthenticated={handleAuthenticated}
        theme={theme}
        onChangeTheme={handleChangeTheme}
      />
    );
  }

  if (!dataLoaded) {
    return <PageLoader fullScreen label="Loading workspace & tasks..." />;
  }

  return (
    <div className="h-screen flex flex-col bg-white overflow-hidden">
      <TopProgressBar active={routeTransition || dataRefreshing} />
      <TopNav
        currentUser={currentUser}
        onLogout={handleLogout}
        onOpenCreateIssue={() => setShowCreateIssue(true)}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        searchResults={searchResults}
        users={users}
        onSelectUser={(uid) => setViewingUserId(uid)}
        onSelectIssue={(id) => {
          openIssue(id);
        }}
        activeTopSection={activeTopSection}
        activeView={activeView}
        onChangeTopSection={(sec) => navigateTo(sec, activeProject, activeView)}
        theme={theme}
        onChangeTheme={handleChangeTheme}
        notifications={notifications}
        unreadCount={unreadCount}
        onMarkNotificationRead={async (id) => {
          await api.markNotificationRead(id);
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
          setUnreadCount((c) => Math.max(0, c - 1));
        }}
        onMarkNotificationUnread={async (id) => {
          await api.markNotificationUnread(id);
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 0 } : n)));
          setUnreadCount((c) => c + 1);
        }}
        onMarkAllRead={async () => {
          await api.markAllNotificationsRead();
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
          setUnreadCount(0);
        }}
      />

      <div className="flex flex-1 min-h-0 overflow-hidden">
        {activeTopSection === 'project' && (
          <Sidebar
            spaces={spaces}
            teams={teams}
            projects={projects}
            activeProject={activeProject}
            projectIssues={projectIssues}
            onSelectProject={(proj) => {
              navigateTo('project', proj, activeView);
            }}
            activeView={activeView}
            onSelectView={(v) => navigateTo('project', activeProject, v)}
            onOpenCreateSpace={() => setShowCreateSpace(true)}
            onOpenCreateProject={() => setShowCreateProject(true)}
            collapsed={sidebarCollapsed}
            onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
            mobileOpen={mobileSidebarOpen}
            onCloseMobile={() => setMobileSidebarOpen(false)}
          />
        )}

        <main className="flex-1 overflow-y-auto bg-white min-w-0">
          {activeTopSection === 'project' && activeProject && (
            <div className="md:hidden px-4 py-2 bg-[#FAFBFC] border-b border-[#DFE1E6] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => setMobileSidebarOpen(true)}
                className="inline-flex items-center gap-2 text-[13px] font-semibold text-[#172B4D] cursor-pointer"
              >
                <span
                  className="w-6 h-6 rounded-[4px] flex items-center justify-center text-white text-[10px] font-bold shrink-0"
                  style={{ backgroundColor: activeProject.avatar_color || '#2dbb99' }}
                >
                  {activeProject.key.slice(0, 3)}
                </span>
                <span className="truncate">{activeProject.name}</span>
                <span className="text-[11px] font-medium text-[#2dbb99]">({activeView}) ▾</span>
              </button>
            </div>
          )}
          <ErrorBoundary key={`eb-${activeTopSection}-${activeProject?.id || 'none'}-${activeView}`}>
          <div key={`${activeTopSection}-${activeProject?.id || 'none'}-${activeView}`} className="animate-hnw-fade-in">
          {activeTopSection === 'admin-dashboard' ? (
            <AdminDashboardView
              currentUser={currentUser}
              onOpenProject={(proj) => navigateTo('project', proj, 'board')}
            />
          ) : activeTopSection === 'admin-workload' ? (
            <AdminWorkloadView
              currentUser={currentUser}
              projects={projects}
              onSelectIssue={openIssue}
            />
          ) : activeTopSection === 'admin-users' ? (
            <UserManagementView
              currentUser={currentUser}
              projects={projects}
              onUsersChanged={refreshData}
            />
          ) : activeTopSection === 'admin-deleted' ? (
            <DeletedTasksView
              currentUser={currentUser}
              projects={projects}
              users={users}
              onRestored={refreshData}
            />
          ) : activeTopSection === 'admin-email' ? (
            <EmailSettingsView currentUser={currentUser} />
          ) : activeTopSection === 'admin-email-logs' ? (
            <EmailLogsView currentUser={currentUser} />
          ) : activeTopSection === 'tasks' ? (
            <MyTasksView
              currentUser={currentUser}
              projects={projects}
              teams={teams}
              users={users}
              projectLabels={projectLabels}
              allIssues={allIssues}
              onSelectIssue={openIssue}
              onUpdateIssue={handleUpdateIssue}
              onApproveIssue={handleApproveIssue}
              onReturnIssue={handleReturnIssue}
            />
          ) : activeTopSection === 'gantt' ? (
            <GanttChartView
              currentUser={currentUser}
              projects={projects}
              teams={teams}
              allIssues={allIssues}
              users={users}
              onSelectIssue={openIssue}
            />
          ) : activeTopSection === 'profile' ? (
            <ProfileView
              currentUser={currentUser}
              theme={theme}
              onChangeTheme={handleChangeTheme}
              onProfileUpdated={(updatedUser) => {
                setCurrentUser(updatedUser);
                setUsers((prev) =>
                  prev.map((u) => (u.id === updatedUser.id ? updatedUser : u))
                );
              }}
            />
          ) : activeTopSection === 'your-work' ? (
            <YourWorkView
              currentUser={currentUser}
              projects={projects}
              allIssues={allIssues}
              onSelectProject={(proj) => {
                navigateTo('project', proj, 'board');
              }}
              onSelectIssue={openIssue}
            />
          ) : !activeProject ? (
            <div className="p-12 text-center text-[#6B778C]">
              No projects found. Create a project from the sidebar to get started.
            </div>
          ) : (
            <>
              {activeView === 'board' && (
                <BoardView
                  project={activeProject}
                  issues={projectIssues}
                  sprints={sprints}
                  projectLabels={projectLabels}
                  users={users}
                  currentUser={currentUser}
                  onSelectIssue={openIssue}
                  onUpdateIssue={handleUpdateIssue}
                  onQuickCreate={handleQuickCreateIssue}
                  onCompleteSprint={handleCompleteSprint}
                />
              )}
              {activeView === 'backlog' && (
                <BacklogView
                  project={activeProject}
                  issues={projectIssues}
                  sprints={sprints}
                  users={users}
                  onSelectIssue={openIssue}
                  onUpdateIssue={handleUpdateIssue}
                  onQuickCreate={handleCreateIssue}
                  onCreateSprint={handleCreateSprint}
                  onUpdateSprint={handleUpdateSprint}
                />
              )}
              {activeView === 'list' && (
                <ListView
                  project={activeProject}
                  issues={projectIssues}
                  users={users}
                  onSelectIssue={openIssue}
                  onUpdateIssue={handleUpdateIssue}
                  onOpenCreateIssue={() => setShowCreateIssue(true)}
                />
              )}
              {activeView === 'summary' && (
                <SummaryView
                  project={activeProject}
                  issues={projectIssues}
                  users={users}
                  recentActivity={recentActivity}
                  onSelectIssue={openIssue}
                />
              )}
              {activeView === 'timeline' && (
                <TimelineView
                  project={activeProject}
                  issues={projectIssues}
                  users={users}
                  onSelectIssue={openIssue}
                  onUpdateIssue={handleUpdateIssue}
                />
              )}
              {activeView === 'reports' && (
                <ReportsView
                  project={activeProject}
                  projects={projects}
                  sprints={sprints}
                  allIssues={allIssues}
                  users={users}
                  currentUser={currentUser}
                  projectLabels={projectLabels}
                  projectFields={projectFields}
                  onSelectIssue={openIssue}
                />
              )}
              {activeView === 'settings' && (
                <ProjectSettingsView
                  project={activeProject}
                  labels={projectLabels}
                  fields={projectFields}
                  onChanged={refreshData}
                />
              )}
            </>
          )}
          </div>
          </ErrorBoundary>
        </main>
      </div>

      {/* Modals */}
      <ErrorBoundary
        key={`modal-${selectedIssueId || 'none'}`}
        title="Could not display task details"
        onReset={() => openIssue(null)}
      >
        <IssueDetailModal
        issueId={selectedIssueId}
        onClose={() => openIssue(null)}
        onSelectIssue={openIssue}
        onSelectUser={(uid) => setViewingUserId(uid)}
        allIssues={allIssues}
        users={users}
        sprints={sprints}
        projectLabels={projectLabels}
        projectFields={projectFields}
        currentUser={currentUser}
        onIssueUpdated={refreshData}
        onIssueDeleted={refreshData}
      />
      </ErrorBoundary>

      <CreateIssueModal
        open={showCreateIssue}
        onClose={() => setShowCreateIssue(false)}
        projects={projects}
        activeProject={activeProject}
        sprints={sprints}
        projectLabels={projectLabels}
        projectFields={projectFields}
        users={users}
        currentUser={currentUser}
        onCreated={handleCreateIssue}
      />

      <CreateProjectModal
        open={showCreateProject}
        onClose={() => setShowCreateProject(false)}
        spaces={spaces}
        teams={teams}
        users={users}
        onCreated={handleCreateProject}
      />

      <CreateSpaceModal
        open={showCreateSpace}
        onClose={() => setShowCreateSpace(false)}
        onCreated={handleCreateSpace}
      />

      <UserProfileModal
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
        onSelectUser={(uid) => setViewingUserId(uid)}
      />

      <FloatingGreetingWidget
        currentUser={currentUser}
        notifications={notifications}
        onSelectIssue={(id) => openIssue(id)}
        onMarkNotificationRead={async (id) => {
          await api.markNotificationRead(id);
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
          setUnreadCount((c) => Math.max(0, c - 1));
        }}
        onMarkNotificationUnread={async (id) => {
          await api.markNotificationUnread(id);
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 0 } : n)));
          setUnreadCount((c) => c + 1);
        }}
        onMarkAllRead={async () => {
          await api.markAllNotificationsRead();
          setNotifications((prev) => prev.map((n) => ({ ...n, is_read: 1 })));
          setUnreadCount(0);
        }}
      />

      {toast && toast.variant === 'error' && (
        <div
          role="alert"
          className="fixed top-5 left-1/2 -translate-x-1/2 z-[90] max-w-lg w-[calc(100%-2rem)] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium px-4 py-3 rounded-[6px] shadow-2xl border border-[#FF8F73] flex items-start justify-between gap-3"
        >
          <div className="flex items-start gap-2.5">
            <span className="w-5 h-5 rounded-full bg-[#DE350B] text-white text-[12px] font-bold flex items-center justify-center shrink-0 mt-0.5">
              !
            </span>
            <div>
              <div className="font-bold text-[#BF2600]">Cannot update task</div>
              <div className="text-[#172B4D] mt-0.5">{toast.msg}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="text-[#BF2600] hover:underline text-[12px] font-semibold shrink-0 cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {toast && toast.variant !== 'error' && (
        <div className="fixed bottom-24 right-5 z-[70] text-[13px] font-medium px-4 py-2.5 rounded-[6px] shadow-xl border flex items-center gap-2 bg-[#172B4D] text-white border-[#253858]">
          <span className="w-2 h-2 rounded-full bg-[#36B37E]" />
          <span>{typeof toast === 'string' ? toast : toast.msg}</span>
        </div>
      )}
    </div>
  );
}
