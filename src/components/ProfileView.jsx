import React, { useEffect, useRef, useState } from 'react';
import {
  UserCircle2,
  Camera,
  Trash2,
  Save,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Mail,
  Phone,
  Briefcase,
  Shield,
  Sun,
  Moon,
  Palette,
  GitBranch,
  ArrowRight,
} from 'lucide-react';
import { api } from '../api/client';
import { UserAvatar } from './Icons';
import UserProfileModal from './UserProfileModal';

const AVATAR_COLORS = ['#2dbb99', '#6554C0', '#00875A', '#FF5630', '#FF991F', '#00B8D9', '#42526E'];

function resizeImageToDataUrl(file, maxSize = 256) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = maxSize;
        canvas.height = maxSize;
        const ctx = canvas.getContext('2d');
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, maxSize, maxSize);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Could not process image file.'));
      img.src = reader.result;
    };
    reader.onerror = () => reject(new Error('Failed to read image file.'));
    reader.readAsDataURL(file);
  });
}

export default function ProfileView({ currentUser, theme = 'light', onChangeTheme, onProfileUpdated }) {
  const fileInputRef = useRef(null);

  const [name, setName] = useState(currentUser?.name || '');
  const [role, setRole] = useState(currentUser?.role || '');
  const [phone, setPhone] = useState(currentUser?.phone || '');
  const [avatarColor, setAvatarColor] = useState(currentUser?.avatar_color || '#2dbb99');
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatar_url || '');
  const [orgData, setOrgData] = useState(null);
  const [viewingUserId, setViewingUserId] = useState(null);

  useEffect(() => {
    if (!currentUser?.id) return;
    api.getUserProfile(currentUser.id).then(setOrgData).catch(() => {});
  }, [currentUser?.id]);

  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileErr, setProfileErr] = useState('');

  // Password change state
  const [currPass, setCurrPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [savingPw, setSavingPw] = useState(false);
  const [pwMsg, setPwMsg] = useState('');
  const [pwErr, setPwErr] = useState('');

  const previewUser = {
    ...currentUser,
    name: name || currentUser?.name || 'User',
    initials: (name || currentUser?.name || 'U')
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .toUpperCase()
      .slice(0, 2),
    avatar_color: avatarColor,
    avatar_url: avatarUrl,
    role: role || currentUser?.role,
  };

  const handlePhotoSelect = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProfileErr('');
    setProfileMsg('');
    if (!file.type.startsWith('image/')) {
      setProfileErr('Please select a valid image file (PNG, JPG, WebP, or GIF).');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      setProfileErr('Please choose an image smaller than 8 MB.');
      return;
    }
    try {
      const dataUrl = await resizeImageToDataUrl(file, 256);
      setAvatarUrl(dataUrl);
      // Save photo immediately so user sees it reflected right away
      const res = await api.updateProfile({ avatar_url: dataUrl });
      onProfileUpdated?.(res.user);
      setProfileMsg('Profile photo updated.');
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleRemovePhoto = async () => {
    setProfileErr('');
    setProfileMsg('');
    try {
      setAvatarUrl('');
      const res = await api.updateProfile({ avatar_url: '' });
      onProfileUpdated?.(res.user);
      setProfileMsg('Profile photo removed.');
    } catch (err) {
      setProfileErr(err.message);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (!name.trim()) {
      setProfileErr('Full name cannot be empty.');
      return;
    }
    setSavingProfile(true);
    setProfileErr('');
    setProfileMsg('');
    try {
      const res = await api.updateProfile({
        name: name.trim(),
        role: role.trim() || 'Member',
        phone: phone.trim(),
        avatar_color: avatarColor,
        avatar_url: avatarUrl,
      });
      onProfileUpdated?.(res.user);
      setProfileMsg('Profile saved successfully.');
    } catch (err) {
      setProfileErr(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    setPwErr('');
    setPwMsg('');
    if (newPass.length < 6) {
      setPwErr('New password must be at least 6 characters.');
      return;
    }
    if (newPass !== confirmPass) {
      setPwErr('New passwords do not match.');
      return;
    }
    setSavingPw(true);
    try {
      const res = await api.changePassword({
        current_password: currPass,
        new_password: newPass,
      });
      setPwMsg(res.message || 'Password updated successfully.');
      setCurrPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      setPwErr(err.message);
    } finally {
      setSavingPw(false);
    }
  };

  const roleBadge =
    currentUser?.system_role === 'super_admin'
      ? { label: 'Super Admin', cls: 'bg-[#E6F8F3] text-[#1E8A70]' }
      : currentUser?.system_role === 'director'
      ? { label: 'Director', cls: 'bg-[#FFFAE6] text-[#974F0C]' }
      : currentUser?.system_role === 'vertical_lead'
      ? { label: 'Vertical Lead', cls: 'bg-[#EAE6FF] text-[#403294]' }
      : { label: 'User', cls: 'bg-[#EBECF0] text-[#42526E]' };

  return (
    <div className="p-6 w-full space-y-6">
      <div>
        <div className="text-[12px] text-[#6B778C] mb-0.5">Account / Profile</div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
          <UserCircle2 size={22} className="text-[#2dbb99]" />
          My Profile
        </h1>
        <p className="text-[13px] text-[#5E6C84] mt-0.5">
          Manage your profile photo, display name, job title, and account password.
        </p>
      </div>

      {/* Profile Photo & Details Card */}
      <div className="bg-white border border-[#DFE1E6] rounded-[8px] overflow-hidden">
        <div className="px-6 py-5 bg-[#FAFBFC] border-b border-[#EBECF0] flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="relative group">
              <UserAvatar user={previewUser} size={76} />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                title="Upload profile photo"
                className="absolute bottom-0 right-0 w-7 h-7 rounded-full bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center justify-center shadow-md ring-2 ring-white cursor-pointer transition"
              >
                <Camera size={13} />
              </button>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-semibold text-[#172B4D]">{previewUser.name}</h2>
                <span className={`text-[10.5px] font-bold uppercase px-2 py-0.5 rounded ${roleBadge.cls}`}>
                  {roleBadge.label}
                </span>
              </div>
              <div className="text-[13px] text-[#5E6C84] mt-0.5">{currentUser?.email}</div>
              <div className="text-[12px] text-[#6B778C] mt-0.5">{previewUser.role || 'Member'}</div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoSelect}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3.5 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer"
            >
              <Camera size={14} />
              {avatarUrl ? 'Change Photo' : 'Upload Photo'}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={handleRemovePhoto}
                className="px-3 py-2 rounded-[4px] text-[13px] font-medium bg-white border border-[#DFE1E6] text-[#BF2600] hover:bg-[#FFEBE6] flex items-center gap-1.5 cursor-pointer"
              >
                <Trash2 size={14} />
                Remove
              </button>
            )}
          </div>
        </div>

        <form onSubmit={handleSaveProfile} className="p-6 space-y-4">
          {profileErr && (
            <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium flex items-center gap-2">
              <AlertCircle size={15} />
              {profileErr}
            </div>
          )}
          {profileMsg && (
            <div className="px-3.5 py-2.5 rounded-[4px] bg-[#E3FCEF] text-[#006644] text-[13px] font-medium flex items-center gap-2">
              <CheckCircle2 size={15} />
              {profileMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Full Name *</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                <span className="inline-flex items-center gap-1">
                  <Briefcase size={12} /> Job Title / Role
                </span>
              </label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Frontend Engineer"
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                <span className="inline-flex items-center gap-1">
                  <Mail size={12} /> Email Address
                </span>
              </label>
              <input
                type="email"
                disabled
                value={currentUser?.email || ''}
                className="w-full h-9 px-3 text-[13px] bg-[#F4F5F7] text-[#6B778C] border border-[#DFE1E6] rounded-[4px] cursor-not-allowed"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                <span className="inline-flex items-center gap-1">
                  <Phone size={12} /> Phone Number
                </span>
              </label>
              <input
                type="text"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="e.g. +971 50 123 4567"
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                <span className="inline-flex items-center gap-1">
                  <Shield size={12} /> Fallback Avatar Color
                </span>
              </label>
              <div className="flex items-center gap-2 h-9">
                {AVATAR_COLORS.map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => setAvatarColor(c)}
                    className={`w-6 h-6 rounded-full cursor-pointer transition ${
                      avatarColor === c ? 'ring-2 ring-offset-2 ring-[#2dbb99]' : 'opacity-80 hover:opacity-100'
                    }`}
                    style={{ backgroundColor: c }}
                    title={c}
                  />
                ))}
              </div>
            </div>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-4 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <Save size={14} />
              {savingProfile ? 'Saving...' : 'Save Profile'}
            </button>
          </div>
        </form>
      </div>

      {/* Reporting Hierarchy Card */}
      <div className="bg-white border border-[#DFE1E6] rounded-[8px] overflow-hidden">
        <div className="px-6 py-4 bg-[#FAFBFC] border-b border-[#EBECF0] flex items-center gap-2">
          <GitBranch size={16} className="text-[#2dbb99]" />
          <h3 className="text-[15px] font-semibold text-[#172B4D]">Reporting Hierarchy</h3>
        </div>
        <div className="p-6 space-y-3">
          {!orgData || orgData.teams.length === 0 ? (
            <div className="text-[13px] text-[#6B778C]">
              {currentUser?.system_role === 'super_admin'
                ? 'Super Admin oversees all teams and directors across the organization.'
                : 'You are not currently assigned to any team.'}
            </div>
          ) : (
            orgData.teams.map((t) => (
              <div key={t.id} className="p-4 rounded-[6px] bg-[#FAFBFC] border border-[#DFE1E6] space-y-2.5">
                <div className="flex items-center gap-2">
                  <span
                    className="w-2.5 h-2.5 rounded-full shrink-0"
                    style={{ backgroundColor: t.color || '#2dbb99' }}
                  />
                  <span className="text-[13.5px] font-semibold text-[#172B4D]">{t.name}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6F8F3] text-[#1E8A70] font-semibold">
                    <UserAvatar user={currentUser} size={18} />
                    <span>{currentUser?.name}</span>
                  </span>

                  {currentUser?.system_role === 'user' && (
                    <>
                      <ArrowRight size={14} className="text-[#6B778C]" />
                      {t.vertical_lead ? (
                        <button
                          type="button"
                          onClick={() => setViewingUserId(t.vertical_lead.id)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAE6FF] text-[#403294] font-semibold hover:opacity-85 cursor-pointer"
                        >
                          <UserAvatar user={t.vertical_lead} size={18} />
                          <span>{t.vertical_lead.name}</span>
                          <span className="text-[10px] opacity-80">(Vertical Lead)</span>
                        </button>
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#EBECF0] text-[#6B778C]">
                          No Vertical Lead assigned
                        </span>
                      )}
                    </>
                  )}

                  {currentUser?.system_role !== 'director' && currentUser?.system_role !== 'super_admin' && (
                    <>
                      <ArrowRight size={14} className="text-[#6B778C]" />
                      {t.directors.length > 0 ? (
                        t.directors.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() => setViewingUserId(d.id)}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFAE6] text-[#974F0C] font-semibold hover:opacity-85 cursor-pointer"
                          >
                            <UserAvatar user={d} size={18} />
                            <span>{d.name}</span>
                            <span className="text-[10px] opacity-80">(Director)</span>
                          </button>
                        ))
                      ) : (
                        <span className="px-2.5 py-1 rounded-full bg-[#EBECF0] text-[#6B778C]">
                          No Director assigned
                        </span>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Appearance / Theme Card */}
      <div className="bg-white border border-[#DFE1E6] rounded-[8px] overflow-hidden">
        <div className="px-6 py-4 bg-[#FAFBFC] border-b border-[#EBECF0] flex items-center gap-2">
          <Palette size={16} className="text-[#2dbb99]" />
          <h3 className="text-[15px] font-semibold text-[#172B4D]">Appearance</h3>
        </div>
        <div className="p-6">
          <p className="text-[13px] text-[#5E6C84] mb-4">
            Choose between Light Mode and Dark Mode. Your selection is saved to your account.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() => onChangeTheme?.('light')}
              className={`p-4 rounded-[8px] border text-left transition cursor-pointer flex items-center justify-between ${
                theme !== 'dark'
                  ? 'border-[#2dbb99] bg-[#EBF9F5] ring-2 ring-[#45CCA9]/30'
                  : 'border-[#DFE1E6] bg-[#FAFBFC] hover:bg-[#F4F5F7]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-white border border-[#DFE1E6] flex items-center justify-center text-[#FF8B00]">
                  <Sun size={18} />
                </span>
                <div>
                  <div className="text-[14px] font-semibold text-[#172B4D]">Light Mode</div>
                  <div className="text-[12px] text-[#5E6C84]">Clean bright workspace</div>
                </div>
              </div>
              {theme !== 'dark' && <CheckCircle2 size={18} className="text-[#2dbb99] shrink-0" />}
            </button>

            <button
              type="button"
              onClick={() => onChangeTheme?.('dark')}
              className={`p-4 rounded-[8px] border text-left transition cursor-pointer flex items-center justify-between ${
                theme === 'dark'
                  ? 'border-[#2dbb99] bg-[#EBF9F5] ring-2 ring-[#45CCA9]/30'
                  : 'border-[#DFE1E6] bg-[#FAFBFC] hover:bg-[#F4F5F7]'
              }`}
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-full bg-[#161B22] border border-[#30363D] flex items-center justify-center text-[#79C0FF]">
                  <Moon size={18} />
                </span>
                <div>
                  <div className="text-[14px] font-semibold text-[#172B4D]">Dark Mode</div>
                  <div className="text-[12px] text-[#5E6C84]">Low-glare dark workspace</div>
                </div>
              </div>
              {theme === 'dark' && <CheckCircle2 size={18} className="text-[#2dbb99] shrink-0" />}
            </button>
          </div>
        </div>
      </div>

      {/* Change Password Card */}
      <div className="bg-white border border-[#DFE1E6] rounded-[8px] overflow-hidden">
        <div className="px-6 py-4 bg-[#FAFBFC] border-b border-[#EBECF0] flex items-center gap-2">
          <KeyRound size={16} className="text-[#2dbb99]" />
          <h3 className="text-[15px] font-semibold text-[#172B4D]">Security &amp; Password</h3>
        </div>

        <form onSubmit={handleChangePassword} className="p-6 space-y-4">
          {pwErr && (
            <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
              {pwErr}
            </div>
          )}
          {pwMsg && (
            <div className="px-3.5 py-2.5 rounded-[4px] bg-[#E3FCEF] text-[#006644] text-[13px] font-medium">
              {pwMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Current Password</label>
              <input
                type="password"
                required
                value={currPass}
                onChange={(e) => setCurrPass(e.target.value)}
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">New Password</label>
              <input
                type="password"
                required
                value={newPass}
                onChange={(e) => setNewPass(e.target.value)}
                placeholder="Min 6 characters"
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Confirm New Password</label>
              <input
                type="password"
                required
                value={confirmPass}
                onChange={(e) => setConfirmPass(e.target.value)}
                className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px] focus:bg-white focus:border-[#2dbb99] focus:outline-none"
              />
            </div>
          </div>

          <div className="pt-1 flex justify-end">
            <button
              type="submit"
              disabled={savingPw}
              className="px-4 py-2 rounded-[4px] text-[13px] font-semibold bg-[#F4F5F7] hover:bg-[#EBECF0] text-[#172B4D] border border-[#DFE1E6] flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              <KeyRound size={14} />
              {savingPw ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </div>
      <UserProfileModal
        userId={viewingUserId}
        onClose={() => setViewingUserId(null)}
        onSelectUser={(uid) => setViewingUserId(uid)}
      />
    </div>
  );
}
