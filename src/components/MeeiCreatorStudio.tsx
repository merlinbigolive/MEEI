import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  Camera,
  ChevronLeft,
  Crosshair,
  Eye,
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
  SlidersHorizontal,
  Sparkles,
  Swords,
  Timer,
  Trophy,
  UserPlus,
  Users,
  Video,
  VideoOff,
  Wand2,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import {
  CreatorStudioMode,
  getDefaultUserPrivacySettings,
  getMeeiPublicId,
  hashPrivateRoomCode,
  LiveRoomJoinRequestRecord,
  LiveRoomMessageRecord,
  LiveRoomRecord,
  OWN_COUNTRY_CODE,
  PkInviteMode,
  PkInviteRecord,
  respondLiveRoomJoinRequest,
  respondPkInvite,
  SaMarqueeConfig,
  SaModerationRecord,
  sendLiveRoomJoinRequest,
  sendLiveRoomMessage,
  sendPkInvite,
  startLiveRoomSession,
  subscribeToLiveRoom,
  subscribeToLiveRoomJoinRequests,
  subscribeToLiveRoomMessages,
  subscribeToUserPkInvites,
  updateLiveRoomSession,
} from '../firebase';
import {
  DeviceNetworkTelemetry,
  getRtcConfigDiagnostics,
  readDeviceNetworkTelemetry,
  startMicLevelMonitor,
} from '../services/creatorStudioRtc';
import {
  claimRoomSeatRemote,
  computePkScoresFromGiftEvents,
  computeTopSupportersFromEvents,
  CreatorStudioGiftTransactionRecord,
  CreatorStudioRoomGiftEventRecord,
  determinePkWinner,
  ensureStarterWalletOnce,
  grantPrivateRoomAccess,
  initializeHostRoomSeats,
  joinOrPulseRoomPresence,
  leaveRoomPresence,
  LiveRoomAccessGrantRecord,
  LiveRoomPresenceRecord,
  LiveRoomSeatRecord,
  sendCreatorStudioGiftTransaction,
  STARTER_DIAMOND_ALLOCATION,
  subscribeToCreatorStudioGiftHistory,
  subscribeToCreatorStudioPkGiftEvents,
  subscribeToCreatorStudioRoomGiftEvents,
  subscribeToMyPrivateRoomAccess,
  subscribeToRoomAccessGrants,
  subscribeToRoomPresence,
  subscribeToRoomSeats,
  toggleRoomSeatLockRemote,
  toggleRoomSeatMicRemote,
  toRoomGiftOverlayEvent,
  vacateRoomSeatRemote,
} from '../services/creatorStudioService';
import {
  CreatorTheme,
  RoomGiftEventRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftRecord,
} from '../types/creator';
import { CreatorStudioGiftOverlay } from './studio/CreatorStudioGiftOverlay';
import { CreatorStudioGiftSheet } from './studio/CreatorStudioGiftSheet';
import {
  StudioControlCenterSheet,
  StudioDiamondShopModal,
  StudioHourRankModal,
  StudioPkConnectModal,
  StudioRequestsDrawer,
  StudioSeatControlsSheet,
  StudioShareSheet,
  StudioSummaryModal,
  StudioUserInspectSheet,
  StudioViewersModal,
} from './studio/CreatorStudioModals';
import { StudioAvatar } from './studio/StudioAvatar';
import {
  FilterKitPreset,
  MultiPkHostCount,
  OutgoingWaitingPk,
  PkDurationOption,
  PkParticipant,
  RoomSeatSlot,
  SeatCountOption,
  STUDIO_FILTER_PRESETS,
  StudioModeLabel,
  StudioPersonProfile,
  StudioScreenId,
} from './studio/studioTypes';
import './studio/creatorStudio.css';

export type { StudioScreenId };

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

function makeEmptySeats(): RoomSeatSlot[] {
  const arr: RoomSeatSlot[] = [];
  for (let i = 0; i < 12; i += 1) {
    arr.push({ index: i, isHost: i === 0, locked: false, micOn: true, guest: null });
  }
  return arr;
}

