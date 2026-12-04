import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Upload, CheckCircle2, CreditCard, Trash2, Lock } from 'lucide-react';
import { AppShell } from '../components/AppShell';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { UpgradeModal } from '../components/UpgradeModal';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../contexts/ThemeContext';
import {
  updateUserProfile,
  uploadProfileAvatar,
  deleteUserFirestoreData,
} from '../services/dbService';
import {
  isPasswordProviderUser,
  changeUserPassword,
  reauthenticateAndDeleteAccount,
  updateAuthDisplayProfile,
} from '../services/authService';
import { getFriendlyErrorMessage } from '../utils/errors';
import { TARGET_DOMAINS, TargetDomain, FREE_SESSION_LIMIT } from '../types';

export function SettingsPage() {
  const { firebaseUser, profile } = useAuth();
  const { theme, setTheme } = useTheme();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [fullName, setFullName] = useState('');
  const [targetDomain, setTargetDomain] = useState<TargetDomain>('Consulting');
  const [emailNotifications, setEmailNotifications] = useState(true);
  const [practiceReminders, setPracticeReminders] = useState(true);

  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Change password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [changingPassword, setChangingPassword] = useState(false);
  const [passwordNotice, setPasswordNotice] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Subscription & Deletion modals
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    setFullName(profile.fullName || '');
    setTargetDomain(profile.targetDomain || 'Consulting');
    setEmailNotifications(profile.preferences?.emailNotifications ?? true);
    setPracticeReminders(profile.preferences?.practiceReminders ?? true);
  }, [profile]);

  const hasPasswordAuth = isPasswordProviderUser(firebaseUser);
  const isPro = profile?.plan === 'pro';
  const used = profile?.freeSessionsUsed ?? 0;

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || savingProfile) return;
    setProfileNotice(null);
    setProfileError(null);

    if (fullName.trim().length < 2) {
      setProfileError('Full name must be at least 2 characters.');
      return;
    }

    setSavingProfile(true);
    try {
      await updateUserProfile(firebaseUser.uid, {
        fullName: fullName.trim(),
        targetDomain,
        preferences: {
          theme,
          emailNotifications,
          practiceReminders,
        },
      });
      await updateAuthDisplayProfile(fullName.trim());
      setProfileNotice('Your profile and preferences have been saved.');
    } catch (err) {
      setProfileError(getFriendlyErrorMessage(err));
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !firebaseUser) return;
    setProfileNotice(null);
    setProfileError(null);
    setUploadingPhoto(true);

    try {
      const url = await uploadProfileAvatar(firebaseUser.uid, file);
      await updateAuthDisplayProfile(fullName || profile?.fullName || 'MBA Candidate', url);
      setProfileNotice('Profile picture updated successfully.');
    } catch (err) {
      setProfileError(getFriendlyErrorMessage(err, 'Could not upload profile photo.'));
    } finally {
      setUploadingPhoto(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleThemeSelection = async (nextTheme: 'light' | 'dark') => {
    setTheme(nextTheme);
    if (firebaseUser) {
      try {
        await updateUserProfile(firebaseUser.uid, {
          preferences: {
            theme: nextTheme,
            emailNotifications,
            practiceReminders,
          },
        });
      } catch {
        // Theme applied locally even if offline
      }
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (changingPassword) return;
    setPasswordNotice(null);
    setPasswordError(null);

    if (!currentPassword) {
      setPasswordError('Please enter your current password.');
      return;
    }
    if (newPassword.length < 8 || !/[a-z]/.test(newPassword) || !/[A-Z]/.test(newPassword) || !/\d/.test(newPassword)) {
      setPasswordError('New password must be at least 8 characters and include uppercase, lowercase, and a number.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('New passwords do not match.');
      return;
    }

    setChangingPassword(true);
    try {
      await changeUserPassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordNotice('Your password has been updated successfully.');
    } catch (err) {
      setPasswordError(getFriendlyErrorMessage(err));
    } finally {
      setChangingPassword(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (!firebaseUser || deletingAccount) return;
    setDeleteError(null);
    setDeletingAccount(true);

    try {
      // Clean up Firestore data before deleting auth identity
      await deleteUserFirestoreData(firebaseUser.uid);
      await reauthenticateAndDeleteAccount(hasPasswordAuth ? deletePassword : undefined);
      navigate('/', { replace: true });
    } catch (err) {
      setDeleteError(getFriendlyErrorMessage(err, 'Could not delete account. Please verify your credentials.'));
      setDeletingAccount(false);
    }
  };

  const photoURL = profile?.photoURL || firebaseUser?.photoURL || '';
  const initials = (fullName || 'MC')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <AppShell breadcrumb="Profile & Settings">
      <div className="max-w-3xl space-y-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
            Account &amp; Preferences
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Manage your candidate profile, notification preferences, subscription plan, and account security.
          </p>
        </div>

        {/* Profile & Preferences Form */}
        <form
          onSubmit={handleSaveProfile}
          className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-col sm:flex-row sm:items-center gap-5 pb-6 border-b border-slate-200 dark:border-slate-800">
            {photoURL ? (
              <img
                src={photoURL}
                alt={fullName}
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-full bg-blue-700 text-white text-lg font-bold flex items-center justify-center shrink-0">
                {initials}
              </div>
            )}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-3">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handlePhotoUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingPhoto}
                  className="px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 rounded-lg transition-colors inline-flex items-center gap-2 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{uploadingPhoto ? 'Uploading...' : 'Upload profile photo'}</span>
                </button>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                JPG, PNG, or WebP · Max size 2 MB · Stored in Firebase Storage
              </p>
            </div>
          </div>

          {profileNotice && (
            <div className="p-3.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{profileNotice}</span>
            </div>
          )}
          {profileError && (
            <div className="p-3.5 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
              {profileError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
            <div className="space-y-1.5">
              <label
                htmlFor="settings-name"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Full name
              </label>
              <input
                id="settings-name"
                type="text"
                maxLength={120}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-700 dark:focus:ring-blue-500"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-email"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Email address
              </label>
              <input
                id="settings-email"
                type="email"
                disabled
                value={profile?.email || firebaseUser?.email || ''}
                className="w-full px-3.5 py-2.5 text-sm bg-slate-100 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-800 rounded-lg text-slate-500 dark:text-slate-400 cursor-not-allowed"
              />
            </div>

            <div className="space-y-1.5">
              <label
                htmlFor="settings-domain"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Primary target placement role
              </label>
              <select
                id="settings-domain"
                value={targetDomain}
                onChange={(e) => setTargetDomain(e.target.value as TargetDomain)}
                className="w-full px-3.5 py-2.5 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-700 dark:focus:ring-blue-500"
              >
                {TARGET_DOMAINS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Interface appearance
              </span>
              <div className="inline-flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 rounded-lg">
                <button
                  type="button"
                  onClick={() => void handleThemeSelection('light')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    theme === 'light'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Light
                </button>
                <button
                  type="button"
                  onClick={() => void handleThemeSelection('dark')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors ${
                    theme === 'dark'
                      ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-slate-100 shadow-xs'
                      : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  Dark
                </button>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Notification Preferences
            </h2>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-slate-800 dark:text-slate-200">Scorecard summaries</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Receive notifications when a session scorecard and practice plan are ready.
                </p>
              </div>
              <input
                type="checkbox"
                checked={emailNotifications}
                onChange={(e) => setEmailNotifications(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
            </label>
            <label className="flex items-center justify-between gap-4 cursor-pointer">
              <div>
                <p className="text-sm text-slate-800 dark:text-slate-200">Placement prep reminders</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Periodic nudges to keep your STAR structure sharp before shortlist deadlines.
                </p>
              </div>
              <input
                type="checkbox"
                checked={practiceReminders}
                onChange={(e) => setPracticeReminders(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
              />
            </label>
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors disabled:opacity-50"
            >
              {savingProfile ? 'Saving changes...' : 'Save changes'}
            </button>
          </div>
        </form>

        {/* Subscription Plan Card */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
              <CreditCard className="w-4 h-4 text-blue-700 dark:text-blue-400" />
              <span>Subscription &amp; Usage</span>
            </div>
            <p className="text-sm text-slate-700 dark:text-slate-300">
              Current tier:{' '}
              <span className="font-semibold">
                {isPro ? 'MockMate Pro (₹299/month)' : 'Free Starter'}
              </span>
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {isPro
                ? 'Unlimited mock interviews · Voice Mode · Full Analytics'
                : `${Math.min(used, FREE_SESSION_LIMIT)} of ${FREE_SESSION_LIMIT} free sessions completed`}
            </p>
          </div>

          {!isPro && (
            <button
              type="button"
              onClick={() => setUpgradeOpen(true)}
              className="px-4 py-2.5 text-xs font-semibold text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              Upgrade to Pro — ₹299/mo
            </button>
          )}
        </section>

        {/* Change Password Section */}
        <section className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-6 sm:p-8 space-y-5">
          <div className="flex items-center gap-2">
            <Lock className="w-4 h-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Password &amp; Security
            </h2>
          </div>

          {!hasPasswordAuth ? (
            <p className="text-sm text-slate-600 dark:text-slate-400">
              You signed in with Google Authentication. Password management is handled directly
              through your Google account security settings.
            </p>
          ) : (
            <form onSubmit={handleChangePassword} className="space-y-4">
              {passwordNotice && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-800 dark:text-emerald-300">
                  {passwordNotice}
                </div>
              )}
              {passwordError && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {passwordError}
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Current password
                  </label>
                  <input
                    type="password"
                    value={currentPassword}
                    onChange={(e) => setCurrentPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    New password
                  </label>
                  <input
                    type="password"
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                    Confirm new password
                  </label>
                  <input
                    type="password"
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
                  />
                </div>
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={changingPassword}
                  className="px-4 py-2 text-xs font-semibold text-white bg-slate-900 dark:bg-slate-100 dark:text-slate-900 rounded-lg hover:opacity-90 transition-opacity disabled:opacity-50"
                >
                  {changingPassword ? 'Updating...' : 'Update password'}
                </button>
              </div>
            </form>
          )}
        </section>

        {/* Danger Zone: Account Deletion */}
        <section className="bg-white dark:bg-slate-900 border border-red-200 dark:border-red-900/70 rounded-xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-red-700 dark:text-red-400">
              Delete Account
            </h2>
            <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-400 max-w-lg">
              Permanently delete your MockMate AI account, profile settings, notifications, and all
              saved mock interview transcripts. Re-authentication is required.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setDeleteError(null);
              setDeletePassword('');
              setDeleteDialogOpen(true);
            }}
            className="px-4 py-2 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Delete account</span>
          </button>
        </section>
      </div>

      {firebaseUser && (
        <UpgradeModal
          open={upgradeOpen}
          uid={firebaseUser.uid}
          onClose={() => setUpgradeOpen(false)}
        />
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        title="Permanently delete your account?"
        description={
          hasPasswordAuth
            ? 'Enter your current password to verify your identity. All interview history and scorecards will be permanently erased.'
            : 'You will be asked to re-authenticate with Google to confirm permanent deletion of your account and interview history.'
        }
        confirmLabel="Confirm permanent deletion"
        variant="danger"
        loading={deletingAccount}
        onConfirm={handleDeleteAccount}
        onCancel={() => setDeleteDialogOpen(false)}
      >
        <div className="space-y-3">
          {hasPasswordAuth && (
            <div className="space-y-1.5">
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Current password
              </label>
              <input
                type="password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                placeholder="Enter your password"
                className="w-full px-3.5 py-2 text-sm bg-white dark:bg-slate-950 border border-slate-300 dark:border-slate-700 rounded-lg text-slate-900 dark:text-slate-100"
              />
            </div>
          )}
          {deleteError && (
            <p className="text-xs text-red-600 dark:text-red-400">{deleteError}</p>
          )}
        </div>
      </ConfirmDialog>
    </AppShell>
  );
}
