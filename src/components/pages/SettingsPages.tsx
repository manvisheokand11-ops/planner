import React, { useEffect, useState } from 'react';
import { CheckCircle2, Flame, Loader2, RefreshCw, Send, Unplug } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/apiClient';
import { isFirebaseClientConfigured } from '../../lib/firebaseClient';
import type { SupportPriority } from '../../types';
import { Badge } from '../ui/Primitives';

interface FirebaseStatusState {
  configured: boolean;
  source: 'env' | 'workspace' | 'none';
  projectId: string | null;
  storageBucket: string | null;
  clientEmailMasked: string | null;
  authReady: boolean;
  storageReady: boolean;
  error?: string;
  lastVerifiedAt?: string | null;
}

export const WorkspaceSettingsPage: React.FC = () => {
  const {
    activeWorkspace,
    updateWorkspaceName,
    toggleBillingModule,
    user,
    updateUserProfile,
    completePasswordReset,
    isSuperAdmin,
    clients,
    supportRequests,
    submitSupportRequest,
    announcements,
    pushToast,
  } = useApp();

  const [wsName, setWsName] = useState(activeWorkspace.name);
  const [fullName, setFullName] = useState(user.full_name);
  const [jobTitle, setJobTitle] = useState(user.job_title || '');
  const [timezone, setTimezone] = useState(user.timezone || 'UTC');
  const [newPassword, setNewPassword] = useState('');

  // Firebase integration state (Super Admin)
  const [fbStatus, setFbStatus] = useState<FirebaseStatusState | null>(null);
  const [fbProjectId, setFbProjectId] = useState('');
  const [fbBucket, setFbBucket] = useState('');
  const [fbClientEmail, setFbClientEmail] = useState('');
  const [fbPrivateKey, setFbPrivateKey] = useState('');
  const [fbServiceJson, setFbServiceJson] = useState('');
  const [fbBusy, setFbBusy] = useState(false);

  const loadFirebaseStatus = async () => {
    try {
      const status = await apiRequest<FirebaseStatusState>('/api/integrations/firebase/status');
      setFbStatus(status);
      if (status.projectId && !fbProjectId) setFbProjectId(status.projectId);
      if (status.storageBucket && !fbBucket) setFbBucket(status.storageBucket);
    } catch {
      // Ignore if unreachable
    }
  };

  useEffect(() => {
    void loadFirebaseStatus();
  }, []);

  useEffect(() => {
    setWsName(activeWorkspace.name);
  }, [activeWorkspace.name]);

  useEffect(() => {
    setFullName(user.full_name);
    setJobTitle(user.job_title || '');
    setTimezone(user.timezone || 'UTC');
  }, [user.full_name, user.job_title, user.timezone]);

  const [supSubject, setSupSubject] = useState('');
  const [supDesc, setSupDesc] = useState('');
  const [supCompany, setSupCompany] = useState('');
  const [supPriority, setSupPriority] = useState<SupportPriority>('medium');

  const handleSaveWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!wsName.trim()) return;
    await updateWorkspaceName(activeWorkspace.id, wsName.trim());
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    await updateUserProfile({ full_name: fullName, job_title: jobTitle, timezone });
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword.length < 6) {
      pushToast('Invalid password', 'Password must be at least 6 characters.', 'error');
      return;
    }
    const res = await completePasswordReset(newPassword);
    if (res.error) pushToast('Error', res.error, 'error');
    else setNewPassword('');
  };

  const handleTestFirebase = async () => {
    setFbBusy(true);
    try {
      const hasInputs = Boolean(fbProjectId.trim() || fbServiceJson.trim());
      const res = await apiRequest<FirebaseStatusState>('/api/integrations/firebase/verify', {
        method: 'POST',
        body: hasInputs
          ? {
              project_id: fbProjectId.trim() || 'firebase-project',
              storage_bucket: fbBucket.trim() || undefined,
              client_email: fbClientEmail.trim() || 'firebase-adminsdk@example.iam.gserviceaccount.com',
              private_key: fbPrivateKey.trim() || undefined,
              service_account_json: fbServiceJson.trim() || undefined,
            }
          : {},
      });
      setFbStatus(res);
      pushToast(
        res.storageReady ? 'Firebase Verified' : 'Firebase Auth Verified',
        `Project ${res.projectId} responded cleanly.`,
        'success'
      );
    } catch (err) {
      pushToast('Verification Failed', err instanceof Error ? err.message : 'Unable to verify Firebase.', 'error');
    } finally {
      setFbBusy(false);
    }
  };

  const handleConnectFirebase = async (e: React.FormEvent) => {
    e.preventDefault();
    setFbBusy(true);
    try {
      const res = await apiRequest<FirebaseStatusState>('/api/integrations/firebase/connect', {
        method: 'POST',
        body: {
          project_id: fbProjectId.trim(),
          storage_bucket: fbBucket.trim() || undefined,
          client_email: fbClientEmail.trim(),
          private_key: fbPrivateKey.trim() || undefined,
          service_account_json: fbServiceJson.trim() || undefined,
        },
      });
      setFbStatus(res);
      setFbPrivateKey('');
      setFbServiceJson('');
      pushToast('Firebase Connected', `Verified project ${res.projectId} and encrypted credentials.`, 'success');
    } catch (err) {
      pushToast('Connection Failed', err instanceof Error ? err.message : 'Could not verify Firebase.', 'error');
    } finally {
      setFbBusy(false);
    }
  };

  const handleDisconnectFirebase = async () => {
    setFbBusy(true);
    try {
      await apiRequest('/api/integrations/firebase/disconnect', { method: 'POST' });
      setFbPrivateKey('');
      setFbServiceJson('');
      await loadFirebaseStatus();
      pushToast('Firebase Disconnected', 'Workspace Firebase credentials removed.', 'info');
    } catch (err) {
      pushToast('Disconnect Error', err instanceof Error ? err.message : 'Failed to disconnect.', 'error');
    } finally {
      setFbBusy(false);
    }
  };

  const handleSubmitSupport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supSubject.trim() || !supDesc.trim()) {
      pushToast('Missing fields', 'Enter both subject and description.', 'error');
      return;
    }
    await submitSupportRequest({
      subject: supSubject,
      description: supDesc,
      company_id: supCompany || null,
      priority: supPriority,
    });
    setSupSubject('');
    setSupDesc('');
    setSupCompany('');
  };

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <h2 className="text-2xl font-semibold text-[#171717] tracking-tight">Settings & Support</h2>
        <p className="text-xs sm:text-[13px] text-[#525252] mt-1">
          Manage your profile, workspace preferences, announcements, and internal support requests.
        </p>
      </div>

      {/* Team Announcements */}
      {announcements.length > 0 && (
        <div className="sf-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#171717]">Team Announcements</h3>
          <div className="space-y-2.5">
            {announcements.slice(0, 4).map((ann) => (
              <div key={ann.id} className="p-3.5 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold text-[#171717]">{ann.title}</p>
                  <Badge variant={ann.priority === 'urgent' || ann.priority === 'high' ? 'error' : 'beige'}>
                    {ann.priority}
                  </Badge>
                </div>
                <p className="text-xs text-[#525252]">{ann.message}</p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Submit Internal Support Request */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <form onSubmit={handleSubmitSupport} className="lg:col-span-6 sf-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171717]">Submit Support Request</h3>
          <input
            type="text"
            value={supSubject}
            onChange={(e) => setSupSubject(e.target.value)}
            placeholder="Subject *"
            className="sf-input w-full px-3 py-2 text-xs"
          />
          <textarea
            rows={3}
            value={supDesc}
            onChange={(e) => setSupDesc(e.target.value)}
            placeholder="Describe your request or issue..."
            className="sf-input w-full p-2.5 text-xs"
          />
          <div className="grid grid-cols-2 gap-3">
            <select
              value={supCompany}
              onChange={(e) => setSupCompany(e.target.value)}
              className="sf-input px-3 py-2 text-xs"
            >
              <option value="">General Workspace</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              value={supPriority}
              onChange={(e) => setSupPriority(e.target.value as SupportPriority)}
              className="sf-input px-3 py-2 text-xs"
            >
              <option value="low">Low Priority</option>
              <option value="medium">Medium Priority</option>
              <option value="high">High Priority</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>
          <button type="submit" className="sf-btn-primary px-4 py-2 text-xs inline-flex items-center gap-1.5">
            <Send className="w-3.5 h-3.5" />
            <span>Submit Help Request</span>
          </button>
        </form>

        <div className="lg:col-span-6 sf-card p-6 space-y-3">
          <h3 className="text-sm font-semibold text-[#171717]">
            Recent Support Requests ({supportRequests.length})
          </h3>
          <div className="space-y-2.5 max-h-64 overflow-y-auto">
            {supportRequests.map((req) => (
              <div key={req.id} className="p-3 rounded-xl bg-[#F5F5F5] border border-[#E5E5E5] space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-medium text-[#171717] truncate">{req.subject}</p>
                  <Badge
                    variant={
                      req.status === 'resolved'
                        ? 'sage'
                        : req.status === 'in_progress'
                          ? 'beige'
                          : 'error'
                    }
                  >
                    {req.status === 'in_progress' ? 'In Progress' : req.status}
                  </Badge>
                </div>
                {req.admin_response && (
                  <p className="text-[11px] text-[#525252]">Response: {req.admin_response}</p>
                )}
              </div>
            ))}
            {supportRequests.length === 0 && (
              <p className="text-xs text-[#525252] py-6 text-center">No support requests submitted.</p>
            )}
          </div>
        </div>
      </div>

      {/* Profile Information */}
      <form onSubmit={handleSaveProfile} className="sf-card p-6 space-y-4">
        <h3 className="text-base font-semibold text-[#171717]">Profile Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Display Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Email</label>
            <input
              type="email"
              value={user.email}
              disabled
              className="sf-input w-full px-3 py-2 text-xs bg-[#F5F5F5] text-[#525252]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Role / Title</label>
            <input
              type="text"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">Timezone</label>
            <input
              type="text"
              value={timezone}
              onChange={(e) => setTimezone(e.target.value)}
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
        </div>
        <div className="flex justify-end">
          <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
            Save Profile
          </button>
        </div>
      </form>

      {/* Workspace Settings (Super Admin) */}
      {isSuperAdmin && (
        <form onSubmit={handleSaveWorkspace} className="sf-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171717]">Workspace</h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Workspace Name</label>
              <input
                type="text"
                value={wsName}
                onChange={(e) => setWsName(e.target.value)}
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Plan</label>
              <input
                type="text"
                value={activeWorkspace.plan}
                disabled
                className="sf-input w-full px-3 py-2 text-xs bg-[#F5F5F5] text-[#525252]"
              />
            </div>
          </div>
          <div className="pt-2 border-t border-[#E5E5E5] flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium text-[#171717]">Billing & Invoices Module</p>
              <p className="text-[11px] text-[#525252] mt-0.5">
                Show the optional Billing & Invoices section under Administration in the sidebar.
              </p>
            </div>
            <button
              type="button"
              onClick={() => toggleBillingModule(!activeWorkspace.enable_billing)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-medium border transition-colors ${
                activeWorkspace.enable_billing
                  ? 'bg-[#EDF3EF] border-[#5C6F63] text-[#5C6F63]'
                  : 'bg-[#F5F5F5] border-[#E5E5E5] text-[#525252]'
              }`}
            >
              {activeWorkspace.enable_billing ? 'Enabled' : 'Disabled'}
            </button>
          </div>
          <div className="flex justify-end">
            <button type="submit" className="sf-btn-primary px-4 py-2 text-xs">
              Save Workspace
            </button>
          </div>
        </form>
      )}

      {/* Password & Backend Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <form onSubmit={handleUpdatePassword} className="sf-card p-6 space-y-4">
          <h3 className="text-base font-semibold text-[#171717]">Password & Security</h3>
          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">New Password</label>
            <input
              type="password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 6 characters"
              className="sf-input w-full px-3 py-2 text-xs"
            />
          </div>
          <button type="submit" className="sf-btn-secondary px-4 py-2 text-xs">
            Update Password
          </button>
        </form>

        <div className="sf-card p-6 space-y-3">
          <h3 className="text-base font-semibold text-[#171717]">Backend & Storage Status</h3>
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#525252]">MongoDB Atlas & Express API</span>
              <Badge variant="sage">Connected</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#525252]">Firebase Admin & Storage</span>
              <Badge variant={fbStatus?.authReady ? 'sage' : 'beige'}>
                {fbStatus?.authReady ? (fbStatus.storageReady ? 'Auth + Storage Ready' : 'Auth Ready') : 'Not Connected'}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#525252]">Google OAuth Web SDK</span>
              <Badge variant={isFirebaseClientConfigured ? 'sage' : 'neutral'}>
                {isFirebaseClientConfigured ? 'Configured' : 'Needs VITE_FIREBASE_*'}
              </Badge>
            </div>
          </div>
        </div>
      </div>

      {/* Firebase Integration Panel (Super Admin) */}
      {isSuperAdmin && (
        <form onSubmit={handleConnectFirebase} className="sf-card p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-[#F5F5F5] border border-[#E5E5E5] flex items-center justify-center">
                <Flame className="w-4 h-4 text-[#171717]" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-[#171717]">Firebase Integration (Auth & Storage)</h3>
                <p className="text-xs text-[#525252]">
                  Connect Firebase Admin SDK for verified Google/Email login and Firebase Storage media uploads alongside MongoDB Atlas.
                </p>
              </div>
            </div>
            <Badge variant={fbStatus?.authReady ? 'sage' : 'neutral'}>
              {fbStatus?.authReady ? `Connected (${fbStatus.projectId})` : 'Disconnected'}
            </Badge>
          </div>

          {fbStatus?.error && (
            <div className="p-3 rounded-lg bg-[#FAFAFA] border border-[#E5E5E5] text-xs text-[#525252]">
              {fbStatus.error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Firebase Project ID *</label>
              <input
                type="text"
                value={fbProjectId}
                onChange={(e) => setFbProjectId(e.target.value)}
                placeholder="my-planner-project"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Storage Bucket</label>
              <input
                type="text"
                value={fbBucket}
                onChange={(e) => setFbBucket(e.target.value)}
                placeholder="my-planner-project.firebasestorage.app"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Service Account Client Email *</label>
              <input
                type="email"
                value={fbClientEmail}
                onChange={(e) => setFbClientEmail(e.target.value)}
                placeholder="firebase-adminsdk-xxxx@project.iam.gserviceaccount.com"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#171717] mb-1">Service Account Private Key</label>
              <input
                type="password"
                value={fbPrivateKey}
                onChange={(e) => setFbPrivateKey(e.target.value)}
                placeholder="-----BEGIN PRIVATE KEY-----... (stored encrypted server-side)"
                className="sf-input w-full px-3 py-2 text-xs"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#171717] mb-1">
              Or Paste Full Service Account JSON (optional)
            </label>
            <textarea
              rows={3}
              value={fbServiceJson}
              onChange={(e) => setFbServiceJson(e.target.value)}
              placeholder='{"type":"service_account","project_id":"...","private_key":"...","client_email":"..."}'
              className="sf-input w-full px-3 py-2 text-xs font-mono"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E5E5]">
            <div className="text-[11px] text-[#525252]">
              {fbStatus?.authReady ? (
                <span className="inline-flex items-center gap-1.5 text-[#171717]">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  Verified ({fbStatus.source}) {fbStatus.clientEmailMasked ? `• ${fbStatus.clientEmailMasked}` : ''}
                </span>
              ) : (
                'Credentials are AES-256-GCM encrypted in MongoDB and never exposed to the browser.'
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={fbBusy}
                onClick={handleTestFirebase}
                className="sf-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
              >
                {fbBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
                <span>Test Connection</span>
              </button>
              {fbStatus?.source === 'workspace' && (
                <button
                  type="button"
                  disabled={fbBusy}
                  onClick={handleDisconnectFirebase}
                  className="sf-btn-secondary px-3.5 py-2 text-xs inline-flex items-center gap-1.5"
                >
                  <Unplug className="w-3.5 h-3.5" />
                  <span>Disconnect</span>
                </button>
              )}
              <button
                type="submit"
                disabled={fbBusy}
                className="sf-btn-primary px-4 py-2 text-xs"
              >
                Connect Firebase
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};
