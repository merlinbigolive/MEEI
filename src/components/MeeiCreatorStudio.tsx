import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowRight,
  Award,
  Camera,
  Eye,
  Gift,
  KeyRound,
  Lock,
  Maximize2,
  Menu,
  Mic,
  MicOff,
  Music,
  Pause,
  Play,
  RotateCw,
  Send,
  Shield,
  SlidersHorizontal,
  Smile,
  Upload,
  UserCheck,
  UserPlus,
  Video,
  Volume2,
  VolumeX,
  Wand2,
  X,
} from 'lucide-react';
import {
  consumeOneViewMessage,
  CreatorStudioMode,
  DirectMessageRecord,
  DirectThreadRecord,
  getDefaultUserPrivacySettings,
  getMeeiPublicId,
  hashPrivateRoomCode,
  LiveRoomJoinRequestRecord,
  LiveRoomMessageRecord,
  LiveRoomRecord,
  PkInviteRecord,
  respondLiveRoomJoinRequest,
  respondPkInvite,
  SaMarqueeConfig,
  SaModerationRecord,
  sendDirectMessage,
  sendLiveRoomJoinRequest,
  sendLiveRoomMessage,
  sendPkInvite,
  startLiveRoomSession,
  subscribeToDirectMessages,
  subscribeToDirectThreads,
  subscribeToLiveRoom,
  subscribeToLiveRoomJoinRequests,
  subscribeToLiveRoomMessages,
  subscribeToUserPkInvites,
  updateLiveRoomSession,
} from '../firebase';
import { processUploadedImage } from '../utils/imageUpload';
import {
  claimRoomSeatRemote,
  computePkScoresFromGiftEvents,
  computeTopSupportersFromEvents,
  CreatorStudioRoomGiftEventRecord,
  determinePkWinner,
  ensureStarterWalletOnce,
  initializeHostRoomSeats,
  joinOrPulseRoomPresence,
  leaveRoomPresence,
  LiveRoomAccessGrantRecord,
  LiveRoomPresenceRecord,
  LiveRoomSeatRecord,
  sendCreatorStudioGiftTransaction,
  STARTER_DIAMOND_ALLOCATION,
  subscribeToCreatorStudioPkGiftEvents,
  subscribeToCreatorStudioRoomGiftEvents,
  subscribeToMyPrivateRoomAccess,
  subscribeToRoomAccessGrants,
  subscribeToRoomPresence,
  subscribeToRoomSeats,
  toRoomGiftOverlayEvent,
  updateRoomSeatMediaRemote,
  vacateRoomSeatRemote,
} from '../services/creatorStudioService';
import {
  CreatorTheme,
  RoomGiftEventRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftCategory,
  VirtualGiftRecord,
} from '../types/creator';
import { CreatorStudioGiftOverlay } from './studio/CreatorStudioGiftOverlay';
import { CreatorStudioGiftSheet } from './studio/CreatorStudioGiftSheet';
import {
  PkPopupData,
  StudioDiamondShopModal,
  StudioEndLiveModal,
  StudioGuestLiveSheet,
  StudioInboxSheet,
  StudioLiveMenuSheet,
  StudioMusicPlaylistSheet,
  StudioPkBattleSheet,
  StudioPkRequestPopupModal,
  StudioShareSheet,
  StudioViewerBlockSheet,
  StudioViewerGamesSheet,
  StudioViewerMenuSheet,
  StudioViewerQualitySheet,
  StudioViewerReportSheet,
  StudioViewersModal,
  ViewerSheetKind,
} from './studio/CreatorStudioModals';
import { PkBattleStage, PkResultState } from './studio/PkBattleStage';
import { SoloGuestWindow } from './studio/SoloGuestWindow';
import { StudioAvatar } from './studio/StudioAvatar';
import { useLiveRoomWebRtc } from './studio/useLiveRoomWebRtc';
import {
  createStudioBackdropDataUrl,
  FaceFilterPreset,
  InboxThreadItem,
  OutgoingWaitingPk,
  PkCandidateHost,
  PkDurationOption,
  PkParticipant,
  STUDIO_BEAUTY_PRESETS,
  STUDIO_CATEGORIES,
  STUDIO_FACE_FILTERS,
  STUDIO_QUICK_EMOJIS,
  StudioModeLabel,
  StudioMusicTrack,
  StudioPersonProfile,
  StudioScreenId,
  UnifiedFlowScreen,
  VIEWER_QUALITY_PRESETS,
} from './studio/studioTypes';
import './studio/creatorStudio.css';

export type { StudioScreenId };

interface MeeiCreatorStudioProps {
  user: User | null;
  profileName: string;
  profileAvatar: string;
  meeiPublicId?: string;
  initialScreen?: StudioScreenId;
  initialFlow?: UnifiedFlowScreen;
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
  onOpenAdminPanel?: (
    tab?: 'sa_hub' | 'gift_box' | 'stealth_live' | 'ads_banners',
    giftCategory?: VirtualGiftCategory
  ) => void;
  messengerUnreadCount?: number;
  onOpenMessenger?: (options?: {
    boxTab?: 'inbox' | 'request' | 'system';
    returnFlow?: UnifiedFlowScreen;
    peer?: {
      uid: string;
      displayName: string;
      photoURL?: string;
      initialText?: string;
    };
  }) => void;
  onOpenCreatorCenter?: (returnFlow?: UnifiedFlowScreen) => void;
  onOpenGame?: (game: 'ludo' | 'chess', returnFlow?: UnifiedFlowScreen) => void;
  onSendDirectMessage?: (targetName: string, targetUid: string, text: string) => void;
  onClose: () => void;
  onShowToast: (msg: string) => void;
  onLiveStarted?: (room: LiveRoomRecord) => void;
  onLiveEnded?: (roomId: string) => void;
}

interface FloatingBubbleItem {
  id: string;
  icon: string;
  bg: string;
  x: number;
  y: number;
  driftX: string;
  dur: string;
  size: number;
  fast: boolean;
}

interface TapRippleItem {
  id: string;
  x: number;
  y: number;
}

interface ChatFeedItem {
  id: string;
  sender: string;
  text: string;
  highlight?: boolean;
}

const DEFAULT_MUSIC_TRACKS: StudioMusicTrack[] = [
  { id: 'trk1', title: 'Neon Velvet.mp3', tag: 'Default MP3', url: '', freq: 261.63 },
  { id: 'trk2', title: 'Magenta Pulse.mp3', tag: 'Default MP3', url: '', freq: 329.63 },
  { id: 'trk3', title: 'Violet Sunset.mp3', tag: 'Default MP3', url: '', freq: 392.0 },
];

const BUBBLE_ICONS = ['❤️', '💖', '🩷', '💜', '🧡', '💛'];
const HEART_BUBBLE_ICONS = ['❤️', '💖', '🩷', '💜', '🧡', '💛', '❤️‍🔥'];
const BUBBLE_GRADIENTS = [
  'linear-gradient(135deg, rgba(246,211,101,0.94), rgba(212,175,55,0.92))',
  'linear-gradient(135deg, rgba(212,175,55,0.92), rgba(185,119,41,0.92))',
  'linear-gradient(135deg, rgba(251,246,239,0.96), rgba(243,229,208,0.96))',
];
const HEART_BUBBLE_GRADIENTS = [
  'linear-gradient(135deg, rgba(255,107,139,0.92), rgba(225,29,72,0.88))',
  'linear-gradient(135deg, rgba(246,211,101,0.92), rgba(212,175,55,0.90))',
  'linear-gradient(135deg, rgba(251,113,133,0.92), rgba(190,24,93,0.88))',
  'linear-gradient(135deg, rgba(244,114,182,0.92), rgba(168,85,247,0.88))',
];

function mapInitialMode(
  initialScreen?: StudioScreenId,
  watchingRoom?: LiveRoomRecord | null
): StudioModeLabel {
  const m = watchingRoom?.mode;
  if (m === 'pk_1v1' || m === 'punishment_pk') return '1V1 PK';
  if (m === 'multi_pk') return 'Multi PK';
  if (m === 'audio_room') return 'Audio Room';
  if (m === 'private_room') return 'Private Room';
  if (initialScreen === 'audio_room') return 'Audio Room';
  if (initialScreen === 'private_room') return 'Private Room';
  if (initialScreen === 'pk_1v1' || initialScreen === 'punishment_pk') return '1V1 PK';
  if (initialScreen === 'multi_pk') return 'Multi PK';
  return 'Live';
}

function mapModeToFirebase(mode: StudioModeLabel): CreatorStudioMode {
  if (mode === '1V1 PK') return 'pk_1v1';
  if (mode === 'Multi PK') return 'multi_pk';
  if (mode === 'Audio Room') return 'audio_room';
  if (mode === 'Private Room') return 'private_room';
  return 'live';
}

function detectTrackFacingMode(
  track: MediaStreamTrack | undefined,
  fallback: 'user' | 'environment'
): 'user' | 'environment' {
  if (!track) return fallback;
  try {
    const settings = track.getSettings?.();
    if (settings?.facingMode === 'environment') return 'environment';
    if (settings?.facingMode === 'user') return 'user';
  } catch {
    // ignore getSettings errors
  }
  const label = (track.label || '').toLowerCase();
  if (/back|rear|environment|world/.test(label)) return 'environment';
  if (/front|user|face|facetime|integrated/.test(label)) return 'user';
  return fallback;
}

async function applyProfessionalCameraCapabilities(
  track: MediaStreamTrack | undefined
): Promise<void> {
  if (!track || typeof track.getCapabilities !== 'function') return;
  try {
    const caps = track.getCapabilities() as MediaTrackCapabilities & {
      focusMode?: string[];
      exposureMode?: string[];
      whiteBalanceMode?: string[];
      exposureCompensation?: { min?: number; max?: number };
    };
    const adv: Record<string, unknown> = {};
    if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
      adv.focusMode = 'continuous';
    }
    if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
      adv.exposureMode = 'continuous';
    }
    if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) {
      adv.whiteBalanceMode = 'continuous';
    }
    if (
      caps.exposureCompensation &&
      typeof caps.exposureCompensation.min === 'number' &&
      typeof caps.exposureCompensation.max === 'number' &&
      caps.exposureCompensation.max > 0
    ) {
      adv.exposureCompensation = Math.min(
        caps.exposureCompensation.max,
        Math.max(caps.exposureCompensation.min, 0.2)
      );
    }
    if (Object.keys(adv).length > 0 && typeof track.applyConstraints === 'function') {
      await track.applyConstraints({
        advanced: [adv],
      } as MediaTrackConstraints);
    }
  } catch {
    // Unsupported capability constraints on some webcams/browsers — non-fatal
  }
}

async function findPrimaryCameraDeviceId(
  facing: 'user' | 'environment'
): Promise<string | undefined> {
  if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) {
    return undefined;
  }
  try {
    const devices = await navigator.mediaDevices.enumerateDevices();
    const videoDevices = devices.filter((d) => d.kind === 'videoinput' && Boolean(d.deviceId));
    if (videoDevices.length <= 1) return undefined;
    if (facing === 'environment') {
      const primaryRear = videoDevices.find(
        (d) =>
          /back|rear|environment|world/i.test(d.label) &&
          !/ultra|wide|macro|depth|tele|0\.5x/i.test(d.label)
      );
      const anyRear = videoDevices.find((d) =>
        /back|rear|environment|world/i.test(d.label)
      );
      return primaryRear?.deviceId || anyRear?.deviceId || videoDevices[1]?.deviceId;
    }
    const primaryFront = videoDevices.find((d) =>
      /front|user|face|facetime|integrated/i.test(d.label)
    );
    return primaryFront?.deviceId || videoDevices[0]?.deviceId;
  } catch {
    return undefined;
  }
}

const ZERO_AUDIO_BANDS: [number, number, number, number, number] = [0, 0, 0, 0, 0];

