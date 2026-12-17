import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Bell,
  Briefcase,
  ChevronRight,
  FileText,
  Lock,
  LogOut,
  ShieldBan,
  UserCheck,
} from 'lucide-react';
import {
  AppearanceMode,
  BlockedAccountRecord,
  CreatorProfile,
  CreatorTheme,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobPostingRecord,
  LegalPolicySection,
  MessageNotificationSettings,
  UserPrivacySettings,
} from '../types/creator';
import { MeeiThemeKey } from '../data/defaults';
import { MeeiPrivacyPage } from './MeeiPrivacyPage';
import { MeeiPoliciesPage } from './MeeiPoliciesPage';
import { MeeiJobsPage } from './MeeiJobsPage';

export type SettingsSectionId =
  | 'menu'
  | 'privacy'
  | 'notifications'
  | 'blocked'
  | 'policies'
  | 'jobs';

interface MeeiSettingsHubProps {
  theme: CreatorTheme;
  themeKey: string;
  appearanceMode?: AppearanceMode;
  onChangeAppearanceMode?: (mode: AppearanceMode) => void;
  onChangeThemeKey?: (key: MeeiThemeKey) => void;
  user: User | null;
  profile: CreatorProfile;
  meeiPublicId: string;
  isMainAdmin: boolean;
  onSaveProfileDetails?: (updates: Partial<CreatorProfile>) => Promise<void> | void;
  onOpenAvatarCoverEditor?: () => void;
  privacy: UserPrivacySettings;
  onUpdatePrivacy: (next: UserPrivacySettings) => Promise<void> | void;
  onConfirmAge: (ageYears: number) => Promise<void> | void;
  notificationPrefs: MessageNotificationSettings;
  onSaveNotificationPrefs: (next: MessageNotificationSettings) => Promise<void> | void;
  blockedAccounts: BlockedAccountRecord[];
  onBlockAccount: (params: {
    blockedUid: string;
    blockedName: string;
    reason?: string;
  }) => Promise<void> | void;
  onUnblockAccount: (blockId: string) => Promise<void> | void;
  legalPolicies: LegalPolicySection[];
  grievanceTickets: GrievanceTicketRecord[];
  publishedJobs: JobPostingRecord[];
  allAdminJobs: JobPostingRecord[];
  userJobApplications: JobApplicationRecord[];
  allAdminJobApplications: JobApplicationRecord[];
  onSignOut: () => Promise<void> | void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  initialSection?: SettingsSectionId;
}

