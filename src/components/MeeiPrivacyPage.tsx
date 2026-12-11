import React, { useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  EyeOff,
  Lock,
  ShieldAlert,
  ShieldCheck,
  Video,
} from 'lucide-react';
import { CreatorTheme, UserPrivacySettings } from '../types/creator';

interface MeeiPrivacyPageProps {
  theme: CreatorTheme;
  privacy: UserPrivacySettings;
  isMainAdmin: boolean;
  onUpdatePrivacy: (next: UserPrivacySettings) => Promise<void> | void;
  onConfirmAge: (ageYears: number) => Promise<void> | void;
  onBack: () => void;
  onShowToast: (msg: string) => void;
}

type BooleanPrivacyKey =
  | 'hideLocation'
  | 'hideOnlineStatus'
  | 'hideDeviceModel'
  | 'hideRecentActiveTime'
  | 'hideRealmatchModule'
  | 'hideTestingGameplayInProfile'
  | 'hideMyStreamTime'
  | 'doNotDisturbFromStrangers'
  | 'strangerMessagesCollapse'
  | 'doNotAcceptStrangerPkInvites'
  | 'liveRecording'
  | 'closeProfileScreenshots';

const PRIVACY_TOGGLES: Array<{
  key: BooleanPrivacyKey;
  title: string;
  description: string;
}> = [
  {
    key: 'hideLocation',
    title: 'Hide Location',
    description:
      'Hide your city and country location badge on profile cards, feeds, and nearby suggestions.',
  },
  {
    key: 'hideOnlineStatus',
    title: 'Hide Your Online Status',
    description:
      'Conceal your green active dot from IM conversations and creator discovery lists.',
  },
  {
    key: 'hideDeviceModel',
    title: 'Hide Your Device Model',
    description:
      'Prevent your iOS or Android device model label from appearing in streams and chat metadata.',
  },
  {
    key: 'hideRecentActiveTime',
    title: 'Hide Your Recent Active Time',
    description:
      'Hide "Active recently" timestamps from followers, contacts, and profile visitors.',
  },
  {
    key: 'hideRealmatchModule',
    title: 'Hidden Realmatch Feature Module',
    description:
      'Hide the Realmatch quick-discovery card from appearing on your public profile view.',
  },
  {
    key: 'hideTestingGameplayInProfile',
    title: 'Hide Testing Gameplay in Profile',
    description:
      'Hide Ludo & Chess match stats on your profile. All messages started from games route strictly to Stranger Messages, never Main Inbox.',
  },
  {
    key: 'hideMyStreamTime',
    title: 'Hide My Stream Time',
    description:
      'Keep your cumulative broadcast hours and recent live schedule private on your profile.',
  },
  {
    key: 'doNotDisturbFromStrangers',
    title: 'Do Not Disturb From Strangers',
    description:
      'Mute unread badges, alert sounds, and incoming call rings from unfollowed stranger accounts.',
  },
  {
    key: 'strangerMessagesCollapse',
    title: 'Stranger Messages Collapse',
    description:
      'Group incoming non-followed message requests inside a compact collapsible Stranger Messages banner.',
  },
  {
    key: 'doNotAcceptStrangerPkInvites',
    title: "Do Not Accept Strangers' PK Invitations",
    description:
      'Block incoming PK battle invitations from creators you do not follow (enforced client & server-side).',
  },
  {
    key: 'liveRecording',
    title: 'Live Recording',
    description:
      'Enable or disable live highlight capture and stream recording inside Creator Studio.',
  },
  {
    key: 'closeProfileScreenshots',
    title: 'Close Screenshots in Profile',
    description:
      'Enable selection lock, PrintScreen shield, and capture blur protection on your profile. Note: hardware/OS capture cannot be 100% blocked on unsupported browsers.',
  },
];

