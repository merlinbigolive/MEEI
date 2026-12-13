import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Ban,
  Camera,
  ChevronLeft,
  Copy,
  Crosshair,
  Crown,
  Flame,
  Gem,
  Gift,
  KeyRound,
  Lock,
  Megaphone,
  Menu,
  Mic,
  MicOff,
  Pause,
  Play,
  Plus,
  Radio,
  RotateCw,
  Send,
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
  Wand2,
  X,
  Zap,
} from 'lucide-react';
import {
  boostPkInviteScore,
  CreatorStudioMode,
  getDefaultUserPrivacySettings,
  getMeeiPublicId,
  hashPrivateRoomCode,
  LiveRoomMessageRecord,
  LiveRoomRecord,
  OWN_COUNTRY_CODE,
  PkInviteMode,
  PkInviteRecord,
  respondPkInvite,
  SaMarqueeConfig,
  SaModerationRecord,
  sendLiveRoomMessage,
  sendPkInvite,
  sendVirtualGiftTransaction,
  startLiveRoomSession,
  subscribeToLiveRoomMessages,
  subscribeToRoomGiftEvents,
  subscribeToUserPkInvites,
  updateLiveRoomSession,
} from '../firebase';
import { DIAMOND_PACKS, calculateWithGst } from '../utils/pricing';
import { THEME_PRESETS } from '../data/defaults';
import {
  CreatorTheme,
  RoomGiftEventRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftRecord,
} from '../types/creator';
import { BigScreenGiftOverlay } from './BigScreenGiftOverlay';
import { LiveGiftBox } from './LiveGiftBox';
import { ResilientImage } from './ResilientImage';

export type StudioScreenId =
  | 'live_setup'
  | 'creator_live'
  | 'pk_1v1'
  | 'multi_pk'
  | 'punishment_pk'
  | 'audio_room'
  | 'private_room';

type StudioModeLabel = 'Live' | '1V1 PK' | 'Multi PK' | 'Audio Room' | 'Private Room';
type SeatCountOption = 6 | 9 | 12;
type MultiPkHostCount = 4 | 6;

interface MeeiCreatorStudioProps {
  user: User | null;
  profileName: string;
  profileAvatar: string;
  meeiPublicId?: string;
  initialScreen?: StudioScreenId;
  watchingRoom?: LiveRoomRecord | null;
  publicLiveRooms?: LiveRoomRecord[];
  theme?: CreatorTheme;
  isLightMode?: boolean;
  isAdmin?: boolean;
  virtualGifts?: VirtualGiftRecord[];
  userWallet?: UserWalletRecord;
  saMarquee?: SaMarqueeConfig;
  streamPopupMarquee?: SaMarqueeConfig;
  saModerations?: SaModerationRecord[];
  canAccessLive18Plus?: boolean;
  isPermanentlyUnder18?: boolean;
  userPrivacy?: UserPrivacySettings;
  followedUids?: string[];
  onUpdatePrivacy?: (next: UserPrivacySettings) => Promise<void> | void;
  onPurchaseDiamonds?: (pack: {
    id: string;
    coins: number;
    label: string;
    baseInr: number;
    gstInr: number;
    totalInr: number;
  }) => Promise<void> | void;
  onToggleFollow?: (targetUid: string, nextFollow: boolean) => void;
  onOpenProfile?: () => void;
  onOpenAdminPanel?: (tab?: 'sa_hub' | 'gift_box' | 'stealth_live' | 'ads_banners') => void;
  onSendDirectMessage?: (targetName: string, targetUid: string, text: string) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  onLiveStarted?: (room: LiveRoomRecord) => void;
  onLiveEnded?: (roomId: string) => void;
}

interface FilterKitPreset {
  id: string;
  name: string;
  smooth: number;
  bright: number;
  contrast: number;
  warm: number;
  clarity: number;
  vignette: number;
  mono: boolean;
}

interface StudioPersonProfile {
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

interface PkParticipant {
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

interface RoomSeatSlot {
  index: number;
  isHost: boolean;
  locked: boolean;
  micOn: boolean;
  guest: StudioPersonProfile | null;
}

type PkDurationOption = 3 | 5 | 10 | 15;

interface OutgoingWaitingPk {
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

const FILTER_KIT_PRESETS: FilterKitPreset[] = [
  { id: 'studio-raw', name: 'Studio Raw', smooth: 15, bright: 104, contrast: 104, warm: 4, clarity: 25, vignette: 18, mono: false },
  { id: 'silk-skin', name: 'Silk Skin', smooth: 72, bright: 108, contrast: 100, warm: 8, clarity: 18, vignette: 14, mono: false },
  { id: 'golden-luxe', name: 'Golden Luxe', smooth: 42, bright: 107, contrast: 109, warm: 28, clarity: 32, vignette: 24, mono: false },
  { id: 'porcelain-glow', name: 'Porcelain Glow', smooth: 64, bright: 115, contrast: 98, warm: 2, clarity: 22, vignette: 10, mono: false },
  { id: 'velvet-matte', name: 'Velvet Matte', smooth: 55, bright: 100, contrast: 92, warm: 6, clarity: 20, vignette: 22, mono: false },
  { id: 'crisp-cinema', name: 'Crisp Cinema', smooth: 12, bright: 103, contrast: 122, warm: 5, clarity: 78, vignette: 28, mono: false },
  { id: 'rose-dew', name: 'Rose Dew', smooth: 58, bright: 111, contrast: 102, warm: 18, clarity: 24, vignette: 16, mono: false },
  { id: 'monochrome-gold', name: 'Mono Gold', smooth: 25, bright: 106, contrast: 120, warm: 24, clarity: 55, vignette: 30, mono: true },
];

const FALLBACK_STAGE_PHOTOS = [
  'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=1080&q=85',
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=1080&q=85',
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1080&q=85',
];

const DEFAULT_AVATAR =
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80';

const INITIAL_VIEWERS: StudioPersonProfile[] = [
  {
    id: 'v-1',
    uid: 'viewer_rohan_3091841',
    name: 'Rohan Verma',
    userId: '3091841',
    idLevel: 'Lv. 19',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'v-2',
    uid: 'viewer_meera_3184922',
    name: 'Meera Nair',
    userId: '3184922',
    idLevel: 'Lv. 24',
    avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'v-3',
    uid: 'viewer_kabir_3278413',
    name: 'Kabir Sen',
    userId: '3278413',
    idLevel: 'Lv. 16',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'v-4',
    uid: 'viewer_neha_3392044',
    name: 'Neha Kapoor',
    userId: '3392044',
    idLevel: 'Lv. 27',
    avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'v-5',
    uid: 'viewer_aarav_3481925',
    name: 'Aarav Joshi',
    userId: '3481925',
    idLevel: 'Lv. 15',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
  },
  {
    id: 'v-6',
    uid: 'viewer_tara_3591026',
    name: 'Tara Malhotra',
    userId: '3591026',
    idLevel: 'Lv. 30',
    avatar: 'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
  },
];

const SMALL_EMOJI_LIST = ['😀', '😂', '🥰', '🤩', '😎', '🥳', '❤️', '💛', '🔥', '✨', '👏', '🙌', '💎', '👑', '🎶', '🌟'];
const BIG_EMOJI_LIST = [
  { id: 'be-1', emoji: '🔥', label: 'Fire' },
  { id: 'be-2', emoji: '⚡', label: 'Bijli' },
  { id: 'be-3', emoji: '👑', label: 'Crown' },
  { id: 'be-4', emoji: '🌟', label: 'Spark' },
];

const INITIAL_INVITE_FRIENDS = [
  { id: 'fr-1', uid: 'host_ananya_209411', name: 'Ananya Roy', userId: '209411', invited: false, avatar: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=160&q=80' },
  { id: 'fr-2', uid: 'viewer_kabir_3278413', name: 'Kabir Sen', userId: '3278413', invited: false, avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=160&q=80' },
  { id: 'fr-3', uid: 'viewer_meera_3184922', name: 'Meera Nair', userId: '3184922', invited: true, avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=160&q=80' },
  { id: 'fr-4', uid: 'viewer_rohan_3091841', name: 'Rohan Verma', userId: '3091841', invited: false, avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=160&q=80' },
];

function mapInitialScreenToMode(
  initialScreen?: StudioScreenId,
  watchingRoom?: LiveRoomRecord | null
): StudioModeLabel {
  if (watchingRoom) {
    if (watchingRoom.mode === 'pk_1v1' || watchingRoom.mode === 'punishment_pk') {
      return '1V1 PK';
    }
    if (watchingRoom.mode === 'multi_pk') {
      return 'Multi PK';
    }
    if (watchingRoom.mode === 'audio_room') return 'Audio Room';
    if (watchingRoom.mode === 'private_room') return 'Private Room';
    return 'Live';
  }
  if (initialScreen === 'audio_room') return 'Audio Room';
  if (initialScreen === 'private_room') return 'Private Room';
  return 'Live';
}

function mapModeToFirebaseMode(mode: StudioModeLabel): CreatorStudioMode {
  if (mode === '1V1 PK') return 'pk_1v1';
  if (mode === 'Multi PK') return 'multi_pk';
  if (mode === 'Audio Room') return 'audio_room';
  if (mode === 'Private Room') return 'private_room';
  return 'live';
}

function makeInitialSeats(): RoomSeatSlot[] {
  const arr: RoomSeatSlot[] = [];
  for (let i = 0; i < 12; i += 1) {
    if (i === 0) {
      arr.push({ index: 0, isHost: true, locked: false, micOn: true, guest: null });
    } else if (i === 1) {
      arr.push({
        index: 1,
        isHost: false,
        locked: false,
        micOn: true,
        guest: {
          id: 'sg-1',
          uid: 'viewer_meera_3184922',
          name: 'Meera',
          userId: '4128901',
          idLevel: 'Lv. 20',
          avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
        },
      });
    } else if (i === 2) {
      arr.push({
        index: 2,
        isHost: false,
        locked: false,
        micOn: true,
        guest: {
          id: 'sg-2',
          uid: 'guest_devansh_5194023',
          name: 'Devansh',
          userId: '5194023',
          idLevel: 'Lv. 22',
          avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
        },
      });
    } else {
      arr.push({ index: i, isHost: false, locked: false, micOn: true, guest: null });
    }
  }
  return arr;
}

const OrnateCrownCrest: React.FC<{ variant: 'gold' | 'crimson'; small?: boolean }> = ({
  variant,
  small = false,
}) => {
  const cMain = variant === 'gold' ? '#F6E27A' : '#38BDF8';
  const cEdge = variant === 'gold' ? '#DC2626' : '#A855F7';
  return (
    <svg
      viewBox="0 0 80 28"
      className={small ? 'w-12 h-4 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]' : 'w-20 h-6 drop-shadow-[0_2px_8px_rgba(0,0,0,0.9)]'}
      fill="none"
    >
      <path
        d="M4 8L18 16L27 5L40 16L53 5L62 16L76 8L68 25H12L4 8Z"
        fill={cMain}
        stroke={cEdge}
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="40" cy="14" r="3.4" fill="#FFFFFF" stroke={cEdge} strokeWidth="1.5" />
    </svg>
  );
};

const DragonEmblemBadge: React.FC<{ small?: boolean }> = ({ small = false }) => (
  <span
    className={`inline-flex items-center justify-center rounded-full bg-gradient-to-br from-[#0EA5E9]/85 via-[#1E3A8A]/90 to-[#060606] border border-[#F6E27A]/80 shadow-md ${
      small ? 'w-5 h-5 text-[10px]' : 'w-7 h-7 text-xs'
    }`}
  >
    🐉
  </span>
);

const WingedRankCrest: React.FC = () => (
  <svg viewBox="0 0 64 40" className="w-10 h-7 drop-shadow-[0_2px_8px_rgba(245,158,11,0.55)]" fill="none">
    <path
      d="M4 11C12 10 19 14 23 20C15 21 9 18 4 11Z"
      fill="url(#wingL)"
      stroke="#FEF08A"
      strokeWidth="1.2"
    />
    <path
      d="M60 11C52 10 45 14 41 20C49 21 55 18 60 11Z"
      fill="url(#wingR)"
      stroke="#FEF08A"
      strokeWidth="1.2"
    />
    <path
      d="M8 20C15 20 20 22 24 26C17 27 11 25 8 20Z"
      fill="#F59E0B"
      opacity="0.88"
    />
    <path
      d="M56 20C49 20 44 22 40 26C47 27 53 25 56 20Z"
      fill="#F59E0B"
      opacity="0.88"
    />
    <path
      d="M32 6L41 12V23C41 29 36.5 33.5 32 36C27.5 33.5 23 29 23 23V12L32 6Z"
      fill="url(#shieldC)"
      stroke="#FEF9C3"
      strokeWidth="1.6"
    />
    <path d="M27 17L30 21L32 15L34 21L37 17L36 25H28L27 17Z" fill="#7C2D12" />
    <defs>
      <linearGradient id="wingL" x1="4" y1="11" x2="23" y2="21" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE047" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="wingR" x1="60" y1="11" x2="41" y2="21" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FDE047" />
        <stop offset="1" stopColor="#D97706" />
      </linearGradient>
      <linearGradient id="shieldC" x1="23" y1="6" x2="41" y2="36" gradientUnits="userSpaceOnUse">
        <stop stopColor="#FEF08A" />
        <stop offset="0.55" stopColor="#F59E0B" />
        <stop offset="1" stopColor="#B45309" />
      </linearGradient>
    </defs>
  </svg>
);

export const MeeiCreatorStudio: React.FC<MeeiCreatorStudioProps> = ({
  user,
  profileName,
  profileAvatar,
  meeiPublicId,
  initialScreen = 'live_setup',
  watchingRoom = null,
  publicLiveRooms = [],
  theme = THEME_PRESETS.espresso,
  isLightMode = false,
  isAdmin = false,
  virtualGifts = [],
  userWallet,
  saMarquee,
  streamPopupMarquee,
  saModerations = [],
  canAccessLive18Plus = true,
  isPermanentlyUnder18 = false,
  userPrivacy,
  followedUids = [],
  onUpdatePrivacy,
  onPurchaseDiamonds,
  onToggleFollow,
  onOpenProfile,
  onOpenAdminPanel,
  onSendDirectMessage,
  onClose,
  onShowToast,
  onLiveStarted,
  onLiveEnded,
}) => {
  const effectiveName = (profileName || user?.displayName || 'Aarohi Sharma').trim();
  const effectiveAvatar = profileAvatar || user?.photoURL || DEFAULT_AVATAR;
  const effectiveMeeiId =
    meeiPublicId || (user?.uid ? getMeeiPublicId(user.uid) : '8849201');
  const hostProfile: StudioPersonProfile = useMemo(
    () => ({
      id: 'host-main',
      uid: user?.uid || `host_${effectiveMeeiId}`,
      name: effectiveName,
      userId: effectiveMeeiId,
      idLevel: 'Lv. 34',
      avatar: effectiveAvatar,
      admin: true,
    }),
    [user?.uid, effectiveMeeiId, effectiveName, effectiveAvatar]
  );

  // Core Screen & Mode State
  const [currentMode, setCurrentMode] = useState<StudioModeLabel>(() =>
    mapInitialScreenToMode(initialScreen, watchingRoom)
  );
  const [isLiveRunning, setIsLiveRunning] = useState<boolean>(Boolean(watchingRoom));
  const [activeRoom, setActiveRoom] = useState<LiveRoomRecord | null>(watchingRoom);
  const [roomTopic, setRoomTopic] = useState<string>(
    watchingRoom?.title || 'MEEi Editorial Live Session'
  );
  const [roomPasscode, setRoomPasscode] = useState<string>('MEEI-888');
  const [liveStartedAt, setLiveStartedAt] = useState<number>(Date.now());
  const [startingLive, setStartingLive] = useState(false);

  // 18+ Age Quick Gate input (preserved from old Creator Studio)
  const [ageGateInput, setAgeGateInput] = useState('21');

  // Hardware Camera, Steady Lock & Canvas Engine
  const preVideoRef = useRef<HTMLVideoElement | null>(null);
  const soloVideoRef = useRef<HTMLVideoElement | null>(null);
  const pkHostVideoRef = useRef<HTMLVideoElement | null>(null);
  const preCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const soloCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const cameraReqSeqRef = useRef(0);
  const isMountedRef = useRef(true);
  const videoDevicesRef = useRef<MediaDeviceInfo[]>([]);
  const activeDeviceIdRef = useRef<string | null>(null);
  const studioFeedImgRef = useRef<HTMLImageElement | null>(null);
  const studioFeedLoadedRef = useRef(false);

  const [usingHardwareCamera, setUsingHardwareCamera] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false);
  const [detectedLensCount, setDetectedLensCount] = useState<number>(0);
  const [cameraStatusMsg, setCameraStatusMsg] = useState(
    'Starting Front camera preview...'
  );
  const [micActive, setMicActive] = useState(true);
  const [facingModePref, setFacingModePref] = useState<'user' | 'environment'>('user');
  const [stabilizerLocked, setStabilizerLocked] = useState(true);
  const [hdProfile, setHdProfile] = useState<'1080p' | '720p'>('1080p');
  const [fallbackPhotoIdx, setFallbackPhotoIdx] = useState(0);

  // 8-Preset Filters Kit + 6 Fine-Tune Sliders
  const [activePresetId, setActivePresetId] = useState<string>('studio-raw');
  const [filterKit, setFilterKit] = useState<FilterKitPreset>(FILTER_KIT_PRESETS[0]);

  // Multi-PK State: 4 Hosts (2v2) or 6 Hosts (3v3) + Timer (3/5/10/15m)
  const [pkHostCount, setPkHostCount] = useState<MultiPkHostCount>(6);
  const [pkMinutes, setPkMinutes] = useState<PkDurationOption>(5);
  const [pkSecondsLeft, setPkSecondsLeft] = useState<number>(5 * 60);
  const [pkRunning, setPkRunning] = useState<boolean>(false);
  const [pkParticipants, setPkParticipants] = useState<PkParticipant[]>(() => {
    const watchingMulti = watchingRoom?.mode === 'multi_pk';
    return [
      {
        id: 'pk-l1',
        uid: user?.uid || 'pk_left_cap',
        side: 'left',
        isCaptain: true,
        slotLabel: 'Captain 1',
        name: effectiveName,
        userId: effectiveMeeiId,
        idLevel: 'Lv. 34',
        streak: 2,
        score: 0,
        muted: false,
        joined: true,
        photo: effectiveAvatar,
        avatar: effectiveAvatar,
      },
      {
        id: 'pk-r1',
        uid: 'pk_chizylyn_7719042',
        side: 'right',
        isCaptain: true,
        slotLabel: 'Captain 2',
        name: 'Chizylyn ★',
        userId: '7719042',
        idLevel: 'Lv. 29',
        score: 0,
        muted: false,
        joined: watchingMulti,
        photo:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=640&q=85',
        avatar:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
      },
      {
        id: 'pk-l2',
        uid: 'pk_ella_6523198',
        side: 'left',
        slotLabel: 'L-Sub 1',
        name: 'Ella Ch...',
        userId: '6523198',
        idLevel: 'Lv. 23',
        score: 0,
        muted: false,
        joined: watchingMulti,
        photo:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=640&q=85',
        avatar:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
      },
      {
        id: 'pk-l3',
        uid: 'pk_omalich_5938427',
        side: 'left',
        slotLabel: 'L-Sub 2',
        name: 'OMALICH...',
        userId: '5938427',
        idLevel: 'Lv. 25',
        score: 0,
        muted: true,
        joined: watchingMulti,
        photo:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=640&q=85',
        avatar:
          'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=240&q=80',
      },
      {
        id: 'pk-r2',
        uid: 'pk_mama_5991204',
        side: 'right',
        slotLabel: 'R-Sub 1',
        name: 'Mama...',
        userId: '5991204',
        idLevel: 'Lv. 28',
        score: 0,
        muted: false,
        joined: watchingMulti,
        photo:
          'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=640&q=85',
        avatar:
          'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=240&q=80',
      },
      {
        id: 'pk-r3',
        uid: 'pk_myw_5841920',
        side: 'right',
        slotLabel: 'R-Sub 2',
        name: 'My w...',
        userId: '5841920',
        idLevel: 'Lv. 24',
        score: 0,
        muted: false,
        joined: watchingMulti,
        photo:
          'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=640&q=85',
        avatar:
          'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
      },
    ];
  });

  // Audio & Private Room Seats (strictly 6, 9, 12 seats)
  const [seatTotal, setSeatTotal] = useState<SeatCountOption>(6);
  const [seatSlots, setSeatSlots] = useState<RoomSeatSlot[]>(() => makeInitialSeats());
  const [selectedSeatIdx, setSelectedSeatIdx] = useState<number | null>(null);

  // Solo Guest Overlay
  const [guestInSolo, setGuestInSolo] = useState(false);

  // Viewers, Comments, Modals, Moderation
  const [viewersTotal, setViewersTotal] = useState<number>(
    watchingRoom?.viewerCount || 1284
  );
  const [allViewers, setAllViewers] = useState<StudioPersonProfile[]>(INITIAL_VIEWERS);
  const [rotatingIdx, setRotatingIdx] = useState(3);
  const [rotatingViewers, setRotatingViewers] = useState<StudioPersonProfile[]>(
    INITIAL_VIEWERS.slice(0, 3)
  );
  const [chatItems, setChatItems] = useState<
    Array<{
      id: string;
      user: StudioPersonProfile;
      text: string;
      kind?: 'chat' | 'join' | 'gift' | 'notice';
      level?: number;
    }>
  >([
    {
      id: 'notice_1',
      user: hostProfile,
      text: '24/7 moderated live room. Reported content or violations will be penalized.',
      kind: 'notice',
      level: 34,
    },
    {
      id: 'join_1',
      user: INITIAL_VIEWERS[0],
      text: 'joined',
      kind: 'join',
      level: 56,
    },
    {
      id: 'chat_1',
      user: INITIAL_VIEWERS[1],
      text: 'The host looks amazing tonight! Loving the live session.',
      kind: 'chat',
      level: 30,
    },
    {
      id: 'chat_2',
      user: INITIAL_VIEWERS[2],
      text: 'Come and chat with the host 💬',
      kind: 'chat',
      level: 30,
    },
  ]);
  const [chatFilterTab, setChatFilterTab] = useState<'all' | 'room' | 'chat'>('all');
  const [liveMessages, setLiveMessages] = useState<LiveRoomMessageRecord[]>([]);
  const [chatInput, setChatInput] = useState('');
  const [bigBursts, setBigBursts] = useState<Array<{ id: number; glyph: string }>>([]);

  // Drawers & Sheets
  const [threeLinesOpen, setThreeLinesOpen] = useState(false);
  const [viewersModalOpen, setViewersModalOpen] = useState(false);
  const [hourRankModalOpen, setHourRankModalOpen] = useState(false);
  const [chestSecondsLeft, setChestSecondsLeft] = useState(59 * 60 + 23);
  const [liveSessionBeans, setLiveSessionBeans] = useState<number>(
    watchingRoom?.giftPool || 76928
  );
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [inviteFriends, setInviteFriends] = useState(INITIAL_INVITE_FRIENDS);
  const [inspectedUser, setInspectedUser] = useState<StudioPersonProfile | null>(null);
  const [manageModOpen, setManageModOpen] = useState(false);
  const [directMsgInput, setDirectMsgInput] = useState('');
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);

  // 1V1 PK & Multi-PK Connect State + Real-time Request -> Accept Flow
  const [pkConnectOpen, setPkConnectOpen] = useState(false);
  const [pkConnectTab, setPkConnectTab] = useState<'1v1' | 'multi'>(() =>
    initialScreen === 'pk_1v1' || initialScreen === 'punishment_pk' ? '1v1' : 'multi'
  );
  const [pk1v1Variant, setPk1v1Variant] = useState<'normal_1v1' | 'official_1v1' | 'punishment_pk'>(
    initialScreen === 'punishment_pk' ? 'punishment_pk' : 'normal_1v1'
  );
  const [pkTargetInput, setPkTargetInput] = useState('');
  const [pkTargetNameInput, setPkTargetNameInput] = useState('');
  const [pkInvites, setPkInvites] = useState<PkInviteRecord[]>([]);
  const [sendingPkInvite, setSendingPkInvite] = useState(false);
  const [activePkInviteId, setActivePkInviteId] = useState<string | null>(null);
  const [outgoingWaitingPk, setOutgoingWaitingPk] = useState<OutgoingWaitingPk | null>(null);
  const [targetMultiSlotId, setTargetMultiSlotId] = useState<string | undefined>(undefined);
  const [waitingTickNow, setWaitingTickNow] = useState<number>(Date.now());
  const handledPkInviteStatusRef = useRef<Record<string, string>>({});
  const simPkAcceptTimerRef = useRef<number | null>(null);

  // Connected Admin Gift Box & Diamond Store (+18% GST)
  const [giftBoxOpen, setGiftBoxOpen] = useState(false);
  const [diamondShopOpen, setDiamondShopOpen] = useState(false);
  const [sendingGift, setSendingGift] = useState(false);
  const [localCoinBalance, setLocalCoinBalance] = useState(2500);
  const [roomGiftEvents, setRoomGiftEvents] = useState<RoomGiftEventRecord[]>([]);
  const [localGiftEvents, setLocalGiftEvents] = useState<RoomGiftEventRecord[]>([]);

  // Follow state synced with App followedUids
  const [localFollowedUids, setLocalFollowedUids] = useState<string[]>([
    'viewer_meera_3184922',
    'pk_ella_6523198',
  ]);
  const isUidFollowed = (uid: string) =>
    followedUids.includes(uid) || localFollowedUids.includes(uid);

  const handleFollowToggle = (targetUid: string, targetName: string) => {
    const next = !isUidFollowed(targetUid);
    setLocalFollowedUids((prev) =>
      next ? Array.from(new Set([...prev, targetUid])) : prev.filter((id) => id !== targetUid)
    );
    onToggleFollow?.(targetUid, next);
    onShowToast(next ? `Following ${targetName}` : `Unfollowed ${targetName}`);
  };

  // SA Moderation check for creator
  const activeSaBlock = useMemo(
    () =>
      saModerations.find(
        (m) =>
          m.banStatus !== 'ACTIVE' &&
          (m.targetId === effectiveMeeiId || (user?.uid && m.targetId === user.uid))
      ) || null,
    [saModerations, effectiveMeeiId, user?.uid]
  );

  // Studio Room ID & Subscriptions
  const currentRoomId = activeRoom?.roomId || watchingRoom?.roomId || 'creator_studio_live';

  useEffect(() => {
    if (!activeRoom?.roomId && !watchingRoom?.roomId) return;
    const rid = activeRoom?.roomId || watchingRoom?.roomId;
    if (!rid) return;
    const unsub = subscribeToLiveRoomMessages(
      rid,
      (msgs) => setLiveMessages(msgs),
      () => {}
    );
    return () => unsub();
  }, [activeRoom?.roomId, watchingRoom?.roomId]);

  useEffect(() => {
    const unsub = subscribeToRoomGiftEvents(
      currentRoomId,
      (events) => setRoomGiftEvents(events),
      () => {}
    );
    return () => unsub();
  }, [currentRoomId]);

  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeToUserPkInvites(
      user.uid,
      (invites) => setPkInvites(invites),
      () => {}
    );
    return () => unsub();
  }, [user?.uid]);

  const combinedGiftEvents = useMemo(
    () => [...roomGiftEvents, ...localGiftEvents],
    [roomGiftEvents, localGiftEvents]
  );

  const effectiveDiamonds = userWallet ? userWallet.diamondBalance : localCoinBalance;
  const activeStreamTicker = streamPopupMarquee || saMarquee;

  const pendingIncomingPk = useMemo(
    () =>
      pkInvites.find((inv) => {
        if (!user?.uid) return false;
        if (inv.toUid !== user.uid || inv.status !== 'pending') return false;
        if (
          userPrivacy?.doNotAcceptStrangerPkInvites &&
          !followedUids.includes(inv.fromUid)
        ) {
          return false;
        }
        return true;
      }) || null,
    [pkInvites, user?.uid, userPrivacy?.doNotAcceptStrangerPkInvites, followedUids]
  );

  const pkCandidates = useMemo(() => {
    const liveOnes = publicLiveRooms
      .filter((r) => r.status === 'live' && r.hostUid !== user?.uid)
      .map((r) => ({
        uid: r.hostUid,
        name: r.hostName,
        publicId: r.hostPublicId || getMeeiPublicId(r.hostUid),
        avatar: r.hostAvatar || DEFAULT_AVATAR,
        isLiveNow: true,
        isRealRoom: true,
        roomTitle: r.title,
      }));
    const curated = [
      {
        uid: 'pk_chizylyn_7719042',
        name: 'Chizylyn ★',
        publicId: '7719042',
        avatar:
          'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=400&q=80',
        isLiveNow: true,
        isRealRoom: false,
        roomTitle: 'Live 1V1 & Multi-PK Host',
      },
      ...INITIAL_VIEWERS.slice(0, 3).map((v) => ({
        uid: v.uid,
        name: v.name,
        publicId: v.userId,
        avatar: v.avatar,
        isLiveNow: true,
        isRealRoom: false,
        roomTitle: 'Live Now on MEEi',
      })),
      ...INITIAL_INVITE_FRIENDS.map((f) => ({
        uid: f.uid,
        name: f.name,
        publicId: f.userId,
        avatar: f.avatar,
        isLiveNow: true,
        isRealRoom: false,
        roomTitle: 'Live Stream Open for PK',
      })),
    ];
    const seen = new Set<string>();
    return [...liveOnes, ...curated].filter((c) => {
      if (seen.has(c.uid)) return false;
      seen.add(c.uid);
      return true;
    });
  }, [publicLiveRooms, user?.uid]);

  const normalizePkDuration = (mins?: number): PkDurationOption => {
    if (mins === 3 || mins === 5 || mins === 10 || mins === 15) return mins;
    return 5;
  };

  const clearPendingSimAcceptTimer = () => {
    if (simPkAcceptTimerRef.current !== null) {
      window.clearTimeout(simPkAcceptTimerRef.current);
      simPkAcceptTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearPendingSimAcceptTimer();
    };
  }, []);