export const MeeiSettingsHub: React.FC<MeeiSettingsHubProps> = ({
  theme,
  themeKey: _themeKey,
  appearanceMode: _appearanceMode,
  onChangeAppearanceMode: _onChangeAppearanceMode,
  onChangeThemeKey: _onChangeThemeKey,
  user,
  profile,
  meeiPublicId,
  isMainAdmin,
  onSaveProfileDetails: _onSaveProfileDetails,
  onOpenAvatarCoverEditor: _onOpenAvatarCoverEditor,
  privacy,
  onUpdatePrivacy,
  onConfirmAge,
  notificationPrefs,
  onSaveNotificationPrefs,
  blockedAccounts,
  onBlockAccount,
  onUnblockAccount,
  legalPolicies,
  grievanceTickets,
  publishedJobs,
  allAdminJobs,
  userJobApplications,
  allAdminJobApplications,
  onSignOut,
  onClose,
  onShowToast,
  initialSection = 'menu',
}) => {
  const [section, setSection] = useState<SettingsSectionId>(initialSection);

  // Quick Block User form
  const [blockUidInput, setBlockUidInput] = useState('');
  const [blockNameInput, setBlockNameInput] = useState('');
  const [blockReasonInput, setBlockReasonInput] = useState('');

  if (section === 'privacy') {
    return (
      <MeeiPrivacyPage
        theme={theme}
        privacy={privacy}
        isMainAdmin={isMainAdmin}
        onUpdatePrivacy={onUpdatePrivacy}
        onConfirmAge={onConfirmAge}
        onBack={() => setSection('menu')}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === 'policies') {
    return (
      <MeeiPoliciesPage
        theme={theme}
        user={user}
        profileName={profile.name}
        isMainAdmin={isMainAdmin}
        policies={legalPolicies}
        grievanceTickets={grievanceTickets}
        onBack={() => setSection('menu')}
        onShowToast={onShowToast}
      />
    );
  }

  if (section === 'jobs') {
    return (
      <MeeiJobsPage
        theme={theme}
        user={user}
        profileName={profile.name}
        meeiPublicId={meeiPublicId}
        isMainAdmin={isMainAdmin}
        publishedJobs={publishedJobs}
        allAdminJobs={allAdminJobs}
        userApplications={userJobApplications}
        allAdminApplications={allAdminJobApplications}
        onBack={() => setSection('menu')}
        onShowToast={onShowToast}
      />
    );
  }

  const toggleNotif = async (
    key: keyof Omit<MessageNotificationSettings, 'uid' | 'updatedAtMs'>
  ) => {
    const next: MessageNotificationSettings = {
      ...notificationPrefs,
      [key]: !notificationPrefs[key],
      updatedAtMs: Date.now(),
    };
    await onSaveNotificationPrefs(next);
    onShowToast('Notification preference saved.');
  };

  return (
    <div
      className="flex flex-col h-full overflow-hidden"
      style={{ backgroundColor: theme.canvasBg, color: theme.textPrimary }}
    >
      {/* Header */}
      <div
        style={{ borderColor: theme.borderSubtle, backgroundColor: theme.cardBg }}
        className="px-3.5 pt-10 pb-3 border-b flex items-center gap-2.5 shrink-0"
      >
        <button
          type="button"
          onClick={() => (section === 'menu' ? onClose() : setSection('menu'))}
          style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Back"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold truncate">
            {section === 'menu'
              ? 'MEEi Settings'
              : section === 'notifications'
              ? 'Message Notifications'
              : 'Blocked Accounts'}
          </h2>
          <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
            {profile.name} · {meeiPublicId}
          </p>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-2.5 pb-10">
        {section === 'menu' && (
          <>
            {(
              [
                {
                  id: 'privacy',
                  title: 'Privacy & Account Controls',
                  subtitle: '12 visibility & stranger switches + 18+ Live gate',
                  icon: Lock,
                },
                {
                  id: 'notifications',
                  title: 'Message Notifications',
                  subtitle: 'Direct Inbox, Requests, Sound & PK/Jobs alerts',
                  icon: Bell,
                },
                {
                  id: 'blocked',
                  title: 'Blocked Accounts',
                  subtitle: `${blockedAccounts.length} blocked user(s) filtered from IM & calls`,
                  icon: ShieldBan,
                },
                {
                  id: 'policies',
                  title: 'Policies & Terms',
                  subtitle: '10 Legal Sections & Official Grievance Support',
                  icon: FileText,
                },
                {
                  id: 'jobs',
                  title: 'MEEi Jobs',
                  subtitle: `${publishedJobs.length} open careers · ${userJobApplications.length} applied`,
                  icon: Briefcase,
                },
              ] as const
            ).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 hover:border-amber-400/50 transition cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      style={{ backgroundColor: theme.elevBg, color: theme.accentColor }}
                      className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    >
                      <Icon className="w-4 h-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold truncate">{item.title}</p>
                      <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
                        {item.subtitle}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="w-4 h-4 shrink-0" style={{ color: theme.textMuted }} />
                </button>
              );
            })}

            {/* 8. Sign Out */}
            <button
              type="button"
              onClick={async () => {
                await onSignOut();
                onClose();
              }}
              style={{ backgroundColor: theme.cardBg, borderColor: 'rgba(244, 63, 94, 0.35)' }}
              className="w-full text-left rounded-2xl border p-3.5 flex items-center justify-between gap-3 text-rose-500 cursor-pointer mt-2"
            >
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-rose-500/15 flex items-center justify-center shrink-0">
                  <LogOut className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-xs font-extrabold">Sign Out</p>
                  <p className="text-[11px] opacity-80">
                    Disconnect current MEEi session on this device
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 shrink-0" />
            </button>
          </>
        )}

        {section === 'notifications' && (
          <div className="space-y-2.5">
            {(
              [
                {
                  key: 'directInboxAlerts',
                  title: 'Direct Inbox Messages',
                  desc: 'Receive real-time alerts for messages from followed creators and VIPs.',
                },
                {
                  key: 'strangerRequestAlerts',
                  title: 'Stranger Message Requests',
                  desc: 'Show notifications when new non-followed or gameplay messages arrive.',
                },
                {
                  key: 'soundAndVibration',
                  title: 'In-App Sound & Vibration',
                  desc: 'Play gentle notification chimes and haptic feedback for incoming alerts.',
                },
                {
                  key: 'pkAndLiveInviteAlerts',
                  title: 'PK Battles & Live Invites',
                  desc: 'Alert when creators challenge you to 1v1, Multi-PK, or Live co-host sessions.',
                },
                {
                  key: 'jobsAndSystemAlerts',
                  title: 'MEEi Jobs & System Notices',
                  desc: 'Notify immediately when Main Admin updates your MEEi Jobs or Support tickets.',
                },
              ] as const
            ).map((n) => {
              const checked = Boolean(notificationPrefs[n.key]);
              return (
                <div
                  key={n.key}
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="rounded-2xl border p-3.5 flex items-start justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-extrabold">{n.title}</p>
                    <p className="text-[11px] mt-0.5" style={{ color: theme.textSecondary }}>
                      {n.desc}
                    </p>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={checked}
                    onClick={() => toggleNotif(n.key)}
                    className={`w-12 h-6 rounded-full relative transition-colors shrink-0 cursor-pointer ${
                      checked ? 'bg-emerald-500' : 'bg-stone-600/60'
                    }`}
                  >
                    <span
                      className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                        checked ? 'left-6' : 'left-0.5'
                      }`}
                    />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        {section === 'blocked' && (
          <div className="space-y-3">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!blockUidInput.trim()) {
                  onShowToast('Enter a User ID or UID to block.');
                  return;
                }
                await onBlockAccount({
                  blockedUid: blockUidInput.trim(),
                  blockedName: blockNameInput.trim() || blockUidInput.trim(),
                  reason: blockReasonInput.trim() || undefined,
                });
                setBlockUidInput('');
                setBlockNameInput('');
                setBlockReasonInput('');
                onShowToast('User added to Blocked Accounts.');
              }}
              style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
              className="rounded-2xl border p-3.5 space-y-2"
            >
              <p className="text-xs font-extrabold">Block an Account</p>
              <input
                type="text"
                required
                value={blockUidInput}
                onChange={(e) => setBlockUidInput(e.target.value)}
                placeholder="MEEi User ID or UID (e.g. MEEI-482910)"
                style={{
                  backgroundColor: theme.elevBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="w-full rounded-xl border px-3 py-2 text-xs outline-none"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={blockNameInput}
                  onChange={(e) => setBlockNameInput(e.target.value)}
                  placeholder="Display Name (Optional)"
                  style={{
                    backgroundColor: theme.elevBg,
                    borderColor: theme.borderSubtle,
                    color: theme.textPrimary,
                  }}
                  className="rounded-xl border px-3 py-2 text-xs outline-none"
                />
                <input
                  type="text"
                  value={blockReasonInput}
                  onChange={(e) => setBlockReasonInput(e.target.value)}
                  placeholder="Reason (Optional)"
                  style={{
                    backgroundColor: theme.elevBg,
                    borderColor: theme.borderSubtle,
                    color: theme.textPrimary,
                  }}
                  className="rounded-xl border px-3 py-2 text-xs outline-none"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-rose-600 text-white text-xs font-extrabold cursor-pointer"
              >
                Block User
              </button>
            </form>

            {blockedAccounts.length === 0 ? (
              <div
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                className="rounded-2xl border p-6 text-center space-y-1.5"
              >
                <UserCheck className="w-6 h-6 mx-auto text-emerald-500" />
                <p className="text-xs font-bold">No Blocked Accounts</p>
                <p className="text-[11px]" style={{ color: theme.textMuted }}>
                  Blocked users cannot message, call, or invite you to PK battles.
                </p>
              </div>
            ) : (
              blockedAccounts.map((blk) => (
                <div
                  key={blk.blockId}
                  style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                  className="rounded-2xl border p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold truncate">{blk.blockedName}</p>
                    <p className="text-[10.5px] font-mono truncate" style={{ color: theme.textMuted }}>
                      {blk.blockedPublicId || blk.blockedUid}
                      {blk.reason ? ` · ${blk.reason}` : ''}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await onUnblockAccount(blk.blockId);
                      onShowToast(`Unblocked ${blk.blockedName}`);
                    }}
                    className="px-3 py-1.5 rounded-xl bg-emerald-500/20 text-emerald-500 text-[11px] font-extrabold cursor-pointer shrink-0"
                  >
                    Unblock
                  </button>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
};
