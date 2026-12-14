import React from 'react';
import {
  Ban,
  Camera,
  CheckCircle2,
  Crosshair,
  Gem,
  Gift,
  KeyRound,
  Link2,
  Lock,
  Menu,
  Mic,
  MicOff,
  Pause,
  Play,
  Radio,
  RotateCw,
  Share2,
  Shield,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  UserX,
  Video,
  VideoOff,
  Wifi,
  X,
} from 'lucide-react';
import {
  LiveRoomJoinRequestRecord,
  LiveRoomRecord,
  PkInviteRecord,
  sendLiveRoomJoinRequest,
} from '../../firebase';
import { DeviceNetworkTelemetry, RtcConfigDiagnostics } from '../../services/creatorStudioRtc';
import {
  claimRoomSeatRemote,
  CreatorStudioGiftTransactionRecord,
  CreatorStudioRoomGiftEventRecord,
  LiveRoomAccessGrantRecord,
  LiveRoomSeatRecord,
  revokePrivateRoomAccess,
  toggleRoomSeatLockRemote,
  toggleRoomSeatMicRemote,
  vacateRoomSeatRemote,
} from '../../services/creatorStudioService';
import { DIAMOND_PACKS, calculateWithGst } from '../../utils/pricing';
import { StudioAvatar } from './StudioAvatar';
import {
  FilterKitPreset,
  MultiPkHostCount,
  OutgoingWaitingPk,
  PkCandidateHost,
  PkParticipant,
  RoomSeatSlot,
  STUDIO_BIG_EMOJIS,
  STUDIO_FILTER_PRESETS,
  STUDIO_SMALL_EMOJIS,
  StudioModeLabel,
  StudioPersonProfile,
} from './studioTypes';

/* ============================================================================
   1. THREE-LINES (☰) MENU DRAWER:
      QUICK TOOLS (CAMERA FLIP, MIC ON/OFF, SHARE) | 18 DEFAULT FILTERS |
      SMALL EMOJIS | ANIMATED EMOJIS
   ============================================================================ */
interface ControlCenterSheetProps {
  open: boolean;
  onClose: () => void;
  activePresetId: string;
  filterKit: FilterKitPreset;
  onApplyPreset: (id: string) => void;
  onResetKit: () => void;
  facingModePref: 'user' | 'environment';
  usingHardwareCamera: boolean;
  hostCameraOn: boolean;
  stabilizerLocked: boolean;
  hdProfile: '1080p' | '720p';
  micActive: boolean;
  hasMicTrack: boolean;
  micLevel: number;
  networkTelemetry: DeviceNetworkTelemetry;
  rtcDiagnostics: RtcConfigDiagnostics;
  onRetryCamera: () => void;
  onFlipCamera: () => void;
  onToggleHostCamera: () => void;
  onToggleSteadyLock: () => void;
  onToggleHdProfile: () => void;
  onToggleMic: () => void;
  onToggleAllSeatsLock: () => void;
  anySeatLocked: boolean;
  isSeatMode: boolean;
  onOpenShareSheet: () => void;
  onOpenProfile?: () => void;
  onAppendEmoji: (em: string) => void;
  onTriggerBigEmoji: (item: { id: string; emoji: string; label: string }) => void;
}