  const startPkBattleWithHost = (
    host: {
      uid: string;
      name: string;
      publicId: string;
      avatar: string;
    },
    targetMode: '1v1' | 'multi',
    durationMin: PkDurationOption,
    targetSlotId?: string
  ) => {
    const isAlreadyInMulti = targetMode === 'multi' && currentMode === 'Multi PK';
    setPkParticipants((prev) => {
      if (targetMode === '1v1') {
        return prev.map((p) => {
          if (p.id === 'pk-l1') {
            return { ...p, score: 0, joined: true };
          }
          if (p.id === 'pk-r1') {
            return {
              ...p,
              uid: host.uid,
              name: host.name,
              userId: host.publicId,
              photo: host.avatar,
              avatar: host.avatar,
              score: 0,
              joined: true,
              muted: false,
            };
          }
          return { ...p, score: 0 };
        });
      }

      const slotId =
        targetSlotId ||
        prev.find((p) => p.id !== 'pk-l1' && !p.joined)?.id ||
        'pk-r1';

      return prev.map((p) => {
        if (p.id === 'pk-l1') {
          return { ...p, score: isAlreadyInMulti ? p.score : 0, joined: true };
        }
        if (p.id === slotId) {
          return {
            ...p,
            uid: host.uid,
            name: host.name,
            userId: host.publicId,
            photo: host.avatar,
            avatar: host.avatar,
            score: 0,
            joined: true,
            muted: false,
          };
        }
        return isAlreadyInMulti ? p : { ...p, joined: false, score: 0 };
      });
    });

    const nextModeLabel: StudioModeLabel = targetMode === '1v1' ? '1V1 PK' : 'Multi PK';
    setCurrentMode(nextModeLabel);
    setPkMinutes(durationMin);
    if (!isAlreadyInMulti) {
      setPkSecondsLeft(durationMin * 60);
    }
    setPkRunning(true);
    setTargetMultiSlotId(undefined);
    setPkConnectOpen(false);

    if (activeRoom?.roomId && user) {
      updateLiveRoomSession(activeRoom.roomId, {
        mode: targetMode === 'multi' ? 'multi_pk' : 'pk_1v1',
      }).catch(() => {});
    }
  };

  const handleCancelOutgoingPk = async (silent = false) => {
    clearPendingSimAcceptTimer();
    const pending = outgoingWaitingPk;
    setOutgoingWaitingPk(null);
    if (pending?.inviteId) {
      try {
        await respondPkInvite({ inviteId: pending.inviteId, status: 'declined' });
      } catch {
        // ignore cleanup error
      }
    }
    if (!silent && pending) {
      onShowToast(`PK request to ${pending.hostName} cancelled`);
    }
  };

  const handleSendPkRequest = async (
    candidate: {
      uid: string;
      name: string;
      publicId: string;
      avatar: string;
      isRealRoom?: boolean;
    },
    targetMode: '1v1' | 'multi',
    slotOverride?: string
  ) => {
    if (!isLiveRunning) {
      onShowToast('Pehle Live start karein, phir PK request bhejein');
      return;
    }
    if (outgoingWaitingPk) {
      onShowToast(`Waiting for ${outgoingWaitingPk.hostName} to accept — cancel first`);
      return;
    }
    if (user?.uid && candidate.uid === user.uid) {
      onShowToast('Cannot send PK request to yourself');
      return;
    }

    const effectiveSlotId = slotOverride ?? targetMultiSlotId;
    setSendingPkInvite(true);
    clearPendingSimAcceptTimer();

    try {
      let createdInviteId: string | null = null;
      if (user && candidate.uid) {
        try {
          const sent = await sendPkInvite({
            fromUid: user.uid,
            fromName: effectiveName,
            fromAvatar: effectiveAvatar,
            toUid: candidate.uid,
            toName: candidate.name,
            toPublicId: candidate.publicId,
            pkMode: (targetMode === 'multi' ? 'multi_pk' : pk1v1Variant) as PkInviteMode,
            durationMin: pkMinutes,
            expirySec: pkMinutes * 60,
            countryCode: OWN_COUNTRY_CODE,
            punishmentRule:
              targetMode === '1v1' && pk1v1Variant === 'punishment_pk'
                ? 'Winner picks fun challenge!'
                : undefined,
          });
          createdInviteId = sent.inviteId;
          handledPkInviteStatusRef.current[sent.inviteId] = 'pending';
        } catch {
          // If candidate is simulated or Firestore blocks offline user, proceed with local waiting handshake
        }
      }

      const now = Date.now();
      const waitingState: OutgoingWaitingPk = {
        inviteId: createdInviteId,
        hostUid: candidate.uid,
        hostName: candidate.name,
        hostPublicId: candidate.publicId,
        hostAvatar: candidate.avatar,
        pkMode: targetMode,
        durationMin: pkMinutes,
        targetSlotId: effectiveSlotId,
        isRealRoom: Boolean(candidate.isRealRoom),
        createdAtMs: now,
        expiresAtMs: now + 30000,
      };
      setOutgoingWaitingPk(waitingState);
      setWaitingTickNow(now);
      setPkConnectOpen(false);
      onShowToast(
        `PK request sent to ${candidate.name} (${pkMinutes}m) • Waiting for accept...`
      );

      // For real live hosts (isRealRoom: true), strictly wait for Firestore acceptance from the opponent device.
      // For curated demo live hosts (isRealRoom: false), simulate opponent acceptance after a brief ringing period.
      if (!candidate.isRealRoom) {
        simPkAcceptTimerRef.current = window.setTimeout(() => {
          simPkAcceptTimerRef.current = null;
          setOutgoingWaitingPk((curr) => {
            if (!curr || curr.createdAtMs !== now) return curr;
            if (curr.inviteId) {
              handledPkInviteStatusRef.current[curr.inviteId] = 'accepted';
              setActivePkInviteId(curr.inviteId);
            }
            startPkBattleWithHost(
              {
                uid: curr.hostUid,
                name: curr.hostName,
                publicId: curr.hostPublicId,
                avatar: curr.hostAvatar,
              },
              curr.pkMode,
              curr.durationMin,
              curr.targetSlotId
            );
            onShowToast(
              `${curr.hostName} accepted PK! ${
                curr.pkMode === 'multi' ? 'Multi PK' : '1V1 PK'
              } (${curr.durationMin}m) started!`
            );
            return null;
          });
        }, 2600);
      }
    } finally {
      setSendingPkInvite(false);
    }
  };

  const handleSendCustomPkInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTarget = pkTargetInput.trim();
    if (!rawTarget) {
      onShowToast('Enter Creator MEEi ID or UID');
      return;
    }
    const cleanName = pkTargetNameInput.trim() || `Creator ${rawTarget.slice(-6)}`;
    const normalizedUid = rawTarget.replace(/^MEEI-/i, 'pk_user_');
    const matchedLive = pkCandidates.find(
      (c) => c.uid === normalizedUid || c.publicId === rawTarget
    );
    await handleSendPkRequest(
      {
        uid: matchedLive?.uid || normalizedUid,
        name: matchedLive?.name || cleanName,
        publicId: matchedLive?.publicId || rawTarget,
        avatar: matchedLive?.avatar || INITIAL_VIEWERS[1].avatar,
        isRealRoom: Boolean(matchedLive?.isRealRoom),
      },
      pkConnectTab
    );
    setPkTargetInput('');
    setPkTargetNameInput('');
  };

  const handleAcceptPkInvite = async (inv: PkInviteRecord) => {
    const dur = normalizePkDuration(inv.durationMin);
    const isMulti = inv.pkMode === 'multi_pk';
    handledPkInviteStatusRef.current[inv.inviteId] = 'accepted';
    try {
      await respondPkInvite({
        inviteId: inv.inviteId,
        status: 'accepted',
        durationMin: dur,
      });
    } catch {
      // ignore offline error
    }
    setActivePkInviteId(inv.inviteId);
    setOutgoingWaitingPk(null);
    startPkBattleWithHost(
      {
        uid: inv.fromUid,
        name: inv.fromName,
        publicId: inv.fromPublicId || getMeeiPublicId(inv.fromUid),
        avatar: inv.fromAvatar || DEFAULT_AVATAR,
      },
      isMulti ? 'multi' : '1v1',
      dur
    );
    onShowToast(`Accepted ${isMulti ? 'Multi PK' : '1V1 PK'} with ${inv.fromName}!`);
  };

  const handleDeclinePkInvite = async (inv: PkInviteRecord) => {
    handledPkInviteStatusRef.current[inv.inviteId] = 'declined';
    try {
      await respondPkInvite({ inviteId: inv.inviteId, status: 'declined' });
      onShowToast(`Declined PK from ${inv.fromName}`);
    } catch {
      onShowToast('Unable to decline invite');
    }
  };

  const handleEndPkBattle = async () => {
    clearPendingSimAcceptTimer();
    setOutgoingWaitingPk(null);
    if (activePkInviteId) {
      handledPkInviteStatusRef.current[activePkInviteId] = 'ended';
      try {
        await respondPkInvite({ inviteId: activePkInviteId, status: 'ended' });
      } catch {
        // ignore network error
      }
      setActivePkInviteId(null);
    }
    setPkRunning(false);
    setCurrentMode('Live');
    if (activeRoom?.roomId && user) {
      updateLiveRoomSession(activeRoom.roomId, { mode: 'live' }).catch(() => {});
    }
    onShowToast('PK ended • Back to Solo Live');
  };

  // Sync outgoing PK request acceptance, decline, and remote PK end in real time
  useEffect(() => {
    if (!user?.uid) return;
    for (const inv of pkInvites) {
      const prevSeen = handledPkInviteStatusRef.current[inv.inviteId];
      if (prevSeen === inv.status) continue;
      handledPkInviteStatusRef.current[inv.inviteId] = inv.status;

      // Outgoing request accepted by the invited live host -> start PK!
      if (inv.fromUid === user.uid && inv.status === 'accepted') {
        clearPendingSimAcceptTimer();
        const isMulti = inv.pkMode === 'multi_pk';
        const dur = normalizePkDuration(inv.durationMin);
        const matchingSlot =
          outgoingWaitingPk?.inviteId === inv.inviteId
            ? outgoingWaitingPk.targetSlotId
            : undefined;
        setOutgoingWaitingPk(null);
        setActivePkInviteId(inv.inviteId);
        startPkBattleWithHost(
          {
            uid: inv.toUid,
            name: inv.toName,
            publicId: inv.toPublicId || getMeeiPublicId(inv.toUid),
            avatar: INITIAL_VIEWERS[1].avatar,
          },
          isMulti ? 'multi' : '1v1',
          dur,
          matchingSlot
        );
        onShowToast(`${inv.toName} accepted your PK request! Battle started!`);
      } else if (inv.fromUid === user.uid && inv.status === 'declined') {
        clearPendingSimAcceptTimer();
        if (outgoingWaitingPk?.inviteId === inv.inviteId) {
          setOutgoingWaitingPk(null);
        }
        onShowToast(`${inv.toName} declined your PK request`);
      } else if (inv.inviteId === activePkInviteId && inv.status === 'ended') {
        setActivePkInviteId(null);
        setPkRunning(false);
        setCurrentMode('Live');
        if (activeRoom?.roomId && user) {
          updateLiveRoomSession(activeRoom.roomId, { mode: 'live' }).catch(() => {});
        }
        onShowToast('Opponent ended PK • Back to Solo Live');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkInvites, user?.uid, activePkInviteId]);

  // Waiting-for-accept countdown & 30s timeout
  useEffect(() => {
    if (!outgoingWaitingPk) return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setWaitingTickNow(now);
      if (now >= outgoingWaitingPk.expiresAtMs) {
        handleCancelOutgoingPk(true);
        onShowToast(`No response from ${outgoingWaitingPk.hostName} • Request expired`);
      }
    }, 500);
    return () => window.clearInterval(interval);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outgoingWaitingPk]);