export const MeeiPrivacyPage: React.FC<MeeiPrivacyPageProps> = ({
  theme,
  privacy,
  isMainAdmin,
  onUpdatePrivacy,
  onConfirmAge,
  onBack,
  onShowToast,
}) => {
  const [ageInput, setAgeInput] = useState<string>(
    privacy.verifiedAge ? String(privacy.verifiedAge) : '18'
  );
  const [savingAge, setSavingAge] = useState(false);

  const handleToggle = async (key: BooleanPrivacyKey) => {
    const nextVal = !privacy[key];
    const updated: UserPrivacySettings = {
      ...privacy,
      [key]: nextVal,
      updatedAtMs: Date.now(),
    };
    await onUpdatePrivacy(updated);
    onShowToast(
      `${PRIVACY_TOGGLES.find((t) => t.key === key)?.title || 'Setting'} ${
        nextVal ? 'enabled' : 'disabled'
      }`
    );
  };

  const handleAgeSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseInt(ageInput, 10);
    if (Number.isNaN(parsed) || parsed < 13 || parsed > 120) {
      onShowToast('Minimum MEEi account age is 13 years.');
      return;
    }
    setSavingAge(true);
    try {
      await onConfirmAge(parsed);
      onShowToast(
        parsed >= 18
          ? '18+ age verified — Live House & Broadcasting unlocked.'
          : 'Age 13–17 recorded — General features active, Live strictly locked.'
      );
    } finally {
      setSavingAge(false);
    }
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
          onClick={onBack}
          style={{ backgroundColor: theme.elevBg, color: theme.textPrimary }}
          className="w-9 h-9 rounded-full flex items-center justify-center shrink-0 cursor-pointer"
          aria-label="Back to Settings"
        >
          <ArrowLeft className="w-4 h-4" />
        </button>
        <div className="min-w-0 flex-1">
          <h2 className="text-base font-extrabold truncate">Privacy</h2>
          <p className="text-[11px] truncate" style={{ color: theme.textMuted }}>
            Visibility controls, stranger filtering &amp; 18+ Live gate
          </p>
        </div>
        <Lock className="w-4 h-4 shrink-0" style={{ color: theme.accentColor }} />
      </div>

      {/* Scrollable Body */}
      <div className="flex-1 overflow-y-auto no-scrollbar p-3.5 space-y-3 pb-8">
        {/* Age Eligibility & 18+ Live Enforcement Card */}
        <div
          style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
          className="rounded-2xl border p-3.5 space-y-2.5"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex items-center gap-2">
              {privacy.age18Confirmed || isMainAdmin ? (
                <ShieldCheck className="w-4 h-4 text-emerald-500 shrink-0" />
              ) : (
                <ShieldAlert className="w-4 h-4 text-amber-500 shrink-0" />
              )}
              <div>
                <p className="text-xs font-extrabold">
                  Age Eligibility &amp; 18+ Live Access
                </p>
                <p className="text-[11px]" style={{ color: theme.textSecondary }}>
                  13–17 users can use Feed, Profile, IM &amp; Games. Live Page, Live House &amp; Broadcasting require 18+.
                </p>
              </div>
            </div>
            <span
              className={`px-2 py-0.5 rounded-full text-[9.5px] font-black shrink-0 ${
                privacy.age18Confirmed || isMainAdmin
                  ? 'bg-emerald-500/20 text-emerald-500'
                  : privacy.verifiedAge !== null
                  ? 'bg-rose-500/20 text-rose-500'
                  : 'bg-amber-500/20 text-amber-500'
              }`}
            >
              {isMainAdmin
                ? 'ADMIN'
                : privacy.age18Confirmed
                ? `18+ (${privacy.verifiedAge})`
                : privacy.verifiedAge !== null
                ? `${privacy.verifiedAge} · LIVE LOCKED`
                : 'UNVERIFIED'}
            </span>
          </div>

          {privacy.verifiedAge === null && !isMainAdmin && (
            <form onSubmit={handleAgeSubmit} className="flex items-center gap-2 pt-1">
              <input
                type="number"
                min={13}
                max={120}
                value={ageInput}
                onChange={(e) => setAgeInput(e.target.value)}
                style={{
                  backgroundColor: theme.elevBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="w-24 rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                aria-label="Your age in years"
              />
              <button
                type="submit"
                disabled={savingAge}
                className="flex-1 min-h-[36px] rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
              >
                {savingAge ? 'Saving...' : 'Confirm Age (13+ / 18+)'}
              </button>
            </form>
          )}

          {privacy.verifiedAge !== null && !privacy.age18Confirmed && !isMainAdmin && (
            <p className="text-[11px] font-semibold text-rose-500 flex items-center gap-1.5">
              <Video className="w-3.5 h-3.5 shrink-0" />
              <span>
                Your verified age ({privacy.verifiedAge}) is under 18. Live access remains locked until eligible.
              </span>
            </p>
          )}
          {privacy.age18Confirmed && (
            <p className="text-[11px] font-semibold text-emerald-500 flex items-center gap-1.5">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>Verified 18+ — Live House, PK &amp; Creator Studio active.</span>
            </p>
          )}
        </div>

        {/* 12 Vertical Privacy Toggles */}
        <div className="space-y-2.5">
          {PRIVACY_TOGGLES.map((item, idx) => {
            const enabled = Boolean(privacy[item.key]);
            return (
              <div
                key={item.key}
                style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
                className="rounded-2xl border p-3.5 flex items-start justify-between gap-3"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className="text-[10px] font-black px-1.5 py-0.5 rounded bg-amber-500/15"
                      style={{ color: theme.accentColor }}
                    >
                      {idx + 1}
                    </span>
                    <p className="text-[13px] font-bold leading-snug">{item.title}</p>
                  </div>
                  <p
                    className="text-[11.5px] font-medium leading-relaxed"
                    style={{ color: theme.textSecondary }}
                  >
                    {item.description}
                  </p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={enabled}
                  aria-label={item.title}
                  onClick={() => handleToggle(item.key)}
                  className={`w-12 h-6 rounded-full relative transition-colors shrink-0 mt-0.5 cursor-pointer ${
                    enabled ? 'bg-emerald-500' : 'bg-stone-600/60'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 w-5 h-5 rounded-full bg-white shadow transition-transform ${
                      enabled ? 'left-6' : 'left-0.5'
                    }`}
                  />
                </button>
              </div>
            );
          })}
        </div>

        <div
          style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
          className="rounded-2xl border p-3 flex items-start gap-2 text-[11px]"
        >
          <EyeOff className="w-4 h-4 shrink-0 mt-0.5" style={{ color: theme.accentColor }} />
          <p style={{ color: theme.textSecondary }}>
            Every privacy toggle syncs automatically to your MEEi cloud profile and is enforced across IM, Games, Profile, and Live PK rules.
          </p>
        </div>
      </div>
    </div>
  );
};