export const StudioControlCenterSheet: React.FC<ControlCenterSheetProps> = ({
  open,
  onClose,
  activePresetId,
  filterKit,
  onApplyPreset,
  onResetKit,
  facingModePref,
  usingHardwareCamera,
  hostCameraOn,
  stabilizerLocked,
  hdProfile,
  micActive,
  hasMicTrack,
  micLevel,
  networkTelemetry,
  rtcDiagnostics,
  onRetryCamera,
  onFlipCamera,
  onToggleHostCamera,
  onToggleSteadyLock,
  onToggleHdProfile,
  onToggleMic,
  onToggleAllSeatsLock,
  anySeatLocked,
  isSeatMode,
  onOpenShareSheet,
  onOpenProfile,
  onAppendEmoji,
  onTriggerBigEmoji,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/45 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter mx-2 mb-2 w-full rounded-3xl bg-[#FFFFFF] text-[#060606] border border-[#D4AF37] p-3.5 space-y-3 shadow-2xl max-h-[82%] overflow-y-auto no-scrollbar"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-[#ECEAE4]">
          <span className="text-xs font-extrabold text-[#060606] display-tight flex items-center gap-1.5">
            <Menu className="w-3.5 h-3.5 text-[#9A7214]" />
            <span>Studio Menu · Filters &amp; Emojis</span>
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onResetKit}
              className="px-2.5 py-1 rounded-lg bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[9.5px] font-extrabold text-[#9A7214] cursor-pointer"
            >
              Original
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Menu"
              className="w-7 h-7 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Quick Controls With Filters: Camera Flip + Mic On/Off + Share */}
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={onFlipCamera}
            className="cs-tactile min-h-[48px] px-2 py-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#D4AF37]/60 text-[#060606] flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <RotateCw className="w-4 h-4 text-[#9A7214]" />
            <span className="text-[10px] font-extrabold">
              {facingModePref === 'user' ? 'Cam Flip (Rear)' : 'Cam Flip (Front)'}
            </span>
          </button>

          <button
            type="button"
            onClick={onToggleMic}
            className={`cs-tactile min-h-[48px] px-2 py-2 rounded-2xl border flex flex-col items-center justify-center gap-1 cursor-pointer ${
              micActive
                ? 'bg-[#060606] border-[#D4AF37] text-[#F6E27A]'
                : 'bg-rose-50 border-rose-200 text-rose-700'
            }`}
          >
            {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            <span className="text-[10px] font-extrabold">
              {micActive ? 'Mic On' : 'Mic Off'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenShareSheet();
            }}
            className="cs-tactile min-h-[48px] px-2 py-2 rounded-2xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#D4AF37]/60 text-[#060606] flex flex-col items-center justify-center gap-1 cursor-pointer"
          >
            <Share2 className="w-4 h-4 text-[#9A7214]" />
            <span className="text-[10px] font-extrabold">Share</span>
          </button>
        </div>

        {/* Section 1: 18 Default Face Filters (Tap to apply, zero adjustment sliders) */}
        <div className="space-y-2 pt-1.5 border-t border-[#ECEAE4]">
          <div className="flex items-center justify-between">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214] flex items-center gap-1">
              <Sparkles className="w-3 h-3" />
              <span>Default Face Filters ({STUDIO_FILTER_PRESETS.length})</span>
            </p>
            <span className="text-[10px] font-mono-tabular font-bold text-[#060606]">
              {filterKit.name}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5 max-h-[164px] overflow-y-auto no-scrollbar pr-0.5">
            {STUDIO_FILTER_PRESETS.map((p) => {
              const active = p.id === activePresetId;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => onApplyPreset(p.id)}
                  className={`cs-tactile min-h-[38px] px-2 py-1.5 rounded-xl text-[10px] font-extrabold flex items-center gap-1.5 transition cursor-pointer ${
                    active
                      ? 'bg-[#060606] text-[#F6E27A] border border-[#D4AF37] shadow-sm'
                      : 'bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606]'
                  }`}
                >
                  <span
                    className="w-3.5 h-3.5 rounded-full border border-[#D4AF37]/70 shrink-0"
                    style={{ backgroundColor: p.swatch }}
                  />
                  <span className="truncate">{p.name}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Section 2: Small Emojis */}
        <div className="space-y-1.5 pt-1.5 border-t border-[#ECEAE4]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
            Emojis
          </p>
          <div className="grid grid-cols-8 gap-1">
            {STUDIO_SMALL_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => onAppendEmoji(em)}
                className="cs-tactile h-8 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-base flex items-center justify-center cursor-pointer"
              >
                {em}
              </button>
            ))}
          </div>
        </div>

        {/* Section 3: Animated Emojis */}
        <div className="space-y-1.5 pt-1.5 border-t border-[#ECEAE4]">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
            Animated Emojis
          </p>
          <div className="grid grid-cols-4 gap-1.5">
            {STUDIO_BIG_EMOJIS.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onTriggerBigEmoji(item)}
                className="cs-tactile py-2 px-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#D4AF37]/45 flex flex-col items-center gap-0.5 cursor-pointer"
              >
                <span className="text-xl leading-none emoji-bob">{item.emoji}</span>
                <span className="text-[9px] font-extrabold text-[#060606]">{item.label}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Compact Hardware Camera & Studio Diagnostics */}
        <div className="space-y-1.5 pt-1.5 border-t border-[#ECEAE4]">
          <div className="grid grid-cols-4 gap-1.5">
            <button
              type="button"
              onClick={onRetryCamera}
              className="p-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[9.5px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
            >
              <Video className="w-3.5 h-3.5 text-[#9A7214]" />
              <span className="truncate w-full text-center">
                {usingHardwareCamera ? 'Restart Cam' : 'Start Cam'}
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleHdProfile}
              className="p-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[9.5px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5 text-[#9A7214]" />
              <span>{hdProfile === '1080p' ? '1080p HD' : '720p HD'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleHostCamera}
              className="p-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[9.5px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
            >
              {hostCameraOn ? (
                <Video className="w-3.5 h-3.5 text-[#9A7214]" />
              ) : (
                <VideoOff className="w-3.5 h-3.5 text-rose-600" />
              )}
              <span>{hostCameraOn ? 'Cam Live' : 'Cam Off'}</span>
            </button>

            <button
              type="button"
              onClick={onToggleSteadyLock}
              className="p-2 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[9.5px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
            >
              <Crosshair className="w-3.5 h-3.5 text-[#9A7214]" />
              <span>{stabilizerLocked ? '0° Lock' : '0° Open'}</span>
            </button>
          </div>

          {(isSeatMode || onOpenProfile) && (
            <div className="flex items-center gap-1.5">
              {isSeatMode && (
                <button
                  type="button"
                  onClick={onToggleAllSeatsLock}
                  className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Lock className="w-3 h-3 text-[#9A7214]" />
                  <span>{anySeatLocked ? 'Unlock All Seats' : 'Lock All Seats'}</span>
                </button>
              )}
              {onOpenProfile && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenProfile();
                  }}
                  className="flex-1 py-1.5 px-2.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[10px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <UserCheck className="w-3 h-3 text-[#9A7214]" />
                  <span>My Profile</span>
                </button>
              )}
            </div>
          )}

          <div className="rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] p-2 space-y-1">
            <div className="flex items-center justify-between text-[10px]">
              <span className="font-bold text-[#5A5852] flex items-center gap-1">
                <Wifi className="w-3 h-3 text-[#9A7214]" />
                <span>{networkTelemetry.summary}</span>
              </span>
              <span
                title={rtcDiagnostics.statusDetail}
                className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#D4AF37]/60 text-[9px] font-extrabold text-[#9A7214]"
              >
                {rtcDiagnostics.statusBadge}
              </span>
            </div>
            <div className="flex items-center gap-2 text-[9px]">
              <span className="font-bold text-[#5A5852] shrink-0">Mic Input</span>
              <div className="flex-1 h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
                <div
                  style={{ width: `${hasMicTrack && micActive ? Math.min(100, micLevel) : 0}%` }}
                  className="h-full rounded-full bg-gradient-to-r from-[#B88B1E] to-[#F6E27A] transition-all duration-100"
                />
              </div>
              <span className="font-mono-tabular font-bold text-[#060606] w-9 text-right">
                {hasMicTrack && micActive ? `${Math.round(micLevel)}%` : 'Off'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. ACTIVE VIEWERS LIST MODAL
   ============================================================================ */
interface ViewersModalProps {
  open: boolean;
  onClose: () => void;
  viewersTotal: number;
  allViewers: StudioPersonProfile[];
  onInspectViewer: (v: StudioPersonProfile) => void;
}

export const StudioViewersModal: React.FC<ViewersModalProps> = ({
  open,
  onClose,
  viewersTotal,
  allViewers,
  onInspectViewer,
}) => {
  if (!open) return null;
  const visible = allViewers.filter((v) => !v.blocked);

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[65%] flex flex-col"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto shrink-0" />
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              ACTIVE VIEWERS
            </span>
            <h3 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5 font-mono-tabular">
              Active Viewers ({viewersTotal.toLocaleString()})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Viewers"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-y-auto no-scrollbar space-y-2 flex-1">
          {visible.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-5 text-center space-y-1">
              <Users className="w-5 h-5 text-[#9A7214] mx-auto" />
              <p className="text-xs font-extrabold text-[#060606]">Waiting for Viewers</p>
              <p className="text-[11px] text-[#5A5852]">
                Share your live link so viewers can join your studio room.
              </p>
            </div>
          ) : (
            visible.map((v) => (
              <div
                key={v.id}
                className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5 flex items-center justify-between gap-2"
              >
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectViewer(v);
                  }}
                  className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-full avatar-gold-ring shrink-0">
                    <StudioAvatar
                      src={v.avatar}
                      alt={v.name}
                      fallbackLabel={v.name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#060606] truncate">{v.name}</p>
                    <p className="text-[10px] font-mono-tabular font-bold text-[#5A5852]">
                      ID: {v.userId} · <span className="text-[#9A7214]">{v.idLevel}</span>
                    </p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onInspectViewer(v);
                  }}
                  className="px-2.5 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  Profile
                </button>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. SHARE & INVITE MODAL
   ============================================================================ */
interface ShareSheetProps {
  open: boolean;
  onClose: () => void;
  currentMode: StudioModeLabel;
  roomPasscode: string;
  onChangeRoomPasscode: (val: string) => void;
  allViewers: StudioPersonProfile[];
  userUid?: string;
  invitedUids: string[];
  onToggleInviteUid: (uid: string, name: string) => void;
  onShowToast: (msg: string) => void;
}

export const StudioShareSheet: React.FC<ShareSheetProps> = ({
  open,
  onClose,
  currentMode,
  roomPasscode,
  onChangeRoomPasscode,
  allViewers,
  userUid,
  invitedUids,
  onToggleInviteUid,
  onShowToast,
}) => {
  if (!open) return null;
  const invitees = allViewers.filter((v) => v.uid !== userUid);

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              SHARE &amp; INVITE
            </span>
            <h3 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5">
              Share &amp; Invite · {currentMode}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Share"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5 space-y-2">
          <div className="flex items-center justify-between text-[10px]">
            <span className="font-extrabold text-[#9A7214] uppercase">Room Passcode &amp; Link</span>
            <span className="font-mono-tabular font-bold text-[#5A5852]">{currentMode}</span>
          </div>
          <div className="flex items-center gap-2 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] px-2.5 py-1.5">
            <KeyRound className="w-3.5 h-3.5 text-[#9A7214] shrink-0" />
            <input
              type="text"
              value={roomPasscode}
              onChange={(e) => onChangeRoomPasscode(e.target.value)}
              className="flex-1 bg-transparent text-xs font-mono-tabular font-bold text-[#060606] focus:outline-none min-w-0"
            />
            <button
              type="button"
              onClick={async () => {
                const url = `https://meei.live/room/${roomPasscode}?mode=${encodeURIComponent(
                  currentMode
                )}`;
                try {
                  await navigator.clipboard?.writeText(url);
                } catch {
                  // ignore clipboard restrictions
                }
                onShowToast(`Copied invite (${roomPasscode})`);
              }}
              className="px-2.5 py-1 rounded-lg bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
            >
              Copy Link
            </button>
          </div>
        </div>

        <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
          {invitees.length === 0 ? (
            <div className="rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-3 text-xs font-medium text-[#5A5852] text-center">
              Copy the room link or passcode above to invite friends into {currentMode}.
            </div>
          ) : (
            invitees.map((fr) => {
              const invited = invitedUids.includes(fr.uid);
              return (
                <div
                  key={fr.uid}
                  className="rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <StudioAvatar
                      src={fr.avatar}
                      alt={fr.name}
                      fallbackLabel={fr.name}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#060606] truncate">{fr.name}</p>
                      <p className="text-[9px] font-mono-tabular text-[#5A5852]">ID: {fr.userId}</p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onToggleInviteUid(fr.uid, fr.name)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 transition cursor-pointer ${
                      invited
                        ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#9A7214]'
                        : 'bg-[#060606] text-[#F6E27A]'
                    }`}
                  >
                    {invited ? 'Invited ✓' : 'Invite'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   4. PK CHALLENGE & CONFIGURATION SHEET
   ============================================================================ */
interface PkConnectModalProps {
  open: boolean;
  onClose: () => void;
  pkConnectTab: '1v1' | 'multi';
  onChangeTab: (tab: '1v1' | 'multi') => void;
  pk1v1Variant: 'normal_1v1' | 'official_1v1' | 'punishment_pk';
  onChange1v1Variant: (v: 'normal_1v1' | 'official_1v1' | 'punishment_pk') => void;
  pkHostCount: MultiPkHostCount;
  onChangeHostCount: (c: MultiPkHostCount) => void;
  pkMinutes: 3 | 5 | 10 | 15;
  onChangeMinutes: (m: 3 | 5 | 10 | 15) => void;
  pkTargetInput: string;
  onChangeTargetInput: (v: string) => void;
  pkTargetNameInput: string;
  onChangeTargetNameInput: (v: string) => void;
  onSubmitCustomInvite: (e: React.FormEvent) => void;
  sendingPkInvite: boolean;
  outgoingWaitingPk: OutgoingWaitingPk | null;
  pkInvites: PkInviteRecord[];
  userUid?: string;
  onAcceptInvite: (inv: PkInviteRecord) => void;
  onDeclineInvite: (inv: PkInviteRecord) => void;
  pkCandidates: PkCandidateHost[];
  currentMode: StudioModeLabel;
  pkParticipants: PkParticipant[];
  onSendPkRequest: (cand: PkCandidateHost, mode: '1v1' | 'multi') => void;
  pkRunning?: boolean;
  leftScore?: number;
  rightScore?: number;
  onTogglePkRunning?: () => void;
  onRematchPk?: () => void;
  onEndPkBattle?: () => void;
}

export const StudioPkConnectModal: React.FC<PkConnectModalProps> = ({
  open,
  onClose,
  pkConnectTab,
  onChangeTab,
  pk1v1Variant,
  onChange1v1Variant,
  pkHostCount,
  onChangeHostCount,
  pkMinutes,
  onChangeMinutes,
  pkTargetInput,
  onChangeTargetInput,
  pkTargetNameInput,
  onChangeTargetNameInput,
  onSubmitCustomInvite,
  sendingPkInvite,
  outgoingWaitingPk,
  pkInvites,
  userUid,
  onAcceptInvite,
  onDeclineInvite,
  pkCandidates,
  currentMode,
  pkParticipants,
  onSendPkRequest,
  pkRunning = false,
  leftScore = 0,
  rightScore = 0,
  onTogglePkRunning,
  onRematchPk,
  onEndPkBattle,
}) => {
  if (!open) return null;
  const pendingInvites = pkInvites.filter((i) => i.status === 'pending');
  const isPkActive = currentMode === '1V1 PK' || currentMode === 'Multi PK';

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[84%] flex flex-col"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto shrink-0" />
        <div className="flex items-start justify-between gap-2 shrink-0">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              PK CHALLENGE · LIVE HOSTS
            </span>
            <h3 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5">
              Fire &amp; Bijli Battle Setup
            </h3>
            <p className="text-[11px] font-medium text-[#5A5852]">
              PK begins as soon as the invited live host accepts.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PK Modal"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {isPkActive && (
          <div className="rounded-2xl bg-[#060606] border border-[#D4AF37] p-2.5 flex items-center justify-between gap-2 text-white shrink-0">
            <div className="min-w-0">
              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                ACTIVE {currentMode}
              </p>
              <p className="text-xs font-mono-tabular font-extrabold">
                Left {leftScore.toLocaleString()} vs Right {rightScore.toLocaleString()}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {onTogglePkRunning && (
                <button
                  type="button"
                  onClick={onTogglePkRunning}
                  className="px-2.5 py-1.5 rounded-xl bg-[#F6E27A] text-[#060606] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  {pkRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                  <span>{pkRunning ? 'Pause' : 'Resume'}</span>
                </button>
              )}
              {onRematchPk && (
                <button
                  type="button"
                  onClick={() => {
                    onRematchPk();
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-white/15 text-[#F6E27A] text-[10px] font-extrabold cursor-pointer"
                >
                  Rematch
                </button>
              )}
              {onEndPkBattle && (
                <button
                  type="button"
                  onClick={() => {
                    onEndPkBattle();
                    onClose();
                  }}
                  className="px-2.5 py-1.5 rounded-xl bg-rose-600 text-white text-[10px] font-extrabold cursor-pointer"
                >
                  End PK
                </button>
              )}
            </div>
          </div>
        )}

        {/* 1V1 vs Multi-PK Mode Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] shrink-0">
          <button
            type="button"
            onClick={() => onChangeTab('1v1')}
            className={`min-h-[38px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              pkConnectTab === '1v1'
                ? 'bg-[#060606] text-[#F6E27A]'
                : 'text-[#5A5852] hover:text-[#060606]'
            }`}
          >
            <Swords className="w-3.5 h-3.5" />
            <span>1V1 PK</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('multi')}
            className={`min-h-[38px] rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition ${
              pkConnectTab === 'multi'
                ? 'bg-[#060606] text-[#F6E27A]'
                : 'text-[#5A5852] hover:text-[#060606]'
            }`}
          >
            <Users className="w-3.5 h-3.5" />
            <span>Multi PK ({pkHostCount} Hosts)</span>
          </button>
        </div>

        {/* Format & Timer Controls */}
        <div className="flex items-center justify-between gap-2 flex-wrap shrink-0">
          {pkConnectTab === '1v1' ? (
            <div className="flex items-center gap-1">
              {(
                [
                  { id: 'normal_1v1', label: 'Normal' },
                  { id: 'official_1v1', label: 'Official' },
                  { id: 'punishment_pk', label: 'Punish' },
                ] as const
              ).map((v) => (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onChange1v1Variant(v.id)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold border cursor-pointer ${
                    pk1v1Variant === v.id
                      ? 'bg-[#060606] border-[#060606] text-[#F6E27A]'
                      : 'bg-[#F8F7F4] border-[#ECEAE4] text-[#5A5852]'
                  }`}
                >
                  {v.label}
                </button>
              ))}
            </div>
          ) : (
            <div className="flex items-center gap-1">
              {([4, 6] as MultiPkHostCount[]).map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onChangeHostCount(c)}
                  className={`px-2.5 py-1 rounded-xl text-[10px] font-mono-tabular font-extrabold border cursor-pointer ${
                    pkHostCount === c
                      ? 'bg-[#060606] border-[#060606] text-[#F6E27A]'
                      : 'bg-[#F8F7F4] border-[#ECEAE4] text-[#5A5852]'
                  }`}
                >
                  {c} Hosts
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center gap-1">
            <Timer className="w-3.5 h-3.5 text-[#9A7214]" />
            {([3, 5, 10, 15] as const).map((mins) => (
              <button
                key={mins}
                type="button"
                onClick={() => onChangeMinutes(mins)}
                className={`px-2 py-1 rounded-lg text-[10px] font-mono-tabular font-extrabold border cursor-pointer ${
                  pkMinutes === mins
                    ? 'bg-[#F6E27A] border-[#D4AF37] text-[#060606]'
                    : 'bg-[#F8F7F4] border-[#ECEAE4] text-[#5A5852]'
                }`}
              >
                {String(mins).padStart(2, '0')}:00
              </button>
            ))}
          </div>
        </div>

        {/* Invite by ID / UID */}
        <form onSubmit={onSubmitCustomInvite} className="flex items-center gap-1.5 shrink-0">
          <input
            type="text"
            value={pkTargetInput}
            onChange={(e) => onChangeTargetInput(e.target.value)}
            placeholder="Host MEEi ID or UID..."
            className="flex-1 h-9 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] focus:border-[#D4AF37] px-2.5 text-xs font-semibold text-[#060606] placeholder-[#5A5852] focus:outline-none min-w-0"
          />
          <input
            type="text"
            value={pkTargetNameInput}
            onChange={(e) => onChangeTargetNameInput(e.target.value)}
            placeholder="Name (opt)"
            className="w-24 h-9 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] focus:border-[#D4AF37] px-2 text-xs font-semibold text-[#060606] placeholder-[#5A5852] focus:outline-none shrink-0"
          />
          <button
            type="submit"
            disabled={sendingPkInvite || Boolean(outgoingWaitingPk)}
            className="h-9 px-3 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
          >
            {sendingPkInvite ? 'Sending...' : 'Invite'}
          </button>
        </form>

        {/* Pending Invites */}
        {pendingInvites.length > 0 && (
          <div className="space-y-1.5 shrink-0">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
              Pending PK Requests
            </p>
            {pendingInvites.slice(0, 3).map((inv) => {
              const isIncoming = inv.toUid === userUid;
              return (
                <div
                  key={inv.inviteId}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#D4AF37] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#060606] truncate">
                      {isIncoming ? `From ${inv.fromName}` : `To ${inv.toName}`}
                    </p>
                    <p className="text-[10px] text-[#5A5852] font-mono-tabular">
                      {inv.pkMode === 'multi_pk' ? 'Multi PK' : '1V1 PK'} · {String(inv.durationMin).padStart(2, '0')}:00
                    </p>
                  </div>
                  {isIncoming ? (
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onDeclineInvite(inv)}
                        className="px-2.5 py-1 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] text-[#5A5852] text-[10px] font-bold cursor-pointer"
                      >
                        Decline
                      </button>
                      <button
                        type="button"
                        onClick={() => onAcceptInvite(inv)}
                        className="px-3 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold cursor-pointer"
                      >
                        Accept
                      </button>
                    </div>
                  ) : (
                    <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF] border border-[#D4AF37] text-[#9A7214] text-[9px] font-extrabold">
                      Waiting...
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Active Live Hosts List */}
        <div className="flex-1 overflow-y-auto no-scrollbar space-y-2">
          <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5A5852]">
            Live Hosts Available ({pkCandidates.length})
          </p>
          {pkCandidates.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-5 text-center space-y-1">
              <Radio className="w-5 h-5 text-[#9A7214] mx-auto" />
              <p className="text-xs font-extrabold text-[#060606]">No Other Live Hosts Right Now</p>
              <p className="text-[11px] text-[#5A5852]">
                Enter a live creator&apos;s MEEi ID or UID above to send a PK request.
              </p>
            </div>
          ) : (
            pkCandidates.map((cand) => {
              const alreadyInPk =
                (currentMode === '1V1 PK' || currentMode === 'Multi PK') &&
                pkParticipants.some((p) => p.uid === cand.uid && p.joined);
              const isWaitingThisHost = outgoingWaitingPk?.hostUid === cand.uid;
              return (
                <div
                  key={cand.uid}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className="w-9 h-9 rounded-full avatar-gold-ring shrink-0">
                      <StudioAvatar
                        src={cand.avatar}
                        alt={cand.name}
                        fallbackLabel={cand.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <p className="text-xs font-extrabold text-[#060606] truncate">{cand.name}</p>
                        {cand.isLiveNow && (
                          <span className="px-1.5 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] text-[8px] font-extrabold">
                            LIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[10px] text-[#5A5852] truncate font-mono-tabular">
                        ID: {cand.publicId} · {cand.roomTitle}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={sendingPkInvite || alreadyInPk || Boolean(outgoingWaitingPk)}
                    onClick={() => onSendPkRequest(cand, pkConnectTab)}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-extrabold shrink-0 cursor-pointer disabled:opacity-60 ${
                      alreadyInPk
                        ? 'bg-[#FFFFFF] border border-[#D4AF37] text-[#9A7214]'
                        : isWaitingThisHost
                        ? 'bg-[#F6E27A] text-[#060606]'
                        : 'bg-[#060606] text-[#F6E27A]'
                    }`}
                  >
                    {alreadyInPk ? 'In PK' : isWaitingThisHost ? 'Waiting...' : 'Send PK'}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   5. SEAT CONTROLS SHEET (Audio & Private Rooms)
   ============================================================================ */
interface SeatControlsSheetProps {
  selectedSeatIdx: number | null;
  seatSlots: RoomSeatSlot[];
  remoteSeats: LiveRoomSeatRecord[] | null;
  currentRoomId: string;
  isHostOwner: boolean;
  userUid?: string;
  effectiveName: string;
  effectiveAvatar: string;
  hostProfile: StudioPersonProfile;
  onClose: () => void;
  onMutateLocalSeat: (updater: (prev: RoomSeatSlot[]) => RoomSeatSlot[]) => void;
  onInspectUser: (u: StudioPersonProfile) => void;
  onShowToast: (msg: string) => void;
}

export const StudioSeatControlsSheet: React.FC<SeatControlsSheetProps> = ({
  selectedSeatIdx,
  seatSlots,
  remoteSeats,
  currentRoomId,
  isHostOwner,
  userUid,
  effectiveName,
  effectiveAvatar,
  hostProfile,
  onClose,
  onMutateLocalSeat,
  onInspectUser,
  onShowToast,
}) => {
  if (selectedSeatIdx === null || !seatSlots[selectedSeatIdx]) return null;
  const seat = seatSlots[selectedSeatIdx];

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto" />
        <div className="flex items-center justify-between gap-2">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              SEAT CONTROLS
            </span>
            <h3 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5">
              {seat.guest ? `Seat ${selectedSeatIdx + 1} · ${seat.guest.name}` : `Seat ${selectedSeatIdx + 1}`}
            </h3>
            <p className="text-[11px] font-medium text-[#5A5852]">
              {seat.guest
                ? `ID: ${seat.guest.userId} · ${seat.guest.idLevel}`
                : seat.locked
                ? 'Locked seat'
                : 'Available seat'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Seat Controls"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        {seat.guest ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={async () => {
                const nextMic = Boolean(seat.guest?.muted || !seat.micOn);
                if (currentRoomId && remoteSeats?.[selectedSeatIdx]) {
                  await toggleRoomSeatMicRemote({
                    roomId: currentRoomId,
                    seat: remoteSeats[selectedSeatIdx],
                    micOn: nextMic,
                  }).catch(() => {});
                } else {
                  onMutateLocalSeat((prev) =>
                    prev.map((s) =>
                      s.index === selectedSeatIdx && s.guest
                        ? { ...s, micOn: nextMic, guest: { ...s.guest, muted: !nextMic } }
                        : s
                    )
                  );
                }
                onShowToast(nextMic ? `Unmuted ${seat.guest?.name}` : `Muted ${seat.guest?.name}`);
                onClose();
              }}
              className="py-2 px-3 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] text-[#060606] text-xs font-extrabold cursor-pointer"
            >
              {seat.guest.muted ? 'Unmute Guest' : 'Mute Guest'}
            </button>

            <button
              type="button"
              onClick={async () => {
                const nm = seat.guest?.name || 'Guest';
                if (currentRoomId && remoteSeats?.[selectedSeatIdx]) {
                  await vacateRoomSeatRemote({
                    roomId: currentRoomId,
                    seat: remoteSeats[selectedSeatIdx],
                  }).catch(() => {});
                } else {
                  onMutateLocalSeat((prev) =>
                    prev.map((s) => (s.index === selectedSeatIdx ? { ...s, guest: null } : s))
                  );
                }
                onShowToast(`Kicked out ${nm}`);
                onClose();
              }}
              className="py-2 px-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-extrabold cursor-pointer"
            >
              {seat.guest.uid === userUid ? 'Leave Seat' : 'Kickout Guest'}
            </button>

            <button
              type="button"
              onClick={() => {
                const g = seat.guest;
                onClose();
                if (g) onInspectUser(g);
              }}
              className="col-span-2 py-2 px-3 rounded-xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold cursor-pointer"
            >
              View Profile
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            {isHostOwner && (
              <button
                type="button"
                onClick={async () => {
                  const nextLock = !seat.locked;
                  if (currentRoomId && remoteSeats?.[selectedSeatIdx]) {
                    await toggleRoomSeatLockRemote({
                      roomId: currentRoomId,
                      seat: remoteSeats[selectedSeatIdx],
                      locked: nextLock,
                    }).catch(() => {});
                  } else {
                    onMutateLocalSeat((prev) =>
                      prev.map((s) =>
                        s.index === selectedSeatIdx ? { ...s, locked: nextLock } : s
                      )
                    );
                  }
                  onShowToast(
                    nextLock
                      ? `Locked Seat ${selectedSeatIdx + 1}`
                      : `Unlocked Seat ${selectedSeatIdx + 1}`
                  );
                  onClose();
                }}
                className="py-2 px-3 rounded-xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {seat.locked ? (
                  <>
                    <Unlock className="w-3.5 h-3.5" />
                    <span>Unlock Seat</span>
                  </>
                ) : (
                  <>
                    <Lock className="w-3.5 h-3.5" />
                    <span>Lock Seat</span>
                  </>
                )}
              </button>
            )}

            <button
              type="button"
              disabled={seat.locked}
              onClick={async () => {
                const idx = selectedSeatIdx;
                if (!userUid) {
                  onShowToast('Sign in required to claim seat');
                  return;
                }
                if (currentRoomId && remoteSeats?.[idx]) {
                  await claimRoomSeatRemote({
                    roomId: currentRoomId,
                    seat: remoteSeats[idx],
                    uid: userUid,
                    displayName: effectiveName,
                    avatar: effectiveAvatar,
                  }).catch(() => {});
                } else {
                  onMutateLocalSeat((prev) =>
                    prev.map((s) => (s.index === idx ? { ...s, guest: hostProfile } : s))
                  );
                }
                onShowToast(`Joined Seat ${idx + 1}`);
                onClose();
              }}
              className={`${
                isHostOwner ? '' : 'col-span-2'
              } py-2 px-3 rounded-xl text-xs font-extrabold cursor-pointer ${
                seat.locked
                  ? 'bg-[#ECEAE4] text-[#5A5852] cursor-not-allowed'
                  : 'bg-[#F8F7F4] border border-[#D4AF37] text-[#060606]'
              }`}
            >
              Join Seat
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

/* ============================================================================
   6. HALF-SCREEN USER PROFILE SHEET + MANAGE (KICKOUT, MUTE, BLOCK, MAKE ADMIN)
   ============================================================================ */
interface UserInspectSheetProps {
  inspectedUser: StudioPersonProfile | null;
  onClose: () => void;
  manageModOpen: boolean;
  onToggleManageMod: () => void;
  onApplyModeration: (action: 'Kickout' | 'Mute' | 'Block' | 'Make Admin') => void;
  isFollowed: boolean;
  onToggleFollow: (uid: string, name: string) => void;
  onOpenProfile?: () => void;
  directMsgInput: string;
  onChangeDirectMsgInput: (val: string) => void;
  onSendDirectMsg: (e: React.FormEvent) => void;
}

export const StudioUserInspectSheet: React.FC<UserInspectSheetProps> = ({
  inspectedUser,
  onClose,
  manageModOpen,
  onToggleManageMod,
  onApplyModeration,
  isFollowed,
  onToggleFollow,
  onOpenProfile,
  directMsgInput,
  onChangeDirectMsgInput,
  onSendDirectMsg,
}) => {
  if (!inspectedUser) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/45 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto" />

        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-14 h-14 rounded-full avatar-gold-ring shrink-0">
              <StudioAvatar
                src={inspectedUser.avatar}
                alt={inspectedUser.name}
                fallbackLabel={inspectedUser.name}
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <h3 className="text-sm font-extrabold text-[#060606] display-tight truncate">
                  {inspectedUser.name}
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-mono-tabular font-extrabold text-[#9A7214]">
                  {inspectedUser.idLevel}
                </span>
                {(inspectedUser.admin || inspectedUser.muted || inspectedUser.blocked) && (
                  <span className="px-2 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] text-[9px] font-extrabold uppercase">
                    {[
                      inspectedUser.admin ? 'ADMIN' : '',
                      inspectedUser.muted ? 'MUTED' : '',
                      inspectedUser.blocked ? 'BLOCKED' : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                )}
              </div>
              <p className="text-[11px] font-mono-tabular font-bold text-[#5A5852] truncate mt-0.5">
                ID: {inspectedUser.userId}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onToggleManageMod}
              className="px-3 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#D4AF37] text-[#060606] text-[11px] font-extrabold transition cursor-pointer"
            >
              Manage
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Profile"
              className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {manageModOpen && (
          <div className="rounded-2xl bg-[#F8F7F4] border border-[#D4AF37]/80 p-2.5 space-y-2">
            <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
              Moderation Actions
            </p>
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() => onApplyModeration('Kickout')}
                className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#FEE2E2] border border-[#ECEAE4] text-[#B91C1C] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserX className="w-3 h-3" />
                <span>Kickout</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyModeration('Mute')}
                className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-[#060606] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <MicOff className="w-3 h-3 text-[#9A7214]" />
                <span>{inspectedUser.muted ? 'Unmute' : 'Mute'}</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyModeration('Block')}
                className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] hover:bg-[#FEE2E2] border border-[#ECEAE4] text-[#060606] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Ban className="w-3 h-3 text-[#B91C1C]" />
                <span>{inspectedUser.blocked ? 'Unblock' : 'Block'}</span>
              </button>
              <button
                type="button"
                onClick={() => onApplyModeration('Make Admin')}
                className="py-2 px-2.5 rounded-xl bg-[#060606] hover:bg-[#1B1B1B] text-[#F6E27A] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                <span>{inspectedUser.admin ? 'Remove Admin' : 'Make Admin'}</span>
              </button>
            </div>
          </div>
        )}

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => onToggleFollow(inspectedUser.uid, inspectedUser.name)}
            className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold shrink-0 transition cursor-pointer ${
              isFollowed
                ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#060606]'
                : 'bg-[#060606] text-[#F6E27A]'
            }`}
          >
            {isFollowed ? 'Following ✓' : 'Follow'}
          </button>

          {onOpenProfile && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenProfile();
              }}
              className="px-3 py-2 rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] text-[#060606] text-xs font-extrabold shrink-0 cursor-pointer"
            >
              Profile
            </button>
          )}

          <form
            onSubmit={onSendDirectMsg}
            className="flex-1 flex items-center gap-1.5 rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] focus-within:border-[#D4AF37] px-3 py-1.5 min-w-0"
          >
            <input
              type="text"
              value={directMsgInput}
              onChange={(e) => onChangeDirectMsgInput(e.target.value)}
              placeholder="Message..."
              className="flex-1 bg-transparent text-xs font-semibold text-[#060606] placeholder-[#5A5852] focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
            >
              Send
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   7. LIVE SUMMARY MODAL ('X')
   ============================================================================ */
interface SummaryModalProps {
  open: boolean;
  onClose: () => void;
  elapsedFormatted: string;
  viewersTotal: number;
  currentMode: StudioModeLabel;
  liveSessionBeans: number;
  onEndLive: () => void;
}

export const StudioSummaryModal: React.FC<SummaryModalProps> = ({
  open,
  onClose,
  elapsedFormatted,
  viewersTotal,
  currentMode,
  liveSessionBeans,
  onEndLive,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto" />
        <div className="flex items-center justify-between">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              LIVE SUMMARY
            </span>
            <h3 className="text-base font-extrabold text-[#060606] display-tight mt-1">
              Session Recap · {currentMode}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Recap"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center">
          <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5">
            <p className="text-[9px] font-extrabold uppercase text-[#5A5852]">Duration</p>
            <p className="text-xs font-mono-tabular font-extrabold text-[#060606] mt-0.5">
              {elapsedFormatted}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5">
            <p className="text-[9px] font-extrabold uppercase text-[#5A5852]">Viewers</p>
            <p className="text-xs font-mono-tabular font-extrabold text-[#060606] mt-0.5">
              {viewersTotal.toLocaleString()}
            </p>
          </div>
          <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5">
            <p className="text-[9px] font-extrabold uppercase text-[#5A5852]">Beans / EXP</p>
            <p className="text-xs font-mono-tabular font-extrabold text-[#9A7214] mt-0.5">
              {liveSessionBeans.toLocaleString()}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onClose}
            className="py-2.5 rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] text-xs font-extrabold text-[#060606] cursor-pointer"
          >
            Keep Live
          </button>
          <button
            type="button"
            onClick={onEndLive}
            className="py-2.5 rounded-2xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold cursor-pointer"
          >
            End Live
          </button>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   8. HOST HOUR RANK & VERIFIED GIFT LEDGER MODAL
   ============================================================================ */
interface HourRankModalProps {
  open: boolean;
  onClose: () => void;
  giftLedgerTab: 'room' | 'sent' | 'received';
  onChangeLedgerTab: (tab: 'room' | 'sent' | 'received') => void;
  studioGiftEvents: CreatorStudioRoomGiftEventRecord[];
  sentGiftHistory: CreatorStudioGiftTransactionRecord[];
  receivedGiftHistory: CreatorStudioGiftTransactionRecord[];
  hostName: string;
  hostAvatar: string;
  liveSessionBeans: number;
  pkCandidates: PkCandidateHost[];
  publicLiveRooms: LiveRoomRecord[];
  onOpenGiftBox: () => void;
  onQuickPkLink: (cand: PkCandidateHost) => void;
}

export const StudioHourRankModal: React.FC<HourRankModalProps> = ({
  open,
  onClose,
  giftLedgerTab,
  onChangeLedgerTab,
  studioGiftEvents,
  sentGiftHistory,
  receivedGiftHistory,
  hostName,
  hostAvatar,
  liveSessionBeans,
  pkCandidates,
  publicLiveRooms,
  onOpenGiftBox,
  onQuickPkLink,
}) => {
  if (!open) return null;

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[76%] flex flex-col"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto shrink-0" />
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-2xl bg-[#060606] text-[#F6E27A] flex items-center justify-center">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#9A7214]">
                VERIFIED STUDIO LEDGER
              </p>
              <h3 className="text-sm font-extrabold text-[#060606] display-tight">
                Live Rank &amp; Gift History
              </h3>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Ledger"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] shrink-0">
          {(
            [
              { id: 'room', label: `Room (${studioGiftEvents.length})` },
              { id: 'sent', label: `Sent (${sentGiftHistory.length})` },
              { id: 'received', label: `Received (${receivedGiftHistory.length})` },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChangeLedgerTab(t.id)}
              className={`min-h-[34px] rounded-xl text-[10.5px] font-extrabold cursor-pointer ${
                giftLedgerTab === t.id
                  ? 'bg-[#060606] text-[#F6E27A]'
                  : 'text-[#5A5852] hover:text-[#060606]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="rounded-2xl bg-[#F8F7F4] border border-[#D4AF37]/80 p-3 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-10 h-10 rounded-full avatar-gold-ring shrink-0">
              <StudioAvatar
                src={hostAvatar}
                alt={hostName}
                fallbackLabel={hostName}
                className="w-full h-full rounded-full object-cover"
              />
            </div>
            <div className="min-w-0">
              <p className="text-xs font-extrabold text-[#060606] truncate">{hostName}</p>
              <p className="text-[10.5px] font-mono-tabular font-bold text-[#9A7214]">
                {liveSessionBeans.toLocaleString()} Verified Beans
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenGiftBox();
            }}
            className="px-3 py-1.5 rounded-xl bg-[#060606] text-[#F6E27A] text-[11px] font-extrabold shrink-0 flex items-center gap-1 cursor-pointer"
          >
            <Gift className="w-3.5 h-3.5" />
            <span>Send Gift</span>
          </button>
        </div>

        <div className="overflow-y-auto no-scrollbar space-y-2 flex-1">
          {giftLedgerTab === 'room' ? (
            studioGiftEvents.length === 0 ? (
              pkCandidates.length === 0 ? (
                <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-6 text-center text-xs font-medium text-[#5A5852]">
                  No gifts sent in this session yet.
                </div>
              ) : (
                pkCandidates.slice(0, 4).map((host, i) => {
                  const roomObj = publicLiveRooms.find((r) => r.roomId === host.roomId);
                  const pool = roomObj?.giftPool || 0;
                  return (
                    <div
                      key={host.uid}
                      className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="w-6 text-xs font-mono-tabular font-extrabold text-[#9A7214]">
                          #{i + 1}
                        </span>
                        <div className="w-8 h-8 rounded-full avatar-gold-ring shrink-0">
                          <StudioAvatar
                            src={host.avatar}
                            alt={host.name}
                            fallbackLabel={host.name}
                            className="w-full h-full rounded-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#060606] truncate">{host.name}</p>
                          <p className="text-[10px] font-mono-tabular text-[#5A5852]">
                            {pool.toLocaleString()} Beans
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onQuickPkLink(host);
                        }}
                        className="px-2.5 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
                      >
                        PK Link
                      </button>
                    </div>
                  );
                })
              )
            ) : (
              [...studioGiftEvents].reverse().map((ev) => (
                <div
                  key={ev.eventId}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#060606] truncate">
                      {ev.senderName} → {ev.giftName} ×{ev.qty}
                    </p>
                    <p className="text-[10px] font-mono-tabular text-[#5A5852]">
                      {ev.diamondsSpent.toLocaleString()} 💎 · +{ev.beansEarned.toLocaleString()} Beans
                    </p>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-[#9A7214] shrink-0" />
                </div>
              ))
            )
          ) : (giftLedgerTab === 'sent' ? sentGiftHistory : receivedGiftHistory).length === 0 ? (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-6 text-center text-xs font-medium text-[#5A5852]">
              No {giftLedgerTab} Studio gift history yet.
            </div>
          ) : (
            (giftLedgerTab === 'sent' ? sentGiftHistory : receivedGiftHistory).map((tx) => (
              <div
                key={tx.txId}
                className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#060606] truncate">
                    {tx.giftName} ×{tx.qty} ·{' '}
                    {giftLedgerTab === 'sent' ? `To ${tx.hostName}` : `From ${tx.senderName}`}
                  </p>
                  <p className="text-[10px] font-mono-tabular text-[#5A5852]">
                    {tx.diamondsSpent.toLocaleString()} 💎 · +{tx.beansEarned.toLocaleString()} Beans
                  </p>
                </div>
                <span className="text-[10px] font-mono-tabular font-semibold text-[#5A5852]">
                  {new Date(tx.createdAtMs).toLocaleTimeString([], {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   9. HOST GUEST LIVE, JOIN REQUESTS & PRIVATE ACCESS GRANTS DRAWER
   ============================================================================ */
interface RequestsDrawerProps {
  open: boolean;
  isHostOwner: boolean;
  onClose: () => void;
  pendingJoinRequests: LiveRoomJoinRequestRecord[];
  accessGrants: LiveRoomAccessGrantRecord[];
  currentRoomId: string;
  activeGuest?: StudioPersonProfile | null;
  allViewers?: StudioPersonProfile[];
  hostUid?: string;
  isSeatMode?: boolean;
  onInviteGuestLive?: (viewer: StudioPersonProfile) => void;
  onEndGuestLive?: () => void;
  onRespondJoinRequest: (req: LiveRoomJoinRequestRecord, decision: 'approved' | 'rejected') => void;
  onShowToast: (msg: string) => void;
}

export const StudioRequestsDrawer: React.FC<RequestsDrawerProps> = ({
  open,
  isHostOwner,
  onClose,
  pendingJoinRequests,
  accessGrants,
  currentRoomId,
  activeGuest = null,
  allViewers = [],
  hostUid,
  isSeatMode = false,
  onInviteGuestLive,
  onEndGuestLive,
  onRespondJoinRequest,
  onShowToast,
}) => {
  if (!open || !isHostOwner) return null;
  const candidateViewers = allViewers.filter(
    (v) => !v.blocked && v.uid !== hostUid && v.uid !== activeGuest?.uid
  );

  return (
    <div
      onClick={onClose}
      className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[78%] flex flex-col"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto shrink-0" />
        <div className="flex items-center justify-between gap-2 shrink-0">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              GUEST LIVE &amp; JOIN REQUESTS
            </span>
            <h3 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5 font-mono-tabular">
              Guest Live · Requests ({pendingJoinRequests.length})
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Guest Live"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="overflow-y-auto no-scrollbar space-y-2.5 flex-1">
          {!isSeatMode && activeGuest && (
            <div className="rounded-2xl bg-[#060606] border border-[#D4AF37] px-3 py-2.5 flex items-center justify-between gap-2 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full avatar-gold-ring shrink-0">
                  <StudioAvatar
                    src={activeGuest.avatar}
                    alt={activeGuest.name}
                    fallbackLabel={activeGuest.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[9px] font-extrabold uppercase text-[#F6E27A]">
                    ACTIVE GUEST LIVE
                  </p>
                  <p className="text-xs font-extrabold truncate">{activeGuest.name}</p>
                </div>
              </div>
              {onEndGuestLive && (
                <button
                  type="button"
                  onClick={() => {
                    onEndGuestLive();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-600 text-white text-[10px] font-extrabold shrink-0 cursor-pointer"
                >
                  End Guest
                </button>
              )}
            </div>
          )}

          {pendingJoinRequests.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
                Pending Requests ({pendingJoinRequests.length})
              </p>
              {pendingJoinRequests.map((req) => (
                <div
                  key={req.id}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2.5 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-extrabold text-[#060606] truncate">
                      {req.requesterName}
                    </p>
                    <p className="text-[10px] font-mono-tabular text-[#5A5852]">
                      {req.requestKind.replace('_', ' ')} · ID: {req.requesterPublicId}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => onRespondJoinRequest(req, 'rejected')}
                      className="px-2.5 py-1.5 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-[10px] font-extrabold cursor-pointer"
                    >
                      Reject
                    </button>
                    <button
                      type="button"
                      onClick={() => onRespondJoinRequest(req, 'approved')}
                      className="px-3 py-1.5 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold cursor-pointer"
                    >
                      Approve
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {!isSeatMode && onInviteGuestLive && (
            <div className="space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#5A5852]">
                Invite Active Viewers to Guest Live ({candidateViewers.length})
              </p>
              {candidateViewers.length === 0 ? (
                <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-4 text-center text-xs font-medium text-[#5A5852]">
                  {pendingJoinRequests.length === 0
                    ? 'No active viewers or pending guest requests yet.'
                    : 'No other viewers available to invite.'}
                </div>
              ) : (
                candidateViewers.map((v) => (
                  <div
                    key={v.id}
                    className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-8 h-8 rounded-full avatar-gold-ring shrink-0">
                        <StudioAvatar
                          src={v.avatar}
                          alt={v.name}
                          fallbackLabel={v.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold text-[#060606] truncate">{v.name}</p>
                        <p className="text-[10px] font-mono-tabular text-[#5A5852]">
                          ID: {v.userId}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onInviteGuestLive(v);
                        onClose();
                      }}
                      className="px-3 py-1.5 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
                    >
                      Invite Guest
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {isSeatMode && pendingJoinRequests.length === 0 && (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-6 text-center text-xs font-medium text-[#5A5852]">
              No pending seat or private-room requests.
            </div>
          )}

          {accessGrants.length > 0 && (
            <div className="pt-2 space-y-2 border-t border-[#ECEAE4]">
              <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#9A7214]">
                Approved Private Room Guests
              </p>
              {accessGrants.map((g) => (
                <div
                  key={g.grantUid}
                  className="rounded-2xl bg-[#F8F7F4] border border-[#D4AF37]/60 px-3 py-2 flex items-center justify-between gap-2"
                >
                  <span className="text-xs font-extrabold text-[#060606] truncate">
                    {g.displayName || g.grantUid}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (!currentRoomId) return;
                      revokePrivateRoomAccess(currentRoomId, g.grantUid)
                        .then(() => onShowToast('Private room access revoked'))
                        .catch(() => {});
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#FFFFFF] border border-[#ECEAE4] text-[#B91C1C] text-[10px] font-extrabold cursor-pointer"
                  >
                    Revoke
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   10. DIAMOND WALLET & STARTER TIER POLICY SHEET
   ============================================================================ */
interface DiamondShopModalProps {
  open: boolean;
  onClose: () => void;
  effectiveDiamonds: number;
}

export const StudioDiamondShopModal: React.FC<DiamondShopModalProps> = ({
  open,
  onClose,
  effectiveDiamonds,
}) => {
  if (!open) return null;

  return (
    <div
      className="absolute inset-0 z-50 bg-black/50 backdrop-blur-[1px] flex items-end justify-center"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-3xl bg-[#FFFFFF] text-[#060606] border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
      >
        <div className="w-10 h-1 rounded-full bg-[#ECEAE4] mx-auto" />
        <div className="flex items-center justify-between">
          <div>
            <span className="px-2 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9px] font-extrabold text-[#9A7214] uppercase">
              MEEi WALLET · +18% GST
            </span>
            <h4 className="text-sm font-extrabold text-[#060606] display-tight mt-0.5">
              Balance &amp; Verified Packages
            </h4>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Wallet"
            className="w-8 h-8 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="rounded-2xl bg-[#060606] border border-[#D4AF37] px-3.5 py-2.5 flex items-center justify-between text-[#FFFDF7]">
          <span className="text-xs font-bold">Verified Diamond Balance</span>
          <span className="font-mono-tabular text-sm font-extrabold text-[#F6E27A] flex items-center gap-1.5">
            <Gem className="w-4 h-4" />
            <span>{effectiveDiamonds.toLocaleString()}</span>
          </span>
        </div>

        <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] px-3.5 py-2.5 text-[11px] leading-relaxed">
          <p className="font-extrabold text-[#060606]">Starter Tier Security Policy</p>
          <p className="text-[#5A5852] mt-0.5">
            Unverified top-ups are disabled inside Creator Studio until server-verified Razorpay/IAP
            webhooks are connected. Existing balances and the one-time 2,500 Starter Diamonds remain
            preserved.
          </p>
        </div>

        <div className="space-y-2 max-h-[38vh] overflow-y-auto no-scrollbar">
          {DIAMOND_PACKS.map((pack) => {
            const gst = calculateWithGst(pack.baseInr);
            const coins = pack.diamonds + pack.bonusDiamonds;
            return (
              <div
                key={pack.id}
                className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-2.5 flex items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="text-xs font-extrabold text-[#060606] font-mono-tabular">
                    💎 {coins.toLocaleString()} · {pack.label}
                  </div>
                  <p className="text-[10px] text-[#5A5852] font-mono-tabular mt-0.5">
                    Service ₹{gst.baseAmount.toLocaleString('en-IN')} + 18% GST ₹
                    {gst.gstAmount.toLocaleString('en-IN')} (Total ₹
                    {gst.totalAmount.toLocaleString('en-IN')})
                  </p>
                </div>
                <button
                  type="button"
                  disabled
                  title="Server billing webhook required"
                  className="px-2.5 py-1.5 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] text-[#5A5852] text-[10px] font-bold shrink-0 cursor-not-allowed"
                >
                  Billing Req
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
