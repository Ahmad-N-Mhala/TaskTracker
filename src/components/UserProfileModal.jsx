import React, { useEffect, useState } from 'react';
import { X, Mail, Phone, Briefcase, Shield, ArrowRight, Users, GitBranch } from 'lucide-react';
import { api } from '../api/client';
import { UserAvatar } from './Icons';
import PageLoader from './PageLoader';

function roleBadge(systemRole) {
  if (systemRole === 'super_admin') return { label: 'Super Admin', cls: 'bg-[#E6F8F3] text-[#1E8A70]' };
  if (systemRole === 'director') return { label: 'Director', cls: 'bg-[#FFFAE6] text-[#974F0C]' };
  if (systemRole === 'vertical_lead') return { label: 'Vertical Lead', cls: 'bg-[#EAE6FF] text-[#403294]' };
  return { label: 'User', cls: 'bg-[#EBECF0] text-[#42526E]' };
}

export default function UserProfileModal({ userId, onClose, onSelectUser }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setLoading(true);
    setError('');
    api
      .getUserProfile(userId)
      .then((res) => {
        if (active) setData(res);
      })
      .catch((err) => {
        if (active) setError(err.message || 'Failed to load user profile.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  if (!userId) return null;

  const user = data?.user;
  const badge = user ? roleBadge(user.system_role) : null;

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#091E42]/55 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-2xl max-h-[90vh] rounded-[8px] shadow-2xl border border-[#DFE1E6] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 bg-[#FAFBFC] border-b border-[#DFE1E6] flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-[#172B4D]">User Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded hover:bg-[#EBECF0] text-[#42526E] cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {loading ? (
            <PageLoader compact label="Loading user profile..." />
          ) : error ? (
            <div className="px-4 py-3 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
              {error}
            </div>
          ) : user ? (
            <>
              {/* Header */}
              <div className="flex flex-wrap items-center gap-4 pb-5 border-b border-[#EBECF0]">
                <UserAvatar user={user} size={64} />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="text-[19px] font-bold text-[#172B4D]">{user.name}</h3>
                    <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${badge.cls}`}>
                      {badge.label}
                    </span>
                    {!user.is_active && (
                      <span className="text-[11px] font-bold uppercase px-2 py-0.5 rounded bg-[#FFEBE6] text-[#BF2600]">
                        Inactive
                      </span>
                    )}
                  </div>
                  <div className="text-[13px] text-[#5E6C84] mt-0.5">{user.role || 'Member'}</div>
                </div>
              </div>

              {/* Contact & Role Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="p-3.5 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] flex items-center gap-3">
                  <Mail size={16} className="text-[#2dbb99] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#5E6C84]">Email</div>
                    <div className="text-[13px] font-medium text-[#172B4D] truncate">{user.email}</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] flex items-center gap-3">
                  <Phone size={16} className="text-[#2dbb99] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#5E6C84]">Phone Number</div>
                    <div className="text-[13px] font-medium text-[#172B4D] truncate">
                      {user.phone ? user.phone : <span className="text-[#6B778C] italic">Not provided</span>}
                    </div>
                  </div>
                </div>
                <div className="p-3.5 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] flex items-center gap-3">
                  <Briefcase size={16} className="text-[#5E6C84] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#5E6C84]">Job Title</div>
                    <div className="text-[13px] font-medium text-[#172B4D] truncate">{user.role || 'Member'}</div>
                  </div>
                </div>
                <div className="p-3.5 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] flex items-center gap-3">
                  <Shield size={16} className="text-[#5E6C84] shrink-0" />
                  <div className="min-w-0">
                    <div className="text-[11px] font-bold uppercase text-[#5E6C84]">System Role</div>
                    <div className="text-[13px] font-medium text-[#172B4D]">{badge.label}</div>
                  </div>
                </div>
              </div>

              {/* Reporting Hierarchy (User -> Vertical Lead -> Director) */}
              <div className="space-y-2.5">
                <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
                  <GitBranch size={14} className="text-[#2dbb99]" />
                  <span>Reporting Hierarchy</span>
                </div>

                {data.teams.length === 0 ? (
                  <div className="p-4 rounded-[6px] bg-[#FAFBFC] border border-[#EBECF0] text-[13px] text-[#6B778C]">
                    {user.system_role === 'super_admin'
                      ? 'Super Admin oversees all teams and directors across the organization.'
                      : 'Not currently assigned to any team.'}
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {data.teams.map((t) => (
                      <div
                        key={t.id}
                        className="p-3.5 rounded-[6px] bg-[#FAFBFC] border border-[#DFE1E6] space-y-2.5"
                      >
                        <div className="flex items-center gap-2">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: t.color || '#2dbb99' }}
                          />
                          <span className="text-[13px] font-semibold text-[#172B4D]">{t.name}</span>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-[12.5px]">
                          {/* Step 1: Current user */}
                          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#E6F8F3] text-[#1E8A70] font-semibold">
                            <UserAvatar user={user} size={18} />
                            <span>{user.name}</span>
                            <span className="text-[10px] opacity-80">({badge.label})</span>
                          </span>

                          {/* Step 2: Vertical Lead (if user is member and not the VL) */}
                          {user.system_role === 'user' && (
                            <>
                              <ArrowRight size={14} className="text-[#6B778C] shrink-0" />
                              {t.vertical_lead ? (
                                <button
                                  type="button"
                                  onClick={() => onSelectUser?.(t.vertical_lead.id)}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EAE6FF] text-[#403294] font-semibold hover:opacity-85 cursor-pointer"
                                >
                                  <UserAvatar user={t.vertical_lead} size={18} />
                                  <span>{t.vertical_lead.name}</span>
                                  <span className="text-[10px] opacity-80">(Vertical Lead)</span>
                                </button>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-[#EBECF0] text-[#6B778C] text-[12px]">
                                  No Vertical Lead assigned
                                </span>
                              )}
                            </>
                          )}

                          {/* Step 3: Director(s) (if user is not already a director) */}
                          {user.system_role !== 'director' && user.system_role !== 'super_admin' && (
                            <>
                              <ArrowRight size={14} className="text-[#6B778C] shrink-0" />
                              {t.directors.length > 0 ? (
                                <div className="flex flex-wrap items-center gap-1.5">
                                  {t.directors.map((d) => (
                                    <button
                                      key={d.id}
                                      type="button"
                                      onClick={() => onSelectUser?.(d.id)}
                                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FFFAE6] text-[#974F0C] font-semibold hover:opacity-85 cursor-pointer"
                                    >
                                      <UserAvatar user={d} size={18} />
                                      <span>{d.name}</span>
                                      <span className="text-[10px] opacity-80">(Director)</span>
                                    </button>
                                  ))}
                                </div>
                              ) : (
                                <span className="px-2.5 py-1 rounded-full bg-[#EBECF0] text-[#6B778C] text-[12px]">
                                  No Director assigned
                                </span>
                              )}
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Direct Reports (for Vertical Leads / Directors) */}
              {data.direct_reports?.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
                    <Users size={14} className="text-[#2dbb99]" />
                    <span>Direct Reports ({data.direct_reports.length})</span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {data.direct_reports.map((r) => (
                      <button
                        key={r.id}
                        type="button"
                        onClick={() => onSelectUser?.(r.id)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#FAFBFC] hover:bg-[#F4F5F7] border border-[#DFE1E6] text-[12.5px] font-medium text-[#172B4D] cursor-pointer"
                      >
                        <UserAvatar user={r} size={18} />
                        <span>{r.name}</span>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
}
