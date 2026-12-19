export type StudioScreenId =
  | 'live_setup'
  | 'creator_live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

export type UnifiedFlowScreen = 'prelive' | 'creator' | 'viewer';

export type StudioModeLabel = 'Live' | '1V1 PK' | 'Multi PK' | 'Audio Room' | 'Private Room';
export type SeatCountOption = 6 | 9 | 12;
export type MultiPkHostCount = 4 | 6;
export type PkDurationOption = 3 | 5 | 10 | 15 | 30;

export interface BeautyPresetOption {
  id: string;
  label: string;
  brightness: number;
  contrast: number;
  vibrance: number;
}

export interface FaceFilterPreset {
  id: string;
  label: string;
  css: string;
}

export interface StudioPersonProfile {
  id: string;
  uid: string;
  name: string;
  userId: string;
  idLevel: string;
  avatar: string;
  muted?: boolean;
  blocked?: boolean;
  admin?: boolean;
}

export interface PkParticipant {
  id: string;
  uid: string;
  side: 'left' | 'right';
  isCaptain?: boolean;
  slotLabel: string;
  name: string;
  userId: string;
  idLevel: string;
  streak?: number;
  score: number;
  muted: boolean;
  joined: boolean;
  photo: string;
  avatar: string;
}

export interface RoomSeatSlot {
  index: number;
  isHost: boolean;
  locked: boolean;
  micOn: boolean;
  guest: StudioPersonProfile | null;
}

export interface OutgoingWaitingPk {
  inviteId: string | null;
  hostUid: string;
  hostName: string;
  hostPublicId: string;
  hostAvatar: string;
  pkMode: '1v1' | 'official' | 'multi';
  durationMin: PkDurationOption;
  scheduledLabel?: string;
  targetSlotId?: string;
  isRealRoom: boolean;
  createdAtMs: number;
  expiresAtMs: number;
}

export interface PkCandidateHost {
  uid: string;
  name: string;
  publicId: string;
  avatar: string;
  isLiveNow: boolean;
  isRealRoom: boolean;
  roomId: string;
  roomTitle: string;
  viewerCount?: number;
}

export interface InboxMessageItem {
  id: string;
  from: 'me' | 'peer' | 'system';
  type: 'text' | 'file' | 'voice';
  text?: string;
  fileName?: string;
  url?: string;
  audioDataUrl?: string;
  isImage?: boolean;
  durationSec?: number;
  bars?: number[];
  seed?: number;
  time: string;
  viewOnce?: boolean;
  opened?: boolean;
}

export interface InboxThreadItem {
  id: string;
  uid: string;
  name: string;
  handle: string;
  avatar: string;
  unread: number;
  isReal?: boolean;
  realThreadId?: string;
  online?: boolean;
  lastTime?: string;
  messages: InboxMessageItem[];
}

export interface StudioMusicTrack {
  id: string;
  title: string;
  tag: string;
  url: string;
  freq: number;
}

export const STUDIO_CATEGORIES = ['Music', 'Talk & Chill', 'Talent', 'Gaming', 'Vibes'] as const;

export const STUDIO_BEAUTY_PRESETS: BeautyPresetOption[] = [
  { id: 'bright', label: 'Clear Bright', brightness: 114, contrast: 108, vibrance: 108 },
  { id: 'daylight', label: 'Daylight', brightness: 117, contrast: 106, vibrance: 105 },
  { id: 'pop', label: 'Studio Pop', brightness: 112, contrast: 112, vibrance: 110 },
  { id: 'neutral', label: 'Neutral', brightness: 108, contrast: 105, vibrance: 100 },
];

export const STUDIO_FACE_FILTERS: FaceFilterPreset[] = [
  { id: 'clear-bright', label: 'Clear Bright', css: 'brightness(1.04) contrast(1.04) saturate(1.05)' },
  { id: 'natural', label: 'Natural Glow', css: 'brightness(1.02) contrast(1.02) saturate(1.03)' },
  { id: 'neon', label: 'Neon Violet', css: 'brightness(1.03) contrast(1.05) saturate(1.12) hue-rotate(-6deg)' },
  { id: 'rose', label: 'Rose Velvet', css: 'brightness(1.04) contrast(1.03) saturate(1.08) sepia(0.06)' },
  { id: 'crystal', label: 'Crystal HD', css: 'brightness(1.05) contrast(1.06) saturate(1.04)' },
  { id: 'golden', label: 'Golden Hour', css: 'brightness(1.04) contrast(1.04) saturate(1.08) sepia(0.10)' },
];

export const STUDIO_QUICK_EMOJIS = [
  '😊', '😂', '❤️', '🔥', '👏', '😍', '🥰', '✨', '🎵', '🙌',
  '💯', '🎉', '😎', '😘', '🤩', '💜', '🌸', '🎶', '💖', '🫶',
];

export const VIEWER_QUALITY_PRESETS = [
  { id: '1080p', label: 'HD 1080p', desc: 'Ultra crisp · 4.5 Mbps', filterCss: 'brightness(1.03) contrast(1.04) saturate(1.05)' },
  { id: '720p', label: 'HD 720p', desc: 'Smooth stream · 2.4 Mbps', filterCss: 'brightness(1.01) contrast(1.01) saturate(1.02)' },
  { id: '480p', label: 'SD 480p', desc: 'Data saver · 1.1 Mbps', filterCss: 'brightness(0.99) contrast(0.98) saturate(0.96)' },
  { id: 'auto', label: 'Auto HD', desc: 'Adapts to network speed', filterCss: 'brightness(1.02) contrast(1.02) saturate(1.04)' },
] as const;

export const STREAM_REPORT_REASONS = [
  'Spam or Misleading',
  'Harassment or Bullying',
  'Inappropriate Content',
  'Copyright or Audio',
] as const;

export function createStudioBackdropDataUrl(mode: 'user' | 'environment'): string {
  if (typeof document === 'undefined') return '';
  const c = document.createElement('canvas');
  c.width = 720;
  c.height = 1280;
  const ctx = c.getContext('2d');
  if (!ctx) return '';
  const bg = ctx.createLinearGradient(0, 0, 720, 1280);
  if (mode === 'environment') {
    bg.addColorStop(0, '#2B1B12');
    bg.addColorStop(0.5, '#1C120C');
    bg.addColorStop(1, '#120B07');
  } else {
    bg.addColorStop(0, '#281910');
    bg.addColorStop(0.55, '#19100A');
    bg.addColorStop(1, '#120B07');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 720, 1280);

  const glow = ctx.createRadialGradient(360, 480, 40, 360, 480, 420);
  glow.addColorStop(0, 'rgba(246, 211, 101, 0.16)');
  glow.addColorStop(0.55, 'rgba(212, 175, 55, 0.12)');
  glow.addColorStop(1, 'rgba(18, 11, 7, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 720, 1280);
  return c.toDataURL('image/png');
}
