import React, { useEffect, useMemo, useState } from 'react';
import {
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  Clock,
  Ban,
  Save,
  FileText,
  RotateCcw,
  Settings,
  Bell,
} from 'lucide-react';
import { api } from '../api/client';
import { formatDateTime } from '../constants/jira';
import PageLoader from './PageLoader';

const PLACEHOLDERS = [
  '{{recipient_name}}',
  '{{actor_name}}',
  '{{issue_key}}',
  '{{issue_title}}',
  '{{project_name}}',
  '{{message}}',
  '{{issue_url}}',
  '{{user_email}}',
  '{{temp_password}}',
  '{{system_role}}',
  '{{reset_url}}',
  '{{login_url}}',
];

const SAMPLE_VARS = {
  recipient_name: 'Sarah Chen',
  actor_name: 'Ahmad Mhala',
  issue_key: 'CORE-2',
  issue_title: 'Implement SAML 2.0 assertion consumer service',
  project_name: 'Core Platform',
  message: 'Ahmad Mhala assigned CORE-2: "Implement SAML 2.0 assertion consumer service" to you',
  issue_url: 'http://localhost:3001/browse/CORE-2',
  user_email: 'sarah@acme.dev',
  temp_password: 'password123',
  system_role: 'User',
  reset_url: 'http://localhost:3001/reset-password?token=sample123',
  login_url: 'http://localhost:3001/',
};

function renderPreview(str) {
  return String(str || '').replace(/\{\{(\w+)\}\}/g, (_m, k) => SAMPLE_VARS[k] ?? '');
}

