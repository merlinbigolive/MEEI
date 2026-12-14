export type StudioScreenId =
  | 'live_setup'
  | 'creator_live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

export type StudioModeLabel = 'Live' | '1V1 PK' | 'Multi PK' | 'Audio Room' | 'Private Room';
export type SeatCountOption = 6 | 9 | 12;
export type MultiPkHostCount = 4 | 6;
export type PkDurationOption = 3 | 5 | 10 | 15;

export interface FilterKitPreset {
  id: string;
  name: string;
  swatch: string;
  smooth: number;
  bright: number;
  contrast: number;
  warm: number;
  clarity: number;
  vignette: number;
  mono: boolean;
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
  pkMode: '1v1' | 'multi';
  durationMin: PkDurationOption;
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
}

export const STUDIO_FILTER_PRESETS: FilterKitPreset[] = [
  { id: 'original', name: 'Original', swatch: '#FFFFFF', smooth: 0, bright: 102, contrast: 103, warm: 2, clarity: 25, vignette: 0, mono: false },
  { id: 'silk-skin', name: 'Silk Skin', swatch: '#FFE8DC', smooth: 0, bright: 109, contrast: 101, warm: 8, clarity: 22, vignette: 8, mono: false },
  { id: 'porcelain-glow', name: 'Porcelain', swatch: '#FFF5F0', smooth: 0, bright: 114, contrast: 99, warm: 2, clarity: 24, vignette: 6, mono: false },
  { id: 'golden-luxe', name: 'Golden Luxe', swatch: '#F6E27A', smooth: 0, bright: 107, contrast: 108, warm: 26, clarity: 32, vignette: 18, mono: false },
  { id: 'rose-dew', name: 'Rose Dew', swatch: '#FADADD', smooth: 0, bright: 110, contrast: 102, warm: 16, clarity: 24, vignette: 10, mono: false },
  { id: 'peach-velvet', name: 'Peach Glow', swatch: '#FFD1B3', smooth: 0, bright: 108, contrast: 103, warm: 20, clarity: 20, vignette: 10, mono: false },
  { id: 'honey-amber', name: 'Honey Amber', swatch: '#F4B860', smooth: 0, bright: 105, contrast: 110, warm: 30, clarity: 28, vignette: 16, mono: false },
  { id: 'champagne', name: 'Champagne', swatch: '#F3E5AB', smooth: 0, bright: 111, contrast: 104, warm: 14, clarity: 26, vignette: 12, mono: false },
  { id: 'studio-crisp', name: 'Studio Crisp', swatch: '#E2E8F0', smooth: 0, bright: 104, contrast: 116, warm: 4, clarity: 64, vignette: 14, mono: false },
  { id: 'diamond-cool', name: 'Diamond Cool', swatch: '#CBEAFE', smooth: 0, bright: 108, contrast: 109, warm: -14, clarity: 42, vignette: 10, mono: false },
  { id: 'seoul-pastel', name: 'Seoul Glow', swatch: '#FCE7F3', smooth: 0, bright: 115, contrast: 96, warm: 6, clarity: 18, vignette: 8, mono: false },
  { id: 'coral-pop', name: 'Coral Pop', swatch: '#FCA5A5', smooth: 0, bright: 106, contrast: 108, warm: 22, clarity: 30, vignette: 10, mono: false },
  { id: 'sunset-bronze', name: 'Sunset', swatch: '#FB923C', smooth: 0, bright: 103, contrast: 112, warm: 34, clarity: 30, vignette: 20, mono: false },
  { id: 'midnight-glam', name: 'Midnight', swatch: '#334155', smooth: 0, bright: 98, contrast: 122, warm: -6, clarity: 50, vignette: 26, mono: false },
  { id: 'emerald-fresh', name: 'Fresh Day', swatch: '#A7F3D0', smooth: 0, bright: 109, contrast: 105, warm: -8, clarity: 36, vignette: 8, mono: false },
  { id: 'lavender-mist', name: 'Lavender', swatch: '#DDD6FE', smooth: 0, bright: 107, contrast: 104, warm: -18, clarity: 25, vignette: 12, mono: false },
  { id: 'vintage-film', name: 'Vintage', swatch: '#D6B88D', smooth: 0, bright: 102, contrast: 112, warm: 28, clarity: 28, vignette: 24, mono: false },
  { id: 'monochrome-gold', name: 'Mono Gold', swatch: '#9CA3AF', smooth: 0, bright: 106, contrast: 120, warm: 18, clarity: 52, vignette: 24, mono: true },
];

export const STUDIO_SMALL_EMOJIS = [
  '😀', '😂', '🥰', '😍', '🤩', '😎', '🥳', '😘',
  '❤️', '💛', '💖', '🔥', '✨', '👏', '🙌', '🫶',
  '💎', '👑', '🌹', '🎶', '🌟', '🎉', '🦋', '🥂',
];

export const STUDIO_BIG_EMOJIS = [
  { id: 'be-1', emoji: '🔥', label: 'Fire' },
  { id: 'be-2', emoji: '⚡', label: 'Bijli' },
  { id: 'be-3', emoji: '👑', label: 'Crown' },
  { id: 'be-4', emoji: '🌟', label: 'Spark' },
  { id: 'be-5', emoji: '❤️', label: 'Love' },
  { id: 'be-6', emoji: '💎', label: 'Diamond' },
  { id: 'be-7', emoji: '🌹', label: 'Rose' },
  { id: 'be-8', emoji: '🎉', label: 'Party' },
];