  // PK Team Totals
  const visibleLeftHosts = useMemo(
    () =>
      pkParticipants
        .filter((p) => p.side === 'left')
        .slice(0, currentMode === '1V1 PK' ? 1 : pkHostCount === 4 ? 2 : 3),
    [pkParticipants, pkHostCount, currentMode]
  );
  const visibleRightHosts = useMemo(
    () =>
      pkParticipants
        .filter((p) => p.side === 'right')
        .slice(0, currentMode === '1V1 PK' ? 1 : pkHostCount === 4 ? 2 : 3),
    [pkParticipants, pkHostCount, currentMode]
  );

  const leftScore = useMemo(
    () => visibleLeftHosts.reduce((sum, p) => sum + p.score, 0),
    [visibleLeftHosts]
  );
  const rightScore = useMemo(
    () => visibleRightHosts.reduce((sum, p) => sum + p.score, 0),
    [visibleRightHosts]
  );
  const leftSplitPct = useMemo(() => {
    const total = leftScore + rightScore;
    if (total <= 0) return 50;
    return Math.min(88, Math.max(12, Math.round((leftScore / total) * 100)));
  }, [leftScore, rightScore]);

  // Camera & Canvas Helpers
  const configureVideoElement = (
    el: HTMLVideoElement | null,
    stream: MediaStream | null
  ) => {
    if (!el) return;
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.setAttribute('muted', '');
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');
    if (el.srcObject !== stream) {
      el.srcObject = stream;
    }
    if (stream) {
      const playSafe = () => {
        el.play().catch(() => {});
      };
      playSafe();
      if (el.readyState < 2) {
        el.addEventListener('loadedmetadata', playSafe, { once: true });
        el.addEventListener('canplay', playSafe, { once: true });
      }
    }
  };

  const attachStreamToAllVideos = (stream: MediaStream | null) => {
    configureVideoElement(preVideoRef.current, stream);
    configureVideoElement(soloVideoRef.current, stream);
    configureVideoElement(pkHostVideoRef.current, stream);
  };

  const stopHardwareCamera = (resetState = true) => {
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {
        // ignore track stop failure
      }
      mediaStreamRef.current = null;
    }
    activeDeviceIdRef.current = null;
    if (resetState) {
      setUsingHardwareCamera(false);
    }
    attachStreamToAllVideos(null);
  };

