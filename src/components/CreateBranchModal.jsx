import React, { useMemo, useState } from 'react';
import { GitBranch, X, ExternalLink } from 'lucide-react';
import { api } from '../api/client';
import JiraSelect from './JiraSelect';

function slugifyTitle(title) {
  return (title || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

export default function CreateBranchModal({ open, onClose, issue, onCreated }) {
  const defaultPrefix = issue?.type === 'bug' ? 'bugfix' : 'feature';
  const defaultSlug = useMemo(
    () => `${issue?.issue_key || 'TASK'}-${slugifyTitle(issue?.title)}`,
    [issue?.issue_key, issue?.title]
  );

  const [repo, setRepo] = useState(issue?.github_repo || 'acme/core-platform');
  const [sourceBranch, setSourceBranch] = useState(issue?.github_default_branch || 'main');
  const [branchType, setBranchType] = useState(defaultPrefix);
  const [customSlug, setCustomSlug] = useState(defaultSlug);
  const [githubToken, setGithubToken] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  if (!open || !issue) return null;

  const fullBranchName = branchType ? `${branchType}/${customSlug}` : customSlug;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const res = await api.createBranch(issue.id, {
        repo,
        source_branch: sourceBranch,
        branch_name: fullBranchName,
        github_token: githubToken.trim() || undefined,
      });
      await onCreated?.(res);
      onClose();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] bg-[#091E42]/55 flex items-center justify-center px-4"
      onClick={onClose}
    >
      <div
        className="bg-white w-full max-w-lg rounded-[4px] shadow-2xl border border-[#DFE1E6]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-5 py-3.5 border-b border-[#DFE1E6] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <GitBranch size={17} className="text-[#2dbb99]" />
            <h2 className="text-[16px] font-semibold text-[#172B4D]">
              Create GitHub branch for {issue.issue_key}
            </h2>
          </div>
          <button onClick={onClose} className="p-1 rounded hover:bg-[#EBECF0] cursor-pointer">
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {error && (
            <div className="px-3 py-2 rounded bg-[#FFEBE6] text-[#BF2600] text-[12.5px] font-medium">
              {error}
            </div>
          )}

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
              GitHub Repository (owner/repo) *
            </label>
            <input
              type="text"
              required
              value={repo}
              onChange={(e) => setRepo(e.target.value)}
              placeholder="e.g. octocat/hello-world"
              className="w-full h-9 px-3 text-[13px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px] focus:bg-white focus:border-[#45CCA9] focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Branch from *</label>
              <input
                type="text"
                required
                value={sourceBranch}
                onChange={(e) => setSourceBranch(e.target.value)}
                placeholder="main"
                className="w-full h-9 px-3 text-[13px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
              />
            </div>

            <div>
              <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Branch Type</label>
              <JiraSelect
                value={branchType}
                onChange={setBranchType}
                className="w-full h-9 px-2.5 text-[13px] bg-[#FAFBFC]"
                menuWidth={160}
                options={[
                  { value: 'feature', label: 'feature/' },
                  { value: 'bugfix', label: 'bugfix/' },
                  { value: 'hotfix', label: 'hotfix/' },
                  { value: 'chore', label: 'chore/' },
                  { value: '', label: 'None' },
                ]}
              />
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">Branch Name *</label>
            <input
              type="text"
              required
              value={customSlug}
              onChange={(e) => setCustomSlug(e.target.value)}
              className="w-full h-9 px-3 text-[13px] font-mono bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
            <div className="mt-1.5 text-[11.5px] text-[#5E6C84] font-mono bg-[#F4F5F7] px-2.5 py-1.5 rounded">
              git checkout -b {fullBranchName}
            </div>
          </div>

          <div>
            <label className="block text-[12px] font-semibold text-[#42526E] mb-1">
              GitHub Personal Access Token <span className="font-normal text-[#6B778C]">(optional — pushes branch directly to GitHub)</span>
            </label>
            <input
              type="password"
              value={githubToken}
              onChange={(e) => setGithubToken(e.target.value)}
              placeholder="ghp_... (leave blank to track locally / use project token)"
              className="w-full h-9 px-3 text-[13px] bg-[#FAFBFC] border border-[#DFE1E6] rounded-[3px]"
            />
          </div>

          <div className="pt-2 border-t border-[#DFE1E6] flex items-center justify-between gap-2">
            <a
              href={`https://github.com/${repo}`}
              target="_blank"
              rel="noreferrer"
              className="text-[12px] text-[#2dbb99] hover:underline inline-flex items-center gap-1"
            >
              Open repo <ExternalLink size={11} />
            </a>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-[3px] text-[13px] text-[#42526E] hover:bg-[#EBECF0] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 rounded-[3px] text-[13px] font-semibold bg-[#2dbb99] hover:bg-[#1E8A70] text-white cursor-pointer disabled:opacity-60"
              >
                {saving ? 'Creating...' : 'Create branch'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