export const MeeiCreatorStudio: React.FC<MeeiCreatorStudioProps> = ({
  user,
  profileName,
  profileAvatar,
  meeiPublicId,
  initialScreen = 'live_setup',
  watchingRoom = null,
  publicLiveRooms = [],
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
  onOpenProfile,
  onOpenAdminPanel,
  onSendDirectMessage,
  onClose,
  onShowToast,
  onLiveStarted,
  onLiveEnded,
}) => {
  const effectiveName = (profileName || user?.displayName || 'Creator').trim();
  const effectiveAvatar = (profileAvatar || user?.photoURL || '').trim();
  const effectiveMeeiId =
    meeiPublicId || (user?.uid ? getMeeiPublicId(user.uid) : '8849201');
  const hostProfile: StudioPersonProfile = useMemo(
    () => ({
      id: 'host-main',
      uid: user?.uid || `host_${effectiveMeeiId}`,
      name: effectiveName,
      userId: effectiveMeeiId,
      idLevel: 'Host',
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
    watchingRoom?.title || 'MEEi Live Session'
  );
  const [roomPasscode, setRoomPasscode] = useState<string>('88812');
  const [liveStartedAt, setLiveStartedAt] = useState<number>(Date.now());
  const [startingLive, setStartingLive] = useState(false);

  // 18+ Age Quick Gate input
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

  const [usingHardwareCamera, setUsingHardwareCamera] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraPermissionDenied, setCameraPermissionDenied] = useState(false);
  const [detectedLensCount, setDetectedLensCount] = useState<number>(0);
  const [cameraStatusMsg, setCameraStatusMsg] = useState('Starting Front camera...');
  const [micActive, setMicActive] = useState(true);
  const [hostCameraOn, setHostCameraOn] = useState(true);
  const [hasMicTrack, setHasMicTrack] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const micMonitorStopRef = useRef<(() => void) | null>(null);
  const [networkTelemetry, setNetworkTelemetry] = useState<DeviceNetworkTelemetry>(() =>
    readDeviceNetworkTelemetry()
  );
  const rtcDiagnostics = useMemo(() => getRtcConfigDiagnostics(), []);
  const [facingModePref, setFacingModePref] = useState<'user' | 'environment'>('user');
  const [stabilizerLocked, setStabilizerLocked] = useState(true);
  const [hdProfile, setHdProfile] = useState<'1080p' | '720p'>('1080p');

  // 18 Default Face Filters
  const [activePresetId, setActivePresetId] = useState<string>('original');
  const [filterKit, setFilterKit] = useState<FilterKitPreset>(STUDIO_FILTER_PRESETS[0]);

  // Multi-PK State
  const [pkHostCount, setPkHostCount] = useState<MultiPkHostCount>(6);
  const [pkMinutes, setPkMinutes] = useState<PkDurationOption>(5);
  const [pkSecondsLeft, setPkSecondsLeft] = useState<number>(5 * 60);
  const [pkRunning, setPkRunning] = useState<boolean>(false);
  const [pkStartedAtMs, setPkStartedAtMs] = useState<number>(0);
  const [pkTargetSide, setPkTargetSide] = useState<'left' | 'right'>('left');
  const [pkResultBanner, setPkResultBanner] = useState<{
    outcome: 'left_win' | 'right_win' | 'draw';
    winnerName: string | null;
    leftScore: number;
    rightScore: number;
    marginBeans: number;
    punishmentRule?: string;
  } | null>(null);
  const [pkParticipants, setPkParticipants] = useState<PkParticipant[]>(() => [
    {
      id: 'pk-l1',
      uid: user?.uid || 'pk_left_cap',
      side: 'left',
      isCaptain: true,
      slotLabel: 'Host',
      name: effectiveName,
      userId: effectiveMeeiId,
      idLevel: 'Host',
      score: 0,
      muted: false,
      joined: true,
      photo: effectiveAvatar,
      avatar: effectiveAvatar,
    },
    {
      id: 'pk-r1',
      uid: '',
      side: 'right',
      isCaptain: true,
      slotLabel: 'Challenger',
      name: 'Waiting Challenger',
      userId: '—',
      idLevel: 'PK',
      score: 0,
      muted: false,
      joined: false,
      photo: '',
      avatar: '',
    },
    {
      id: 'pk-l2',
      uid: '',
      side: 'left',
      slotLabel: 'L-Sub 1',
      name: 'Invite Host',
      userId: '—',
      idLevel: 'PK',
      score: 0,
      muted: false,
      joined: false,
      photo: '',
      avatar: '',
    },
    {
      id: 'pk-l3',
      uid: '',
      side: 'left',
      slotLabel: 'L-Sub 2',
      name: 'Invite Host',
      userId: '—',
      idLevel: 'PK',
      score: 0,
      muted: false,
      joined: false,
      photo: '',
      avatar: '',
    },
    {
      id: 'pk-r2',
      uid: '',
      side: 'right',
      slotLabel: 'R-Sub 1',
      name: 'Invite Host',
      userId: '—',
      idLevel: 'PK',
      score: 0,
      muted: false,
      joined: false,
      photo: '',
      avatar: '',
    },
    {
      id: 'pk-r3',
      uid: '',
      side: 'right',
      slotLabel: 'R-Sub 2',
      name: 'Invite Host',
      userId: '—',
      idLevel: 'PK',
      score: 0,
      muted: false,
      joined: false,
      photo: '',
      avatar: '',
    },
  ]);

  // Audio & Private Room Seats (6 / 9 / 12)
  const [seatTotal, setSeatTotal] = useState<SeatCountOption>(6);
  const [localSeatsFallback, setLocalSeatsFallback] = useState<RoomSeatSlot[]>(() =>
    makeEmptySeats()
  );
  const [remoteSeats, setRemoteSeats] = useState<LiveRoomSeatRecord[] | null>(null);
  const [selectedSeatIdx, setSelectedSeatIdx] = useState<number | null>(null);

  // Solo Guest Overlay
  const [soloGuestProfile, setSoloGuestProfile] = useState<StudioPersonProfile | null>(null);

  // Presence, Join Requests, Access Grants & Moderation
  const [livePresence, setLivePresence] = useState<LiveRoomPresenceRecord[]>([]);
  const [joinRequests, setJoinRequests] = useState<LiveRoomJoinRequestRecord[]>([]);
  const [accessGrants, setAccessGrants] = useState<LiveRoomAccessGrantRecord[]>([]);
  const [hasPrivateAccess, setHasPrivateAccess] = useState<boolean>(
    () => !watchingRoom?.isPrivate || watchingRoom.hostUid === user?.uid
  );
  const [privatePassInput, setPrivatePassInput] = useState('');
  const [requestingPrivateJoin, setRequestingPrivateJoin] = useState(false);
  const [requestsDrawerOpen, setRequestsDrawerOpen] = useState(false);
  const [moderatedUsers, setModeratedUsers] = useState<
    Record<string, { muted?: boolean; blocked?: boolean; admin?: boolean; kicked?: boolean }>
  >({});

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
      text: 'Welcome to MEEi Live Studio. Keep conversations respectful and community safe.',
      kind: 'notice',
      level: 34,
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
  const [giftLedgerTab, setGiftLedgerTab] = useState<'room' | 'sent' | 'received'>('room');
  const [chestSecondsLeft, setChestSecondsLeft] = useState(59 * 60 + 23);
  const [shareSheetOpen, setShareSheetOpen] = useState(false);
  const [invitedUids, setInvitedUids] = useState<string[]>([]);
  const [inspectedUser, setInspectedUser] = useState<StudioPersonProfile | null>(null);
  const [manageModOpen, setManageModOpen] = useState(false);
  const [directMsgInput, setDirectMsgInput] = useState('');
  const [summaryModalOpen, setSummaryModalOpen] = useState(false);

  // PK Connect State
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

  // Gift Box, Combo Banner & Verified Starter Wallet
  const [giftBoxOpen, setGiftBoxOpen] = useState(false);
  const [diamondShopOpen, setDiamondShopOpen] = useState(false);
  const [sendingGift, setSendingGift] = useState(false);
  const [ensuredWallet, setEnsuredWallet] = useState<UserWalletRecord | null>(null);
  const [studioGiftEvents, setStudioGiftEvents] = useState<CreatorStudioRoomGiftEventRecord[]>([]);
  const [pkGiftEvents, setPkGiftEvents] = useState<CreatorStudioRoomGiftEventRecord[]>([]);
  const [sentGiftHistory, setSentGiftHistory] = useState<CreatorStudioGiftTransactionRecord[]>([]);
  const [receivedGiftHistory, setReceivedGiftHistory] = useState<CreatorStudioGiftTransactionRecord[]>([]);
  const [giftComboBanner, setGiftComboBanner] = useState<{
    key: number;
    senderName: string;
    giftName: string;
    thumbnailUrl: string;
    qty: number;
    comboCount: number;
    beansEarned: number;
  } | null>(null);
  const comboClearTimerRef = useRef<number | null>(null);

  // Follow State
  const [localFollowedUids, setLocalFollowedUids] = useState<string[]>([]);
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

  // SA Moderation check
  const activeSaBlock = useMemo(
    () =>
      saModerations.find(
        (m) =>
          m.banStatus !== 'ACTIVE' &&
          (m.targetId === effectiveMeeiId || (user?.uid && m.targetId === user.uid))
      ) || null,
    [saModerations, effectiveMeeiId, user?.uid]
  );

  // Studio Room Roles
  const currentRoomId = activeRoom?.roomId || watchingRoom?.roomId || '';
  const isHostOwner = Boolean(
    !watchingRoom || (user?.uid && activeRoom?.hostUid === user.uid)
  );
  const isPrivateRoomMode = Boolean(
    activeRoom?.isPrivate || watchingRoom?.isPrivate || currentMode === 'Private Room'
  );
  const roomHostUid = activeRoom?.hostUid || watchingRoom?.hostUid || hostProfile.uid;

  // Ensure one-time 2,500 Starter Diamonds wallet
  useEffect(() => {
    if (!user?.uid) {
      setEnsuredWallet(null);
      return;
    }
    ensureStarterWalletOnce(user.uid)
      .then((w) => {
        if (isMountedRef.current) setEnsuredWallet(w);
      })
      .catch(() => {});
  }, [user?.uid]);

  // Network telemetry watcher
  useEffect(() => {
    const refresh = () => setNetworkTelemetry(readDeviceNetworkTelemetry());
    refresh();
    const timer = window.setInterval(refresh, 5000);
    window.addEventListener('online', refresh);
    window.addEventListener('offline', refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('online', refresh);
      window.removeEventListener('offline', refresh);
    };
  }, []);

  // Live room document sync
  useEffect(() => {
    if (!currentRoomId) return;
    const unsub = subscribeToLiveRoom(
      currentRoomId,
      (room) => {
        if (!room) return;
        setActiveRoom(room);
        if (watchingRoom && room.status === 'ended') {
          onShowToast('Host ended this live stream');
          onClose();
        }
      },
      () => {}
    );
    return () => unsub();
  }, [currentRoomId, watchingRoom, onClose, onShowToast]);

  // Private Room access check for viewers
  useEffect(() => {
    if (!watchingRoom?.isPrivate || !watchingRoom.roomId || !user?.uid) {
      setHasPrivateAccess(true);
      return;
    }
    if (watchingRoom.hostUid === user.uid) {
      setHasPrivateAccess(true);
      return;
    }
    const unsub = subscribeToMyPrivateRoomAccess(watchingRoom.roomId, user.uid, (granted) => {
      setHasPrivateAccess(granted);
    });
    return () => unsub();
  }, [watchingRoom?.isPrivate, watchingRoom?.roomId, watchingRoom?.hostUid, user?.uid]);

  // Live chat subscription
  useEffect(() => {
    if (!currentRoomId || (watchingRoom?.isPrivate && !hasPrivateAccess)) {
      setLiveMessages([]);
      return;
    }
    const unsub = subscribeToLiveRoomMessages(
      currentRoomId,
      (msgs) => setLiveMessages(msgs),
      () => {}
    );
    return () => unsub();
  }, [currentRoomId, watchingRoom?.isPrivate, hasPrivateAccess]);

  // Creator Studio Gift Events subscription
  useEffect(() => {
    if (!currentRoomId || !user?.uid || (watchingRoom?.isPrivate && !hasPrivateAccess)) {
      setStudioGiftEvents([]);
      return;
    }
    const unsub = subscribeToCreatorStudioRoomGiftEvents({
      roomId: currentRoomId,
      isPrivateRoom: isPrivateRoomMode,
      viewerUid: user.uid,
      hostUid: roomHostUid,
      onEvents: (events) => setStudioGiftEvents(events),
      onError: () => {},
    });
    return () => unsub();
  }, [currentRoomId, user?.uid, isPrivateRoomMode, roomHostUid, watchingRoom?.isPrivate, hasPrivateAccess]);

  // PK battle cross-room verified gift subscription
  useEffect(() => {
    if (!activePkInviteId) {
      setPkGiftEvents([]);
      return;
    }
    const unsub = subscribeToCreatorStudioPkGiftEvents(
      activePkInviteId,
      (events) => setPkGiftEvents(events),
      () => {}
    );
    return () => unsub();
  }, [activePkInviteId]);

  // Sent / Received Gift Ledger subscriptions
  useEffect(() => {
    if (!user?.uid) return;
    const unsubSent = subscribeToCreatorStudioGiftHistory(
      user.uid,
      'sender',
      (list) => setSentGiftHistory(list),
      () => {}
    );
    const unsubRec = subscribeToCreatorStudioGiftHistory(
      user.uid,
      'host',
      (list) => setReceivedGiftHistory(list),
      () => {}
    );
    return () => {
      unsubSent();
      unsubRec();
    };
  }, [user?.uid]);

  // Real Room Presence + 20s Heartbeat
  useEffect(() => {
    if (!isLiveRunning || !currentRoomId || !user?.uid) {
      setLivePresence([]);
      return;
    }
    if (watchingRoom?.isPrivate && !hasPrivateAccess) {
      setLivePresence([]);
      return;
    }

    const role: 'host' | 'viewer' | 'guest' = isHostOwner ? 'host' : 'viewer';
    const pushPresence = () => {
      joinOrPulseRoomPresence({
        roomId: currentRoomId,
        uid: user.uid,
        displayName: effectiveName,
        avatar: effectiveAvatar,
        role,
      }).catch(() => {});
    };

    pushPresence();
    const unsub = subscribeToRoomPresence(
      currentRoomId,
      (list) => setLivePresence(list),
      () => {}
    );
    const heartbeat = window.setInterval(pushPresence, 20000);
    const onUnload = () => {
      leaveRoomPresence(currentRoomId, user.uid).catch(() => {});
    };
    window.addEventListener('beforeunload', onUnload);

    return () => {
      window.clearInterval(heartbeat);
      window.removeEventListener('beforeunload', onUnload);
      unsub();
      leaveRoomPresence(currentRoomId, user.uid).catch(() => {});
    };
  }, [
    isLiveRunning,
    currentRoomId,
    user?.uid,
    effectiveName,
    effectiveAvatar,
    isHostOwner,
    watchingRoom?.isPrivate,
    hasPrivateAccess,
  ]);

  // Audio/Private Room Seats subscription
  useEffect(() => {
    if (!isLiveRunning || !currentRoomId) {
      setRemoteSeats(null);
      return;
    }
    if (watchingRoom?.isPrivate && !hasPrivateAccess) {
      setRemoteSeats(null);
      return;
    }
    const unsub = subscribeToRoomSeats(
      currentRoomId,
      (seats) => setRemoteSeats(seats),
      () => {}
    );
    return () => unsub();
  }, [isLiveRunning, currentRoomId, watchingRoom?.isPrivate, hasPrivateAccess]);

  // Host moderation subscriptions: Join Requests & Access Grants
  useEffect(() => {
    if (!isLiveRunning || !currentRoomId || !isHostOwner) {
      setJoinRequests([]);
      setAccessGrants([]);
      return;
    }
    const unsubReqs = subscribeToLiveRoomJoinRequests(
      currentRoomId,
      (reqs) => setJoinRequests(reqs),
      () => {}
    );
    const unsubGrants = subscribeToRoomAccessGrants(
      currentRoomId,
      (grants) => setAccessGrants(grants),
      () => {}
    );
    return () => {
      unsubReqs();
      unsubGrants();
    };
  }, [isLiveRunning, currentRoomId, isHostOwner]);

  // PK invites subscription
  useEffect(() => {
    if (!user?.uid) return;
    const unsub = subscribeToUserPkInvites(
      user.uid,
      (invites) => setPkInvites(invites),
      () => {}
    );
    return () => unsub();
  }, [user?.uid]);

  const seatSlots: RoomSeatSlot[] = useMemo(() => {
    if (!remoteSeats) {
      return localSeatsFallback.map((s) =>
        s.isHost
          ? {
              ...s,
              guest: {
                id: 'host-main',
                uid: roomHostUid,
                name: activeRoom?.hostName || effectiveName,
                userId: activeRoom?.hostPublicId || effectiveMeeiId,
                idLevel: 'Host',
                avatar: activeRoom?.hostAvatar || effectiveAvatar,
              },
            }
          : s
      );
    }
    return remoteSeats.map((rs) => ({
      index: rs.seatIndex,
      isHost: rs.isHost,
      locked: rs.locked,
      micOn: rs.micOn,
      guest: rs.occupantUid
        ? {
            id: `seat-${rs.seatIndex}-${rs.occupantUid}`,
            uid: rs.occupantUid,
            name: rs.occupantName || (rs.isHost ? effectiveName : 'Guest'),
            userId: rs.occupantPublicId || getMeeiPublicId(rs.occupantUid),
            idLevel: rs.isHost ? 'Host' : 'Seat',
            avatar: rs.occupantAvatar || '',
            muted: !rs.micOn || Boolean(moderatedUsers[rs.occupantUid]?.muted),
          }
        : null,
    }));
  }, [
    remoteSeats,
    localSeatsFallback,
    roomHostUid,
    activeRoom?.hostName,
    activeRoom?.hostPublicId,
    activeRoom?.hostAvatar,
    effectiveName,
    effectiveMeeiId,
    effectiveAvatar,
    moderatedUsers,
  ]);

  const allViewers: StudioPersonProfile[] = useMemo(() => {
    return livePresence.map((p) => {
      const mod = moderatedUsers[p.uid] || {};
      return {
        id: p.uid,
        uid: p.uid,
        name: p.displayName,
        userId: p.publicId,
        idLevel: p.role === 'host' ? 'Host' : 'Live',
        avatar: p.avatar || '',
        muted: Boolean(mod.muted),
        blocked: Boolean(mod.blocked),
        admin: p.role === 'host' || Boolean(mod.admin),
      };
    });
  }, [livePresence, moderatedUsers]);

  const viewersTotal = useMemo(() => {
    if (livePresence.length > 0) return livePresence.length;
    if (activeRoom?.viewerCount) return activeRoom.viewerCount;
    return isLiveRunning ? 1 : 0;
  }, [livePresence.length, activeRoom?.viewerCount, isLiveRunning]);

  const liveSessionBeans = useMemo(
    () => studioGiftEvents.reduce((sum, ev) => sum + Math.max(0, ev.beansEarned || 0), 0),
    [studioGiftEvents]
  );

  // Sync viewer count & gift pool periodically while broadcasting
  useEffect(() => {
    if (!isLiveRunning || !activeRoom?.roomId || !isHostOwner) return;
    const syncTimer = window.setInterval(() => {
      updateLiveRoomSession(activeRoom.roomId, {
        viewerCount: Math.max(1, livePresence.length),
        giftPool: liveSessionBeans,
      }).catch(() => {});
    }, 25000);
    return () => window.clearInterval(syncTimer);
  }, [isLiveRunning, activeRoom?.roomId, isHostOwner, livePresence.length, liveSessionBeans]);

  const combinedGiftEvents: RoomGiftEventRecord[] = useMemo(
    () => studioGiftEvents.map(toRoomGiftOverlayEvent),
    [studioGiftEvents]
  );

  const effectiveDiamonds = userWallet
    ? userWallet.diamondBalance
    : ensuredWallet
    ? ensuredWallet.diamondBalance
    : user
    ? STARTER_DIAMOND_ALLOCATION
    : 0;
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

  // Strict real live hosts only
  const pkCandidates = useMemo(() => {
    const liveOnes = publicLiveRooms
      .filter((r) => r.status === 'live' && !r.isPrivate && r.hostUid !== user?.uid)
      .map((r) => ({
        uid: r.hostUid,
        name: r.hostName,
        publicId: r.hostPublicId || getMeeiPublicId(r.hostUid),
        avatar: r.hostAvatar || '',
        isLiveNow: true,
        isRealRoom: true,
        roomId: r.roomId,
        roomTitle: r.title,
      }));
    const seen = new Set<string>();
    return liveOnes.filter((c) => {
      if (seen.has(c.uid)) return false;
      seen.add(c.uid);
      return true;
    });
  }, [publicLiveRooms, user?.uid]);

  const normalizePkDuration = (mins?: number): PkDurationOption => {
    if (mins === 3 || mins === 5 || mins === 10 || mins === 15) return mins;
    return 5;
  };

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
    setPkResultBanner(null);
    if (!isAlreadyInMulti) {
      setPkStartedAtMs(Date.now());
    }
    setPkParticipants((prev) => {
      if (targetMode === '1v1') {
        return prev.map((p) => {
          if (p.id === 'pk-l1') {
            return { ...p, uid: roomHostUid, name: activeRoom?.hostName || effectiveName, score: 0, joined: true };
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
          return { ...p, uid: roomHostUid, name: activeRoom?.hostName || effectiveName, score: isAlreadyInMulti ? p.score : 0, joined: true };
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

    if (activeRoom?.roomId && isHostOwner && user) {
      updateLiveRoomSession(activeRoom.roomId, {
        mode: targetMode === 'multi' ? 'multi_pk' : 'pk_1v1',
      }).catch(() => {});
    }
  };

  const handleCancelOutgoingPk = async (silent = false) => {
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
    if (!isLiveRunning || !activeRoom?.roomId) {
      onShowToast('Start a live room first before sending PK requests');
      return;
    }
    if (!user) {
      onShowToast('Sign in required to challenge live hosts');
      return;
    }
    if (outgoingWaitingPk) {
      onShowToast(`Waiting for ${outgoingWaitingPk.hostName} to accept — cancel first`);
      return;
    }
    if (candidate.uid === user.uid) {
      onShowToast('Cannot send PK request to yourself');
      return;
    }

    const effectiveSlotId = slotOverride ?? targetMultiSlotId;
    setSendingPkInvite(true);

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
        expirySec: Math.max(60, pkMinutes * 60),
        countryCode: OWN_COUNTRY_CODE,
        punishmentRule:
          targetMode === '1v1' && pk1v1Variant === 'punishment_pk'
            ? 'Winner selects fun on-stream challenge'
            : undefined,
      });
      handledPkInviteStatusRef.current[sent.inviteId] = 'pending';

      const now = Date.now();
      const waitingState: OutgoingWaitingPk = {
        inviteId: sent.inviteId,
        hostUid: candidate.uid,
        hostName: candidate.name,
        hostPublicId: candidate.publicId,
        hostAvatar: candidate.avatar,
        pkMode: targetMode,
        durationMin: pkMinutes,
        targetSlotId: effectiveSlotId,
        isRealRoom: Boolean(candidate.isRealRoom),
        createdAtMs: now,
        expiresAtMs: now + 35000,
      };
      setOutgoingWaitingPk(waitingState);
      setWaitingTickNow(now);
      setPkConnectOpen(false);
      onShowToast(
        `PK invite sent to ${candidate.name} (${pkMinutes}m) • Waiting for host accept...`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to send PK invite');
    } finally {
      setSendingPkInvite(false);
    }
  };

  const handleSendCustomPkInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    const rawTarget = pkTargetInput.trim();
    if (!rawTarget) {
      onShowToast('Enter live Creator MEEi ID or Firebase UID');
      return;
    }
    const matchedLive = pkCandidates.find(
      (c) => c.uid === rawTarget || c.publicId.toLowerCase() === rawTarget.toLowerCase()
    );
    if (!matchedLive && /^MEEI-/i.test(rawTarget)) {
      onShowToast('Select an active live host below or enter their exact Firebase UID');
      return;
    }
    const cleanName = pkTargetNameInput.trim() || matchedLive?.name || `Creator ${rawTarget.slice(-6)}`;
    await handleSendPkRequest(
      {
        uid: matchedLive?.uid || rawTarget,
        name: cleanName,
        publicId: matchedLive?.publicId || getMeeiPublicId(rawTarget),
        avatar: matchedLive?.avatar || '',
        isRealRoom: Boolean(matchedLive),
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
      onShowToast('Unable to accept PK invite');
      return;
    }
    setActivePkInviteId(inv.inviteId);
    setOutgoingWaitingPk(null);
    startPkBattleWithHost(
      {
        uid: inv.fromUid,
        name: inv.fromName,
        publicId: inv.fromPublicId || getMeeiPublicId(inv.fromUid),
        avatar: inv.fromAvatar || '',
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
    setPkResultBanner(null);
    setCurrentMode('Live');
    if (activeRoom?.roomId && isHostOwner && user) {
      updateLiveRoomSession(activeRoom.roomId, { mode: 'live' }).catch(() => {});
    }
    onShowToast('PK ended • Back to Solo Live');
  };

  // Sync outgoing PK invite acceptance, decline, and remote end
  useEffect(() => {
    if (!user?.uid) return;
    for (const inv of pkInvites) {
      const prevSeen = handledPkInviteStatusRef.current[inv.inviteId];
      if (prevSeen === inv.status) continue;
      handledPkInviteStatusRef.current[inv.inviteId] = inv.status;

      if (inv.fromUid === user.uid && inv.status === 'accepted') {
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
            avatar: '',
          },
          isMulti ? 'multi' : '1v1',
          dur,
          matchingSlot
        );
        onShowToast(`${inv.toName} accepted your PK request! Battle started!`);
      } else if (inv.fromUid === user.uid && inv.status === 'declined') {
        if (outgoingWaitingPk?.inviteId === inv.inviteId) {
          setOutgoingWaitingPk(null);
        }
        onShowToast(`${inv.toName} declined your PK request`);
      } else if (inv.inviteId === activePkInviteId && inv.status === 'ended') {
        setActivePkInviteId(null);
        setPkRunning(false);
        setCurrentMode('Live');
        if (activeRoom?.roomId && isHostOwner && user) {
          updateLiveRoomSession(activeRoom.roomId, { mode: 'live' }).catch(() => {});
        }
        onShowToast('Opponent ended PK • Back to Solo Live');
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkInvites, user?.uid, activePkInviteId]);

  // Waiting-for-accept countdown & 35s timeout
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

  const mergedPkEventsForScore = useMemo(() => {
    const byId = new Map<string, CreatorStudioRoomGiftEventRecord>();
    studioGiftEvents.forEach((e) => byId.set(e.eventId, e));
    pkGiftEvents.forEach((e) => byId.set(e.eventId, e));
    return Array.from(byId.values());
  }, [studioGiftEvents, pkGiftEvents]);

  const { leftScore, rightScore } = useMemo(
    () =>
      computePkScoresFromGiftEvents({
        events: mergedPkEventsForScore,
        pkInviteId: activePkInviteId,
        pkStartedAtMs,
        leftHostUids: visibleLeftHosts.map((h) => h.uid).filter(Boolean),
        rightHostUids: visibleRightHosts.map((h) => h.uid).filter(Boolean),
      }),
    [mergedPkEventsForScore, activePkInviteId, pkStartedAtMs, visibleLeftHosts, visibleRightHosts]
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
    el.autoplay = true;
    el.muted = true;
    el.defaultMuted = true;
    el.playsInline = true;
    el.setAttribute('autoplay', '');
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
    if (micMonitorStopRef.current) {
      try {
        micMonitorStopRef.current();
      } catch {
        // ignore audio monitor cleanup failure
      }
      micMonitorStopRef.current = null;
    }
    setMicLevel(0);
    setHasMicTrack(false);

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
      setCameraStatusMsg('Camera API unavailable • Tap Start Cam or check HTTPS');
      if (userInitiated) onShowToast('Camera unavailable • Studio Canvas active');
      return;
    }

    stopHardwareCamera(false);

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

    const audioConstraint: MediaTrackConstraints | boolean = {
      echoCancellation: true,
      noiseSuppression: true,
      autoGainControl: true,
    };

    // High-quality 1080p/30fps constraints with ideal-first ordering so desktop webcams & mobile WebViews start reliably
    const configs: MediaStreamConstraints[] = [];
    if (explicitDeviceId) {
      configs.push(
        {
          video: {
            deviceId: { exact: explicitDeviceId },
            width: { ideal: wIdeal },
            height: { ideal: hIdeal },
            frameRate: { ideal: 30, max: 60 },
          },
          audio: audioConstraint,
        },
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
    } else if (isSwitchRequest && candidateDeviceId) {
      configs.push(
        {
          video: {
            deviceId: { exact: candidateDeviceId },
            width: { ideal: wIdeal },
            height: { ideal: hIdeal },
            frameRate: { ideal: 30, max: 60 },
          },
          audio: audioConstraint,
        },
        {
          video: {
            deviceId: { exact: candidateDeviceId },
            width: { ideal: wIdeal },
            height: { ideal: hIdeal },
          },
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
          frameRate: { ideal: 30, max: 60 },
        },
        audio: audioConstraint,
      },
      {
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: wIdeal },
          height: { ideal: hIdeal },
          frameRate: { ideal: 30 },
        },
        audio: false,
      },
      {
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: audioConstraint,
      },
      {
        video: {
          facingMode: { ideal: targetFacing },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      },
      {
        video: { facingMode: targetFacing },
        audio: false,
      },
      {
        video: { width: { ideal: wIdeal }, height: { ideal: hIdeal } },
        audio: audioConstraint,
      },
      {
        video: { width: { ideal: wIdeal }, height: { ideal: hIdeal } },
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
        const audioTracks = stream.getAudioTracks();
        audioTracks.forEach((a) => {
          a.enabled = micActive;
        });
        setHasMicTrack(audioTracks.length > 0);
        if (audioTracks.length > 0) {
          micMonitorStopRef.current = startMicLevelMonitor(stream, (lvl) => {
            if (isMountedRef.current) setMicLevel(lvl);
          });
        } else {
          setMicLevel(0);
        }

        if (vTrack) {
          vTrack.enabled = hostCameraOn;
          vTrack.onended = () => {
            if (!isMountedRef.current || mediaStreamRef.current !== stream) return;
            setUsingHardwareCamera(false);
            setCameraStatusMsg('Camera disconnected • Tap Start Cam to reconnect');
          };

          // Boost to highest quality supported by hardware camera (1080p/30fps + continuous focus/exposure)
          if (typeof vTrack.applyConstraints === 'function') {
            const caps = (
              typeof vTrack.getCapabilities === 'function' ? vTrack.getCapabilities() : {}
            ) as Record<string, unknown>;
            const advancedOpts: Record<string, unknown> = {};
            if (Array.isArray(caps.focusMode) && caps.focusMode.includes('continuous')) {
              advancedOpts.focusMode = 'continuous';
            }
            if (Array.isArray(caps.exposureMode) && caps.exposureMode.includes('continuous')) {
              advancedOpts.exposureMode = 'continuous';
            }
            if (Array.isArray(caps.whiteBalanceMode) && caps.whiteBalanceMode.includes('continuous')) {
              advancedOpts.whiteBalanceMode = 'continuous';
            }
            vTrack
              .applyConstraints({
                width: { ideal: wIdeal },
                height: { ideal: hIdeal },
                frameRate: { ideal: 30 },
                ...(Object.keys(advancedOpts).length > 0
                  ? { advanced: [advancedOpts as MediaTrackConstraintSet] }
                  : {}),
              })
              .catch(() => {});
          }
        }

        const settings = vTrack?.getSettings?.();
        activeDeviceIdRef.current = settings?.deviceId || candidateDeviceId || null;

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
        window.setTimeout(() => {
          if (isMountedRef.current && mediaStreamRef.current === stream) {
            attachStreamToAllVideos(stream);
          }
        }, 180);

        const actualRes =
          settings?.width && settings?.height
            ? `${settings.width}×${settings.height}`
            : targetHd.toUpperCase();
        const lensLabel = resolvedFacing === 'user' ? 'Front' : 'Back';
        const camCountTag = camsAfter.length >= 2 ? ` · ${camsAfter.length} Lenses` : '';
        const micTag = audioTracks.length > 0 ? ' · Mic Live' : ' · No Mic';
        setCameraStatusMsg(
          `${lensLabel} Camera Live (${actualRes}${camCountTag}${micTag})`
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
            onShowToast(`${lensLabel} HD Camera Active (${actualRes})`);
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
        ? 'Camera permission needed • Tap Enable HD Camera'
        : 'Camera not ready • Tap Enable HD Camera to retry'
    );
    if (userInitiated) {
      onShowToast(
        denied
          ? 'Please allow Camera permission in App / Browser settings'
          : 'No hardware camera detected • Studio Canvas active'
      );
    }
  };

  const handleSelectCameraFacing = async (targetFacing: 'user' | 'environment') => {
    setFacingModePref(targetFacing);
    const cams = videoDevicesRef.current;
    const explicitId = pickCandidateDeviceId(cams, targetFacing, activeDeviceIdRef.current);
    await startOrRetryHardwareCamera(true, targetFacing, explicitId, undefined, true);
  };

  const handleFlipCamera = async () => {
    const nextFacing: 'user' | 'environment' =
      facingModePref === 'user' ? 'environment' : 'user';
    await handleSelectCameraFacing(nextFacing);
  };

  const handleToggleHostCamera = () => {
    const nextCam = !hostCameraOn;
    setHostCameraOn(nextCam);
    mediaStreamRef.current?.getVideoTracks?.().forEach((t) => {
      t.enabled = nextCam;
    });
    if (activeRoom?.roomId && isHostOwner && user) {
      updateLiveRoomSession(activeRoom.roomId, { cameraOn: nextCam }).catch(() => {});
    }
    onShowToast(nextCam ? 'Camera Resumed' : 'Camera Paused (Audio continues)');
  };

  // Sync live audio track mute state
  useEffect(() => {
    mediaStreamRef.current?.getAudioTracks?.().forEach((t) => {
      t.enabled = micActive;
    });
    if (isLiveRunning && activeRoom?.roomId && isHostOwner && user) {
      updateLiveRoomSession(activeRoom.roomId, { micOn: micActive }).catch(() => {});
    }
  }, [micActive, isLiveRunning, activeRoom?.roomId, isHostOwner, user]);

  // Lifecycle mount flag + cleanup
  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      cameraReqSeqRef.current += 1;
      if (comboClearTimerRef.current !== null) {
        window.clearTimeout(comboClearTimerRef.current);
      }
      stopHardwareCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Auto-start camera before Go Live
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

  // Auto-start camera when permission becomes granted or window regains focus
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

  // Re-attach video stream when switching screens or camera states
  useEffect(() => {
    if (usingHardwareCamera && mediaStreamRef.current) {
      attachStreamToAllVideos(mediaStreamRef.current);
      const t = window.setTimeout(() => {
        if (isMountedRef.current && mediaStreamRef.current) {
          attachStreamToAllVideos(mediaStreamRef.current);
        }
      }, 120);
      return () => window.clearTimeout(t);
    }
    return undefined;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [canAccessLive18Plus, isLiveRunning, currentMode, usingHardwareCamera, facingModePref, hostCameraOn]);

  // Continuous 0deg center-locked Canvas renderer (Pure White / Ice Blue Studio backdrop when hardware cam isn't connected)
  useEffect(() => {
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

        ctx.strokeStyle = 'rgba(246, 226, 122, 0.14)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(outW * 0.5, outH * 0.16);
        ctx.lineTo(outW * 0.5, outH * 0.84);
        ctx.moveTo(outW * 0.14, outH * 0.5);
        ctx.lineTo(outW * 0.86, outH * 0.5);
        ctx.stroke();

        ctx.fillStyle = 'rgba(246, 226, 122, 0.72)';
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          `MEEi STUDIO • ${hdProfile.toUpperCase()} • 0° CENTER LOCK`,
          outW * 0.5,
          outH * 0.56
        );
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
  }, [isLiveRunning, hdProfile, usingHardwareCamera, stabilizerLocked, filterKit.vignette]);

  // PK Countdown + Treasure Timer
  useEffect(() => {
    if (!isLiveRunning) return;
    const timer = window.setInterval(() => {
      setChestSecondsLeft((sec) => (sec > 0 ? sec - 1 : 59 * 60 + 59));
      if ((currentMode === 'Multi PK' || currentMode === '1V1 PK') && pkRunning) {
        setPkSecondsLeft((sec) => (sec > 0 ? sec - 1 : 0));
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [isLiveRunning, currentMode, pkRunning]);

  // Deterministic PK winner resolution when timer hits 00:00
  useEffect(() => {
    if (
      !isLiveRunning ||
      !pkRunning ||
      (currentMode !== '1V1 PK' && currentMode !== 'Multi PK') ||
      pkSecondsLeft > 0
    ) {
      return;
    }
    setPkRunning(false);
    const leftName = visibleLeftHosts[0]?.name || activeRoom?.hostName || effectiveName;
    const rightName = visibleRightHosts[0]?.name || 'Challenger';
    const result = determinePkWinner({ leftScore, rightScore, leftName, rightName });
    setPkResultBanner({
      outcome: result.outcome,
      winnerName: result.winnerName,
      leftScore,
      rightScore,
      marginBeans: result.marginBeans,
      punishmentRule:
        currentMode === '1V1 PK' && pk1v1Variant === 'punishment_pk'
          ? 'Winner chooses on-stream fun challenge!'
          : undefined,
    });
    onShowToast(
      result.outcome === 'draw'
        ? 'PK finished in a Draw!'
        : `PK Finished • ${result.winnerName} wins by ${result.marginBeans.toLocaleString()} Beans!`
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pkSecondsLeft, pkRunning, isLiveRunning, currentMode]);

  const computeFilterCss = () => {
    const b = (filterKit.bright / 100).toFixed(2);
    const c = (filterKit.contrast / 100).toFixed(2);
    const sat = Math.max(0.45, Math.min(1.65, 1 + filterKit.warm * 0.008)).toFixed(2);
    const sepia = filterKit.warm > 0 ? Math.min(0.42, filterKit.warm * 0.0065).toFixed(3) : '0';
    const hue = filterKit.warm < 0 ? `${filterKit.warm * 0.35}deg` : '0deg';
    const gray = filterKit.mono ? 'grayscale(0.88)' : 'grayscale(0)';
    return `${gray} brightness(${b}) contrast(${c}) saturate(${sat}) sepia(${sepia}) hue-rotate(${hue})`;
  };

  const lockedTransformCss = useMemo(() => {
    const mirrorX = !usingHardwareCamera && facingModePref === 'user' ? 1 : facingModePref === 'user' ? -1 : 1;
    const lockScale = stabilizerLocked ? 1.04 : 1.0;
    return `translate3d(0px, 0px, 0px) rotate(0deg) scale(${mirrorX * lockScale}, ${lockScale})`;
  }, [usingHardwareCamera, facingModePref, stabilizerLocked]);

  const applyFilterPreset = (presetId: string) => {
    const found = STUDIO_FILTER_PRESETS.find((p) => p.id === presetId) || STUDIO_FILTER_PRESETS[0];
    setActivePresetId(found.id);
    setFilterKit({ ...found });
    onShowToast(`Filter: ${found.name}`);
  };

  const handleGoLive = async () => {
    if (activeSaBlock) {
      onShowToast('Live broadcast suspended by SA Moderation.');
      return;
    }
    if (!user) {
      onShowToast('Sign in required to start live broadcast');
      return;
    }
    if (currentMode !== 'Audio Room' && !usingHardwareCamera && !cameraStarting) {
      void startOrRetryHardwareCamera(false);
    }
    setStartingLive(true);
    try {
      const privHash =
        currentMode === 'Private Room'
          ? await hashPrivateRoomCode(roomPasscode || '88812')
          : undefined;
      const created = await startLiveRoomSession({
        hostUid: user.uid,
        hostName: effectiveName,
        hostAvatar: effectiveAvatar,
        title: roomTopic.trim() || 'MEEi Live Session',
        category: currentMode,
        mode: mapModeToFirebaseMode(currentMode),
        isPrivate: currentMode === 'Private Room',
        privateCodeHash: privHash,
        cameraOn: currentMode !== 'Audio Room' && hostCameraOn,
        micOn: micActive,
        filterId: activePresetId,
        countryCode: OWN_COUNTRY_CODE,
      });

      if (currentMode === 'Audio Room' || currentMode === 'Private Room') {
        await initializeHostRoomSeats({
          roomId: created.roomId,
          hostUid: user.uid,
          hostName: effectiveName,
          hostAvatar: effectiveAvatar,
        }).catch(() => {});
      }

      setActiveRoom(created);
      onLiveStarted?.(created);
      setLiveStartedAt(Date.now());
      setOutgoingWaitingPk(null);
      setActivePkInviteId(null);
      setPkRunning(false);
      setPkResultBanner(null);
      setHasPrivateAccess(true);
      setThreeLinesOpen(false);
      setIsLiveRunning(true);
      onShowToast(`Live started · ${currentMode} • Tap PK anytime to challenge live hosts`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to start live room');
    } finally {
      setStartingLive(false);
    }
  };

  const handleEndLive = async () => {
    setSummaryModalOpen(false);
    setThreeLinesOpen(false);
    setGiftBoxOpen(false);
    setPkConnectOpen(false);
    setRequestsDrawerOpen(false);
    setOutgoingWaitingPk(null);
    setInspectedUser(null);
    setViewersModalOpen(false);
    setShareSheetOpen(false);
    setSelectedSeatIdx(null);
    setPkResultBanner(null);
    setGiftComboBanner(null);
    setSoloGuestProfile(null);
    setModeratedUsers({});

    if (activePkInviteId) {
      try {
        await respondPkInvite({ inviteId: activePkInviteId, status: 'ended' });
      } catch {
        // ignore cleanup error
      }
      setActivePkInviteId(null);
    }

    const rid = activeRoom?.roomId || watchingRoom?.roomId;
    if (rid && user?.uid) {
      await leaveRoomPresence(rid, user.uid).catch(() => {});
    }
    if (rid && user && activeRoom?.hostUid === user.uid) {
      try {
        await updateLiveRoomSession(rid, { status: 'ended' });
        onLiveEnded?.(rid);
      } catch {
        // non-blocking cleanup
      }
    }

    if (watchingRoom) {
      stopHardwareCamera(true);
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
    if (watchingRoom?.isPrivate && !hasPrivateAccess) {
      onShowToast('Unlock Private Room access before chatting');
      return;
    }
    setChatInput('');

    if (currentRoomId && user) {
      try {
        await sendLiveRoomMessage({
          roomId: currentRoomId,
          senderUid: user.uid,
          senderName: effectiveName,
          text: txt,
        });
      } catch {
        setChatItems((prev) => [
          ...prev.slice(-28),
          { id: `cm_${Date.now()}`, user: hostProfile, text: txt, kind: 'chat', level: 34 },
        ]);
      }
    } else {
      setChatItems((prev) => [
        ...prev.slice(-28),
        { id: `cm_${Date.now()}`, user: hostProfile, text: txt, kind: 'chat', level: 34 },
      ]);
    }
  };

  const triggerBigEmoji = (item: { id: string; emoji: string; label: string }) => {
    const id = Date.now() + Math.random();
    setBigBursts((prev) => [...prev.slice(-4), { id, glyph: item.emoji }]);
    window.setTimeout(() => {
      setBigBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1700);
    if (currentRoomId && user && !(watchingRoom?.isPrivate && !hasPrivateAccess)) {
      sendLiveRoomMessage({
        roomId: currentRoomId,
        senderUid: user.uid,
        senderName: effectiveName,
        text: `${item.emoji} ${item.label}`,
      }).catch(() => {});
    } else {
      setChatItems((prev) => [
        ...prev.slice(-28),
        { id: `be_${Date.now()}`, user: hostProfile, text: `${item.emoji} ${item.label}`, kind: 'chat', level: 34 },
      ]);
    }
    onShowToast(`Sent ${item.emoji} ${item.label}`);
  };

  const handleSendVirtualGift = async (gift: VirtualGiftRecord, qty: number) => {
    if (!user?.uid) {
      onShowToast('Sign in required to send virtual gifts');
      return;
    }
    if (!currentRoomId) {
      onShowToast('Start or join a live room before sending virtual gifts');
      return;
    }
    if (watchingRoom?.isPrivate && !hasPrivateAccess) {
      onShowToast('Host approval required before gifting in a Private Room');
      return;
    }

    const cleanQty = Math.max(1, Math.min(999, Math.round(qty || 1)));
    const totalCost = gift.diamondPrice * cleanQty;
    const hostName = activeRoom?.hostName || watchingRoom?.hostName || effectiveName;
    const isPkActive = currentMode === 'Multi PK' || currentMode === '1V1 PK';

    if (effectiveDiamonds < totalCost) {
      onShowToast('Not enough Diamonds for this gift.');
      setGiftBoxOpen(false);
      setDiamondShopOpen(true);
      return;
    }

    setSendingGift(true);
    try {
      const result = await sendCreatorStudioGiftTransaction({
        senderUid: user.uid,
        senderName: effectiveName,
        roomId: currentRoomId,
        gift,
        qty: cleanQty,
        pkInviteId: activePkInviteId,
        pkSide: isPkActive ? pkTargetSide : undefined,
      });

      setEnsuredWallet((prev) =>
        prev
          ? { ...prev, diamondBalance: result.nextDiamondBalance, updatedAtMs: Date.now() }
          : {
              uid: user.uid,
              diamondBalance: result.nextDiamondBalance,
              beansBalance: 0,
              updatedAtMs: Date.now(),
            }
      );

      if (comboClearTimerRef.current !== null) {
        window.clearTimeout(comboClearTimerRef.current);
      }
      setGiftComboBanner((prev) => ({
        key: Date.now(),
        senderName: effectiveName,
        giftName: result.event.giftName,
        thumbnailUrl: result.event.thumbnailUrl,
        qty: cleanQty,
        comboCount: prev && prev.giftName === result.event.giftName ? prev.comboCount + 1 : 1,
        beansEarned: result.event.beansEarned,
      }));
      comboClearTimerRef.current = window.setTimeout(() => {
        if (isMountedRef.current) setGiftComboBanner(null);
      }, 4500);

      setGiftBoxOpen(false);
      sendLiveRoomMessage({
        roomId: currentRoomId,
        senderUid: user.uid,
        senderName: effectiveName,
        text: `Sent 🎁 ${result.event.giftName} ×${cleanQty} (+${result.event.beansEarned.toLocaleString()} Beans)`,
        msgType: 'gift',
      }).catch(() => {});

      onShowToast(
        `Sent ${result.event.giftName} ×${cleanQty} → ${hostName}${
          isPkActive ? ` (${pkTargetSide === 'left' ? 'Left Team' : 'Right Team'})` : ''
        }`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to send virtual gift');
    } finally {
      setSendingGift(false);
    }
  };

  const applyModeration = async (action: 'Kickout' | 'Mute' | 'Block' | 'Make Admin') => {
    if (!inspectedUser) return;
    const targetUid = inspectedUser.uid;

    if (action === 'Kickout') {
      setModeratedUsers((prev) => ({
        ...prev,
        [targetUid]: { ...prev[targetUid], kicked: true },
      }));
      if (soloGuestProfile?.uid === targetUid) {
        setSoloGuestProfile(null);
      }
      if (currentRoomId && isHostOwner && remoteSeats) {
        const seatMatch = remoteSeats.find((rs) => rs.occupantUid === targetUid);
        if (seatMatch) {
          await vacateRoomSeatRemote({ roomId: currentRoomId, seat: seatMatch }).catch(() => {});
        }
      }
      setLocalSeatsFallback((prev) =>
        prev.map((s) => (s.guest?.uid === targetUid ? { ...s, guest: null } : s))
      );
      setInspectedUser(null);
      onShowToast(`${inspectedUser.name} removed from stage`);
      return;
    }

    const patchField =
      action === 'Mute' ? 'muted' : action === 'Block' ? 'blocked' : 'admin';
    const nextVal = !inspectedUser[patchField];

    setModeratedUsers((prev) => ({
      ...prev,
      [targetUid]: { ...prev[targetUid], [patchField]: nextVal },
    }));
    setInspectedUser((prev) => (prev ? { ...prev, [patchField]: nextVal } : null));

    if (action === 'Mute') {
      if (currentRoomId && isHostOwner && remoteSeats) {
        const seatMatch = remoteSeats.find((rs) => rs.occupantUid === targetUid);
        if (seatMatch) {
          await toggleRoomSeatMicRemote({
            roomId: currentRoomId,
            seat: seatMatch,
            micOn: !nextVal,
          }).catch(() => {});
        }
      }
      setPkParticipants((prev) =>
        prev.map((p) => (p.uid === targetUid ? { ...p, muted: nextVal } : p))
      );
    }
    onShowToast(`${inspectedUser.name} ${action}: ${nextVal ? 'ON' : 'OFF'}`);
  };

  const mergedComments = useMemo(() => {
    const remote = liveMessages.map((m) => ({
      id: m.id,
      user: {
        id: m.senderUid,
        uid: m.senderUid,
        name: m.senderName,
        userId: m.senderPublicId || getMeeiPublicId(m.senderUid),
        idLevel: 'Live',
        avatar: livePresence.find((p) => p.uid === m.senderUid)?.avatar || '',
      } as StudioPersonProfile,
      text: m.text,
      kind: (m.msgType === 'gift' ? 'gift' : m.msgType === 'system' ? 'join' : 'chat') as
        | 'chat'
        | 'join'
        | 'gift',
      level: 18,
    }));
    return [...chatItems, ...remote]
      .filter((c) => {
        const mod = moderatedUsers[c.user.uid];
        return !mod?.blocked && !mod?.kicked;
      })
      .filter((c) => {
        const k = c.kind || 'chat';
        if (chatFilterTab === 'chat') return k === 'chat';
        if (chatFilterTab === 'room') return k === 'join' || k === 'gift' || k === 'notice';
        return true;
      })
      .slice(-8);
  }, [chatItems, liveMessages, livePresence, moderatedUsers, chatFilterTab]);

  const topSupporters = useMemo(() => {
    const ranks = computeTopSupportersFromEvents(studioGiftEvents, 2);
    return ranks.map((r) => {
      const matched = livePresence.find((p) => p.uid === r.uid);
      const formatted =
        r.totalBeans >= 1000
          ? `${(r.totalBeans / 1000).toFixed(1)}K`
          : r.totalBeans.toLocaleString();
      return {
        viewer: {
          id: r.uid,
          uid: r.uid,
          name: r.name,
          userId: matched?.publicId || getMeeiPublicId(r.uid),
          idLevel: `${r.totalBeans.toLocaleString()} Beans`,
          avatar: matched?.avatar || '',
          muted: Boolean(moderatedUsers[r.uid]?.muted),
          blocked: Boolean(moderatedUsers[r.uid]?.blocked),
        } as StudioPersonProfile,
        scoreLabel: formatted,
      };
    });
  }, [studioGiftEvents, livePresence, moderatedUsers]);

  const pendingJoinRequests = useMemo(
    () => joinRequests.filter((r) => r.status === 'pending'),
    [joinRequests]
  );

  const handleToggleAllSeatsLock = async () => {
    const guestSlots = seatSlots.slice(0, seatTotal).filter((s) => !s.isHost);
    const lockTarget = guestSlots.some((s) => !s.locked);
    if (currentRoomId && isHostOwner && remoteSeats) {
      await Promise.all(
        remoteSeats
          .filter((rs) => !rs.isHost && rs.seatIndex < seatTotal)
          .map((rs) =>
            toggleRoomSeatLockRemote({ roomId: currentRoomId, seat: rs, locked: lockTarget }).catch(
              () => {}
            )
          )
      );
    } else {
      setLocalSeatsFallback((prev) =>
        prev.map((s) => (!s.isHost && s.index < seatTotal ? { ...s, locked: lockTarget } : s))
      );
    }
    onShowToast(lockTarget ? 'Guest seats locked' : 'Guest seats unlocked');
  };

  const handleJoinNextAvailableSeat = async () => {
    if (!user?.uid) {
      onShowToast('Sign in required to join a voice seat');
      return;
    }
    const freeIdx = seatSlots.findIndex(
      (s, i) => i < seatTotal && !s.isHost && !s.guest && !s.locked
    );
    if (freeIdx === -1) {
      onShowToast('No unlocked seats open');
      return;
    }
    if (currentRoomId && remoteSeats) {
      const targetRemote = remoteSeats.find((r) => r.seatIndex === freeIdx);
      if (targetRemote) {
        try {
          await claimRoomSeatRemote({
            roomId: currentRoomId,
            seat: targetRemote,
            uid: user.uid,
            displayName: effectiveName,
            avatar: effectiveAvatar,
          });
          onShowToast(`Joined Seat ${freeIdx + 1}`);
        } catch (err) {
          onShowToast(err instanceof Error ? err.message : 'Unable to join seat');
        }
        return;
      }
    }
    setLocalSeatsFallback((prev) =>
      prev.map((s) => (s.index === freeIdx ? { ...s, guest: hostProfile } : s))
    );
    onShowToast(`Joined Seat ${freeIdx + 1}`);
  };

  const handleRespondJoinRequest = async (
    req: LiveRoomJoinRequestRecord,
    decision: 'approved' | 'rejected'
  ) => {
    if (!currentRoomId || !user?.uid) return;
    try {
      await respondLiveRoomJoinRequest({
        roomId: currentRoomId,
        requestId: req.id,
        status: decision,
      });
      if (decision === 'approved') {
        if (req.requestKind === 'private_join') {
          await grantPrivateRoomAccess({
            roomId: currentRoomId,
            grantUid: req.requesterUid,
            grantedByHostUid: user.uid,
            displayName: req.requesterName,
          });
        } else if (req.requestKind === 'audio_seat' && remoteSeats) {
          const openSeat = remoteSeats.find(
            (rs) => !rs.isHost && rs.seatIndex < seatTotal && !rs.occupantUid && !rs.locked
          );
          if (openSeat) {
            await claimRoomSeatRemote({
              roomId: currentRoomId,
              seat: openSeat,
              uid: req.requesterUid,
              displayName: req.requesterName,
            });
          }
        } else if (req.requestKind === 'guest_live') {
          setSoloGuestProfile({
            id: req.requesterUid,
            uid: req.requesterUid,
            name: req.requesterName,
            userId: req.requesterPublicId || getMeeiPublicId(req.requesterUid),
            idLevel: 'Guest',
            avatar: livePresence.find((p) => p.uid === req.requesterUid)?.avatar || '',
          });
        }
      }
      onShowToast(
        decision === 'approved'
          ? `Approved ${req.requesterName}`
          : `Declined ${req.requesterName}`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update request');
    }
  };

  // Strict 18+ Safety Age Gate (Minimalist White & Gold Editorial)
  if (!canAccessLive18Plus) {
    return (
      <div className="cs-studio-root studio-outer-frame w-full h-full bg-[#FFFFFF] text-[#060606] flex flex-col items-center justify-center p-6 text-center space-y-5 sm:rounded-[38px]">
        <div className="w-16 h-16 rounded-3xl bg-[#F8F7F4] border border-[#D4AF37] flex items-center justify-center text-[#9A7214] shadow-sm">
          <Lock className="w-7 h-7" />
        </div>
        <div className="space-y-1.5 max-w-xs">
          <span className="px-2.5 py-0.5 rounded-full bg-[#F8F7F4] border border-[#D4AF37]/75 text-[9.5px] font-extrabold uppercase tracking-wider text-[#9A7214]">
            18+ STUDIO SAFETY GATE
          </span>
          <h2 className="text-lg font-extrabold text-[#060606] display-tight pt-1">
            {isPermanentlyUnder18
              ? 'Broadcasting Disabled (Under 18)'
              : 'Verify Age 18+ for Creator Studio'}
          </h2>
          <p className="text-xs font-medium text-[#5A5852] leading-relaxed">
            {isPermanentlyUnder18
              ? `Your account age (${userPrivacy?.verifiedAge}) is under 18. Creator Studio is disabled.`
              : 'MEEi Live, Multi PK, Audio & Private Rooms require confirmed age 18 or older.'}
          </p>
        </div>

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
              className="flex-1 h-11 rounded-xl border border-[#D4AF37] bg-[#F8F7F4] px-3.5 text-sm font-bold text-[#060606] focus:outline-none font-mono-tabular"
            />
            <button
              type="submit"
              className="cs-tactile h-11 px-5 rounded-xl bg-[#060606] hover:bg-[#1B1B1B] text-[#F6E27A] border border-[#D4AF37] text-xs font-extrabold cursor-pointer shadow-sm"
            >
              Confirm
            </button>
          </form>
        )}

        <button
          type="button"
          onClick={onClose}
          className="cs-tactile min-h-[44px] px-6 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] text-[#5A5852] text-xs font-extrabold cursor-pointer"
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

  const effectiveBeansBalance = userWallet
    ? userWallet.beansBalance
    : ensuredWallet
    ? ensuredWallet.beansBalance
    : 0;

  const preModeTag =
    currentMode === 'Live'
      ? `SOLO LIVE · HD ${hdProfile.toUpperCase()} CENTER LOCK`
      : currentMode === 'Multi PK'
      ? `${pkHostCount}-HOST BATTLE · FIRE & BIJLI`
      : currentMode === 'Audio Room'
      ? 'VOICE STAGE · WHITE SEAT LINES'
      : 'PRIVATE ROOM · PASSCODE & INVITE';

  const preModeHeading =
    currentMode === 'Live'
      ? 'MEEi Creator Live Studio'
      : currentMode === 'Multi PK'
      ? 'Multi PK Battle Arena'
      : currentMode === 'Audio Room'
      ? 'MEEi Audio Room'
      : 'MEEi Private Room';

  const preModeDesc =
    currentMode === 'Live'
      ? 'Upright 0° center HD camera • 18 Face Filters, PK Arena, Guest Live & EXP gifts'
      : currentMode === 'Multi PK'
      ? `Compact ${pkHostCount}-host frame • Top-center countdown • Live scores & comments below`
      : currentMode === 'Audio Room'
      ? 'Seats above comments • Lock/unlock & seat count • Join seat & EXP gifts'
      : 'Custom room passcode & invite link • Seat controls, mic/mute/kickout & EXP gifts';

  const hostDisplayName = activeRoom?.hostName || effectiveName;
  const hostDisplayAvatar = activeRoom?.hostAvatar || effectiveAvatar;
  const hostDisplayPublicId = activeRoom?.hostPublicId || effectiveMeeiId;

  const pairedMultiRows = Array.from(
    { length: Math.max(visibleLeftHosts.length, visibleRightHosts.length) },
    (_, idx) => ({ left: visibleLeftHosts[idx], right: visibleRightHosts[idx] })
  ).flatMap(({ left, right }) => [left, right].filter(Boolean) as PkParticipant[]);

  return (
    <div className="cs-studio-root studio-outer-frame relative w-full h-full flex flex-col bg-[#FFFFFF] text-[#060606] overflow-hidden select-none sm:rounded-[38px]">
      {/* Big-Screen Virtual Gift Playback Overlay */}
      <CreatorStudioGiftOverlay events={combinedGiftEvents} />

      {/* Big Animated Emoji Burst Overlay (visible across Pre-Live, Live & open sheets) */}
      {bigBursts.length > 0 && (
        <div className="pointer-events-none absolute inset-x-0 bottom-24 flex flex-col items-center justify-end z-50">
          {bigBursts.map((b) => (
            <div key={b.id} className="big-emoji-burst text-5xl leading-none drop-shadow-lg">
              {b.glyph}
            </div>
          ))}
        </div>
      )}

      {/* ===================================================================
           (1) PRE-LIVE STUDIO SCREEN (Minimalist White & Gold Editorial)
           =================================================================== */}
      {!isLiveRunning ? (
        <section className="locked-stage-box flex-1 w-full h-full bg-[#0B0B0F] flex flex-col justify-between">
          {/* Locked Upright 0deg Camera / Studio HD Canvas */}
          {currentMode !== 'Audio Room' ? (
            <>
              <video
                ref={preVideoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`locked-camera-surface z-0 ${
                  usingHardwareCamera ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
              <canvas
                ref={preCanvasRef}
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`locked-camera-surface z-0 ${
                  usingHardwareCamera ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#060606]/92 via-black/15 to-[#060606]/72 pointer-events-none z-10" />
            </>
          ) : (
            <div className="absolute inset-0 bg-gradient-to-b from-[#171511] via-[#0E0E12] to-[#060606] z-0 flex flex-col items-center justify-center p-4">
              <div
                className={`w-20 h-20 rounded-full avatar-gold-ring shadow-lg ${
                  micActive && micLevel > 10 ? 'cs-speak-ring' : ''
                }`}
              >
                <StudioAvatar
                  src={effectiveAvatar}
                  alt={effectiveName}
                  fallbackLabel={effectiveName}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              <p className="mt-2.5 text-sm font-extrabold text-white display-tight">{effectiveName}</p>
              <p className="text-[11px] font-bold text-[#F6E27A]">
                Audio Stage Ready · {seatTotal} Voice Seats
              </p>
            </div>
          )}

          {/* Locked Center Framing Guide & 1-Tap HD Camera Activation */}
          {stabilizerLocked && currentMode !== 'Audio Room' && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-10">
              <div className="w-40 h-52 rounded-3xl border border-[#F6E27A]/30 relative">
                <span className="w-3 h-3 border-t-2 border-l-2 border-[#F6E27A]/80 absolute top-0 left-0 rounded-tl-sm" />
                <span className="w-3 h-3 border-t-2 border-r-2 border-[#F6E27A]/80 absolute top-0 right-0 rounded-tr-sm" />
                <span className="w-3 h-3 border-b-2 border-l-2 border-[#F6E27A]/80 absolute bottom-0 left-0 rounded-bl-sm" />
                <span className="w-3 h-3 border-b-2 border-r-2 border-[#F6E27A]/80 absolute bottom-0 right-0 rounded-br-sm" />
              </div>
            </div>
          )}

          {currentMode !== 'Audio Room' && !usingHardwareCamera && !cameraStarting && (
            <div className="pointer-events-none absolute inset-0 flex items-center justify-center z-20">
              <button
                type="button"
                onClick={() => startOrRetryHardwareCamera(true)}
                className="pointer-events-auto cs-tactile px-4 py-2.5 rounded-full bg-[#F6E27A] hover:bg-[#FBE98E] text-[#060606] border border-[#D4AF37] text-xs font-extrabold flex items-center gap-2 shadow-2xl cursor-pointer"
              >
                <Camera className="w-4 h-4" />
                <span>{cameraPermissionDenied ? 'Allow HD Camera' : 'Enable HD Camera'}</span>
              </button>
            </div>
          )}

          {/* Top Bar: Back + HD Quality + Camera Controls + 4 Mode Switcher Tabs */}
          <div className="relative z-20 px-3.5 pt-3.5 pt-safe space-y-2">
            <div className="flex items-center justify-between gap-1.5 flex-wrap">
              <div className="flex items-center gap-1.5 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    stopHardwareCamera();
                    onClose();
                  }}
                  aria-label="Back to App"
                  className="cs-tactile w-8 h-8 rounded-full bg-[#0E0E12]/88 hover:bg-[#171720] backdrop-blur-md border border-[#F6E27A]/45 text-white flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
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
                  className="cs-tactile px-2.5 py-1 rounded-full bg-[#0E0E12]/88 hover:bg-[#171720] backdrop-blur-md border border-[#F6E27A]/55 text-[10px] font-mono-tabular font-extrabold text-[#F6E27A] flex items-center gap-1.5 transition cursor-pointer"
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      usingHardwareCamera ? 'bg-emerald-400' : 'bg-[#F6E27A]'
                    }`}
                  />
                  <span>HD {hdProfile.toUpperCase()}</span>
                  <span className="text-white/40">•</span>
                  <span>{stabilizerLocked ? '0° LOCKED' : '0° OPEN'}</span>
                </button>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {currentMode !== 'Audio Room' && (
                  <>
                    <button
                      type="button"
                      onClick={() => startOrRetryHardwareCamera(true)}
                      className="cs-tactile px-2.5 py-1 rounded-full bg-[#F6E27A] hover:bg-[#FBE98E] text-[#060606] text-[10px] font-extrabold flex items-center gap-1 transition shadow cursor-pointer"
                    >
                      <Video className="w-3 h-3" />
                      <span>{cameraStarting ? 'Starting...' : 'Enable / Retry Camera'}</span>
                    </button>

                    <div className="flex items-center rounded-full bg-[#0E0E12]/88 border border-white/20 p-0.5">
                      <button
                        type="button"
                        onClick={() => handleSelectCameraFacing('user')}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold transition cursor-pointer ${
                          facingModePref === 'user'
                            ? 'bg-[#F6E27A] text-[#060606]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        Front
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSelectCameraFacing('environment')}
                        className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold transition cursor-pointer ${
                          facingModePref === 'environment'
                            ? 'bg-[#F6E27A] text-[#060606]'
                            : 'text-white/80 hover:text-white'
                        }`}
                      >
                        Back
                      </button>
                    </div>
                  </>
                )}

                {isAdmin && onOpenAdminPanel && (
                  <button
                    type="button"
                    onClick={() => onOpenAdminPanel('sa_hub')}
                    className="cs-tactile px-2 py-1 rounded-full bg-[#0E0E12]/88 border border-[#D4AF37] text-[#F6E27A] text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer"
                  >
                    <Shield className="w-3 h-3" />
                    <span>SA</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => setThreeLinesOpen(true)}
                  aria-label="Open Face Filters & Studio Menu"
                  className="cs-tactile w-7 h-7 rounded-full bg-[#0E0E12]/88 border border-[#F6E27A]/45 text-[#F6E27A] flex items-center justify-center cursor-pointer"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            {/* Camera, Network & Mic Telemetry Strip */}
            <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0E0E12]/82 backdrop-blur-md border border-white/15 px-2.5 py-1">
              <span className="text-[10px] font-semibold text-white/90 truncate">
                {cameraStatusMsg}
                {detectedLensCount >= 2 ? ' · Dual Lens' : ''}
              </span>
              <div className="flex items-center gap-2 shrink-0">
                <span
                  title={rtcDiagnostics.statusDetail}
                  className="px-1.5 py-0.5 rounded-full bg-white/10 text-[8.5px] font-mono-tabular font-bold text-white/80 flex items-center gap-1"
                >
                  <Wifi
                    className={`w-2.5 h-2.5 ${
                      networkTelemetry.effectiveType !== 'offline' &&
                      networkTelemetry.summary !== 'Offline'
                        ? 'text-emerald-400'
                        : 'text-rose-400'
                    }`}
                  />
                  <span>{networkTelemetry.summary}</span>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setStabilizerLocked((v) => {
                      onShowToast(!v ? 'Steady Lock ON (0° Upright)' : 'Steady Lock OFF');
                      return !v;
                    })
                  }
                  className="text-[9px] font-extrabold text-[#F6E27A] cursor-pointer"
                >
                  {stabilizerLocked ? 'Steady Lock: ON' : 'Steady Lock: OFF'}
                </button>
              </div>
            </div>

            {/* 4 Mode Selector Tabs (Live | Multi PK | Audio Room | Private Room) */}
            <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#0E0E12]/84 backdrop-blur-md border border-white/15">
              {(['Live', 'Multi PK', 'Audio Room', 'Private Room'] as StudioModeLabel[]).map(
                (mode) => {
                  const active = currentMode === mode || (mode === 'Multi PK' && currentMode === '1V1 PK');
                  return (
                    <button
                      key={mode}
                      type="button"
                      onClick={() => setCurrentMode(mode)}
                      className={`cs-tactile py-2 rounded-xl text-[11px] font-extrabold transition truncate cursor-pointer ${
                        active
                          ? 'bg-[#F6E27A] text-[#060606]'
                          : 'text-[#FFFDF7] hover:bg-white/10'
                      }`}
                    >
                      {mode}
                    </button>
                  );
                }
              )}
            </div>

            {/* Private Room Passcode & Seat Count Config */}
            {currentMode === 'Private Room' && (
              <div className="rounded-2xl bg-[#0E0E12]/86 backdrop-blur-md border border-[#F6E27A]/50 p-2.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                    PRIVATE ROOM PASSCODE
                  </span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => {
                        const prevSeat: SeatCountOption =
                          seatTotal === 12 ? 9 : seatTotal === 9 ? 6 : 6;
                        setSeatTotal(prevSeat);
                        onShowToast(`${prevSeat} Seats active`);
                      }}
                      className="px-2 py-0.5 rounded bg-white/15 text-white text-[9px] font-extrabold cursor-pointer"
                    >
                      -
                    </button>
                    <span className="text-[9px] font-mono-tabular font-bold text-[#F6E27A]">
                      {seatTotal} Seats
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextSeat: SeatCountOption =
                          seatTotal === 6 ? 9 : seatTotal === 9 ? 12 : 12;
                        setSeatTotal(nextSeat);
                        onShowToast(`${nextSeat} Seats active`);
                      }}
                      className="px-2 py-0.5 rounded bg-white/15 text-white text-[9px] font-extrabold cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-xl bg-white/10 border border-white/15 px-2.5 py-1.5">
                  <KeyRound className="w-3.5 h-3.5 text-[#F6E27A] shrink-0" />
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={5}
                    value={roomPasscode}
                    onChange={(e) => setRoomPasscode(e.target.value.replace(/\D/g, '').slice(0, 5))}
                    placeholder="Enter 5-digit passcode..."
                    className="flex-1 bg-transparent text-xs font-mono-tabular font-bold text-white placeholder-white/50 focus:outline-none min-w-0"
                  />
                  <span className="text-[9px] font-mono-tabular text-white/75 truncate">
                    meei.live/{roomPasscode || '88812'}
                  </span>
                </div>
              </div>
            )}

            {/* Multi PK Timer & Host Count Selector */}
            {currentMode === 'Multi PK' && (
              <div className="rounded-2xl bg-[#0E0E12]/86 backdrop-blur-md border border-[#F6E27A]/50 px-3 py-2 flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-1.5">
                  <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                    PK TIMER
                  </span>
                  {([5, 10, 15] as PkDurationOption[]).map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => {
                        setPkMinutes(mins);
                        setPkSecondsLeft(mins * 60);
                        onShowToast(`PK Timer: ${String(mins).padStart(2, '0')}:00`);
                      }}
                      className={`px-2 py-0.5 rounded-lg text-[10px] font-mono-tabular font-extrabold transition cursor-pointer ${
                        pkMinutes === mins
                          ? 'bg-[#F6E27A] text-[#060606]'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {String(mins).padStart(2, '0')}:00
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {([4, 6] as MultiPkHostCount[]).map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setPkHostCount(c)}
                      className={`px-2 py-0.5 rounded-lg text-[9.5px] font-extrabold transition cursor-pointer ${
                        pkHostCount === c
                          ? 'bg-[#F6E27A] text-[#060606]'
                          : 'bg-white/10 text-white'
                      }`}
                    >
                      {c} Hosts
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Audio Room Quick Seats Count Strip */}
            {currentMode === 'Audio Room' && (
              <div className="rounded-2xl bg-[#0E0E12]/86 backdrop-blur-md border border-[#F6E27A]/50 px-3 py-2 flex items-center justify-between gap-2">
                <span className="text-[9px] font-extrabold uppercase tracking-wider text-[#F6E27A]">
                  VOICE SEATS
                </span>
                <div className="flex items-center gap-1.5">
                  {([6, 9, 12] as SeatCountOption[]).map((sz) => (
                    <button
                      key={sz}
                      type="button"
                      onClick={() => {
                        setSeatTotal(sz);
                        onShowToast(`${sz} Seats selected`);
                      }}
                      className={`px-2.5 py-0.5 rounded-lg text-[10px] font-mono-tabular font-extrabold cursor-pointer ${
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
            )}
          </div>

          {/* Lower Studio Info + Editable Stream Title + 4x2 Translucent Icons Above Go Live */}
          <div className="relative z-20 px-4 pb-5 pb-safe pt-3 space-y-2.5">
            <div className="space-y-0.5">
              <p className="text-[11px] font-extrabold uppercase tracking-[0.16em] text-[#F6E27A]">
                {preModeTag}
              </p>
              <h1 className="text-xl font-extrabold text-white/95 display-tight leading-tight">
                {preModeHeading}
              </h1>
              <p className="text-[11px] font-bold text-white/80 leading-snug">{preModeDesc}</p>
            </div>

            {/* Editable Room Title & Active Filter Badge */}
            <div className="flex items-center gap-2 rounded-2xl bg-white/[0.14] backdrop-blur-md border border-white/20 px-3 py-2">
              <Sparkles className="w-3.5 h-3.5 text-[#F6E27A] shrink-0" />
              <input
                type="text"
                value={roomTopic}
                onChange={(e) => setRoomTopic(e.target.value)}
                placeholder="Enter live room title..."
                className="flex-1 bg-transparent text-xs font-bold text-white placeholder-white/60 focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={() => setThreeLinesOpen(true)}
                className="px-2 py-0.5 rounded-full bg-white/15 text-[#F6E27A] text-[9px] font-extrabold shrink-0 cursor-pointer"
              >
                {filterKit.name}
              </button>
            </div>

            {/* 4x2 Grid of 8 Lightly Translucent Icon Buttons Directly Above Go Live */}
            <div className="grid grid-cols-4 gap-2">
              <button
                type="button"
                onClick={() => startOrRetryHardwareCamera(true)}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Video className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {usingHardwareCamera ? 'Cam Live' : 'Cam Retry'}
                </span>
              </button>

              <button
                type="button"
                onClick={handleFlipCamera}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <RotateCw className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {facingModePref === 'user' ? 'Camera Flip' : 'Rear Flip'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => setThreeLinesOpen(true)}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Wand2 className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  Face Filters
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setStabilizerLocked((v) => {
                    onShowToast(!v ? 'Steady Lock ON (0° Upright)' : 'Steady Lock OFF');
                    return !v;
                  })
                }
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Crosshair className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  Steady Lock
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentMode('Multi PK')}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Timer className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-mono-tabular font-bold truncate w-full text-center">
                  {String(pkMinutes).padStart(2, '0')}:00
                </span>
              </button>

              <button
                type="button"
                onClick={() => setCurrentMode('Audio Room')}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Users className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  Audio/Seats
                </span>
              </button>

              <button
                type="button"
                onClick={() => setShareSheetOpen(true)}
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                <Share2 className="w-3.5 h-3.5 text-[#F6E27A]" />
                <span className="text-[9px] font-bold truncate w-full text-center">
                  Share/Invite
                </span>
              </button>

              <button
                type="button"
                onClick={() =>
                  setMicActive((m) => {
                    onShowToast(!m ? 'Mic On' : 'Mic Muted');
                    return !m;
                  })
                }
                className="cs-tactile py-2 px-1.5 rounded-2xl bg-white/[0.14] hover:bg-white/[0.24] backdrop-blur-md border border-white/20 text-white flex flex-col items-center gap-1 transition cursor-pointer"
              >
                {micActive ? (
                  <Mic className="w-3.5 h-3.5 text-[#F6E27A]" />
                ) : (
                  <MicOff className="w-3.5 h-3.5 text-rose-400" />
                )}
                <span className="text-[9px] font-bold truncate w-full text-center">
                  {micActive ? 'Mic On' : 'Muted'}
                </span>
              </button>
            </div>

            {/* Prominent Gold Go Live CTA */}
            <button
              type="button"
              disabled={startingLive}
              onClick={handleGoLive}
              className="cs-tactile w-full py-3.5 rounded-2xl bg-[#F6E27A] hover:bg-[#FBE98E] text-[#060606] text-sm font-extrabold tracking-wide shadow-xl flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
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
           (2) ACTIVE LIVE STUDIO SCREEN (Minimalist White & Gold Editorial)
           =================================================================== */
        <section className="locked-stage-box flex-1 w-full h-full bg-[#0A0A0E] flex flex-col justify-between">
          {/* Full-Screen Solo Live Camera Layer With Thin Gold Rim (1.5px solid #D4AF37) */}
          {currentMode === 'Live' && (
            <div className="solo-thin-gold-rim locked-stage-box absolute inset-0 z-0 pointer-events-none">
              <video
                ref={soloVideoRef}
                autoPlay
                playsInline
                muted
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`locked-camera-surface ${
                  usingHardwareCamera ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              />
              <canvas
                ref={soloCanvasRef}
                style={{ transform: lockedTransformCss, filter: computeFilterCss() }}
                className={`locked-camera-surface ${
                  usingHardwareCamera ? 'opacity-0 pointer-events-none' : 'opacity-100'
                }`}
              />
              <div className="absolute inset-0 bg-gradient-to-b from-[#060606]/70 via-transparent to-[#060606]/85" />
            </div>
          )}

          {/* Active Live Top Bar: Host Gold Ring + ID | Supporters + Viewers + Trophy + Requests + X */}
          <header className="relative z-30 px-3 pt-3 pt-safe pb-1.5 flex items-center justify-between gap-1.5 bg-gradient-to-b from-[#060606]/90 via-[#060606]/55 to-transparent">
            <button
              type="button"
              onClick={() => {
                setManageModOpen(false);
                setInspectedUser(hostProfile);
              }}
              className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
            >
              <div
                className={`w-9 h-9 rounded-full avatar-gold-ring shrink-0 ${
                  micActive && micLevel > 12 ? 'cs-speak-ring' : ''
                }`}
              >
                <StudioAvatar
                  src={hostDisplayAvatar}
                  alt="Host Avatar"
                  fallbackLabel={hostDisplayName}
                  className="w-full h-full rounded-full object-cover bg-[#0E0E12]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#F6E27A] live-pulse-dot shrink-0" />
                  <p className="text-[11px] font-extrabold text-white truncate max-w-[92px]">
                    {hostDisplayName}
                  </p>
                </div>
                <p className="text-[9px] font-mono-tabular font-bold text-[#F6E27A] truncate">
                  ID: {hostDisplayPublicId}
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              {/* Supporter / Active Viewer Gold Rings */}
              {(topSupporters.length > 0 || allViewers.length > 0) && (
                <div className="flex items-center -space-x-1.5">
                  {(topSupporters.length > 0
                    ? topSupporters.map((s) => s.viewer)
                    : allViewers.slice(0, 3)
                  )
                    .slice(0, 3)
                    .map((v) => (
                      <button
                        key={v.id}
                        type="button"
                        onClick={() => {
                          setManageModOpen(false);
                          setInspectedUser(v);
                        }}
                        title={v.name}
                        className="w-6 h-6 rounded-full avatar-gold-ring shadow cursor-pointer"
                      >
                        <StudioAvatar
                          src={v.avatar}
                          alt={v.name}
                          fallbackLabel={v.name}
                          className="w-full h-full rounded-full object-cover bg-[#0E0E12]"
                        />
                      </button>
                    ))}
                </div>
              )}

              {isHostOwner && (
                <button
                  type="button"
                  onClick={() => setRequestsDrawerOpen(true)}
                  aria-label="Join Requests & Room Access"
                  className="cs-tactile relative w-7 h-7 rounded-full bg-[#0E0E12]/90 border border-[#F6E27A]/55 text-[#F6E27A] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <Bell className="w-3.5 h-3.5" />
                  {pendingJoinRequests.length > 0 && (
                    <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-3.5 rounded-full bg-rose-600 text-white text-[8px] font-black flex items-center justify-center font-mono-tabular">
                      {pendingJoinRequests.length}
                    </span>
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={() => setHourRankModalOpen(true)}
                aria-label="Open Host Rank & Gift Ledger"
                className="cs-tactile w-7 h-7 rounded-full bg-[#0E0E12]/90 border border-[#F6E27A]/55 text-[#F6E27A] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Trophy className="w-3.5 h-3.5" />
              </button>

              {/* Total Viewers Button */}
              <button
                type="button"
                onClick={() => setViewersModalOpen(true)}
                aria-label="Open Viewers List"
                className="cs-tactile px-2 py-1 rounded-full bg-[#0E0E12]/90 hover:bg-[#1C1C24] border border-[#F6E27A]/55 text-white text-[10px] font-mono-tabular font-extrabold flex items-center gap-1 transition cursor-pointer"
              >
                <Eye className="w-3 h-3 text-[#F6E27A]" />
                <span>{viewersTotal.toLocaleString()}</span>
              </button>

              {isAdmin && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => onOpenAdminPanel('sa_hub')}
                  className="cs-tactile px-1.5 py-1 rounded-full bg-[#0E0E12]/90 border border-[#D4AF37] text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-0.5 cursor-pointer"
                  title="SA Admin Hub"
                >
                  <Shield className="w-2.5 h-2.5" />
                  <span>SA</span>
                </button>
              )}

              {/* End Live Crisp White 'X' Button */}
              <button
                type="button"
                onClick={() => setSummaryModalOpen(true)}
                aria-label="End Live Stream"
                className="cs-tactile w-7 h-7 rounded-full bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#060606] border border-[#D4AF37] flex items-center justify-center shadow transition cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </header>

          {/* Compact Editorial Sub-Header: Beans, Hardware Cam, Diamonds Timer & PK Arena CTA */}
          <div className="relative z-20 px-3 pt-0.5 pb-1 flex items-center justify-between gap-1.5 shrink-0">
            <div className="flex items-center gap-1 min-w-0 flex-wrap">
              <button
                type="button"
                onClick={() => setHourRankModalOpen(true)}
                className="cs-tactile px-2 py-0.5 rounded-full bg-[#0E0E12]/88 border border-[#D4AF37]/65 text-white text-[9.5px] font-extrabold flex items-center gap-1 font-mono-tabular cursor-pointer"
              >
                <Flame className="w-3 h-3 text-[#F6E27A]" />
                <span>{liveSessionBeans.toLocaleString()} Beans</span>
              </button>

              {!watchingRoom && currentMode !== 'Audio Room' && (
                <button
                  type="button"
                  onClick={() =>
                    usingHardwareCamera ? handleToggleHostCamera() : startOrRetryHardwareCamera(true)
                  }
                  className="cs-tactile px-2 py-0.5 rounded-full bg-[#0E0E12]/88 border border-white/25 text-white text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  {hostCameraOn && usingHardwareCamera ? (
                    <Video className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <VideoOff className="w-3 h-3 text-[#F6E27A]" />
                  )}
                  <span>
                    {!usingHardwareCamera ? 'Start Cam' : hostCameraOn ? 'Cam Live' : 'Cam Off'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setDiamondShopOpen(true)}
                className="cs-tactile px-2 py-0.5 rounded-full bg-[#0E0E12]/88 border border-[#D4AF37]/50 text-[#F6E27A] text-[9.5px] font-mono-tabular font-extrabold flex items-center gap-1 cursor-pointer"
                title="View Starter Diamond Balance"
              >
                <Gem className="w-3 h-3" />
                <span>
                  {String(Math.floor(chestSecondsLeft / 60)).padStart(2, '0')}:
                  {String(chestSecondsLeft % 60).padStart(2, '0')}
                </span>
              </button>
            </div>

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
                className="cs-tactile shrink-0 rounded-full bg-[#F6E27A] hover:bg-[#FBE98E] border border-[#D4AF37] px-2.5 py-1 text-[#060606] text-[9.5px] font-extrabold flex items-center gap-1 shadow cursor-pointer"
              >
                <Swords className="w-3 h-3" />
                <span>PK Arena</span>
              </button>
            )}
          </div>

          {/* Gift Combo Slide Banner (White & Gold Editorial) */}
          {giftComboBanner && (
            <div
              key={giftComboBanner.key}
              className="cs-gift-slide pointer-events-none relative z-30 mx-3 mb-1 self-start rounded-full bg-[#FFFFFF] border border-[#D4AF37] px-3 py-1 flex items-center gap-2 shadow-xl"
            >
              {giftComboBanner.thumbnailUrl ? (
                <img
                  src={giftComboBanner.thumbnailUrl}
                  alt={giftComboBanner.giftName}
                  className="w-7 h-7 rounded-full object-cover border border-[#D4AF37]"
                />
              ) : (
                <span className="w-7 h-7 rounded-full bg-[#060606] text-[#F6E27A] flex items-center justify-center text-xs font-black">
                  🎁
                </span>
              )}
              <div className="leading-tight pr-1">
                <p className="text-[10px] font-extrabold text-[#060606] truncate max-w-[140px]">
                  {giftComboBanner.senderName}
                </p>
                <p className="text-[9.5px] font-bold text-[#9A7214] truncate max-w-[150px]">
                  Sent {giftComboBanner.giftName} ×{giftComboBanner.qty}
                </p>
              </div>
              <span className="px-2 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] text-xs font-black italic font-mono-tabular">
                x{giftComboBanner.comboCount}
              </span>
            </div>
          )}

          {/* SA Stream Announcement Ticker */}
          {activeStreamTicker?.active && activeStreamTicker.text && (
            <div className="relative z-20 mx-3 mb-1 rounded-full bg-[#060606]/90 border border-[#D4AF37]/70 px-3 py-1 overflow-hidden shrink-0">
              <p className="meei-marquee-medium text-[10px] font-extrabold text-[#F6E27A]">
                📢 {activeStreamTicker.text}
              </p>
            </div>
          )}

          {/* Incoming 1V1 / Multi PK Request Card (White + Gold Editorial) */}
          {pendingIncomingPk && (
            <div className="cs-pop-card relative z-30 mx-3 mb-1.5 rounded-2xl bg-[#FFFFFF] border-2 border-[#D4AF37] px-3 py-2.5 flex items-center justify-between gap-2 shadow-xl shrink-0">
              <div className="min-w-0">
                <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#9A7214]">
                  {pendingIncomingPk.pkMode === 'multi_pk'
                    ? 'MULTI PK INVITE'
                    : '1V1 PK CHALLENGE'}
                </p>
                <p className="text-xs font-extrabold text-[#060606] truncate font-mono-tabular">
                  {pendingIncomingPk.fromName} · {pendingIncomingPk.durationMin}m
                </p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => handleDeclinePkInvite(pendingIncomingPk)}
                  className="cs-tactile min-h-[34px] px-3 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] text-[#5A5852] text-[11px] font-bold cursor-pointer"
                >
                  Decline
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptPkInvite(pendingIncomingPk)}
                  className="cs-tactile min-h-[34px] px-3.5 rounded-xl bg-[#060606] text-[#F6E27A] border border-[#D4AF37] text-[11px] font-extrabold cursor-pointer"
                >
                  Accept PK
                </button>
              </div>
            </div>
          )}

          {/* Outgoing PK Request Waiting Card (White + Gold Editorial) */}
          {outgoingWaitingPk && (
            <div className="cs-pop-card relative z-30 mx-3 mb-1.5 rounded-2xl bg-[#FFFFFF] border border-[#D4AF37] px-3 py-2 flex items-center justify-between gap-2 shadow-lg shrink-0">
              <div className="flex items-center gap-2.5 min-w-0">
                <StudioAvatar
                  src={outgoingWaitingPk.hostAvatar}
                  alt={outgoingWaitingPk.hostName}
                  fallbackLabel={outgoingWaitingPk.hostName}
                  className="w-9 h-9 rounded-full object-cover border-2 border-[#D4AF37] shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-[9.5px] font-extrabold uppercase tracking-wider text-[#9A7214] flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#D4AF37] animate-ping" />
                    <span className="font-mono-tabular">
                      WAITING · {outgoingWaitingPk.pkMode === 'multi' ? 'MULTI PK' : '1V1 PK'} (
                      {outgoingWaitingPk.durationMin}m)
                    </span>
                  </p>
                  <p className="text-xs font-extrabold text-[#060606] truncate font-mono-tabular">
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
                className="cs-tactile min-h-[34px] px-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-extrabold shrink-0 cursor-pointer"
              >
                Cancel
              </button>
            </div>
          )}

          {/* Private Room Access Lock Overlay for unapproved viewers */}
          {watchingRoom?.isPrivate && !hasPrivateAccess && (
            <div className="cs-pop-card relative z-30 mx-3 my-auto rounded-3xl bg-[#FFFFFF] border border-[#D4AF37] p-5 text-center space-y-3.5 shadow-2xl">
              <div className="w-12 h-12 rounded-2xl bg-[#F8F7F4] border border-[#D4AF37] text-[#9A7214] flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" />
              </div>
              <div className="space-y-1">
                <p className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#9A7214]">
                  PRIVATE ROOM ACCESS REQUIRED
                </p>
                <p className="text-xs font-semibold text-[#5A5852]">
                  Request approval from {watchingRoom.hostName || 'the host'} to unlock chat,
                  seats, and gifts.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={5}
                  value={privatePassInput}
                  onChange={(e) =>
                    setPrivatePassInput(e.target.value.replace(/\D/g, '').slice(0, 5))
                  }
                  placeholder="Optional room passcode..."
                  className="flex-1 h-11 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] px-3 text-xs font-bold text-[#060606] placeholder-[#5A5852]/60 focus:border-[#D4AF37] focus:outline-none min-w-0 font-mono-tabular"
                />
                <button
                  type="button"
                  disabled={requestingPrivateJoin}
                  onClick={async () => {
                    if (!user?.uid || !watchingRoom.roomId) return;
                    setRequestingPrivateJoin(true);
                    try {
                      if (privatePassInput.trim() && watchingRoom.privateCodeHash) {
                        const enteredHash = await hashPrivateRoomCode(privatePassInput.trim());
                        if (enteredHash !== watchingRoom.privateCodeHash) {
                          onShowToast('Passcode did not match • Sending access request to host...');
                        }
                      }
                      await sendLiveRoomJoinRequest({
                        roomId: watchingRoom.roomId,
                        requesterUid: user.uid,
                        requesterName: effectiveName,
                        requestKind: 'private_join',
                      });
                      onShowToast('Private Room access request sent to Host!');
                    } catch (err) {
                      onShowToast(
                        err instanceof Error ? err.message : 'Unable to send access request'
                      );
                    } finally {
                      setRequestingPrivateJoin(false);
                    }
                  }}
                  className="cs-tactile h-11 px-4 rounded-xl bg-[#060606] text-[#F6E27A] border border-[#D4AF37] text-xs font-extrabold shrink-0 cursor-pointer disabled:opacity-60"
                >
                  {requestingPrivateJoin ? 'Sending...' : 'Request Access'}
                </button>
              </div>
            </div>
          )}

          {/* Stage Area (Compact so Live Comments Remain Clearly Visible Below) */}
          <div className="relative z-10 flex-1 w-full flex flex-col justify-between overflow-hidden px-3 py-1">
            {/* SOLO LIVE OVERLAY */}
            {currentMode === 'Live' && (
              <div className="relative flex-1 w-full flex flex-col justify-between pointer-events-none">
                <div className="pointer-events-auto flex items-center justify-between gap-2 pt-0.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-2.5 py-0.5 rounded-full bg-[#060606]/78 text-[#F6E27A] border border-[#D4AF37]/50 text-[9px] font-mono-tabular font-extrabold uppercase flex items-center gap-1 shrink-0">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          usingHardwareCamera ? 'bg-emerald-400' : 'bg-[#F6E27A]'
                        }`}
                      />
                      <span>
                        HD {hdProfile.toUpperCase()} · {stabilizerLocked ? 'LOCKED' : 'OPEN'}
                      </span>
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-[#0E0E12]/72 text-white text-[9px] font-bold truncate">
                      {roomTopic || 'MEEi Live Session'}
                    </span>
                  </div>
                </div>

                {!hostCameraOn ? (
                  <div className="self-center my-auto px-4 py-2 rounded-full bg-[#0E0E12]/92 border border-[#D4AF37] text-[#F6E27A] text-xs font-extrabold flex items-center gap-2 shadow-lg">
                    <VideoOff className="w-4 h-4" />
                    <span>Camera Paused · Audio Live</span>
                  </div>
                ) : !usingHardwareCamera && !cameraStarting && !watchingRoom ? (
                  <button
                    type="button"
                    onClick={() => startOrRetryHardwareCamera(true)}
                    className="pointer-events-auto cs-tactile self-center my-auto px-4 py-2 rounded-full bg-[#F6E27A] hover:bg-[#FBE98E] border border-[#D4AF37] text-[#060606] text-xs font-extrabold flex items-center gap-2 shadow-xl cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    <span>{cameraPermissionDenied ? 'Allow HD Camera' : 'Enable HD Camera'}</span>
                  </button>
                ) : null}

                {soloGuestProfile && (
                  <button
                    type="button"
                    onClick={() => {
                      setManageModOpen(false);
                      setInspectedUser(soloGuestProfile);
                    }}
                    className="cs-tactile pointer-events-auto self-end my-auto w-24 rounded-2xl bg-[#0E0E12]/90 border border-[#F6E27A] p-1.5 shadow-xl text-left cursor-pointer"
                  >
                    <div className="locked-stage-box aspect-square rounded-xl bg-[#181822]">
                      <StudioAvatar
                        src={soloGuestProfile.avatar}
                        alt={soloGuestProfile.name}
                        fallbackLabel={soloGuestProfile.name}
                        className="locked-camera-surface"
                      />
                      <span className="absolute bottom-1 left-1 px-1 py-0.5 rounded bg-black/75 text-[#F6E27A] text-[7px] font-extrabold z-10">
                        GUEST
                      </span>
                    </div>
                    <p className="mt-1 text-[9px] font-extrabold text-white truncate">
                      {soloGuestProfile.name}
                    </p>
                  </button>
                )}
              </div>
            )}

            {/* ===============================================================
                 1V1 PK & MULTI PK STAGE (Compact Gold Frame + Top-Center Timer + Fire & Bijli + LEFT/RIGHT SCORE)
                 =============================================================== */}
            {(currentMode === '1V1 PK' || currentMode === 'Multi PK') && (
              <div className="w-full flex flex-col gap-1.5 shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1">
                    {currentMode === '1V1 PK' ? (
                      <span className="px-2 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold uppercase">
                        1V1{' '}
                        {pk1v1Variant === 'punishment_pk'
                          ? 'PUNISH'
                          : pk1v1Variant === 'official_1v1'
                          ? 'OFFICIAL'
                          : 'PK'}
                      </span>
                    ) : (
                      ([4, 6] as MultiPkHostCount[]).map((c) => (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            setPkHostCount(c);
                            onShowToast(`Multi PK grid: ${c} Hosts`);
                          }}
                          className={`px-2 py-0.5 rounded-full text-[9px] font-extrabold border cursor-pointer ${
                            pkHostCount === c
                              ? 'bg-[#F6E27A] text-[#060606] border-[#D4AF37]'
                              : 'bg-[#0E0E12]/88 text-white border-white/25'
                          }`}
                        >
                          {c} Hosts
                        </button>
                      ))
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={handleFlipCamera}
                      className="cs-tactile px-2 py-0.5 rounded-full bg-[#0E0E12]/88 border border-white/25 text-[#F6E27A] text-[9px] font-extrabold flex items-center gap-1 cursor-pointer"
                    >
                      <RotateCw className="w-2.5 h-2.5" />
                      <span>{facingModePref === 'user' ? 'Front' : 'Back'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setTargetMultiSlotId(undefined);
                        setPkConnectTab(currentMode === 'Multi PK' ? 'multi' : '1v1');
                        setPkConnectOpen(true);
                      }}
                      className="cs-tactile px-2 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold cursor-pointer"
                    >
                      + Invite
                    </button>
                    <button
                      type="button"
                      onClick={handleEndPkBattle}
                      className="cs-tactile px-2 py-0.5 rounded-full bg-rose-950/90 border border-rose-400/50 text-rose-200 text-[9px] font-extrabold cursor-pointer"
                    >
                      End PK
                    </button>
                  </div>
                </div>

                {/* PK Gold Rim Frame */}
                <div
                  className={`relative w-full rounded-2xl overflow-hidden border border-[#D4AF37] bg-[#0B0B10] grid grid-cols-2 gap-0.5 ${
                    currentMode === '1V1 PK'
                      ? 'h-[232px]'
                      : pkHostCount === 4
                      ? 'h-[242px] grid-rows-2'
                      : 'h-[252px] grid-rows-3'
                  }`}
                >
                  {/* Top-Center Running Countdown Timer & 05/10/15 Switch */}
                  <div className="pointer-events-auto absolute top-2 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1">
                    <div className="px-2.5 py-0.5 rounded-full bg-[#060606]/92 text-[#F6E27A] border border-[#D4AF37] flex items-center gap-1.5 shadow-lg">
                      <Zap className="w-3 h-3 text-amber-400 fill-amber-400" />
                      <span className="text-[11px] font-mono-tabular font-extrabold text-[#F6E27A]">
                        {mmStr}:{ssStr}
                      </span>
                      <button
                        type="button"
                        onClick={() => setPkRunning((r) => !r)}
                        aria-label="Play or Pause PK Timer"
                        className="w-4 h-4 rounded-full bg-[#F6E27A] text-[#060606] flex items-center justify-center cursor-pointer"
                      >
                        {pkRunning ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const opts: PkDurationOption[] = [5, 10, 15];
                          const next = opts[(opts.indexOf(pkMinutes) + 1) % opts.length];
                          setPkMinutes(next);
                          setPkSecondsLeft(next * 60);
                          onShowToast(`PK Timer: ${String(next).padStart(2, '0')}:00`);
                        }}
                        aria-label="Cycle 05 / 10 / 15 PK Duration"
                        className="px-1.5 h-4 rounded-full bg-white/15 hover:bg-white/25 text-[#F6E27A] text-[8px] font-mono-tabular font-extrabold cursor-pointer"
                      >
                        {String(pkMinutes).padStart(2, '0')}
                      </button>
                    </div>
                  </div>

                  {/* Fire & Bijli (Lightning) Animation Between Left and Right Sides */}
                  <div className="pointer-events-none absolute inset-y-0 left-1/2 -translate-x-1/2 w-7 z-20 flex flex-col items-center justify-center">
                    <div className="pk-fire-line w-2 h-full rounded-full" />
                    <svg
                      className="pk-bijli-icon absolute top-8 left-1/2 -translate-x-1/2 w-7 h-12"
                      viewBox="0 0 32 56"
                      fill="none"
                    >
                      <path
                        d="M18 2L5 29H15L11 54L27 24H16L18 2Z"
                        fill="#FFF7B2"
                        stroke="#38BDF8"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <svg
                      className="pk-bijli-icon absolute bottom-2 left-1/2 -translate-x-1/2 w-7 h-12"
                      style={{ animationDelay: '0.65s' }}
                      viewBox="0 0 32 56"
                      fill="none"
                    >
                      <path
                        d="M18 2L5 29H15L11 54L27 24H16L18 2Z"
                        fill="#F6E27A"
                        stroke="#FF6B00"
                        strokeWidth="2"
                        strokeLinejoin="round"
                      />
                    </svg>
                    <span className="pk-spark-rise absolute bottom-6 text-[11px]">🔥</span>
                    <span
                      className="pk-spark-rise absolute bottom-10 text-[11px]"
                      style={{ animationDelay: '0.55s' }}
                    >
                      ⚡
                    </span>
                  </div>

                  {/* Host Video / Avatar Cells */}
                  {pairedMultiRows.map((slot) => {
                    const isLeftCaptain = slot.id === 'pk-l1';
                    const followed = isUidFollowed(slot.uid);
                    return (
                      <div key={slot.id} className="locked-stage-box bg-[#14141B] h-full w-full">
                        {slot.joined ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setManageModOpen(false);
                                setInspectedUser({
                                  id: slot.id,
                                  uid: slot.uid,
                                  name: slot.name,
                                  userId: slot.userId,
                                  idLevel: slot.idLevel,
                                  avatar: slot.avatar,
                                  muted: slot.muted,
                                });
                              }}
                              className="absolute inset-0 w-full h-full cursor-pointer"
                            >
                              {isLeftCaptain && usingHardwareCamera ? (
                                <video
                                  ref={pkHostVideoRef}
                                  autoPlay
                                  playsInline
                                  muted
                                  style={{
                                    transform: lockedTransformCss,
                                    filter: computeFilterCss(),
                                  }}
                                  className="locked-camera-surface"
                                />
                              ) : (
                                <StudioAvatar
                                  src={slot.photo}
                                  alt={slot.name}
                                  fallbackLabel={slot.name}
                                  className="locked-camera-surface text-2xl"
                                />
                              )}
                            </button>
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#060606]/90 via-transparent to-black/25" />

                            {/* Corner Name & Follow Pill */}
                            <div className="absolute bottom-1.5 inset-x-1.5 z-10 flex items-center justify-between gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setManageModOpen(false);
                                  setInspectedUser({
                                    id: slot.id,
                                    uid: slot.uid,
                                    name: slot.name,
                                    userId: slot.userId,
                                    idLevel: slot.idLevel,
                                    avatar: slot.avatar,
                                    muted: slot.muted,
                                  });
                                }}
                                className="flex items-center gap-1 min-w-0 text-left cursor-pointer"
                              >
                                {slot.muted && <MicOff className="w-2.5 h-2.5 text-rose-400 shrink-0" />}
                                <span className="text-[9.5px] font-extrabold text-white truncate">
                                  {slot.name}
                                </span>
                              </button>

                              {!isLeftCaptain && slot.uid && (
                                <button
                                  type="button"
                                  onClick={() => handleFollowToggle(slot.uid, slot.name)}
                                  className={`px-1.5 py-0.5 rounded-full text-[8px] font-extrabold shrink-0 cursor-pointer ${
                                    followed
                                      ? 'bg-white/20 text-white'
                                      : 'bg-[#F6E27A] text-[#060606]'
                                  }`}
                                >
                                  {followed ? 'Following' : 'Follow'}
                                </button>
                              )}
                            </div>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setTargetMultiSlotId(slot.id);
                              setPkConnectTab(currentMode === 'Multi PK' ? 'multi' : '1v1');
                              setPkConnectOpen(true);
                            }}
                            className="w-full h-full bg-[#121218] hover:bg-[#191923] flex flex-col items-center justify-center gap-1 text-[#F6E27A] transition cursor-pointer"
                          >
                            <span className="w-7 h-7 rounded-full bg-[#060606] border border-[#D4AF37] flex items-center justify-center">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                            <span className="text-[9px] font-extrabold text-white/85">
                              {slot.slotLabel}
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* PK Split Bar */}
                <div className="w-full h-1.5 rounded-full overflow-hidden bg-[#181820] border border-[#D4AF37]/40 flex">
                  <div
                    style={{ width: `${leftSplitPct}%` }}
                    className="h-full bg-gradient-to-r from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] transition-all duration-300"
                  />
                  <div className="flex-1 h-full bg-gradient-to-r from-[#5A5852] to-[#2B2A28]" />
                </div>

                {/* PK Result Banner */}
                {pkResultBanner && (
                  <div className="cs-pop-card rounded-2xl bg-[#FFFFFF] border-2 border-[#D4AF37] px-3 py-2 flex items-center justify-between gap-2 shadow-xl">
                    <div className="min-w-0">
                      <p className="text-[10px] font-black uppercase tracking-wider text-[#9A7214]">
                        {pkResultBanner.outcome === 'draw'
                          ? 'PK DRAW'
                          : `VICTORY · ${pkResultBanner.winnerName}`}
                      </p>
                      <p className="text-[11px] text-[#060606] font-bold truncate font-mono-tabular">
                        {pkResultBanner.leftScore.toLocaleString()} vs{' '}
                        {pkResultBanner.rightScore.toLocaleString()} Beans
                        {pkResultBanner.punishmentRule ? ` · ${pkResultBanner.punishmentRule}` : ''}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPkResultBanner(null);
                        setPkSecondsLeft(pkMinutes * 60);
                        setPkStartedAtMs(Date.now());
                        setPkRunning(true);
                      }}
                      className="cs-tactile min-h-[32px] px-3 rounded-xl bg-[#060606] text-[#F6E27A] border border-[#D4AF37] text-[10.5px] font-extrabold shrink-0 cursor-pointer"
                    >
                      Rematch
                    </button>
                  </div>
                )}

                {/* Live Left & Right Team Scores */}
                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setPkTargetSide('left');
                      setGiftBoxOpen(true);
                    }}
                    className={`cs-tactile flex-1 px-3 py-1.5 rounded-xl bg-[#060606]/90 text-[#FFFDF7] border flex items-center justify-between gap-1.5 shadow cursor-pointer ${
                      pkTargetSide === 'left' ? 'border-[#F6E27A]' : 'border-[#D4AF37]/60'
                    }`}
                  >
                    <span className="text-[8.5px] font-extrabold uppercase text-[#F6E27A]">
                      LEFT SCORE
                    </span>
                    <span className="text-[11px] font-mono-tabular font-extrabold text-white">
                      {leftScore.toLocaleString()}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setPkTargetSide('right');
                      setGiftBoxOpen(true);
                    }}
                    className={`cs-tactile flex-1 px-3 py-1.5 rounded-xl bg-[#060606]/90 text-[#FFFDF7] border flex items-center justify-between gap-1.5 shadow cursor-pointer ${
                      pkTargetSide === 'right' ? 'border-[#F6E27A]' : 'border-[#D4AF37]/60'
                    }`}
                  >
                    <span className="text-[8.5px] font-extrabold uppercase text-[#F6E27A]">
                      RIGHT SCORE
                    </span>
                    <span className="text-[11px] font-mono-tabular font-extrabold text-white">
                      {rightScore.toLocaleString()}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* ===============================================================
                 AUDIO ROOM & PRIVATE ROOM STAGE (Thin Crisp White Lines Between Seats)
                 =============================================================== */}
            {isSeatMode && (
              <div className="w-full flex flex-col gap-1.5 pt-0.5 shrink-0">
                <div className="flex items-center justify-between gap-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="px-2 py-0.5 rounded-full bg-[#F6E27A] text-[#060606] text-[9px] font-extrabold uppercase shrink-0">
                      {currentMode === 'Private Room' ? 'PRIVATE ROOM' : 'AUDIO ROOM'}
                    </span>
                    {currentMode === 'Private Room' && (
                      <button
                        type="button"
                        onClick={() => setShareSheetOpen(true)}
                        className="cs-tactile px-2 py-0.5 rounded-full bg-[#0E0E12]/88 text-[#F6E27A] border border-[#D4AF37]/50 text-[9px] font-mono-tabular font-bold truncate cursor-pointer"
                      >
                        CODE: {roomPasscode || '88812'}
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        const prevSeat: SeatCountOption =
                          seatTotal === 12 ? 9 : seatTotal === 9 ? 6 : 6;
                        setSeatTotal(prevSeat);
                        onShowToast(`${prevSeat} Seats active`);
                      }}
                      aria-label="Decrease Seats"
                      className="w-6 h-6 rounded-lg bg-[#0E0E12]/85 border border-white/30 text-white text-[10px] font-extrabold flex items-center justify-center cursor-pointer"
                    >
                      -
                    </button>
                    <span className="px-1.5 py-0.5 rounded-lg bg-[#0E0E12]/85 text-[#F6E27A] text-[9px] font-mono-tabular font-extrabold">
                      {seatTotal} Seats
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        const nextSeat: SeatCountOption =
                          seatTotal === 6 ? 9 : seatTotal === 9 ? 12 : 12;
                        setSeatTotal(nextSeat);
                        onShowToast(`${nextSeat} Seats active`);
                      }}
                      aria-label="Increase Seats"
                      className="w-6 h-6 rounded-lg bg-[#0E0E12]/85 border border-white/30 text-white text-[10px] font-extrabold flex items-center justify-center cursor-pointer"
                    >
                      +
                    </button>
                  </div>
                </div>

                {/* Crisp White-Line Seat Grid */}
                <div className="white-line-seat-grid w-full rounded-2xl bg-[#0E0E12]/72 backdrop-blur-md grid grid-cols-3 overflow-hidden">
                  {seatSlots.slice(0, seatTotal).map((seat) => {
                    const isHostOn = seat.isHost && micActive && seat.micOn;
                    const guestMuted = Boolean(seat.guest?.muted || !seat.micOn);
                    return (
                      <button
                        key={seat.index}
                        type="button"
                        onClick={async () => {
                          if (seat.isHost) {
                            const nextHostMic = !seat.micOn;
                            if (currentRoomId && isHostOwner && remoteSeats?.[0]) {
                              await toggleRoomSeatMicRemote({
                                roomId: currentRoomId,
                                seat: remoteSeats[0],
                                micOn: nextHostMic,
                              }).catch(() => {});
                            } else {
                              setLocalSeatsFallback((prev) =>
                                prev.map((s) =>
                                  s.index === 0 ? { ...s, micOn: nextHostMic } : s
                                )
                              );
                            }
                            onShowToast(nextHostMic ? 'Host mic ON' : 'Host mic OFF');
                            return;
                          }
                          setSelectedSeatIdx(seat.index);
                        }}
                        className={`white-line-seat-cell px-1.5 flex flex-col items-center justify-center gap-1 hover:bg-white/10 transition cursor-pointer ${
                          seatTotal === 12 ? 'py-2 min-h-[60px]' : 'py-2.5 min-h-[72px]'
                        }`}
                      >
                        {seat.isHost ? (
                          <>
                            <div
                              className={`relative w-10 h-10 rounded-full avatar-gold-ring ${
                                isHostOn && micLevel > 12 ? 'cs-speak-ring' : ''
                              }`}
                            >
                              <StudioAvatar
                                src={hostDisplayAvatar}
                                alt="Host"
                                fallbackLabel={hostDisplayName}
                                className="w-full h-full rounded-full object-cover"
                              />
                              <span className="absolute -top-1 left-1/2 -translate-x-1/2 px-1 rounded-full bg-[#F6E27A] text-[#060606] text-[7px] font-black">
                                HOST
                              </span>
                              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#060606] border border-[#F6E27A] flex items-center justify-center">
                                {isHostOn ? (
                                  <Mic className="w-2.5 h-2.5 text-[#F6E27A]" />
                                ) : (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                )}
                              </span>
                            </div>
                            <span className="text-[9px] font-extrabold text-[#F6E27A] truncate w-full text-center">
                              {hostDisplayName.split(' ')[0]}
                            </span>
                          </>
                        ) : seat.guest ? (
                          <>
                            <div className="relative w-10 h-10 rounded-full avatar-gold-ring">
                              <StudioAvatar
                                src={seat.guest.avatar}
                                alt={seat.guest.name}
                                fallbackLabel={seat.guest.name}
                                className="w-full h-full rounded-full object-cover"
                              />
                              <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-[#060606] border border-white flex items-center justify-center">
                                {guestMuted ? (
                                  <MicOff className="w-2.5 h-2.5 text-rose-400" />
                                ) : (
                                  <Mic className="w-2.5 h-2.5 text-emerald-400" />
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
                            <div className="w-9 h-9 rounded-full bg-white/10 border border-white/40 flex items-center justify-center text-white">
                              <Lock className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[9px] font-bold text-white/75 truncate w-full text-center">
                              Locked
                            </span>
                          </>
                        ) : (
                          <>
                            <div className="w-9 h-9 rounded-full bg-white/10 border border-dashed border-white/70 flex items-center justify-center text-[#F6E27A]">
                              <Plus className="w-3.5 h-3.5" />
                            </div>
                            <span className="text-[9px] font-bold text-white/90 truncate w-full text-center">
                              + Seat
                            </span>
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Live Comments Stream (Frosted Obsidian & Gold Chips) */}
            <div className="relative z-20 mt-auto pt-1 flex flex-col gap-1 max-w-[90%]">
              <div className="flex items-center gap-1.5">
                <div className="self-start max-w-full rounded-full bg-[#0E0E12]/78 backdrop-blur-md border border-[#F6E27A]/35 px-2.5 py-0.5 flex items-center gap-1.5 min-w-0">
                  <Megaphone className="w-3 h-3 text-[#F6E27A] shrink-0" />
                  <span className="text-[10px] font-bold text-white/90 truncate">
                    {activeStreamTicker?.text || `${hostDisplayName}: ${roomTopic}`}
                  </span>
                </div>

                <div className="flex items-center rounded-full bg-[#0E0E12]/80 border border-white/15 p-0.5 shrink-0">
                  {(['all', 'room', 'chat'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setChatFilterTab(t)}
                      className={`px-1.5 py-0.5 rounded-full text-[8.5px] font-extrabold capitalize cursor-pointer ${
                        chatFilterTab === t ? 'bg-[#F6E27A] text-[#060606]' : 'text-white/70'
                      }`}
                    >
                      {t}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-col gap-1 max-h-24 overflow-y-auto no-scrollbar pt-0.5">
                {mergedComments.length === 0 ? (
                  <div className="frosted-comment-chip self-start px-2.5 py-1 rounded-xl text-[10.5px] font-semibold">
                    No {chatFilterTab} messages yet.
                  </div>
                ) : (
                  mergedComments.map((c) => (
                    <div
                      key={c.id}
                      className="frosted-comment-chip self-start max-w-full px-2.5 py-1 rounded-xl text-[11px] leading-snug"
                    >
                      {c.kind === 'notice' ? (
                        <span className="text-[#F6E27A] font-semibold">{c.text}</span>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setManageModOpen(false);
                              setInspectedUser(c.user);
                            }}
                            className="font-extrabold text-[#F6E27A] hover:underline mr-1 cursor-pointer"
                          >
                            {c.user.name}:
                          </button>
                          <span className="font-medium text-white break-words">{c.text}</span>
                        </>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>

          {/* Bottom Action Bar (Exact 5 Items: Write Comment | 3-Lines Menu | PK Icon | Guest Live Icon | Gift Box) */}
          <div className="relative z-30 px-3 pb-3 pb-safe pt-1.5 flex items-center gap-1.5 bg-gradient-to-t from-[#060606]/92 via-[#060606]/60 to-transparent shrink-0">
            <form
              onSubmit={handlePostComment}
              className="flex-1 flex items-center gap-1 rounded-full bg-[#0E0E12]/82 backdrop-blur-md border border-[#F6E27A]/35 px-2.5 py-1.5 min-w-0"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Write a comment..."
                className="flex-1 bg-transparent text-xs font-medium text-white placeholder-white/60 focus:outline-none min-w-0"
              />
              <button
                type="submit"
                aria-label="Send Comment"
                className="cs-tactile w-6 h-6 rounded-full bg-[#F6E27A] text-[#060606] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Send className="w-3 h-3" />
              </button>
            </form>

            <button
              type="button"
              onClick={() => {
                setGiftBoxOpen(false);
                setPkConnectOpen(false);
                setRequestsDrawerOpen(false);
                setThreeLinesOpen((v) => !v);
              }}
              aria-label="Open Studio Menu"
              className="cs-tactile w-9 h-9 rounded-full bg-[#0E0E12]/88 hover:bg-[#1A1A22] border border-[#F6E27A]/60 text-[#F6E27A] flex items-center justify-center shrink-0 transition cursor-pointer"
            >
              <Menu className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setThreeLinesOpen(false);
                setGiftBoxOpen(false);
                setRequestsDrawerOpen(false);
                setTargetMultiSlotId(undefined);
                setPkConnectTab(currentMode === 'Multi PK' ? 'multi' : '1v1');
                setPkConnectOpen(true);
              }}
              aria-label="Open PK Features"
              title="PK Battle"
              className={`cs-tactile w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
                currentMode === '1V1 PK' || currentMode === 'Multi PK'
                  ? 'bg-[#F6E27A] border-[#D4AF37] text-[#060606] shadow'
                  : 'bg-[#0E0E12]/88 hover:bg-[#1A1A22] border-[#F6E27A]/60 text-[#F6E27A]'
              }`}
            >
              <Swords className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={async () => {
                setThreeLinesOpen(false);
                setGiftBoxOpen(false);
                setPkConnectOpen(false);
                if (isHostOwner) {
                  setRequestsDrawerOpen((v) => !v);
                  return;
                }
                if (isSeatMode) {
                  await handleJoinNextAvailableSeat();
                  return;
                }
                if (!user?.uid || !currentRoomId) {
                  onShowToast('Sign in required for Guest Live');
                  return;
                }
                try {
                  await sendLiveRoomJoinRequest({
                    roomId: currentRoomId,
                    requesterUid: user.uid,
                    requesterName: effectiveName,
                    requestKind: 'guest_live',
                  });
                  onShowToast('Guest Live request sent to Host!');
                } catch (err) {
                  onShowToast(
                    err instanceof Error ? err.message : 'Unable to send Guest Live request'
                  );
                }
              }}
              aria-label="Open Guest Live"
              title="Guest Live"
              className={`cs-tactile relative w-9 h-9 rounded-full border flex items-center justify-center shrink-0 transition cursor-pointer ${
                soloGuestProfile
                  ? 'bg-[#F6E27A] border-[#D4AF37] text-[#060606]'
                  : 'bg-[#F8F7F4] hover:bg-[#FFFFFF] border-[#D4AF37]/80 text-[#060606]'
              }`}
            >
              <UserPlus className="w-4 h-4 text-[#9A7214]" />
              {isHostOwner && pendingJoinRequests.length > 0 && (
                <span className="absolute -top-1 -right-1 px-1 min-w-[14px] h-3.5 rounded-full bg-rose-600 text-white text-[8px] font-black flex items-center justify-center font-mono-tabular">
                  {pendingJoinRequests.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setThreeLinesOpen(false);
                setPkConnectOpen(false);
                setRequestsDrawerOpen(false);
                setGiftBoxOpen((v) => !v);
              }}
              aria-label="Open Gift Drawer"
              className="cs-tactile w-10 h-10 rounded-full bg-[#FFFFFF] hover:bg-[#F8F7F4] border border-[#D4AF37] text-lg flex items-center justify-center shrink-0 shadow-lg transition cursor-pointer"
            >
              <Gift className="w-4.5 h-4.5 text-[#9A7214]" />
            </button>
          </div>
        </section>
      )}

      {/* ===================================================================
           ISOLATED WHITE & GOLD EDITORIAL SHEETS & MODALS
           =================================================================== */}
      <StudioControlCenterSheet
        open={threeLinesOpen}
        onClose={() => setThreeLinesOpen(false)}
        activePresetId={activePresetId}
        filterKit={filterKit}
        onApplyPreset={applyFilterPreset}
        onResetKit={() => {
          setFacingModePref('user');
          setStabilizerLocked(true);
          applyFilterPreset('original');
        }}
        facingModePref={facingModePref}
        usingHardwareCamera={usingHardwareCamera}
        hostCameraOn={hostCameraOn}
        stabilizerLocked={stabilizerLocked}
        hdProfile={hdProfile}
        micActive={micActive}
        hasMicTrack={hasMicTrack}
        micLevel={micLevel}
        networkTelemetry={networkTelemetry}
        rtcDiagnostics={rtcDiagnostics}
        onRetryCamera={() => startOrRetryHardwareCamera(true)}
        onFlipCamera={handleFlipCamera}
        onToggleHostCamera={handleToggleHostCamera}
        onToggleSteadyLock={() =>
          setStabilizerLocked((v) => {
            onShowToast(!v ? 'Steady Lock ON (0° Upright)' : 'Steady Lock OFF');
            return !v;
          })
        }
        onToggleHdProfile={() => {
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
        onToggleMic={() =>
          setMicActive((m) => {
            onShowToast(!m ? 'Mic ON' : 'Mic Muted');
            return !m;
          })
        }
        onToggleAllSeatsLock={handleToggleAllSeatsLock}
        anySeatLocked={seatSlots.slice(0, seatTotal).some((s) => !s.isHost && s.locked)}
        isSeatMode={isSeatMode}
        onOpenShareSheet={() => setShareSheetOpen(true)}
        onOpenProfile={onOpenProfile}
        onAppendEmoji={(em) => setChatInput((prev) => `${prev}${em}`)}
        onTriggerBigEmoji={triggerBigEmoji}
      />

      <StudioViewersModal
        open={viewersModalOpen}
        onClose={() => setViewersModalOpen(false)}
        viewersTotal={viewersTotal}
        allViewers={allViewers}
        onInspectViewer={(v) => {
          setManageModOpen(false);
          setInspectedUser(v);
        }}
      />

      <StudioShareSheet
        open={shareSheetOpen}
        onClose={() => setShareSheetOpen(false)}
        currentMode={currentMode}
        roomPasscode={roomPasscode}
        onChangeRoomPasscode={setRoomPasscode}
        allViewers={allViewers}
        userUid={user?.uid}
        invitedUids={invitedUids}
        onToggleInviteUid={(uid, name) => {
          const invited = invitedUids.includes(uid);
          setInvitedUids((prev) => (invited ? prev.filter((id) => id !== uid) : [...prev, uid]));
          onShowToast(invited ? `Removed invite for ${name}` : `Invited ${name}`);
        }}
        onShowToast={onShowToast}
      />

      <StudioPkConnectModal
        open={pkConnectOpen}
        onClose={() => setPkConnectOpen(false)}
        pkConnectTab={pkConnectTab}
        onChangeTab={setPkConnectTab}
        pk1v1Variant={pk1v1Variant}
        onChange1v1Variant={setPk1v1Variant}
        pkHostCount={pkHostCount}
        onChangeHostCount={setPkHostCount}
        pkMinutes={pkMinutes}
        onChangeMinutes={setPkMinutes}
        pkTargetInput={pkTargetInput}
        onChangeTargetInput={setPkTargetInput}
        pkTargetNameInput={pkTargetNameInput}
        onChangeTargetNameInput={setPkTargetNameInput}
        onSubmitCustomInvite={handleSendCustomPkInvite}
        sendingPkInvite={sendingPkInvite}
        outgoingWaitingPk={outgoingWaitingPk}
        pkInvites={pkInvites}
        userUid={user?.uid}
        onAcceptInvite={handleAcceptPkInvite}
        onDeclineInvite={handleDeclinePkInvite}
        pkCandidates={pkCandidates}
        currentMode={currentMode}
        pkParticipants={pkParticipants}
        onSendPkRequest={handleSendPkRequest}
        pkRunning={pkRunning}
        leftScore={leftScore}
        rightScore={rightScore}
        onTogglePkRunning={() => setPkRunning((r) => !r)}
        onRematchPk={() => {
          setPkResultBanner(null);
          setPkSecondsLeft(pkMinutes * 60);
          setPkStartedAtMs(Date.now());
          setPkRunning(true);
          onShowToast('PK Rematch Started!');
        }}
        onEndPkBattle={handleEndPkBattle}
      />

      <StudioSeatControlsSheet
        selectedSeatIdx={selectedSeatIdx}
        seatSlots={seatSlots}
        remoteSeats={remoteSeats}
        currentRoomId={currentRoomId}
        isHostOwner={isHostOwner}
        userUid={user?.uid}
        effectiveName={effectiveName}
        effectiveAvatar={effectiveAvatar}
        hostProfile={hostProfile}
        onClose={() => setSelectedSeatIdx(null)}
        onMutateLocalSeat={setLocalSeatsFallback}
        onInspectUser={(u) => {
          setManageModOpen(false);
          setInspectedUser(u);
        }}
        onShowToast={onShowToast}
      />

      <StudioUserInspectSheet
        inspectedUser={inspectedUser}
        onClose={() => setInspectedUser(null)}
        manageModOpen={manageModOpen}
        onToggleManageMod={() => setManageModOpen((v) => !v)}
        onApplyModeration={applyModeration}
        isFollowed={Boolean(inspectedUser && isUidFollowed(inspectedUser.uid))}
        onToggleFollow={handleFollowToggle}
        onOpenProfile={onOpenProfile}
        directMsgInput={directMsgInput}
        onChangeDirectMsgInput={setDirectMsgInput}
        onSendDirectMsg={(e) => {
          e.preventDefault();
          if (!inspectedUser) return;
          const msg = directMsgInput.trim() || 'Hello!';
          setDirectMsgInput('');
          onSendDirectMessage?.(inspectedUser.name, inspectedUser.uid, msg);
          onShowToast(`Sent to ${inspectedUser.name}: "${msg}"`);
        }}
      />

      <StudioSummaryModal
        open={summaryModalOpen}
        onClose={() => setSummaryModalOpen(false)}
        elapsedFormatted={elapsedFormatted}
        viewersTotal={viewersTotal}
        currentMode={currentMode}
        liveSessionBeans={liveSessionBeans}
        onEndLive={handleEndLive}
      />

      <StudioHourRankModal
        open={hourRankModalOpen}
        onClose={() => setHourRankModalOpen(false)}
        giftLedgerTab={giftLedgerTab}
        onChangeLedgerTab={setGiftLedgerTab}
        studioGiftEvents={studioGiftEvents}
        sentGiftHistory={sentGiftHistory}
        receivedGiftHistory={receivedGiftHistory}
        hostName={hostDisplayName}
        hostAvatar={hostDisplayAvatar}
        liveSessionBeans={liveSessionBeans}
        pkCandidates={pkCandidates}
        publicLiveRooms={publicLiveRooms}
        onOpenGiftBox={() => setGiftBoxOpen(true)}
        onQuickPkLink={(host) => handleSendPkRequest(host, '1v1')}
      />

      <StudioRequestsDrawer
        open={requestsDrawerOpen}
        isHostOwner={isHostOwner}
        onClose={() => setRequestsDrawerOpen(false)}
        pendingJoinRequests={pendingJoinRequests}
        accessGrants={accessGrants}
        currentRoomId={currentRoomId}
        activeGuest={soloGuestProfile}
        allViewers={allViewers}
        hostUid={roomHostUid}
        isSeatMode={isSeatMode}
        onInviteGuestLive={(viewer) => {
          setSoloGuestProfile(viewer);
          onShowToast(`${viewer.name} invited to Guest Live`);
        }}
        onEndGuestLive={() => {
          setSoloGuestProfile(null);
          onShowToast('Guest Live ended');
        }}
        onRespondJoinRequest={handleRespondJoinRequest}
        onShowToast={onShowToast}
      />

      <CreatorStudioGiftSheet
        open={giftBoxOpen}
        onClose={() => setGiftBoxOpen(false)}
        gifts={virtualGifts}
        diamondBalance={effectiveDiamonds}
        beansBalance={effectiveBeansBalance}
        liveSessionBeans={liveSessionBeans}
        hostName={activeRoom?.hostName || watchingRoom?.hostName || effectiveName}
        pkSideLabel={
          currentMode === '1V1 PK' || currentMode === 'Multi PK'
            ? pkTargetSide === 'left'
              ? 'Home Team'
              : 'Challenger'
            : null
        }
        sending={sendingGift}
        isAdmin={isAdmin}
        onOpenAdminGifts={() => onOpenAdminPanel?.('gift_box')}
        onOpenTopUp={() => {
          setGiftBoxOpen(false);
          setDiamondShopOpen(true);
        }}
        onSendGift={handleSendVirtualGift}
      />

      <StudioDiamondShopModal
        open={diamondShopOpen}
        onClose={() => setDiamondShopOpen(false)}
        effectiveDiamonds={effectiveDiamonds}
      />
    </div>
  );
};