  const ensureStudioImg = (idx: number) => {
    if (!studioFeedImgRef.current) {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        studioFeedLoadedRef.current = true;
      };
      img.onerror = () => {
        studioFeedLoadedRef.current = false;
      };
      studioFeedImgRef.current = img;
    }
    const targetSrc = FALLBACK_STAGE_PHOTOS[idx % FALLBACK_STAGE_PHOTOS.length];
    if (studioFeedImgRef.current.src !== targetSrc) {
      studioFeedImgRef.current.src = targetSrc;
    }
  };

  const pickCandidateDeviceId = (
    cams: MediaDeviceInfo[],
    targetFacing: 'user' | 'environment',
    excludeDeviceId: string | null
  ): string | undefined => {
    if (cams.length < 2) return undefined;
    const rearRegex = /back|rear|environment|world|trás|trasera|external/i;
    const frontRegex = /front|user|selfie|facetime|integrated/i;
    const byLabel = cams.find((c) =>
      targetFacing === 'environment'
        ? rearRegex.test(c.label) && c.deviceId !== excludeDeviceId
        : frontRegex.test(c.label) && c.deviceId !== excludeDeviceId
    );
    if (byLabel?.deviceId) return byLabel.deviceId;
    const anyLabel = cams.find((c) =>
      targetFacing === 'environment' ? rearRegex.test(c.label) : frontRegex.test(c.label)
    );
    if (anyLabel?.deviceId) return anyLabel.deviceId;
    const curIdx = cams.findIndex((c) => c.deviceId === excludeDeviceId);
    const nextCam = cams[(curIdx + 1) % cams.length];
    if (nextCam?.deviceId && nextCam.deviceId !== excludeDeviceId) {
      return nextCam.deviceId;
    }
    return undefined;
  };

  const startOrRetryHardwareCamera = async (
    userInitiated = false,
    overrideFacing?: 'user' | 'environment',
    explicitDeviceId?: string,
    overrideHd?: '1080p' | '720p',
    isSwitchRequest = false
  ) => {
    if (watchingRoom || currentMode === 'Audio Room' || !canAccessLive18Plus) {
      return;
    }
    const reqId = ++cameraReqSeqRef.current;
    const targetFacing = overrideFacing ?? facingModePref;
    const targetHd = overrideHd ?? hdProfile;
    const previousDeviceId = activeDeviceIdRef.current;

    setCameraStarting(true);
    setCameraPermissionDenied(false);
    setCameraStatusMsg(
      `Starting ${targetFacing === 'user' ? 'Front' : 'Back'} camera...`
    );

    const wIdeal = targetHd === '1080p' ? 1920 : 1280;
    const hIdeal = targetHd === '1080p' ? 1080 : 720;

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      if (!isMountedRef.current || reqId !== cameraReqSeqRef.current) return;
      setCameraStarting(false);
      setUsingHardwareCamera(false);
      setCameraStatusMsg('Camera API unavailable • Tap Studio Cam or check HTTPS');
      if (userInitiated) onShowToast('Camera unavailable • Using Studio HD Feed');
      return;
    }

    // Release active hardware stream first so Android/iOS WebView can switch Front <-> Back cleanly
    stopHardwareCamera(false);

    // Refresh known devices before building fallback constraint chain
    let knownCams = videoDevicesRef.current;
    if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
      try {
        const allDevs = await navigator.mediaDevices.enumerateDevices();
        knownCams = allDevs.filter((d) => d.kind === 'videoinput');
        videoDevicesRef.current = knownCams;
        if (isMountedRef.current) {
          setDetectedLensCount(knownCams.length);
        }
      } catch {
        // ignore enumerate failure
      }
    }

    const candidateDeviceId =
      explicitDeviceId ||
      pickCandidateDeviceId(knownCams, targetFacing, previousDeviceId);

    const configs: MediaStreamConstraints[] = [];
    if (explicitDeviceId) {
      configs.push(
        {
          video: {
            deviceId: { exact: explicitDeviceId },
            width: { ideal: wIdeal },
            height: { ideal: hIdeal },
          },
          audio: false,
        },
        {
          video: { deviceId: { exact: explicitDeviceId } },
          audio: false,
        }
      );
    }

    // Standard mobile Front/Back constraint first
    configs.push(
      {
        video: {
          facingMode: { exact: targetFacing },
          width: { ideal: wIdeal },
          height: { ideal: hIdeal },
        },
        audio: false,
      },
      {
        video: { facingMode: { exact: targetFacing } },
        audio: false,
      }
    );

    // Matched deviceId fallback (helps WebViews where facingMode exact isn't supported)
    if (candidateDeviceId && candidateDeviceId !== explicitDeviceId) {
      configs.push(
        {
          video: {
            deviceId: { exact: candidateDeviceId },
            width: { ideal: wIdeal },
            height: { ideal: hIdeal },
          },
          audio: false,
        },
        {
          video: { deviceId: { exact: candidateDeviceId } },
          audio: false,
        }
      );
    }

    configs.push(
      {
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: wIdeal },
          height: { ideal: hIdeal },
        },
        audio: false,
      },
      {
        video: { facingMode: targetFacing },
        audio: false,
      },
      {
        video: true,
        audio: false,
      }
    );

    let lastErrName = '';
    for (const cfg of configs) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia(cfg);
        if (!isMountedRef.current || reqId !== cameraReqSeqRef.current) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        mediaStreamRef.current = stream;
        const vTrack = stream.getVideoTracks()[0];
        const settings = vTrack?.getSettings?.();
        activeDeviceIdRef.current = settings?.deviceId || candidateDeviceId || null;

        // Refresh full labeled device list after permission is granted
        let camsAfter = videoDevicesRef.current;
        if (typeof navigator.mediaDevices.enumerateDevices === 'function') {
          try {
            const devs = await navigator.mediaDevices.enumerateDevices();
            camsAfter = devs.filter((d) => d.kind === 'videoinput');
            videoDevicesRef.current = camsAfter;
            setDetectedLensCount(camsAfter.length);
          } catch {
            // ignore enumerate error
          }
        }

        // Determine actual lens facing when hardware reports it
        let resolvedFacing: 'user' | 'environment' = targetFacing;
        if (settings?.facingMode === 'user' || settings?.facingMode === 'environment') {
          resolvedFacing = settings.facingMode;
        } else if (vTrack?.label) {
          if (/back|rear|environment|world|trás|trasera/i.test(vTrack.label)) {
            resolvedFacing = 'environment';
          } else if (/front|user|selfie|facetime/i.test(vTrack.label)) {
            resolvedFacing = 'user';
          }
        }

        setFacingModePref(resolvedFacing);
        setCameraPermissionDenied(false);
        setUsingHardwareCamera(true);
        setCameraStarting(false);
        attachStreamToAllVideos(stream);
        window.requestAnimationFrame(() => {
          if (isMountedRef.current && mediaStreamRef.current === stream) {
            attachStreamToAllVideos(stream);
          }
        });

        const lensLabel = resolvedFacing === 'user' ? 'Front' : 'Back';
        const camCountTag = camsAfter.length >= 2 ? ` · ${camsAfter.length} Lenses` : '';
        setCameraStatusMsg(
          `${lensLabel} Camera Live (${targetHd.toUpperCase()}${camCountTag})`
        );

        if (userInitiated) {
          if (
            isSwitchRequest &&
            camsAfter.length <= 1 &&
            previousDeviceId &&
            activeDeviceIdRef.current === previousDeviceId &&
            resolvedFacing !== targetFacing
          ) {
            onShowToast('Only 1 camera found on this device');
          } else {
            onShowToast(`${lensLabel} Camera Active`);
          }
        }
        return;
      } catch (err) {
        lastErrName = (err as { name?: string })?.name || '';
        if (lastErrName === 'NotAllowedError' || lastErrName === 'PermissionDeniedError') {
          break;
        }
      }
    }

    if (!isMountedRef.current || reqId !== cameraReqSeqRef.current) return;
    setCameraStarting(false);
    setUsingHardwareCamera(false);
    const denied = lastErrName === 'NotAllowedError' || lastErrName === 'PermissionDeniedError';
    setCameraPermissionDenied(denied);
    setCameraStatusMsg(
      denied
        ? 'Camera permission needed • Tap Start Camera to allow'
        : 'Camera not ready • Tap Start Camera to retry'
    );
    if (userInitiated) {
      onShowToast(
        denied
          ? 'Please allow Camera permission in App / Browser settings'
          : 'No hardware camera detected • Studio HD Feed active'
      );
    }
  };

  const handleSelectCameraFacing = async (targetFacing: 'user' | 'environment') => {
    setFacingModePref(targetFacing);
    setFallbackPhotoIdx((i) => i + 1);
    const cams = videoDevicesRef.current;
    const explicitId = pickCandidateDeviceId(cams, targetFacing, activeDeviceIdRef.current);
    await startOrRetryHardwareCamera(true, targetFacing, explicitId, undefined, true);
  };

  const handleFlipCamera = async () => {
    const nextFacing: 'user' | 'environment' =
      facingModePref === 'user' ? 'environment' : 'user';
    await handleSelectCameraFacing(nextFacing);
  };

  // Lifecycle mount flag + hard cleanup on close
  useEffect(() => {
    isMountedRef.current = true;
    ensureStudioImg(0);
    return () => {
      isMountedRef.current = false;
      cameraReqSeqRef.current += 1;
      stopHardwareCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-start camera cleanly before Go Live (and stop when Audio Room or watching another room)
  useEffect(() => {
    if (!canAccessLive18Plus || watchingRoom) {
      if (watchingRoom && mediaStreamRef.current) {
        stopHardwareCamera(true);
      }
      return;
    }
    if (currentMode === 'Audio Room') {
      if (mediaStreamRef.current) {
        stopHardwareCamera(true);
      }
      setCameraStatusMsg('Audio Room mode • Voice seats active');
      return;
    }
    const existingTrack = mediaStreamRef.current?.getVideoTracks?.()[0];
    if (!existingTrack || existingTrack.readyState === 'ended') {
      startOrRetryHardwareCamera(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccessLive18Plus, watchingRoom, currentMode]);

  // Auto-start camera when browser/APK permission becomes granted or window regains focus
  useEffect(() => {
    if (watchingRoom || !canAccessLive18Plus) return;
    let permStatus: PermissionStatus | null = null;

    const retryIfNeeded = () => {
      if (!isMountedRef.current || watchingRoom || !canAccessLive18Plus || currentMode === 'Audio Room') {
        return;
      }
      const track = mediaStreamRef.current?.getVideoTracks?.()[0];
      if (!track || track.readyState === 'ended') {
        startOrRetryHardwareCamera(false);
      } else {
        attachStreamToAllVideos(mediaStreamRef.current);
      }
    };

    if (navigator.permissions && typeof navigator.permissions.query === 'function') {
      navigator.permissions
        .query({ name: 'camera' as PermissionName })
        .then((status) => {
          if (!isMountedRef.current) return;
          permStatus = status;
          status.onchange = () => {
            if (status.state === 'granted') {
              retryIfNeeded();
            }
          };
        })
        .catch(() => {});
    }

    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        retryIfNeeded();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);

    return () => {
      if (permStatus) permStatus.onchange = null;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccessLive18Plus, watchingRoom, currentMode]);

  // Re-attach video stream when switching between pre-live, solo live, and Multi-PK
  useEffect(() => {
    if (usingHardwareCamera && mediaStreamRef.current) {
      attachStreamToAllVideos(mediaStreamRef.current);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccessLive18Plus, isLiveRunning, currentMode, usingHardwareCamera, facingModePref]);

  // Continuous 0deg center-locked Canvas renderer
  useEffect(() => {
    ensureStudioImg(fallbackPhotoIdx);
    const timer = window.setInterval(() => {
      const activeCanvas = isLiveRunning ? soloCanvasRef.current : preCanvasRef.current;
      if (!activeCanvas) return;

      const outW = hdProfile === '1080p' ? 720 : 540;
      const outH = hdProfile === '1080p' ? 1280 : 960;
      if (activeCanvas.width !== outW) activeCanvas.width = outW;
      if (activeCanvas.height !== outH) activeCanvas.height = outH;

      const ctx = activeCanvas.getContext('2d');
      if (!ctx) return;

      const sourceVideo = isLiveRunning ? soloVideoRef.current : preVideoRef.current;
      ctx.save();
      ctx.clearRect(0, 0, outW, outH);

      if (
        usingHardwareCamera &&
        sourceVideo &&
        sourceVideo.readyState >= 2 &&
        sourceVideo.videoWidth > 0
      ) {
        const vw = sourceVideo.videoWidth;
        const vh = sourceVideo.videoHeight;
        const targetRatio = outW / outH;
        const srcRatio = vw / vh;
        let sx = 0;
        let sy = 0;
        let sw = vw;
        let sh = vh;
        if (srcRatio > targetRatio) {
          sw = vh * targetRatio;
          sx = (vw - sw) * 0.5;
        } else {
          sh = vw / targetRatio;
          sy = (vh - sh) * 0.5;
        }
        const inset = stabilizerLocked ? 0.03 : 0;
        ctx.drawImage(
          sourceVideo,
          sx + sw * inset,
          sy + sh * inset,
          sw * (1 - inset * 2),
          sh * (1 - inset * 2),
          0,
          0,
          outW,
          outH
        );
      } else {
        const bgGrad = ctx.createLinearGradient(0, 0, outW, outH);
        bgGrad.addColorStop(0, '#121218');
        bgGrad.addColorStop(0.5, '#1B1915');
        bgGrad.addColorStop(1, '#0B0B0E');
        ctx.fillStyle = bgGrad;
        ctx.fillRect(0, 0, outW, outH);

        const img = studioFeedImgRef.current;
        if (studioFeedLoadedRef.current && img && img.naturalWidth > 0) {
          const iw = img.naturalWidth;
          const ih = img.naturalHeight;
          const targetRatio = outW / outH;
          const srcRatio = iw / ih;
          let sx = 0;
          let sy = 0;
          let sw = iw;
          let sh = ih;
          if (srcRatio > targetRatio) {
            sw = ih * targetRatio;
            sx = (iw - sw) * 0.5;
          } else {
            sh = iw / targetRatio;
            sy = (ih - sh) * 0.5;
          }
          const inset = stabilizerLocked ? 0.03 : 0;
          ctx.drawImage(
            img,
            sx + sw * inset,
            sy + sh * inset,
            sw * (1 - inset * 2),
            sh * (1 - inset * 2),
            0,
            0,
            outW,
            outH
          );
        }

        ctx.strokeStyle = 'rgba(246, 226, 122, 0.14)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(outW * 0.5, outH * 0.16);
        ctx.lineTo(outW * 0.5, outH * 0.84);
        ctx.moveTo(outW * 0.14, outH * 0.5);
        ctx.lineTo(outW * 0.86, outH * 0.5);
        ctx.stroke();
      }

      if (filterKit.vignette > 0) {
        const alpha = Math.min(0.55, (filterKit.vignette / 100) * 0.55);
        const rad = ctx.createRadialGradient(
          outW * 0.5,
          outH * 0.5,
          outW * 0.2,
          outW * 0.5,
          outH * 0.5,
          outH * 0.68
        );
        rad.addColorStop(0, 'rgba(0,0,0,0)');
        rad.addColorStop(1, `rgba(6,6,6,${alpha.toFixed(2)})`);
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, outW, outH);
      }
      ctx.restore();
    }, 66);

    return () => window.clearInterval(timer);
  }, [isLiveRunning, hdProfile, usingHardwareCamera, stabilizerLocked, filterKit.vignette, fallbackPhotoIdx]);

  // Rotating 3 Viewers + Viewer Counter
  useEffect(() => {
    if (!isLiveRunning) return;
    const timer = window.setInterval(() => {
      setViewersTotal((v) => v + 1);
      setRotatingIdx((idx) => {
        const incoming = allViewers[idx % allViewers.length];
        setRotatingViewers((prev) => [incoming, prev[0], prev[1]].filter(Boolean));
        return idx + 1;
      });
    }, 6000);
    return () => window.clearInterval(timer);
  }, [isLiveRunning, allViewers]);

  // 1V1 & Multi-PK Countdown Ticker + Treasure Chest Timer
  useEffect(() => {
    if (!isLiveRunning) return;
    const timer = window.setInterval(() => {
      setChestSecondsLeft((sec) => (sec > 0 ? sec - 1 : 59 * 60 + 59));
      if ((currentMode === 'Multi PK' || currentMode === '1V1 PK') && pkRunning) {
        setPkSecondsLeft((sec) => (sec > 0 ? sec - 1 : pkMinutes * 60));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLiveRunning, currentMode, pkRunning, pkMinutes]);

  const computeFilterCss = () => {
    const b = (filterKit.bright / 100).toFixed(2);
    const c = (filterKit.contrast / 100).toFixed(2);
    const sat = Math.max(0.45, Math.min(1.65, 1 + filterKit.warm * 0.008)).toFixed(2);
    const sepia = filterKit.warm > 0 ? Math.min(0.42, filterKit.warm * 0.0065).toFixed(3) : '0';
    const hue = filterKit.warm < 0 ? `${filterKit.warm * 0.35}deg` : '0deg';
    const softBlur = filterKit.smooth > 35 ? ((filterKit.smooth - 35) * 0.018).toFixed(2) : '0';
    const gray = filterKit.mono ? 'grayscale(0.88)' : 'grayscale(0)';
    return `${gray} brightness(${b}) contrast(${c}) saturate(${sat}) sepia(${sepia}) hue-rotate(${hue}) blur(${softBlur}px)`;
  };

  const lockedTransformCss = useMemo(() => {
    const mirrorX = !usingHardwareCamera && facingModePref === 'user' ? 1 : facingModePref === 'user' ? -1 : 1;
    const lockScale = stabilizerLocked ? 1.04 : 1.0;
    return `translate3d(0px, 0px, 0px) rotate(0deg) scale(${mirrorX * lockScale}, ${lockScale})`;
  }, [usingHardwareCamera, facingModePref, stabilizerLocked]);

  const applyFilterPreset = (presetId: string) => {
    const found = FILTER_KIT_PRESETS.find((p) => p.id === presetId) || FILTER_KIT_PRESETS[0];
    setActivePresetId(found.id);
    setFilterKit({ ...found });
    onShowToast(`Filter: ${found.name}`);
  };

  const handleGoLive = async () => {
    if (activeSaBlock) {
      onShowToast('Live broadcast suspended by SA Moderation.');
      return;
    }
    setStartingLive(true);
    try {
      if (user) {
        const privHash =
          currentMode === 'Private Room'
            ? await hashPrivateRoomCode(roomPasscode || 'MEEI-888')
            : undefined;
        const created = await startLiveRoomSession({
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
          title: roomTopic.trim() || 'MEEi Editorial Live Session',
          category: currentMode,
          mode: mapModeToFirebaseMode(currentMode),
          isPrivate: currentMode === 'Private Room',
          privateCodeHash: privHash,
          cameraOn: currentMode !== 'Audio Room',
          micOn: micActive,
          filterId: activePresetId,
          countryCode: OWN_COUNTRY_CODE,
        });
        setActiveRoom(created);
        onLiveStarted?.(created);
      }
      setLiveStartedAt(Date.now());
      setOutgoingWaitingPk(null);
      setActivePkInviteId(null);
      setPkRunning(false);
      setIsLiveRunning(true);
      onShowToast(`Live started · ${currentMode} • Tap PK anytime to challenge live hosts`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to start live room');
    } finally {
      setStartingLive(false);
    }
  };

  const handleEndLive = async () => {
    clearPendingSimAcceptTimer();
    setSummaryModalOpen(false);
    setThreeLinesOpen(false);
    setGiftBoxOpen(false);
    setPkConnectOpen(false);
    setOutgoingWaitingPk(null);
    setInspectedUser(null);
    setViewersModalOpen(false);
    setShareSheetOpen(false);
    setSelectedSeatIdx(null);

    if (activePkInviteId) {
      try {
        await respondPkInvite({ inviteId: activePkInviteId, status: 'ended' });
      } catch {
        // ignore cleanup error
      }
      setActivePkInviteId(null);
    }

    const rid = activeRoom?.roomId;
    if (rid && user && activeRoom?.hostUid === user.uid) {
      try {
        await updateLiveRoomSession(rid, { status: 'ended' });
        onLiveEnded?.(rid);
      } catch {
        // non-blocking cleanup
      }
    }

    if (watchingRoom) {
      onClose();
      return;
    }
    setActiveRoom(null);
    setPkRunning(false);
    setCurrentMode('Live');
    setIsLiveRunning(false);
    onShowToast('Live stream ended');
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = chatInput.trim();
    if (!txt) return;
    setChatItems((prev) => [
      ...prev.slice(-28),
      { id: `cm_${Date.now()}`, user: hostProfile, text: txt, kind: 'chat', level: 34 },
    ]);
    setChatInput('');

    if (activeRoom?.roomId && user) {
      try {
        await sendLiveRoomMessage({
          roomId: activeRoom.roomId,
          senderUid: user.uid,
          senderName: effectiveName,
          text: txt,
        });
      } catch {
        // ignore offline echo error
      }
    }
  };

  const triggerBigEmoji = (item: { id: string; emoji: string; label: string }) => {
    const id = Date.now() + Math.random();
    setBigBursts((prev) => [...prev.slice(-4), { id, glyph: item.emoji }]);
    window.setTimeout(() => {
      setBigBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1700);
    setChatItems((prev) => [
      ...prev.slice(-28),
      { id: `be_${Date.now()}`, user: hostProfile, text: `${item.emoji} ${item.label}`, kind: 'chat', level: 34 },
    ]);
    onShowToast(`Sent ${item.emoji} ${item.label}`);
  };

  // Connected Admin Gift Box transaction handler
  const handleSendVirtualGift = async (gift: VirtualGiftRecord, qty: number) => {
    const cleanQty = Math.max(1, Math.min(999, Math.round(qty || 1)));
    const totalCost = gift.diamondPrice * cleanQty;
    const totalBeans = gift.beansReward * cleanQty;
    const hostUid = activeRoom?.hostUid || watchingRoom?.hostUid || hostProfile.uid;
    const hostName = activeRoom?.hostName || watchingRoom?.hostName || effectiveName;

    if (effectiveDiamonds < totalCost) {
      onShowToast('Not enough Diamonds. Recharge first.');
      setGiftBoxOpen(false);
      setDiamondShopOpen(true);
      return;
    }

    if (user) {
      setSendingGift(true);
      try {
        await sendVirtualGiftTransaction({
          senderUid: user.uid,
          senderName: effectiveName,
          hostUid,
          hostName,
          gift,
          qty: cleanQty,
          roomId: currentRoomId,
          roomType: 'creator_studio',
        });
      } catch (err) {
        onShowToast(err instanceof Error ? err.message : 'Unable to send virtual gift');
        setSendingGift(false);
        return;
      } finally {
        setSendingGift(false);
      }
    } else {
      setLocalCoinBalance((c) => Math.max(0, c - totalCost));
      const localEv: RoomGiftEventRecord = {
        eventId: `local_gevt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        roomId: currentRoomId,
        roomType: 'creator_studio',
        senderUid: 'local_guest',
        senderName: effectiveName,
        hostUid,
        hostName,
        giftId: gift.giftId,
        giftName: gift.name,
        thumbnailUrl: gift.thumbnailUrl,
        animationUrl: gift.animationUrl,
        animationType: gift.animationType,
        durationSeconds: gift.durationSeconds,
        qty: cleanQty,
        diamondsSpent: totalCost,
        beansEarned: totalBeans,
        createdAtMs: Date.now(),
      };
      setLocalGiftEvents((prev) => [...prev.slice(-15), localEv]);
    }

    if (currentMode === 'Multi PK' || currentMode === '1V1 PK') {
      const nextLeftScore = leftScore + totalBeans;
      setPkParticipants((prev) =>
        prev.map((p, idx) => (idx === 0 ? { ...p, score: p.score + totalBeans } : p))
      );
      if (activePkInviteId) {
        boostPkInviteScore({
          inviteId: activePkInviteId,
          fromScore: nextLeftScore,
          toScore: rightScore,
        }).catch(() => {});
      }
    }

    setGiftBoxOpen(false);
    setLiveSessionBeans((prev) => prev + totalBeans);
    setChatItems((prev) => [
      ...prev.slice(-28),
      {
        id: `gf_${Date.now()}`,
        user: hostProfile,
        text: `Sent 🎁 ${gift.name} ×${cleanQty} (+${totalBeans.toLocaleString()} Beans)`,
        kind: 'gift',
        level: 34,
      },
    ]);
    onShowToast(`Sent ${gift.name} ×${cleanQty} → ${hostName}`);
  };

  // Apply Moderation Action inside Half-Screen Profile Sheet
  const applyModeration = (action: 'Kickout' | 'Mute' | 'Block' | 'Make Admin') => {
    if (!inspectedUser) return;
    if (action === 'Kickout') {
      setChatItems((prev) => prev.filter((c) => c.user.userId !== inspectedUser.userId));
      setAllViewers((prev) => prev.filter((v) => v.userId !== inspectedUser.userId));
      setRotatingViewers((prev) => prev.filter((v) => v.userId !== inspectedUser.userId));
      setSeatSlots((prev) =>
        prev.map((s) =>
          s.guest && s.guest.userId === inspectedUser.userId ? { ...s, guest: null } : s
        )
      );
      setInspectedUser(null);
      onShowToast(`${inspectedUser.name} kicked out`);
      return;
    }

    const patchField =
      action === 'Mute' ? 'muted' : action === 'Block' ? 'blocked' : 'admin';
    const nextVal = !inspectedUser[patchField];

    setInspectedUser((prev) => (prev ? { ...prev, [patchField]: nextVal } : null));
    setAllViewers((prev) =>
      prev.map((v) => (v.userId === inspectedUser.userId ? { ...v, [patchField]: nextVal } : v))
    );
    setSeatSlots((prev) =>
      prev.map((s) =>
        s.guest && s.guest.userId === inspectedUser.userId
          ? { ...s, guest: { ...s.guest, [patchField]: nextVal } }
          : s
      )
    );
    if (action === 'Mute') {
      setPkParticipants((prev) =>
        prev.map((p) => (p.userId === inspectedUser.userId ? { ...p, muted: nextVal } : p))
      );
    }
    onShowToast(`${inspectedUser.name} ${action}: ${nextVal ? 'ON' : 'OFF'}`);
  };

  // Merge Firestore live comments + studio comments & filter by All / Room / Chat rail
  const mergedComments = useMemo(() => {
    const remote = liveMessages.map((m) => ({
      id: m.id,
      user: {
        id: m.senderUid,
        uid: m.senderUid,
        name: m.senderName,
        userId: m.senderPublicId || getMeeiPublicId(m.senderUid),
        idLevel: 'Lv. 18',
        avatar: DEFAULT_AVATAR,
      } as StudioPersonProfile,
      text: m.text,
      kind: 'chat' as const,
      level: 18,
    }));
    const blockedUids = new Set(
      allViewers.filter((v) => v.blocked).map((v) => v.userId)
    );
    return [...chatItems, ...remote]
      .filter((c) => !blockedUids.has(c.user.userId))
      .filter((c) => {
        const k = c.kind || 'chat';
        if (chatFilterTab === 'chat') return k === 'chat';
        if (chatFilterTab === 'room') return k === 'join' || k === 'gift' || k === 'notice';
        return true;
      })
      .slice(-6);
  }, [chatItems, liveMessages, allViewers, chatFilterTab]);

  const topSupporters = useMemo(() => {
    const baseLabels = ['999.9K', '482.5K', '128.0K'];
    return rotatingViewers.slice(0, 2).map((v, idx) => ({
      viewer: v,
      scoreLabel: baseLabels[idx] || '48.0K',
    }));
  }, [rotatingViewers]);

  // Strict 18+ Safety Age Gate (preserved)
  if (!canAccessLive18Plus) {
    return (
      <div
        style={{ backgroundColor: theme.canvasBg, color: theme.textPrimary }}
        className="w-full h-full flex flex-col items-center justify-center p-6 text-center space-y-4"
      >
        <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/50 flex items-center justify-center text-amber-300">
          <Lock className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-extrabold">
          {isPermanentlyUnder18 ? 'Broadcasting Disabled (Under 18)' : 'Verify Age 18+ for Creator Studio'}
        </h2>
        <p className="text-xs max-w-xs" style={{ color: theme.textSecondary }}>
          {isPermanentlyUnder18
            ? `Your account age (${userPrivacy?.verifiedAge}) is under 18. Creator Studio is disabled.`
            : 'MEEi Live, Multi PK, Audio & Private Rooms require confirmed age 18 or older.'}
        </p>
        {!isPermanentlyUnder18 && onUpdatePrivacy && (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const parsed = Math.floor(Number(ageGateInput) || 0);
              if (parsed < 13 || parsed > 110) {
                onShowToast('Enter valid age (13–110)');
                return;
              }
              const base = userPrivacy || getDefaultUserPrivacySettings();
              await onUpdatePrivacy({
                ...base,
                verifiedAge: parsed,
                age18Confirmed: parsed >= 18,
                updatedAtMs: Date.now(),
              });
              onShowToast(parsed >= 18 ? '18+ verified! Opening Studio' : 'Under 18 saved');
            }}
            className="flex items-center gap-2 w-full max-w-xs"
          >
            <input
              type="number"
              min={13}
              max={110}
              value={ageGateInput}
              onChange={(e) => setAgeGateInput(e.target.value)}
              className="flex-1 rounded-xl border border-amber-400/40 bg-black/40 px-3 py-2 text-xs font-bold text-white"
            />
            <button type="submit" className="px-4 py-2 rounded-xl studio-gold-btn text-xs font-extrabold cursor-pointer">
              Confirm
            </button>
          </form>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-5 py-2.5 rounded-xl bg-white/10 text-xs font-extrabold cursor-pointer"
        >
          Back to App
        </button>
      </div>
    );
  }

  const mmStr = String(Math.floor(pkSecondsLeft / 60)).padStart(2, '0');
  const ssStr = String(pkSecondsLeft % 60).padStart(2, '0');
  const isSeatMode = currentMode === 'Audio Room' || currentMode === 'Private Room';
  const elapsedSec = Math.max(1, Math.floor((Date.now() - liveStartedAt) / 1000));
  const elapsedFormatted = `${String(Math.floor(elapsedSec / 60)).padStart(2, '0')}:${String(
    elapsedSec % 60
  ).padStart(2, '0')}`;

  const cardBg = isLightMode ? '#FFFFFF' : theme.cardBg;
  const surfaceBg = isLightMode ? '#F8F7F4' : theme.elevBg;
  const borderCol = isLightMode ? '#ECEAE4' : theme.borderSubtle;
  const inkPrimary = isLightMode ? '#060606' : theme.textPrimary;
  const inkMuted = isLightMode ? '#5A5852' : theme.textMuted;
  const goldAccent = isLightMode ? '#9A7214' : '#F6E27A';

  return (
    <div className="relative w-full h-full flex flex-col bg-[#0A0A0E] text-[#FFF6EB] overflow-hidden select-none">
      {/* Big-Screen Virtual Gift Overlay (Admin Managed Lottie/MP4/WebP) */}
      <BigScreenGiftOverlay events={combinedGiftEvents} />

      {/* ===================================================================
           (1) PRE-LIVE STUDIO SCREEN
           =================================================================== */}
      {!isLiveRunning ? (
        <section className="relative flex-1 w-full h-full bg-[#0B0B0F] flex flex-col justify-between overflow-hidden">
          <video
            ref={preVideoRef}
            autoPlay
            playsInline
            muted
            style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
            className={`absolute inset-0 w-full h-full object-cover z-0 ${
              usingHardwareCamera ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
          />
          <canvas
            ref={preCanvasRef}
            style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
            className={`absolute inset-0 w-full h-full object-cover z-0 ${
              usingHardwareCamera ? 'opacity-0 pointer-events-none' : 'opacity-100'
            }`}
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#060606]/92 via-black/15 to-[#060606]/72 pointer-events-none z-10" />

          {/* Locked Center Framing Guide */}
          {stabilizerLocked && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              <div className="w-40 h-52 rounded-3xl border border-[#F6E27A]/30 relative">
                <span className="w-3 h-3 border-t-2 border-l-2 border-[#F6E27A]/80 absolute top-0 left-0 rounded-tl-sm" />
                <span className="w-3 h-3 border-t-2 border-r-2 border-[#F6E27A]/80 absolute top-0 right-0 rounded-tr-sm" />
                <span className="w-3 h-3 border-b-2 border-l-2 border-[#F6E27A]/80 absolute bottom-0 left-0 rounded-bl-sm" />
                <span className="w-3 h-3 border-b-2 border-r-2 border-[#F6E27A]/80 absolute bottom-0 right-0 rounded-br-sm" />
              </div>
            </div>
          )}

          {/* Top Bar: Close + HD 1080P + Camera Retry + Studio Cam */}
          <div className="relative z-20 px-3 pt-3 space-y-2">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    stopHardwareCamera();
                    onClose();
                  }}
                  aria-label="Back to App"
                  className="w-7 h-7 rounded-full bg-[#0E0E12]/88 border border-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const next = hdProfile === '1080p' ? '720p' : '1080p';
                    setHdProfile(next);
                    if (usingHardwareCamera) {
                      startOrRetryHardwareCamera(false, facingModePref, activeDeviceIdRef.current || undefined, next);
                    }
                    onShowToast(`Quality: HD ${next.toUpperCase()}`);
                  }}
                  className="px-2.5 py-1 rounded-full bg-[#0E0E12]/88 border border-[#F6E27A]/55 text-[10px] font-mono font-extrabold text-[#F6E27A] flex items-center gap-1.5 cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      usingHardwareCamera ? 'bg-emerald-400' : 'bg-amber-300'
                    }`}
                  />
                  <span>HD {hdProfile.toUpperCase()}</span>
                  <span className="text-white/40">•</span>
                  <span>{stabilizerLocked ? '0° LOCKED' : '0° OPEN'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1">
                {isAdmin && onOpenAdminPanel && (
                  <button
                    type="button"
                    onClick={() => onOpenAdminPanel('sa_hub')}
                    className="px-2 py-1 rounded-full bg-[#060606] border border-[#D4AF37]/80 text-[#F6E27A] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-3 h-3" />
                    <span>SA</span>
                  </button>
                )}
                {currentMode !== 'Audio Room' && (
                  <div className="flex items-center rounded-full bg-[#0E0E12]/90 border border-white/25 p-0.5">
                    <button
                      type="button"
                      onClick={() => handleSelectCameraFacing('user')}
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold transition cursor-pointer ${
                        facingModePref === 'user'
                          ? 'bg-[#F6E27A] text-[#060606]'
                          : 'text-white/85 hover:text-white'
                      }`}
                    >
                      Front
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSelectCameraFacing('environment')}
                      className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold transition cursor-pointer ${
                        facingModePref === 'environment'
                          ? 'bg-[#F6E27A] text-[#060606]'
                          : 'text-white/85 hover:text-white'
                      }`}
                    >
                      Back
                    </button>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => startOrRetryHardwareCamera(true)}
                  className="px-2.5 py-1 rounded-full bg-[#F6E27A] hover:bg-[#FBE98E] text-[#060606] text-[10px] font-extrabold flex items-center gap-1 shadow cursor-pointer"
                >
                  <Video className="w-3 h-3" />
                  <span>{cameraStarting ? 'Starting...' : usingHardwareCamera ? 'Cam On' : 'Start Cam'}</span>
                </button>
              </div>
            </div>

            {/* Camera Status Banner */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0E0E12]/82 backdrop-blur-md border border-white/15 px-2.5 py-1">
              <span className="text-[10px] font-semibold text-white/90 truncate">
                {cameraStatusMsg}
                {detectedLensCount >= 2 ? ' • Front/Back ready' : ''}
              </span>
              <button
                type="button"
                onClick={() => {
                  setStabilizerLocked((v) => {
                    onShowToast(!v ? 'Steady Lock ON (0° Upright)' : 'Steady Lock OFF');
                    return !v;
                  });
                }}
                className="text-[9px] font-extrabold text-[#F6E27A] shrink-0 cursor-pointer"
              >
                {stabilizerLocked ? 'Steady Lock: ON' : 'Steady Lock: OFF'}
              </button>
            </div>

            {/* One-tap hardware camera activation overlay if camera hasn't started yet */}
            {!usingHardwareCamera && currentMode !== 'Audio Room' && !watchingRoom && (
              <div className="flex items-center justify-center pt-1">
                <button
                  type="button"
                  onClick={() => startOrRetryHardwareCamera(true)}
                  className="px-3.5 py-2 rounded-2xl bg-[#0E0E12]/90 hover:bg-[#171720] border border-[#F6E27A]/70 text-white shadow-xl flex items-center gap-2 cursor-pointer"
                >
                  <Camera className="w-4 h-4 text-[#F6E27A] shrink-0" />
                  <div className="text-left">
                    <p className="text-[11px] font-extrabold text-[#F6E27A] leading-tight">
                      {cameraStarting
                        ? `Starting ${facingModePref === 'user' ? 'Front' : 'Back'} Camera...`
                        : cameraPermissionDenied
                        ? 'Allow & Start Camera'
                        : 'Tap to Start Camera Preview'}
                    </p>
                    <p className="text-[9px] text-white/75 leading-tight">
                      Preview Front or Back camera before going Live
                    </p>
                  </div>
                </button>
              </div>
            )}

            {/* Pre-Live 3 Modes Only: Go Live first, then send PK Requests in-live (BIGO style) */}
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0E0E12]/84 backdrop-blur-md border border-white/15">
              {(
                [
                  { id: 'Live', label: 'Live' },
                  { id: 'Audio Room', label: 'Audio Room' },
                  { id: 'Private Room', label: 'Private Room' },
                ] as Array<{ id: StudioModeLabel; label: string }>
              ).map((m) => {
                const active = currentMode === m.id;
                return (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setCurrentMode(m.id)}
                    className={`py-2 rounded-xl text-[10.5px] font-extrabold transition truncate cursor-pointer ${
                      active
                        ? 'bg-[#F6E27A] text-[#060606]'
                        : 'text-[#FFFDF7] hover:bg-white/10'
                    }`}
                  >
                    {m.label}
                  </button>
                );
              })}
            </div>

            <div className="rounded-xl bg-[#0E0E12]/72 border border-[#F6E27A]/35 px-3 py-1.5 flex items-center justify-between gap-2">
              <span className="text-[10px] font-bold text-white/85 flex items-center gap-1.5">
                <Swords className="w-3 h-3 text-[#F6E27A] shrink-0" />
                <span>Go Live first — tap PK in-live to challenge live hosts</span>
              </span>
            </div>

            {/* Audio & Private Room Setup: Strictly 6, 9, 12 Seats + Passcode */}
            {(currentMode === 'Audio Room' || currentMode === 'Private Room') && (
              <div className="rounded-2xl bg-[#0E0E12]/88 backdrop-blur-md border border-[#F6E27A]/50 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                    ROOM SEATS
                  </span>
                  <div className="flex items-center gap-1">
                    {([6, 9, 12] as SeatCountOption[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setSeatTotal(sz);
                          onShowToast(`${sz} Seats selected`);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-extrabold cursor-pointer ${
                          seatTotal === sz
                            ? 'bg-[#F6E27A] text-[#060606]'
                            : 'bg-white/10 text-white'
                        }`}
                      >
                        {sz} Seats
                      </button>
                    ))}
                  </div>
                </div>

                {currentMode === 'Private Room' && (
                  <div className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5">
                    <KeyRound className="w-3.5 h-3.5 text-[#F6E27A] shrink-0" />
                    <input
                      type="text"
                      value={roomPasscode}
                      onChange={(e) => setRoomPasscode(e.target.value)}
                      placeholder="Enter room passcode..."
                      className="flex-1 bg-transparent text-xs font-mono font-bold text-white placeholder-white/50 focus:outline-none min-w-0"
                    />
                    <span className="text-[9px] font-mono text-white/75 truncate">
                      meei.live/{roomPasscode || 'MEEI-888'}
                    </span>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Lower Studio Controls + 4x2 Icon Grid + Go Live */}
          <div className="relative z-20 px-4 pb-5 pt-2 space-y-2.5">
            <div className="space-y-0.5">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F6E27A]">
                {currentMode === 'Live'
                  ? 'SOLO LIVE · HD 1080P CENTER LOCK'
                  : currentMode === 'Audio Room'
                  ? `VOICE STAGE · ${seatTotal} LUXURY SEATS`
                  : `PRIVATE ROOM · PASSCODE & ${seatTotal} SEATS`}
              </p>
              <h1 className="text-xl font-extrabold text-white/95 leading-tight">
                {currentMode === 'Live'
                  ? 'MEEi Creator Live Studio'
                  : currentMode === 'Audio Room'
                  ? 'MEEi Audio Room'
                  : 'MEEi Private Room'}
              </h1>
              <p className="text-[11px] font-bold text-white/80 leading-snug">
                {currentMode === 'Audio Room' || currentMode === 'Private Room'
                  ? 'Choose 6, 9, or 12 luxury voice seats • Admin Gift Box & room controls'
                  : 'Go Live first, then challenge live hosts to 1V1 or Multi PK • 8-Preset Filters Kit'}
              </p>
            </div>

            {/* Editable Room Title + Active Filter Pill */}
            <div className="flex items-center gap-2 rounded-2xl bg-white/[0.14] backdrop-blur-md border border-white/20 px-3 py-2">
              <Sparkles className="w-3.5 h-3.5 text-[#F6E27A] shrink-0" />
              <input
                type="text"
                value={roomTopic}
                onChange={(e) => setRoomTopic(e.target.value)}
                placeholder="Enter live room title..."
                className="flex-1 bg-transparent text-xs font-bold text-white placeholder-white/60 focus:outline-none min-w-0"
              />
              <span className="px-2 py-0.5 rounded-full bg-white/15 text-[#F6E27A] text-[9px] font-extrabold shrink-0">
                {filterKit.name}
              </span>
            </div>

            {/* 4x2 Translucent Toolbar Above Go Live */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => startOrRetryHardwareCamera(true)}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {usingHardwareCamera ? 'Restart Cam' : 'Start Cam'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleFlipCamera}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {facingModePref === 'user' ? 'Front → Back' : 'Back → Front'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const idx =
                    (FILTER_KIT_PRESETS.findIndex((p) => p.id === activePresetId) + 1) %
                    FILTER_KIT_PRESETS.length;
                  applyFilterPreset(FILTER_KIT_PRESETS[idx].id);
                }}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">Filters Kit</span>
              </button>

              <button
                type="button"
                onClick={() => setStabilizerLocked((v) => !v)}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">Steady Lock</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  const next = hdProfile === '1080p' ? '720p' : '1080p';
                  setHdProfile(next);
                  if (usingHardwareCamera) {
                    startOrRetryHardwareCamera(
                      false,
                      facingModePref,
                      activeDeviceIdRef.current || undefined,
                      next
                    );
                  }
                  onShowToast(`Quality: HD ${next.toUpperCase()}`);
                }}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  HD {hdProfile.toUpperCase()}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentMode('Audio Room')}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {seatTotal} Seats
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShareSheetOpen(true)}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">Share/Invite</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setMicActive((m) => {
                    onShowToast(!m ? 'Mic ON' : 'Mic Muted');
                    return !m;
                  });
                }}
                className="py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] border border-white/20 text-white flex flex-col items-center gap-1 cursor-pointer"
              >
                {micActive ? (
                  <Mic className="w-3.5 h-3.5 text-[#F6E27A]" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-rose-300" />
                )}
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {micActive ? 'Mic On' : 'Muted'}
                </span>
              </button>
            </div>

            <button
              type="button"
              disabled={startingLive}
              onClick={handleGoLive}
              className="w-full py-3.5 rounded-2xl bg-[#F6E27A] hover:bg-[#FBE98E] text-[#060606] text-sm font-extrabold tracking-wide shadow-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
            >
              <Radio className="w-4 h-4" />
              <span>
                {startingLive
                  ? 'Starting Live...'
                  : currentMode === 'Live'
                  ? 'Go Live'
                  : `Go Live · ${currentMode}`}
              </span>
            </button>
          </div>
        </section>
      ) : (
        /* ===================================================================
           (2) ACTIVE LIVE STUDIO SCREEN (Full-bleed Streaming HUD)
           =================================================================== */
        <section className="relative flex-1 w-full h-full bg-[#0A0A0E] flex flex-col justify-between overflow-hidden">
          {/* Solo Live Full-Screen Background */}
          {currentMode === 'Live' && (
            <div className="absolute inset-0 z-0 pointer-events-none">
              <video
                ref={soloVideoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`absolute inset-0 w-full h-full object-cover ${
                  usingHardwareCamera ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
              <canvas
                ref={soloCanvasRef}
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`absolute inset-0 w-full h-full object-cover ${
                  usingHardwareCamera ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-black/55 via-transparent to-black/75" />
            </div>
          )}

          {/* Top Bar: Host Capsule (Avatar + Name + Viewers + Follow/Invite) | Gold Winged Emblem | Top Supporters | Audience + X */}
          <header className="relative z-30 px-3 pt-3 pb-1 flex items-center justify-between gap-1.5 shrink-0">
            {/* Left Host Capsule */}
            <div className="flex items-center gap-1.5 rounded-full bg-black/48 backdrop-blur-md border border-white/15 p-1 pr-1.5 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setManageModOpen(false);
                  setInspectedUser(hostProfile);
                }}
                className="flex items-center gap-1.5 min-w-0 text-left cursor-pointer"
              >
                <div className="w-8 h-8 rounded-full p-[1.5px] bg-gradient-to-br from-[#FDE047] via-[#F59E0B] to-[#EC4899] shrink-0">
                  <ResilientImage
                    src={activeRoom?.hostAvatar || effectiveAvatar}
                    alt="Host Avatar"
                    fallbackLabel={effectiveName}
                    className="w-full h-full rounded-full object-cover bg-[#0E0E12]"
                  />
                </div>
                <div className="min-w-0 pr-0.5">
                  <p className="text-[11px] font-extrabold text-white truncate max-w-[78px] leading-tight">
                    {activeRoom?.hostName || effectiveName}
                  </p>
                  <p className="text-[9.5px] font-semibold text-white/85 flex items-center gap-1 tabular-nums leading-tight">
                    <Users className="w-2.5 h-2.5 text-white/75 shrink-0" />
                    <span>{viewersTotal.toLocaleString()}</span>
                  </p>
                </div>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (watchingRoom) {
                    handleFollowToggle(
                      watchingRoom.hostUid,
                      watchingRoom.hostName || effectiveName
                    );
                  } else {
                    setShareSheetOpen(true);
                  }
                }}
                aria-label={watchingRoom ? 'Follow Host' : 'Invite Viewers'}
                className="w-7 h-7 rounded-full bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white flex items-center justify-center shrink-0 shadow cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Center-Right: Gold Winged Crest + Top Supporters + Viewers + Close */}
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => setHourRankModalOpen(true)}
                aria-label="Open Host Hour Rank"
                className="shrink-0 hover:scale-105 transition-transform cursor-pointer"
              >
                <WingedRankCrest />
              </button>

              <div className="flex items-center gap-1">
                {topSupporters.map(({ viewer, scoreLabel }, idx) => (
                  <button
                    key={viewer.id}
                    type="button"
                    onClick={() => {
                      setManageModOpen(false);
                      setInspectedUser(viewer);
                    }}
                    title={`${viewer.name} · ${scoreLabel}`}
                    className="relative flex flex-col items-center shrink-0 cursor-pointer"
                  >
                    <div
                      className={`w-7 h-7 rounded-full p-[1.5px] overflow-hidden ${
                        idx === 0
                          ? 'bg-gradient-to-br from-[#FDE047] to-[#D97706]'
                          : 'bg-gradient-to-br from-[#A855F7] to-[#6366F1]'
                      }`}
                    >
                      <ResilientImage
                        src={viewer.avatar}
                        alt={viewer.name}
                        fallbackLabel={viewer.name}
                        className="w-full h-full rounded-full object-cover"
                      />
                    </div>
                    <span
                      className={`-mt-1.5 px-1 rounded-full text-[7px] font-black tabular-nums leading-tight shadow ${
                        idx === 0
                          ? 'bg-[#FACC15] text-[#1C1917]'
                          : 'bg-[#7C3AED] text-white'
                      }`}
                    >
                      {scoreLabel}
                    </span>
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setViewersModalOpen(true)}
                aria-label="Active Viewers"
                className="w-7 h-7 rounded-full bg-black/40 border border-white/15 text-white flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Users className="w-3.5 h-3.5" />
              </button>

              {isAdmin && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => onOpenAdminPanel('sa_hub')}
                  className="px-1.5 h-7 rounded-full bg-black/55 border border-[#D4AF37]/80 text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-0.5 cursor-pointer"
                  title="SA Admin Hub"
                >
                  <Shield className="w-2.5 h-2.5" />
                  <span>SA</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setSummaryModalOpen(true)}
                aria-label="End Live Stream"
                className="w-7 h-7 rounded-full bg-black/40 border border-white/20 text-white flex items-center justify-center shadow cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Sub-Header Strip: Hour NO. 12 + Level/Earnings + Gift Goal + Chest Timer | Floating Host Rank LINK Card */}
          <div className="relative z-20 px-3 pt-0.5 pb-1 flex items-start justify-between gap-2 shrink-0">
            <div className="flex flex-col gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <button
                  type="button"
                  onClick={() => setHourRankModalOpen(true)}
                  className="px-2 py-0.5 rounded-full bg-gradient-to-r from-[#EA580C]/92 to-[#F59E0B]/88 text-white text-[9.5px] font-extrabold flex items-center gap-1 shadow cursor-pointer"
                >
                  <Flame className="w-3 h-3 text-[#FEF08A] shrink-0" />
                  <span className="whitespace-nowrap">Hour NO. 12</span>
                </button>

                <button
                  type="button"
                  onClick={() => setHourRankModalOpen(true)}
                  className="px-2 py-0.5 rounded-full bg-black/48 backdrop-blur-md border border-white/15 text-white text-[9.5px] font-bold flex items-center gap-1.5 tabular-nums cursor-pointer"
                >
                  <span className="px-1 py-[0.5px] rounded-full bg-gradient-to-r from-[#E11D48] to-[#F97316] text-[8px] font-black text-white">
                    34
                  </span>
                  <span>{liveSessionBeans.toLocaleString()}</span>
                </button>

                {!watchingRoom && currentMode === 'Live' && !usingHardwareCamera && (
                  <button
                    type="button"
                    onClick={() => startOrRetryHardwareCamera(true)}
                    className="px-2 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Video className="w-2.5 h-2.5" />
                    <span>Cam On</span>
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setGiftBoxOpen(true)}
                  className="px-2 py-1 rounded-xl bg-black/48 backdrop-blur-md border border-white/15 flex items-center gap-1.5 text-left cursor-pointer"
                >
                  <span className="w-5 h-5 rounded-lg bg-gradient-to-br from-[#F43F5E] to-[#FB923C] flex items-center justify-center shrink-0">
                    <Gift className="w-3 h-3 text-white" />
                  </span>
                  <div className="leading-tight">
                    <p className="text-[9px] font-extrabold text-white whitespace-nowrap">Gift Goal</p>
                    <p className="text-[8px] font-mono text-white/75 tabular-nums">
                      {Math.min(100, Math.round((liveSessionBeans % 10000) / 100))}% · Tap 🎁
                    </p>
                  </div>
                </button>

                <button
                  type="button"
                  onClick={() => setDiamondShopOpen(true)}
                  className="flex flex-col items-center cursor-pointer"
                  title="Lucky Bonus Chest"
                >
                  <div className="w-7 h-6 rounded-lg bg-gradient-to-b from-[#FDE047] via-[#D97706] to-[#78350F] border border-[#FEF08A]/70 flex items-center justify-center shadow">
                    <Crown className="w-3.5 h-3.5 text-[#451A03]" />
                  </div>
                  <span className="-mt-1 px-1.5 py-[1px] rounded-full bg-black/75 border border-[#FACC15]/40 text-[#FEF08A] text-[8px] font-mono font-extrabold tabular-nums">
                    {String(Math.floor(chestSecondsLeft / 60)).padStart(2, '0')}:
                    {String(chestSecondsLeft % 60).padStart(2, '0')}
                  </span>
                </button>
              </div>
            </div>

            {/* Right Floating Host Rank / PK LINK Badge */}
            {!isSeatMode && (
              <button
                type="button"
                onClick={() => {
                  setGiftBoxOpen(false);
                  setThreeLinesOpen(false);
                  setTargetMultiSlotId(undefined);
                  setPkConnectTab(currentMode === 'Multi PK' ? 'multi' : '1v1');
                  setPkConnectOpen(true);
                }}
                className="shrink-0 rounded-xl bg-gradient-to-br from-[#7C3AED] via-[#C026D3] to-[#DB2777] border border-white/40 px-2.5 py-1.5 shadow-[0_6px_20px_rgba(168,85,247,0.45)] flex flex-col items-center hover:brightness-110 transition cursor-pointer"
              >
                <div className="flex items-center gap-1">
                  <Crown className="w-3 h-3 text-[#FDE047] shrink-0" />
                  <span className="text-[9.5px] font-black text-white whitespace-nowrap">
                    Host Rank
                  </span>
                </div>
                <span className="mt-0.5 px-2 py-[1px] rounded-md bg-white/25 border border-white/30 text-[8.5px] font-black tracking-wider text-white">
                  LINK
                </span>
              </button>
            )}
          </div>

          {/* SA Stream Marquee (when enabled by Admin) */}
          {activeStreamTicker?.active && activeStreamTicker.text && (
            <div className="relative z-20 mx-3 mb-1 rounded-full bg-[#060606]/85 border border-[#D4AF37]/60 px-3 py-0.5 overflow-hidden shrink-0">
              <p className="meei-marquee-medium text-[9.5px] font-extrabold text-[#F6E27A]">
                👑 {activeStreamTicker.text}
              </p>
            </div>
          )}

          {/* Real-Time Incoming 1V1 / Multi PK Challenge Banner */}
          {pendingIncomingPk && (
            <div className="relative z-30 mx-3 mb-1.5 rounded-2xl bg-[#0E0E12]/95 border border-[#F6E27A] px-3 py-2 flex items-center justify-between gap-2 shadow-xl shrink-0">
              <div className="min-w-0">
                <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                  {pendingIncomingPk.pkMode === 'multi_pk' ? 'MULTI PK INVITE' : '1V1 PK CHALLENGE'}
                </p>
                <p className="text-[11px] font-extrabold text-white truncate">
                  {pendingIncomingPk.fromName} · {pendingIncomingPk.durationMin}m
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDeclinePkInvite(pendingIncomingPk)}
                  className="px-2 py-1 rounded-lg bg-white/10 text-white text-[10px] font-bold cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptPkInvite(pendingIncomingPk)}
                  className="px-2.5 py-1 rounded-lg bg-[#F6E27A] text-[#060606] text-[10px] font-extrabold cursor-pointer"
                >
                  Accept PK
                </button>
              </div>
            </div>
          )}

          {/* Outgoing PK Request Waiting Banner (Waiting for Invited Host to Accept) */}
          {outgoingWaitingPk && (
            <div className="relative z-30 mx-3 mb-1.5 rounded-2xl bg-[#0E0E12]/95 border border-[#F6E27A] px-3 py-2 flex items-center justify-between gap-2 shadow-xl shrink-0">
              <div className="flex items-center gap-2 min-w-0">
                <ResilientImage
                  src={outgoingWaitingPk.hostAvatar}
                  alt={outgoingWaitingPk.hostName}
                  fallbackLabel={outgoingWaitingPk.hostName}
                  className="w-8 h-8 rounded-full object-cover border border-[#F6E27A] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A] flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-amber-300 animate-ping" />
                    <span>
                      WAITING FOR ACCEPT ·{' '}
                      {outgoingWaitingPk.pkMode === 'multi' ? 'MULTI PK' : '1V1 PK'} (
                      {outgoingWaitingPk.durationMin}m)
                    </span>
                  </p>
                  <p className="text-[11px] font-extrabold text-white truncate">
                    Invited {outgoingWaitingPk.hostName} ·{' '}
                    {Math.max(
                      0,
                      Math.ceil((outgoingWaitingPk.expiresAtMs - waitingTickNow) / 1000)
                    )}
                    s
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleCancelOutgoingPk(false)}
                className="px-2.5 py-1 rounded-lg bg-rose-500/20 border border-rose-400/60 text-rose-200 text-[10px] font-extrabold shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Stage Body */}
          <div className="relative z-10 flex-1 w-full flex flex-col justify-between overflow-hidden px-3 py-1">
            {/* SOLO STAGE OVERLAY */}
            {currentMode === 'Live' && (
              <div className="relative flex-1 w-full flex flex-col justify-between pointer-events-none">
                {guestInSolo && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageModOpen(false);
                      setInspectedUser(INITIAL_VIEWERS[2]);
                    }}
                    className="pointer-events-auto self-end my-auto w-24 rounded-2xl bg-[#0E0E12]/90 border border-[#F6E27A] p-1.5 shadow-xl text-left cursor-pointer"
                  >
                    <div className="relative aspect-square rounded-xl overflow-hidden bg-[#181822]">
                      <ResilientImage
                        src={INITIAL_VIEWERS[2].avatar}
                        alt="Guest"
                        fallbackLabel="Guest"
                        className="w-full h-full object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[#F6E27A] text-[7px] font-extrabold">
                        GUEST
                      </span>
                    </div>
                    <p className="mt-1 text-[9px] font-extrabold text-white truncate">
                      {INITIAL_VIEWERS[2].name}
                    </p>
                  </button>
                )}
              </div>
            )}

            {/* ===============================================================
                 1V1 PK ARENA STAGE (HEAD-TO-HEAD DUEL WITH LIVE VIDEO & CONNECT)
                 =============================================================== */}
            {currentMode === '1V1 PK' && (
              <div className="w-full flex flex-col gap-1.5 shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    <span className="px-2 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold uppercase">
                      1V1 {pk1v1Variant === 'punishment_pk' ? 'PUNISH' : pk1v1Variant === 'official_1v1' ? 'OFFICIAL' : 'PK'}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetMultiSlotId(undefined);
                        setPkConnectTab('multi');
                        setPkConnectOpen(true);
                      }}
                      className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 text-white border border-white/25 text-[9px] font-extrabold cursor-pointer"
                    >
                      Invite Multi PK
                    </button>
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      aria-label="Switch Front or Back Camera"
                      className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 border border-white/25 text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                      <span>{facingModePref === 'user' ? 'Front' : 'Back'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetMultiSlotId(undefined);
                        setPkConnectTab('1v1');
                        setPkConnectOpen(true);
                      }}
                      className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 border border-[#D4AF37]/70 text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <Swords className="w-2.5 h-2.5" />
                      <span>+ Challenge Host</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleEndPkBattle}
                      className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[9px] font-extrabold cursor-pointer"
                    >
                      End PK
                    </button>
                  </div>
                </div>

                {/* Top 1V1 Split Score Progress Bar */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-mono font-extrabold px-0.5">
                    <span className="text-[#F6E27A]">{leftScore.toLocaleString()}</span>
                    <span className="text-sky-300">{rightScore.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full overflow-hidden bg-[#1D1D28] border border-white/25 flex">
                    <div
                      style={{ width: `${leftSplitPct}%` }}
                      className="h-full bg-gradient-to-r from-[#D97706] via-[#F6E27A] to-[#FBBF24] transition-all duration-300"
                    />
                    <div className="flex-1 h-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#EC4899]" />
                  </div>
                </div>

                {/* Big 2-Host Split Duel Arena */}
                <div className="relative w-full rounded-2xl overflow-hidden border border-[#D4AF37] bg-[#0B0B10] shadow-2xl">
                  {/* Top-Center PK Countdown Timer */}
                  <div className="pointer-events-auto absolute top-1.5 left-1/2 -translate-x-1/2 z-30">
                    <div className="px-2.5 py-0.5 rounded-full bg-[#060606]/92 text-[#F6E27A] border border-[#D4AF37] flex items-center gap-1 shadow-lg">
                      <Zap className="w-3 h-3 text-amber-300" />
                      <span className="text-[10px] font-mono font-extrabold">
                        PK {mmStr}:{ssStr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPkRunning((r) => !r)}
                        aria-label="Play/Pause PK Timer"
                        className="w-3.5 h-3.5 rounded-full bg-[#F6E27A] text-[#060606] flex items-center justify-center cursor-pointer"
                      >
                        {pkRunning ? <Pause className="w-2 h-2" /> : <Play className="w-2 h-2" />}
                      </button>
                    </div>
                  </div>

                  {/* Central Fire & Bijli Vertical Clash Beam */}
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-20 flex flex-col items-center justify-center">
                    <div className="w-1 h-full bg-gradient-to-b from-[#FFF296] via-[#FF8800] to-[#EC4899] shadow-[0_0_12px_rgba(255,136,0,0.95)]" />
                    <Zap className="w-4 h-4 text-[#FFF7B2] fill-[#38BDF8] absolute top-1/2 -translate-y-1/2 drop-shadow-[0_0_8px_rgba(56,189,248,0.95)]" />
                  </div>

                  <div className="grid grid-cols-2 gap-[1.5px] bg-[#D4AF37]/40">
                    {[visibleLeftHosts[0], visibleRightHosts[0]].map((cap) => {
                      if (!cap) return null;
                      const isLeft = cap.side === 'left';
                      const followed = isUidFollowed(cap.uid);
                      return (
                        <div
                          key={cap.id}
                          className="relative h-[238px] bg-[#14141C] overflow-hidden border border-white/15"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setManageModOpen(false);
                              setInspectedUser({
                                id: cap.id,
                                uid: cap.uid,
                                name: cap.name,
                                userId: cap.userId,
                                idLevel: cap.idLevel,
                                avatar: cap.avatar,
                                muted: cap.muted,
                              });
                            }}
                            className="absolute inset-0 w-full h-full cursor-pointer"
                          >
                            {isLeft && usingHardwareCamera ? (
                              <video
                                ref={pkHostVideoRef}
                                autoPlay
                                playsInline
                                muted
                                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ResilientImage
                                src={cap.photo}
                                alt={cap.name}
                                fallbackLabel={cap.name}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>

                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30 pointer-events-none" />

                          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-10">
                            <OrnateCrownCrest variant={isLeft ? 'gold' : 'crimson'} />
                          </div>

                          {cap.streak && (
                            <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-[#060606] text-[8.5px] font-extrabold shadow">
                              {cap.streak} Streak
                            </span>
                          )}

                          <div className="pointer-events-none absolute bottom-7 right-1.5 z-10">
                            <DragonEmblemBadge />
                          </div>

                          <div className="absolute bottom-1.5 inset-x-1.5 z-20 flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="w-4 h-4 rounded-full bg-black/75 border border-white/30 flex items-center justify-center shrink-0">
                                {cap.muted ? (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                ) : (
                                  <Mic className="w-2.5 h-2.5 text-emerald-300" />
                                )}
                              </span>
                              <span className="text-[10px] font-extrabold text-white truncate">
                                {cap.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {!isLeft && (
                                <button
                                  type="button"
                                  onClick={() => handleFollowToggle(cap.uid, cap.name)}
                                  className={`px-1.5 py-0.5 rounded-full text-[8px] font-extrabold cursor-pointer ${
                                    followed ? 'bg-white text-[#060606]' : 'bg-[#F6E27A] text-[#060606]'
                                  }`}
                                >
                                  {followed ? '✓' : '+'}
                                </button>
                              )}
                              <span
                                className={`text-[10px] font-mono font-extrabold ${
                                  isLeft ? 'text-[#F6E27A]' : 'text-sky-300'
                                }`}
                              >
                                {cap.score >= 1000
                                  ? `${(cap.score / 1000).toFixed(0)}K`
                                  : cap.score}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* 1V1 Score Boost Controls */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextLeft = leftScore + 250;
                      setPkParticipants((prev) =>
                        prev.map((p, idx) =>
                          idx === 0 ? { ...p, score: p.score + 250 } : p
                        )
                      );
                      if (activePkInviteId) {
                        boostPkInviteScore({
                          inviteId: activePkInviteId,
                          fromScore: nextLeft,
                          toScore: rightScore,
                        }).catch(() => {});
                      }
                    }}
                    className="px-2.5 py-1 rounded-xl bg-[#060606]/90 border border-[#D4AF37]/75 flex items-center gap-1.5 text-[9.5px] font-extrabold text-[#F6E27A] cursor-pointer"
                  >
                    <span>YOU (+250)</span>
                    <span className="font-mono text-white">{leftScore.toLocaleString()}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const nextRight = rightScore + 250;
                      setPkParticipants((prev) =>
                        prev.map((p, idx) =>
                          idx === 1 ? { ...p, score: p.score + 250 } : p
                        )
                      );
                      if (activePkInviteId) {
                        boostPkInviteScore({
                          inviteId: activePkInviteId,
                          fromScore: leftScore,
                          toScore: nextRight,
                        }).catch(() => {});
                      }
                    }}
                    className="px-2.5 py-1 rounded-xl bg-[#060606]/90 border border-sky-400/60 flex items-center gap-1.5 text-[9.5px] font-extrabold text-sky-300 cursor-pointer"
                  >
                    <span>OPPONENT (+250)</span>
                    <span className="font-mono text-white">{rightScore.toLocaleString()}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ===============================================================
                 MULTI-PK STAGE (BIGO REFERENCE CAPTAIN + SUB-HOST WINDOWS & 4 OR 6 HOSTS)
                 =============================================================== */}
            {currentMode === 'Multi PK' && (
              <div className="w-full flex flex-col gap-1.5 shrink-0">
                {/* Inline Quick Controls: 4 Hosts vs 6 Hosts + Invite Host + End PK */}
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {([4, 6] as MultiPkHostCount[]).map((count) => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => {
                          setPkHostCount(count);
                          onShowToast(`Multi PK grid set to ${count} Hosts`);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border transition cursor-pointer ${
                          pkHostCount === count
                            ? 'bg-[#F6E27A] text-[#060606] border-[#F6E27A]'
                            : 'bg-[#0E0E12]/85 text-white border-white/25'
                        }`}
                      >
                        {count} Hosts
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      aria-label="Switch Front or Back Camera"
                      className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 border border-white/25 text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                      <span>{facingModePref === 'user' ? 'Front' : 'Back'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetMultiSlotId(undefined);
                        setPkConnectTab('multi');
                        setPkConnectOpen(true);
                      }}
                      className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 border border-[#D4AF37]/60 text-[#F6E27A] text-[9px] font-extrabold cursor-pointer"
                    >
                      + Invite PK Host
                    </button>
                    <button
                      type="button"
                      onClick={handleEndPkBattle}
                      className="px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/50 text-rose-200 text-[9px] font-extrabold cursor-pointer"
                    >
                      End PK
                    </button>
                  </div>
                </div>

                {/* Top PK Split Score Progress Bar (Gold Left vs Crimson/Cyan Right) */}
                <div className="space-y-0.5">
                  <div className="flex items-center justify-between text-[10px] font-mono font-extrabold px-0.5">
                    <span className="text-[#F6E27A]">{leftScore.toLocaleString()}</span>
                    <span className="text-sky-300">{rightScore.toLocaleString()}</span>
                  </div>
                  <div className="w-full h-2.5 rounded-full overflow-hidden bg-[#1D1D28] border border-white/25 flex">
                    <div
                      style={{ width: `${leftSplitPct}%` }}
                      className="h-full bg-gradient-to-r from-[#D97706] via-[#F6E27A] to-[#FBBF24] transition-all duration-300"
                    />
                    <div className="flex-1 h-full bg-gradient-to-r from-[#2563EB] via-[#38BDF8] to-[#EC4899]" />
                  </div>
                </div>

                {/* Reference BIGO Multi-PK Grid: Top Row 2 Captain Frames + Bottom Row 2 (4-Host) or 4 (6-Host) Sub-Frames */}
                <div className="relative w-full rounded-2xl overflow-hidden border border-[#D4AF37] bg-[#0B0B10] shadow-2xl">
                  {/* Top-Center PK Countdown Timer */}
                  <div className="pointer-events-auto absolute top-1 left-1/2 -translate-x-1/2 z-30">
                    <div className="px-2 py-0.5 rounded-full bg-[#060606]/92 text-[#F6E27A] border border-[#D4AF37] flex items-center gap-1 shadow-lg">
                      <Zap className="w-3 h-3 text-amber-300" />
                      <span className="text-[10px] font-mono font-extrabold">
                        PK {mmStr}:{ssStr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPkRunning((r) => !r)}
                        aria-label="Play/Pause PK Timer"
                        className="w-3.5 h-3.5 rounded-full bg-[#F6E27A] text-[#060606] flex items-center justify-center cursor-pointer"
                      >
                        {pkRunning ? <Pause className="w-2 h-2" /> : <Play className="w-2 h-2" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const opts = [3, 5, 10, 15] as const;
                          const next = opts[(opts.indexOf(pkMinutes) + 1) % opts.length];
                          setPkMinutes(next);
                          setPkSecondsLeft(next * 60);
                        }}
                        className="px-1 rounded-full bg-white/15 text-[#F6E27A] text-[8px] font-mono font-extrabold cursor-pointer"
                      >
                        {String(pkMinutes).padStart(2, '0')}m
                      </button>
                    </div>
                  </div>

                  {/* Central Fire & Bijli Vertical Clash Beam Dividing Left & Right Teams */}
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-5 z-20 flex flex-col items-center justify-center">
                    <div className="w-1 h-full bg-gradient-to-b from-[#FFF296] via-[#FF8800] to-[#EC4899] shadow-[0_0_12px_rgba(255,136,0,0.95)]" />
                    <Zap className="w-4 h-4 text-[#FFF7B2] fill-[#38BDF8] absolute top-1/2 -translate-y-1/2 drop-shadow-[0_0_8px_rgba(56,189,248,0.95)]" />
                  </div>

                  {/* Top Row: 2 Big Captain Windows (Left Captain vs Right Captain) */}
                  <div className="grid grid-cols-2 gap-[1.5px] bg-[#D4AF37]/40">
                    {[visibleLeftHosts[0], visibleRightHosts[0]].map((cap) => {
                      if (!cap) return null;
                      const isLeft = cap.side === 'left';
                      const followed = isUidFollowed(cap.uid);
                      return (
                        <div
                          key={cap.id}
                          className="relative h-[156px] bg-[#14141C] overflow-hidden border border-white/15"
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setManageModOpen(false);
                              setInspectedUser({
                                id: cap.id,
                                uid: cap.uid,
                                name: cap.name,
                                userId: cap.userId,
                                idLevel: cap.idLevel,
                                avatar: cap.avatar,
                                muted: cap.muted,
                              });
                            }}
                            className="absolute inset-0 w-full h-full cursor-pointer"
                          >
                            {isLeft && usingHardwareCamera ? (
                              <video
                                ref={pkHostVideoRef}
                                autoPlay
                                playsInline
                                muted
                                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ResilientImage
                                src={cap.photo}
                                alt={cap.name}
                                fallbackLabel={cap.name}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </button>

                          <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-black/30 pointer-events-none" />

                          {/* Ornate Top-Center Crown Crest */}
                          <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-10">
                            <OrnateCrownCrest variant={isLeft ? 'gold' : 'crimson'} />
                          </div>

                          {/* Top-Left Streak Pill */}
                          {cap.streak && (
                            <span className="absolute top-1.5 left-1.5 z-10 px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#D97706] to-[#FBBF24] text-[#060606] text-[8.5px] font-extrabold shadow">
                              {cap.streak} Streak
                            </span>
                          )}

                          {/* Dragon Emblem Badge Bottom-Right above footer */}
                          <div className="pointer-events-none absolute bottom-6 right-1.5 z-10">
                            <DragonEmblemBadge />
                          </div>

                          {/* Bottom Captain Footer: Mic + Name + Follow + Points */}
                          <div className="absolute bottom-1 inset-x-1.5 z-20 flex items-center justify-between gap-1">
                            <div className="flex items-center gap-1 min-w-0">
                              <span className="w-4 h-4 rounded-full bg-black/75 border border-white/30 flex items-center justify-center shrink-0">
                                {cap.muted ? (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                ) : (
                                  <Mic className="w-2.5 h-2.5 text-emerald-300" />
                                )}
                              </span>
                              <span className="text-[10px] font-extrabold text-white truncate">
                                {cap.name}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {!isLeft && (
                                <button
                                  type="button"
                                  onClick={() => handleFollowToggle(cap.uid, cap.name)}
                                  className={`px-1.5 py-0.5 rounded-full text-[8px] font-extrabold cursor-pointer ${
                                    followed
                                      ? 'bg-white text-[#060606]'
                                      : 'bg-[#F6E27A] text-[#060606]'
                                  }`}
                                >
                                  {followed ? '✓' : '+'}
                                </button>
                              )}
                              <span
                                className={`text-[10px] font-mono font-extrabold ${
                                  isLeft ? 'text-[#F6E27A]' : 'text-sky-300'
                                }`}
                              >
                                {cap.score >= 1000
                                  ? `${(cap.score / 1000).toFixed(0)}K`
                                  : cap.score}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Bottom Row: 2 Sub-Hosts (4-Host mode) OR 4 Sub-Hosts (6-Host mode matching BIGO screenshot) */}
                  <div
                    className={`grid gap-[1.5px] bg-[#D4AF37]/30 ${
                      pkHostCount === 4 ? 'grid-cols-2' : 'grid-cols-4'
                    }`}
                  >
                    {[...visibleLeftHosts.slice(1), ...visibleRightHosts.slice(1)].map(
                      (sub) => {
                        const isLeft = sub.side === 'left';
                        return (
                          <div
                            key={sub.id}
                            className="relative h-[88px] bg-[#101828] overflow-hidden border-t border-white/15"
                          >
                            {sub.joined ? (
                              <>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setManageModOpen(false);
                                    setInspectedUser({
                                      id: sub.id,
                                      uid: sub.uid,
                                      name: sub.name,
                                      userId: sub.userId,
                                      idLevel: sub.idLevel,
                                      avatar: sub.avatar,
                                      muted: sub.muted,
                                    });
                                  }}
                                  className="absolute inset-0 w-full h-full cursor-pointer"
                                >
                                  <ResilientImage
                                    src={sub.photo}
                                    alt={sub.name}
                                    fallbackLabel={sub.name}
                                    className="w-full h-full object-cover"
                                  />
                                </button>
                                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/25 pointer-events-none" />

                                <div className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 z-10">
                                  <OrnateCrownCrest
                                    variant={isLeft ? 'gold' : 'crimson'}
                                    small
                                  />
                                </div>

                                <div className="pointer-events-none absolute bottom-5 right-1 z-10">
                                  <DragonEmblemBadge small />
                                </div>

                                <div className="absolute bottom-1 inset-x-1 z-20 flex items-center justify-between gap-0.5">
                                  <div className="flex items-center gap-0.5 min-w-0">
                                    <span className="w-3.5 h-3.5 rounded-full bg-black/75 flex items-center justify-center shrink-0">
                                      {sub.muted ? (
                                        <MicOff className="w-2 h-2 text-rose-400" />
                                      ) : (
                                        <Mic className="w-2 h-2 text-emerald-300" />
                                      )}
                                    </span>
                                    <span className="text-[8.5px] font-extrabold text-white truncate">
                                      {sub.name}
                                    </span>
                                  </div>
                                  <span
                                    className={`text-[9px] font-mono font-extrabold shrink-0 ${
                                      isLeft ? 'text-[#F6E27A]' : 'text-sky-300'
                                    }`}
                                  >
                                    {sub.score >= 1000
                                      ? `${(sub.score / 1000).toFixed(0)}K`
                                      : sub.score}
                                  </span>
                                </div>
                              </>
                            ) : (
                              <button
                                type="button"
                                onClick={() => {
                                  setTargetMultiSlotId(sub.id);
                                  setPkConnectTab('multi');
                                  setPkConnectOpen(true);
                                }}
                                className="w-full h-full flex flex-col items-center justify-center gap-1 text-white/80 hover:bg-white/10 cursor-pointer"
                              >
                                <Plus className="w-4 h-4 text-[#F6E27A]" />
                                <span className="text-[8.5px] font-bold">Invite Host</span>
                              </button>
                            )}
                          </div>
                        );
                      }
                    )}
                  </div>
                </div>

                {/* Manual / Tap Team Score Boost Chips */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPkParticipants((prev) =>
                        prev.map((p, idx) =>
                          idx === 0 ? { ...p, score: p.score + 250 } : p
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-xl bg-[#060606]/90 border border-[#D4AF37]/75 flex items-center gap-1.5 text-[9.5px] font-extrabold text-[#F6E27A] cursor-pointer"
                  >
                    <span>LEFT TEAM</span>
                    <span className="font-mono text-white">{leftScore.toLocaleString()}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPkParticipants((prev) =>
                        prev.map((p, idx) =>
                          idx === 1 ? { ...p, score: p.score + 250 } : p
                        )
                      )
                    }
                    className="px-2.5 py-1 rounded-xl bg-[#060606]/90 border border-sky-400/60 flex items-center gap-1.5 text-[9.5px] font-extrabold text-sky-300 cursor-pointer"
                  >
                    <span>RIGHT TEAM</span>
                    <span className="font-mono text-white">{rightScore.toLocaleString()}</span>
                  </button>
                </div>
              </div>
            )}

            {/* ===============================================================
                 AUDIO ROOM & PRIVATE ROOM STAGE (STYLISH SEATS · 6 / 9 / 12 OPTIONS)
                 =============================================================== */}
            {isSeatMode && (
              <div className="w-full flex flex-col gap-2 pt-0.5 shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold uppercase shrink-0">
                      {currentMode === 'Private Room' ? 'PRIVATE ROOM' : 'AUDIO ROOM'}
                    </span>
                    {currentMode === 'Private Room' && (
                      <button
                        type="button"
                        onClick={() => setShareSheetOpen(true)}
                        className="px-2 py-0.5 rounded-full bg-[#0E0E12]/90 text-[#F6E27A] border border-[#D4AF37]/60 text-[9px] font-mono font-bold truncate cursor-pointer"
                      >
                        CODE: {roomPasscode}
                      </button>
                    )}
                  </div>

                  {/* Strictly 6, 9, 12 Seat Selector Pills */}
                  <div className="flex items-center gap-1 shrink-0 bg-[#0E0E12]/85 p-0.5 rounded-full border border-white/20">
                    {([6, 9, 12] as SeatCountOption[]).map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => {
                          setSeatTotal(sz);
                          onShowToast(`${sz} Seats active`);
                        }}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-extrabold transition cursor-pointer ${
                          seatTotal === sz
                            ? 'bg-[#F6E27A] text-[#060606]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Luxury Frosted Dark-Gold Grid with Crisp Thin White Hairlines */}
                <div className="rounded-2xl border border-white/80 bg-[radial-gradient(ellipse_at_50%_0%,rgba(246,226,122,0.16),rgba(14,14,20,0.92))] backdrop-blur-md grid grid-cols-3 overflow-hidden shadow-2xl">
                  {seatSlots.slice(0, seatTotal).map((seat) => {
                    const isHostOn = seat.isHost && micActive && seat.micOn;
                    const guestMuted = Boolean(seat.guest?.muted || !seat.micOn);
                    return (
                      <button
                        key={seat.index}
                        type="button"
                        onClick={() => {
                          if (seat.isHost) {
                            setSeatSlots((prev) =>
                              prev.map((s) =>
                                s.index === 0 ? { ...s, micOn: !s.micOn } : s
                              )
                            );
                            onShowToast(!seat.micOn ? 'Host mic ON' : 'Host mic OFF');
                            return;
                          }
                          setSelectedSeatIdx(seat.index);
                        }}
                        className={`relative border-r border-b border-white/75 px-1.5 flex flex-col items-center justify-center gap-1 hover:bg-white/[0.08] transition cursor-pointer ${
                          seatTotal === 12 ? 'py-1.5 min-h-[62px]' : 'py-2.5 min-h-[76px]'
                        }`}
                      >
                        {seat.isHost ? (
                          <>
                            <div className="relative w-10 h-10 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#FFF0A8] to-[#D4AF37] shadow-[0_0_16px_rgba(246,226,122,0.45)]">
                              <ResilientImage
                                src={effectiveAvatar}
                                alt="Host"
                                fallbackLabel={effectiveName}
                                className="w-full h-full rounded-full object-cover"
                              />
                              <span className="absolute -top-1.5 left-1/2 -translate-x-1/2 px-1 py-[1px] rounded-full bg-[#060606] border border-[#F6E27A] text-[#F6E27A] text-[7px] font-black">
                                HOST
                              </span>
                              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#060606] border border-white flex items-center justify-center">
                                {isHostOn ? (
                                  <Mic className="w-2.5 h-2.5 text-emerald-300" />
                                ) : (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                )}
                              </span>
                            </div>
                            <span className="text-[9px] font-extrabold text-[#F6E27A] truncate w-full text-center">
                              {effectiveName.split(' ')[0]}
                            </span>
                          </>
                        ) : seat.guest ? (
                          <>
                            <div
                              className={`relative w-10 h-10 rounded-full p-[1.5px] ${
                                guestMuted
                                  ? 'bg-white/45'
                                  : 'bg-gradient-to-br from-emerald-300 via-[#F6E27A] to-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.4)]'
                              }`}
                            >
                              <ResilientImage
                                src={seat.guest.avatar}
                                alt={seat.guest.name}
                                fallbackLabel={seat.guest.name}
                                className="w-full h-full rounded-full object-cover"
                              />
                              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#060606] border border-white flex items-center justify-center">
                                {guestMuted ? (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                ) : (
                                  <Mic className="w-2.5 h-2.5 text-emerald-300" />
                                )}
                              </span>
                            </div>
                            <span className="text-[9px] font-extrabold text-white truncate w-full text-center">
                              {seat.guest.name}
                              {guestMuted ? ' · Muted' : ''}
                            </span>
                          </>
                        ) : seat.locked ? (
                          <>
                            <div className="w-10 h-10 rounded-full bg-white/[0.08] border border-[#F6E27A]/60 flex items-center justify-center text-[#F6E27A] shadow-inner">
                              <Lock className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[9px] font-bold text-white/75 truncate w-full text-center">
                              Locked
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="w-10 h-10 rounded-full bg-white/[0.07] border border-dashed border-[#F6E27A]/70 flex items-center justify-center text-[#F6E27A] shadow-inner">
                              <Plus className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[9px] font-bold text-white/85 truncate w-full text-center">
                              Seat {seat.index + 1}
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Big Animated Emoji Burst Overlay */}
            {bigBursts.length > 0 && (
              <div className="pointer-events-none absolute inset-x-0 bottom-20 flex flex-col items-center justify-end z-30">
                {bigBursts.map((b) => (
                  <div key={b.id} className="text-5xl leading-none animate-bounce">
                    {b.glyph}
                  </div>
                ))}
              </div>
            )}

            {/* Pinned Magenta Notice + Vertical All / Room / Chat Rail + Leveled Live Comments */}
            <div className="relative z-20 mt-auto pt-1 flex flex-col gap-1.5 max-w-[85%]">
              {/* Top Pinned Pinned Announcement Capsule */}
              <div className="self-start max-w-full rounded-full bg-gradient-to-r from-[#7C3AED]/92 via-[#C026D3]/92 to-[#DB2777]/88 border border-white/25 px-2.5 py-1 flex items-center gap-1.5 shadow-lg">
                <Megaphone className="w-3 h-3 text-white shrink-0" />
                <span className="text-[10px] font-bold text-white truncate">
                  {activeStreamTicker?.text ||
                    `${activeRoom?.hostName || effectiveName}: ${roomTopic}`}
                </span>
              </div>

              <div className="flex items-stretch gap-1.5">
                {/* Vertical Left Rail: All | Room | Chat */}
                <div className="w-7 rounded-2xl bg-black/52 backdrop-blur-md border border-white/12 py-1.5 flex flex-col items-center justify-around shrink-0">
                  {(
                    [
                      { id: 'all', label: 'All' },
                      { id: 'room', label: 'Room' },
                      { id: 'chat', label: 'Chat' },
                    ] as const
                  ).map((tab) => {
                    const active = chatFilterTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setChatFilterTab(tab.id)}
                        className={`[writing-mode:vertical-rl] rotate-180 px-1 py-1.5 rounded-lg text-[9.5px] font-extrabold tracking-wide transition cursor-pointer ${
                          active
                            ? 'bg-white/20 text-white shadow-sm'
                            : 'text-white/55 hover:text-white/90'
                        }`}
                      >
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                {/* Translucent Leveled Chat Bubbles */}
                <div className="flex-1 flex flex-col gap-1 max-h-[158px] overflow-y-auto no-scrollbar min-w-0">
                  {mergedComments.length === 0 ? (
                    <div className="px-2.5 py-1.5 rounded-xl bg-black/48 backdrop-blur-md border border-white/10 text-[10px] text-white/70">
                      No {chatFilterTab} messages yet.
                    </div>
                  ) : (
                    mergedComments.map((c) => {
                      const kind = c.kind || 'chat';
                      const lvl = c.level || 24;
                      return (
                        <div
                          key={c.id}
                          className="self-start max-w-full px-2.5 py-1 rounded-xl bg-black/50 backdrop-blur-md border border-white/10 text-[10.5px] leading-snug text-white"
                        >
                          {kind === 'notice' ? (
                            <span className="text-[#7DD3FC] font-medium">{c.text}</span>
                          ) : (
                            <div className="inline">
                              <span
                                className={`inline-flex items-center px-1.5 py-[0.5px] mr-1.5 rounded-full text-[8.5px] font-black tabular-nums align-middle ${
                                  kind === 'join'
                                    ? 'bg-[#7C3AED] text-white'
                                    : kind === 'gift'
                                    ? 'bg-[#EC4899] text-white'
                                    : 'bg-gradient-to-r from-[#EA580C] to-[#F59E0B] text-white'
                                }`}
                              >
                                {lvl}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  setManageModOpen(false);
                                  setInspectedUser(c.user);
                                }}
                                className="font-extrabold text-[#FDE68A] hover:underline mr-1 cursor-pointer"
                              >
                                {c.user.name}:
                              </button>
                              <span className="font-medium text-white/95 break-words">
                                {c.text}
                              </span>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Three-Lines (☰) Drawer: 8-Preset Filters Kit + 6 Sliders + Creator Tools + Emojis */}
          {threeLinesOpen && (
            <div
              style={{ backgroundColor: cardBg, color: inkPrimary }}
              className="relative z-30 mx-3 mb-2 rounded-3xl border border-[#D4AF37] p-3 space-y-2.5 shadow-2xl max-h-[365px] overflow-y-auto no-scrollbar"
            >
              <div
                style={{ borderColor: borderCol }}
                className="flex items-center justify-between gap-2 pb-1.5 border-b"
              >
                <span className="text-xs font-extrabold flex items-center gap-1.5">
                  <Menu className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                  <span>Filters Kit &amp; Studio Menu</span>
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setFacingModePref('user');
                      setStabilizerLocked(true);
                      applyFilterPreset('studio-raw');
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: goldAccent }}
                    className="px-2 py-0.5 rounded-lg border text-[9px] font-extrabold cursor-pointer"
                  >
                    Reset Kit
                  </button>
                  <button
                    type="button"
                    onClick={() => setThreeLinesOpen(false)}
                    style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                    className="w-6 h-6 rounded-full flex items-center justify-center cursor-pointer"
                    aria-label="Close Menu"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              </div>

              {/* 8-Preset Filters Kit */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                    8-Preset Filters Kit
                  </p>
                  <span className="text-[10px] font-mono font-bold">{filterKit.name}</span>
                </div>
                <div className="grid grid-cols-4 gap-1">
                  {FILTER_KIT_PRESETS.map((p) => {
                    const active = p.id === activePresetId;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => applyFilterPreset(p.id)}
                        className={`py-1.5 px-1 rounded-xl text-[9px] font-extrabold truncate cursor-pointer ${
                          active
                            ? 'bg-[#060606] text-[#F6E27A]'
                            : 'bg-[#F8F7F4] border border-[#ECEAE4] text-[#060606]'
                        }`}
                      >
                        {p.name}
                      </button>
                    );
                  })}
                </div>

                {/* 6 Fine-Tune Sliders */}
                <div
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className="rounded-2xl border p-2 space-y-1.5"
                >
                  {[
                    { key: 'smooth', label: 'Smoothness', min: 0, max: 100, suffix: '%' },
                    { key: 'bright', label: 'Brightness', min: 70, max: 130, suffix: '%' },
                    { key: 'contrast', label: 'Contrast', min: 75, max: 135, suffix: '%' },
                    { key: 'warm', label: 'Gold Tone', min: -30, max: 40, suffix: '' },
                    { key: 'clarity', label: 'Clarity', min: 0, max: 100, suffix: '%' },
                    { key: 'vignette', label: 'Vignette', min: 0, max: 80, suffix: '%' },
                  ].map((s) => {
                    const val = Number(filterKit[s.key as keyof FilterKitPreset] || 0);
                    return (
                      <div key={s.key} className="flex items-center justify-between gap-2">
                        <span className="text-[9px] font-extrabold w-20 shrink-0" style={{ color: inkMuted }}>
                          {s.label}
                        </span>
                        <input
                          type="range"
                          min={s.min}
                          max={s.max}
                          value={val}
                          onChange={(e) => {
                            const nextVal = Number(e.target.value);
                            setActivePresetId('custom');
                            setFilterKit((prev) => ({
                              ...prev,
                              name: 'Custom Kit',
                              [s.key]: nextVal,
                            }));
                          }}
                          className="flex-1 accent-[#D4AF37] cursor-pointer"
                        />
                        <span className="text-[9px] font-mono font-bold w-8 text-right">
                          {s.key === 'warm' && val > 0 ? `+${val}` : `${val}${s.suffix}`}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Creator Tools */}
              <div className="space-y-1.5 pt-1.5 border-t" style={{ borderColor: borderCol }}>
                <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  Creator Tools
                </p>
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() => startOrRetryHardwareCamera(true)}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>Retry Cam</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleFlipCamera}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <RotateCw className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>{facingModePref === 'user' ? 'Switch Back' : 'Switch Front'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setMicActive((m) => !m)}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    {micActive ? (
                      <Mic className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    ) : (
                      <MicOff className="w-3.5 h-3.5 text-rose-500" />
                    )}
                    <span>{micActive ? 'Mic On' : 'Muted'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const guestSlots = seatSlots.slice(0, seatTotal).filter((s) => !s.isHost);
                      const lockTarget = guestSlots.some((s) => !s.locked);
                      setSeatSlots((prev) =>
                        prev.map((s) =>
                          !s.isHost && s.index < seatTotal ? { ...s, locked: lockTarget } : s
                        )
                      );
                      onShowToast(lockTarget ? 'Guest seats locked' : 'Guest seats unlocked');
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>Lock Seats</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setThreeLinesOpen(false);
                      setTargetMultiSlotId(undefined);
                      setPkConnectTab('1v1');
                      setPkConnectOpen(true);
                    }}
                    className="p-2 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Swords className="w-3.5 h-3.5" />
                    <span>1V1 PK Req</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setThreeLinesOpen(false);
                      setTargetMultiSlotId(undefined);
                      setPkConnectTab('multi');
                      setPkConnectOpen(true);
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>Multi PK Req</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setThreeLinesOpen(false);
                      if (isSeatMode) {
                        const freeIdx = seatSlots.findIndex(
                          (s, i) => i < seatTotal && !s.isHost && !s.guest && !s.locked
                        );
                        if (freeIdx === -1) {
                          onShowToast('No unlocked seats open');
                          return;
                        }
                        setSeatSlots((prev) =>
                          prev.map((s) =>
                            s.index === freeIdx ? { ...s, guest: INITIAL_VIEWERS[2] } : s
                          )
                        );
                        onShowToast(`Joined Seat ${freeIdx + 1}`);
                      } else {
                        setGuestInSolo((v) => {
                          onShowToast(!v ? 'Guest Live active' : 'Guest Live removed');
                          return !v;
                        });
                      }
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <UserPlus className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>{isSeatMode ? 'Join Seat' : guestInSolo ? 'Drop Guest' : 'Guest Live'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setThreeLinesOpen(false);
                      setShareSheetOpen(true);
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <Share2 className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>Share Room</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setThreeLinesOpen(false);
                      onOpenProfile?.();
                    }}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="p-2 rounded-xl border text-[10px] font-extrabold flex flex-col items-center gap-1 cursor-pointer"
                  >
                    <UserCheck className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>Profile</span>
                  </button>
                </div>
              </div>

              {/* Small & Big Animated Emojis */}
              <div className="space-y-1.5 pt-1.5 border-t" style={{ borderColor: borderCol }}>
                <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  Small Emojis
                </p>
                <div className="grid grid-cols-8 gap-1">
                  {SMALL_EMOJI_LIST.map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setChatInput((prev) => `${prev}${em}`)}
                      className="h-7 rounded-lg bg-[#F8F7F4] border border-[#ECEAE4] text-sm flex items-center justify-center cursor-pointer"
                    >
                      {em}
                    </button>
                  ))}
                </div>

                <p className="text-[10px] font-extrabold uppercase tracking-wider pt-1" style={{ color: goldAccent }}>
                  Big Animated Emojis
                </p>
                <div className="grid grid-cols-4 gap-1.5">
                  {BIG_EMOJI_LIST.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => triggerBigEmoji(item)}
                      className="p-1.5 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] flex flex-col items-center gap-0.5 cursor-pointer"
                    >
                      <span className="text-xl leading-none">{item.emoji}</span>
                      <span className="text-[9px] font-bold text-[#060606]">{item.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Bottom Action Bar (What's up + Mic + Flip/Seat + Menu + Gift Box) */}
          <div className="relative z-30 px-3 pb-3 pt-1.5 flex items-center gap-1.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent shrink-0">
            <form
              onSubmit={handlePostComment}
              className="flex-1 flex items-center gap-1.5 rounded-full bg-[#394286]/82 backdrop-blur-md border border-white/20 px-3.5 h-10 min-w-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="What's up"
                className="flex-1 bg-transparent text-xs font-medium text-white placeholder-white/80 focus:outline-none min-w-0"
              />
              {chatInput.trim().length > 0 && (
                <button
                  type="submit"
                  aria-label="Send Comment"
                  className="w-7 h-7 rounded-full bg-white text-[#394286] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              )}
            </form>

            <button
              type="button"
              onClick={() =>
                setMicActive((m) => {
                  onShowToast(!m ? 'Mic ON' : 'Mic Muted');
                  return !m;
                })
              }
              aria-label={micActive ? 'Mute Mic' : 'Unmute Mic'}
              className={`w-10 h-10 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
                micActive
                  ? 'bg-black/52 border-white/20 text-white hover:bg-black/70'
                  : 'bg-rose-600/85 border-rose-300/60 text-white'
              }`}
            >
              {micActive ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
            </button>

            {!isSeatMode ? (
              <button
                type="button"
                onClick={handleFlipCamera}
                aria-label="Switch Front or Back Camera"
                title={facingModePref === 'user' ? 'Switch to Back Camera' : 'Switch to Front Camera'}
                className="w-10 h-10 rounded-full bg-black/52 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <RotateCw className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  const freeIdx = seatSlots.findIndex(
                    (s, i) => i < seatTotal && !s.isHost && !s.guest && !s.locked
                  );
                  if (freeIdx === -1) {
                    onShowToast('No unlocked seats open');
                    return;
                  }
                  setSeatSlots((prev) =>
                    prev.map((s) =>
                      s.index === freeIdx ? { ...s, guest: INITIAL_VIEWERS[2] } : s
                    )
                  );
                  onShowToast(`Joined Seat ${freeIdx + 1}`);
                }}
                aria-label="Join Seat"
                className="w-10 h-10 rounded-full bg-black/52 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
              >
                <UserPlus className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setGiftBoxOpen(false);
                setThreeLinesOpen((v) => !v);
              }}
              aria-label="Open Studio Menu"
              className="w-10 h-10 rounded-full bg-black/52 hover:bg-black/70 border border-white/20 text-white flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setThreeLinesOpen(false);
                setGiftBoxOpen(true);
              }}
              aria-label="Open Gift Box"
              className="w-10 h-10 rounded-full bg-white border-2 border-[#F472B6]/65 text-lg flex items-center justify-center shrink-0 shadow-lg cursor-pointer"
            >
              <Gift className="w-5 h-5 text-[#EC4899]" />
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================
           VIEWERS LIST MODAL
           =================================================================== */}
      {viewersModalOpen && (
        <div
          onClick={() => setViewersModalOpen(false)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[65%] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-extrabold uppercase"
                >
                  ACTIVE VIEWERS
                </span>
                <h3 className="text-sm font-extrabold mt-0.5">
                  Active Viewers ({viewersTotal.toLocaleString()})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewersModalOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-y-auto no-scrollbar space-y-2 flex-1">
              {allViewers
                .filter((v) => !v.blocked)
                .map((v) => (
                  <div
                    key={v.id}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="rounded-2xl border p-2.5 flex items-center justify-between gap-2"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setViewersModalOpen(false);
                        setManageModOpen(false);
                        setInspectedUser(v);
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                        <ResilientImage
                          src={v.avatar}
                          alt={v.name}
                          fallbackLabel={v.name}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate">{v.name}</p>
                        <p className="text-[10px] font-mono font-bold" style={{ color: inkMuted }}>
                          ID: {v.userId} · <span style={{ color: goldAccent }}>{v.idLevel}</span>
                        </p>
                      </div>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setViewersModalOpen(false);
                        setManageModOpen(false);
                        setInspectedUser(v);
                      }}
                      className="px-2.5 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
                    >
                      Profile
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           SHARE & INVITE MODAL
           =================================================================== */}
      {shareSheetOpen && (
        <div
          onClick={() => setShareSheetOpen(false)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-extrabold uppercase"
                >
                  SHARE &amp; INVITE
                </span>
                <h3 className="text-sm font-extrabold mt-0.5">
                  Share &amp; Invite · {currentMode}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShareSheetOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-2xl border p-2.5 space-y-2"
            >
              <div className="flex items-center justify-between text-[10px]">
                <span className="font-extrabold uppercase" style={{ color: goldAccent }}>
                  Room Passcode &amp; Link
                </span>
                <span className="font-mono font-bold" style={{ color: inkMuted }}>
                  {currentMode}
                </span>
              </div>
              <div
                style={{ backgroundColor: cardBg, borderColor: borderCol }}
                className="flex items-center gap-2 rounded-xl border px-2.5 py-1.5"
              >
                <KeyRound className="w-3.5 h-3.5 shrink-0" style={{ color: goldAccent }} />
                <input
                  type="text"
                  value={roomPasscode}
                  onChange={(e) => setRoomPasscode(e.target.value)}
                  className="flex-1 bg-transparent text-xs font-mono font-bold focus:outline-none min-w-0"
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
                  className="px-2.5 py-1 rounded-lg bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  <Copy className="w-3 h-3" />
                  <span>Copy Link</span>
                </button>
              </div>
            </div>

            <div className="space-y-1.5 max-h-40 overflow-y-auto no-scrollbar">
              {inviteFriends.map((fr) => (
                <div
                  key={fr.id}
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className="rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <ResilientImage
                      src={fr.avatar}
                      alt={fr.name}
                      fallbackLabel={fr.name}
                      className="w-7 h-7 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold truncate">{fr.name}</p>
                      <p className="text-[9px] font-mono" style={{ color: inkMuted }}>
                        ID: {fr.userId}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setInviteFriends((prev) =>
                        prev.map((x) =>
                          x.id === fr.id ? { ...x, invited: !x.invited } : x
                        )
                      );
                      onShowToast(
                        fr.invited ? `Removed invite for ${fr.name}` : `Invited ${fr.name}`
                      );
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold shrink-0 cursor-pointer ${
                      fr.invited
                        ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#9A7214]'
                        : 'bg-[#060606] text-[#F6E27A]'
                    }`}
                  >
                    {fr.invited ? 'Invited ✓' : 'Invite'}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           CREATOR 1V1 PK & MULTI-PK CHALLENGE MODAL (PICK TIME -> SEND REQUEST TO LIVE HOST)
           =================================================================== */}
      {pkConnectOpen && (
        <div
          onClick={() => setPkConnectOpen(false)}
          className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[2px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[84%] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-extrabold uppercase"
                >
                  PK CHALLENGE · LIVE ONLY
                </span>
                <h3 className="text-base font-extrabold mt-0.5">
                  Select PK Time &amp; Send Request to Live Host
                </h3>
                <p className="text-[10.5px] font-medium" style={{ color: inkMuted }}>
                  PK battle tabhi start hoga jab dusra live host request accept karega.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPkConnectOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 1V1 vs Multi-PK Mode Switcher */}
            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="grid grid-cols-2 gap-1 p-1 rounded-2xl border shrink-0"
            >
              <button
                type="button"
                onClick={() => setPkConnectTab('1v1')}
                className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                  pkConnectTab === '1v1'
                    ? 'bg-[#F6E27A] text-[#060606]'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>1V1 PK</span>
              </button>
              <button
                type="button"
                onClick={() => setPkConnectTab('multi')}
                className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                  pkConnectTab === 'multi'
                    ? 'bg-[#F6E27A] text-[#060606]'
                    : 'opacity-75 hover:opacity-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Multi PK ({pkHostCount} Hosts)</span>
              </button>
            </div>

            {/* Duration (3 / 5 / 10 / 15 min) & Mode Options */}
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
                      onClick={() => setPk1v1Variant(v.id)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-extrabold cursor-pointer ${
                        pk1v1Variant === v.id
                          ? 'bg-[#060606] text-[#F6E27A] border border-[#D4AF37]'
                          : 'bg-black/15 border border-white/10'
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
                      onClick={() => setPkHostCount(c)}
                      className={`px-2.5 py-1 rounded-lg text-[10px] font-mono font-extrabold cursor-pointer ${
                        pkHostCount === c
                          ? 'bg-[#060606] text-[#F6E27A] border border-[#D4AF37]'
                          : 'bg-black/15 border border-white/10'
                      }`}
                    >
                      {c} Hosts ({c === 4 ? '2v2' : '3v3'})
                    </button>
                  ))}
                </div>
              )}

              <div className="flex items-center gap-1">
                <Timer className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                {([3, 5, 10, 15] as const).map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => setPkMinutes(mins)}
                    className={`px-2 py-1 rounded-lg text-[10px] font-mono font-extrabold cursor-pointer ${
                      pkMinutes === mins
                        ? 'bg-[#F6E27A] text-[#060606]'
                        : 'bg-black/15 border border-white/10'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Send PK Request by Creator MEEi ID / UID */}
            <form onSubmit={handleSendCustomPkInvite} className="flex items-center gap-1.5 shrink-0">
              <input
                type="text"
                value={pkTargetInput}
                onChange={(e) => setPkTargetInput(e.target.value)}
                placeholder="Live Host MEEi ID or UID (e.g. 209411)"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="flex-1 rounded-xl border px-3 py-2 text-xs font-semibold focus:outline-none min-w-0"
              />
              <input
                type="text"
                value={pkTargetNameInput}
                onChange={(e) => setPkTargetNameInput(e.target.value)}
                placeholder="Name (opt)"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="w-24 rounded-xl border px-2.5 py-2 text-xs font-semibold focus:outline-none shrink-0"
              />
              <button
                type="submit"
                disabled={sendingPkInvite || Boolean(outgoingWaitingPk)}
                className="px-3 py-2 rounded-xl bg-[#060606] text-[#F6E27A] border border-[#D4AF37] text-[10px] font-extrabold shrink-0 cursor-pointer disabled:opacity-50"
              >
                {sendingPkInvite ? 'Sending...' : 'Send Req'}
              </button>
            </form>

            {/* Incoming / Outgoing Pending PK Requests */}
            {pkInvites.filter((i) => i.status === 'pending').length > 0 && (
              <div className="space-y-1.5 shrink-0">
                <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  Pending PK Requests
                </p>
                {pkInvites
                  .filter((i) => i.status === 'pending')
                  .slice(0, 3)
                  .map((inv) => {
                    const isIncoming = inv.toUid === user?.uid;
                    return (
                      <div
                        key={inv.inviteId}
                        style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                        className="rounded-xl border px-2.5 py-1.5 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <p className="text-[11px] font-extrabold truncate">
                            {isIncoming ? `From ${inv.fromName}` : `To ${inv.toName}`}
                          </p>
                          <p className="text-[9px]" style={{ color: inkMuted }}>
                            {inv.pkMode === 'multi_pk' ? 'Multi PK' : '1V1 PK'} · {inv.durationMin}m
                          </p>
                        </div>
                        {isIncoming ? (
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleDeclinePkInvite(inv)}
                              className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-bold cursor-pointer"
                            >
                              Decline
                            </button>
                            <button
                              type="button"
                              onClick={() => handleAcceptPkInvite(inv)}
                              className="px-2.5 py-1 rounded-lg bg-[#F6E27A] text-[#060606] text-[10px] font-extrabold cursor-pointer"
                            >
                              Accept
                            </button>
                          </div>
                        ) : (
                          <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-[#F6E27A] text-[9px] font-bold">
                            Waiting...
                          </span>
                        )}
                      </div>
                    );
                  })}
              </div>
            )}

            {/* Live Hosts Below (Send PK Request) */}
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-1.5">
              <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                Live Hosts Currently Broadcasting
              </p>
              {pkCandidates.map((cand) => {
                const alreadyInPk =
                  (currentMode === '1V1 PK' || currentMode === 'Multi PK') &&
                  pkParticipants.some((p) => p.uid === cand.uid && p.joined);
                const isWaitingThisHost = outgoingWaitingPk?.hostUid === cand.uid;
                return (
                  <div
                    key={cand.uid}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="rounded-2xl border px-2.5 py-2 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <ResilientImage
                        src={cand.avatar}
                        alt={cand.name}
                        fallbackLabel={cand.name}
                        className="w-9 h-9 rounded-full object-cover shrink-0 border border-[#D4AF37]/50"
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-extrabold truncate">{cand.name}</p>
                          {cand.isLiveNow && (
                            <span className="px-1.5 py-0.2 rounded-full bg-emerald-500/20 text-emerald-400 text-[8px] font-extrabold">
                              LIVE
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] font-mono truncate" style={{ color: inkMuted }}>
                          ID: {cand.publicId} · {cand.roomTitle}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      disabled={sendingPkInvite || alreadyInPk || Boolean(outgoingWaitingPk)}
                      onClick={() => handleSendPkRequest(cand, pkConnectTab)}
                      className={`px-2.5 py-1.5 rounded-xl text-[10px] font-extrabold shrink-0 cursor-pointer disabled:opacity-60 ${
                        alreadyInPk
                          ? 'bg-emerald-500/20 border border-emerald-400/40 text-emerald-300'
                          : isWaitingThisHost
                          ? 'bg-amber-500/25 border border-[#F6E27A] text-[#F6E27A]'
                          : 'bg-[#F6E27A] text-[#060606]'
                      }`}
                    >
                      {alreadyInPk
                        ? 'In PK'
                        : isWaitingThisHost
                        ? 'Waiting...'
                        : 'Send PK Request'}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           SEAT CONTROLS SHEET (Audio & Private Rooms)
           =================================================================== */}
      {selectedSeatIdx !== null && seatSlots[selectedSeatIdx] && (
        <div
          onClick={() => setSelectedSeatIdx(null)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-center justify-between gap-2">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-extrabold uppercase"
                >
                  SEAT CONTROLS
                </span>
                <h3 className="text-sm font-extrabold mt-0.5">
                  {seatSlots[selectedSeatIdx].guest
                    ? `Seat ${selectedSeatIdx + 1} · ${seatSlots[selectedSeatIdx].guest?.name}`
                    : `Seat ${selectedSeatIdx + 1}`}
                </h3>
                <p className="text-[11px] font-medium" style={{ color: inkMuted }}>
                  {seatSlots[selectedSeatIdx].guest
                    ? `ID: ${seatSlots[selectedSeatIdx].guest?.userId} · ${seatSlots[selectedSeatIdx].guest?.idLevel}`
                    : seatSlots[selectedSeatIdx].locked
                    ? 'Locked seat'
                    : 'Available voice seat'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedSeatIdx(null)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {seatSlots[selectedSeatIdx].guest ? (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const seat = seatSlots[selectedSeatIdx];
                    const nextMuted = !seat.guest?.muted;
                    setSeatSlots((prev) =>
                      prev.map((s) =>
                        s.index === selectedSeatIdx && s.guest
                          ? { ...s, guest: { ...s.guest, muted: nextMuted } }
                          : s
                      )
                    );
                    onShowToast(
                      nextMuted
                        ? `Muted ${seat.guest?.name}`
                        : `Unmuted ${seat.guest?.name}`
                    );
                    setSelectedSeatIdx(null);
                  }}
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className="py-2 px-3 rounded-xl border text-xs font-extrabold cursor-pointer"
                >
                  {seatSlots[selectedSeatIdx].guest?.muted ? 'Unmute Guest' : 'Mute Guest'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const nm = seatSlots[selectedSeatIdx].guest?.name || 'Guest';
                    setSeatSlots((prev) =>
                      prev.map((s) =>
                        s.index === selectedSeatIdx ? { ...s, guest: null } : s
                      )
                    );
                    onShowToast(`Kicked out ${nm}`);
                    setSelectedSeatIdx(null);
                  }}
                  className="py-2 px-3 rounded-xl bg-[#FEE2E2] text-[#B91C1C] text-xs font-extrabold cursor-pointer"
                >
                  Kickout Guest
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const g = seatSlots[selectedSeatIdx].guest;
                    setSelectedSeatIdx(null);
                    if (g) {
                      setManageModOpen(false);
                      setInspectedUser(g);
                    }
                  }}
                  className="col-span-2 py-2 px-3 rounded-xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold cursor-pointer"
                >
                  View Profile
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextLock = !seatSlots[selectedSeatIdx].locked;
                    setSeatSlots((prev) =>
                      prev.map((s) =>
                        s.index === selectedSeatIdx ? { ...s, locked: nextLock } : s
                      )
                    );
                    onShowToast(
                      nextLock
                        ? `Locked Seat ${selectedSeatIdx + 1}`
                        : `Unlocked Seat ${selectedSeatIdx + 1}`
                    );
                    setSelectedSeatIdx(null);
                  }}
                  className="py-2 px-3 rounded-xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {seatSlots[selectedSeatIdx].locked ? (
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
                <button
                  type="button"
                  disabled={seatSlots[selectedSeatIdx].locked}
                  onClick={() => {
                    setSeatSlots((prev) =>
                      prev.map((s) =>
                        s.index === selectedSeatIdx
                          ? { ...s, guest: INITIAL_VIEWERS[2] }
                          : s
                      )
                    );
                    onShowToast(`Joined Seat ${selectedSeatIdx + 1}`);
                    setSelectedSeatIdx(null);
                  }}
                  className="py-2 px-3 rounded-xl bg-[#F8F7F4] border border-[#D4AF37] text-[#060606] text-xs font-extrabold cursor-pointer disabled:opacity-50"
                >
                  Join Seat
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================
           HALF-SCREEN USER PROFILE SHEET + MANAGE (KICKOUT, MUTE, BLOCK, MAKE ADMIN)
           =================================================================== */}
      {inspectedUser && (
        <div
          onClick={() => setInspectedUser(null)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                  <ResilientImage
                    src={inspectedUser.avatar}
                    alt={inspectedUser.name}
                    fallbackLabel={inspectedUser.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <h3 className="text-sm font-extrabold truncate">{inspectedUser.name}</h3>
                    <span
                      style={{ backgroundColor: surfaceBg, color: goldAccent }}
                      className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-mono font-extrabold"
                    >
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
                  <p className="text-[11px] font-mono font-bold truncate mt-0.5" style={{ color: inkMuted }}>
                    ID: {inspectedUser.userId}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => setManageModOpen((v) => !v)}
                  style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                  className="px-3 py-1.5 rounded-xl border border-[#D4AF37] text-[11px] font-extrabold cursor-pointer"
                >
                  Manage
                </button>
                <button
                  type="button"
                  onClick={() => setInspectedUser(null)}
                  style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                  className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {manageModOpen && (
              <div
                style={{ backgroundColor: surfaceBg }}
                className="rounded-2xl border border-[#D4AF37]/80 p-2.5 space-y-2"
              >
                <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  Moderation Actions
                </p>
                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => applyModeration('Kickout')}
                    className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] text-[#B91C1C] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <UserX className="w-3.5 h-3.5" />
                    <span>Kickout</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyModeration('Mute')}
                    className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] text-[#060606] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MicOff className="w-3.5 h-3.5 text-[#9A7214]" />
                    <span>{inspectedUser.muted ? 'Unmute' : 'Mute'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyModeration('Block')}
                    className="py-2 px-2.5 rounded-xl bg-[#FFFFFF] border border-[#ECEAE4] text-[#060606] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5 text-[#B91C1C]" />
                    <span>{inspectedUser.blocked ? 'Unblock' : 'Block'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => applyModeration('Make Admin')}
                    className="py-2 px-2.5 rounded-xl bg-[#060606] text-[#F6E27A] text-[11px] font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5" />
                    <span>{inspectedUser.admin ? 'Remove Admin' : 'Make Admin'}</span>
                  </button>
                </div>
              </div>
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleFollowToggle(inspectedUser.uid, inspectedUser.name)}
                className={`px-3.5 py-2 rounded-2xl text-xs font-extrabold shrink-0 cursor-pointer ${
                  isUidFollowed(inspectedUser.uid)
                    ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#060606]'
                    : 'bg-[#060606] text-[#F6E27A]'
                }`}
              >
                {isUidFollowed(inspectedUser.uid) ? 'Following ✓' : 'Follow'}
              </button>

              <button
                type="button"
                onClick={() => {
                  setInspectedUser(null);
                  onOpenProfile?.();
                }}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="px-3 py-2 rounded-2xl border text-xs font-extrabold shrink-0 cursor-pointer"
              >
                Profile
              </button>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const msg = directMsgInput.trim() || 'Hello!';
                  setDirectMsgInput('');
                  onSendDirectMessage?.(inspectedUser.name, inspectedUser.uid, msg);
                  onShowToast(`Sent to ${inspectedUser.name}: "${msg}"`);
                }}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="flex-1 flex items-center gap-1.5 rounded-2xl border px-3 py-1.5 min-w-0"
              >
                <input
                  type="text"
                  value={directMsgInput}
                  onChange={(e) => setDirectMsgInput(e.target.value)}
                  placeholder="Message..."
                  className="flex-1 bg-transparent text-xs font-semibold focus:outline-none min-w-0"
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
      )}

      {/* ===================================================================
           LIVE SUMMARY MODAL ('X')
           =================================================================== */}
      {summaryModalOpen && (
        <div
          onClick={() => setSummaryModalOpen(false)}
          className="absolute inset-0 z-40 bg-black/50 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-center justify-between">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/75 text-[9px] font-extrabold uppercase"
                >
                  LIVE SUMMARY
                </span>
                <h3 className="text-base font-extrabold mt-1">Session Recap</h3>
              </div>
              <button
                type="button"
                onClick={() => setSummaryModalOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center">
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="rounded-2xl border p-2.5"
              >
                <p className="text-[9px] font-extrabold uppercase" style={{ color: inkMuted }}>
                  Duration
                </p>
                <p className="text-xs font-mono font-extrabold mt-0.5">{elapsedFormatted}</p>
              </div>
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="rounded-2xl border p-2.5"
              >
                <p className="text-[9px] font-extrabold uppercase" style={{ color: inkMuted }}>
                  Viewers
                </p>
                <p className="text-xs font-mono font-extrabold mt-0.5">
                  {viewersTotal.toLocaleString()}
                </p>
              </div>
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="rounded-2xl border p-2.5"
              >
                <p className="text-[9px] font-extrabold uppercase" style={{ color: inkMuted }}>
                  Mode
                </p>
                <p className="text-xs font-mono font-extrabold mt-0.5" style={{ color: goldAccent }}>
                  {currentMode}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSummaryModalOpen(false)}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="py-2.5 rounded-2xl border text-xs font-extrabold cursor-pointer"
              >
                Keep Live
              </button>
              <button
                type="button"
                onClick={handleEndLive}
                className="py-2.5 rounded-2xl bg-[#060606] text-[#F6E27A] text-xs font-extrabold cursor-pointer"
              >
                End Live
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           HOST HOUR RANK & LIVE LEADERBOARD MODAL
           =================================================================== */}
      {hourRankModalOpen && (
        <div
          onClick={() => setHourRankModalOpen(false)}
          className="absolute inset-0 z-40 bg-black/55 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-[#D4AF37] p-4 space-y-3 shadow-2xl max-h-[68%] flex flex-col"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2">
                <div className="w-9 h-9 rounded-2xl bg-gradient-to-br from-[#F59E0B] to-[#EA580C] text-white flex items-center justify-center shadow">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-extrabold uppercase tracking-wider text-[#F59E0B]">
                    Hourly Live Ranking
                  </p>
                  <h3 className="text-sm font-extrabold">
                    Host Rank · Hour NO. 12
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setHourRankModalOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-2xl border p-3 flex items-center justify-between gap-2"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="px-2 py-0.5 rounded-full bg-[#EA580C] text-white text-[10px] font-black tabular-nums">
                  #12
                </span>
                <ResilientImage
                  src={activeRoom?.hostAvatar || effectiveAvatar}
                  alt={effectiveName}
                  fallbackLabel={effectiveName}
                  className="w-9 h-9 rounded-full object-cover border border-[#F59E0B]"
                />
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">
                    {activeRoom?.hostName || effectiveName}
                  </p>
                  <p className="text-[10px] font-mono tabular-nums" style={{ color: inkMuted }}>
                    {liveSessionBeans.toLocaleString()} Beans this hour
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setHourRankModalOpen(false);
                  setGiftBoxOpen(true);
                }}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white text-[10.5px] font-extrabold shrink-0 cursor-pointer"
              >
                Boost Rank 🎁
              </button>
            </div>

            <div className="overflow-y-auto no-scrollbar space-y-1.5 flex-1">
              {pkCandidates.slice(0, 4).map((host, i) => (
                <div
                  key={host.uid}
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className="rounded-xl border px-3 py-2 flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="w-5 text-xs font-mono font-black tabular-nums" style={{ color: goldAccent }}>
                      #{i + 1}
                    </span>
                    <ResilientImage
                      src={host.avatar}
                      alt={host.name}
                      fallbackLabel={host.name}
                      className="w-8 h-8 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate">{host.name}</p>
                      <p className="text-[10px] tabular-nums" style={{ color: inkMuted }}>
                        {(184000 - i * 24500).toLocaleString()} Beans
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setHourRankModalOpen(false);
                      handleSendPkRequest(host, '1v1');
                    }}
                    className="px-2.5 py-1 rounded-xl bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold shrink-0 cursor-pointer"
                  >
                    PK Link
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           ADMIN-CONNECTED LIVE GIFT BOX & DIAMOND STORE (+18% GST)
           =================================================================== */}
      <LiveGiftBox
        open={giftBoxOpen}
        onClose={() => setGiftBoxOpen(false)}
        gifts={virtualGifts}
        diamondBalance={effectiveDiamonds}
        hostName={activeRoom?.hostName || watchingRoom?.hostName || effectiveName}
        theme={theme}
        sending={sendingGift}
        isAdmin={isAdmin}
        onOpenAdminGifts={() => onOpenAdminPanel?.('gift_box')}
        onOpenTopUp={() => {
          setGiftBoxOpen(false);
          setDiamondShopOpen(true);
        }}
        onSendGift={handleSendVirtualGift}
      />

      {diamondShopOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-end justify-center p-0 sm:p-3"
          onClick={() => setDiamondShopOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, borderColor: borderCol, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t border-x p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[10px] font-black uppercase tracking-wider" style={{ color: goldAccent }}>
                  MEEi Diamond Store · +18% GST
                </p>
                <h4 className="text-sm font-black">Recharge Diamonds &amp; Coins</h4>
              </div>
              <button
                type="button"
                onClick={() => setDiamondShopOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-xl border px-3 py-2 flex items-center justify-between text-xs"
            >
              <span style={{ color: inkMuted }}>Current Balance</span>
              <span className="font-black tabular-nums flex items-center gap-1" style={{ color: goldAccent }}>
                <Gem className="w-3.5 h-3.5" />
                <span>{effectiveDiamonds.toLocaleString()}</span>
              </span>
            </div>
            <div className="space-y-2 max-h-[48vh] overflow-y-auto no-scrollbar">
              {DIAMOND_PACKS.map((pack) => {
                const gst = calculateWithGst(pack.baseInr);
                const coins = pack.diamonds + pack.bonusDiamonds;
                return (
                  <div
                    key={pack.id}
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="rounded-2xl border p-3 flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-black">
                        💎 {coins.toLocaleString()} · {pack.label}
                      </div>
                      <p className="text-[10px] tabular-nums mt-0.5" style={{ color: inkMuted }}>
                        Service ₹{gst.baseAmount.toLocaleString('en-IN')} + 18% GST ₹
                        {gst.gstAmount.toLocaleString('en-IN')}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setLocalCoinBalance((c) => c + coins);
                        onPurchaseDiamonds?.({
                          id: pack.id,
                          coins,
                          label: pack.label,
                          baseInr: gst.baseAmount,
                          gstInr: gst.gstAmount,
                          totalInr: gst.totalAmount,
                        });
                        onShowToast(`Added ${coins.toLocaleString()} Diamonds · Paid ₹${gst.totalAmount}`);
                        setDiamondShopOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl golden-shine-btn text-[11px] font-black shrink-0 cursor-pointer"
                    >
                      Pay ₹{gst.totalAmount.toLocaleString('en-IN')}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