export const MeeiCreatorStudio: React.FC<MeeiCreatorStudioProps> = ({
  user,
  profileName,
  profileAvatar,
  meeiPublicId,
  initialScreen = 'live_setup',
  initialFlow,
  watchingRoom = null,
  publicLiveRooms = [],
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
  onToggleFollow,
  onOpenAdminPanel,
  messengerUnreadCount,
  onOpenMessenger,
  onOpenCreatorCenter,
  onOpenGame,
  onSendDirectMessage,
  onClose,
  onShowToast,
  onLiveStarted,
  onLiveEnded,
}) => {
  const effectiveName = (profileName || user?.displayName || 'MEEi Creator').trim();
  const effectiveAvatar = profileAvatar || user?.photoURL || '';
  const effectivePublicId = meeiPublicId || (user?.uid ? getMeeiPublicId(user.uid) : '104829');
  const activeUid = user?.uid || 'guest_local';

  /* =========================================================================
     UNIFIED SCREEN FLOW & SAFETY GATES
     ========================================================================= */
  const [flowScreen, setFlowScreen] = useState<UnifiedFlowScreen>(() =>
    initialFlow || (watchingRoom ? 'viewer' : initialScreen === 'creator_live' ? 'creator' : 'prelive')
  );
  const [currentMode, setCurrentMode] = useState<StudioModeLabel>(() =>
    mapInitialMode(initialScreen, watchingRoom)
  );

  // Check active moderation lock
  const activeModeration = useMemo(() => {
    return (
      saModerations.find(
        (m) =>
          (m.targetId === user?.uid || m.targetId === effectivePublicId) &&
          (m.banStatus === 'A_CLASS_BAN' ||
            m.banStatus === 'B_CLASS_BAN' ||
            m.banStatus === 'GLOBAL_BAN')
      ) || null
    );
  }, [saModerations, user?.uid, effectivePublicId]);

  const [privateUnlocked, setPrivateUnlocked] = useState(
    () =>
      !watchingRoom ||
      watchingRoom.mode !== 'private_room' ||
      watchingRoom.hostUid === user?.uid
  );
  const [passcodePromptInput, setPasscodePromptInput] = useState('');
  const [joiningPrivateReq, setJoiningPrivateReq] = useState(false);

  /* =========================================================================
     SHARED HIGH-QUALITY FRONT & BACK HARDWARE CAMERA (PRE-LIVE + CREATOR)
     ========================================================================= */
  const [cameraEnabled, setCameraEnabled] = useState(true);
  const [cameraFacing, setCameraFacing] = useState<'user' | 'environment'>('user');
  const [realCamReady, setRealCamReady] = useState(false);
  const [cameraBlockedHint, setCameraBlockedHint] = useState(false);
  const [grid3x3Enabled, setGrid3x3Enabled] = useState(false);
  const [activePreLiveDrawer, setActivePreLiveDrawer] = useState<
    null | 'optics' | 'beauty' | 'audio'
  >(null);
  const [focusReticle, setFocusReticle] = useState<{ x: number; y: number; key: number } | null>(
    null
  );

  // Clear Bright Default Face Filter & Optics
  const [beautyPresetId, setBeautyPresetId] = useState<string>(STUDIO_BEAUTY_PRESETS[0].id);
  const [evVal, setEvVal] = useState<number>(0.6);
  const [faceBrightness, setFaceBrightness] = useState<number>(
    STUDIO_BEAUTY_PRESETS[0].brightness
  );
  const [contrastPop, setContrastPop] = useState<number>(STUDIO_BEAUTY_PRESETS[0].contrast);
  const [vibrance, setVibrance] = useState<number>(STUDIO_BEAUTY_PRESETS[0].vibrance);
  const [selectedFaceFilterId, setSelectedFaceFilterId] = useState<string>(
    STUDIO_FACE_FILTERS[0].id
  );

  const [micMuted, setMicMuted] = useState(false);
  const [micGain, setMicGain] = useState(88);

  const sharedVideoRef = useRef<HTMLVideoElement | null>(null);
  const activeStreamRef = useRef<MediaStream | null>(null);
  const [hostStreamState, setHostStreamState] = useState<MediaStream | null>(null);
  const cameraSeqRef = useRef<number>(0);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);

  const frontBackdropUrl = useMemo(() => createStudioBackdropDataUrl('user'), []);
  const backBackdropUrl = useMemo(() => createStudioBackdropDataUrl('environment'), []);

  const stopHardwareCamera = useCallback(() => {
    if (activeStreamRef.current) {
      activeStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      activeStreamRef.current = null;
    }
    setHostStreamState(null);
    setRealCamReady(false);
    if (sharedVideoRef.current) {
      sharedVideoRef.current.srcObject = null;
    }
  }, []);

  const attachStreamToSharedVideo = useCallback(async (stream: MediaStream) => {
    const v = sharedVideoRef.current;
    if (!v) return;
    if (v.srcObject !== stream) {
      v.srcObject = stream;
    }
    try {
      await v.play();
    } catch {
      // Autoplay retry on next user gesture
    }
  }, []);

  const requestHardwareCamera = useCallback(
    async (facing: 'user' | 'environment', userInitiated = false) => {
      const seq = ++cameraSeqRef.current;
      setCameraEnabled(true);
      setCameraBlockedHint(false);

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setCameraBlockedHint(true);
        return false;
      }

      stopHardwareCamera();
      const isBack = facing === 'environment';
      const preferredDeviceId = await findPrimaryCameraDeviceId(facing);

      const attempts: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { exact: facing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30, min: 24 },
          },
          audio: false,
        },
        ...(preferredDeviceId
          ? [
              {
                video: {
                  deviceId: { exact: preferredDeviceId },
                  width: { ideal: 1280 },
                  height: { ideal: 720 },
                  frameRate: { ideal: 30 },
                },
                audio: false,
              },
            ]
          : []),
        {
          video: {
            facingMode: isBack ? { ideal: 'environment' } : { ideal: 'user' },
            width: { ideal: 1280 },
            height: { ideal: 720 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        },
        { video: { facingMode: isBack ? 'environment' : 'user' }, audio: false },
        { video: true, audio: false },
      ];

      for (const constraints of attempts) {
        if (seq !== cameraSeqRef.current) return false;
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (seq !== cameraSeqRef.current) {
            stream.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            return false;
          }
          const track = stream.getVideoTracks()[0];
          if (stream && track) {
            await applyProfessionalCameraCapabilities(track);
            const actualFacing = detectTrackFacingMode(track, facing);
            activeStreamRef.current = stream;
            setHostStreamState(stream);
            setCameraFacing(actualFacing);
            setRealCamReady(true);
            setCameraBlockedHint(false);
            await attachStreamToSharedVideo(stream);
            if (userInitiated) {
              onShowToast(actualFacing === 'environment' ? 'Back HD camera ON' : 'Front HD camera ON');
            }
            return true;
          }
        } catch {
          // try next fallback constraint
        }
      }

      setCameraBlockedHint(true);
      if (userInitiated) {
        onShowToast('Allow camera permission in browser settings');
      }
      return false;
    },
    [attachStreamToSharedVideo, onShowToast, stopHardwareCamera]
  );

  // Auto-start high-quality camera on mount
  useEffect(() => {
    if (activeModeration || isPermanentlyUnder18 || !canAccessLive18Plus) return;
    if (flowScreen !== 'viewer') {
      void requestHardwareCamera('user', false);
    }
    return () => {
      cameraSeqRef.current += 1;
      stopHardwareCamera();
    };
    // Run on mount & safety gate unlock
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [Boolean(activeModeration), isPermanentlyUnder18, canAccessLive18Plus]);

  // Re-attach active stream whenever video mounts or screen toggles between prelive/creator
  useEffect(() => {
    if (flowScreen !== 'viewer' && activeStreamRef.current && sharedVideoRef.current) {
      void attachStreamToSharedVideo(activeStreamRef.current);
    }
  }, [flowScreen, attachStreamToSharedVideo]);

  const handleFlipCamera = () => {
    const next: 'user' | 'environment' = cameraFacing === 'user' ? 'environment' : 'user';
    void requestHardwareCamera(next, true);
  };

  const handleToggleCameraPower = () => {
    if (!cameraEnabled) {
      void requestHardwareCamera(cameraFacing, true);
    } else {
      cameraSeqRef.current += 1;
      stopHardwareCamera();
      setCameraEnabled(false);
      onShowToast('Live Camera OFF');
    }
  };

  const combinedCameraFilterCss = useMemo(() => {
    const evFactor = Math.max(0.88, 1 + evVal * 0.08);
    const b = ((faceBrightness / 100) * evFactor).toFixed(3);
    const c = (contrastPop / 100).toFixed(3);
    const s = (vibrance / 100).toFixed(3);
    const base = `brightness(${b}) contrast(${c}) saturate(${s})`;
    const facePreset = STUDIO_FACE_FILTERS.find((p) => p.id === selectedFaceFilterId);
    return facePreset ? `${base} ${facePreset.css}` : base;
  }, [evVal, faceBrightness, contrastPop, vibrance, selectedFaceFilterId]);

  /* =========================================================================
     PRE-LIVE SETUP & GO-LIVE COUNTDOWN + FIRESTORE LIVE ROOM SESSION
     ========================================================================= */
  const [roomTitle, setRoomTitle] = useState(() => watchingRoom?.title || '');
  const [activeCategory, setActiveCategory] = useState<string>(STUDIO_CATEGORIES[0]);
  const [customCoverUrl, setCustomCoverUrl] = useState<string>('');
  const [countdownDigit, setCountdownDigit] = useState<number | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);

  const [activeRoom, setActiveRoom] = useState<LiveRoomRecord | null>(() => watchingRoom);
  const currentRoomId = activeRoom?.roomId || watchingRoom?.roomId || '';

  const handleCoverUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customCoverUrl.startsWith('blob:')) URL.revokeObjectURL(customCoverUrl);
    setCustomCoverUrl(URL.createObjectURL(file));
    onShowToast('Custom cover uploaded');
  };

  const handleGoLive = () => {
    setActivePreLiveDrawer(null);
    let n = 3;
    setCountdownDigit(3);

    const timer = window.setInterval(() => {
      n -= 1;
      if (n > 0) {
        setCountdownDigit(n);
      } else {
        window.clearInterval(timer);
        setCountdownDigit(null);
        void finalizeStartLive();
      }
    }, 600);
  };

  const finalizeStartLive = async () => {
    const finalTitle = roomTitle.trim() || `${effectiveName} Live Studio`;
    const fbMode = mapModeToFirebase(currentMode);
    const isPrivate = fbMode === 'private_room';

    if (user?.uid) {
      try {
        const privateCodeHash = isPrivate
          ? await hashPrivateRoomCode(roomPasscode)
          : undefined;
        const room = await startLiveRoomSession({
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
          title: finalTitle,
          category: activeCategory,
          mode: fbMode,
          isPrivate,
          privateCodeHash,
          cameraOn: cameraEnabled,
          micOn: !micMuted,
          filterId: selectedFaceFilterId,
        });
        setActiveRoom(room);
        void initializeHostRoomSeats({
          roomId: room.roomId,
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
        }).catch(() => {});
        onLiveStarted?.(room);
      } catch {
        // Fallback smoothly to studio screen even if Firestore quota or rules delay
      }
    }

    pushChatEntry('System', `${effectiveName} went live: "${finalTitle}" (${activeCategory})`, true);
    pushMarqueeText(`✦ LIVE STARTED · "${finalTitle}" in ${activeCategory} ✦`);
    setFlowScreen('creator');
    onShowToast('You are LIVE now!');
  };

  /* =========================================================================
     FIREBASE REAL-TIME SUBSCRIPTIONS (ROOM, MESSAGES, GIFTS, PRESENCE, SEATS, PK)
     ========================================================================= */
  const [roomMessages, setRoomMessages] = useState<LiveRoomMessageRecord[]>([]);
  const [roomPresence, setRoomPresence] = useState<LiveRoomPresenceRecord[]>([]);
  const [roomSeats, setRoomSeats] = useState<LiveRoomSeatRecord[]>([]);
  const [joinRequests, setJoinRequests] = useState<LiveRoomJoinRequestRecord[]>([]);
  const [accessGrants, setAccessGrants] = useState<LiveRoomAccessGrantRecord[]>([]);
  const [pkInvites, setPkInvites] = useState<PkInviteRecord[]>([]);
  const [roomGiftEvents, setRoomGiftEvents] = useState<CreatorStudioRoomGiftEventRecord[]>([]);
  const [pkGiftEvents, setPkGiftEvents] = useState<CreatorStudioRoomGiftEventRecord[]>([]);
  const [localBeansEarned, setLocalBeansEarned] = useState(0);
  const hostInitializedSeatsRoomRef = useRef<string>('');

  // Starter Diamond 2,500 one-time ensure
  useEffect(() => {
    if (!user?.uid) return;
    void ensureStarterWalletOnce(user.uid).catch(() => {});
  }, [user?.uid]);

  useEffect(() => {
    if (!currentRoomId) {
      setRoomSeats((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const unsubRoom = subscribeToLiveRoom(currentRoomId, (r) => {
      if (r) setActiveRoom(r);
    });
    const unsubMsgs = subscribeToLiveRoomMessages(currentRoomId, setRoomMessages);
    const unsubPresence = subscribeToRoomPresence(currentRoomId, setRoomPresence);
    const unsubSeats = subscribeToRoomSeats(currentRoomId, setRoomSeats);
    const isPrivateRoom = Boolean(
      activeRoom?.isPrivate || watchingRoom?.isPrivate || currentMode === 'Private Room'
    );
    const unsubGifts = subscribeToCreatorStudioRoomGiftEvents({
      roomId: currentRoomId,
      isPrivateRoom,
      viewerUid: activeUid,
      hostUid: activeRoom?.hostUid || watchingRoom?.hostUid || activeUid,
      onEvents: setRoomGiftEvents,
    });
    const unsubReqs =
      activeRoom?.hostUid === user?.uid || !watchingRoom
        ? subscribeToLiveRoomJoinRequests(currentRoomId, setJoinRequests)
        : () => {};
    const unsubGrants =
      activeRoom?.hostUid === user?.uid
        ? subscribeToRoomAccessGrants(currentRoomId, setAccessGrants)
        : () => {};

    let unsubPrivateAccess = () => {};
    if (watchingRoom && watchingRoom.mode === 'private_room' && user?.uid) {
      unsubPrivateAccess = subscribeToMyPrivateRoomAccess(currentRoomId, user.uid, (granted) => {
        if (granted) setPrivateUnlocked(true);
      });
    }

    return () => {
      unsubRoom();
      unsubMsgs();
      unsubPresence();
      unsubSeats();
      unsubGifts();
      unsubReqs();
      unsubGrants();
      unsubPrivateAccess();
    };
  }, [
    currentRoomId,
    activeRoom?.hostUid,
    activeRoom?.isPrivate,
    watchingRoom,
    currentMode,
    activeUid,
    user?.uid,
  ]);

  // Safeguard: ensure Firestore seats exist if host enters Creator Live with an active room
  useEffect(() => {
    if (
      flowScreen !== 'creator' ||
      !currentRoomId ||
      !user?.uid ||
      activeRoom?.hostUid !== user.uid ||
      hostInitializedSeatsRoomRef.current === currentRoomId
    ) {
      return;
    }
    const timer = window.setTimeout(() => {
      if (hostInitializedSeatsRoomRef.current === currentRoomId) return;
      const hasInitializedHost = roomSeats.some(
        (s) => s.seatIndex === 0 && s.isHost && s.occupantUid === user.uid
      );
      if (!hasInitializedHost) {
        hostInitializedSeatsRoomRef.current = currentRoomId;
        void initializeHostRoomSeats({
          roomId: currentRoomId,
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
        }).catch(() => {});
      }
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    flowScreen,
    currentRoomId,
    user?.uid,
    activeRoom?.hostUid,
    roomSeats,
    effectiveName,
    effectiveAvatar,
  ]);

  // Room Presence heartbeat
  useEffect(() => {
    if (!currentRoomId || !user?.uid) return;
    const role: 'host' | 'viewer' | 'guest' =
      activeRoom?.hostUid === user.uid || (!watchingRoom && flowScreen === 'creator')
        ? 'host'
        : 'viewer';
    const pulse = () => {
      void joinOrPulseRoomPresence({
        roomId: currentRoomId,
        uid: user.uid,
        displayName: effectiveName,
        avatar: effectiveAvatar,
        role,
      }).catch(() => {});
    };
    pulse();
    const id = window.setInterval(pulse, 25000);
    return () => {
      window.clearInterval(id);
      void leaveRoomPresence(currentRoomId, user.uid).catch(() => {});
    };
  }, [
    currentRoomId,
    user?.uid,
    effectiveName,
    effectiveAvatar,
    activeRoom?.hostUid,
    watchingRoom,
    flowScreen,
  ]);

  // PK Invites listener
  useEffect(() => {
    if (!user?.uid) return;
    return subscribeToUserPkInvites(user.uid, setPkInvites);
  }, [user?.uid]);

  /* =========================================================================
     VIEWERS, FOLLOW & PERMANENT CHAT ENGINE
     ========================================================================= */
  const hostUidForScreen =
    flowScreen === 'viewer' && watchingRoom ? watchingRoom.hostUid : activeUid;
  const hostNameForScreen =
    flowScreen === 'viewer' && watchingRoom ? watchingRoom.hostName : effectiveName;
  const hostAvatarForScreen =
    flowScreen === 'viewer' && watchingRoom
      ? watchingRoom.hostAvatar || frontBackdropUrl
      : effectiveAvatar || frontBackdropUrl;

  const [localFollowed, setLocalFollowed] = useState(false);
  const isHostFollowed =
    followedUids.includes(hostUidForScreen) || localFollowed;

  const handleToggleHostFollow = () => {
    const next = !isHostFollowed;
    setLocalFollowed(next);
    if (onToggleFollow && hostUidForScreen && hostUidForScreen !== activeUid) {
      onToggleFollow(hostUidForScreen, next);
    }
    onShowToast(next ? `Following ${hostNameForScreen}` : `Unfollowed ${hostNameForScreen}`);
  };

  const allViewers: StudioPersonProfile[] = useMemo(() => {
    return roomPresence.map((p) => ({
      id: p.uid,
      uid: p.uid,
      name: p.displayName,
      userId: p.publicId,
      idLevel: p.role === 'host' ? 'HOST' : p.role === 'guest' ? 'GUEST' : 'LV.10',
      avatar: p.avatar || '',
    }));
  }, [roomPresence]);

  const topSupporters = useMemo(
    () => computeTopSupportersFromEvents(roomGiftEvents, 5),
    [roomGiftEvents]
  );

  const top3Circles = useMemo(() => {
    if (topSupporters.length > 0) {
      return topSupporters.slice(0, 3).map((s) => {
        const matched = allViewers.find((v) => v.uid === s.uid);
        return {
          uid: s.uid,
          name: s.name,
          avatar: matched?.avatar || '',
        };
      });
    }
    return allViewers.slice(0, 3).map((v) => ({
      uid: v.uid,
      name: v.name,
      avatar: v.avatar,
    }));
  }, [topSupporters, allViewers]);

  const viewersTotalCount = Math.max(
    activeRoom?.viewerCount || 0,
    allViewers.length,
    flowScreen === 'creator' || flowScreen === 'viewer' ? 1 : 0
  );

  // Permanent Scrollable Chat State
  const [localMessages, setLocalMessages] = useState<ChatFeedItem[]>([
    {
      id: 'init_1',
      sender: 'MEEi Studio',
      text: 'Welcome! HD live studio, permanent chat, Gift Box & PK ready ✨',
      highlight: false,
    },
  ]);

  const combinedMessages: ChatFeedItem[] = useMemo(() => {
    if (roomMessages.length === 0) return localMessages;
    return [
      ...localMessages.slice(0, 1),
      ...roomMessages.map((m) => ({
        id: m.id,
        sender: m.senderName,
        text: m.text,
        highlight: m.msgType === 'gift' || m.msgType === 'system',
      })),
    ];
  }, [localMessages, roomMessages]);

  const [creatorCommentInput, setCreatorCommentInput] = useState('');
  const [viewerCommentInput, setViewerCommentInput] = useState('');
  const [creatorEmojiOpen, setCreatorEmojiOpen] = useState(false);
  const [viewerEmojiOpen, setViewerEmojiOpen] = useState(false);
  const [creatorShowJumpBtn, setCreatorShowJumpBtn] = useState(false);
  const [viewerShowJumpBtn, setViewerShowJumpBtn] = useState(false);
  const creatorChatRef = useRef<HTMLDivElement | null>(null);
  const viewerChatRef = useRef<HTMLDivElement | null>(null);
  const creatorPinnedRef = useRef(true);
  const viewerPinnedRef = useRef(true);

  const pushChatEntry = useCallback((sender: string, text: string, highlight = false) => {
    setLocalMessages((prev) => [
      ...prev,
      { id: `loc_${Date.now()}_${Math.random()}`, sender, text, highlight },
    ]);
  }, []);

  useEffect(() => {
    if (flowScreen === 'creator' && creatorChatRef.current) {
      if (creatorPinnedRef.current) {
        creatorChatRef.current.scrollTop = creatorChatRef.current.scrollHeight;
        setCreatorShowJumpBtn(false);
      } else {
        setCreatorShowJumpBtn(true);
      }
    }
    if (flowScreen === 'viewer' && viewerChatRef.current) {
      if (viewerPinnedRef.current) {
        viewerChatRef.current.scrollTop = viewerChatRef.current.scrollHeight;
        setViewerShowJumpBtn(false);
      } else {
        setViewerShowJumpBtn(true);
      }
    }
  }, [combinedMessages.length, flowScreen]);

  const handleChatScroll = (role: 'creator' | 'viewer') => {
    const el = role === 'creator' ? creatorChatRef.current : viewerChatRef.current;
    if (!el) return;
    const nearBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 28;
    if (role === 'creator') {
      creatorPinnedRef.current = nearBottom;
      if (nearBottom) setCreatorShowJumpBtn(false);
    } else {
      viewerPinnedRef.current = nearBottom;
      if (nearBottom) setViewerShowJumpBtn(false);
    }
  };

  const jumpChatToBottom = (role: 'creator' | 'viewer') => {
    const el = role === 'creator' ? creatorChatRef.current : viewerChatRef.current;
    if (!el) return;
    if (role === 'creator') {
      creatorPinnedRef.current = true;
      setCreatorShowJumpBtn(false);
    } else {
      viewerPinnedRef.current = true;
      setViewerShowJumpBtn(false);
    }
    el.scrollTop = el.scrollHeight;
  };

  const submitLiveComment = async (role: 'creator' | 'viewer', e: React.FormEvent) => {
    e.preventDefault();
    const raw = role === 'creator' ? creatorCommentInput : viewerCommentInput;
    const text = raw.trim();
    if (!text) return;

    if (role === 'creator') {
      setCreatorCommentInput('');
      setCreatorEmojiOpen(false);
      creatorPinnedRef.current = true;
    } else {
      setViewerCommentInput('');
      setViewerEmojiOpen(false);
      viewerPinnedRef.current = true;
    }

    if (currentRoomId && user?.uid) {
      try {
        await sendLiveRoomMessage({
          roomId: currentRoomId,
          senderUid: user.uid,
          senderName: role === 'creator' ? `${effectiveName} (Host)` : effectiveName,
          text,
          msgType: 'chat',
        });
        return;
      } catch {
        // Fallback to local feed
      }
    }
    pushChatEntry(role === 'creator' ? `${effectiveName} (Host)` : effectiveName, text, false);
  };

  /* =========================================================================
     CREATOR SHEETS, INBOX, SHARE, MUSIC, GUEST LIVE, PK & POPUP
     ========================================================================= */
  const [creatorSheet, setCreatorSheet] = useState<
    null | 'menu' | 'msg' | 'share' | 'music' | 'guest' | 'pk' | 'gift'
  >(null);
  const [viewerSheet, setViewerSheet] = useState<ViewerSheetKind>(null);
  const [viewersModalOpen, setViewersModalOpen] = useState(false);
  const [endLiveModalState, setEndLiveModalState] = useState<{ open: boolean; ended: boolean }>({
    open: false,
    ended: false,
  });
  const [diamondShopOpen, setDiamondShopOpen] = useState(false);

  // Inbox State (Half-Screen Live Messenger: Starter + Real Firestore Direct Threads)
  const [inboxThreads, setInboxThreads] = useState<InboxThreadItem[]>(() => [
    {
      id: 'th_welcome',
      uid: 'meei_concierge',
      name: 'MEEi Live Support',
      handle: '@meei.live',
      avatar: effectiveAvatar,
      online: true,
      lastTime: 'Live',
      unread: 1,
      messages: [
        {
          id: 'm1',
          from: 'peer',
          type: 'text',
          text: 'Your live room is ready! Send voice notes, files, or 1x view-once messages.',
          time: 'Live',
          viewOnce: false,
          opened: true,
        },
      ],
    },
    {
      id: 'th_adison',
      uid: 'studio_adison',
      name: 'Adison Lubin',
      handle: '@adison.lubin',
      avatar: createStudioBackdropDataUrl('user'),
      online: true,
      lastTime: '2m',
      unread: 1,
      messages: [
        {
          id: 'm_adison_1',
          from: 'peer',
          type: 'text',
          text: 'Hey! Awesome live stream today, can we do a quick PK round?',
          time: '2m',
          viewOnce: false,
          opened: true,
        },
        {
          id: 'm_adison_v1',
          from: 'peer',
          type: 'voice',
          durationSec: 4,
          bars: [36, 70, 92, 54, 84, 96, 62, 48, 86, 60, 44, 72],
          seed: 1,
          time: '1m',
          viewOnce: false,
          opened: true,
        },
      ],
    },
    {
      id: 'th_james',
      uid: 'studio_james',
      name: 'James Vetrovs',
      handle: '@james.v',
      avatar: createStudioBackdropDataUrl('environment'),
      online: false,
      lastTime: '5m',
      unread: 0,
      messages: [
        {
          id: 'm_james_1',
          from: 'peer',
          type: 'text',
          text: '¡Hola! ¿Cómo va el proyecto en MEEi?',
          time: '5m',
          viewOnce: false,
          opened: true,
        },
      ],
    },
  ]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [realDirectThreads, setRealDirectThreads] = useState<DirectThreadRecord[]>([]);
  const [realThreadMessagesMap, setRealThreadMessagesMap] = useState<
    Record<string, DirectMessageRecord[]>
  >({});
  const [readRealThreadAt, setReadRealThreadAt] = useState<Record<string, number>>({});

  useEffect(() => {
    const uid = user?.uid;
    if (!uid) {
      setRealDirectThreads([]);
      return;
    }
    const unsub = subscribeToDirectThreads(
      uid,
      (threads) => {
        setRealDirectThreads(threads);
      },
      () => {
        // Fallback silently to local starter threads when offline/unpermitted
      }
    );
    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!selectedThreadId || !selectedThreadId.startsWith('fs_')) return;
    const realThreadId = selectedThreadId.slice(3);
    if (!realThreadId) return;
    const unsub = subscribeToDirectMessages(
      realThreadId,
      (msgs) => {
        setRealThreadMessagesMap((prev) => ({ ...prev, [realThreadId]: msgs }));
      },
      () => {
        // Ignore transient permission/offline read issues
      }
    );
    return () => unsub();
  }, [selectedThreadId]);

  const combinedInboxThreads = useMemo<InboxThreadItem[]>(() => {
    const currentUid = user?.uid || '';
    const mappedReal: InboxThreadItem[] = realDirectThreads.map((th) => {
      const peerIdx = th.participantUids[0] === currentUid ? 1 : 0;
      const peerUid = th.participantUids[peerIdx] || th.participantUids[0] || th.threadId;
      const peerName = th.participantNames[peerIdx] || th.participantNames[0] || 'MEEi User';
      const peerAvatar = th.participantAvatars[peerIdx] || effectiveAvatar;
      const rawMsgs = realThreadMessagesMap[th.threadId];
      const timeLabel = new Date(th.updatedAtMs || Date.now()).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      });

      const mappedMsgs: InboxThreadItem['messages'] =
        rawMsgs && rawMsgs.length > 0
          ? rawMsgs.map((m) => {
              const isMe = Boolean(currentUid && m.senderUid === currentUid);
              const isOpened = Boolean(
                m.oneView &&
                  (m.deleted || (currentUid && Array.isArray(m.viewedBy) && m.viewedBy.includes(currentUid)))
              );
              const msgTime = new Date(m.createdAtMs || Date.now()).toLocaleTimeString([], {
                hour: '2-digit',
                minute: '2-digit',
              });
              return {
                id: m.id,
                from: isMe ? 'me' : 'peer',
                type: m.type === 'voice' ? 'voice' : m.type === 'attachment' ? 'file' : 'text',
                text: m.type === 'big-emoji' ? m.emoji || '✨' : m.text,
                fileName: m.fileName,
                url: m.mediaDataUrl || m.audioDataUrl,
                audioDataUrl: m.audioDataUrl,
                isImage: m.kind === 'photo' || m.kind === 'png' || m.kind === 'gif',
                durationSec: m.seconds || 3,
                bars: m.bars,
                seed: m.id.charCodeAt(0) || 1,
                time: msgTime,
                viewOnce: Boolean(m.oneView),
                opened: isOpened,
              };
            })
          : th.lastMessageText
            ? [
                {
                  id: `preview_${th.threadId}`,
                  from: th.lastMessageSenderUid === currentUid ? 'me' : 'peer',
                  type: th.lastMessageType === 'voice' ? 'voice' : 'text',
                  text: th.lastMessageText,
                  durationSec: 3,
                  time: timeLabel,
                  viewOnce: false,
                  opened: true,
                },
              ]
            : [];

      const isUnread =
        Boolean(th.lastMessageSenderUid && th.lastMessageSenderUid !== currentUid) &&
        th.updatedAtMs > (readRealThreadAt[th.threadId] || 0);

      return {
        id: `fs_${th.threadId}`,
        uid: peerUid,
        name: peerName,
        handle: `@${peerName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'meei'}`,
        avatar: peerAvatar,
        unread: isUnread ? 1 : 0,
        isReal: true,
        realThreadId: th.threadId,
        online: true,
        lastTime: timeLabel,
        messages: mappedMsgs,
      };
    });

    return [...mappedReal, ...inboxThreads];
  }, [realDirectThreads, realThreadMessagesMap, readRealThreadAt, inboxThreads, user?.uid, effectiveAvatar]);

  const unreadInboxCount = useMemo(
    () => combinedInboxThreads.reduce((sum, th) => sum + th.unread, 0),
    [combinedInboxThreads]
  );

  const openInboxThread = (id: string | null) => {
    setSelectedThreadId(id);
    if (!id) return;
    if (id.startsWith('fs_')) {
      const realId = id.slice(3);
      setReadRealThreadAt((prev) => ({ ...prev, [realId]: Date.now() }));
    } else {
      setInboxThreads((prev) => prev.map((t) => (t.id === id ? { ...t, unread: 0 } : t)));
    }
  };

  const handleSendInboxMessage = async (
    threadId: string,
    payload: {
      text: string;
      fileAttachment: { name: string; url: string; isImage: boolean; file?: File } | null;
      voiceNote: { durationSec: number; url: string; audioDataUrl?: string } | null;
      viewOnce: boolean;
    }
  ) => {
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const targetThread = combinedInboxThreads.find((t) => t.id === threadId);

    if (targetThread?.isReal && targetThread.realThreadId && user) {
      const realId = targetThread.realThreadId;
      try {
        if (payload.voiceNote) {
          const sec = Math.max(1, Math.round(payload.voiceNote.durationSec || 2));
          await sendDirectMessage({
            threadId: realId,
            senderUid: user.uid,
            senderName: effectiveName,
            type: 'voice',
            seconds: sec,
            duration: `0:${String(sec).padStart(2, '0')}`,
            bars: [38, 68, 90, 52, 82, 95, 60, 44, 84, 58, 42, 74],
            audioDataUrl: payload.voiceNote.audioDataUrl,
            oneView: payload.viewOnce,
          });
        }
        if (payload.fileAttachment) {
          let mediaDataUrl = '';
          if (payload.fileAttachment.isImage && payload.fileAttachment.file) {
            try {
              mediaDataUrl = await processUploadedImage(payload.fileAttachment.file, 640, 0.72);
            } catch {
              mediaDataUrl = '';
            }
          }
          await sendDirectMessage({
            threadId: realId,
            senderUid: user.uid,
            senderName: effectiveName,
            type: 'attachment',
            kind: payload.fileAttachment.isImage ? 'photo' : 'file',
            fileName: payload.fileAttachment.name,
            mediaDataUrl: mediaDataUrl || undefined,
            oneView: payload.viewOnce,
          });
        }
        if (payload.text.trim()) {
          await sendDirectMessage({
            threadId: realId,
            senderUid: user.uid,
            senderName: effectiveName,
            type: 'text',
            text: payload.text.trim(),
          });
        }
        setReadRealThreadAt((prev) => ({ ...prev, [realId]: Date.now() }));
        onShowToast(`Sent to ${targetThread.name}`);
      } catch {
        onShowToast('Unable to send message right now');
      }
      return;
    }

    setInboxThreads((prev) =>
      prev.map((th) => {
        if (th.id !== threadId) return th;
        const additions: InboxThreadItem['messages'] = [];
        if (payload.voiceNote) {
          additions.push({
            id: `msg_v_${Date.now()}`,
            from: 'me',
            type: 'voice',
            url: payload.voiceNote.url,
            audioDataUrl: payload.voiceNote.audioDataUrl,
            durationSec: payload.voiceNote.durationSec,
            bars: [42, 74, 96, 56, 84, 92, 60, 48, 86, 62, 46, 72],
            seed: Date.now() % 7,
            time: nowStr,
            viewOnce: payload.viewOnce,
            opened: false,
          });
        }
        if (payload.fileAttachment) {
          additions.push({
            id: `msg_f_${Date.now() + 1}`,
            from: 'me',
            type: 'file',
            fileName: payload.fileAttachment.name,
            url: payload.fileAttachment.url,
            isImage: payload.fileAttachment.isImage,
            text: !payload.voiceNote ? payload.text || undefined : undefined,
            time: nowStr,
            viewOnce: payload.viewOnce,
            opened: false,
          });
        }
        if (payload.text.trim() && (!payload.fileAttachment || payload.voiceNote)) {
          additions.push({
            id: `msg_t_${Date.now() + 2}`,
            from: 'me',
            type: 'text',
            text: payload.text.trim(),
            time: nowStr,
            viewOnce: payload.viewOnce && !payload.voiceNote && !payload.fileAttachment,
            opened: false,
          });
        }
        return {
          ...th,
          lastTime: nowStr,
          messages: [...th.messages, ...additions],
        };
      })
    );

    if (targetThread) onShowToast(`Sent to ${targetThread.name}`);
  };

  // Share State
  const [roomPasscode, setRoomPasscode] = useState(() => String(Math.floor(1000 + Math.random() * 9000)));
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const toggleInviteUid = (uid: string) => {
    setInvitedUids((prev) => (prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]));
  };

  // MP3 Music Playlist State
  const [musicTracks, setMusicTracks] = useState<StudioMusicTrack[]>(DEFAULT_MUSIC_TRACKS);
  const [currentTrackIdx, setCurrentTrackIdx] = useState(0);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const trackAudioElRef = useRef<HTMLAudioElement | null>(null);
  const webAudioCtxRef = useRef<AudioContext | null>(null);
  const toneLoopRef = useRef<number | null>(null);

  const stopAllMusic = useCallback(() => {
    if (trackAudioElRef.current) {
      trackAudioElRef.current.pause();
    }
    if (toneLoopRef.current) {
      window.clearInterval(toneLoopRef.current);
      toneLoopRef.current = null;
    }
  }, []);

  const startTrackPlayback = useCallback(
    (idx: number, trackList: StudioMusicTrack[] = musicTracks) => {
      const trk = trackList[idx];
      if (!trk) return;
      stopAllMusic();
      setCurrentTrackIdx(idx);
      setMusicPlaying(true);

      if (trk.url) {
        if (!trackAudioElRef.current) trackAudioElRef.current = new Audio();
        trackAudioElRef.current.src = trk.url;
        trackAudioElRef.current.loop = true;
        trackAudioElRef.current.play().catch(() => {});
      } else {
        try {
          const Ctx =
            window.AudioContext ||
            (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
          if (!webAudioCtxRef.current && Ctx) webAudioCtxRef.current = new Ctx();
          const playTone = () => {
            const ctx = webAudioCtxRef.current;
            if (!ctx) return;
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = trk.freq;
            gain.gain.setValueAtTime(0.02, ctx.currentTime);
            gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.7);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start();
            osc.stop(ctx.currentTime + 0.75);
          };
          playTone();
          toneLoopRef.current = window.setInterval(playTone, 1200);
        } catch {
          // ignore browser audio restriction
        }
      }
    },
    [musicTracks, stopAllMusic]
  );

  useEffect(() => {
    return () => {
      stopAllMusic();
      if (webAudioCtxRef.current) {
        webAudioCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAllMusic]);

  const handleAddMp3Files = (files: FileList) => {
    const added: StudioMusicTrack[] = Array.from(files).map((file, i) => ({
      id: `mp3_${Date.now()}_${i}`,
      title: file.name,
      tag: 'Uploaded MP3',
      url: URL.createObjectURL(file),
      freq: 293.66,
    }));
    const nextTracks = [...musicTracks, ...added];
    setMusicTracks(nextTracks);
    startTrackPlayback(nextTracks.length - added.length, nextTracks);
    onShowToast(`Added ${added.length} MP3 song(s)`);
  };

  /* =========================================================================
     GUEST LIVE STATE (FIXED 2 STACKED WINDOWS + LOWER-SLOT FIRST + SYNC + RTC)
     ========================================================================= */

  // Local fallback slots ([0] = Upper Window, [1] = Lower Primary Window)
  const [creatorGuestSlots, setCreatorGuestSlots] = useState<
    [StudioPersonProfile | null, StudioPersonProfile | null]
  >([null, null]);
  const [guestSheetTargetSlot, setGuestSheetTargetSlot] = useState<number | null>(null);
  const [viewerJoinedLive, setViewerJoinedLive] = useState(false);
  const [viewerGuestCamOn, setViewerGuestCamOn] = useState(false);
  const [guestCamFacing, setGuestCamFacing] = useState<'user' | 'environment'>('user');
  const [guestCamReady, setGuestCamReady] = useState(false);
  const [guestVideoStream, setGuestVideoStream] = useState<MediaStream | null>(null);
  const viewerGuestStreamRef = useRef<MediaStream | null>(null);
  const guestCamSeqRef = useRef<number>(0);

  const [guestMicReady, setGuestMicReady] = useState(false);
  const [guestMicMuted, setGuestMicMuted] = useState(false);
  const [guestAudioLevel, setGuestAudioLevel] = useState(0);
  const [guestAudioBands, setGuestAudioBands] = useState<
    [number, number, number, number, number]
  >([0, 0, 0, 0, 0]);
  const guestMicStreamRef = useRef<MediaStream | null>(null);
  const [guestMicStreamState, setGuestMicStreamState] = useState<MediaStream | null>(null);

  // Guest LIVE Invitation and Disconnect confirmation state
  const [guestInviteModalOpen, setGuestInviteModalOpen] = useState(false);
  const [guestDisconnectConfirmOpen, setGuestDisconnectConfirmOpen] = useState(false);
  const [guestDisconnecting, setGuestDisconnecting] = useState(false);
  const selfInitiatedJoinRef = useRef(false);
  const guestInviteAcceptedRef = useRef(false);
  const guestDisconnectTimerRef = useRef<number | null>(null);

  const clearGuestDisconnectTimer = useCallback(() => {
    if (guestDisconnectTimerRef.current !== null) {
      window.clearTimeout(guestDisconnectTimerRef.current);
      guestDisconnectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      if (guestDisconnectTimerRef.current !== null) {
        window.clearTimeout(guestDisconnectTimerRef.current);
        guestDisconnectTimerRef.current = null;
      }
    };
  }, []);

  // Firestore Seat 1 -> Upper Slot (0), Firestore Seat 2 -> Lower Slot (1)
  const upperSeatRecord = useMemo(
    () => roomSeats.find((s) => s.seatIndex === 1) || null,
    [roomSeats]
  );
  const lowerSeatRecord = useMemo(
    () => roomSeats.find((s) => s.seatIndex === 2) || null,
    [roomSeats]
  );
  const hasRemoteSeats = Boolean(currentRoomId && user?.uid && roomSeats.length > 0);

  const resolvedGuestSlots = useMemo(() => {
    const toPerson = (seat: LiveRoomSeatRecord | null): StudioPersonProfile | null => {
      if (!seat || !seat.occupantUid || !seat.occupantUid.trim()) return null;
      return {
        id: seat.occupantUid,
        uid: seat.occupantUid,
        name: seat.occupantName || 'Guest',
        userId: seat.occupantPublicId || getMeeiPublicId(seat.occupantUid),
        idLevel: 'GUEST',
        avatar: seat.occupantAvatar || '',
      };
    };

    const selfPerson: StudioPersonProfile = {
      id: activeUid,
      uid: activeUid,
      name: effectiveName,
      userId: effectivePublicId,
      idLevel: 'GUEST',
      avatar: effectiveAvatar,
    };

    const upperPerson = hasRemoteSeats ? toPerson(upperSeatRecord) : creatorGuestSlots[0];
    const lowerPerson = hasRemoteSeats ? toPerson(lowerSeatRecord) : creatorGuestSlots[1];

    let slot0: {
      person: StudioPersonProfile;
      seat: LiveRoomSeatRecord | null;
      cameraOn: boolean;
      cameraFacing: 'user' | 'environment';
      micOn: boolean;
    } | null = upperPerson
      ? {
          person: upperPerson,
          seat: upperSeatRecord,
          cameraOn: Boolean(upperSeatRecord?.cameraOn),
          cameraFacing: upperSeatRecord?.cameraFacing === 'environment' ? 'environment' : 'user',
          micOn: upperSeatRecord ? upperSeatRecord.micOn : true,
        }
      : null;

    let slot1: {
      person: StudioPersonProfile;
      seat: LiveRoomSeatRecord | null;
      cameraOn: boolean;
      cameraFacing: 'user' | 'environment';
      micOn: boolean;
    } | null = lowerPerson
      ? {
          person: lowerPerson,
          seat: lowerSeatRecord,
          cameraOn: Boolean(lowerSeatRecord?.cameraOn),
          cameraFacing: lowerSeatRecord?.cameraFacing === 'environment' ? 'environment' : 'user',
          micOn: lowerSeatRecord ? lowerSeatRecord.micOn : true,
        }
      : null;

    // If locally joined in Viewer fallback mode before Firestore sync, place ONLY in Lower slot (1) first
    if (!hasRemoteSeats && viewerJoinedLive) {
      const alreadyPlaced =
        slot0?.person.uid === activeUid || slot1?.person.uid === activeUid;
      if (!alreadyPlaced) {
        if (!slot1) {
          slot1 = {
            person: selfPerson,
            seat: null,
            cameraOn: viewerGuestCamOn,
            cameraFacing: guestCamFacing,
            micOn: !guestMicMuted,
          };
        } else if (!slot0) {
          slot0 = {
            person: selfPerson,
            seat: null,
            cameraOn: viewerGuestCamOn,
            cameraFacing: guestCamFacing,
            micOn: !guestMicMuted,
          };
        }
      }
    }

    // Strict deduplication: a single guest can NEVER occupy both upper and lower windows (prefer Lower slot 1)
    if (slot0 && slot1 && slot0.person.uid === slot1.person.uid) {
      slot0 = null;
    }

    return [slot0, slot1] as const;
  }, [
    activeUid,
    effectiveName,
    effectivePublicId,
    effectiveAvatar,
    hasRemoteSeats,
    upperSeatRecord,
    lowerSeatRecord,
    creatorGuestSlots,
    viewerJoinedLive,
    viewerGuestCamOn,
    guestCamFacing,
    guestMicMuted,
  ]);

  const resolvedGuestPersons: [StudioPersonProfile | null, StudioPersonProfile | null] = useMemo(
    () => [resolvedGuestSlots[0]?.person || null, resolvedGuestSlots[1]?.person || null],
    [resolvedGuestSlots]
  );

  const myOccupiedSeat = useMemo(() => {
    if (lowerSeatRecord?.occupantUid === activeUid) return lowerSeatRecord;
    if (upperSeatRecord?.occupantUid === activeUid) return upperSeatRecord;
    return null;
  }, [lowerSeatRecord, upperSeatRecord, activeUid]);

  const isSelfSeatedAsGuest = useMemo(
    () =>
      Boolean(
        myOccupiedSeat ||
          viewerJoinedLive ||
          resolvedGuestSlots.some((entry) => entry?.person.uid === activeUid)
      ),
    [myOccupiedSeat, viewerJoinedLive, resolvedGuestSlots, activeUid]
  );

  const assignGuestToCreatorSlot = useCallback(
    async (person: StudioPersonProfile, preferredSlot?: number): Promise<boolean> => {
      const current0 = resolvedGuestSlots[0]?.person;
      const current1 = resolvedGuestSlots[1]?.person;
      if (current0?.uid === person.uid || current1?.uid === person.uid) {
        return false;
      }

      // Always place 1st guest in Lower slot (1) and 2nd guest in Upper slot (0); never replace an occupied guest
      const targetSlotIndex =
        preferredSlot === 0 && !current0
          ? 0
          : preferredSlot === 1 && !current1
          ? 1
          : !current1
          ? 1
          : !current0
          ? 0
          : null;

      if (targetSlotIndex === null) {
        onShowToast('Both guest windows are full');
        return false;
      }

      if (hasRemoteSeats && currentRoomId && user?.uid) {
        const targetSeatIdx = targetSlotIndex === 0 ? 1 : 2;
        const targetSeat = roomSeats.find((s) => s.seatIndex === targetSeatIdx) || {
          seatIndex: targetSeatIdx,
          isHost: false,
          locked: false,
          micOn: true,
          cameraOn: false,
          cameraFacing: 'user' as const,
          occupantUid: '',
          updatedAtMs: Date.now(),
        };
        try {
          await claimRoomSeatRemote({
            roomId: currentRoomId,
            seat: targetSeat,
            uid: person.uid,
            displayName: person.name,
            avatar: person.avatar,
            cameraOn: false,
            cameraFacing: 'user',
            micOn: true,
          });
          return true;
        } catch {
          onShowToast('Could not connect guest. Please try again.');
          return false;
        }
      }

      setCreatorGuestSlots((prev) => {
        if (prev.some((g) => g?.uid === person.uid)) return prev;
        const next: [StudioPersonProfile | null, StudioPersonProfile | null] = [...prev];
        if (preferredSlot === 0 && !next[0]) {
          next[0] = person;
        } else if (!next[1]) {
          next[1] = person;
        } else if (!next[0]) {
          next[0] = person;
        }
        return next;
      });
      return true;
    },
    [resolvedGuestSlots, hasRemoteSeats, currentRoomId, user?.uid, roomSeats, onShowToast]
  );

  const removeCreatorGuestAtSlot = useCallback(
    (slotIndex: number) => {
      if (hasRemoteSeats && currentRoomId && user?.uid) {
        const seatToVacate = slotIndex === 0 ? upperSeatRecord : lowerSeatRecord;
        if (seatToVacate?.occupantUid) {
          void vacateRoomSeatRemote({
            roomId: currentRoomId,
            seat: seatToVacate,
          }).catch(() => {});
        }
      }
      setCreatorGuestSlots((prev) => {
        const next: [StudioPersonProfile | null, StudioPersonProfile | null] = [...prev];
        next[slotIndex] = null;
        return next;
      });
    },
    [hasRemoteSeats, currentRoomId, user?.uid, upperSeatRecord, lowerSeatRecord]
  );

  const stopViewerGuestCamera = useCallback(() => {
    guestCamSeqRef.current += 1;
    if (viewerGuestStreamRef.current) {
      viewerGuestStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      viewerGuestStreamRef.current = null;
    }
    setGuestVideoStream(null);
    setGuestCamReady(false);
  }, []);

  const stopGuestMicStream = useCallback(() => {
    if (guestMicStreamRef.current) {
      guestMicStreamRef.current.getTracks().forEach((t) => {
        try {
          t.stop();
        } catch {
          // ignore
        }
      });
      guestMicStreamRef.current = null;
    }
    setGuestMicStreamState(null);
    setGuestMicReady(false);
    setGuestAudioLevel(0);
    setGuestAudioBands([0, 0, 0, 0, 0]);
  }, []);

  const startGuestMicStream = useCallback(async () => {
    if (guestMicStreamRef.current) {
      const liveTrack = guestMicStreamRef.current
        .getAudioTracks()
        .find((t) => t.readyState === 'live');
      if (liveTrack) {
        liveTrack.enabled = !guestMicMuted;
        setGuestMicStreamState(guestMicStreamRef.current);
        setGuestMicReady(true);
        return true;
      }
    }
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setGuestMicReady(false);
      return false;
    }
    try {
      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
        },
        video: false,
      });
      if (micStream && micStream.getAudioTracks().length > 0) {
        micStream.getAudioTracks().forEach((t) => {
          t.enabled = !guestMicMuted;
        });
        guestMicStreamRef.current = micStream;
        setGuestMicStreamState(micStream);
        setGuestMicReady(true);
        return true;
      }
    } catch {
      setGuestMicReady(false);
    }
    return false;
  }, [guestMicMuted]);

  type GuestMediaErrorCode = 'denied' | 'busy' | 'not_found' | 'unsupported' | 'failed';

  const classifyMediaError = (err: unknown): GuestMediaErrorCode => {
    const name =
      err && typeof err === 'object' && 'name' in err
        ? String((err as { name?: unknown }).name || '')
        : '';
    if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
      return 'denied';
    }
    if (name === 'NotReadableError' || name === 'TrackStartError' || name === 'AbortError') {
      return 'busy';
    }
    if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
      return 'not_found';
    }
    return 'failed';
  };

  const guestMediaErrorMessage = useCallback((code?: GuestMediaErrorCode): string => {
    if (code === 'denied') return 'Camera permission denied. Allow access in browser settings.';
    if (code === 'busy') return 'Camera is busy or used by another app.';
    if (code === 'not_found') return 'No camera found on this device.';
    if (code === 'unsupported') return 'Camera is not supported in this browser.';
    return 'Could not start guest camera. Please try again.';
  }, []);

  const startGuestLiveCameraStream = useCallback(
    async (
      facing: 'user' | 'environment',
      isFlip = false
    ): Promise<{
      ok: boolean;
      actualFacing: 'user' | 'environment';
      errorCode?: GuestMediaErrorCode;
    }> => {
      const seq = ++guestCamSeqRef.current;

      if (viewerGuestStreamRef.current) {
        viewerGuestStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        viewerGuestStreamRef.current = null;
      }

      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setGuestVideoStream(null);
        setGuestCamReady(false);
        return { ok: false, actualFacing: facing, errorCode: 'unsupported' };
      }

      // Avoid min frameRate constraints (cause OverconstrainedError on low-light mobile cameras)
      // and avoid enumerateDevices() before permission is granted.
      const attempts: MediaStreamConstraints[] = isFlip
        ? [
            {
              video: {
                facingMode: { exact: facing },
                width: { ideal: 720 },
                height: { ideal: 960 },
                aspectRatio: { ideal: 3 / 4 },
              },
              audio: false,
            },
            {
              video: {
                facingMode: { ideal: facing },
                width: { ideal: 720 },
                height: { ideal: 960 },
              },
              audio: false,
            },
            { video: { facingMode: facing }, audio: false },
          ]
        : [
            {
              video: {
                facingMode: { ideal: facing },
                width: { ideal: 720 },
                height: { ideal: 960 },
                aspectRatio: { ideal: 3 / 4 },
              },
              audio: false,
            },
            { video: { facingMode: facing }, audio: false },
            { video: true, audio: false },
          ];

      let lastErrCode: GuestMediaErrorCode = 'failed';
      for (const constraints of attempts) {
        if (seq !== guestCamSeqRef.current) {
          return { ok: false, actualFacing: facing, errorCode: 'failed' };
        }
        try {
          const stream = await navigator.mediaDevices.getUserMedia(constraints);
          if (seq !== guestCamSeqRef.current) {
            stream.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            return { ok: false, actualFacing: facing, errorCode: 'failed' };
          }
          const track = stream.getVideoTracks()[0];
          if (stream && track) {
            track.enabled = true;
            await applyProfessionalCameraCapabilities(track);
            const actualFacing = detectTrackFacingMode(track, facing);
            const videoOnly = new MediaStream([track]);
            viewerGuestStreamRef.current = videoOnly;
            setGuestCamFacing(actualFacing);
            setGuestVideoStream(videoOnly);
            setGuestCamReady(true);
            return { ok: true, actualFacing };
          }
        } catch (err) {
          lastErrCode = classifyMediaError(err);
          if (lastErrCode === 'denied' || lastErrCode === 'not_found') {
            break;
          }
        }
      }

      // On camera flip only (after permission is already granted), try explicit deviceId fallback
      if (isFlip && lastErrCode !== 'denied') {
        const preferredDeviceId = await findPrimaryCameraDeviceId(facing);
        if (preferredDeviceId && seq === guestCamSeqRef.current) {
          try {
            const stream = await navigator.mediaDevices.getUserMedia({
              video: {
                deviceId: { exact: preferredDeviceId },
                width: { ideal: 720 },
                height: { ideal: 960 },
              },
              audio: false,
            });
            const track = stream.getVideoTracks()[0];
            if (track) {
              track.enabled = true;
              await applyProfessionalCameraCapabilities(track);
              const actualFacing = detectTrackFacingMode(track, facing);
              const videoOnly = new MediaStream([track]);
              viewerGuestStreamRef.current = videoOnly;
              setGuestCamFacing(actualFacing);
              setGuestVideoStream(videoOnly);
              setGuestCamReady(true);
              return { ok: true, actualFacing };
            }
          } catch (err) {
            lastErrCode = classifyMediaError(err);
          }
        }
      }

      setGuestVideoStream(null);
      setGuestCamReady(false);
      return { ok: false, actualFacing: facing, errorCode: lastErrCode };
    },
    []
  );

  // Acquire real camera + mic inside ONE single getUserMedia call (prevents mobile parallel-call deadlock/busy errors)
  const acquireGuestCombinedMedia = useCallback(
    async (
      facing: 'user' | 'environment'
    ): Promise<{
      camOk: boolean;
      micOk: boolean;
      actualFacing: 'user' | 'environment';
      errorCode?: GuestMediaErrorCode;
    }> => {
      const seq = ++guestCamSeqRef.current;
      if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
        setGuestVideoStream(null);
        setGuestCamReady(false);
        setGuestMicReady(false);
        return { camOk: false, micOk: false, actualFacing: facing, errorCode: 'unsupported' };
      }

      if (viewerGuestStreamRef.current) {
        viewerGuestStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        viewerGuestStreamRef.current = null;
      }

      if (guestMicStreamRef.current) {
        guestMicStreamRef.current.getTracks().forEach((t) => {
          try {
            t.stop();
          } catch {
            // ignore
          }
        });
        guestMicStreamRef.current = null;
      }

      const audioConstraints: MediaTrackConstraints = {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
      };

      const combinedAttempts: MediaStreamConstraints[] = [
        {
          video: {
            facingMode: { ideal: facing },
            width: { ideal: 720 },
            height: { ideal: 960 },
            aspectRatio: { ideal: 3 / 4 },
          },
          audio: audioConstraints,
        },
        { video: { facingMode: facing }, audio: true },
        { video: true, audio: true },
      ];

      let lastErrCode: GuestMediaErrorCode = 'failed';
      for (const constraints of combinedAttempts) {
        if (seq !== guestCamSeqRef.current) {
          return { camOk: false, micOk: false, actualFacing: facing, errorCode: 'failed' };
        }
        try {
          const combined = await navigator.mediaDevices.getUserMedia(constraints);
          if (seq !== guestCamSeqRef.current) {
            combined.getTracks().forEach((t) => {
              try {
                t.stop();
              } catch {
                // ignore
              }
            });
            return { camOk: false, micOk: false, actualFacing: facing, errorCode: 'failed' };
          }
          const vTrack = combined.getVideoTracks()[0];
          const aTrack = combined.getAudioTracks()[0];

          let camOk = false;
          let actualFacing = facing;
          if (vTrack) {
            vTrack.enabled = true;
            await applyProfessionalCameraCapabilities(vTrack);
            actualFacing = detectTrackFacingMode(vTrack, facing);
            const videoOnly = new MediaStream([vTrack]);
            viewerGuestStreamRef.current = videoOnly;
            setGuestCamFacing(actualFacing);
            setGuestVideoStream(videoOnly);
            setGuestCamReady(true);
            camOk = true;
          }

          let micOk = false;
          if (aTrack) {
            aTrack.enabled = true;
            const audioOnly = new MediaStream([aTrack]);
            guestMicStreamRef.current = audioOnly;
            setGuestMicStreamState(audioOnly);
            setGuestMicReady(true);
            micOk = true;
          }

          if (camOk || micOk) {
            return { camOk, micOk, actualFacing };
          }
        } catch (err) {
          lastErrCode = classifyMediaError(err);
          if (lastErrCode === 'denied') {
            break;
          }
        }
      }

      // Sequential fallbacks if combined A+V failed (e.g. mic denied or webcam missing)
      const camRes =
        lastErrCode === 'denied'
          ? { ok: false, actualFacing: facing, errorCode: 'denied' as GuestMediaErrorCode }
          : await startGuestLiveCameraStream(facing, false);
      const micOk =
        lastErrCode === 'denied' ? false : await startGuestMicStream();

      return {
        camOk: camRes.ok,
        micOk,
        actualFacing: camRes.actualFacing,
        errorCode: camRes.ok ? undefined : camRes.errorCode || lastErrCode,
      };
    },
    [startGuestLiveCameraStream, startGuestMicStream]
  );

  // Show "Guest LIVE Invitation" popup when newly invited by host (so Accept runs getUserMedia inside a real gesture)
  // and clean up camera/mic when a remote seat is vacated by the host
  const wasRemotelySeatedRef = useRef(false);
  const autoCamStartedRef = useRef(false);
  useEffect(() => {
    if (!hasRemoteSeats) {
      wasRemotelySeatedRef.current = false;
      autoCamStartedRef.current = false;
      return;
    }
    if (myOccupiedSeat) {
      const newlySeated = !wasRemotelySeatedRef.current;
      wasRemotelySeatedRef.current = true;
      if (
        newlySeated &&
        !selfInitiatedJoinRef.current &&
        !guestInviteAcceptedRef.current &&
        !autoCamStartedRef.current &&
        !viewerGuestStreamRef.current
      ) {
        setGuestInviteModalOpen(true);
      }
      return;
    }
    if (wasRemotelySeatedRef.current) {
      wasRemotelySeatedRef.current = false;
      autoCamStartedRef.current = false;
      selfInitiatedJoinRef.current = false;
      guestInviteAcceptedRef.current = false;
      clearGuestDisconnectTimer();
      setGuestInviteModalOpen(false);
      setGuestDisconnectConfirmOpen(false);
      setGuestDisconnecting(false);
      setViewerJoinedLive(false);
      setViewerGuestCamOn(false);
      stopViewerGuestCamera();
      stopGuestMicStream();
    }
  }, [
    hasRemoteSeats,
    myOccupiedSeat,
    clearGuestDisconnectTimer,
    stopViewerGuestCamera,
    stopGuestMicStream,
  ]);

  // Real Web Audio API AnalyserNode monitor for guest microphone audio-reactive animation
  useEffect(() => {
    const stream = guestMicStreamState;
    if (!isSelfSeatedAsGuest || !guestMicReady || guestMicMuted || !stream) {
      setGuestAudioLevel(0);
      setGuestAudioBands(ZERO_AUDIO_BANDS);
      return;
    }

    const audioTracks = stream.getAudioTracks();
    if (audioTracks.length === 0) {
      setGuestAudioLevel(0);
      setGuestAudioBands(ZERO_AUDIO_BANDS);
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    let closed = false;
    let rafId: number | null = null;
    let ctx: AudioContext | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let analyser: AnalyserNode | null = null;

    try {
      ctx = new AudioCtx();
      source = ctx.createMediaStreamSource(stream);
      analyser = ctx.createAnalyser();
      analyser.fftSize = 128;
      analyser.smoothingTimeConstant = 0.72;
      source.connect(analyser);

      const timeData = new Uint8Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      let lastPush = 0;

      const tick = (now: number) => {
        if (closed || !analyser) return;
        const track = stream.getAudioTracks()[0];
        if (!track || track.readyState !== 'live' || !track.enabled) {
          setGuestAudioLevel(0);
          setGuestAudioBands(ZERO_AUDIO_BANDS);
        } else if (now - lastPush >= 34) {
          lastPush = now;
          analyser.getByteTimeDomainData(timeData);
          let sumSq = 0;
          for (let i = 0; i < timeData.length; i += 1) {
            const norm = (timeData[i] - 128) / 128;
            sumSq += norm * norm;
          }
          const rms = Math.sqrt(sumSq / timeData.length);
          const level = rms > 0.004 ? Math.min(1, Math.max(0, (rms - 0.003) * 18)) : 0;

          analyser.getByteFrequencyData(freqData);
          const bands: [number, number, number, number, number] = [0, 0, 0, 0, 0];
          if (level > 0.01) {
            const binStarts = [1, 3, 6, 10, 16];
            for (let b = 0; b < 5; b += 1) {
              const sIdx = binStarts[b];
              const eIdx = Math.min(freqData.length - 1, sIdx + 2);
              let total = 0;
              let count = 0;
              for (let j = sIdx; j <= eIdx; j += 1) {
                total += freqData[j];
                count += 1;
              }
              bands[b] = Math.min(1, (total / Math.max(1, count) / 255) * 1.45);
            }
          }
          setGuestAudioLevel(level);
          setGuestAudioBands(bands);
        }
        rafId = window.requestAnimationFrame(tick);
      };

      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      rafId = window.requestAnimationFrame(tick);
    } catch {
      setGuestAudioLevel(0);
      setGuestAudioBands(ZERO_AUDIO_BANDS);
    }

    return () => {
      closed = true;
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      try {
        source?.disconnect();
      } catch {
        // ignore
      }
      try {
        analyser?.disconnect();
      } catch {
        // ignore
      }
      if (ctx && ctx.state !== 'closed') {
        ctx.close().catch(() => {});
      }
      setGuestAudioLevel(0);
      setGuestAudioBands(ZERO_AUDIO_BANDS);
    };
  }, [isSelfSeatedAsGuest, guestMicReady, guestMicMuted, guestMicStreamState]);

  useEffect(() => {
    return () => {
      stopViewerGuestCamera();
      stopGuestMicStream();
    };
  }, [stopViewerGuestCamera, stopGuestMicStream]);

  const syncMySeatMedia = useCallback(
    (patch: {
      cameraOn?: boolean;
      cameraFacing?: 'user' | 'environment';
      micOn?: boolean;
    }) => {
      if (!currentRoomId || !user?.uid || !myOccupiedSeat) return;
      void updateRoomSeatMediaRemote({
        roomId: currentRoomId,
        seat: myOccupiedSeat,
        ...patch,
      }).catch(() => {});
    },
    [currentRoomId, user?.uid, myOccupiedSeat]
  );

  const handleTapGuestWindowToggleCam = async () => {
    if (!isSelfSeatedAsGuest) return;
    if (viewerGuestCamOn) {
      setViewerGuestCamOn(false);
      stopViewerGuestCamera();
      syncMySeatMedia({ cameraOn: false, cameraFacing: guestCamFacing, micOn: !guestMicMuted });
      if (!guestMicStreamRef.current && !guestMicMuted) {
        void startGuestMicStream();
      }
      onShowToast('Guest Camera OFF');
    } else {
      const res = await startGuestLiveCameraStream(guestCamFacing, false);
      if (res.ok) {
        setViewerGuestCamOn(true);
        syncMySeatMedia({ cameraOn: true, cameraFacing: res.actualFacing, micOn: !guestMicMuted });
        onShowToast('Guest Camera ON');
      } else {
        setViewerGuestCamOn(false);
        syncMySeatMedia({ cameraOn: false, cameraFacing: guestCamFacing, micOn: !guestMicMuted });
        onShowToast(guestMediaErrorMessage(res.errorCode));
      }
      if (!guestMicStreamRef.current && !guestMicMuted) {
        void startGuestMicStream();
      }
    }
  };

  const handleAcceptGuestInvite = async () => {
    const invitedSeat = myOccupiedSeat;
    setGuestInviteModalOpen(false);
    guestInviteAcceptedRef.current = true;
    autoCamStartedRef.current = true;
    setViewerJoinedLive(true);

    // Execute getUserMedia directly inside the Accept click gesture for reliable mobile camera/mic permissions
    const media = await acquireGuestCombinedMedia(guestCamFacing);
    setViewerGuestCamOn(media.camOk);
    if (media.micOk) setGuestMicMuted(false);

    if (currentRoomId && user?.uid && invitedSeat) {
      void updateRoomSeatMediaRemote({
        roomId: currentRoomId,
        seat: invitedSeat,
        cameraOn: media.camOk,
        cameraFacing: media.actualFacing,
        micOn: media.micOk || !guestMicMuted,
      }).catch(() => {});
    }

    pushChatEntry(
      'Join Live',
      `${effectiveName} joined the guest seat${
        media.camOk
          ? ' (Camera & Mic ON)'
          : media.micOk
          ? ' (Mic ON · Camera unavailable)'
          : ''
      }!`,
      true
    );
    if (!media.camOk) {
      onShowToast(guestMediaErrorMessage(media.errorCode));
    }
  };

  const handleRejectGuestInvite = async () => {
    const invitedSeat = myOccupiedSeat;
    setGuestInviteModalOpen(false);
    autoCamStartedRef.current = false;
    selfInitiatedJoinRef.current = false;
    guestInviteAcceptedRef.current = false;
    wasRemotelySeatedRef.current = false;
    setViewerJoinedLive(false);
    setViewerGuestCamOn(false);
    stopViewerGuestCamera();
    stopGuestMicStream();

    if (currentRoomId && user?.uid && invitedSeat) {
      try {
        await vacateRoomSeatRemote({
          roomId: currentRoomId,
          seat: invitedSeat,
        });
      } catch {
        // ignore remote vacate errors on reject
      }
    }
    setCreatorGuestSlots((prev) => [
      prev[0]?.uid === activeUid ? null : prev[0],
      prev[1]?.uid === activeUid ? null : prev[1],
    ]);
    onShowToast('Invitation declined');
  };

  const handleOpenGuestDisconnectConfirm = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (guestDisconnecting) return;
    setGuestDisconnectConfirmOpen(true);
  };

  const handleConfirmDisconnectGuest = () => {
    setGuestDisconnectConfirmOpen(false);
    clearGuestDisconnectTimer();
    setGuestDisconnecting(true);
    const seatToLeave = myOccupiedSeat;

    guestDisconnectTimerRef.current = window.setTimeout(() => {
      guestDisconnectTimerRef.current = null;
      autoCamStartedRef.current = false;
      selfInitiatedJoinRef.current = false;
      guestInviteAcceptedRef.current = false;
      wasRemotelySeatedRef.current = false;
      setGuestInviteModalOpen(false);
      setGuestDisconnecting(false);
      setViewerJoinedLive(false);
      setViewerGuestCamOn(false);
      stopViewerGuestCamera();
      stopGuestMicStream();

      if (currentRoomId && user?.uid && seatToLeave) {
        void vacateRoomSeatRemote({
          roomId: currentRoomId,
          seat: seatToLeave,
        }).catch(() => {});
      }
      setCreatorGuestSlots((prev) => [
        prev[0]?.uid === activeUid ? null : prev[0],
        prev[1]?.uid === activeUid ? null : prev[1],
      ]);
      onShowToast('Guest call ended');
    }, 650);
  };

  const handleToggleViewerJoinGuest = async () => {
    if (guestInviteModalOpen) {
      await handleAcceptGuestInvite();
      return;
    }
    if (!isSelfSeatedAsGuest) {
      // Check seat availability BEFORE requesting camera/mic permissions
      let targetSeat: LiveRoomSeatRecord | null = null;
      const isRemoteAuthRoom = Boolean(currentRoomId && user?.uid && user.uid !== 'guest_local');

      if (isRemoteAuthRoom) {
        // Place 1st guest ONLY in Lower slot (Firestore seat 2); 2nd guest in Upper slot (seat 1)
        const seat2 = lowerSeatRecord || {
          seatIndex: 2,
          isHost: false,
          locked: false,
          micOn: true,
          cameraOn: false,
          cameraFacing: 'user' as const,
          occupantUid: '',
          updatedAtMs: Date.now(),
        };
        const seat1 = upperSeatRecord || {
          seatIndex: 1,
          isHost: false,
          locked: false,
          micOn: true,
          cameraOn: false,
          cameraFacing: 'user' as const,
          occupantUid: '',
          updatedAtMs: Date.now(),
        };
        const seat2Open = !seat2.occupantUid || seat2.occupantUid === user!.uid;
        const seat1Open = !seat1.occupantUid || seat1.occupantUid === user!.uid;
        targetSeat = seat2Open ? seat2 : seat1Open ? seat1 : null;

        if (!targetSeat) {
          onShowToast('Both guest windows are full');
          return;
        }
      } else if (resolvedGuestSlots[1] && resolvedGuestSlots[0]) {
        onShowToast('Both guest windows are full');
        return;
      }

      // Single combined getUserMedia inside the tap gesture avoids mobile parallel-call deadlocks
      selfInitiatedJoinRef.current = true;
      autoCamStartedRef.current = true;
      setViewerJoinedLive(true);
      const media = await acquireGuestCombinedMedia(guestCamFacing);

      if (isRemoteAuthRoom && targetSeat && currentRoomId && user?.uid) {
        if (targetSeat.occupantUid !== user.uid) {
          try {
            await claimRoomSeatRemote({
              roomId: currentRoomId,
              seat: targetSeat,
              uid: user.uid,
              displayName: effectiveName,
              avatar: effectiveAvatar,
              cameraOn: media.camOk,
              cameraFacing: media.actualFacing,
              micOn: media.micOk || !guestMicMuted,
            });
          } catch {
            autoCamStartedRef.current = false;
            selfInitiatedJoinRef.current = false;
            setViewerJoinedLive(false);
            setViewerGuestCamOn(false);
            stopViewerGuestCamera();
            stopGuestMicStream();
            onShowToast('Could not join Guest Live. Please try again.');
            return;
          }
        } else {
          void updateRoomSeatMediaRemote({
            roomId: currentRoomId,
            seat: targetSeat,
            cameraOn: media.camOk,
            cameraFacing: media.actualFacing,
            micOn: media.micOk || !guestMicMuted,
          }).catch(() => {});
        }

        void sendLiveRoomJoinRequest({
          roomId: currentRoomId,
          requesterUid: user.uid,
          requesterName: effectiveName,
          requestKind: 'guest_live',
        }).catch(() => {});
      }

      setViewerGuestCamOn(media.camOk);
      if (media.micOk) {
        setGuestMicMuted(false);
      }

      pushChatEntry(
        'Join Live',
        `${effectiveName} joined the guest seat${
          media.camOk
            ? ' (Camera & Mic ON)'
            : media.micOk
            ? ' (Mic ON · Camera unavailable)'
            : ''
        }!`,
        true
      );
      if (!media.camOk) {
        onShowToast(guestMediaErrorMessage(media.errorCode));
      }
    } else {
      await handleTapGuestWindowToggleCam();
    }
  };

  const handleFlipGuestCamera = async (e: React.MouseEvent) => {
    e.stopPropagation();
    const targetFacing: 'user' | 'environment' =
      guestCamFacing === 'user' ? 'environment' : 'user';
    const res = await startGuestLiveCameraStream(targetFacing, true);
    if (res.ok) {
      setViewerGuestCamOn(true);
      syncMySeatMedia({
        cameraOn: true,
        cameraFacing: res.actualFacing,
        micOn: !guestMicMuted,
      });
      onShowToast(
        res.actualFacing === 'environment' ? 'Guest Rear Camera' : 'Guest Front Camera'
      );
    } else {
      if (viewerGuestCamOn) {
        setViewerGuestCamOn(false);
        syncMySeatMedia({
          cameraOn: false,
          cameraFacing: guestCamFacing,
          micOn: !guestMicMuted,
        });
      }
      onShowToast(
        res.errorCode === 'denied'
          ? guestMediaErrorMessage('denied')
          : 'Camera switch unavailable'
      );
    }
  };

  // Tapping the Mic icon inside the guest window toggles Camera OFF (audio-only profile with real mic animation) / Camera ON
  const handleToggleGuestMic = async (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isSelfSeatedAsGuest) return;
    if (viewerGuestCamOn) {
      setViewerGuestCamOn(false);
      stopViewerGuestCamera();
      setGuestMicMuted(false);
      let micOk = guestMicReady;
      if (guestMicStreamRef.current) {
        const liveAudio = guestMicStreamRef.current
          .getAudioTracks()
          .find((t) => t.readyState === 'live');
        if (liveAudio) {
          liveAudio.enabled = true;
          micOk = true;
          setGuestMicReady(true);
        } else {
          micOk = await startGuestMicStream();
        }
      } else {
        micOk = await startGuestMicStream();
      }
      syncMySeatMedia({
        cameraOn: false,
        cameraFacing: guestCamFacing,
        micOn: micOk || true,
      });
      onShowToast(
        micOk ? 'Camera OFF · Mic Active' : 'Allow microphone permission for audio animation'
      );
    } else {
      await handleTapGuestWindowToggleCam();
    }
  };



  /* =========================================================================
     PK BATTLE & OFFICIAL PK REQUEST POP-UP WORKFLOW
     ========================================================================= */
  const pkCandidates: PkCandidateHost[] = useMemo(() => {
    return publicLiveRooms
      .filter((r) => r.status === 'live' && r.hostUid !== user?.uid)
      .map((r) => ({
        uid: r.hostUid,
        name: r.hostName,
        publicId: r.hostPublicId || getMeeiPublicId(r.hostUid),
        avatar: r.hostAvatar || frontBackdropUrl,
        isLiveNow: true,
        isRealRoom: true,
        roomId: r.roomId,
        roomTitle: r.title,
        viewerCount: r.viewerCount,
      }));
  }, [publicLiveRooms, user?.uid, frontBackdropUrl]);

  const [pkTab, setPkTab] = useState<'1v1' | 'official'>('1v1');
  const [pk1v1Mins, setPk1v1Mins] = useState<PkDurationOption>(5);
  const [pkOfficialMins, setPkOfficialMins] = useState<15 | 30>(15);
  const [sendingPkInvite, setSendingPkInvite] = useState(false);
  const [outgoingWaitingPk, setOutgoingWaitingPk] = useState<OutgoingWaitingPk | null>(null);
  const [pkPopup, setPkPopup] = useState<PkPopupData | null>(null);
  const seenPopupInviteIdsRef = useRef<Set<string>>(new Set());

  // Active PK Arena State
  const [pkActive, setPkActive] = useState(false);
  const [activePkInviteId, setActivePkInviteId] = useState<string | null>(null);
  const [pkStartedAtMs, setPkStartedAtMs] = useState<number>(0);
  const [pkModeLabel, setPkModeLabel] = useState('1V1 PK');
  const [pkDurationMins, setPkDurationMins] = useState<number>(5);
  const [pkSecRemaining, setPkSecRemaining] = useState<number>(300);
  const [pkRunning, setPkRunning] = useState(false);
  const [pkParticipants, setPkParticipants] = useState<PkParticipant[]>([]);
  const [localPkHostBonus, setLocalPkHostBonus] = useState(0);
  const [localPkOppBonus, setLocalPkOppBonus] = useState(0);
  const [pkResult, setPkResult] = useState<PkResultState | null>(null);
  const pkFinalizedRoundRef = useRef<number>(0);

  // Re-attach active camera stream when exiting full-screen PK back to solo Creator Live
  useEffect(() => {
    if (flowScreen !== 'viewer' && !pkActive && activeStreamRef.current && sharedVideoRef.current) {
      void attachStreamToSharedVideo(activeStreamRef.current);
    }
  }, [flowScreen, pkActive, attachStreamToSharedVideo]);

  // Hydrate Viewer PK stage when watching a live pk_1v1 room
  useEffect(() => {
    const roomMode = activeRoom?.mode || watchingRoom?.mode;
    if (flowScreen === 'viewer' && (roomMode === 'pk_1v1' || roomMode === 'punishment_pk')) {
      if (!pkActive) {
        const hostUid = activeRoom?.hostUid || watchingRoom?.hostUid || 'host_left';
        const hostName = activeRoom?.hostName || watchingRoom?.hostName || effectiveName;
        const hostAvatar = activeRoom?.hostAvatar || watchingRoom?.hostAvatar || frontBackdropUrl;
        const oppCand = pkCandidates[0];
        setCurrentMode('1V1 PK');
        setPkActive(true);
        setPkStartedAtMs((prev) => prev || activeRoom?.updatedAtMs || Date.now());
        setPkRunning(true);
        setPkResult(null);
        pkFinalizedRoundRef.current = 0;
        setPkParticipants([
          {
            id: hostUid,
            uid: hostUid,
            side: 'left',
            isCaptain: true,
            slotLabel: 'Host',
            name: hostName,
            userId: getMeeiPublicId(hostUid),
            idLevel: 'HOST',
            score: 0,
            muted: !(activeRoom?.micOn ?? true),
            joined: true,
            photo: hostAvatar,
            avatar: hostAvatar,
          },
          {
            id: oppCand?.uid || 'pk_opponent',
            uid: oppCand?.uid || 'pk_opponent',
            side: 'right',
            isCaptain: true,
            slotLabel: 'Opponent',
            name: oppCand?.name || 'Challenger',
            userId: oppCand?.publicId || '204810',
            idLevel: 'HOST',
            score: 0,
            muted: false,
            joined: true,
            photo: oppCand?.avatar || backBackdropUrl,
            avatar: oppCand?.avatar || backBackdropUrl,
          },
        ]);
      }
    }
  }, [
    activeRoom?.hostAvatar,
    activeRoom?.hostName,
    activeRoom?.hostUid,
    activeRoom?.micOn,
    activeRoom?.mode,
    activeRoom?.updatedAtMs,
    backBackdropUrl,
    effectiveName,
    flowScreen,
    frontBackdropUrl,
    pkActive,
    pkCandidates,
    watchingRoom?.hostAvatar,
    watchingRoom?.hostName,
    watchingRoom?.hostUid,
    watchingRoom?.mode,
  ]);

  // Sync PK gift events when an active Firestore PK invite exists
  useEffect(() => {
    if (!activePkInviteId || !pkActive) return;
    return subscribeToCreatorStudioPkGiftEvents(activePkInviteId, setPkGiftEvents);
  }, [activePkInviteId, pkActive]);

  const activePkInviteRecord = useMemo(
    () =>
      activePkInviteId
        ? pkInvites.find((inv) => inv.inviteId === activePkInviteId && inv.status === 'accepted') || null
        : null,
    [activePkInviteId, pkInvites]
  );

  const pkScores = useMemo(
    () =>
      computePkScoresFromGiftEvents({
        events: pkGiftEvents,
        pkInviteId: activePkInviteId,
        pkStartedAtMs,
        leftHostUids: pkParticipants.filter((p) => p.side === 'left').map((p) => p.uid),
        rightHostUids: pkParticipants.filter((p) => p.side === 'right').map((p) => p.uid),
      }),
    [pkGiftEvents, activePkInviteId, pkStartedAtMs, pkParticipants]
  );
  const displayLeftPkScore = pkScores.leftScore + localPkHostBonus;
  const displayRightPkScore = pkScores.rightScore + localPkOppBonus;

  // PK countdown timer (preserves server/invite expiresAtMs sync when active)
  useEffect(() => {
    if (!pkActive || !pkRunning) return;
    const syncRemaining = () => {
      if (activePkInviteRecord && activePkInviteRecord.expiresAtMs > 0) {
        const syncedSec = Math.max(
          0,
          Math.ceil((activePkInviteRecord.expiresAtMs - Date.now()) / 1000)
        );
        setPkSecRemaining(syncedSec);
        if (syncedSec <= 0) {
          setPkRunning(false);
        }
        return;
      }
      setPkSecRemaining((prev) => {
        if (prev <= 1) {
          setPkRunning(false);
          return 0;
        }
        return prev - 1;
      });
    };
    const id = window.setInterval(syncRemaining, 1000);
    return () => window.clearInterval(id);
  }, [pkActive, pkRunning, activePkInviteRecord]);

  // Confirm PK result using existing determinePkWinner when countdown reaches 0
  useEffect(() => {
    if (!pkActive || pkSecRemaining > 0 || pkResult || !pkStartedAtMs) return;
    if (pkFinalizedRoundRef.current === pkStartedAtMs) return;
    pkFinalizedRoundRef.current = pkStartedAtMs;

    const leftHostName = pkParticipants[0]?.name || effectiveName;
    const rightHostName = pkParticipants[1]?.name || 'Opponent';
    const winnerInfo = determinePkWinner({
      leftScore: displayLeftPkScore,
      rightScore: displayRightPkScore,
      leftName: leftHostName,
      rightName: rightHostName,
    });

    setPkResult({
      outcome: winnerInfo.outcome,
      winnerName: winnerInfo.winnerName,
      marginBeans: winnerInfo.marginBeans,
      leftScore: displayLeftPkScore,
      rightScore: displayRightPkScore,
      finalizedAtMs: Date.now(),
    });

    const summaryText =
      winnerInfo.outcome === 'draw'
        ? `PK ended in a Draw (${displayLeftPkScore.toLocaleString()} - ${displayRightPkScore.toLocaleString()})`
        : `${winnerInfo.winnerName} won the PK by ${winnerInfo.marginBeans.toLocaleString()}!`;
    pushChatEntry('PK Result', summaryText, true);
    pushMarqueeText(`✦ PK RESULT · ${summaryText} ✦`);
  }, [
    displayLeftPkScore,
    displayRightPkScore,
    effectiveName,
    pkActive,
    pkParticipants,
    pkResult,
    pkSecRemaining,
    pkStartedAtMs,
    pushChatEntry,
  ]);

  // Listen for real incoming Firestore PK invites and show Recipient Pop-Up Window
  useEffect(() => {
    if (!user?.uid) return;
    const incoming = pkInvites.find(
      (i) => i.toUid === user.uid && i.status === 'pending' && !seenPopupInviteIdsRef.current.has(i.inviteId)
    );
    if (incoming) {
      seenPopupInviteIdsRef.current.add(incoming.inviteId);
      const isOff = incoming.pkMode === 'official_1v1';
      setPkPopup({
        inviteId: incoming.inviteId,
        type: isOff ? 'official' : '1v1',
        badgeLabel: isOff ? 'OFFICIAL PK INVITE' : '1V1 PK INVITE',
        challengerName: incoming.fromName,
        challengerAvatar: incoming.fromAvatar || frontBackdropUrl,
        challengerUid: incoming.fromUid,
        challengerPublicId: getMeeiPublicId(incoming.fromUid),
        opponentName: effectiveName,
        opponentUid: user.uid,
        opponentPublicId: effectivePublicId,
        opponentAvatar: effectiveAvatar || frontBackdropUrl,
        opponentPhoto: incoming.fromAvatar || backBackdropUrl,
        durationMin: incoming.durationMin,
        scheduledLabel: incoming.scheduledLabel,
      });
    }
  }, [pkInvites, user?.uid, effectiveName, effectivePublicId, effectiveAvatar, frontBackdropUrl, backBackdropUrl]);

  const startPkBattleArena = useCallback(
    (
      opponentName: string,
      opponentUid: string,
      opponentPublicId: string,
      opponentAvatar: string,
      mins: number,
      modeText: string,
      inviteId?: string | null
    ) => {
      setCurrentMode('1V1 PK');
      setPkActive(true);
      setActivePkInviteId(inviteId || null);
      const startedNow = Date.now();
      setPkStartedAtMs(startedNow);
      setPkModeLabel(modeText);
      setPkDurationMins(mins);
      setPkSecRemaining(mins * 60);
      setPkRunning(true);
      setPkResult(null);
      pkFinalizedRoundRef.current = 0;
      setLocalPkHostBonus(0);
      setLocalPkOppBonus(0);
      setPkParticipants([
        {
          id: activeUid,
          uid: activeUid,
          side: 'left',
          isCaptain: true,
          slotLabel: 'Host',
          name: effectiveName,
          userId: effectivePublicId,
          idLevel: isAdmin ? 'ADMIN' : 'LV.12',
          score: 0,
          muted: micMuted,
          joined: true,
          photo: effectiveAvatar || frontBackdropUrl,
          avatar: effectiveAvatar || frontBackdropUrl,
        },
        {
          id: opponentUid,
          uid: opponentUid,
          side: 'right',
          isCaptain: true,
          slotLabel: 'Opponent',
          name: opponentName,
          userId: opponentPublicId,
          idLevel: 'HOST',
          score: 0,
          muted: false,
          joined: true,
          photo: opponentAvatar || backBackdropUrl,
          avatar: opponentAvatar || backBackdropUrl,
        },
      ]);

      if (currentRoomId && activeRoom?.hostUid === user?.uid) {
        void updateLiveRoomSession(currentRoomId, { mode: 'pk_1v1' }).catch(() => {});
      }

      pushChatEntry('PK Battle', `${modeText} started vs ${opponentName} (${mins} min)`, true);
      pushMarqueeText(`✦ ${modeText} LIVE · ${effectiveName} vs ${opponentName} (${mins} min) ✦`);
      onShowToast(`${modeText} Live`);
    },
    [
      activeUid,
      effectiveName,
      effectivePublicId,
      isAdmin,
      micMuted,
      effectiveAvatar,
      frontBackdropUrl,
      backBackdropUrl,
      currentRoomId,
      activeRoom?.hostUid,
      user?.uid,
      pushChatEntry,
      onShowToast,
    ]
  );

  const resolveOpponentTarget = (rawId: string, selectedHostUid?: string) => {
    const clean = rawId.trim();
    const matched =
      pkCandidates.find(
        (c) =>
          c.uid === clean ||
          c.publicId === clean ||
          c.uid === selectedHostUid ||
          c.publicId.replace(/\D/g, '') === clean.replace(/\D/g, '')
      ) || null;
    if (matched) {
      return {
        targetUid: matched.uid,
        targetName: matched.name,
        targetPublicId: matched.publicId,
        targetAvatar: matched.avatar,
        isRealUid: true,
      };
    }
    const digits = clean.replace(/\D/g, '');
    const isLikelyUid = clean.length >= 16 && !/^\d+$/.test(clean);
    const displayId = digits.length >= 4 ? digits.slice(0, 6) : clean || '000001';
    return {
      targetUid: isLikelyUid ? clean : `opp_${displayId}`,
      targetName: isLikelyUid ? `Host ${clean.slice(0, 6)}` : `ID-${displayId}`,
      targetPublicId: displayId,
      targetAvatar: backBackdropUrl,
      isRealUid: isLikelyUid,
    };
  };

  const handleSend1v1ByOpponentId = async (rawInput: string) => {
    const clean = rawInput.trim();
    if (!clean) {
      onShowToast('Enter a valid Opponent Creator ID');
      return;
    }
    const resolved = resolveOpponentTarget(clean);
    setSendingPkInvite(true);
    setCreatorSheet(null);

    let createdInviteId: string | null = null;
    if (user?.uid && resolved.isRealUid && resolved.targetUid !== user.uid) {
      try {
        const inv = await sendPkInvite({
          fromUid: user.uid,
          fromName: effectiveName,
          fromAvatar: effectiveAvatar,
          toUid: resolved.targetUid,
          toName: resolved.targetName,
          toPublicId: resolved.targetPublicId,
          pkMode: 'normal_1v1',
          durationMin: pk1v1Mins,
          expirySec: 90,
        });
        createdInviteId = inv.inviteId;
      } catch {
        // fallback cleanly
      }
    }

    setSendingPkInvite(false);
    pushChatEntry(
      '1V1 PK',
      `${effectiveName} sent 1V1 PK request to ${resolved.targetName} (${pk1v1Mins} min)`,
      true
    );

    if (createdInviteId) {
      setOutgoingWaitingPk({
        inviteId: createdInviteId,
        hostUid: resolved.targetUid,
        hostName: resolved.targetName,
        hostPublicId: resolved.targetPublicId,
        hostAvatar: resolved.targetAvatar,
        pkMode: '1v1',
        durationMin: pk1v1Mins,
        isRealRoom: true,
        createdAtMs: Date.now(),
        expiresAtMs: Date.now() + 90000,
      });
      onShowToast(`1V1 PK request sent to ${resolved.targetName}`);
    } else {
      setPkPopup({
        inviteId: null,
        type: '1v1',
        badgeLabel: `OPPONENT ${resolved.targetName}`,
        challengerName: effectiveName,
        challengerAvatar: effectiveAvatar || frontBackdropUrl,
        challengerUid: activeUid,
        challengerPublicId: effectivePublicId,
        opponentName: resolved.targetName,
        opponentUid: resolved.targetUid,
        opponentPublicId: resolved.targetPublicId,
        opponentAvatar: resolved.targetAvatar,
        opponentPhoto: resolved.targetAvatar,
        durationMin: pk1v1Mins,
      });
    }
  };

  const handleSend1v1ToCandidate = async (cand: PkCandidateHost) => {
    setSendingPkInvite(true);
    setCreatorSheet(null);
    let createdInviteId: string | null = null;
    if (user?.uid && cand.uid !== user.uid) {
      try {
        const inv = await sendPkInvite({
          fromUid: user.uid,
          fromName: effectiveName,
          fromAvatar: effectiveAvatar,
          toUid: cand.uid,
          toName: cand.name,
          toPublicId: cand.publicId,
          pkMode: 'normal_1v1',
          durationMin: pk1v1Mins,
          expirySec: 90,
        });
        createdInviteId = inv.inviteId;
      } catch {
        // ignore
      }
    }
    setSendingPkInvite(false);
    if (createdInviteId) {
      onShowToast(`PK invite sent to ${cand.name}`);
    }
    setPkPopup({
      inviteId: createdInviteId,
      type: '1v1',
      badgeLabel: `${cand.name.toUpperCase()} LIVE SCREEN`,
      challengerName: effectiveName,
      challengerAvatar: effectiveAvatar || frontBackdropUrl,
      challengerUid: activeUid,
      challengerPublicId: effectivePublicId,
      opponentName: cand.name,
      opponentUid: cand.uid,
      opponentPublicId: cand.publicId,
      opponentAvatar: cand.avatar,
      opponentPhoto: cand.avatar,
      durationMin: pk1v1Mins,
    });
  };

  const handleSendOfficialPk = async ({
    opponentId,
    pkDate,
    pkTime,
    selectedHostUid,
  }: {
    opponentId: string;
    pkDate: string;
    pkTime: string;
    selectedHostUid: string;
  }) => {
    if (!opponentId.trim() && !selectedHostUid) {
      onShowToast('Enter Opponent Creator ID');
      return;
    }
    if (!pkDate || !pkTime) {
      onShowToast('Select PK Date & Time');
      return;
    }

    const resolved = resolveOpponentTarget(opponentId, selectedHostUid);
    const scheduledLabel = `${pkDate} ${pkTime}`;
    setSendingPkInvite(true);
    setCreatorSheet(null);

    let createdInviteId: string | null = null;
    if (user?.uid && resolved.isRealUid && resolved.targetUid !== user.uid) {
      try {
        const inv = await sendPkInvite({
          fromUid: user.uid,
          fromName: effectiveName,
          fromAvatar: effectiveAvatar,
          toUid: resolved.targetUid,
          toName: resolved.targetName,
          toPublicId: resolved.targetPublicId,
          pkMode: 'official_1v1',
          durationMin: pkOfficialMins,
          expirySec: 180,
          scheduledLabel,
        });
        createdInviteId = inv.inviteId;
      } catch {
        // graceful fallback
      }
    }

    setSendingPkInvite(false);
    pushChatEntry(
      'Official PK',
      `${effectiveName} sent Official PK request to ${resolved.targetName} (${scheduledLabel} · ${pkOfficialMins} min)`,
      true
    );

    if (createdInviteId) {
      onShowToast(`Official PK Request sent to ${resolved.targetName}`);
    }

    setPkPopup({
      inviteId: createdInviteId,
      type: 'official',
      badgeLabel: `${resolved.targetName.toUpperCase()} LIVE SCREEN`,
      challengerName: effectiveName,
      challengerAvatar: effectiveAvatar || frontBackdropUrl,
      challengerUid: activeUid,
      challengerPublicId: effectivePublicId,
      opponentName: resolved.targetName,
      opponentUid: resolved.targetUid,
      opponentPublicId: resolved.targetPublicId,
      opponentAvatar: resolved.targetAvatar,
      opponentPhoto: resolved.targetAvatar,
      durationMin: pkOfficialMins,
      scheduledLabel,
    });
  };

  const handleAcceptPkPopup = async (popup: PkPopupData) => {
    setPkPopup(null);
    if (popup.inviteId && user?.uid) {
      await respondPkInvite({
        inviteId: popup.inviteId,
        status: 'accepted',
        durationMin: popup.durationMin,
      }).catch(() => {});
    }
    setOutgoingWaitingPk(null);
    const isRecipient = popup.opponentUid === activeUid && popup.challengerUid !== activeUid;
    const otherName = isRecipient ? popup.challengerName : popup.opponentName;
    const otherUid = isRecipient ? popup.challengerUid : popup.opponentUid;
    const otherPublicId = isRecipient ? popup.challengerPublicId : popup.opponentPublicId;
    const otherAvatar = isRecipient ? popup.challengerAvatar : popup.opponentPhoto;
    startPkBattleArena(
      otherName,
      otherUid,
      otherPublicId,
      otherAvatar,
      popup.durationMin,
      popup.type === 'official' ? 'OFFICIAL PK' : '1V1 PK',
      popup.inviteId
    );
  };

  const handleRejectPkPopup = async (popup: PkPopupData) => {
    setPkPopup(null);
    if (popup.inviteId && user?.uid) {
      await respondPkInvite({
        inviteId: popup.inviteId,
        status: 'declined',
      }).catch(() => {});
    }
    setOutgoingWaitingPk(null);
    onShowToast(`${popup.opponentName} rejected PK request`);
  };

  const handleSendMessageFromPkPopup = (popup: PkPopupData, text: string) => {
    const peerUid =
      popup.challengerUid === activeUid ? popup.opponentUid : popup.challengerUid;
    const peerName =
      popup.challengerUid === activeUid ? popup.opponentName : popup.challengerName;
    const peerAvatar =
      popup.challengerUid === activeUid ? popup.opponentAvatar : popup.challengerAvatar;
    const nowStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

    setInboxThreads((prev) => {
      const existing = prev.find((t) => t.uid === peerUid);
      if (existing) {
        return prev.map((t) =>
          t.uid === peerUid
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: `pkmsg_${Date.now()}`,
                    from: 'me',
                    type: 'text',
                    text,
                    time: nowStr,
                    viewOnce: false,
                    opened: true,
                  },
                ],
              }
            : t
        );
      }
      return [
        {
          id: `th_${peerUid}`,
          uid: peerUid,
          name: peerName,
          handle: `@${peerName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
          avatar: peerAvatar,
          unread: 0,
          messages: [
            {
              id: `pkmsg_${Date.now()}`,
              from: 'me',
              type: 'text',
              text,
              time: nowStr,
              viewOnce: false,
              opened: true,
            },
          ],
        },
        ...prev,
      ];
    });

    if (onOpenMessenger) {
      onOpenMessenger({
        boxTab: 'inbox',
        returnFlow: flowScreen,
        peer: {
          uid: peerUid,
          displayName: peerName,
          photoURL: peerAvatar,
          initialText: text,
        },
      });
    } else if (onSendDirectMessage && peerUid !== activeUid) {
      onSendDirectMessage(peerName, peerUid, text);
    }
    onShowToast(`Message sent to ${peerName}`);
  };

  /* =========================================================================
     VIEWER BUBBLES, MINI-PLAYER, QUALITY & GIFTS
     ========================================================================= */
  const [bubbles, setBubbles] = useState<FloatingBubbleItem[]>([]);
  const [ripples, setRipples] = useState<TapRippleItem[]>([]);
  const [heartsLikesTotal, setHeartsLikesTotal] = useState(342);
  const [selectedQualityId, setSelectedQualityId] = useState('1080p');
  const [minimizedOpen, setMinimizedOpen] = useState(false);
  const [miniPaused, setMiniPaused] = useState(false);
  const [miniMuted, setMiniMuted] = useState(false);

  const viewerStageRef = useRef<HTMLDivElement | null>(null);
  const rootFrameRef = useRef<HTMLDivElement | null>(null);

  const spawnBubble = useCallback((x: number, y: number, fast: boolean, heartBurst = false) => {
    const id = `bub_${Date.now()}_${Math.random()}`;
    const pool = heartBurst ? HEART_BUBBLE_ICONS : BUBBLE_ICONS;
    const gradPool = heartBurst ? HEART_BUBBLE_GRADIENTS : BUBBLE_GRADIENTS;
    const icon = pool[Math.floor(Math.random() * pool.length)];
    const bg = gradPool[Math.floor(Math.random() * gradPool.length)];
    const driftX = fast
      ? `${(Math.random() * 72 - 36).toFixed(1)}px`
      : `${(Math.random() * 28 - 22).toFixed(1)}px`;
    const durMs = fast
      ? Math.round((1.3 + Math.random() * 0.55) * 1000)
      : Math.round((3.4 + Math.random() * 1.4) * 1000);
    const size = fast ? Math.round(28 + Math.random() * 12) : Math.round(28 + Math.random() * 6);

    setBubbles((prev) => [
      ...prev.slice(-42),
      { id, icon, bg, x, y, driftX, dur: `${(durMs / 1000).toFixed(2)}s`, size, fast },
    ]);
    window.setTimeout(() => {
      setBubbles((prev) => prev.filter((b) => b.id !== id));
    }, durMs + 80);
  }, []);

  const spawnRipple = useCallback((x: number, y: number) => {
    const id = `rip_${Date.now()}_${Math.random()}`;
    setRipples((prev) => [...prev.slice(-8), { id, x, y }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 620);
  }, []);

  const spawnHeartBurstAt = useCallback(
    (tapX: number, tapY: number, count = 7) => {
      spawnRipple(tapX, tapY);
      for (let i = 0; i < count; i += 1) {
        window.setTimeout(() => {
          spawnBubble(
            tapX + (Math.random() * 44 - 22),
            tapY + (Math.random() * 26 - 13),
            true,
            true
          );
        }, i * 45);
      }
      setHeartsLikesTotal((c) => c + 1);
    },
    [spawnBubble, spawnRipple]
  );

  const handleViewerScreenTap = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const target = e.target as HTMLElement | null;
      if (
        !target ||
        target.closest(
          'button, input, textarea, select, form, a, [role="button"], .guest-pip-interactive, [data-guest-slot][data-slot-empty="false"], .minimized-live-card'
        ) ||
        !viewerStageRef.current
      ) {
        return;
      }
      // Extra hit-rect guard: never spawn floating hearts when tap falls inside any active guest window
      const activeGuestEls = viewerStageRef.current.querySelectorAll(
        '[data-guest-slot][data-slot-empty="false"]'
      );
      for (let i = 0; i < activeGuestEls.length; i += 1) {
        const gRect = activeGuestEls[i].getBoundingClientRect();
        if (
          e.clientX >= gRect.left &&
          e.clientX <= gRect.right &&
          e.clientY >= gRect.top &&
          e.clientY <= gRect.bottom
        ) {
          return;
        }
      }
      const rect = viewerStageRef.current.getBoundingClientRect();
      const tapX = e.clientX - rect.left;
      const tapY = e.clientY - rect.top;
      spawnHeartBurstAt(tapX, tapY, 7);
    },
    [spawnHeartBurstAt]
  );

  const triggerFastBurst = useCallback(
    (count = 14) => {
      const w = viewerStageRef.current?.clientWidth || 390;
      const h = viewerStageRef.current?.clientHeight || 760;
      for (let i = 0; i < count; i += 1) {
        window.setTimeout(() => {
          spawnBubble(w * 0.45 + Math.random() * (w * 0.48), h - 84 - Math.random() * 45, true, true);
        }, i * 55);
      }
      setHeartsLikesTotal((c) => c + count);
    },
    [spawnBubble]
  );

  // Ambient slow right-bottom bubbles while in Viewer screen
  useEffect(() => {
    if (flowScreen !== 'viewer') return;
    const id = window.setInterval(() => {
      const w = viewerStageRef.current?.clientWidth || 390;
      const h = viewerStageRef.current?.clientHeight || 760;
      spawnBubble(w - 30 - Math.random() * 34, h - 84 - Math.random() * 24, false, true);
    }, 950);
    return () => window.clearInterval(id);
  }, [flowScreen, spawnBubble]);

  /* =========================================================================
     GIFT BOX, MARQUEE & STARTER TIER WALLET
     ========================================================================= */
  const effectiveDiamonds = userWallet?.diamondBalance ?? STARTER_DIAMOND_ALLOCATION;
  const effectiveBeansBalance = (userWallet?.beansBalance ?? 0) + localBeansEarned;
  const liveSessionBeans = useMemo(
    () =>
      roomGiftEvents.reduce((sum, ev) => sum + (ev.beansEarned || 0), 0) + localBeansEarned,
    [roomGiftEvents, localBeansEarned]
  );

  const [sendingGift, setSendingGift] = useState(false);
  const [localOverlayEvents, setLocalOverlayEvents] = useState<RoomGiftEventRecord[]>([]);
  const [marqueeHighlights, setMarqueeHighlights] = useState<string[]>([
    `✦ MEEi LIVE STUDIO · ${effectiveName} Live · Switch Pre-Live, Creator & Viewer anytime ✦`,
    '✧ GIFT BOX & PK ARENA · Send gifts, boost PK scores & join guest live seats ✧',
    '✦ HD STREAM & BUBBLES · Tap viewer stage for fast heart & like bubble bursts ✦',
  ]);

  const pushMarqueeText = useCallback((text: string) => {
    setMarqueeHighlights((prev) => [text, ...prev].slice(0, 6));
  }, []);

  const activeAdminMarquee = streamPopupMarquee || saMarquee;
  const combinedMarqueeString = useMemo(() => {
    const adminBanner =
      activeAdminMarquee?.active && activeAdminMarquee.text
        ? `✦ ${activeAdminMarquee.text} ✦`
        : null;
    return (adminBanner ? [adminBanner, ...marqueeHighlights] : marqueeHighlights).join(
      '    •    '
    );
  }, [activeAdminMarquee, marqueeHighlights]);

  const combinedGiftOverlayEvents: RoomGiftEventRecord[] = useMemo(() => {
    const remote = roomGiftEvents.map(toRoomGiftOverlayEvent);
    return [...remote, ...localOverlayEvents];
  }, [roomGiftEvents, localOverlayEvents]);

  const handleSendStudioGift = async (gift: VirtualGiftRecord, qty: number) => {
    const totalDiamonds = gift.diamondPrice * qty;
    const totalBeans = gift.beansReward * qty;

    if (effectiveDiamonds < totalDiamonds) {
      setDiamondShopOpen(true);
      onShowToast('Insufficient Diamonds');
      return;
    }

    setSendingGift(true);
    try {
      if (user?.uid && currentRoomId) {
        try {
          await sendCreatorStudioGiftTransaction({
            senderUid: user.uid,
            senderName: effectiveName,
            roomId: currentRoomId,
            gift,
            qty,
            pkInviteId: pkActive ? activePkInviteId : undefined,
            pkSide: pkActive ? 'left' : undefined,
          });
        } catch (err) {
          const msg = err instanceof Error ? err.message : 'Unable to send gift';
          onShowToast(msg);
          if (msg.toLowerCase().includes('diamond')) {
            setDiamondShopOpen(true);
          }
          return;
        }
      } else {
        setLocalBeansEarned((b) => b + totalBeans);
        setLocalOverlayEvents((prev) => [
          ...prev,
          {
            eventId: `loc_gift_${Date.now()}`,
            roomId: currentRoomId || 'studio_local',
            roomType: 'live_house',
            senderUid: activeUid,
            senderName: flowScreen === 'viewer' ? `${effectiveName} (Viewer)` : effectiveName,
            hostUid: hostUidForScreen,
            hostName: hostNameForScreen,
            giftId: gift.giftId,
            giftName: gift.name,
            thumbnailUrl: gift.thumbnailUrl,
            animationUrl: gift.animationUrl,
            animationType: gift.animationType,
            durationSeconds: Math.max(3, gift.durationSeconds || 4),
            qty,
            diamondsSpent: totalDiamonds,
            beansEarned: totalBeans,
            createdAtMs: Date.now(),
          },
        ]);
      }

      if (pkActive && (!user?.uid || !currentRoomId)) {
        setLocalPkHostBonus((p) => p + totalBeans);
      }

      const senderLabel = flowScreen === 'viewer' ? 'You (Viewer)' : effectiveName;
      pushChatEntry(senderLabel, `sent ${gift.name} ×${qty} (💎 ${totalDiamonds.toLocaleString()})`, true);
      pushMarqueeText(`✦ GIFT ALERT · ${senderLabel} sent ${gift.name} ×${qty} ✦`);
      if (flowScreen === 'viewer') triggerFastBurst(14);
      setCreatorSheet(null);
      setViewerSheet(null);
      onShowToast(`Sent ${gift.name} ×${qty}`);
    } finally {
      setSendingGift(false);
    }
  };

  /* =========================================================================
     END LIVE & SCREEN SWITCHING
     ========================================================================= */
  const handleConfirmEndLive = async () => {
    stopAllMusic();
    setPkActive(false);
    setActivePkInviteId(null);
    setPkRunning(false);
    setPkResult(null);
    if (currentRoomId && user?.uid && activeRoom?.hostUid === user.uid) {
      await updateLiveRoomSession(currentRoomId, { status: 'ended' }).catch(() => {});
      onLiveEnded?.(currentRoomId);
    }
    setEndLiveModalState({ open: true, ended: true });
    onShowToast('Live Stream Ended');
  };

  const switchFlowScreen = (target: UnifiedFlowScreen) => {
    setFlowScreen(target);
    setCreatorSheet(null);
    setViewerSheet(null);
    setCreatorEmojiOpen(false);
    setViewerEmojiOpen(false);
    setActivePreLiveDrawer(null);
    // Release the local host preview camera when switching to Viewer View on the same device (!watchingRoom)
    // so the guest window can acquire the physical camera without NotReadableError or duplicate streams.
    if (target === 'viewer' && !watchingRoom && activeStreamRef.current) {
      cameraSeqRef.current += 1;
      stopHardwareCamera();
    } else if (target !== 'viewer' && cameraEnabled && !activeStreamRef.current) {
      void requestHardwareCamera(cameraFacing, false);
    }
  };

  /* =========================================================================
     SOLO LIVE GUEST SIZING + WEBRTC STREAM HOOKS (MUST RUN BEFORE EARLY RETURNS)
     ========================================================================= */
  const activeTrack = musicTracks[currentTrackIdx] || musicTracks[0];
  const isFullScreen1v1Pk =
    pkActive &&
    currentMode === '1V1 PK' &&
    (flowScreen === 'creator' || flowScreen === 'viewer');

  const soloStageViewportRef = useRef<HTMLDivElement | null>(null);
  const [soloViewportSize, setSoloViewportSize] = useState<{ width: number; height: number }>({
    width: 390,
    height: 740,
  });

  useEffect(() => {
    const el = soloStageViewportRef.current;
    if (!el) return;

    const updateDims = () => {
      const rect = el.getBoundingClientRect();
      const nextW = Math.round(rect.width);
      const nextH = Math.round(rect.height);
      if (nextW > 0 && nextH > 0) {
        setSoloViewportSize((prev) =>
          prev.width === nextW && prev.height === nextH
            ? prev
            : { width: nextW, height: nextH }
        );
      }
    };

    updateDims();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(updateDims);
    ro.observe(el);
    return () => ro.disconnect();
  }, [flowScreen, pkActive]);

  const soloGuestLayout = useMemo(() => {
    const stageW = soloViewportSize.width;
    const stageH = soloViewportSize.height;
    const showMusicChip = flowScreen === 'creator' && musicPlaying && Boolean(activeTrack);
    const topReservePx = showMusicChip ? 120 : 94;
    const bottomOffsetPx = 62;
    const gapPx = stageW >= 520 ? 10 : 8;
    const availStackH = Math.max(260, stageH - topReservePx - bottomOffsetPx);
    const maxWinH = Math.floor((availStackH - gapPx) / 2);
    // Match reference video proportions: ~33% screen width and tall ~1.82 portrait ratio (~28% screen height)
    const widthPx = Math.max(104, Math.min(156, Math.round(stageW * 0.33)));
    const targetHeightPx = Math.round(widthPx * 1.82);
    const heightPx = Math.max(
      148,
      Math.min(maxWinH, Math.round(stageH * 0.30), targetHeightPx)
    );
    return { widthPx, heightPx, gapPx, bottomOffsetPx };
  }, [soloViewportSize.width, soloViewportSize.height, flowScreen, musicPlaying, activeTrack]);

  const hasAnyActiveGuest = useMemo(
    () =>
      resolvedGuestSlots.some((entry) => {
        if (!entry) return false;
        if (flowScreen === 'viewer' && guestInviteModalOpen && entry.person.uid === activeUid) {
          return false;
        }
        return true;
      }),
    [resolvedGuestSlots, flowScreen, guestInviteModalOpen, activeUid]
  );

  const rtcPeerUids = useMemo(() => {
    const uids = new Set<string>();
    roomPresence.forEach((p) => {
      if (p.uid && p.uid !== activeUid) uids.add(p.uid);
    });
    if (activeRoom?.hostUid && activeRoom.hostUid !== activeUid) {
      uids.add(activeRoom.hostUid);
    }
    if (watchingRoom?.hostUid && watchingRoom.hostUid !== activeUid) {
      uids.add(watchingRoom.hostUid);
    }
    return Array.from(uids);
  }, [roomPresence, activeRoom?.hostUid, watchingRoom?.hostUid, activeUid]);

  const { remoteHostStream, remoteGuestStreams, remoteGuestAudioMetrics } = useLiveRoomWebRtc({
    enabled: Boolean(currentRoomId && user?.uid && user.uid !== 'guest_local' && !isFullScreen1v1Pk),
    roomId: currentRoomId,
    myUid: activeUid,
    peerUids: rtcPeerUids,
    isHostPublisher: flowScreen === 'creator' && !isFullScreen1v1Pk,
    hostStream: cameraEnabled ? hostStreamState : null,
    isGuestPublisher: isSelfSeatedAsGuest && !isFullScreen1v1Pk,
    guestVideoStream: viewerGuestCamOn ? guestVideoStream : null,
    guestMicStream: guestMicStreamState,
  });

  const viewerHostVideoRef = useRef<HTMLVideoElement | null>(null);
  const [viewerHostVideoReady, setViewerHostVideoReady] = useState(false);
  const viewerEffectiveHostStream =
    remoteHostStream || (!watchingRoom && cameraEnabled ? hostStreamState : null);

  useEffect(() => {
    const el = viewerHostVideoRef.current;
    if (!el) return;
    if (flowScreen !== 'viewer' || isFullScreen1v1Pk || !viewerEffectiveHostStream) {
      if (el.srcObject) el.srcObject = null;
      setViewerHostVideoReady(false);
      return;
    }
    const liveTrack = viewerEffectiveHostStream
      .getVideoTracks()
      .find((t) => t.readyState === 'live');
    if (!liveTrack) {
      if (el.srcObject) el.srcObject = null;
      setViewerHostVideoReady(false);
      return;
    }
    if (el.srcObject !== viewerEffectiveHostStream) {
      el.srcObject = viewerEffectiveHostStream;
    }
    void el.play().catch(() => {});
  }, [flowScreen, isFullScreen1v1Pk, viewerEffectiveHostStream]);

  /* =========================================================================
     EARLY SAFETY GATES: MODERATION / 18+ / PRIVATE ROOM LOCK
     ========================================================================= */
  if (activeModeration) {
    return (
      <div className="unified-studio-shell relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#120B07] text-[#FAF7F2]">
        <div className="max-w-xs w-full rounded-[28px] sheet-surface p-6 space-y-4">
          <Shield className="w-10 h-10 text-[#D6C2AA] mx-auto" />
          <h2 className="text-base font-extrabold text-[#FBF6EF]">Studio Access Restricted</h2>
          <p className="text-xs font-bold text-[#D6C2AA]">
            {activeModeration.warningText ||
              `An active moderation hold (${activeModeration.banStatus.replace(/_/g, ' ')}) applies to this account.`}
          </p>
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-full pill-gradient-active text-xs font-extrabold cursor-pointer"
          >
            Back to MEEi
          </button>
        </div>
      </div>
    );
  }

  if (isPermanentlyUnder18 || !canAccessLive18Plus) {
    return (
      <div className="unified-studio-shell relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#120B07] text-[#FAF7F2]">
        <div className="max-w-xs w-full rounded-[28px] sheet-surface p-6 space-y-4">
          <Shield className="w-10 h-10 text-[#D6C2AA] mx-auto" />
          <h2 className="text-base font-extrabold text-[#FBF6EF]">18+ Live Studio Safety Gate</h2>
          <p className="text-xs font-bold text-[#D6C2AA]">
            {isPermanentlyUnder18
              ? 'Creator Live Studio is restricted for under-18 accounts.'
              : 'Confirm you are 18+ to unlock MEEi Creator Live Studio.'}
          </p>
          {!isPermanentlyUnder18 && onUpdatePrivacy && (
            <button
              type="button"
              onClick={() => {
                const base = userPrivacy || getDefaultUserPrivacySettings();
                void onUpdatePrivacy({ ...base, age18Confirmed: true });
              }}
              className="w-full py-2.5 rounded-full pill-gradient-active text-xs font-extrabold cursor-pointer"
            >
              Confirm 18+ &amp; Enter Studio
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2.5 rounded-full option-card text-xs font-extrabold cursor-pointer"
          >
            Go Back
          </button>
        </div>
      </div>
    );
  }

  if (!privateUnlocked && watchingRoom && watchingRoom.mode === 'private_room') {
    return (
      <div className="unified-studio-shell relative w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#120B07] text-[#FAF7F2]">
        <div className="max-w-xs w-full rounded-[28px] sheet-surface p-5 space-y-3.5">
          <Lock className="w-9 h-9 text-[#D6C2AA] mx-auto" />
          <h2 className="text-base font-extrabold text-[#FBF6EF]">Private Live Room</h2>
          <p className="text-xs font-bold text-[#D6C2AA]">
            Enter {watchingRoom.hostName}&apos;s passcode or request private room entry.
          </p>
          <input
            type="password"
            value={passcodePromptInput}
            onChange={(e) => setPasscodePromptInput(e.target.value)}
            placeholder="Room passcode..."
            className="w-full rounded-2xl option-card px-3 py-2 text-xs font-mono-tabular font-bold text-center text-[#FBF6EF] focus:outline-none"
          />
          <button
            type="button"
            onClick={async () => {
              const hashed = await hashPrivateRoomCode(passcodePromptInput.trim());
              if (hashed === watchingRoom.privateCodeHash) {
                setPrivateUnlocked(true);
                onShowToast('Private room unlocked');
              } else {
                onShowToast('Invalid room passcode');
              }
            }}
            className="w-full py-2.5 rounded-full pill-gradient-active text-xs font-extrabold cursor-pointer"
          >
            Unlock Room
          </button>
          {user?.uid && (
            <button
              type="button"
              disabled={joiningPrivateReq}
              onClick={async () => {
                setJoiningPrivateReq(true);
                try {
                  await sendLiveRoomJoinRequest({
                    roomId: watchingRoom.roomId,
                    requesterUid: user.uid,
                    requesterName: effectiveName,
                    requestKind: 'private_join',
                  });
                  onShowToast('Private access request sent to host');
                } catch {
                  onShowToast('Could not send request');
                } finally {
                  setJoiningPrivateReq(false);
                }
              }}
              className="w-full py-2 rounded-full option-card text-xs font-extrabold cursor-pointer"
            >
              {joiningPrivateReq ? 'Sending...' : 'Request Host Approval'}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-full py-2 rounded-full option-card text-xs font-bold text-[#D6C2AA] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    );
  }

  /* =========================================================================
     RENDER UNIFIED LIVE STUDIO (PRE-LIVE | CREATOR LIVE | VIEWER LIVE)
     ========================================================================= */
  const displayRoomTitle = roomTitle.trim() || `${effectiveName} Live Studio`;
  const activeQuality =
    VIEWER_QUALITY_PRESETS.find((q) => q.id === selectedQualityId) || VIEWER_QUALITY_PRESETS[0];
  const viewerStageImgSrc =
    watchingRoom?.hostAvatar || customCoverUrl || effectiveAvatar || frontBackdropUrl;
  const stageBackdropSrc =
    !cameraEnabled && customCoverUrl
      ? customCoverUrl
      : cameraFacing === 'environment'
      ? backBackdropUrl
      : frontBackdropUrl;

  return (
    <div
      ref={rootFrameRef}
      className={`unified-studio-shell golden-rim-frame overflow-hidden flex flex-col select-none ${
        isFullScreen1v1Pk
          ? 'fixed inset-0 z-[120] md:relative md:inset-auto md:z-auto w-full h-full'
          : 'relative w-full h-full bg-[#120B07] text-[#FFFDF7]'
      }`}
    >
      {/* =====================================================================
          TOP UNIFIED FLOW BAR (Hidden during active full-screen 1V1 PK)
          ===================================================================== */}
      {!isFullScreen1v1Pk && (
        <nav
          aria-label="Unified Studio Flow"
          className="relative z-40 px-2.5 py-2 bg-[#1C120C]/95 backdrop-blur-md border-b border-white/10 flex items-center gap-1 shrink-0"
        >
          <button
            type="button"
            onClick={() => switchFlowScreen('prelive')}
            className={`flex-1 py-1.5 px-1.5 rounded-full text-[9.5px] font-extrabold tracking-wide transition cursor-pointer ${
              flowScreen === 'prelive'
                ? 'pill-gradient-active'
                : 'text-[#FAF7F2]/80 hover:text-[#FAF7F2]'
            }`}
          >
            1. Pre-Live
          </button>
          <button
            type="button"
            onClick={() => switchFlowScreen('creator')}
            className={`flex-1 py-1.5 px-1.5 rounded-full text-[9.5px] font-extrabold tracking-wide transition cursor-pointer ${
              flowScreen === 'creator'
                ? 'pill-gradient-active'
                : 'text-[#FAF7F2]/80 hover:text-[#FAF7F2]'
            }`}
          >
            2. Creator Live
          </button>
          <button
            type="button"
            onClick={() => switchFlowScreen('viewer')}
            className={`flex-1 py-1.5 px-1.5 rounded-full text-[9.5px] font-extrabold tracking-wide transition cursor-pointer ${
              flowScreen === 'viewer'
                ? 'pill-gradient-active'
                : 'text-[#FAF7F2]/80 hover:text-[#FAF7F2]'
            }`}
          >
            3. Viewer Live
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Exit Studio"
            title="Exit Creator Studio"
            className="w-7 h-7 rounded-full frosted-hud hover:bg-white/15 flex items-center justify-center text-[#FAF7F2] shrink-0 cursor-pointer"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </nav>
      )}

      {/* Main Viewport Area Below Top Flow Switcher */}
      <div
        ref={soloStageViewportRef}
        className="relative flex-1 min-h-0 flex flex-col overflow-hidden"
      >
        {/* ===================================================================
            PREMIUM BIGO-STYLE 1V1 PK FULL-SCREEN STAGE (CREATOR + VIEWER)
            =================================================================== */}
        {isFullScreen1v1Pk && (
          <PkBattleStage
            isLightMode={isLightMode}
            flowScreen={flowScreen}
            onSwitchFlow={switchFlowScreen}
            onExit={() => {
              if (flowScreen === 'creator') {
                setEndLiveModalState({ open: true, ended: false });
              } else if (watchingRoom) {
                onClose();
              } else {
                switchFlowScreen('creator');
              }
            }}
            hostName={hostNameForScreen}
            hostAvatar={hostAvatarForScreen}
            isHostFollowed={isHostFollowed}
            onToggleHostFollow={handleToggleHostFollow}
            top3Circles={top3Circles}
            viewersTotalCount={viewersTotalCount}
            onOpenViewers={() => setViewersModalOpen(true)}
            displayRoomTitle={displayRoomTitle}
            activeCategory={activeCategory}
            pkModeLabel={pkModeLabel}
            realCamReady={realCamReady}
            cameraEnabled={cameraEnabled}
            cameraFacing={cameraFacing}
            combinedCameraFilterCss={combinedCameraFilterCss}
            activeStream={activeStreamRef.current}
            leftFallbackImg={
              flowScreen === 'viewer'
                ? viewerStageImgSrc
                : effectiveAvatar || frontBackdropUrl
            }
            rightParticipant={pkParticipants[1]}
            rightFallbackImg={backBackdropUrl}
            micMuted={micMuted}
            pkSecRemaining={pkSecRemaining}
            pkRunning={pkRunning}
            leftScore={displayLeftPkScore}
            rightScore={displayRightPkScore}
            pkResult={pkResult}
            onRematchPk={() => {
              const restartMs = Date.now();
              setPkStartedAtMs(restartMs);
              setPkSecRemaining(pkDurationMins * 60);
              setPkRunning(true);
              setPkResult(null);
              pkFinalizedRoundRef.current = 0;
              setLocalPkHostBonus(0);
              setLocalPkOppBonus(0);
              onShowToast('PK Rematch Started!');
            }}
            onEndPkBattle={() => {
              setPkActive(false);
              setActivePkInviteId(null);
              setPkRunning(false);
              setPkResult(null);
              setCurrentMode('Live');
              if (currentRoomId && activeRoom?.hostUid === user?.uid) {
                void updateLiveRoomSession(currentRoomId, { mode: 'live' }).catch(() => {});
              }
              onShowToast('PK Ended');
            }}
            combinedMessages={combinedMessages}
            chatRef={flowScreen === 'creator' ? creatorChatRef : viewerChatRef}
            onChatScroll={() =>
              handleChatScroll(flowScreen === 'creator' ? 'creator' : 'viewer')
            }
            showJumpBtn={
              flowScreen === 'creator' ? creatorShowJumpBtn : viewerShowJumpBtn
            }
            onJumpToBottom={() =>
              jumpChatToBottom(flowScreen === 'creator' ? 'creator' : 'viewer')
            }
            commentInput={
              flowScreen === 'creator' ? creatorCommentInput : viewerCommentInput
            }
            onChangeCommentInput={(val) =>
              flowScreen === 'creator'
                ? setCreatorCommentInput(val)
                : setViewerCommentInput(val)
            }
            emojiOpen={flowScreen === 'creator' ? creatorEmojiOpen : viewerEmojiOpen}
            onToggleEmojiOpen={() =>
              flowScreen === 'creator'
                ? setCreatorEmojiOpen((v) => !v)
                : setViewerEmojiOpen((v) => !v)
            }
            onCloseEmoji={() =>
              flowScreen === 'creator'
                ? setCreatorEmojiOpen(false)
                : setViewerEmojiOpen(false)
            }
            onSubmitComment={(e) =>
              void submitLiveComment(
                flowScreen === 'creator' ? 'creator' : 'viewer',
                e
              )
            }
            onOpenMenu={() =>
              flowScreen === 'creator'
                ? setCreatorSheet((s) => (s === 'menu' ? null : 'menu'))
                : setViewerSheet((s) => (s === 'menu' ? null : 'menu'))
            }
            unreadInboxCount={
              typeof messengerUnreadCount === 'number'
                ? messengerUnreadCount
                : unreadInboxCount
            }
            onActionGuest={() =>
              flowScreen === 'creator'
                ? setCreatorSheet((s) => (s === 'guest' ? null : 'guest'))
                : void handleToggleViewerJoinGuest()
            }
            guestPendingCount={joinRequests.length}
            viewerJoinedLive={isSelfSeatedAsGuest}
            onOpenPkSheet={() => setCreatorSheet((s) => (s === 'pk' ? null : 'pk'))}
            onOpenGiftSheet={() =>
              flowScreen === 'creator'
                ? setCreatorSheet((s) => (s === 'gift' ? null : 'gift'))
                : setViewerSheet((s) => (s === 'gift' ? null : 'gift'))
            }
          />
        )}

        {/* ===================================================================
            SHARED CAMERA STAGE (PRE-LIVE + CREATOR LIVE OUTSIDE ACTIVE 1V1 PK)
            =================================================================== */}
        {flowScreen !== 'viewer' && !isFullScreen1v1Pk && (
          <div
            ref={stageContainerRef}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest('button') || target.closest('input') || !stageContainerRef.current)
                return;
              const rect = stageContainerRef.current.getBoundingClientRect();
              const x = Math.max(36, Math.min(rect.width - 36, e.clientX - rect.left));
              const y = Math.max(70, Math.min(rect.height - 90, e.clientY - rect.top));
              setFocusReticle({ x, y, key: Date.now() });
            }}
            className="absolute inset-0 z-0 overflow-hidden bg-[#1C120C]"
          >
            {/* Solo Full-Screen Camera Layer */}
            <div className="relative w-full h-full">
              {(!realCamReady || !cameraEnabled) && (
                <img
                  src={stageBackdropSrc}
                  alt="Studio Backdrop"
                  className="camera-stage-feed transition-opacity duration-300"
                  style={{
                    transformOrigin: '50% 50%',
                    transform: `scale(${cameraFacing === 'environment' ? 1 : -1}, 1)`,
                    filter: combinedCameraFilterCss,
                    opacity: cameraEnabled ? 1 : customCoverUrl ? 0.92 : 0.25,
                  }}
                />
              )}
              <video
                ref={sharedVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  void e.currentTarget.play().catch(() => {});
                }}
                className={`camera-stage-feed ${
                  realCamReady && cameraEnabled ? '' : 'opacity-0 pointer-events-none'
                }`}
                style={{
                  transformOrigin: '50% 50%',
                  transform: `scale(${cameraFacing === 'environment' ? 1 : -1}, 1)`,
                  filter: combinedCameraFilterCss,
                }}
              />
            </div>

            {/* 3x3 Rule-of-Thirds Grid */}
            {grid3x3Enabled && (
              <div className="pointer-events-none absolute inset-0">
                <div className="absolute inset-y-0 left-1/3 w-px bg-white/25" />
                <div className="absolute inset-y-0 left-2/3 w-px bg-white/25" />
                <div className="absolute inset-x-0 top-1/3 h-px bg-white/25" />
                <div className="absolute inset-x-0 top-2/3 h-px bg-white/25" />
              </div>
            )}

            {/* Tap-to-Focus AF Reticle */}
            {focusReticle && (
              <div
                key={focusReticle.key}
                style={{ left: `${focusReticle.x}px`, top: `${focusReticle.y}px` }}
                className="focus-reticle-anim pointer-events-none absolute w-16 h-16 rounded-2xl border-2 border-[#F6D365] shadow-[0_0_16px_rgba(23,232,255,0.65)]"
              >
                <span className="absolute -top-4 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded bg-[#0A0A0D]/90 text-[8px] font-mono-tabular font-extrabold text-[#F6D365]">
                  AF
                </span>
              </div>
            )}

            {/* Edge Vignettes */}
            <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-[#0A0A0D]/60 to-transparent pointer-events-none" />
            <div className="absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#0A0A0D]/88 via-[#0A0A0D]/30 to-transparent pointer-events-none" />
          </div>
        )}

        {/* ===================================================================
            SCREEN 1: PRE-LIVE STUDIO
            =================================================================== */}
        {flowScreen === 'prelive' && (
          <div className="relative z-20 flex-1 flex flex-col justify-between h-full">
            {/* Top Bar */}
            <header className="px-3.5 pt-3 pb-2 flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-2xl frosted-hud min-w-0">
                <div className="w-10 h-10 rounded-full avatar-gold-ring shrink-0 overflow-hidden">
                  <StudioAvatar
                    src={effectiveAvatar}
                    alt={effectiveName}
                    fallbackLabel={effectiveName}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0 flex flex-col items-stretch">
                  <span className="text-xs font-extrabold text-[#FFFDF7] leading-tight truncate max-w-[130px]">
                    {effectiveName}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleHostFollow}
                    className={`mt-1 w-full px-3 py-0.5 rounded-full text-[9px] font-extrabold leading-tight tracking-wide text-center transition cursor-pointer ${
                      isHostFollowed
                        ? 'bg-[#281910] text-[#D6C2AA] border border-[#E6B84C]/45'
                        : 'pill-gradient-active hover:brightness-105'
                    }`}
                  >
                    {isHostFollowed ? 'Following ✓' : 'Follow'}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => switchFlowScreen('creator')}
                aria-label="Go to Creator Live"
                className="w-9 h-9 rounded-full frosted-hud hover:border-[#F6D365] flex items-center justify-center text-[#FFFDF7] transition shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </header>

            {/* Middle Stage: Live Camera Pill + Right Control Rail + Drawers */}
            <div className="relative flex-1 px-3.5 py-1 flex items-start justify-between pointer-events-none">
              <div className="pointer-events-auto pt-1 flex flex-col items-start gap-1.5">
                <button
                  type="button"
                  onClick={handleToggleCameraPower}
                  className="px-3.5 py-1.5 rounded-full frosted-hud hover:border-[#F6D365] text-[10px] font-extrabold text-[#FFFDF7] flex items-center gap-1.5 shadow-lg transition cursor-pointer"
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      cameraEnabled ? 'bg-[#F6D365] live-pulse-dot' : 'bg-[#FF8A9B]'
                    }`}
                  />
                  <span>{cameraEnabled ? 'Live Camera ON' : 'Live Camera OFF'}</span>
                </button>

                {cameraBlockedHint && (
                  <button
                    type="button"
                    onClick={() => void requestHardwareCamera(cameraFacing, true)}
                    className="px-3 py-1 rounded-full pill-gradient-active text-[9.5px] font-extrabold flex items-center gap-1 shadow-lg cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Enable Camera</span>
                  </button>
                )}

                {onOpenCreatorCenter && (
                  <button
                    type="button"
                    onClick={() => onOpenCreatorCenter(flowScreen)}
                    className="px-3 py-1.5 rounded-full frosted-hud hover:border-[#F6D365] text-[10px] font-extrabold text-[#FFFDF7] flex items-center gap-1.5 shadow-lg transition cursor-pointer"
                  >
                    <Award className="w-3 h-3 text-[#F6D365]" />
                    <span>Creator Center</span>
                  </button>
                )}
              </div>

              {/* Right Vertical Control Rail */}
              <aside
                aria-label="Pre-Live Camera Controls Rail"
                className="pointer-events-auto flex flex-col items-center gap-2 px-2 py-2.5 rounded-full frosted-hud"
              >
                <button
                  type="button"
                  onClick={handleFlipCamera}
                  className="w-10 h-11 rounded-2xl hover:bg-white/10 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                  title="Switch Front / Back camera"
                >
                  <span className="w-7 h-7 rounded-full bg-white/10 text-[#FFFDF7] flex items-center justify-center">
                    <RotateCw className="w-3 h-3" />
                  </span>
                  <span className="text-[8.5px] font-extrabold text-[#FFFDF7]">Flip</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePreLiveDrawer((d) => (d === 'optics' ? null : 'optics'))
                  }
                  className="w-10 h-11 rounded-2xl hover:bg-white/10 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition ${
                      activePreLiveDrawer === 'optics'
                        ? 'pill-gradient-active'
                        : 'bg-white/10 text-[#FFFDF7]'
                    }`}
                  >
                    <SlidersHorizontal className="w-3 h-3" />
                  </span>
                  <span className="text-[8.5px] font-extrabold text-[#FFFDF7]">Optics</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePreLiveDrawer((d) => (d === 'beauty' ? null : 'beauty'))
                  }
                  className="w-10 h-11 rounded-2xl hover:bg-white/10 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                >
                  <span className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center transition">
                    <Wand2 className="w-3 h-3" />
                  </span>
                  <span className="text-[8.5px] font-extrabold text-[#F6D365]">Beauty</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setActivePreLiveDrawer((d) => (d === 'audio' ? null : 'audio'))
                  }
                  className="w-10 h-11 rounded-2xl hover:bg-white/10 flex flex-col items-center justify-center gap-1 transition cursor-pointer"
                >
                  <span
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition ${
                      activePreLiveDrawer === 'audio'
                        ? 'pill-gradient-active'
                        : 'bg-white/10 text-[#FFFDF7]'
                    }`}
                  >
                    {micMuted ? (
                      <MicOff className="w-3 h-3 text-[#FF8A9B]" />
                    ) : (
                      <Mic className="w-3 h-3 text-[#F6D365]" />
                    )}
                  </span>
                  <span className="text-[8.5px] font-extrabold text-[#FFFDF7]">Audio</span>
                </button>
              </aside>

              {/* Optics Drawer */}
              {activePreLiveDrawer === 'optics' && (
                <div className="pointer-events-auto absolute left-3.5 right-16 top-11 rounded-3xl frosted-hud p-3 space-y-2.5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F6D365]">
                      Optics
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePreLiveDrawer(null)}
                      className="text-xs text-[#FFFDF7]/75 hover:text-[#FFFDF7] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setCameraFacing('user');
                        void requestHardwareCamera('user', true);
                      }}
                      className={`py-1.5 px-2 rounded-full text-[9.5px] font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${
                        cameraFacing === 'user'
                          ? 'pill-gradient-active'
                          : 'bg-white/10 hover:bg-white/15 text-[#FFFDF7] border border-white/15'
                      }`}
                    >
                      <UserCheck className="w-3 h-3" />
                      <span>Front</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCameraFacing('environment');
                        void requestHardwareCamera('environment', true);
                      }}
                      className={`py-1.5 px-2 rounded-full text-[9.5px] font-extrabold flex items-center justify-center gap-1 transition cursor-pointer ${
                        cameraFacing === 'environment'
                          ? 'pill-gradient-active'
                          : 'bg-white/10 hover:bg-white/15 text-[#FFFDF7] border border-white/15'
                      }`}
                    >
                      <Camera className="w-3 h-3" />
                      <span>Back</span>
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#FFFDF7]/80">Exposure EV</span>
                      <span className="font-mono-tabular text-[#F6D365]">
                        {evVal >= 0 ? '+' : ''}
                        {evVal.toFixed(1)} EV
                      </span>
                    </div>
                    <input
                      type="range"
                      min="-1.0"
                      max="2.0"
                      step="0.1"
                      value={evVal}
                      onChange={(e) => setEvVal(parseFloat(e.target.value))}
                      className="w-full accent-[#F6D365] cursor-pointer"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => setGrid3x3Enabled((v) => !v)}
                    className="w-full py-1.5 px-3 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-[9.5px] font-extrabold flex items-center justify-between cursor-pointer"
                  >
                    <span>3x3 Grid</span>
                    <span className={grid3x3Enabled ? 'text-[#F6D365]' : 'text-[#FFFDF7]/65'}>
                      {grid3x3Enabled ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
              )}

              {/* Beauty Drawer (Default Clear Bright active) */}
              {activePreLiveDrawer === 'beauty' && (
                <div className="pointer-events-auto absolute left-3.5 right-16 top-11 rounded-3xl frosted-hud p-3 space-y-2.5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F6D365]">
                      Beauty
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePreLiveDrawer(null)}
                      className="text-xs text-[#FFFDF7]/75 hover:text-[#FFFDF7] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                    {STUDIO_BEAUTY_PRESETS.map((preset) => {
                      const selected = preset.id === beautyPresetId;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            setBeautyPresetId(preset.id);
                            setFaceBrightness(preset.brightness);
                            setContrastPop(preset.contrast);
                            setVibrance(preset.vibrance);
                            onShowToast(`${preset.label} applied`);
                          }}
                          className={`px-2.5 py-1 rounded-full text-[9px] font-extrabold shrink-0 transition cursor-pointer ${
                            selected
                              ? 'pill-gradient-active'
                              : 'bg-white/10 hover:bg-white/15 text-[#FFFDF7] border border-white/15'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#FFFDF7]/80">Brightness</span>
                      <span className="font-mono-tabular text-[#F6D365]">{faceBrightness}%</span>
                    </div>
                    <input
                      type="range"
                      min="95"
                      max="132"
                      step="1"
                      value={faceBrightness}
                      onChange={(e) => setFaceBrightness(parseInt(e.target.value, 10))}
                      className="w-full accent-[#F6D365] cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#FFFDF7]/80">Contrast</span>
                      <span className="font-mono-tabular text-[#F6D365]">{contrastPop}%</span>
                    </div>
                    <input
                      type="range"
                      min="95"
                      max="125"
                      step="1"
                      value={contrastPop}
                      onChange={(e) => setContrastPop(parseInt(e.target.value, 10))}
                      className="w-full accent-[#F6D365] cursor-pointer"
                    />
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#FFFDF7]/80">Vibrance</span>
                      <span className="font-mono-tabular text-[#F6D365]">{vibrance}%</span>
                    </div>
                    <input
                      type="range"
                      min="90"
                      max="130"
                      step="1"
                      value={vibrance}
                      onChange={(e) => setVibrance(parseInt(e.target.value, 10))}
                      className="w-full accent-[#F6D365] cursor-pointer"
                    />
                  </div>
                </div>
              )}

              {/* Audio Drawer */}
              {activePreLiveDrawer === 'audio' && (
                <div className="pointer-events-auto absolute left-3.5 right-16 top-11 rounded-3xl frosted-hud p-3 space-y-2.5 shadow-2xl">
                  <div className="flex items-center justify-between">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-[#F6D365]">
                      Audio
                    </span>
                    <button
                      type="button"
                      onClick={() => setActivePreLiveDrawer(null)}
                      className="text-xs text-[#FFFDF7]/75 hover:text-[#FFFDF7] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="flex items-center justify-between px-2.5 py-2 rounded-2xl bg-white/5 border border-white/10">
                    <div className="flex items-center gap-2">
                      <span
                        className="flex items-end gap-0.5 h-3.5"
                        style={{ opacity: micMuted ? 0.2 : 1 }}
                      >
                        <span className="w-1 bg-[#F6D365] rounded-full eq-bar-1" />
                        <span className="w-1 bg-[#D4AF37] rounded-full eq-bar-2" />
                        <span className="w-1 bg-[#B97729] rounded-full eq-bar-3" />
                      </span>
                      <span className="text-[10px] font-extrabold">
                        Mic:{' '}
                        <span className={micMuted ? 'text-[#FF8A9B]' : 'text-[#F6D365]'}>
                          {micMuted ? 'MIC OFF' : 'MIC ON'}
                        </span>
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setMicMuted((m) => !m)}
                      className="px-3 py-1 rounded-full pill-gradient-active text-[9px] font-extrabold cursor-pointer"
                    >
                      Toggle
                    </button>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold">
                      <span className="text-[#FFFDF7]/80">Mic Gain</span>
                      <span className="font-mono-tabular text-[#F6D365]">{micGain}%</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={micGain}
                      onChange={(e) => setMicGain(parseInt(e.target.value, 10))}
                      className="w-full accent-[#F6D365] cursor-pointer"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Pre-Live Setup Card + Mic Toggle + Go LIVE */}
            <div className="px-3 pb-3.5 pt-1 space-y-2.5 shrink-0">
              <div className="rounded-3xl frosted-hud p-3 space-y-2.5 shadow-2xl">
                <input
                  ref={coverInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleCoverUpload}
                  className="hidden"
                />

                <div className="flex items-start gap-2.5">
                  <div className="flex flex-col items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => coverInputRef.current?.click()}
                      className="relative w-16 h-20 rounded-2xl border border-dashed border-[#F6D365]/80 bg-white/5 hover:bg-white/10 overflow-hidden flex flex-col items-center justify-center text-center p-1.5 transition cursor-pointer"
                      title="Upload custom cover image"
                    >
                      {customCoverUrl ? (
                        <>
                          <img
                            src={customCoverUrl}
                            alt="Custom Cover"
                            className="w-full h-full object-cover"
                          />
                          <span className="absolute inset-x-0 bottom-0 bg-[#1C120C]/90 text-[#F6D365] text-[7px] font-extrabold py-0.5 text-center uppercase">
                            CHANGE COVER
                          </span>
                        </>
                      ) : (
                        <div className="flex flex-col items-center justify-center gap-1">
                          <Upload className="w-4 h-4 text-[#F6D365]" />
                          <span className="text-[7.5px] font-extrabold uppercase tracking-wider text-[#FFFDF7] leading-tight">
                            UPLOAD COVER
                          </span>
                        </div>
                      )}
                    </button>
                    {customCoverUrl && (
                      <button
                        type="button"
                        onClick={() => {
                          if (customCoverUrl.startsWith('blob:'))
                            URL.revokeObjectURL(customCoverUrl);
                          setCustomCoverUrl('');
                          if (coverInputRef.current) coverInputRef.current.value = '';
                          onShowToast('Cover cleared');
                        }}
                        className="px-2 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-[8px] font-extrabold text-[#FF9AA8] transition cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[9px] font-extrabold text-[#F6D365] uppercase tracking-wider">
                        Room Setup
                      </span>
                      <span className="text-[9px] font-mono-tabular font-bold text-[#FFFDF7]/65">
                        {roomTitle.length}/60
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={60}
                      value={roomTitle}
                      onChange={(e) => setRoomTitle(e.target.value)}
                      placeholder="Enter live room title..."
                      className="w-full rounded-full bg-white/10 border border-white/15 focus:border-[#F6D365] px-3 py-1.5 text-xs font-bold text-[#FFFDF7] placeholder-white/45 focus:outline-none"
                    />
                    <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pt-0.5">
                      {STUDIO_CATEGORIES.map((tag) => (
                        <button
                          key={tag}
                          type="button"
                          onClick={() => {
                            setActiveCategory(tag);
                            onShowToast(`Category: ${tag}`);
                          }}
                          className={`px-2.5 py-0.5 rounded-full text-[9px] font-extrabold shrink-0 transition cursor-pointer ${
                            activeCategory === tag
                              ? 'pill-gradient-active'
                              : 'bg-white/10 hover:bg-white/15 text-[#FFFDF7] border border-white/15'
                          }`}
                        >
                          {tag}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="w-full py-1.5 px-3 rounded-full pill-gradient-active text-[10.5px] font-extrabold flex items-center justify-center gap-1.5">
                  <Video className="w-3 h-3" />
                  <span>{currentMode === 'Live' ? 'Solo Live' : currentMode}</span>
                </div>
              </div>

              <div className="flex items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setMicMuted((m) => {
                      const next = !m;
                      onShowToast(next ? 'Microphone OFF' : 'Microphone ON');
                      return next;
                    });
                  }}
                  className={`px-3.5 py-2.5 rounded-full border flex flex-col items-center justify-center shrink-0 shadow-lg transition min-w-[76px] cursor-pointer ${
                    micMuted
                      ? 'bg-[#1F1115] hover:bg-[#2C161D] text-[#FF8A9B] border-[#FF8A9B]/50'
                      : 'golden-shine-btn text-[#1A0E07] border-[#FFF0A8]/80'
                  }`}
                >
                  <span className="flex items-center gap-1">
                    {micMuted ? (
                      <MicOff className="w-3.5 h-3.5 text-[#FF8A9B]" />
                    ) : (
                      <Mic className="w-3.5 h-3.5 text-[#1A0E07]" />
                    )}
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        micMuted ? 'bg-[#FF8A9B]' : 'bg-[#16A34A]'
                      }`}
                    />
                  </span>
                  <span className="text-[8.5px] font-extrabold uppercase tracking-wide mt-0.5">
                    {micMuted ? 'MIC OFF' : 'MIC ON'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={handleGoLive}
                  className="btn-go-live-pill flex-1 py-3.5 px-6 flex items-center justify-center text-base font-extrabold tracking-wide cursor-pointer"
                >
                  Go LIVE
                </button>
              </div>
            </div>

            {/* 3-2-1 Go Live Countdown Overlay */}
            {countdownDigit !== null && (
              <div className="absolute inset-0 z-50 bg-[#120B07]/92 backdrop-blur-md flex flex-col items-center justify-center p-6 text-center">
                <div className="space-y-3">
                  <span className="px-3.5 py-1 rounded-full bg-white/10 border border-[#F6D365]/60 text-[#F6D365] text-[10px] font-extrabold uppercase tracking-widest">
                    GOING LIVE IN
                  </span>
                  <div className="text-7xl font-extrabold font-mono-tabular text-[#F6D365]">
                    {countdownDigit}
                  </div>
                  <p className="text-xs font-bold text-[#FFFDF7]/85">
                    {activeCategory} · {cameraFacing === 'environment' ? 'Back Cam' : 'Front Cam'} ·{' '}
                    {micMuted ? 'MIC OFF' : 'MIC ON'}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ===================================================================
            SCREEN 2: CREATOR LIVE SCREEN (Outside active 1V1 PK)
            =================================================================== */}
        {flowScreen === 'creator' && !isFullScreen1v1Pk && (
          <div className="relative z-20 flex-1 flex flex-col justify-between h-full">
            {/* Top Bar */}
            <header className="px-3.5 pt-3.5 pb-1.5 flex items-center justify-between gap-2 shrink-0">
              <div className="frosted-hud flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-2xl min-w-0">
                <div className="relative w-10 h-10 rounded-full avatar-gold-ring overflow-hidden shrink-0">
                  <StudioAvatar
                    src={effectiveAvatar}
                    alt={effectiveName}
                    fallbackLabel={effectiveName}
                    className="w-full h-full rounded-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#F4C96B] ring-2 ring-[#1C120C]" />
                </div>
                <div className="min-w-0 flex flex-col items-stretch">
                  <span className="text-xs font-extrabold text-[#FAF7F2] leading-tight truncate max-w-[122px]">
                    {effectiveName}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleHostFollow}
                    className={`mt-1 w-full px-3 py-0.5 rounded-full text-[9px] font-extrabold tracking-wide leading-tight text-center cursor-pointer ${
                      isHostFollowed
                        ? 'bg-[#281910] text-[#D6C2AA] border border-[#E6B84C]/45'
                        : 'pill-gradient-active'
                    }`}
                  >
                    {isHostFollowed ? 'Following ✓' : 'Follow'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {top3Circles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewersModalOpen(true)}
                    className="flex items-center -space-x-2 cursor-pointer"
                    title="Top Viewers"
                  >
                    {top3Circles.map((v) => (
                      <StudioAvatar
                        key={v.uid}
                        src={v.avatar}
                        alt={v.name}
                        fallbackLabel={v.name}
                        className="w-7 h-7 rounded-full object-cover ring-2 ring-[#E6B84C]/45"
                      />
                    ))}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setViewersModalOpen(true)}
                  className="btn-crisp-white px-2.5 py-1.5 rounded-full text-[10.5px] font-mono-tabular font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3 text-[#D6C2AA]" />
                  <span>{viewersTotalCount.toLocaleString()}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setEndLiveModalState({ open: true, ended: false })}
                  aria-label="End Live Stream"
                  className="frosted-hud hover:bg-white/15 w-8 h-8 rounded-full flex items-center justify-center text-[#FAF7F2] shrink-0 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Live Room Info Strip + Viewer View Switcher + Music Chip */}
            <div className="px-3.5 pt-0.5 flex items-center justify-between gap-2 pointer-events-none">
              <div className="pointer-events-auto frosted-hud px-2.5 py-1 rounded-full text-[9.5px] font-extrabold text-[#FAF7F2] flex items-center gap-1.5 max-w-[215px] truncate">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F6D365] live-pulse-dot shrink-0" />
                <span className="truncate">
                  {displayRoomTitle} · {activeCategory}
                </span>
              </div>

              <button
                type="button"
                onClick={() => switchFlowScreen('viewer')}
                className="pointer-events-auto pill-gradient-active px-3 py-1 rounded-full text-[9.5px] font-extrabold flex items-center gap-1 shrink-0 cursor-pointer"
              >
                <span>Viewer View</span>
                <ArrowRight className="w-2.5 h-2.5" />
              </button>
            </div>

            {musicPlaying && activeTrack && (
              <div className="px-3.5 pt-1 flex items-center justify-between pointer-events-none">
                <button
                  type="button"
                  onClick={() => setCreatorSheet('music')}
                  className="pointer-events-auto frosted-hud hover:bg-white/15 px-3 py-1 rounded-full text-[10px] font-extrabold text-[#FAF7F2] flex items-center gap-1.5 max-w-[225px] cursor-pointer"
                >
                  <Music className="w-3 h-3 text-[#F4C96B]" />
                  <span className="truncate">{activeTrack.title}</span>
                </button>
              </div>
            )}

            {/* Two Fixed Vertically Stacked Guest Video Windows on Host Solo Live Screen (z-20, always below comments z-30) */}
            <div
              aria-label="Host Solo Live Guest Windows"
              style={{
                bottom: `${soloGuestLayout.bottomOffsetPx}px`,
                gap: `${soloGuestLayout.gapPx}px`,
              }}
              className="pointer-events-none absolute right-0 z-20 flex flex-col items-end"
            >
              {[0, 1].map((slotIdx) => {
                const entry = resolvedGuestSlots[slotIdx];
                const slotGuest = entry?.person || null;
                const isOwn = Boolean(slotGuest && slotGuest.uid === activeUid);
                const remoteStream =
                  !isOwn && slotGuest ? remoteGuestStreams[slotGuest.uid] || null : null;
                const remoteMetrics =
                  !isOwn && slotGuest ? remoteGuestAudioMetrics[slotGuest.uid] : undefined;
                const hasRemoteVideo = Boolean(
                  remoteStream?.getVideoTracks().some((t) => t.readyState === 'live')
                );
                return (
                  <SoloGuestWindow
                    key={`host_guest_slot_${slotIdx}`}
                    slotIndex={slotIdx}
                    widthPx={soloGuestLayout.widthPx}
                    heightPx={soloGuestLayout.heightPx}
                    guest={slotGuest}
                    isOwnWindow={isOwn}
                    cameraOn={isOwn ? viewerGuestCamOn : Boolean(entry?.cameraOn)}
                    cameraReady={isOwn ? guestCamReady : hasRemoteVideo}
                    cameraFacing={isOwn ? guestCamFacing : entry?.cameraFacing || 'user'}
                    videoStream={isOwn ? guestVideoStream : remoteStream}
                    micActive={isOwn ? guestMicReady : Boolean(entry?.micOn ?? true)}
                    micMuted={isOwn ? guestMicMuted : !(entry?.micOn ?? true)}
                    audioLevel={isOwn ? guestAudioLevel : remoteMetrics?.level || 0}
                    audioBands={isOwn ? guestAudioBands : remoteMetrics?.bands || [0, 0, 0, 0, 0]}
                    isDisconnecting={isOwn ? guestDisconnecting : false}
                    onFlipCamera={isOwn ? (e) => void handleFlipGuestCamera(e) : undefined}
                    onToggleMic={isOwn ? (e) => void handleToggleGuestMic(e) : undefined}
                    onDisconnect={isOwn ? (e) => handleOpenGuestDisconnectConfirm(e) : undefined}
                  />
                );
              })}
            </div>

            {/* Permanent Scrollable Live Chat + Creator Bottom Bar (z-30 visually above; transparent right side lets taps hit guest windows) */}
            <div className="pointer-events-none relative z-30 mt-auto px-3.5 pb-3 pt-1.5 space-y-1.5">
              {creatorShowJumpBtn && (
                <div
                  className={`flex items-center justify-end ${
                    hasAnyActiveGuest ? 'pr-24 sm:pr-28' : 'pr-2'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => jumpChatToBottom('creator')}
                    className="pointer-events-auto px-2.5 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-extrabold flex items-center gap-1 shadow-lg cursor-pointer"
                  >
                    <span>New messages ↓</span>
                  </button>
                </div>
              )}

              <div
                ref={creatorChatRef}
                onScroll={() => handleChatScroll('creator')}
                style={{
                  maxWidth: hasAnyActiveGuest
                    ? `calc(100% - ${soloGuestLayout.widthPx + 4}px)`
                    : '100%',
                }}
                className="pointer-events-auto chat-permanent-scroll w-full h-40 sm:h-52 max-h-44 sm:max-h-52 overflow-y-auto space-y-1.5 pr-2 flex flex-col"
              >
                <div className="mt-auto shrink-0" />
                {combinedMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      maxWidth: hasAnyActiveGuest ? '100%' : '92%',
                    }}
                    className={
                      m.highlight
                        ? 'self-start px-3 py-1.5 rounded-2xl btn-crisp-white text-[11.5px] font-extrabold text-white shrink-0 opacity-100 shadow-md'
                        : 'self-start px-3 py-1.5 rounded-2xl frosted-hud text-[12px] leading-snug font-extrabold text-white shrink-0 opacity-100 shadow-md'
                    }
                  >
                    {m.highlight ? (
                      <>
                        <span className="font-extrabold text-[#F6D365] mr-1">{m.sender}:</span>
                        <span className="font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{m.text}</span>
                      </>
                    ) : (
                      <>
                        <span className="font-extrabold text-[#F4C96B] mr-1.5">{m.sender}</span>
                        <span className="font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{m.text}</span>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {creatorEmojiOpen && (
                <div className="pointer-events-auto rounded-2xl p-2.5 sheet-surface border border-[#E6B84C]/40 shadow-2xl">
                  <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#D6C2AA]/15">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                      Quick Emojis
                    </span>
                    <button
                      type="button"
                      onClick={() => setCreatorEmojiOpen(false)}
                      className="text-xs font-extrabold text-[#FBF6EF] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-10 gap-1 pt-2 text-center">
                    {STUDIO_QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setCreatorCommentInput((v) => v + emoji)}
                        className="p-1 rounded-lg hover:bg-[#281910] text-base leading-none transition cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pointer-events-auto flex items-center gap-1.5">
                <form
                  onSubmit={(e) => void submitLiveComment('creator', e)}
                  className="flex-1 min-w-0 flex items-center gap-1 pl-3.5 pr-1.5 py-1.5 rounded-full frosted-hud"
                >
                  <input
                    type="text"
                    maxLength={120}
                    value={creatorCommentInput}
                    onChange={(e) => setCreatorCommentInput(e.target.value)}
                    placeholder="Write a comment..."
                    className="w-full min-w-0 bg-transparent text-[11.5px] font-bold text-[#FAF7F2] placeholder-[#FAF7F2]/65 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setCreatorEmojiOpen((v) => !v)}
                    aria-label="Emojis"
                    className="w-7 h-7 rounded-full hover:bg-white/10 text-[#FAF7F2] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Smile className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="submit"
                    aria-label="Send Comment"
                    className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setCreatorSheet((s) => (s === 'menu' ? null : 'menu'))}
                  aria-label="Menu"
                  className="relative w-9 h-9 rounded-2xl btn-crisp-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5" />
                  {(typeof messengerUnreadCount === 'number'
                    ? messengerUnreadCount
                    : unreadInboxCount) > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F4C96B] ring-2 ring-[#281910]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCreatorSheet((s) => (s === 'guest' ? null : 'guest'))}
                  aria-label="Guest Live"
                  className="relative w-9 h-9 rounded-2xl btn-crisp-white text-[#D6C2AA] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  {joinRequests.length > 0 && (
                    <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#F6D365] ring-2 ring-[#281910]" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => setCreatorSheet((s) => (s === 'pk' ? null : 'pk'))}
                  aria-label="PK"
                  className="h-9 px-2.5 rounded-2xl pill-gradient-active text-[11px] font-extrabold tracking-wider flex items-center justify-center shrink-0 cursor-pointer"
                >
                  PK
                </button>

                <button
                  type="button"
                  onClick={() => setCreatorSheet((s) => (s === 'gift' ? null : 'gift'))}
                  aria-label="Gift Box"
                  className="w-9 h-9 rounded-2xl pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            SCREEN 3: VIEWER LIVE SCREEN (Outside active 1V1 PK)
            =================================================================== */}
        {flowScreen === 'viewer' && !isFullScreen1v1Pk && (
          <div
            ref={viewerStageRef}
            onClick={handleViewerScreenTap}
            className="relative z-20 flex-1 flex flex-col justify-between h-full cursor-pointer"
          >
            {/* Viewer Full-Screen Host Video & Backdrop Layer */}
            <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#120B07]">
              <img
                src={viewerStageImgSrc}
                alt={`${hostNameForScreen} Live`}
                className="camera-stage-feed"
                style={{ filter: activeQuality.filterCss }}
              />
              <video
                ref={viewerHostVideoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  if (e.currentTarget.videoWidth > 0) setViewerHostVideoReady(true);
                  void e.currentTarget.play().catch(() => {});
                }}
                onCanPlay={(e) => {
                  if (e.currentTarget.videoWidth > 0) setViewerHostVideoReady(true);
                }}
                className={`camera-stage-feed ${
                  viewerHostVideoReady && viewerEffectiveHostStream
                    ? 'opacity-100'
                    : 'opacity-0 pointer-events-none'
                }`}
                style={{
                  filter: activeQuality.filterCss,
                  transform:
                    !watchingRoom && cameraFacing === 'user' ? 'scaleX(-1)' : 'none',
                }}
              />
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-b from-[#1C120C]/40 to-transparent" />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-56 bg-gradient-to-t from-[#1C120C]/60 via-[#1C120C]/22 to-transparent" />
            </div>

            {/* Live Hearts + Tap Ripples Overlay (z-[25] above stage & guest windows, below z-30 comments so text stays unobstructed) */}
            <div className="pointer-events-none absolute inset-0 z-[25] overflow-hidden">
              {ripples.map((r) => (
                <div
                  key={r.id}
                  className="tap-ripple-ring"
                  style={{ left: `${r.x}px`, top: `${r.y}px` }}
                />
              ))}
              {bubbles.map((b) => {
                const maxW = viewerStageRef.current?.clientWidth || 390;
                const maxH = viewerStageRef.current?.clientHeight || 760;
                const clampedX = Math.max(b.size / 2 + 8, Math.min(maxW - b.size / 2 - 8, b.x));
                const clampedY = Math.max(b.size / 2 + 24, Math.min(maxH - b.size / 2 - 12, b.y));
                return (
                  <div
                    key={b.id}
                    className={b.fast ? 'bubble-item-fast' : 'bubble-item-slow'}
                    style={
                      {
                        left: `${clampedX - b.size / 2}px`,
                        top: `${clampedY - b.size / 2}px`,
                        width: `${b.size}px`,
                        height: `${b.size}px`,
                        borderRadius: '9999px',
                        background: b.bg,
                        border: '1.5px solid rgba(250, 247, 242, 0.85)',
                        boxShadow: '0 6px 16px rgba(12, 7, 19, 0.28)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: b.fast ? `${Math.round(b.size * 0.54)}px` : '14px',
                        '--drift-x': b.driftX,
                        '--dur': b.dur,
                      } as React.CSSProperties
                    }
                  >
                    {b.icon}
                  </div>
                );
              })}
            </div>

            {/* Top Bar */}
            <header className="relative z-20 px-3.5 pt-3.5 pb-1.5 flex items-center justify-between gap-2 shrink-0">
              <div className="frosted-hud flex items-center gap-2.5 pl-1.5 pr-3 py-1.5 rounded-2xl min-w-0">
                <div className="relative w-10 h-10 rounded-full avatar-gold-ring overflow-hidden shrink-0">
                  <StudioAvatar
                    src={hostAvatarForScreen}
                    alt={hostNameForScreen}
                    fallbackLabel={hostNameForScreen}
                    className="w-full h-full rounded-full object-cover"
                  />
                  <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#F4C96B] ring-2 ring-[#1C120C]" />
                </div>
                <div className="min-w-0 flex flex-col items-stretch">
                  <span className="text-xs font-extrabold text-[#FAF7F2] leading-tight truncate max-w-[122px]">
                    {hostNameForScreen}
                  </span>
                  <button
                    type="button"
                    onClick={handleToggleHostFollow}
                    className={`mt-1 w-full px-3 py-0.5 rounded-full text-[9px] font-extrabold tracking-wide leading-tight text-center cursor-pointer ${
                      isHostFollowed
                        ? 'bg-[#281910] text-[#D6C2AA] border border-[#E6B84C]/45'
                        : 'pill-gradient-active'
                    }`}
                  >
                    {isHostFollowed ? 'Following ✓' : 'Follow'}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {top3Circles.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setViewersModalOpen(true)}
                    className="flex items-center -space-x-2 cursor-pointer"
                    title="Top Viewers"
                  >
                    {top3Circles.map((v) => (
                      <StudioAvatar
                        key={v.uid}
                        src={v.avatar}
                        alt={v.name}
                        fallbackLabel={v.name}
                        className="w-7 h-7 rounded-full object-cover ring-2 ring-[#E6B84C]/45"
                      />
                    ))}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setViewersModalOpen(true)}
                  className="btn-crisp-white px-2.5 py-1.5 rounded-full text-[10.5px] font-mono-tabular font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Eye className="w-3 h-3 text-[#D6C2AA]" />
                  <span>{viewersTotalCount.toLocaleString()}</span>
                </button>

                <button
                  type="button"
                  onClick={() => (watchingRoom ? onClose() : switchFlowScreen('creator'))}
                  aria-label="Exit Viewer"
                  className="frosted-hud hover:bg-white/15 w-8 h-8 rounded-full flex items-center justify-center text-[#FAF7F2] shrink-0 transition cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            </header>

            {/* Quality, Room Badge & Heart/Like Counter Strip */}
            <div className="relative z-20 px-3.5 pt-0.5 flex items-center justify-between gap-1.5 pointer-events-none">
              <div className="frosted-hud px-2.5 py-1 rounded-full text-[9.5px] font-mono-tabular font-extrabold text-[#FAF7F2] flex items-center gap-1.5 truncate max-w-[205px]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F4C96B] live-pulse-dot shrink-0" />
                <span>{activeQuality.label}</span>
                <span className="opacity-60">·</span>
                <span className="font-sans truncate">
                  {watchingRoom?.title || activeCategory}
                </span>
              </div>

              <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => switchFlowScreen('creator')}
                  className="btn-crisp-white px-2.5 py-1 rounded-full text-[9px] font-extrabold cursor-pointer"
                >
                  Creator
                </button>
                <div className="frosted-hud px-2.5 py-1 rounded-full text-[9.5px] font-mono-tabular font-extrabold text-[#FAF7F2] flex items-center gap-1">
                  <span>❤️👍</span>
                  <span>{heartsLikesTotal.toLocaleString()}</span>
                </div>
              </div>
            </div>

            {/* Two Fixed Vertically Stacked Guest Video Windows on Viewer Solo Live Screen (identical to Host, z-20 below comments z-30) */}
            <div
              aria-label="Viewer Solo Live Guest Windows"
              style={{
                bottom: `${soloGuestLayout.bottomOffsetPx}px`,
                gap: `${soloGuestLayout.gapPx}px`,
              }}
              className="pointer-events-none absolute right-0 z-20 flex flex-col items-end"
            >
              {[0, 1].map((slotIdx) => {
                const entry = resolvedGuestSlots[slotIdx];
                const rawGuest = entry?.person || null;
                const isOwn = Boolean(rawGuest && rawGuest.uid === activeUid);
                const slotGuest = isOwn && guestInviteModalOpen ? null : rawGuest;
                const remoteStream =
                  !isOwn && slotGuest ? remoteGuestStreams[slotGuest.uid] || null : null;
                const remoteMetrics =
                  !isOwn && slotGuest ? remoteGuestAudioMetrics[slotGuest.uid] : undefined;
                const hasRemoteVideo = Boolean(
                  remoteStream?.getVideoTracks().some((t) => t.readyState === 'live')
                );
                return (
                  <SoloGuestWindow
                    key={`viewer_guest_slot_${slotIdx}`}
                    slotIndex={slotIdx}
                    widthPx={soloGuestLayout.widthPx}
                    heightPx={soloGuestLayout.heightPx}
                    guest={slotGuest}
                    isOwnWindow={isOwn}
                    cameraOn={isOwn ? viewerGuestCamOn : Boolean(entry?.cameraOn)}
                    cameraReady={isOwn ? guestCamReady : hasRemoteVideo}
                    cameraFacing={isOwn ? guestCamFacing : entry?.cameraFacing || 'user'}
                    videoStream={isOwn ? guestVideoStream : remoteStream}
                    micActive={isOwn ? guestMicReady : Boolean(entry?.micOn ?? true)}
                    micMuted={isOwn ? guestMicMuted : !(entry?.micOn ?? true)}
                    audioLevel={isOwn ? guestAudioLevel : remoteMetrics?.level || 0}
                    audioBands={isOwn ? guestAudioBands : remoteMetrics?.bands || [0, 0, 0, 0, 0]}
                    isDisconnecting={isOwn ? guestDisconnecting : false}
                    onFlipCamera={isOwn ? (e) => void handleFlipGuestCamera(e) : undefined}
                    onToggleMic={isOwn ? (e) => void handleToggleGuestMic(e) : undefined}
                    onDisconnect={isOwn ? (e) => handleOpenGuestDisconnectConfirm(e) : undefined}
                  />
                );
              })}
            </div>

            {/* Minimized Live Mini-Player */}
            {minimizedOpen && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  const coordTarget = viewerStageRef.current || rootFrameRef.current;
                  if (coordTarget) {
                    const rect = coordTarget.getBoundingClientRect();
                    spawnRipple(e.clientX - rect.left, e.clientY - rect.top);
                  }
                  triggerFastBurst(6);
                }}
                className="minimized-live-card absolute left-3.5 top-24 z-[35] w-32 rounded-2xl overflow-hidden cursor-pointer"
              >
                <div className="relative w-full h-36 bg-[#1C120C] overflow-hidden">
                  <img
                    src={viewerStageImgSrc}
                    alt="Minimized Live"
                    className="w-full h-full object-cover object-top"
                    style={{ opacity: miniPaused ? 0.55 : 1 }}
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#1C120C]/85 via-transparent to-[#1C120C]/45" />
                  <div className="absolute inset-x-1.5 top-1.5 flex items-center justify-between gap-1 z-10">
                    <span className="px-1.5 py-0.5 rounded-full pill-gradient-active text-[8px] font-mono-tabular font-extrabold flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#FAF7F2] live-pulse-dot" />
                      <span>{miniPaused ? 'PAUSED' : 'LIVE'}</span>
                    </span>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMiniPaused(false);
                          setMinimizedOpen(false);
                          onShowToast('Expanded live stream');
                        }}
                        aria-label="Expand"
                        className="w-5 h-5 rounded-full btn-crisp-white flex items-center justify-center text-[#FBF6EF] cursor-pointer"
                      >
                        <Maximize2 className="w-2.5 h-2.5" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setMiniPaused(false);
                          setMinimizedOpen(false);
                          onShowToast('Closed mini player');
                        }}
                        aria-label="Close Mini"
                        className="w-5 h-5 rounded-full frosted-hud flex items-center justify-center text-[#FAF7F2] cursor-pointer"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  </div>
                  <div className="absolute inset-x-1.5 bottom-1.5 flex items-center justify-between gap-1 z-10">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMiniPaused((p) => {
                          const next = !p;
                          onShowToast(next ? 'Mini player paused' : 'Mini player playing');
                          return next;
                        });
                      }}
                      aria-label="Play Pause"
                      className="w-5 h-5 rounded-full btn-crisp-white flex items-center justify-center text-[#FBF6EF] shrink-0 cursor-pointer"
                    >
                      {miniPaused ? <Play className="w-2.5 h-2.5" /> : <Pause className="w-2.5 h-2.5" />}
                    </button>
                    <span className="text-[8.5px] font-extrabold text-[#FAF7F2] truncate flex-1 text-center">
                      {hostNameForScreen}
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setMiniMuted((m) => {
                          const next = !m;
                          onShowToast(next ? 'Mini player muted' : 'Mini player sound on');
                          return next;
                        });
                      }}
                      aria-label="Mute"
                      className="w-5 h-5 rounded-full frosted-hud flex items-center justify-center text-[#FAF7F2] shrink-0 cursor-pointer"
                    >
                      {miniMuted ? <VolumeX className="w-2.5 h-2.5" /> : <Volume2 className="w-2.5 h-2.5" />}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Permanent Scrollable Live Comments + Viewer Bottom Bar (z-30 visually above; transparent right side lets taps hit guest windows) */}
            <div className="pointer-events-none relative z-30 mt-auto px-3.5 pb-3 pt-1.5 space-y-1.5">
              {viewerShowJumpBtn && (
                <div
                  className={`flex items-center justify-end ${
                    hasAnyActiveGuest ? 'pr-24 sm:pr-28' : 'pr-8'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => jumpChatToBottom('viewer')}
                    className="pointer-events-auto px-2.5 py-0.5 rounded-full pill-gradient-active text-[9.5px] font-extrabold flex items-center gap-1 shadow-lg cursor-pointer"
                  >
                    <span>New messages ↓</span>
                  </button>
                </div>
              )}

              <div
                ref={viewerChatRef}
                onScroll={() => handleChatScroll('viewer')}
                style={{
                  maxWidth: hasAnyActiveGuest
                    ? `calc(100% - ${soloGuestLayout.widthPx + 4}px)`
                    : '100%',
                }}
                className="pointer-events-auto chat-permanent-scroll w-full h-40 sm:h-52 max-h-44 sm:max-h-52 overflow-y-auto space-y-1.5 pr-2 flex flex-col"
              >
                <div className="mt-auto shrink-0" />
                {combinedMessages.map((m) => (
                  <div
                    key={m.id}
                    style={{
                      maxWidth: hasAnyActiveGuest ? '100%' : '92%',
                    }}
                    className={
                      m.highlight
                        ? 'self-start px-3 py-1.5 rounded-2xl btn-crisp-white text-[11.5px] font-extrabold text-white shrink-0 opacity-100 shadow-md'
                        : 'self-start px-3 py-1.5 rounded-2xl frosted-hud text-[12px] leading-snug font-extrabold text-white shrink-0 opacity-100 shadow-md'
                    }
                  >
                    {m.highlight ? (
                      <>
                        <span className="font-extrabold text-[#F6D365] mr-1">{m.sender}:</span>
                        <span className="font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{m.text}</span>
                      </>
                    ) : (
                      <>
                        <span className="font-extrabold text-[#F4C96B] mr-1.5">{m.sender}</span>
                        <span className="font-extrabold text-white drop-shadow-[0_1px_1px_rgba(0,0,0,0.6)]">{m.text}</span>
                      </>
                    )}
                  </div>
                ))}
              </div>

              {viewerEmojiOpen && (
                <div className="pointer-events-auto rounded-2xl p-2.5 sheet-surface border border-[#E6B84C]/40 shadow-2xl">
                  <div className="flex items-center justify-between px-1 pb-1.5 border-b border-[#D6C2AA]/15">
                    <span className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#D6C2AA]">
                      Emojis
                    </span>
                    <button
                      type="button"
                      onClick={() => setViewerEmojiOpen(false)}
                      className="text-xs font-extrabold text-[#FBF6EF] cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-10 gap-1 pt-2 text-center">
                    {STUDIO_QUICK_EMOJIS.map((emoji) => (
                      <button
                        key={emoji}
                        type="button"
                        onClick={() => setViewerCommentInput((v) => v + emoji)}
                        className="p-1 rounded-lg hover:bg-[#281910] text-base leading-none transition cursor-pointer"
                      >
                        {emoji}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="pointer-events-auto flex items-center gap-1.5">
                <form
                  onSubmit={(e) => void submitLiveComment('viewer', e)}
                  className="flex-1 min-w-0 flex items-center gap-1 pl-3.5 pr-1.5 py-1.5 rounded-full frosted-hud"
                >
                  <input
                    type="text"
                    maxLength={120}
                    value={viewerCommentInput}
                    onChange={(e) => setViewerCommentInput(e.target.value)}
                    placeholder="Write a comment..."
                    className="w-full min-w-0 bg-transparent text-[11.5px] font-bold text-[#FAF7F2] placeholder-[#FAF7F2]/65 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send Comment"
                    className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </form>

                <button
                  type="button"
                  onClick={() => setViewerSheet((s) => (s === 'menu' ? null : 'menu'))}
                  aria-label="Viewer Menu"
                  className="relative w-9 h-9 rounded-2xl btn-crisp-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Menu className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => void handleToggleViewerJoinGuest()}
                  aria-label="Join Live"
                  className={`w-9 h-9 rounded-2xl flex items-center justify-center shrink-0 cursor-pointer ${
                    isSelfSeatedAsGuest
                      ? 'pill-gradient-active'
                      : 'btn-crisp-white text-[#D6C2AA]'
                  }`}
                >
                  <UserPlus className="w-3.5 h-3.5" />
                </button>

                <button
                  type="button"
                  onClick={() => setViewerSheet((s) => (s === 'gift' ? null : 'gift'))}
                  aria-label="Gift Box"
                  className="w-9 h-9 rounded-2xl pill-gradient-active flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Gift className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ===================================================================
            BIG-SCREEN GIFT CELEBRATION OVERLAY (CREATOR + VIEWER)
            =================================================================== */}
        <CreatorStudioGiftOverlay events={combinedGiftOverlayEvents} />

        {/* ===================================================================
            CREATOR SHEETS
            =================================================================== */}
        <StudioLiveMenuSheet
          open={flowScreen === 'creator' && creatorSheet === 'menu'}
          onClose={() => setCreatorSheet(null)}
          selectedFilterId={selectedFaceFilterId}
          onSelectFilter={(preset: FaceFilterPreset) => {
            setSelectedFaceFilterId(preset.id);
            onShowToast(preset.label);
          }}
          micMuted={micMuted}
          onToggleMic={() => {
            setMicMuted((m) => {
              const next = !m;
              onShowToast(next ? 'Microphone OFF' : 'Microphone ON');
              return next;
            });
          }}
          onFlipCamera={handleFlipCamera}
          unreadInboxCount={
            typeof messengerUnreadCount === 'number'
              ? Math.max(messengerUnreadCount, unreadInboxCount)
              : unreadInboxCount
          }
          onOpenMsg={() => {
            openInboxThread(null);
            setCreatorSheet('msg');
          }}
          onOpenShare={() => setCreatorSheet('share')}
          onOpenMusic={() => setCreatorSheet('music')}
          onOpenCreatorCenter={
            onOpenCreatorCenter
              ? () => {
                  setCreatorSheet(null);
                  onOpenCreatorCenter(flowScreen);
                }
              : undefined
          }
        />

        <StudioInboxSheet
          open={flowScreen === 'creator' && creatorSheet === 'msg'}
          onClose={() => {
            setSelectedThreadId(null);
            setCreatorSheet(null);
          }}
          threads={combinedInboxThreads}
          selectedThreadId={selectedThreadId}
          onSelectThread={openInboxThread}
          onSendThreadMessage={handleSendInboxMessage}
          onRevealViewOnce={(threadId, msgId) => {
            if (threadId.startsWith('fs_') && user) {
              void consumeOneViewMessage({
                threadId: threadId.slice(3),
                messageId: msgId,
                viewerUid: user.uid,
                isVideo: false,
              }).catch(() => {});
              return;
            }
            setInboxThreads((prev) =>
              prev.map((th) =>
                th.id !== threadId
                  ? th
                  : {
                      ...th,
                      messages: th.messages.map((m) =>
                        m.id === msgId ? { ...m, opened: true } : m
                      ),
                    }
              )
            );
          }}
          onShowToast={onShowToast}
        />

        <StudioShareSheet
          open={
            (flowScreen === 'creator' && creatorSheet === 'share') ||
            (flowScreen === 'viewer' && viewerSheet === 'share')
          }
          onClose={() => {
            setCreatorSheet(null);
            setViewerSheet(null);
          }}
          shareUrl={`https://meei.live/room/${roomPasscode}?host=${encodeURIComponent(
            hostNameForScreen
          )}`}
          roomPasscode={roomPasscode}
          onChangeRoomPasscode={setRoomPasscode}
          showPasscodeInput={flowScreen === 'creator'}
          people={allViewers}
          invitedUids={invitedUids}
          onToggleInviteUid={toggleInviteUid}
          onConfirmShare={() => {
            const cnt = invitedUids.length;
            setCreatorSheet(null);
            setViewerSheet(null);
            onShowToast(cnt > 0 ? `Shared live with ${cnt} people` : 'Stream link copied');
          }}
          onShowToast={onShowToast}
        />

        <StudioMusicPlaylistSheet
          open={flowScreen === 'creator' && creatorSheet === 'music'}
          onClose={() => setCreatorSheet(null)}
          tracks={musicTracks}
          currentTrackIdx={currentTrackIdx}
          musicPlaying={musicPlaying}
          onAddMp3Files={handleAddMp3Files}
          onSelectTrack={(idx) => startTrackPlayback(idx)}
          onTogglePlayPause={() => {
            if (musicPlaying) {
              setMusicPlaying(false);
              stopAllMusic();
            } else {
              startTrackPlayback(currentTrackIdx);
            }
          }}
          onPrev={() =>
            startTrackPlayback((currentTrackIdx - 1 + musicTracks.length) % musicTracks.length)
          }
          onNext={() => startTrackPlayback((currentTrackIdx + 1) % musicTracks.length)}
        />

        <StudioGuestLiveSheet
          open={flowScreen === 'creator' && creatorSheet === 'guest'}
          onClose={() => {
            setCreatorSheet(null);
            setGuestSheetTargetSlot(null);
          }}
          activeGuests={resolvedGuestPersons}
          targetSlotIndex={guestSheetTargetSlot}
          pendingJoinRequests={joinRequests.filter((r) => r.status === 'pending')}
          accessGrants={accessGrants}
          currentRoomId={currentRoomId}
          allViewers={allViewers}
          hostUid={user?.uid}
          onInviteGuest={(person, slotIdx) => {
            void assignGuestToCreatorSlot(person, slotIdx).then((joined) => {
              if (!joined) return;
              setGuestSheetTargetSlot(null);
              pushChatEntry('Guest Live', `${person.name} joined the live screen`, true);
              onShowToast(`${person.name} joined Guest Live`);
            });
          }}
          onEndGuestAtSlot={(slotIdx) => {
            const removed = resolvedGuestPersons[slotIdx];
            removeCreatorGuestAtSlot(slotIdx);
            onShowToast(removed ? `${removed.name} removed` : 'Guest removed');
          }}
          onRespondJoinRequest={(req, decision) => {
            if (!currentRoomId) return;
            void respondLiveRoomJoinRequest({
              roomId: currentRoomId,
              requestId: req.id,
              status: decision,
            })
              .then(async () => {
                if (decision === 'approved') {
                  const matchedViewer = allViewers.find((v) => v.uid === req.requesterUid);
                  const joined = await assignGuestToCreatorSlot(
                    {
                      id: req.requesterUid,
                      uid: req.requesterUid,
                      name: req.requesterName,
                      userId: req.requesterPublicId,
                      idLevel: 'GUEST',
                      avatar: matchedViewer?.avatar || '',
                    },
                    guestSheetTargetSlot ?? undefined
                  );
                  if (joined) {
                    setGuestSheetTargetSlot(null);
                  }
                }
                onShowToast(
                  decision === 'approved'
                    ? `Approved ${req.requesterName}`
                    : `Rejected ${req.requesterName}`
                );
              })
              .catch(() => {});
          }}
          onShowToast={onShowToast}
        />

        <StudioPkBattleSheet
          open={flowScreen === 'creator' && creatorSheet === 'pk'}
          onClose={() => setCreatorSheet(null)}
          pkTab={pkTab}
          onChangeTab={setPkTab}
          pk1v1Mins={pk1v1Mins}
          onChange1v1Mins={setPk1v1Mins}
          pkOfficialMins={pkOfficialMins}
          onChangeOfficialMins={setPkOfficialMins}
          pkCandidates={pkCandidates}
          pkInvites={pkInvites}
          userUid={user?.uid}
          outgoingWaitingPk={outgoingWaitingPk}
          sendingPkInvite={sendingPkInvite}
          currentMode={currentMode}
          pkRunning={pkRunning}
          leftScore={displayLeftPkScore}
          rightScore={displayRightPkScore}
          pkParticipants={pkParticipants}
          onSend1v1ByOpponentId={(oppId) => void handleSend1v1ByOpponentId(oppId)}
          onSend1v1ToCandidate={(cand) => void handleSend1v1ToCandidate(cand)}
          onSendOfficialPk={(payload) => void handleSendOfficialPk(payload)}
          onAcceptInvite={(inv) => {
            const isOff = inv.pkMode === 'official_1v1';
            void handleAcceptPkPopup({
              inviteId: inv.inviteId,
              type: isOff ? 'official' : '1v1',
              badgeLabel: isOff ? 'OFFICIAL PK INVITE' : '1V1 PK INVITE',
              challengerName: inv.fromName,
              challengerAvatar: inv.fromAvatar || frontBackdropUrl,
              challengerUid: inv.fromUid,
              challengerPublicId: getMeeiPublicId(inv.fromUid),
              opponentName: effectiveName,
              opponentUid: activeUid,
              opponentPublicId: effectivePublicId,
              opponentAvatar: effectiveAvatar || frontBackdropUrl,
              opponentPhoto: inv.fromAvatar || backBackdropUrl,
              durationMin: inv.durationMin,
              scheduledLabel: inv.scheduledLabel,
            });
          }}
          onDeclineInvite={(inv) => {
            void respondPkInvite({
              inviteId: inv.inviteId,
              status: 'declined',
            }).catch(() => {});
            onShowToast(`Rejected PK from ${inv.fromName}`);
          }}
          onTogglePkRunning={() => setPkRunning((r) => !r)}
          onRematchPk={() => {
            setPkStartedAtMs(Date.now());
            setPkSecRemaining(pkDurationMins * 60);
            setPkRunning(true);
            setPkResult(null);
            pkFinalizedRoundRef.current = 0;
            setLocalPkHostBonus(0);
            setLocalPkOppBonus(0);
            onShowToast('PK Rematch Started!');
          }}
          onEndPkBattle={() => {
            setPkActive(false);
            setActivePkInviteId(null);
            setPkRunning(false);
            setPkResult(null);
            setCurrentMode('Live');
            if (currentRoomId && activeRoom?.hostUid === user?.uid) {
              void updateLiveRoomSession(currentRoomId, { mode: 'live' }).catch(() => {});
            }
            onShowToast('PK Ended');
          }}
        />

        {/* ===================================================================
            VIEWER SHEETS
            =================================================================== */}
        <StudioViewerMenuSheet
          open={flowScreen === 'viewer' && viewerSheet === 'menu'}
          onClose={() => setViewerSheet(null)}
          onOpenSubSheet={(kind) => setViewerSheet(kind)}
          onOpenEmojis={() => {
            setViewerSheet(null);
            setViewerEmojiOpen(true);
          }}
          onNotInterested={() => {
            setViewerSheet(null);
            onShowToast('Marked as Not Interested');
          }}
          onMinimize={() => {
            setViewerSheet(null);
            setMiniPaused(false);
            setMinimizedOpen(true);
            onShowToast('Minimized over live screen');
          }}
        />

        <StudioViewerQualitySheet
          open={flowScreen === 'viewer' && viewerSheet === 'quality'}
          onClose={() => setViewerSheet(null)}
          selectedQualityId={selectedQualityId}
          onSelectQuality={(id, label) => {
            setSelectedQualityId(id);
            setViewerSheet(null);
            onShowToast(`Quality: ${label}`);
          }}
        />

        <StudioViewerGamesSheet
          open={flowScreen === 'viewer' && viewerSheet === 'games'}
          onClose={() => setViewerSheet(null)}
          onLaunchGame={(game) => {
            setViewerSheet(null);
            if (onOpenGame) {
              onOpenGame(game, flowScreen);
            } else {
              onShowToast(`Launching ${game.toUpperCase()}...`);
            }
          }}
        />

        <StudioViewerReportSheet
          open={flowScreen === 'viewer' && viewerSheet === 'report'}
          onClose={() => setViewerSheet(null)}
          hostName={hostNameForScreen}
          onSubmitReport={(reason) => {
            setViewerSheet(null);
            onShowToast(`Reported: ${reason}`);
          }}
        />

        <StudioViewerBlockSheet
          open={flowScreen === 'viewer' && viewerSheet === 'block'}
          onClose={() => setViewerSheet(null)}
          hostName={hostNameForScreen}
          onConfirmBlock={() => {
            setViewerSheet(null);
            onShowToast(`Blocked ${hostNameForScreen}`);
            if (watchingRoom) onClose();
          }}
        />

        {/* ===================================================================
            SHARED GIFT BOX DRAWER (CREATOR + VIEWER)
            =================================================================== */}
        <CreatorStudioGiftSheet
          open={
            (flowScreen === 'creator' && creatorSheet === 'gift') ||
            (flowScreen === 'viewer' && viewerSheet === 'gift')
          }
          onClose={() => {
            setCreatorSheet(null);
            setViewerSheet(null);
          }}
          gifts={virtualGifts}
          diamondBalance={effectiveDiamonds}
          beansBalance={effectiveBeansBalance}
          liveSessionBeans={liveSessionBeans}
          hostName={hostNameForScreen}
          pkSideLabel={pkActive ? 'Left Host' : null}
          marqueeText={combinedMarqueeString}
          sending={sendingGift}
          isAdmin={isAdmin}
          onOpenAdminGifts={
            onOpenAdminPanel
              ? (category) => {
                  onOpenAdminPanel('gift_box', category);
                }
              : undefined
          }
          onOpenTopUp={() => setDiamondShopOpen(true)}
          onSendGift={handleSendStudioGift}
        />

        {/* ===================================================================
            SHARED MODALS: VIEWERS, OFFICIAL/1V1 PK REQUEST POPUP, END LIVE, WALLET
            =================================================================== */}
        <StudioViewersModal
          open={viewersModalOpen}
          onClose={() => setViewersModalOpen(false)}
          viewersTotal={viewersTotalCount}
          allViewers={allViewers}
          followedUids={followedUids}
          onToggleFollowViewer={(v) => {
            const next = !followedUids.includes(v.uid);
            onToggleFollow?.(v.uid, next);
            onShowToast(next ? `Following ${v.name}` : `Unfollowed ${v.name}`);
          }}
        />

        <StudioPkRequestPopupModal
          popup={pkPopup}
          onAccept={(popup) => void handleAcceptPkPopup(popup)}
          onReject={(popup) => void handleRejectPkPopup(popup)}
          onSendMessage={handleSendMessageFromPkPopup}
        />

        <StudioEndLiveModal
          open={endLiveModalState.open}
          ended={endLiveModalState.ended}
          viewersTotal={viewersTotalCount}
          beansTotal={effectiveBeansBalance}
          onCancel={() => setEndLiveModalState({ open: false, ended: false })}
          onConfirmEnd={() => void handleConfirmEndLive()}
          onBackToPreLive={() => {
            setEndLiveModalState({ open: false, ended: false });
            switchFlowScreen('prelive');
          }}
          onExitStudio={() => {
            setEndLiveModalState({ open: false, ended: false });
            onClose();
          }}
        />

        <StudioDiamondShopModal
          open={diamondShopOpen}
          onClose={() => setDiamondShopOpen(false)}
          effectiveDiamonds={effectiveDiamonds}
        />

        {/* Guest LIVE Invitation Popup (matches reference video: Avatar + wave badge, Accept / Reject) */}
        {flowScreen === 'viewer' && guestInviteModalOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[70] bg-black/45 flex items-end justify-center px-3.5 pb-6"
          >
            <div className="w-full max-w-[360px] rounded-[26px] bg-[#FFFDF9] text-[#1B120C] px-6 pt-7 pb-5 shadow-2xl border border-[#E6B84C]/25 flex flex-col items-center text-center">
              <div className="relative mb-4">
                <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#E6B84C]/60 shadow-md bg-[#281910]">
                  <StudioAvatar
                    src={hostAvatarForScreen}
                    alt={hostNameForScreen}
                    fallbackLabel={hostNameForScreen}
                    className="w-full h-full object-cover object-top"
                  />
                </div>
                <span
                  aria-hidden="true"
                  className="absolute -top-0.5 -right-0.5 w-7 h-7 rounded-full bg-[#FFFDF9] shadow flex items-center justify-center text-[15px] leading-none"
                >
                  👋
                </span>
              </div>

              <h3 className="text-[17px] font-extrabold text-[#1B120C] tracking-tight">
                Guest LIVE Invitation
              </h3>
              <p className="mt-1.5 text-[13px] font-medium text-[#5E4A3A] leading-snug max-w-[260px]">
                Broadcaster invites you as a guest to join LIVE
              </p>

              <button
                type="button"
                onClick={() => void handleAcceptGuestInvite()}
                className="mt-6 w-full py-3 rounded-full pill-gradient-active text-[14px] font-extrabold tracking-wide shadow-md cursor-pointer"
              >
                Accept
              </button>
              <button
                type="button"
                onClick={() => void handleRejectGuestInvite()}
                className="mt-2.5 w-full py-2 rounded-full text-[13.5px] font-semibold text-[#5E4A3A] hover:bg-[#1B120C]/5 transition cursor-pointer"
              >
                Reject
              </button>
            </div>
          </div>
        )}

        {/* Guest LIVE Disconnect Confirmation Dialog (matches reference video) */}
        {guestDisconnectConfirmOpen && (
          <div
            onClick={(e) => e.stopPropagation()}
            className="absolute inset-0 z-[75] bg-black/50 flex items-center justify-center px-6"
          >
            <div className="w-full max-w-[300px] rounded-2xl bg-[#FFFDF9] text-[#1B120C] p-5 shadow-2xl border border-[#E6B84C]/20">
              <p className="text-[14.5px] font-semibold leading-snug text-[#1B120C]">
                Are you sure you want to disconnect your Guest LIVE?
              </p>
              <div className="mt-5 flex items-center justify-end gap-5">
                <button
                  type="button"
                  onClick={() => setGuestDisconnectConfirmOpen(false)}
                  className="text-[13.5px] font-semibold text-[#7A6655] hover:text-[#1B120C] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmDisconnectGuest}
                  className="text-[13.5px] font-extrabold text-[#B97729] hover:text-[#8E581A] cursor-pointer"
                >
                  Confirm
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