export default function EmailSettingsView({ currentUser }) {
  const isSuperAdmin = currentUser?.system_role === 'super_admin';

  const [activeTab, setActiveTab] = useState('settings'); // 'settings' | 'templates'
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [enabled, setEnabled] = useState(false);
  const [fromName, setFromName] = useState('HNW Task Tracker');
  const [fromEmail, setFromEmail] = useState('');
  const [replyTo, setReplyTo] = useState('');
  const [smtpHost, setSmtpHost] = useState('');
  const [smtpPort, setSmtpPort] = useState(587);
  const [smtpSecure, setSmtpSecure] = useState(false);
  const [smtpUser, setSmtpUser] = useState('');
  const [smtpPass, setSmtpPass] = useState('');
  const [hasSmtpPass, setHasSmtpPass] = useState(false);
  const [notifyAssign, setNotifyAssign] = useState(true);
  const [notifyUpdate, setNotifyUpdate] = useState(true);
  const [notifyComment, setNotifyComment] = useState(true);

  const [testEmail, setTestEmail] = useState(currentUser?.email || '');
  const [logs, setLogs] = useState([]);

  // Email templates state
  const [templates, setTemplates] = useState([]);
  const [selectedTplId, setSelectedTplId] = useState('assigned');
  const [tplSubject, setTplSubject] = useState('');
  const [tplBody, setTplBody] = useState('');
  const [tplEnabled, setTplEnabled] = useState(true);
  const [savingTpl, setSavingTpl] = useState(false);

  // Bell notification templates state
  const [ntfTemplates, setNtfTemplates] = useState([]);
  const [selectedNtfId, setSelectedNtfId] = useState('assigned');
  const [ntfMessage, setNtfMessage] = useState('');
  const [ntfEnabled, setNtfEnabled] = useState(true);
  const [savingNtf, setSavingNtf] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [cfg, logRes, tplRows, ntfRows] = await Promise.all([
        api.adminGetEmailSettings(),
        api.adminGetEmailLogs({ page: 1, pageSize: 15 }),
        api.adminGetEmailTemplates(),
        api.adminGetNotificationTemplates(),
      ]);
      setEnabled(Boolean(cfg.enabled));
      setFromName(cfg.from_name || '');
      setFromEmail(cfg.from_email || '');
      setReplyTo(cfg.reply_to || '');
      setSmtpHost(cfg.smtp_host || '');
      setSmtpPort(cfg.smtp_port || 587);
      setSmtpSecure(Boolean(cfg.smtp_secure));
      setSmtpUser(cfg.smtp_user || '');
      setHasSmtpPass(Boolean(cfg.has_smtp_pass));
      setNotifyAssign(Boolean(cfg.notify_on_assign));
      setNotifyUpdate(Boolean(cfg.notify_on_update));
      setNotifyComment(Boolean(cfg.notify_on_comment));
      setLogs(logRes.items || []);
      setTemplates(tplRows);
      setNtfTemplates(ntfRows || []);

      const activeNtf = (ntfRows || []).find((t) => t.id === selectedNtfId) || (ntfRows || [])[0];
      if (activeNtf) {
        setSelectedNtfId(activeNtf.id);
        setNtfMessage(activeNtf.message_template);
        setNtfEnabled(Boolean(activeNtf.enabled));
      }

      const activeTpl = tplRows.find((t) => t.id === selectedTplId) || tplRows[0];
      if (activeTpl) {
        setSelectedTplId(activeTpl.id);
        setTplSubject(activeTpl.subject);
        setTplBody(activeTpl.body);
        setTplEnabled(Boolean(activeTpl.enabled));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isSuperAdmin) loadData();
    else setLoading(false);
  }, [isSuperAdmin]);

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTplId) || null,
    [templates, selectedTplId]
  );

  const selectTemplate = (tpl) => {
    setSelectedTplId(tpl.id);
    setTplSubject(tpl.subject);
    setTplBody(tpl.body);
    setTplEnabled(Boolean(tpl.enabled));
    setError('');
    setSuccess('');
  };

  if (!isSuperAdmin) {
    return (
      <div className="p-12 max-w-xl mx-auto text-center">
        <div className="w-12 h-12 rounded-full bg-[#FFEBE6] text-[#BF2600] flex items-center justify-center mx-auto mb-3">
          <Ban size={22} />
        </div>
        <h2 className="text-[18px] font-semibold text-[#172B4D]">Super Admin Access Required</h2>
        <p className="text-[13px] text-[#5E6C84] mt-1">
          Only Super Admins can configure the system email settings and templates.
        </p>
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const res = await api.adminUpdateEmailSettings({
        enabled,
        from_name: fromName,
        from_email: fromEmail,
        reply_to: replyTo,
        smtp_host: smtpHost,
        smtp_port: Number(smtpPort),
        smtp_secure: smtpSecure,
        smtp_user: smtpUser,
        smtp_pass: smtpPass || undefined,
        notify_on_assign: notifyAssign,
        notify_on_update: notifyUpdate,
        notify_on_comment: notifyComment,
      });
      setHasSmtpPass(Boolean(res.has_smtp_pass));
      setSmtpPass('');
      setSuccess('Email configuration saved.');
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (e) => {
    e.preventDefault();
    setTesting(true);
    setError('');
    setSuccess('');
    try {
      const log = await api.adminSendTestEmail(testEmail);
      await loadData();
      if (log.status === 'failed') {
        setError(`Test email failed: ${log.error_message}`);
      } else if (log.status === 'sent') {
        setSuccess(`Test email sent to ${log.to_email} via SMTP.`);
      } else {
        setSuccess(`Test email logged locally for ${log.to_email} (configure SMTP host to send over network).`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setTesting(false);
    }
  };

  const handleSaveTemplate = async (e) => {
    e.preventDefault();
    if (!selectedTemplate) return;
    setSavingTpl(true);
    setError('');
    setSuccess('');
    try {
      const updated = await api.adminUpdateEmailTemplate(selectedTemplate.id, {
        subject: tplSubject,
        body: tplBody,
        enabled: tplEnabled,
      });
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setTplEnabled(Boolean(updated.enabled));
      setSuccess(`Saved "${updated.name}" email template.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingTpl(false);
    }
  };

  const handleResetTemplate = async () => {
    if (!selectedTemplate) return;
    setError('');
    setSuccess('');
    try {
      const reset = await api.adminResetEmailTemplate(selectedTemplate.id);
      setTemplates((prev) => prev.map((t) => (t.id === reset.id ? reset : t)));
      setTplSubject(reset.subject);
      setTplBody(reset.body);
      setTplEnabled(Boolean(reset.enabled));
      setSuccess(`Reset "${reset.name}" template to default.`);
    } catch (err) {
      setError(err.message);
    }
  };

  const selectedNtfTemplate = useMemo(
    () => ntfTemplates.find((t) => t.id === selectedNtfId) || ntfTemplates[0] || null,
    [ntfTemplates, selectedNtfId]
  );

  const selectNtfTemplate = (tpl) => {
    setSelectedNtfId(tpl.id);
    setNtfMessage(tpl.message_template);
    setNtfEnabled(Boolean(tpl.enabled));
    setError('');
    setSuccess('');
  };

  const handleSaveNtfTemplate = async (e) => {
    e.preventDefault();
    if (!selectedNtfTemplate) return;
    setSavingNtf(true);
    setError('');
    setSuccess('');
    try {
      const updated = await api.adminUpdateNotificationTemplate(selectedNtfTemplate.id, {
        message_template: ntfMessage,
        enabled: ntfEnabled,
      });
      setNtfTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setNtfEnabled(Boolean(updated.enabled));
      setSuccess(`Saved "${updated.name}" bell notification template.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingNtf(false);
    }
  };

  const handleResetNtfTemplate = async () => {
    if (!selectedNtfTemplate) return;
    setError('');
    setSuccess('');
    try {
      const reset = await api.adminResetNotificationTemplate(selectedNtfTemplate.id);
      setNtfTemplates((prev) => prev.map((t) => (t.id === reset.id ? reset : t)));
      setNtfMessage(reset.message_template);
      setNtfEnabled(Boolean(reset.enabled));
      setSuccess(`Reset "${reset.name}" bell notification to default.`);
    } catch (err) {
      setError(err.message);
    }
  };

  return (
    <div className="p-6 w-full space-y-5">
      <div>
        <div className="text-[12px] text-[#6B778C] mb-0.5">Administration / Email Configuration</div>
        <h1 className="text-[22px] font-semibold text-[#172B4D] tracking-tight flex items-center gap-2">
          <Mail size={22} className="text-[#2dbb99]" />
          Email Configuration &amp; Templates
        </h1>
        <p className="text-[13px] text-[#5E6C84] mt-0.5">
          Configure the sender email, SMTP server, and customize the subject and body of every email sent.
        </p>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-[#DFE1E6]">
        <button
          onClick={() => {
            setActiveTab('settings');
            setError('');
            setSuccess('');
          }}
          className={`px-4 py-2 text-[13.5px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'settings'
              ? 'border-[#2dbb99] text-[#2dbb99]'
              : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
          }`}
        >
          <Settings size={14} />
          SMTP &amp; Sender Settings
        </button>
        <button
          onClick={() => {
            setActiveTab('templates');
            setError('');
            setSuccess('');
          }}
          className={`px-4 py-2 text-[13.5px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'templates'
              ? 'border-[#2dbb99] text-[#2dbb99]'
              : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
          }`}
        >
          <FileText size={14} />
          Email Templates ({templates.length})
        </button>
        <button
          onClick={() => {
            setActiveTab('notifications');
            setError('');
            setSuccess('');
          }}
          className={`px-4 py-2 text-[13.5px] font-medium border-b-2 flex items-center gap-1.5 cursor-pointer ${
            activeTab === 'notifications'
              ? 'border-[#2dbb99] text-[#2dbb99]'
              : 'border-transparent text-[#5E6C84] hover:text-[#172B4D]'
          }`}
        >
          <Bell size={14} />
          Bell Notifications ({ntfTemplates.length})
        </button>
      </div>

      {error && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#FFEBE6] text-[#BF2600] text-[13px] font-medium">
          {error}
        </div>
      )}
      {success && (
        <div className="px-3.5 py-2.5 rounded-[4px] bg-[#E3FCEF] text-[#006644] text-[13px] font-medium">
          {success}
        </div>
      )}

      {loading ? (
        <PageLoader label="Loading email configuration..." />
      ) : activeTab === 'settings' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Config Form */}
          <form onSubmit={handleSave} className="lg:col-span-7 bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-5">
            <div className="flex items-center justify-between pb-3 border-b border-[#EBECF0]">
              <div>
                <div className="text-[14px] font-semibold text-[#172B4D]">Outgoing Email Notifications</div>
                <div className="text-[12px] text-[#6B778C]">Send emails when tasks are assigned or updated</div>
              </div>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enabled}
                  onChange={(e) => setEnabled(e.target.checked)}
                  className="w-4 h-4 accent-[#2dbb99]"
                />
                <span className="text-[13px] font-semibold text-[#172B4D]">
                  {enabled ? 'Enabled' : 'Disabled'}
                </span>
              </label>
            </div>

            {/* Sender Identity */}
            <div className="space-y-3">
              <div className="text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
                Sender Identity
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">From Name</label>
                  <input
                    type="text"
                    value={fromName}
                    onChange={(e) => setFromName(e.target.value)}
                    placeholder="HNW Task Tracker"
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">From Email *</label>
                  <input
                    type="email"
                    required
                    value={fromEmail}
                    onChange={(e) => setFromEmail(e.target.value)}
                    placeholder="notifications@company.com"
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
              </div>
              <div>
                <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Reply-To Email</label>
                <input
                  type="email"
                  value={replyTo}
                  onChange={(e) => setReplyTo(e.target.value)}
                  placeholder="support@company.com (optional)"
                  className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
              </div>
            </div>

            {/* SMTP Settings */}
            <div className="space-y-3 pt-3 border-t border-[#EBECF0]">
              <div className="text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
                SMTP Server
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">SMTP Host</label>
                  <input
                    type="text"
                    value={smtpHost}
                    onChange={(e) => setSmtpHost(e.target.value)}
                    placeholder="smtp.gmail.com"
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Port</label>
                  <input
                    type="number"
                    value={smtpPort}
                    onChange={(e) => setSmtpPort(e.target.value)}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">SMTP Username</label>
                  <input
                    type="text"
                    value={smtpUser}
                    onChange={(e) => setSmtpUser(e.target.value)}
                    placeholder="username@company.com"
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                    SMTP Password {hasSmtpPass && <span className="text-[#00875A]">(saved)</span>}
                  </label>
                  <input
                    type="password"
                    value={smtpPass}
                    onChange={(e) => setSmtpPass(e.target.value)}
                    placeholder={hasSmtpPass ? '•••••••• (leave blank to keep)' : 'App password'}
                    className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>
              </div>

              <label className="inline-flex items-center gap-2 text-[12.5px] text-[#42526E] cursor-pointer">
                <input
                  type="checkbox"
                  checked={smtpSecure}
                  onChange={(e) => setSmtpSecure(e.target.checked)}
                  className="accent-[#2dbb99]"
                />
                Use SSL/TLS (port 465)
              </label>
            </div>

            {/* Triggers */}
            <div className="space-y-2 pt-3 border-t border-[#EBECF0]">
              <div className="text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
                Email Triggers
              </div>
              <div className="flex flex-wrap gap-4 text-[13px] text-[#172B4D]">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyAssign}
                    onChange={(e) => setNotifyAssign(e.target.checked)}
                    className="accent-[#2dbb99]"
                  />
                  Task assigned
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyUpdate}
                    onChange={(e) => setNotifyUpdate(e.target.checked)}
                    className="accent-[#2dbb99]"
                  />
                  Task updated
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyComment}
                    onChange={(e) => setNotifyComment(e.target.checked)}
                    className="accent-[#2dbb99]"
                  />
                  New comment
                </label>
              </div>
            </div>

            <div className="pt-3 border-t border-[#EBECF0] flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Save size={14} />
                {saving ? 'Saving...' : 'Save Configuration'}
              </button>
            </div>
          </form>

          {/* Right: Test Email & Delivery Log */}
          <div className="lg:col-span-5 space-y-5">
            <form onSubmit={handleSendTest} className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-3">
              <div className="text-[14px] font-semibold text-[#172B4D]">Send Test Email</div>
              <p className="text-[12px] text-[#5E6C84]">
                Verify your sender identity and SMTP connection before enabling live notifications.
              </p>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="recipient@company.com"
                  className="flex-1 h-9 px-2.5 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                />
                <button
                  type="submit"
                  disabled={testing}
                  className="px-3.5 h-9 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Send size={13} />
                  {testing ? 'Sending...' : 'Send'}
                </button>
              </div>
            </form>

            <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-3">
              <div className="text-[14px] font-semibold text-[#172B4D]">Recent Email Log</div>
              {logs.length === 0 ? (
                <div className="py-6 text-center text-[12.5px] text-[#6B778C]">
                  No emails sent or queued yet.
                </div>
              ) : (
                <div className="divide-y divide-[#EBECF0] max-h-80 overflow-y-auto">
                  {logs.map((l) => (
                    <div key={l.id} className="py-2.5 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px] font-semibold text-[#172B4D] truncate">
                          {l.to_email}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 text-[10.5px] font-semibold px-2 py-0.5 rounded-full shrink-0 ${
                            l.status === 'sent'
                              ? 'bg-[#E3FCEF] text-[#006644]'
                              : l.status === 'failed'
                              ? 'bg-[#FFEBE6] text-[#BF2600]'
                              : 'bg-[#E6F8F3] text-[#1E8A70]'
                          }`}
                        >
                          {l.status === 'sent' ? (
                            <CheckCircle2 size={10} />
                          ) : l.status === 'failed' ? (
                            <AlertCircle size={10} />
                          ) : (
                            <Clock size={10} />
                          )}
                          {l.status}
                        </span>
                      </div>
                      <div className="text-[12px] text-[#42526E] truncate">{l.subject}</div>
                      {l.error_message && (
                        <div className="text-[11px] text-[#BF2600]">{l.error_message}</div>
                      )}
                      <div className="text-[11px] text-[#6B778C]">{formatDateTime(l.created_at)}</div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : activeTab === 'templates' ? (
        /* Email Templates Tab */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Template Selector */}
          <div className="lg:col-span-4 bg-white border border-[#DFE1E6] rounded-[6px] divide-y divide-[#EBECF0] self-start overflow-hidden">
            <div className="px-4 py-3 bg-[#FAFBFC] text-[12px] font-bold uppercase tracking-wider text-[#5E6C84]">
              All System Emails
            </div>
            {templates.map((tpl) => {
              const active = tpl.id === selectedTplId;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  className={`w-full px-4 py-3 text-left transition cursor-pointer ${
                    active ? 'bg-[#EBF9F5] border-l-4 border-[#2dbb99]' : 'hover:bg-[#F4F5F7]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[13.5px] font-semibold ${active ? 'text-[#2dbb99]' : 'text-[#172B4D]'}`}>
                      {tpl.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded-full ${
                        tpl.enabled ? 'bg-[#E3FCEF] text-[#006644]' : 'bg-[#EBECF0] text-[#5E6C84]'
                      }`}
                    >
                      {tpl.enabled ? 'On' : 'Off'}
                    </span>
                  </div>
                  <div className="text-[12px] text-[#6B778C] mt-0.5">{tpl.description}</div>
                </button>
              );
            })}
          </div>

          {/* Right: Template Editor & Live Preview */}
          {selectedTemplate && (
            <div className="lg:col-span-8 space-y-5">
              <form
                onSubmit={handleSaveTemplate}
                className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-[#EBECF0]">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#172B4D]">{selectedTemplate.name}</h2>
                    <p className="text-[12px] text-[#6B778C]">{selectedTemplate.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-[#172B4D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={tplEnabled}
                        onChange={async (e) => {
                          const next = e.target.checked;
                          setTplEnabled(next);
                          const updated = await api.adminUpdateEmailTemplate(selectedTemplate.id, { enabled: next });
                          setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
                          setSuccess(`"${updated.name}" email ${next ? 'enabled' : 'disabled'}.`);
                        }}
                        className="w-4 h-4 accent-[#2dbb99]"
                      />
                      {tplEnabled ? 'Enabled' : 'Disabled'}
                    </label>
                    <button
                      type="button"
                      onClick={handleResetTemplate}
                      className="px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium text-[#42526E] hover:bg-[#F4F5F7] border border-[#DFE1E6] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      Reset default
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
                    Email Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={tplSubject}
                    onChange={(e) => setTplSubject(e.target.value)}
                    className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-semibold text-[#42526E]">Email Body *</label>
                    <span className="text-[11px] text-[#6B778C]">Click a variable below to insert into body</span>
                  </div>
                  <textarea
                    rows={7}
                    required
                    value={tplBody}
                    onChange={(e) => setTplBody(e.target.value)}
                    className="w-full p-3 text-[13px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {PLACEHOLDERS.map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => setTplBody((prev) => `${prev}${prev.endsWith(' ') || prev.endsWith('\n') || !prev ? '' : ' '}${ph}`)}
                        className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#F4F5F7] hover:bg-[#E6F8F3] text-[#42526E] hover:text-[#1E8A70] border border-[#DFE1E6] cursor-pointer transition"
                      >
                        {ph}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingTpl}
                    className="px-4 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save size={14} />
                    {savingTpl ? 'Saving...' : 'Save Template'}
                  </button>
                </div>
              </form>

              {/* Live Preview */}
              <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-5 space-y-2.5">
                <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                  Live Preview (with sample data)
                </div>
                <div className="bg-white border border-[#DFE1E6] rounded-[4px] p-4 space-y-2">
                  <div className="text-[13px] font-semibold text-[#172B4D] pb-2 border-b border-[#EBECF0]">
                    Subject: {renderPreview(tplSubject)}
                  </div>
                  <pre className="text-[12.5px] text-[#172B4D] whitespace-pre-wrap font-sans leading-relaxed">
                    {renderPreview(tplBody)}
                  </pre>
                </div>
              </div>
            </div>
          )}
        </div>
      ) : (
        /* Bell Notification Templates Editor */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84] px-1">
              Bell Notification Triggers
            </div>
            {ntfTemplates.map((tpl) => {
              const active = selectedNtfTemplate?.id === tpl.id;
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectNtfTemplate(tpl)}
                  className={`w-full text-left p-3.5 rounded-[6px] border transition cursor-pointer ${
                    active
                      ? 'bg-[#EBF9F5] border-[#45CCA9] text-[#172B4D]'
                      : 'bg-white border-[#DFE1E6] hover:bg-[#FAFBFC] text-[#42526E]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className={`text-[13.5px] font-semibold ${active ? 'text-[#2dbb99]' : 'text-[#172B4D]'}`}>
                      {tpl.name}
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase px-1.5 py-0.5 rounded ${
                        tpl.enabled ? 'bg-[#E3FCEF] text-[#006644]' : 'bg-[#FFEBE6] text-[#BF2600]'
                      }`}
                    >
                      {tpl.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  </div>
                  <div className="text-[11.5px] text-[#6B778C] mt-0.5">{tpl.description}</div>
                </button>
              );
            })}
          </div>

          {selectedNtfTemplate && (
            <div className="lg:col-span-8 space-y-4">
              <form onSubmit={handleSaveNtfTemplate} className="bg-white border border-[#DFE1E6] rounded-[6px] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[#EBECF0]">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#172B4D]">{selectedNtfTemplate.name}</h2>
                    <p className="text-[12px] text-[#6B778C]">{selectedNtfTemplate.description}</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#172B4D] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={ntfEnabled}
                        onChange={(e) => setNtfEnabled(e.target.checked)}
                        className="w-4 h-4 accent-[#2dbb99]"
                      />
                      Enabled
                    </label>
                    <button
                      type="button"
                      onClick={handleResetNtfTemplate}
                      className="px-2.5 py-1.5 rounded-[4px] text-[12px] font-medium text-[#42526E] hover:bg-[#F4F5F7] border border-[#DFE1E6] flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCcw size={12} />
                      Reset default
                    </button>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[12px] font-semibold text-[#42526E]">Bell Notification Message *</label>
                    <span className="text-[11px] text-[#6B778C]">Click a variable below to insert</span>
                  </div>
                  <textarea
                    rows={3}
                    required
                    value={ntfMessage}
                    onChange={(e) => setNtfMessage(e.target.value)}
                    className="w-full p-3 text-[13px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[4px]"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {['{{actor_name}}', '{{issue_key}}', '{{issue_title}}', '{{project_name}}', '{{fields}}', '{{comment_preview}}', '{{time_spent}}', '{{reason}}', '{{branch_name}}'].map((ph) => (
                      <button
                        key={ph}
                        type="button"
                        onClick={() => setNtfMessage((prev) => `${prev}${prev.endsWith(' ') || !prev ? '' : ' '}${ph}`)}
                        className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-[#F4F5F7] hover:bg-[#E6F8F3] text-[#42526E] hover:text-[#1E8A70] border border-[#DFE1E6] cursor-pointer transition"
                      >
                        {ph}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={savingNtf}
                    className="px-4 py-2 rounded-[4px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                  >
                    <Save size={14} />
                    {savingNtf ? 'Saving...' : 'Save Notification'}
                  </button>
                </div>
              </form>

              <div className="bg-[#FAFBFC] border border-[#DFE1E6] rounded-[6px] p-5 space-y-2.5">
                <div className="text-[11.5px] font-bold uppercase tracking-wider text-[#5E6C84]">
                  Live Bell Preview
                </div>
                <div className="bg-white border border-[#DFE1E6] rounded-[6px] p-3.5 flex items-start gap-3">
                  <span className="w-8 h-8 rounded-full bg-[#E6F8F3] text-[#2dbb99] flex items-center justify-center shrink-0">
                    <Bell size={15} />
                  </span>
                  <div className="text-[13px] text-[#172B4D]">
                    {ntfMessage
                      .replace(/\{\{actor_name\}\}/g, 'Ahmad Mhala')
                      .replace(/\{\{issue_key\}\}/g, 'CE-450')
                      .replace(/\{\{issue_title\}\}/g, 'Enable copy paste for journey maps')
                      .replace(/\{\{project_name\}\}/g, 'Catalogue Module')
                      .replace(/\{\{fields\}\}/g, 'status, due_date')
                      .replace(/\{\{comment_preview\}\}/g, 'Ready for testing')
                      .replace(/\{\{time_spent\}\}/g, '2h')}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
