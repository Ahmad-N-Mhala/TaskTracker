import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  UserPlus,
  Trash2,
  KeyRound,
  CheckCircle2,
  Ban,
  X,
  Users,
  FolderKanban,
  Plus,
  Check,
  Pencil,
  Search,
} from 'lucide-react';
import { api } from '../api/client';
import { UserAvatar } from './Icons';
import JiraSelect from './JiraSelect';
import PageLoader from './PageLoader';
import UserProfileModal from './UserProfileModal';

const TEAM_COLORS = ['#2dbb99', '#6554C0', '#00875A', '#FF5630', '#FF991F', '#00B8D9'];

export default function UserManagementView({ currentUser, projects = [], onUsersChanged }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';
  const isDirector = currentUser?.system_role === 'director';
  const isVerticalLead = currentUser?.system_role === 'vertical_lead';
  const isPM = isDirector || isVerticalLead;
  const canAccess = isSuperAdmin || isPM;

  const [activeTab, setActiveTab] = useState(isPM ? 'teams' : 'users'); // 'users' | 'teams'
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [userFormError, setUserFormError] = useState('');
  const [showCreateTeam, setShowCreateTeam] = useState(false);

  // Create user form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [viewingUserId, setViewingUserId] = useState(null);
  const [userSearch, setUserSearch] = useState('');
  const [userRoleFilter, setUserRoleFilter] = useState('ALL');
  const [userStatusFilter, setUserStatusFilter] = useState('ALL');

  // Edit user modal
  const [editingUser, setEditingUser] = useState(null);
  const [editName, setEditName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editRole, setEditRole] = useState('');
  const [editSystemRole, setEditSystemRole] = useState('user');
  const [editUserError, setEditUserError] = useState('');
  const [savingEditUser, setSavingEditUser] = useState(false);
  const [autoGeneratePass, setAutoGeneratePass] = useState(true);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Developer');
  const [systemRole, setSystemRole] = useState('user');
  const [assignTeamId, setAssignTeamId] = useState('');
  const [assignTeamIds, setAssignTeamIds] = useState([]);

  // Create / Edit team form
  const [editingTeam, setEditingTeam] = useState(null);
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamColor, setTeamColor] = useState('#2dbb99');
  const [teamDirectors, setTeamDirectors] = useState([]);
  const [teamVerticalLead, setTeamVerticalLead] = useState('');
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamProjects, setTeamProjects] = useState([]);
  const [teamRequireApproval, setTeamRequireApproval] = useState(false);
  const [teamUserSearch, setTeamUserSearch] = useState('');
  const [teamProjectSearch, setTeamProjectSearch] = useState('');

  const loadAll = async () => {
    setLoading(true);
    setError('');
    try {
      const [uList, tList] = await Promise.all([api.adminListUsers(), api.adminListTeams()]);
      setUsers(uList);
      setTeams(tList);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (canAccess) {
      loadAll();
    } else {
      setLoading(false);
    }
  }, [currentUser]);

  if (!canAccess) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Access Restricted</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins, Directors, and Vertical Leads can manage team users and project access.
        </p>
      </div>
    );
  }

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    setUserFormError('');
    const cleanEmail = email.trim().toLowerCase();
    if (users.some((u) => (u.email || '').toLowerCase() === cleanEmail)) {
      setUserFormError('A user with this email already exists in the system.');
      return;
    }
    try {
      const effectiveRole = isSuperAdmin ? systemRole : isDirector ? systemRole : 'user';
      await api.adminCreateUser({
        name,
        email: cleanEmail,
        phone: phone.trim(),
        password: autoGeneratePass ? undefined : password,
        role,
        system_role: effectiveRole,
        team_id: effectiveRole !== 'director' ? assignTeamId || (isPM && teams[0]?.id) || null : null,
        team_ids: effectiveRole === 'director' ? assignTeamIds : [],
      });
      setName('');
      setEmail('');
      setPhone('');
      setPassword('');
      setAutoGeneratePass(true);
      setRole('Developer');
      setSystemRole('user');
      setAssignTeamId('');
      setAssignTeamIds([]);
      setUserFormError('');
      setShowCreateUser(false);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setUserFormError(err.message);
    }
  };

  const openEditUserModal = (u) => {
    setEditingUser(u);
    setEditName(u.name || '');
    setEditEmail(u.email || '');
    setEditPhone(u.phone || '');
    setEditRole(u.role || 'Developer');
    setEditSystemRole(u.system_role || 'user');
    setEditUserError('');
  };

  const handleSaveEditUser = async (e) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditUserError('');
    if (!editName.trim() || !editEmail.trim()) {
      setEditUserError('Name and email are required.');
      return;
    }
    setSavingEditUser(true);
    try {
      await api.adminUpdateUser(editingUser.id, {
        name: editName.trim(),
        email: editEmail.trim().toLowerCase(),
        phone: editPhone.trim(),
        role: editRole.trim() || 'Member',
        ...(editingUser.id !== currentUser.id ? { system_role: editSystemRole } : {}),
      });
      setSuccess(`Updated user "${editName.trim()}".`);
      setTimeout(() => setSuccess(''), 4000);
      setEditingUser(null);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setEditUserError(err.message);
    } finally {
      setSavingEditUser(false);
    }
  };

  const handleRoleChange = async (userId, nextRole) => {
    setError('');
    try {
      await api.adminUpdateUser(userId, { system_role: nextRole });
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleToggleActive = async (u) => {
    setError('');
    try {
      await api.adminUpdateUser(u.id, { is_active: u.is_active ? 0 : 1 });
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleResetPassword = async (u) => {
    const nextPass = window.prompt(`Enter new password (min 6 chars) for ${u.name}:`);
    if (!nextPass) return;
    if (nextPass.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    try {
      await api.adminUpdateUser(u.id, { password: nextPass });
      setError('');
      setSuccess(`Password updated for ${u.name}.`);
      setTimeout(() => setSuccess(''), 4000);
    } catch (err) {
      setError(err.message);
    }
  };

  const handleDeleteUser = async (u) => {
    if (!window.confirm(`Permanently delete ${u.name} (${u.email})?`)) return;
    try {
      await api.adminDeleteUser(u.id);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const openCreateTeamModal = () => {
    setEditingTeam(null);
    setTeamName('');
    setTeamDesc('');
    setTeamColor('#2dbb99');
    setTeamDirectors([]);
    setTeamVerticalLead('');
    setTeamMembers([]);
    setTeamProjects([]);
    setTeamRequireApproval(false);
    setTeamUserSearch('');
    setTeamProjectSearch('');
    setShowCreateTeam(true);
  };

  const openEditTeamModal = (team) => {
    setEditingTeam(team);
    setTeamName(team.name || '');
    setTeamDesc(team.description || '');
    setTeamColor(team.color || '#2dbb99');
    setTeamDirectors(team.director_ids || []);
    setTeamVerticalLead(team.vertical_lead_id || '');
    setTeamMembers(team.member_ids || []);
    setTeamProjects(team.project_ids || []);
    setTeamRequireApproval(Boolean(team.require_lead_approval));
    setTeamUserSearch('');
    setTeamProjectSearch('');
    setShowCreateTeam(true);
  };

  const handleSaveTeam = async (e) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setError('');
    try {
      const payload = {
        name: teamName.trim(),
        description: teamDesc.trim(),
        color: teamColor,
        ...(isSuperAdmin ? { director_ids: teamDirectors } : {}),
        ...(isSuperAdmin || isDirector ? { vertical_lead_id: teamVerticalLead || null } : {}),
        member_ids: teamMembers,
        project_ids: teamProjects,
        require_lead_approval: teamRequireApproval,
      };
      if (editingTeam) {
        await api.adminUpdateTeam(editingTeam.id, payload);
        setSuccess(`Team "${teamName.trim()}" updated.`);
      } else {
        await api.adminCreateTeam(payload);
        setSuccess(`Team "${teamName.trim()}" created.`);
      }
      setTimeout(() => setSuccess(''), 4000);
      setShowCreateTeam(false);
      setEditingTeam(null);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleTeamDirector = async (team, userId) => {
    const cur = team.director_ids || [];
    const exists = cur.includes(userId);
    const next = exists ? cur.filter((id) => id !== userId) : [...cur, userId];
    await api.adminUpdateTeam(team.id, { director_ids: next });
    await loadAll();
    onUsersChanged?.();
  };

  const handleChangeTeamVerticalLead = async (team, userId) => {
    await api.adminUpdateTeam(team.id, { vertical_lead_id: userId || null });
    await loadAll();
    onUsersChanged?.();
  };

  const toggleTeamMember = async (team, userId) => {
    const exists = team.member_ids.includes(userId);
    const next = exists ? team.member_ids.filter((id) => id !== userId) : [...team.member_ids, userId];
    await api.adminUpdateTeam(team.id, { member_ids: next });
    await loadAll();
    onUsersChanged?.();
  };

  const toggleTeamProject = async (team, projectId) => {
    const exists = team.project_ids.includes(projectId);
    const next = exists
      ? team.project_ids.filter((id) => id !== projectId)
      : [...team.project_ids, projectId];
    await api.adminUpdateTeam(team.id, { project_ids: next });
    await loadAll();
    onUsersChanged?.();
  };

  const handleDeleteTeam = async (team) => {
    if (!window.confirm(`Delete team "${team.name}"?`)) return;
    await api.adminDeleteTeam(team.id);
    await loadAll();
    onUsersChanged?.();
  };

  return (
    <div className="p-6 w-full space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Users &amp; Teams</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <ShieldCheck size={22} className="text-[#2dbb99]" />
            Users, Roles &amp; Teams
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Manage accounts, Super Admin / User roles, and control which projects each team can access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateUser(true)}
            className="px-3.5 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus size={15} />
            Create user
          </button>
          {isSuperAdmin && activeTab === 'teams' && (
            <button
              onClick={openCreateTeamModal}
              className="px-3.5 py-2 rounded-[4px] text-[13px] font-semibold bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#172B4D] border border-[#DFE1E6] flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={15} />
              Create team
            </button>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#DFE1E6]">
        <button
          onClick={() => setActiveTab('users')}
          className={`px-4 py-2 text-[13.5px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'users'
              ? 'border-[#2dbb99] text-[#2dbb99]'
              : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
          }`}
        >
          <UserPlus size={14} />
          Users &amp; Roles ({users.length})
        </button>
        <button
          onClick={() => setActiveTab('teams')}
          className={`px-4 py-2 text-[13.5px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'teams'
              ? 'border-[#2dbb99] text-[#2dbb99]'
              : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
          }`}
        >
          <Users size={14} />
          Teams &amp; Project Access ({teams.length})
        </button>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}

      {success && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#E3FCEF] text-[#006644] text-[13px] font-medium flex items-center gap-2">
          <CheckCircle2 size={15} />
          {success}
        </div>
      )}

      {activeTab === 'users' ? (
        <div className="space-y-3">
          {/* Users Table Search & Filters */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative flex-1 min-w-[220px] max-w-md">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#6B778C]" />
              <input
                type="text"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                placeholder="Search by name, email, phone, or job title..."
                className="w-full h-9 pl-8.5 pr-3 text-[13px] bg-white border border-[#DFE1E6] rounded-[6px]"
              />
            </div>
            <JiraSelect
              value={userRoleFilter}
              onChange={setUserRoleFilter}
              className="h-9 px-2.5 text-[13px] bg-white w-40"
              menuWidth={170}
              options={[
                { value: 'ALL', label: 'All Roles' },
                { value: 'super_admin', label: 'Super Admin' },
                { value: 'director', label: 'Director' },
                { value: 'vertical_lead', label: 'Vertical Lead' },
                { value: 'user', label: 'User' },
              ]}
            />
            <JiraSelect
              value={userStatusFilter}
              onChange={setUserStatusFilter}
              className="h-9 px-2.5 text-[13px] bg-white w-36"
              menuWidth={150}
              options={[
                { value: 'ALL', label: 'All Statuses' },
                { value: 'ACTIVE', label: 'Active' },
                { value: 'INACTIVE', label: 'Deactivated' },
              ]}
            />
            {(userSearch || userRoleFilter !== 'ALL' || userStatusFilter !== 'ALL') && (
              <button
                type="button"
                onClick={() => {
                  setUserSearch('');
                  setUserRoleFilter('ALL');
                  setUserStatusFilter('ALL');
                }}
                className="text-[12.5px] font-medium text-[#2dbb99] hover:underline cursor-pointer"
              >
                Clear
              </button>
            )}
          </div>

        <div className="bg-white border border-[#DFE1E6] rounded-[6px] overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[760px]">
            <thead>
              <tr className="bg-[#FAFBFC] border-b border-[#DFE1E6] text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                <th className="py-2.5 px-4">User</th>
                <th className="py-2.5 px-4">Email</th>
                <th className="py-2.5 px-4">Job Title</th>
                <th className="py-2.5 px-4">Role</th>
                <th className="py-2.5 px-4">Status</th>
                <th className="py-2.5 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EBECF0] text-[13px]">
              {loading ? (
                <tr>
                  <td colSpan={6} className="p-0">
                    <PageLoader compact label="Loading users..." />
                  </td>
                </tr>
              ) : (() => {
                const q = userSearch.trim().toLowerCase();
                const filteredUsers = users.filter((u) => {
                  if (userRoleFilter !== 'ALL' && u.system_role !== userRoleFilter) return false;
                  if (userStatusFilter === 'ACTIVE' && !u.is_active) return false;
                  if (userStatusFilter === 'INACTIVE' && u.is_active) return false;
                  if (q) {
                    const hay = `${u.name || ''} ${u.email || ''} ${u.phone || ''} ${u.role || ''}`.toLowerCase();
                    if (!hay.includes(q)) return false;
                  }
                  return true;
                });
                if (filteredUsers.length === 0) {
                  return (
                    <tr>
                      <td colSpan={6} className="py-10 text-center text-[13px] text-[#6B778C]">
                        No users match your search or filters.
                      </td>
                    </tr>
                  );
                }
                return filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#F4F5F7]/60">
                      <td className="py-2.5 px-4">
                        <button
                          type="button"
                          onClick={() => setViewingUserId(u.id)}
                          className="flex items-center gap-2.5 text-left group cursor-pointer"
                          title="View user profile & reporting hierarchy"
                        >
                          <UserAvatar user={u} size={28} />
                          <div>
                            <div className="font-semibold text-[#172B4D] group-hover:text-[#2dbb99] group-hover:underline">
                              {u.name} {isSelf && <span className="text-[11px] text-[#2dbb99]">(You)</span>}
                            </div>
                            {u.phone && (
                              <div className="text-[11px] text-[#6B778C]">{u.phone}</div>
                            )}
                          </div>
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-[#42526E]">{u.email}</td>
                      <td className="py-2.5 px-4 text-[#5E6C84]">{u.role}</td>
                      <td className="py-2.5 px-4">
                        <JiraSelect
                          disabled={!isSuperAdmin || isSelf}
                          value={u.system_role}
                          onChange={(val) => handleRoleChange(u.id, val)}
                          menuWidth={180}
                          className={`h-7 px-2 text-[12px] font-semibold w-36 ${
                            u.system_role === 'super_admin'
                              ? 'bg-[#E6F8F3] text-[#1E8A70] border-[#A8E6D6]'
                              : u.system_role === 'director'
                              ? 'bg-[#FFFAE6] text-[#974F0C] border-[#FFE380]'
                              : u.system_role === 'vertical_lead'
                              ? 'bg-[#EAE6FF] text-[#403294] border-[#C0B6F2]'
                              : 'bg-[#F4F5F7] text-[#42526E] border-[#DFE1E6]'
                          }`}
                          options={[
                            { value: 'user', label: 'User' },
                            { value: 'vertical_lead', label: 'Vertical Lead' },
                            { value: 'director', label: 'Director' },
                            { value: 'super_admin', label: 'Super Admin' },
                          ]}
                        />
                      </td>
                      <td className="py-2.5 px-4">
                        {u.is_active ? (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-[#E3FCEF] text-[#006644]">
                            <CheckCircle2 size={11} />
                            Active
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11.5px] font-semibold px-2 py-0.5 rounded-full bg-[#FFEBE6] text-[#BF2600]">
                            <Ban size={11} />
                            Deactivated
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {isSuperAdmin ? (
                          <div className="inline-flex items-center gap-1">
                            <button
                              onClick={() => openEditUserModal(u)}
                              title="Edit user details"
                              className="p-1.5 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              onClick={() => handleResetPassword(u)}
                              title="Reset password"
                              className="p-1.5 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
                            >
                              <KeyRound size={14} />
                            </button>
                            {!isSelf && (
                              <>
                                <button
                                  onClick={() => handleToggleActive(u)}
                                  className="px-2 py-1 rounded text-[12px] font-medium hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
                                >
                                  {u.is_active ? 'Deactivate' : 'Activate'}
                                </button>
                                <button
                                  onClick={() => handleDeleteUser(u)}
                                  title="Delete user"
                                  className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                                >
                                  <Trash2 size={14} />
                                </button>
                              </>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11.5px] text-[#97A0AF]">Managed by Super Admin</span>
                        )}
                      </td>
                    </tr>
                  );
                });
              })()}
            </tbody>
          </table>
        </div>
        </div>
      ) : (
        /* Teams & Project Access Tab */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {teams.length === 0 ? (
            <div className="col-span-2 bg-white border border-[#DFE1E6] rounded-[6px] p-10 text-center text-[#6B778C]">
              No teams created yet. Click &ldquo;Create team&rdquo; to group users and assign projects.
            </div>
          ) : (
            teams.map((team) => (
              <div key={team.id} className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-3.5 h-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: team.color || '#2dbb99' }}
                    />
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-[15px] font-semibold text-[#172B4D]">{team.name}</h3>
                        {team.require_lead_approval && (
                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-[#FFFAE6] text-[#974F0C] border border-[#FF991F]/40">
                            Lead Approval On
                          </span>
                        )}
                      </div>
                      {team.description && (
                        <p className="text-[12px] text-[#5E6C84]">{team.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={() => openEditTeamModal(team)}
                      title="Edit team"
                      className="p-1.5 rounded hover:bg-[#EBECF0] text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
                    >
                      <Pencil size={14} />
                    </button>
                    {isSuperAdmin && (
                      <button
                        onClick={() => handleDeleteTeam(team)}
                        title="Delete team"
                        className="p-1.5 rounded hover:bg-[#FFEBE6] text-[#5E6C84] hover:text-[#BF2600] cursor-pointer"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>

                {/* Directors & Vertical Lead */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] mb-1.5">
                      Directors ({(team.director_ids || []).length})
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {users
                        .filter((u) => u.system_role === 'director' || (team.director_ids || []).includes(u.id))
                        .map((u) => {
                          const active = (team.director_ids || []).includes(u.id);
                          return (
                            <button
                              key={u.id}
                              type="button"
                              disabled={!isSuperAdmin}
                              onClick={() => toggleTeamDirector(team, u.id)}
                              className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11.5px] font-medium border transition ${
                                isSuperAdmin ? 'cursor-pointer' : 'opacity-80 cursor-default'
                              } ${
                                active
                                  ? 'bg-[#FFFAE6] border-[#FF991F] text-[#974F0C]'
                                  : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                              }`}
                            >
                              <UserAvatar user={u} size={16} />
                              <span>{u.name}</span>
                              {active && <Check size={11} />}
                            </button>
                          );
                        })}
                      {users.filter((u) => u.system_role === 'director' || (team.director_ids || []).includes(u.id)).length === 0 && (
                        <span className="text-[11.5px] text-[#8993A4]">No Director role users yet</span>
                      )}
                    </div>
                  </div>

                  <div>
                    <div className="text-[11px] font-bold uppercase tracking-wider text-[#5E6C84] mb-1.5">
                      Vertical Lead
                    </div>
                    <JiraSelect
                      disabled={!isSuperAdmin && !isDirector}
                      value={team.vertical_lead_id || ''}
                      onChange={(val) => handleChangeTeamVerticalLead(team, val)}
                      searchable
                      className="w-full h-8 px-2 text-[12px] bg-[#FAFBFC]"
                      menuWidth={210}
                      options={[
                        { value: '', label: 'Unassigned' },
                        ...users.map((u) => ({
                          value: u.id,
                          label: u.name,
                          render: () => (
                            <span className="flex items-center gap-2 truncate">
                              <UserAvatar user={u} size={16} />
                              <span className="truncate">{u.name}</span>
                            </span>
                          ),
                        })),
                      ]}
                    />
                  </div>
                </div>

                {/* Members Selector */}
                <div className="pt-2 border-t border-[#EBECF0]">
                  <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84] mb-2 flex items-center gap-1.5">
                    <Users size={12} />
                    Team Users ({team.member_ids.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {users.map((u) => {
                      const active = team.member_ids.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleTeamMember(team, u.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-[#EBF9F5] border-[#45CCA9] text-[#1E8A70]'
                              : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <UserAvatar user={u} size={18} />
                          <span>{u.name}</span>
                          {active && <Check size={12} className="text-[#2dbb99]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Accessible Projects Selector */}
                <div className="pt-2 border-t border-[#EBECF0]">
                  <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84] mb-2 flex items-center gap-1.5">
                    <FolderKanban size={12} />
                    Projects Visible to This Team ({team.project_ids.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-40 overflow-y-auto pr-1">
                    {projects.map((p) => {
                      const active = team.project_ids.includes(p.id);
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => toggleTeamProject(team, p.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-[#E3FCEF] border-[#36B37E] text-[#006644]'
                              : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <span
                            className="w-2 h-2 rounded-full"
                            style={{ backgroundColor: p.avatar_color || '#2dbb99' }}
                          />
                          <span>{p.name}</span>
                          <span className="font-mono text-[10.5px] opacity-75">({p.key})</span>
                          {active && <Check size={12} className="text-[#00875A]" />}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* Create User Modal */}
      {showCreateUser && (
        <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4">
          <div className="bg-white w-full max-w-md rounded-[6px] shadow-2xl border border-[#DFE1E6]">
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#172B4D]">Create user account</h2>
              <button onClick={() => setShowCreateUser(false)} className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateUser} className="p-5 space-y-3.5">
              {userFormError && (
                <div className="px-3 py-2 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[12.5px] font-medium">
                  {userFormError}
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Phone Number</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. +971 50 123 4567"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[12px] font-semibold text-[#42526E]">Temporary Password</label>
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#2dbb99] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoGeneratePass}
                      onChange={(e) => setAutoGeneratePass(e.target.checked)}
                      className="accent-[#2dbb99]"
                    />
                    Auto-generate random
                  </label>
                </div>
                {autoGeneratePass ? (
                  <div className="h-9 px-3 flex items-center text-[12.5px] text-[#5E6C84] bg-[#F4F5F7] border border-[#DFE1E6] rounded-[4px]">
                    A unique random password will be generated &amp; emailed to the user.
                  </div>
                ) : (
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimum 6 characters"
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Job Title</label>
                  <input
                    type="text"
                    value={role}
                    onChange={(e) => setRole(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">System Role *</label>
                  <JiraSelect
                    disabled={isVerticalLead}
                    value={isVerticalLead ? 'user' : systemRole}
                    onChange={setSystemRole}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                    menuWidth={190}
                    options={[
                      { value: 'user', label: 'User' },
                      ...((isSuperAdmin || isDirector) ? [{ value: 'vertical_lead', label: 'Vertical Lead' }] : []),
                      ...(isSuperAdmin
                        ? [
                            { value: 'director', label: 'Director' },
                            { value: 'super_admin', label: 'Super Admin' },
                          ]
                        : []),
                    ]}
                  />
                </div>
              </div>
              {teams.length > 0 && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                    {systemRole === 'director' ? 'Assign to Teams (Multiple)' : 'Add to Team'}
                  </label>
                  {systemRole === 'director' ? (
                    <JiraSelect
                      multiple
                      searchable
                      value={assignTeamIds}
                      onChange={setAssignTeamIds}
                      placeholder="Select teams for Director..."
                      className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                      menuWidth={260}
                      options={teams.map((t) => ({ value: t.id, label: t.name }))}
                    />
                  ) : (
                    <JiraSelect
                      value={assignTeamId || (isPM ? teams[0]?.id || '' : '')}
                      onChange={setAssignTeamId}
                      className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                      menuWidth={260}
                      options={[
                        ...(isSuperAdmin ? [{ value: '', label: 'No team yet' }] : []),
                        ...teams.map((t) => ({ value: t.id, label: t.name })),
                      ]}
                    />
                  )}
                </div>
              )}
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateUser(false)}
                  className="px-3 py-1.5 rounded-[4px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white cursor-pointer"
                >
                  Create account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create / Edit Team Modal */}
      {showCreateTeam && (
        <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl max-h-[90vh] rounded-[8px] shadow-2xl border border-[#DFE1E6] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-[#DFE1E6] flex items-center justify-between bg-white shrink-0">
              <h2 className="text-[16px] font-semibold text-[#172B4D]">
                {editingTeam ? `Edit team — ${editingTeam.name}` : 'Create team'}
              </h2>
              <button
                onClick={() => {
                  setShowCreateTeam(false);
                  setEditingTeam(null);
                }}
                className="p-1.5 rounded-[4px] hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveTeam} className="flex flex-col flex-1 min-h-0">
              <div className="p-6 space-y-4 overflow-y-auto flex-1">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="sm:col-span-2">
                    <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Team Name *</label>
                    <input
                      type="text"
                      required
                      value={teamName}
                      onChange={(e) => setTeamName(e.target.value)}
                      placeholder="e.g. Design Team"
                      className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Color</label>
                    <div className="flex items-center gap-2 h-9">
                      {TEAM_COLORS.map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => setTeamColor(c)}
                          className={`w-6 h-6 rounded-full cursor-pointer transition ${
                            teamColor === c ? 'ring-2 ring-offset-2 ring-[#2dbb99]' : 'opacity-80 hover:opacity-100'
                          }`}
                          style={{ backgroundColor: c }}
                        />
                      ))}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Description</label>
                  <input
                    type="text"
                    value={teamDesc}
                    onChange={(e) => setTeamDesc(e.target.value)}
                    placeholder="e.g. Product & UI/UX Designers"
                    className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
                  />
                </div>

                <label className="flex items-start gap-3 p-3.5 bg-[#FAFBFC] border border-[#EBECF0] rounded-[6px] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={teamRequireApproval}
                    onChange={(e) => setTeamRequireApproval(e.target.checked)}
                    className="mt-0.5 w-4 h-4 accent-[#2dbb99] cursor-pointer"
                  />
                  <div>
                    <div className="text-[13px] font-semibold text-[#172B4D]">
                      Require Vertical Lead approval on task completion
                    </div>
                    <div className="text-[12px] text-[#5E6C84] mt-0.5">
                      When enabled, tasks marked as completed by team members move to Pending Approval and are sent to the team&apos;s Vertical Lead in My Tasks to confirm or return.
                    </div>
                  </div>
                </label>

                {(isSuperAdmin || isDirector) && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-[#FAFBFC] border border-[#EBECF0] rounded-[6px] p-3.5">
                    {isSuperAdmin && (
                      <div>
                        <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1.5">
                          Directors ({teamDirectors.length})
                        </label>
                        <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto">
                          {users
                            .filter((u) => u.system_role === 'director' || teamDirectors.includes(u.id))
                            .map((u) => {
                              const active = teamDirectors.includes(u.id);
                              return (
                                <button
                                  key={u.id}
                                  type="button"
                                  onClick={() =>
                                    setTeamDirectors((prev) =>
                                      prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                                    )
                                  }
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] border cursor-pointer ${
                                    active
                                      ? 'bg-[#FFFAE6] border-[#FF991F] text-[#974F0C] font-medium'
                                      : 'bg-white border-[#DFE1E6] text-[#42526E]'
                                  }`}
                                >
                                  <UserAvatar user={u} size={16} />
                                  <span>{u.name}</span>
                                </button>
                              );
                            })}
                          {users.filter((u) => u.system_role === 'director' || teamDirectors.includes(u.id)).length === 0 && (
                            <span className="text-[11.5px] text-[#8993A4]">No Director role users yet</span>
                          )}
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-[11.5px] font-bold uppercase text-[#5E6C84] mb-1.5">
                        Vertical Lead
                      </label>
                      <JiraSelect
                        value={teamVerticalLead}
                        onChange={setTeamVerticalLead}
                        searchable
                        className="w-full h-8 px-2.5 text-[12.5px] bg-white"
                        menuWidth={230}
                        options={[
                          { value: '', label: 'Unassigned' },
                          ...users.map((u) => ({
                            value: u.id,
                            label: u.name,
                            render: () => (
                              <span className="flex items-center gap-2 truncate">
                                <UserAvatar user={u} size={16} />
                                <span className="truncate">{u.name}</span>
                              </span>
                            ),
                          })),
                        ]}
                      />
                    </div>
                  </div>
                )}

                {/* Select Users (Searchable + Scrollable) */}
                <div className="border border-[#DFE1E6] rounded-[6px] p-3 space-y-2 bg-[#FAFBFC]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[12px] font-semibold text-[#42526E]">
                      Select Users ({teamMembers.length} / {users.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTeamMembers(users.map((u) => u.id))}
                        className="text-[11px] font-semibold text-[#2dbb99] hover:underline cursor-pointer"
                      >
                        Select all
                      </button>
                      <span className="text-[#DFE1E6]">|</span>
                      <button
                        type="button"
                        onClick={() => setTeamMembers([])}
                        className="text-[11px] font-medium text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
                    <input
                      type="text"
                      value={teamUserSearch}
                      onChange={(e) => setTeamUserSearch(e.target.value)}
                      placeholder="Filter users..."
                      className="w-full h-8 pl-8 pr-2.5 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#2dbb99]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-32 overflow-y-auto pt-1">
                    {users
                      .filter(
                        (u) =>
                          !teamUserSearch.trim() ||
                          u.name.toLowerCase().includes(teamUserSearch.toLowerCase()) ||
                          u.email.toLowerCase().includes(teamUserSearch.toLowerCase())
                      )
                      .map((u) => {
                        const active = teamMembers.includes(u.id);
                        return (
                          <button
                            key={u.id}
                            type="button"
                            onClick={() =>
                              setTeamMembers((prev) =>
                                prev.includes(u.id) ? prev.filter((id) => id !== u.id) : [...prev, u.id]
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] border cursor-pointer transition ${
                              active
                                ? 'bg-[#EBF9F5] border-[#45CCA9] text-[#1E8A70] font-medium'
                                : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                            }`}
                          >
                            <UserAvatar user={u} size={16} />
                            <span>{u.name}</span>
                            {active && <Check size={11} className="text-[#2dbb99]" />}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Select Projects (Searchable + Scrollable) */}
                <div className="border border-[#DFE1E6] rounded-[6px] p-3 space-y-2 bg-[#FAFBFC]">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[12px] font-semibold text-[#42526E]">
                      Select Projects ({teamProjects.length} / {projects.length})
                    </label>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setTeamProjects(projects.map((p) => p.id))}
                        className="text-[11px] font-semibold text-[#2dbb99] hover:underline cursor-pointer"
                      >
                        Select all
                      </button>
                      <span className="text-[#DFE1E6]">|</span>
                      <button
                        type="button"
                        onClick={() => setTeamProjects([])}
                        className="text-[11px] font-medium text-[#5E6C84] hover:text-[#172B4D] cursor-pointer"
                      >
                        Clear
                      </button>
                    </div>
                  </div>
                  <div className="relative">
                    <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-[#6B778C]" />
                    <input
                      type="text"
                      value={teamProjectSearch}
                      onChange={(e) => setTeamProjectSearch(e.target.value)}
                      placeholder="Filter projects by name or key..."
                      className="w-full h-8 pl-8 pr-2.5 text-[12px] bg-white border border-[#DFE1E6] rounded-[4px] focus:outline-none focus:border-[#2dbb99]"
                    />
                  </div>
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto pt-1">
                    {projects
                      .filter(
                        (p) =>
                          !teamProjectSearch.trim() ||
                          p.name.toLowerCase().includes(teamProjectSearch.toLowerCase()) ||
                          p.key.toLowerCase().includes(teamProjectSearch.toLowerCase())
                      )
                      .map((p) => {
                        const active = teamProjects.includes(p.id);
                        return (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setTeamProjects((prev) =>
                                prev.includes(p.id) ? prev.filter((id) => id !== p.id) : [...prev, p.id]
                              )
                            }
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] border cursor-pointer transition ${
                              active
                                ? 'bg-[#E3FCEF] border-[#36B37E] text-[#006644] font-medium'
                                : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                            }`}
                          >
                            <span>
                              {p.name} ({p.key})
                            </span>
                            {active && <Check size={11} className="text-[#006644]" />}
                          </button>
                        );
                      })}
                  </div>
                </div>
              </div>

              <div className="px-6 py-3.5 border-t border-[#DFE1E6] bg-[#FAFBFC] flex justify-end gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateTeam(false);
                    setEditingTeam(null);
                  }}
                  className="px-4 py-1.5 rounded-[4px] text-[13px] font-medium text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white cursor-pointer"
                >
                  {editingTeam ? 'Save changes' : 'Create team'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Edit User Details Modal */}
      {editingUser && (
        <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4">
          <div className="bg-white w-full max-w-md rounded-[6px] shadow-2xl border border-[#DFE1E6]">
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#172B4D]">Edit User Details</h2>
              <button onClick={() => setEditingUser(null)} className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveEditUser} className="p-5 space-y-3.5">
              {editUserError && (
                <div className="px-3 py-2 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[12.5px] font-medium">
                  {editUserError}
                </div>
              )}
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Email *</label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Phone Number</label>
                <input
                  type="text"
                  value={editPhone}
                  onChange={(e) => setEditPhone(e.target.value)}
                  placeholder="e.g. +971 50 123 4567"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Job Title</label>
                  <input
                    type="text"
                    value={editRole}
                    onChange={(e) => setEditRole(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">System Role</label>
                  <JiraSelect
                    disabled={editingUser.id === currentUser.id}
                    value={editSystemRole}
                    onChange={setEditSystemRole}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                    menuWidth={170}
                    options={[
                      { value: 'user', label: 'User' },
                      { value: 'vertical_lead', label: 'Vertical Lead' },
                      { value: 'director', label: 'Director' },
                      { value: 'super_admin', label: 'Super Admin' },
                    ]}
                  />
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="px-4 py-1.5 text-[13px] font-medium text-[#42526E] hover:bg-[#EBECF0] rounded-[4px] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEditUser}
                  className="px-4 py-1.5 text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white rounded-[4px] cursor-pointer disabled:opacity-60"
                >
                  {savingEditUser ? 'Saving...' : 'Save changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <UserProfileModal
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
        onSelectUser={(uid) => setViewingUserId(uid)}
      />
    </div>
  );
}
