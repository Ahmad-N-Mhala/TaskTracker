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
} from 'lucide-react';
import { api } from '../api/client';
import { UserAvatar } from './Icons';

const TEAM_COLORS = ['#0052CC', '#6554C0', '#00875A', '#FF5630', '#FF991F', '#00B8D9'];

export default function UserManagementView({ currentUser, projects = [], onUsersChanged }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';
  const isPM = currentUser?.system_role === 'project_manager';
  const canAccess = isSuperAdmin || isPM;

  const [activeTab, setActiveTab] = useState(isPM ? 'teams' : 'users'); // 'users' | 'teams'
  const [users, setUsers] = useState([]);
  const [teams, setTeams] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showCreateUser, setShowCreateUser] = useState(false);
  const [showCreateTeam, setShowCreateTeam] = useState(false);

  // Create user form
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [autoGeneratePass, setAutoGeneratePass] = useState(true);
  const [password, setPassword] = useState('');
  const [role, setRole] = useState('Developer');
  const [systemRole, setSystemRole] = useState('user');
  const [assignTeamId, setAssignTeamId] = useState('');

  // Create team form
  const [teamName, setTeamName] = useState('');
  const [teamDesc, setTeamDesc] = useState('');
  const [teamColor, setTeamColor] = useState('#0052CC');
  const [teamMembers, setTeamMembers] = useState([]);
  const [teamProjects, setTeamProjects] = useState([]);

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
          Only Super Admins and Project Managers can manage team users and project access.
        </p>
      </div>
    );
  }

  const handleCreateUser = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.adminCreateUser({
        name,
        email,
        password: autoGeneratePass ? undefined : password,
        role,
        system_role: isSuperAdmin ? systemRole : 'user',
        team_id: assignTeamId || (isPM && teams[0]?.id) || null,
      });
      setName('');
      setEmail('');
      setPassword('');
      setAutoGeneratePass(true);
      setRole('Developer');
      setSystemRole('user');
      setAssignTeamId('');
      setShowCreateUser(false);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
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
      alert(`Password updated for ${u.name}.`);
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

  const handleCreateTeam = async (e) => {
    e.preventDefault();
    if (!teamName.trim()) return;
    setError('');
    try {
      await api.adminCreateTeam({
        name: teamName.trim(),
        description: teamDesc.trim(),
        color: teamColor,
        member_ids: teamMembers,
        project_ids: teamProjects,
      });
      setTeamName('');
      setTeamDesc('');
      setTeamColor('#0052CC');
      setTeamMembers([]);
      setTeamProjects([]);
      setShowCreateTeam(false);
      await loadAll();
      onUsersChanged?.();
    } catch (err) {
      setError(err.message);
    }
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
    <div className="p-6 max-w-6xl mx-auto space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Users &amp; Teams</div>
          <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
            <ShieldCheck size={22} className="text-[#0052CC]" />
            Users, Roles &amp; Teams
          </h1>
          <p className="text-[13px] text-[#5E6C84] mt-0.5">
            Manage accounts, Super Admin / User roles, and control which projects each team can access.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowCreateUser(true)}
            className="px-3.5 py-2 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus size={15} />
            Create user
          </button>
          {isSuperAdmin && activeTab === 'teams' && (
            <button
              onClick={() => setShowCreateTeam(true)}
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
              ? 'border-[#0052CC] text-[#0052CC]'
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
              ? 'border-[#0052CC] text-[#0052CC]'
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

      {activeTab === 'users' ? (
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
                  <td colSpan={6} className="py-8 text-center text-[#6B778C]">
                    Loading users...
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = u.id === currentUser.id;
                  return (
                    <tr key={u.id} className="hover:bg-[#F4F5F7]/60">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <UserAvatar user={u} size={28} />
                          <div className="font-semibold text-[#172B4D]">
                            {u.name} {isSelf && <span className="text-[11px] text-[#0052CC]">(You)</span>}
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-[#42526E]">{u.email}</td>
                      <td className="py-2.5 px-4 text-[#5E6C84]">{u.role}</td>
                      <td className="py-2.5 px-4">
                        <select
                          disabled={!isSuperAdmin || isSelf}
                          value={u.system_role}
                          onChange={(e) => handleRoleChange(u.id, e.target.value)}
                          className={`text-[12px] font-semibold px-2 py-1 rounded-[4px] border cursor-pointer disabled:opacity-60 ${
                            u.system_role === 'super_admin'
                              ? 'bg-[#DEEBFF] text-[#0747A6] border-[#B3D4FF]'
                              : u.system_role === 'project_manager'
                              ? 'bg-[#EAE6FF] text-[#403294] border-[#C0B6F2]'
                              : 'bg-[#F4F5F7] text-[#42526E] border-[#DFE1E6]'
                          }`}
                        >
                          <option value="user">User</option>
                          <option value="project_manager">Project Manager</option>
                          <option value="super_admin">Super Admin</option>
                        </select>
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
                })
              )}
            </tbody>
          </table>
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
                      style={{ backgroundColor: team.color || '#0052CC' }}
                    />
                    <div>
                      <h3 className="text-[15px] font-semibold text-[#172B4D]">{team.name}</h3>
                      {team.description && (
                        <p className="text-[12px] text-[#5E6C84]">{team.description}</p>
                      )}
                    </div>
                  </div>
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

                {/* Members Selector */}
                <div>
                  <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84] mb-2 flex items-center gap-1.5">
                    <Users size={12} />
                    Team Members ({team.member_ids.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {users.map((u) => {
                      const active = team.member_ids.includes(u.id);
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => toggleTeamMember(team, u.id)}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[12px] font-medium border transition cursor-pointer ${
                            active
                              ? 'bg-[#E9F2FF] border-[#4C9AFF] text-[#0747A6]'
                              : 'bg-white border-[#DFE1E6] text-[#42526E] hover:bg-[#F4F5F7]'
                          }`}
                        >
                          <UserAvatar user={u} size={18} />
                          <span>{u.name}</span>
                          {active && <Check size={12} className="text-[#0052CC]" />}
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
                  <div className="flex flex-wrap gap-1.5">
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
                            style={{ backgroundColor: p.avatar_color || '#0052CC' }}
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
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[12px] font-semibold text-[#42526E]">Temporary Password</label>
                  <label className="inline-flex items-center gap-1.5 text-[11.5px] text-[#0052CC] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoGeneratePass}
                      onChange={(e) => setAutoGeneratePass(e.target.checked)}
                      className="accent-[#0052CC]"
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
                  <select
                    disabled={!isSuperAdmin}
                    value={isSuperAdmin ? systemRole : 'user'}
                    onChange={(e) => setSystemRole(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] disabled:opacity-70"
                  >
                    <option value="user">User</option>
                    {isSuperAdmin && <option value="project_manager">Project Manager</option>}
                    {isSuperAdmin && <option value="super_admin">Super Admin</option>}
                  </select>
                </div>
              </div>
              {teams.length > 0 && (
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Add to Team</label>
                  <select
                    value={assignTeamId || (isPM ? teams[0]?.id || '' : '')}
                    onChange={(e) => setAssignTeamId(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  >
                    {isSuperAdmin && <option value="">No team yet</option>}
                    {teams.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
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
                  className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer"
                >
                  Create account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Create Team Modal */}
      {showCreateTeam && (
        <div className="fixed inset-0 z-50 bg-[#091E42]/50 flex items-center justify-center px-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-[6px] shadow-2xl border border-[#DFE1E6] my-8">
            <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
              <h2 className="text-[16px] font-semibold text-[#172B4D]">Create team</h2>
              <button onClick={() => setShowCreateTeam(false)} className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer">
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCreateTeam} className="p-5 space-y-4">
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Team Name *</label>
                <input
                  type="text"
                  required
                  value={teamName}
                  onChange={(e) => setTeamName(e.target.value)}
                  placeholder="e.g. Design Team"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Description</label>
                <input
                  type="text"
                  value={teamDesc}
                  onChange={(e) => setTeamDesc(e.target.value)}
                  placeholder="e.g. Product & UI/UX Designers"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Color</label>
                <div className="flex items-center gap-2">
                  {TEAM_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setTeamColor(c)}
                      className={`w-6 h-6 rounded-full cursor-pointer ${
                        teamColor === c ? 'ring-2 ring-offset-2 ring-[#0052CC]' : ''
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1.5">Select Users</label>
                <div className="flex flex-wrap gap-1.5">
                  {users.map((u) => {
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
                        className={`px-2.5 py-1 rounded-full text-[12px] border cursor-pointer ${
                          active
                            ? 'bg-[#E9F2FF] border-[#4C9AFF] text-[#0747A6] font-medium'
                            : 'bg-white border-[#DFE1E6] text-[#42526E]'
                        }`}
                      >
                        {u.name}
                      </button>
                    );
                  })}
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1.5">Select Projects</label>
                <div className="flex flex-wrap gap-1.5">
                  {projects.map((p) => {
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
                        className={`px-2.5 py-1 rounded-full text-[12px] border cursor-pointer ${
                          active
                            ? 'bg-[#E3FCEF] border-[#36B37E] text-[#006644] font-medium'
                            : 'bg-white border-[#DFE1E6] text-[#42526E]'
                        }`}
                      >
                        {p.name} ({p.key})
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateTeam(false)}
                  className="px-3 py-1.5 rounded-[4px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-[4px] text-[13px] font-semibold bg-[#0052CC] hover:bg-[#0747A6] text-white cursor-pointer"
                >
                  Create team
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
