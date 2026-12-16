import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Bell,
  Calendar,
  Camera,
  Check,
  ChevronRight,
  Clapperboard,
  Crown,
  FilePlus2,
  Film,
  Gamepad2,
  Globe,
  Home,
  LayoutGrid,
  MessageCircle,
  MoreHorizontal,
  Play,
  Plus,
  Minus,
  Radio,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Upload,
  User as UserIcon,
  UserCheck,
  UserPlus,
  Video,
  X,
  Copy,
  Megaphone,
  Palette,
  Settings,
  Lock,
} from 'lucide-react';
import {
  AppearanceMode,
  BlockedAccountRecord,
  CartItem,
  CreatorAppState,
  CreatorProfile,
  DevicePlatform,
  EditorialPost,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobPostingRecord,
  LegalPolicySection,
  MessageNotificationSettings,
  QuickHubItem,
  UserPostKind,
  UserPostRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftCategory,
  VirtualGiftRecord,
} from '../types/creator';
import {
  AVATAR_PRESETS,
  BANNER_PRESETS,
  GENERATED_IMAGES,
  MeeiThemeKey,
  THEME_PRESETS,
  resolveMeeiThemeKey,
} from '../data/defaults';
import {
  extractVideoThumbnailAndDuration,
  processUploadedImage,
} from '../utils/imageUpload';
import { copyTextWithFallback } from '../utils/clipboard';
import { calculateWithGst } from '../utils/pricing';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
  AdminBannerConfigRecord,
  CreatorStudioMode,
  CreatorVideoCallSlotId,
  DEFAULT_ADMIN_BANNER,
  DEFAULT_LEGAL_POLICIES,
  DEFAULT_SA_PRICING,
  ensureDirectThread,
  EXTRA_VIDEO_PACK_INR,
  getDefaultMessageNotificationPrefs,
  getDefaultUserPrivacySettings,
  getMeeiPublicId,
  isWithinCreatorVideoCallSlot,
  LiveRoomRecord,
  MONTHLY_FREE_VIP_VIDEO_SECONDS,
  MONTHLY_VIP_ID_CHANGE_LIMIT,
  normalizeCreatorVideoCallSlot,
  OpeningAdRecord,
  OWN_COUNTRY_CODE,
  PremiumApplicationRecord,
  SaMarqueeConfig,
  SaModerationRecord,
  SaPricingConfig,
  SaSvipGrantRecord,
  SaWalletCreditRecord,
  sendDirectMessage,
  subscribeToPublicLiveRooms,
  SVIP_COUNTRY_OPTIONS,
  SystemNotificationRecord,
  UserAdminRoleInfo,
  VipMemberPerksRecord,
} from '../firebase';
import {
  FeedPostItem,
  INITIAL_FEED_POSTS,
  INITIAL_LIVE_STREAMS,
  LiveStreamItem,
} from './AppTabsContent';
import { MeeiFeedView } from './MeeiFeedView';
import { MeeiSearchView } from './MeeiSearchView';
import { MeeiGamesHub } from './MeeiGamesHub';
import {
  ImBoxTab,
  LocalProfileMessageEntry,
  LocalSystemAlert,
  MeeiMessengerHub,
} from './MeeiMessengerHub';
import { MeeiCreatorStudio, StudioScreenId } from './MeeiCreatorStudio';
import { MeeiLiveView } from './MeeiLiveView';
import { CreatorCenterView } from './CreatorCenterView';
import { BoostablePostOption, BoostPostSheet } from './BoostPostSheet';
import { MeeiSettingsHub, SettingsSectionId } from './MeeiSettingsHub';
import { ResilientImage } from './ResilientImage';

export type ProfileMediaKind = 'reel' | 'long_video' | 'post';

export interface ProfileMediaItem {
  id: string;
  kind: ProfileMediaKind;
  title: string;
  caption: string;
  mediaUrl: string;
  posterUrl?: string;
  storagePath?: string;
  isVideo: boolean;
  duration?: string;
  views?: string;
  createdAtLabel: string;
  createdAtMs?: number;
  authorUid?: string;
  authorName?: string;
  authorAvatar?: string;
  authorPublicId?: string;
}

function formatRelativeTimeLabel(createdAtMs?: number): string {
  if (!createdAtMs) return 'Just now';
  const diffSec = Math.max(0, Math.floor((Date.now() - createdAtMs) / 1000));
  if (diffSec < 60) return 'Just now';
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  return `${Math.floor(diffSec / 86400)}d ago`;
}

const PROFILE_MEDIA_STORAGE_KEY = 'meei_profile_media_v1';

interface DevicePreviewFrameProps {
  state: CreatorAppState;
  platform: DevicePlatform;
  onChangePlatform: (platform: DevicePlatform) => void;
  cart: CartItem[];
  onAddToCart: (productId: string) => void;
  onUpdateCartQty: (productId: string, delta: number) => void;
  onCheckout: () => void;
  onShowToast: (msg: string) => void;
  user?: User | null;
  isAdmin?: boolean;
  adminBanner?: AdminBannerConfigRecord;
  onOpenAdminBanner?: () => void;
  userAdPromotions?: AdPromotionRecord[];
  approvedAdPromotions?: AdPromotionRecord[];
  onSubmitAdPromotion?: (params: {
    postId: string;
    postTitle: string;
    postMediaType: AdPostMediaType;
    postThumbnail?: string;
    scopeType: AdScopeType;
    countries: string[];
    cities: string[];
    ageMin: number;
    ageMax: number;
    genders: string[];
    startAtIso: string;
    endAtIso: string;
    baseInr?: number;
    gstInr?: number;
    budgetInr: number;
    estimatedReach: number;
  }) => Promise<AdPromotionRecord | null>;
  isSubscribed?: boolean;
  isSubscribing?: boolean;
  vipPerks?: VipMemberPerksRecord | null;
  onSubscribeVip?: (
    tier: 'monthly' | 'annual',
    priceUsd: number,
    basePriceUsd?: number,
    gstUsd?: number
  ) => void;
  onChangeSvipId?: (countryCode: string, customSlug: string) => Promise<boolean>;
  onBuyExtraVideoPack?: () => Promise<void>;
  onConsumeVideoSeconds?: (secondsUsed: number) => void;
  existingApplications?: PremiumApplicationRecord[];
  onSubmitPremiumApplication?: (
    category: string,
    note: string,
    videoCallSlot: CreatorVideoCallSlotId
  ) => Promise<PremiumApplicationRecord | null>;
  onUpdateCreatorVideoCallSlot?: (slot: CreatorVideoCallSlotId) => Promise<void> | void;
  onUpdateProfileMedia?: (updates: {
    bannerUrl?: string;
    avatarUrl?: string;
  }) => void;
  followedUids?: string[];
  onToggleFollow?: (targetUid: string, nextFollow: boolean) => void;
  systemNotifications?: SystemNotificationRecord[];
  localSystemAlerts?: LocalSystemAlert[];
  onMarkSystemRead?: (notifId: string) => void;
  localDirectMessages?: LocalProfileMessageEntry[];
  onSendProfileMessage?: (params: {
    text: string;
    isFollowingOwner: boolean;
    isVipSender: boolean;
  }) => void;
  onAcceptLocalRequest?: (entryId: string, alsoFollowBack?: boolean) => void;
  onDeclineLocalRequest?: (entryId: string) => void;
  isStandaloneMobile?: boolean;
  externalCartOpen?: boolean;
  onCloseExternalCart?: () => void;
  externalCenterOpen?: boolean;
  onCloseExternalCenter?: () => void;
  onOpenSvipPanel?: () => void;
  onOpenOpeningAds?: () => void;
  onOpenAdminPanel?: (
    tab?: 'sa_hub' | 'stealth_live' | 'gift_box' | 'ads_banners' | 'svip_queue' | 'wallet_center',
    giftCategory?: VirtualGiftCategory
  ) => void;
  virtualGifts?: VirtualGiftRecord[];
  userWallet?: UserWalletRecord;
  saMarquee?: SaMarqueeConfig;
  liveHouseMarquee?: SaMarqueeConfig;
  streamPopupMarquee?: SaMarqueeConfig;
  saPricing?: SaPricingConfig;
  saSvipGrants?: SaSvipGrantRecord[];
  saWalletCredits?: SaWalletCreditRecord[];
  saModerations?: SaModerationRecord[];
  userOpeningAds?: OpeningAdRecord[];
  roleInfo?: UserAdminRoleInfo;
  publicPreviewAsUser?: boolean;
  onChangeThemeKey?: (key: MeeiThemeKey) => void;
  viewedOpeningAdPublisher?: {
    ownerName: string;
    ownerUid: string;
    publicId?: string;
    adTitle: string;
  } | null;
  onClearViewedOpeningAdPublisher?: () => void;
  onPurchaseDiamonds?: (pack: {
    id: string;
    coins: number;
    label: string;
    baseInr: number;
    gstInr: number;
    totalInr: number;
  }) => Promise<void> | void;
  appearanceMode?: AppearanceMode;
  onChangeAppearanceMode?: (mode: AppearanceMode) => void;
  onSaveProfileDetails?: (updates: Partial<CreatorProfile>) => void;
  userPrivacy?: UserPrivacySettings;
  onUpdatePrivacy?: (next: UserPrivacySettings) => Promise<void> | void;
  onConfirmAge?: (ageYears: number) => Promise<void> | void;
  notificationPrefs?: MessageNotificationSettings;
  onSaveNotificationPrefs?: (next: MessageNotificationSettings) => Promise<void> | void;
  blockedAccounts?: BlockedAccountRecord[];
  onBlockAccount?: (params: {
    blockedUid: string;
    blockedName: string;
    blockedPublicId?: string;
    blockedAvatar?: string;
    reason?: string;
  }) => Promise<void> | void;
  onUnblockAccount?: (blockId: string) => Promise<void> | void;
  legalPolicies?: LegalPolicySection[];
  grievanceTickets?: GrievanceTicketRecord[];
  publishedJobs?: JobPostingRecord[];
  allAdminJobs?: JobPostingRecord[];
  userJobApplications?: JobApplicationRecord[];
  allAdminJobApplications?: JobApplicationRecord[];
  userPosts?: UserPostRecord[];
  onPublishUserPost?: (params: {
    postId: string;
    kind: UserPostKind;
    title: string;
    caption: string;
    file?: File | null;
    previewUrl: string;
    posterUrl?: string;
    isVideo: boolean;
    duration?: string;
  }) => Promise<UserPostRecord | null>;
  onToggleUserPostLike?: (postId: string, like: boolean) => Promise<void> | void;
  onDeleteUserPost?: (postId: string, storagePath?: string) => Promise<void> | void;
  onSignOut?: () => void;
}

type AppMainTab = 'feed' | 'search' | 'live' | 'games' | 'im' | 'profile';

type SheetState =
  | { type: 'none' }
  | { type: 'share' }
  | { type: 'editMedia'; focus: 'avatar' | 'banner' }
  | { type: 'createMenu'; mode: 'menu' | 'create_post'; initialKind?: ProfileMediaKind }
  | {
      type: 'userProfile';
      author: {
        uid: string;
        name: string;
        avatar: string;
        publicId: string;
        bio?: string;
      };
    }
  | { type: 'boostPost'; post: BoostablePostOption }
  | { type: 'category'; item: QuickHubItem }
  | { type: 'video' }
  | { type: 'mediaPlayer'; item: ProfileMediaItem }
  | { type: 'profileMessages'; tab: 'compose' | ImBoxTab }
  | { type: 'post'; post: EditorialPost }
  | { type: 'allPosts' }
  | { type: 'cart' }
  | { type: 'subscription' }
  | { type: 'legal'; title: string };

export const DevicePreviewFrame: React.FC<DevicePreviewFrameProps> = ({
  state,
  platform,
  onChangePlatform,
  cart,
  onAddToCart,
  onUpdateCartQty,
  onCheckout,
  onShowToast,
  user = null,
  isAdmin = false,
  adminBanner = DEFAULT_ADMIN_BANNER,
  onOpenAdminBanner,
  userAdPromotions = [],
  approvedAdPromotions = [],
  onSubmitAdPromotion,
  isSubscribed = false,
  isSubscribing = false,
  vipPerks = null,
  onSubscribeVip,
  onChangeSvipId,
  onBuyExtraVideoPack,
  onConsumeVideoSeconds,
  existingApplications = [],
  onSubmitPremiumApplication,
  onUpdateCreatorVideoCallSlot,
  onUpdateProfileMedia,
  followedUids = [],
  onToggleFollow,
  systemNotifications = [],
  localSystemAlerts = [],
  onMarkSystemRead,
  localDirectMessages = [],
  onSendProfileMessage,
  onAcceptLocalRequest,
  onDeclineLocalRequest,
  isStandaloneMobile = false,
  externalCartOpen = false,
  onCloseExternalCart,
  externalCenterOpen = false,
  onCloseExternalCenter,
  onOpenSvipPanel,
  onOpenOpeningAds,
  onOpenAdminPanel,
  virtualGifts = [],
  userWallet,
  saMarquee,
  liveHouseMarquee,
  streamPopupMarquee,
  saPricing = DEFAULT_SA_PRICING,
  saSvipGrants = [],
  saWalletCredits = [],
  saModerations = [],
  userOpeningAds = [],
  roleInfo,
  publicPreviewAsUser = false,
  onChangeThemeKey,
  viewedOpeningAdPublisher = null,
  onClearViewedOpeningAdPublisher,
  onPurchaseDiamonds,
  appearanceMode = 'system',
  onChangeAppearanceMode,
  onSaveProfileDetails,
  userPrivacy = getDefaultUserPrivacySettings(),
  onUpdatePrivacy,
  onConfirmAge,
  notificationPrefs = getDefaultMessageNotificationPrefs(),
  onSaveNotificationPrefs,
  blockedAccounts = [],
  onBlockAccount,
  onUnblockAccount,
  legalPolicies = DEFAULT_LEGAL_POLICIES,
  grievanceTickets = [],
  publishedJobs = [],
  allAdminJobs = [],
  userJobApplications = [],
  allAdminJobApplications = [],
  userPosts = [],
  onPublishUserPost,
  onToggleUserPostLike,
  onDeleteUserPost,
  onSignOut,
}) => {
  const [activeAppTab, setActiveAppTab] = useState<AppMainTab>('profile');
  const [sheet, setSheet] = useState<SheetState>({ type: 'none' });
  const [showCreatorCenter, setShowCreatorCenter] = useState(false);
  const [showSettingsHub, setShowSettingsHub] = useState<{
    open: boolean;
    initialSection?: SettingsSectionId;
  }>({ open: false, initialSection: 'menu' });
  const [liveAgeInput, setLiveAgeInput] = useState('18');
  const [savingAgeGate, setSavingAgeGate] = useState(false);
  const [profileScreenshotBlur, setProfileScreenshotBlur] = useState(false);
  const [studioOverlay, setStudioOverlay] = useState<{
    open: boolean;
    initialScreen: StudioScreenId;
    initialFlow?: 'prelive' | 'creator' | 'viewer';
    watchingRoom: LiveRoomRecord | null;
  }>({ open: false, initialScreen: 'live_setup', watchingRoom: null });
  const [suspendedStudio, setSuspendedStudio] = useState<{
    initialScreen: StudioScreenId;
    initialFlow?: 'prelive' | 'creator' | 'viewer';
    watchingRoom: LiveRoomRecord | null;
  } | null>(null);
  const [requestedGameType, setRequestedGameType] = useState<'ludo' | 'chess' | null>(null);
  const [initialMessengerPeer, setInitialMessengerPeer] = useState<{
    uid: string;
    displayName: string;
    photoURL?: string;
  } | null>(null);
  const [publicLiveRooms, setPublicLiveRooms] = useState<LiveRoomRecord[]>([]);
  const [selectedTier, setSelectedTier] = useState<'monthly' | 'annual'>('monthly');
  const [svipCountry, setSvipCountry] = useState<string>(OWN_COUNTRY_CODE);
  const [svipSlug, setSvipSlug] = useState<string>('');
  const [svipSaving, setSvipSaving] = useState(false);
  const [buyingVideoPack, setBuyingVideoPack] = useState(false);
  const [openDirectInboxTrigger, setOpenDirectInboxTrigger] = useState(false);
  const [imBoxJumpTab, setImBoxJumpTab] = useState<ImBoxTab | null>(null);

  const [feedPosts, setFeedPosts] = useState<FeedPostItem[]>(INITIAL_FEED_POSTS);
  const [liveStreams] = useState<LiveStreamItem[]>(INITIAL_LIVE_STREAMS);
  const [activeLiveStream, setActiveLiveStream] = useState<LiveStreamItem | null>(null);
  const [imUnreadCount, setImUnreadCount] = useState<number>(2);
  const [uploadedMediaItems, setUploadedMediaItems] = useState<ProfileMediaItem[]>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_MEDIA_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as ProfileMediaItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore invalid local media draft
    }
    return [
      {
        id: 'reel_seed_1',
        kind: 'reel',
        title: 'Santorini Golden Hour Reel',
        caption: 'Sunset cliffside walk & aesthetic summer reel ✨',
        mediaUrl: GENERATED_IMAGES.heroBanner,
        isVideo: false,
        duration: '0:24',
        views: '18.4K',
        createdAtLabel: '2h ago',
      },
      {
        id: 'reel_seed_2',
        kind: 'reel',
        title: 'Carry-On Packing Hack',
        caption: '3 linen outfits inside a single backpack.',
        mediaUrl: GENERATED_IMAGES.outfitsLookbook,
        isVideo: false,
        duration: '0:19',
        views: '12.1K',
        createdAtLabel: '1d ago',
      },
      {
        id: 'reel_seed_3',
        kind: 'reel',
        title: 'Espresso & Camera Check',
        caption: 'Morning coffee before shooting coastal clips.',
        mediaUrl: GENERATED_IMAGES.cameraTote,
        isVideo: false,
        duration: '0:15',
        views: '9.8K',
        createdAtLabel: '2d ago',
      },
      {
        id: 'lv_seed_2',
        kind: 'long_video',
        title: 'Island Hopping Full Travel Diary',
        caption: 'Full 18-minute coastal itinerary, cafes & sunset spots.',
        mediaUrl: GENERATED_IMAGES.travelDestinations,
        isVideo: false,
        duration: '18:05',
        views: '41.2K',
        createdAtLabel: '3d ago',
      },
    ];
  });

  const [createPostKind, setCreatePostKind] = useState<ProfileMediaKind>('post');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostCaption, setNewPostCaption] = useState('');
  const [newPostMediaUrl, setNewPostMediaUrl] = useState<string>(GENERATED_IMAGES.heroBanner);
  const [newPostPosterUrl, setNewPostPosterUrl] = useState<string>('');
  const [newPostFile, setNewPostFile] = useState<File | null>(null);
  const [newPostIsVideo, setNewPostIsVideo] = useState<boolean>(false);
  const [newPostDuration, setNewPostDuration] = useState<string>('0:30');
  const [publishingPost, setPublishingPost] = useState<boolean>(false);
  const [profileMsgText, setProfileMsgText] = useState('');

  const {
    theme,
    profile,
    socials,
    quickHub,
    featuredVideo,
    posts,
    footer,
  } = state;

  React.useEffect(() => {
    try {
      const serializable = uploadedMediaItems.filter(
        (m) => !m.mediaUrl.startsWith('blob:')
      );
      localStorage.setItem(
        PROFILE_MEDIA_STORAGE_KEY,
        JSON.stringify(serializable)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [uploadedMediaItems]);

  const hasAdminPanelAccess = roleInfo ? roleInfo.hasAnyAdminAccess : isAdmin;
  const canAccessLive18Plus = Boolean(
    (hasAdminPanelAccess && !publicPreviewAsUser) || userPrivacy.age18Confirmed
  );
  const isPermanentlyUnder18 =
    !hasAdminPanelAccess &&
    userPrivacy.verifiedAge !== null &&
    userPrivacy.verifiedAge < 18;

  React.useEffect(() => {
    if (!user?.uid || (!hasAdminPanelAccess && !userPrivacy.age18Confirmed)) {
      setPublicLiveRooms([]);
      return;
    }
    const unsub = subscribeToPublicLiveRooms((rooms) => {
      setPublicLiveRooms(rooms);
    });
    return () => unsub();
  }, [user?.uid, hasAdminPanelAccess, userPrivacy.age18Confirmed]);

  React.useEffect(() => {
    if (activeAppTab !== 'profile' || !userPrivacy.closeProfileScreenshots) {
      setProfileScreenshotBlur(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      const isPrintScreen = e.key === 'PrintScreen';
      const isMacShot =
        (e.metaKey || e.ctrlKey) &&
        e.shiftKey &&
        ['3', '4', '5', 's', 'S'].includes(e.key);
      if (isPrintScreen || isMacShot) {
        e.preventDefault();
        setProfileScreenshotBlur(true);
        onShowToast(
          'Profile Screenshot Deterrent active (Note: hardware/OS screenshots cannot be 100% blocked on web browsers)'
        );
        window.setTimeout(() => setProfileScreenshotBlur(false), 3200);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeAppTab, userPrivacy.closeProfileScreenshots, onShowToast]);

  React.useEffect(() => {
    if (externalCartOpen) {
      setShowCreatorCenter(false);
      setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
      setSheet({ type: 'cart' });
    }
  }, [externalCartOpen]);

  React.useEffect(() => {
    if (externalCenterOpen) {
      setSheet({ type: 'none' });
      setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
      setShowCreatorCenter(true);
    }
  }, [externalCenterOpen]);

  const mapModeToStudioScreen = (mode: CreatorStudioMode): StudioScreenId => {
    switch (mode) {
      case 'pk_1v1':
        return 'pk_1v1';
      case 'multi_pk':
        return 'multi_pk';
      case 'punishment_pk':
        return 'punishment_pk';
      case 'audio_room':
        return 'audio_room';
      case 'private_room':
        return 'private_room';
      default:
        return 'creator_live';
    }
  };

  const openCreatorStudio = (
    initialScreen: StudioScreenId = 'live_setup',
    watchingRoom: LiveRoomRecord | null = null
  ) => {
    if (!canAccessLive18Plus) {
      setSheet({ type: 'none' });
      onCloseExternalCart?.();
      setShowCreatorCenter(false);
      onCloseExternalCenter?.();
      setActiveAppTab('live');
      onShowToast(
        isPermanentlyUnder18
          ? 'Live Studio is locked for accounts under 18'
          : 'Confirm you are 18+ in Live or Settings -> Privacy to enter Live Studio'
      );
      return;
    }
    setSheet({ type: 'none' });
    onCloseExternalCart?.();
    setShowCreatorCenter(false);
    onCloseExternalCenter?.();
    setSuspendedStudio(null);
    setStudioOverlay({ open: true, initialScreen, watchingRoom });
  };

  const suspendStudioFor = (
    afterSuspend: () => void,
    returnFlow?: 'prelive' | 'creator' | 'viewer'
  ) => {
    setSuspendedStudio({
      initialScreen: studioOverlay.initialScreen,
      initialFlow:
        returnFlow || (studioOverlay.watchingRoom ? 'viewer' : 'creator'),
      watchingRoom: studioOverlay.watchingRoom,
    });
    setStudioOverlay((prev) => ({ ...prev, open: false }));
    afterSuspend();
  };

  const resumeSuspendedStudio = () => {
    if (!suspendedStudio) return;
    const target = suspendedStudio;
    setSuspendedStudio(null);
    setShowCreatorCenter(false);
    onCloseExternalCenter?.();
    setStudioOverlay({
      open: true,
      initialScreen: target.initialScreen,
      initialFlow: target.initialFlow,
      watchingRoom: target.watchingRoom,
    });
  };

  const mergedLiveStreams = React.useMemo<LiveStreamItem[]>(() => {
    const liveItems: LiveStreamItem[] = publicLiveRooms
      .filter((r) => r.status === 'live')
      .map((r) => ({
        id: r.roomId,
        hostName: r.hostName,
        hostAvatar: r.hostAvatar || GENERATED_IMAGES.avatarPortrait,
        title: r.title,
        category:
          r.mode === 'pk_1v1' || r.mode === 'multi_pk' || r.mode === 'punishment_pk'
            ? 'Gaming'
            : r.mode === 'audio_room'
              ? 'Music'
              : r.category || 'Lifestyle',
        viewers: Math.max(1, r.viewerCount || 1),
        thumbnail: r.hostAvatar || profile.bannerUrl,
        isOwnStream: r.hostUid === user?.uid,
      }));
    const liveIds = new Set(liveItems.map((i) => i.id));
    return [...liveItems, ...liveStreams.filter((s) => !liveIds.has(s.id))];
  }, [publicLiveRooms, liveStreams, profile.bannerUrl, user?.uid]);

  const handleOpenLiveStreamItem = (stream: LiveStreamItem) => {
    const matchedRoom = publicLiveRooms.find((r) => r.roomId === stream.id);
    if (matchedRoom) {
      openCreatorStudio(mapModeToStudioScreen(matchedRoom.mode), matchedRoom);
      return;
    }
    setActiveLiveStream(stream);
    setActiveAppTab('live');
  };

  const closeSheet = () => {
    setSheet({ type: 'none' });
    onCloseExternalCart?.();
  };

  const subtotal = cart.reduce((sum, item) => sum + item.price * item.qty, 0);
  const monthlyPrice = Number(profile.subscriptionMonthlyPrice) || 9.99;
  const annualPrice = Number((monthlyPrice * 12 * 0.75).toFixed(2));
  const monthlyGst = calculateWithGst(monthlyPrice);
  const annualGst = calculateWithGst(annualPrice);
  const videoPackGst = calculateWithGst(EXTRA_VIDEO_PACK_INR);

  // Regular Users see Submit App Opening Ad; Main Admin & Country Admins never see it unless Main Admin toggles Public Preview
  const showSubmitOpeningAdButton =
    Boolean(onOpenOpeningAds) && (!hasAdminPanelAccess || publicPreviewAsUser);
  const activeThemeKey = resolveMeeiThemeKey(state.themeKey);

  const activeCountryCode = vipPerks?.countryCode || OWN_COUNTRY_CODE;
  const activeCountryOption =
    SVIP_COUNTRY_OPTIONS.find((c) => c.code === activeCountryCode) || SVIP_COUNTRY_OPTIONS[0];
  const displayedMeeiId =
    vipPerks?.customMeeiId || (user?.uid ? getMeeiPublicId(user.uid) : 'IN-MEEI01');
  const monthlyIdChangesLeft = Math.max(
    0,
    MONTHLY_VIP_ID_CHANGE_LIMIT - (vipPerks?.idChangesUsedThisMonth || 0)
  );
  const monthlyVideoRemainingSec = Math.max(
    0,
    MONTHLY_FREE_VIP_VIDEO_SECONDS - (vipPerks?.monthlyVideoSecondsUsedThisMonth || 0)
  );
  const extraVideoRemainingSec = vipPerks?.extraVideoSecondsBalance || 0;
  const activeCreatorVideoSlot: CreatorVideoCallSlotId =
    normalizeCreatorVideoCallSlot(existingApplications?.[0]?.videoCallSlot) ||
    normalizeCreatorVideoCallSlot(profile.videoCallSlot) ||
    '1-4 PM';
  const isCreatorAvailableNow = isWithinCreatorVideoCallSlot(activeCreatorVideoSlot);

  const isFollowingProfile = followedUids.includes('creator_profile');
  const mainInboxCount = localDirectMessages.filter((m) => m.boxType === 'inbox').length;
  const requestBoxCount = localDirectMessages.filter((m) => m.boxType === 'request').length;
  const unreadSystemBoxCount =
    systemNotifications.filter((n) => !n.read).length +
    localSystemAlerts.filter((n) => !n.read).length;

  const formatTimerMmSs = (secs: number) => {
    const clean = Math.max(0, Math.trunc(secs));
    const m = Math.floor(clean / 60);
    const s = clean % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  React.useEffect(() => {
    setSvipCountry(vipPerks?.countryCode || OWN_COUNTRY_CODE);
  }, [vipPerks?.countryCode]);

  const handleOpenProfileMessage = (tab: 'compose' | ImBoxTab = 'compose') => {
    // Profile Message button NEVER opens the VIP subscription plan popup
    setSheet({ type: 'profileMessages', tab });
  };

  const handleJumpToImBox = (boxTab: ImBoxTab) => {
    setSheet({ type: 'none' });
    setShowCreatorCenter(false);
    setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
    setImBoxJumpTab(boxTab);
    setActiveAppTab('im');
  };

  const handleOpenDirectInbox = () => {
    setSheet({ type: 'none' });
    setShowCreatorCenter(false);
    setStudioOverlay((prev) => (prev.open ? { ...prev, open: false } : prev));
    setOpenDirectInboxTrigger(true);
    setActiveAppTab('im');
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(profile.url);
    } catch {
      // Fallback ignored in sandbox
    }
    onShowToast('Profile link copied');
    closeSheet();
  };

  const renderSocialGlyph = (id: string) => {
    switch (id) {
      case 'fb':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M13.5 22v-8.2h2.7l.4-3.2h-3.1V8.6c0-.9.3-1.6 1.6-1.6h1.7V4.1c-.3 0-1.3-.1-2.4-.1-2.4 0-4 1.4-4 4.1v2.5H7.7v3.2h2.7V22h3.1z" />
          </svg>
        );
      case 'ig':
        return (
          <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.9" viewBox="0 0 24 24">
            <rect x="2" y="2" width="20" height="20" rx="5" />
            <circle cx="12" cy="12" r="4" />
            <circle cx="17.5" cy="6.5" r="1" fill="currentColor" />
          </svg>
        );
      case 'yt':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M23.5 6.2a3 3 0 00-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 00.5 6.2 31.4 31.4 0 000 12a31.4 31.4 0 00.5 5.8 3 3 0 002.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 002.1-2.1A31.4 31.4 0 0024 12a31.4 31.4 0 00-.5-5.8zM9.6 15.6V8.4l6.3 3.6-6.3 3.6z" />
          </svg>
        );
      case 'tt':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M19.59 6.69a4.83 4.83 0 01-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 01-5.2 1.74 2.89 2.89 0 012.31-4.64 2.93 2.93 0 01.88.13V9.4a6.84 6.84 0 00-1-.05A6.33 6.33 0 005 20.1a6.34 6.34 0 0010.86-4.43v-7a8.16 8.16 0 004.77 1.52v-3.4a4.85 4.85 0 01-1-.1z" />
          </svg>
        );
      case 'x':
        return (
          <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
            <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
          </svg>
        );
      case 'tw':
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <path d="M4.3 3L3 6.3v13.2h4.7V22h2.6l2.5-2.5h3.8L21 15.1V3H4.3zm14.9 11.3l-2.8 2.8h-4.4l-2.3 2.3v-2.3H5.5V4.8h13.7v9.5zM16 8.2h-1.8v4.5H16V8.2zm-4.6 0H9.6v4.5h1.8V8.2z" />
          </svg>
        );
      default:
        return (
          <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24">
            <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="1.9" />
            <path d="M12 7v10M7 12h10" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
          </svg>
        );
    }
  };

  const unreadImCount = imUnreadCount;

  const handleToggleFeedLike = (postId: string) => {
    setFeedPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              liked: !p.liked,
              likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1,
            }
          : p
      )
    );
  };

  const handleAddFeedComment = (postId: string, text: string) => {
    setFeedPosts((prev) =>
      prev.map((p) =>
        p.id === postId
          ? {
              ...p,
              comments: [
                ...p.comments,
                { id: `c_${Date.now()}`, user: user?.displayName || 'You', text },
              ],
            }
          : p
      )
    );
  };

  const openCreatePostComposer = (initialKind: ProfileMediaKind = 'post') => {
    setCreatePostKind(initialKind);
    setNewPostTitle('');
    setNewPostCaption('');
    setNewPostMediaUrl(GENERATED_IMAGES.heroBanner);
    setNewPostPosterUrl('');
    setNewPostFile(null);
    setNewPostIsVideo(false);
    setNewPostDuration(initialKind === 'long_video' ? '06:40' : '0:30');
    setSheet({ type: 'createMenu', mode: 'create_post', initialKind });
  };

  const myProfileMediaItems = React.useMemo<ProfileMediaItem[]>(() => {
    const myFirestoreItems: ProfileMediaItem[] = (userPosts || [])
      .filter((p) => (user ? p.authorUid === user.uid : false))
      .map((p) => ({
        id: p.postId,
        kind: p.kind,
        title: p.title,
        caption: p.caption || p.title,
        mediaUrl: p.mediaUrl,
        posterUrl: p.posterUrl,
        storagePath: p.storagePath,
        isVideo: p.isVideo,
        duration: p.duration,
        views: String(Math.max(1, p.viewsCount || 1)),
        createdAtLabel: formatRelativeTimeLabel(p.createdAtMs),
        createdAtMs: p.createdAtMs,
        authorUid: p.authorUid,
        authorName: p.authorName,
        authorAvatar: p.authorAvatar,
        authorPublicId: p.authorPublicId,
      }));
    const firestoreIds = new Set(myFirestoreItems.map((m) => m.id));
    const localOnly = uploadedMediaItems.filter((m) => !firestoreIds.has(m.id));
    return [...myFirestoreItems, ...localOnly];
  }, [userPosts, user, uploadedMediaItems]);

  const handleOpenAuthorProfile = (author: {
    uid: string;
    name: string;
    avatar: string;
    publicId: string;
    bio?: string;
  }) => {
    if (
      author.uid === 'creator_profile' ||
      (user && author.uid === user.uid)
    ) {
      setActiveAppTab('profile');
      return;
    }
    setSheet({ type: 'userProfile', author });
  };

  const handlePublishNewPost = async (e: React.FormEvent, mode: ProfileMediaKind = createPostKind) => {
    e.preventDefault();
    if (publishingPost) return;
    const cleanCaption = newPostCaption.trim();
    const cleanTitle =
      newPostTitle.trim() ||
      (mode === 'reel'
        ? 'New Short / Reel'
        : mode === 'long_video'
        ? 'New Long Video'
        : 'New Photo Post');
    if (!cleanCaption && !newPostTitle.trim() && !newPostFile) {
      onShowToast('Add a title, caption, or upload media first');
      return;
    }

    const postId = `up_${Date.now()}`;
    const resolvedDuration =
      mode === 'reel'
        ? newPostDuration || '0:30'
        : mode === 'long_video'
        ? newPostDuration || '06:40'
        : undefined;

    setPublishingPost(true);
    try {
      const savedCloud = onPublishUserPost
        ? await onPublishUserPost({
            postId,
            kind: mode,
            title: cleanTitle,
            caption: cleanCaption || cleanTitle,
            file: newPostFile,
            previewUrl: newPostMediaUrl || GENERATED_IMAGES.heroBanner,
            posterUrl: newPostPosterUrl || undefined,
            isVideo: newPostIsVideo,
            duration: resolvedDuration,
          })
        : null;

      const resolvedMediaUrl = savedCloud?.mediaUrl || newPostMediaUrl || GENERATED_IMAGES.heroBanner;
      const newItem: ProfileMediaItem = {
        id: savedCloud?.postId || postId,
        kind: mode,
        title: cleanTitle,
        caption: cleanCaption || cleanTitle,
        mediaUrl: resolvedMediaUrl,
        posterUrl: savedCloud?.posterUrl || newPostPosterUrl || undefined,
        storagePath: savedCloud?.storagePath,
        isVideo: newPostIsVideo,
        duration: resolvedDuration,
        views: mode === 'post' ? undefined : '1',
        createdAtLabel: 'Just now',
        createdAtMs: Date.now(),
        authorUid: user?.uid,
        authorName: user?.displayName || profile.name,
        authorAvatar: user?.photoURL || profile.avatarUrl,
        authorPublicId: displayedMeeiId,
      };
      setUploadedMediaItems((prev) => [newItem, ...prev.filter((x) => x.id !== newItem.id)]);

      if (!savedCloud) {
        const feedCreated: FeedPostItem = {
          id: `fp_${Date.now()}`,
          authorName: user?.displayName || profile.name,
          authorAvatar: user?.photoURL || profile.avatarUrl,
          handle: `@${(user?.displayName || profile.name).toLowerCase().replace(/\s+/g, '')}`,
          timeAgo: 'Just now',
          caption: `${mode === 'reel' ? '🎬 [Reel] ' : mode === 'long_video' ? '📺 [Long Video] ' : ''}${cleanTitle}${cleanCaption ? ` — ${cleanCaption}` : ''}`,
          image: newPostIsVideo ? undefined : resolvedMediaUrl || undefined,
          likes: 1,
          liked: true,
          comments: [],
        };
        setFeedPosts((prev) => [feedCreated, ...prev]);
      }

      setNewPostTitle('');
      setNewPostCaption('');
      setNewPostMediaUrl(GENERATED_IMAGES.heroBanner);
      setNewPostPosterUrl('');
      setNewPostFile(null);
      setNewPostIsVideo(false);
      closeSheet();
      onShowToast(
        mode === 'reel'
          ? 'Reel published to Feed, Search & Profile'
          : mode === 'long_video'
          ? 'Long Video published to Feed, Search & Profile'
          : 'Photo Post published to Feed, Search & Profile'
      );
    } finally {
      setPublishingPost(false);
    }
  };

  const handlePublishMediaFromFeed = async (params: {
    kind: ProfileMediaKind;
    title: string;
    caption: string;
    mediaUrl: string;
    posterUrl?: string;
    file?: File | null;
    isVideo: boolean;
    duration?: string;
  }) => {
    const postId = `up_feed_${Date.now()}`;
    const resolvedDuration =
      params.kind === 'reel'
        ? params.duration || '0:30'
        : params.kind === 'long_video'
        ? params.duration || '06:40'
        : undefined;

    const savedCloud = onPublishUserPost
      ? await onPublishUserPost({
          postId,
          kind: params.kind,
          title: params.title,
          caption: params.caption || params.title,
          file: params.file || null,
          previewUrl: params.mediaUrl || GENERATED_IMAGES.heroBanner,
          posterUrl: params.posterUrl,
          isVideo: params.isVideo,
          duration: resolvedDuration,
        })
      : null;

    const resolvedMediaUrl = savedCloud?.mediaUrl || params.mediaUrl || GENERATED_IMAGES.heroBanner;
    const newItem: ProfileMediaItem = {
      id: savedCloud?.postId || postId,
      kind: params.kind,
      title: params.title,
      caption: params.caption || params.title,
      mediaUrl: resolvedMediaUrl,
      posterUrl: savedCloud?.posterUrl || params.posterUrl,
      storagePath: savedCloud?.storagePath,
      isVideo: params.isVideo,
      duration: resolvedDuration,
      views: params.kind === 'post' ? undefined : '1',
      createdAtLabel: 'Just now',
      createdAtMs: Date.now(),
      authorUid: user?.uid,
      authorName: user?.displayName || profile.name,
      authorAvatar: user?.photoURL || profile.avatarUrl,
      authorPublicId: displayedMeeiId,
    };
    setUploadedMediaItems((prev) => [newItem, ...prev.filter((x) => x.id !== newItem.id)]);

    if (!savedCloud) {
      const feedCreated: FeedPostItem = {
        id: `fp_${Date.now()}`,
        authorName: user?.displayName || profile.name,
        authorAvatar: user?.photoURL || profile.avatarUrl,
        handle: `@${(user?.displayName || profile.name).toLowerCase().replace(/\s+/g, '')}`,
        timeAgo: 'Just now',
        caption: `${params.kind === 'reel' ? '🎬 [Reel] ' : params.kind === 'long_video' ? '📺 [Long Video] ' : ''}${params.title}${params.caption ? ` — ${params.caption}` : ''}`,
        image: params.isVideo ? undefined : resolvedMediaUrl || undefined,
        likes: 1,
        liked: true,
        comments: [],
      };
      setFeedPosts((prev) => [feedCreated, ...prev]);
    }
  };

  const boostablePostOptions = React.useMemo<BoostablePostOption[]>(() => {
    const items: BoostablePostOption[] = [
      ...myProfileMediaItems.map((m) => ({
        id: m.id,
        title: m.title,
        mediaType: m.kind,
        thumbnail: m.isVideo ? m.posterUrl : m.mediaUrl,
      })),
      {
        id: 'featured_video',
        title: featuredVideo.title,
        mediaType: 'long_video' as AdPostMediaType,
        thumbnail: featuredVideo.thumbnailUrl,
      },
      ...posts.map((p) => ({
        id: p.id,
        title: p.title,
        mediaType: 'post' as AdPostMediaType,
        thumbnail: p.image,
      })),
      ...feedPosts.map((fp) => ({
        id: fp.id,
        title: fp.caption.slice(0, 72) || `${fp.authorName} Post`,
        mediaType: 'post' as AdPostMediaType,
        thumbnail: fp.image,
      })),
    ];
    return items;
  }, [myProfileMediaItems, featuredVideo, posts, feedPosts]);

  const getPostPromoStatus = (postId: string) =>
    userAdPromotions.find((ad) => ad.postId === postId);

  const openBoostPostSheet = (option: BoostablePostOption) => {
    setSheet({ type: 'boostPost', post: option });
  };

  const isGalaLight = activeThemeKey === 'gala';
  const innerContent = (
    <div
      className={`meei-contrast-root relative w-full h-full flex flex-col overflow-hidden ${
        isGalaLight ? 'meei-theme-light' : 'meei-theme-dark'
      }`}
      data-meei-theme={isGalaLight ? 'gala' : 'espresso'}
      style={{ backgroundColor: theme.canvasBg, color: theme.textPrimary }}
    >
      {suspendedStudio && !studioOverlay.open && (
        <div className="shrink-0 z-30 px-3 pt-10 pb-1.5 bg-gradient-to-r from-[#28160C]/95 via-[#1C120C]/95 to-[#28160C]/95 border-b border-[#E6B84C]/45 flex items-center justify-between gap-2">
          <span className="text-[11px] font-extrabold truncate" style={{ color: '#F6D365' }}>
            Live Studio Paused
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={resumeSuspendedStudio}
              className="px-2.5 py-1 rounded-full golden-shine-btn text-[10.5px] font-extrabold cursor-pointer"
            >
              Return to Live
            </button>
            <button
              type="button"
              onClick={() => setSuspendedStudio(null)}
              aria-label="Dismiss Live Studio banner"
              className="w-6 h-6 rounded-full bg-[#E6B84C]/15 border border-[#E6B84C]/35 text-[#F3E5D0] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3 h-3" />
            </button>
          </div>
        </div>
      )}
      {activeAppTab === 'feed' && (
        <MeeiFeedView
          theme={theme}
          isLightMode={isGalaLight}
          profile={profile}
          currentUserUid={user?.uid}
          meeiPublicId={displayedMeeiId}
          posts={feedPosts}
          uploadedMediaItems={myProfileMediaItems}
          userPosts={userPosts}
          liveStreams={mergedLiveStreams}
          approvedAds={approvedAdPromotions}
          followedUids={followedUids}
          isAdmin={hasAdminPanelAccess && !publicPreviewAsUser}
          systemNotifications={systemNotifications}
          localSystemAlerts={localSystemAlerts}
          onToggleFollow={(targetUid, nextFollow) => onToggleFollow?.(targetUid, nextFollow)}
          onBoostFeedPost={(fp) =>
            openBoostPostSheet({
              id: fp.id,
              title: fp.caption.slice(0, 80) || `${fp.authorName} Post`,
              mediaType: 'post',
              thumbnail: fp.image,
            })
          }
          onToggleLike={handleToggleFeedLike}
          onToggleUserPostLike={onToggleUserPostLike}
          onAddComment={handleAddFeedComment}
          onPublishMediaToProfile={handlePublishMediaFromFeed}
          onOpenCreatePost={(kind) => openCreatePostComposer(kind || 'post')}
          onOpenAuthorProfile={handleOpenAuthorProfile}
          onOpenLiveStream={handleOpenLiveStreamItem}
          onOpenProfile={() => setActiveAppTab('profile')}
          onOpenAdminPanel={onOpenAdminPanel}
          onShowToast={onShowToast}
          notificationPrefs={notificationPrefs}
        />
      )}

      {activeAppTab === 'search' && (
        <MeeiSearchView
          theme={theme}
          isLightMode={isGalaLight}
          profile={profile}
          currentUserUid={user?.uid}
          meeiPublicId={displayedMeeiId}
          uploadedMediaItems={myProfileMediaItems}
          userPosts={userPosts}
          liveStreams={mergedLiveStreams}
          followedUids={followedUids}
          onToggleFollow={(targetUid, nextFollow) => onToggleFollow?.(targetUid, nextFollow)}
          onOpenProfile={() => setActiveAppTab('profile')}
          onOpenAuthorProfile={handleOpenAuthorProfile}
          onOpenLiveStream={handleOpenLiveStreamItem}
          onMessageCreator={() => handleOpenProfileMessage('compose')}
          onShowToast={onShowToast}
        />
      )}

      {activeAppTab === 'live' &&
        (canAccessLive18Plus ? (
          <MeeiLiveView
            theme={theme}
            isLightMode={isGalaLight}
            currentUser={user}
            userDisplayName={user?.displayName || profile.name}
            profileName={profile.name}
            profileAvatar={profile.avatarUrl}
            meeiPublicId={displayedMeeiId}
            publicLiveRooms={publicLiveRooms}
            activeStream={activeLiveStream}
            onClearActiveStream={() => setActiveLiveStream(null)}
            adminBanner={adminBanner}
            isAdmin={hasAdminPanelAccess && !publicPreviewAsUser}
            followedUids={followedUids}
            onToggleFollow={(targetUid, nextFollow) =>
              onToggleFollow?.(targetUid, nextFollow)
            }
            onOpenProfile={() => setActiveAppTab('profile')}
            onOpenAdminBanner={onOpenAdminBanner}
            onOpenSvipPanel={onOpenSvipPanel}
            onOpenSaAdminPanel={(tab) => onOpenAdminPanel?.(tab || 'sa_hub')}
            virtualGifts={virtualGifts}
            userWallet={userWallet}
            saMarquee={liveHouseMarquee || saMarquee}
            liveHouseMarquee={liveHouseMarquee || saMarquee}
            onOpenGoLive={() => openCreatorStudio('live_setup')}
            onJoinLiveRoom={(room) =>
              openCreatorStudio(mapModeToStudioScreen(room.mode), room)
            }
            onPurchaseDiamonds={onPurchaseDiamonds}
            onShowToast={onShowToast}
          />
        ) : (
          <div className="flex-1 overflow-y-auto px-4 pt-12 pb-6 flex items-center justify-center">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius + 4}px`,
              }}
              className="w-full max-w-[330px] border p-5 space-y-4 text-center shadow-2xl"
            >
              <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-500/15 border border-amber-400/40 flex items-center justify-center text-amber-300">
                <Lock className="w-6 h-6" />
              </div>
              <div className="space-y-1">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-extrabold uppercase tracking-wider">
                  18+ Age Gate
                </span>
                <h3 className="font-serif text-lg font-bold" style={{ color: theme.textPrimary }}>
                  {isPermanentlyUnder18
                    ? 'Live Streaming Locked (Under 18)'
                    : 'Verify Age 18+ for MEEi Live'}
                </h3>
                <p className="text-xs leading-relaxed" style={{ color: theme.textSecondary }}>
                  {isPermanentlyUnder18
                    ? `Your account age (${userPrivacy.verifiedAge}) is under 18. Feed, Search, Games, IM & Profile remain open, while Live House & Creator Studio are permanently disabled.`
                    : 'Per MEEi Safety & Terms, Live House, Audio Rooms, PK Battles & Broadcasting require age 18+.'}
                </p>
              </div>

              {!isPermanentlyUnder18 && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!onConfirmAge) return;
                    const parsedAge = Math.floor(Number(liveAgeInput) || 0);
                    if (parsedAge < 13 || parsedAge > 110) {
                      onShowToast('Enter a valid age (13–110)');
                      return;
                    }
                    setSavingAgeGate(true);
                    try {
                      await onConfirmAge(parsedAge);
                    } finally {
                      setSavingAgeGate(false);
                    }
                  }}
                  className="space-y-2.5 text-left"
                >
                  <label className="block text-[11px] font-bold" style={{ color: theme.textPrimary }}>
                    Enter Your Age (18+ unlocks Live; 13–17 stays Feed/Games only)
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={13}
                      max={110}
                      value={liveAgeInput}
                      onChange={(e) => setLiveAgeInput(e.target.value)}
                      style={{
                        backgroundColor: theme.elevBg,
                        borderColor: theme.borderSubtle,
                        color: theme.textPrimary,
                      }}
                      className="flex-1 rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingAgeGate}
                      className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                    >
                      {savingAgeGate ? 'Saving...' : 'Verify'}
                    </button>
                  </div>
                </form>
              )}

              <button
                type="button"
                onClick={() => {
                  setActiveAppTab('profile');
                  setShowSettingsHub({ open: true, initialSection: 'privacy' });
                }}
                style={{
                  backgroundColor: theme.elevBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="w-full py-2.5 rounded-xl border text-xs font-bold cursor-pointer"
              >
                Open Settings &rarr; Privacy Controls
              </button>
            </div>
          </div>
        ))}

      {activeAppTab === 'games' && (
        <MeeiGamesHub
          theme={theme}
          user={user}
          playerName={user?.displayName || profile.name}
          userPrivacy={userPrivacy}
          initialGame={requestedGameType}
          onConsumedInitialGame={() => setRequestedGameType(null)}
          onOpenStrangerChat={async (peer) => {
            if (user) {
              await ensureDirectThread({
                currentUser: {
                  uid: user.uid,
                  displayName: user.displayName || profile.name,
                  photoURL: user.photoURL || profile.avatarUrl,
                },
                peerUser: {
                  uid: peer.uid,
                  displayName: peer.displayName,
                  photoURL: peer.photoURL || '',
                },
                source: 'gameplay',
              }).catch(() => {});
            }
            handleJumpToImBox('request');
            onShowToast(`Opened Stranger Request Box for ${peer.displayName}`);
          }}
          onShowToast={onShowToast}
        />
      )}

      {activeAppTab === 'im' && (
        <MeeiMessengerHub
          theme={theme}
          isLightMode={isGalaLight}
          user={user}
          profileName={profile.name}
          profileAvatar={profile.avatarUrl}
          isVipSubscribed={isSubscribed}
          vipPerks={vipPerks}
          creatorVideoCallSlot={activeCreatorVideoSlot}
          onOpenVipUpgrade={() => setSheet({ type: 'subscription' })}
          onBuyExtraVideoPack={onBuyExtraVideoPack}
          onConsumeVideoSeconds={onConsumeVideoSeconds}
          initialDirectCreatorOpen={openDirectInboxTrigger}
          onConsumedDirectCreatorTrigger={() => setOpenDirectInboxTrigger(false)}
          initialBoxTab={imBoxJumpTab}
          onConsumedBoxTab={() => setImBoxJumpTab(null)}
          initialPeerChat={initialMessengerPeer}
          onConsumedInitialPeerChat={() => setInitialMessengerPeer(null)}
          followedUids={followedUids}
          onToggleFollow={onToggleFollow}
          systemNotifications={systemNotifications}
          localSystemAlerts={localSystemAlerts}
          onMarkSystemRead={onMarkSystemRead}
          localDirectMessages={localDirectMessages}
          onAcceptLocalRequest={onAcceptLocalRequest}
          onDeclineLocalRequest={onDeclineLocalRequest}
          userPrivacy={userPrivacy}
          notificationPrefs={notificationPrefs}
          blockedAccounts={blockedAccounts}
          onBlockAccount={onBlockAccount}
          onShowToast={onShowToast}
          onUnreadChange={setImUnreadCount}
        />
      )}

      {activeAppTab === 'profile' && (
        /* Scrollable User Profile (Shorts/Reels, Long Videos & Normal Posts + 3 Message Boxes) */
        <div
          onContextMenu={(e) => {
            if (userPrivacy.closeProfileScreenshots) e.preventDefault();
          }}
          className={`flex-1 overflow-y-auto no-scrollbar pb-6 transition-all ${
            userPrivacy.closeProfileScreenshots ? 'select-none' : ''
          } ${profileScreenshotBlur ? 'blur-md' : ''}`}
        >
        {/* Hero Banner */}
        <section className="relative">
          <div className="relative h-[228px] w-full overflow-hidden">
            <ResilientImage
              src={profile.bannerUrl}
              alt={`${profile.name} travel banner`}
              fallbackLabel={profile.name}
              className="w-full h-full object-cover object-center"
            />
            <div
              className="absolute inset-0 pointer-events-none"
              style={{
                background: isGalaLight
                  ? 'linear-gradient(to bottom, rgba(255,228,158,0.16) 0%, rgba(255,244,212,0.34) 64%, #FFFFFF 100%)'
                  : `linear-gradient(to bottom, rgba(12,10,9,0.28), rgba(12,10,9,0.42), ${theme.canvasBg})`,
              }}
            />

            {profile.scriptText && (
              <div className="absolute top-12 left-5 z-10 select-none pointer-events-none -rotate-3">
                <p className="font-script text-[28px] leading-[0.95] text-white/95 drop-shadow whitespace-pre-line">
                  {profile.scriptText}
                </p>
              </div>
            )}

            <div className="absolute top-11 right-4 z-30 flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleOpenProfileMessage('system')}
                aria-label="Open MEEi System Notifications"
                className="relative min-w-[40px] min-h-[40px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-colors"
              >
                <Bell className="w-4 h-4" />
                {unreadSystemBoxCount > 0 && (
                  <span
                    className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full text-[10px] font-bold flex items-center justify-center tabular-nums bg-sky-400 text-stone-950"
                  >
                    {unreadSystemBoxCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setShowSettingsHub({ open: true, initialSection: 'menu' })
                }
                aria-label="Open MEEi Settings"
                title="Settings, Privacy, Policies & MEEi Jobs"
                className="min-w-[40px] min-h-[40px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-colors cursor-pointer"
              >
                <Settings className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setSheet({ type: 'share' })}
                aria-label="Share profile"
                className="min-w-[40px] min-h-[40px] rounded-full bg-black/55 backdrop-blur-md border border-white/15 flex items-center justify-center text-white hover:bg-black/75 transition-colors"
              >
                <MoreHorizontal className="w-4 h-4" />
              </button>
            </div>

            {onUpdateProfileMedia && (
              <label
                aria-label="Edit cover photo"
                title="Tap to upload a new cover photo"
                className="absolute bottom-3 right-3 z-30 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-black/70 backdrop-blur-md border border-[#F4C96B]/60 text-[11px] font-bold text-white hover:bg-black/85 active:scale-95 transition-all min-h-[34px] shadow-lg cursor-pointer"
              >
                <Camera className="w-3.5 h-3.5 text-[#F4C96B]" />
                <span>Edit Cover</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const dataUrl = await processUploadedImage(file, 1200, 0.82);
                      onUpdateProfileMedia({ bannerUrl: dataUrl });
                      onShowToast('Cover photo updated');
                    } catch {
                      onShowToast('Unable to read image file');
                    }
                  }}
                />
              </label>
            )}
          </div>

          {/* Avatar & Bio */}
          <div className="relative z-20 -mt-12 flex flex-col items-center px-5 text-center pointer-events-none">
            <div className="relative pointer-events-auto">
              <div className="w-[92px] h-[92px] rounded-full p-[3px] bg-white shadow-xl overflow-hidden">
                <ResilientImage
                  src={profile.avatarUrl}
                  alt={`${profile.name} portrait`}
                  fallbackLabel={profile.name}
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
              {onUpdateProfileMedia && (
                <button
                  type="button"
                  onClick={() => setSheet({ type: 'editMedia', focus: 'avatar' })}
                  aria-label="Edit profile photo"
                  className="absolute -bottom-0.5 -right-0.5 w-8 h-8 rounded-full bg-stone-900 border-2 border-white text-white shadow-lg flex items-center justify-center hover:scale-105 transition-transform"
                >
                  <Camera className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
              <div className="flex items-center gap-1.5 flex-wrap justify-center">
                <h1
                  className="font-serif text-2xl font-bold tracking-tight"
                  style={{ color: theme.textPrimary }}
                >
                  {profile.name}
                </h1>
                {profile.verified && (
                  <span
                    className="w-[18px] h-[18px] rounded-full bg-[#2B85F5] text-white flex items-center justify-center shrink-0"
                    title="Verified creator"
                  >
                    <Check className="w-3 h-3" strokeWidth={3} />
                  </span>
                )}
                {(profile.goldenBadgeEnabled !== false || isSubscribed) &&
                  profile.goldenBadgeEnabled !== false && (
                    <span
                      className="golden-shine-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-extrabold tracking-wide shrink-0 shadow"
                      title="Admin-Controlled VIP Golden Shine Badge"
                    >
                      <Crown className="w-2.5 h-2.5 shrink-0" />
                      <span>VIP SHINE</span>
                    </span>
                  )}
              </div>

              {profile.subscriptionEnabled && (
                <button
                  type="button"
                  onClick={() => setSheet({ type: 'subscription' })}
                  className="golden-shine-btn inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-bold tracking-tight whitespace-nowrap shrink-0 hover:scale-[1.03] active:scale-[0.98] transition-transform min-h-[32px]"
                >
                  <Crown className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {isSubscribed
                      ? 'VIP Active · Perks'
                      : profile.subscriptionLabel || 'Golden VIP'}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleFollow?.('creator_profile', !isFollowingProfile)}
                style={{
                  backgroundColor: isFollowingProfile ? 'rgba(16, 185, 129, 0.16)' : theme.cardBg,
                  borderColor: isFollowingProfile ? 'rgba(52, 211, 153, 0.5)' : theme.borderSubtle,
                  color: isFollowingProfile ? '#6EE7B7' : theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity min-h-[32px]"
              >
                {isFollowingProfile ? (
                  <UserCheck className="w-3 h-3 shrink-0" />
                ) : (
                  <UserPlus className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                )}
                <span>{isFollowingProfile ? 'Following' : 'Follow'}</span>
              </button>

              <button
                type="button"
                onClick={() => handleOpenProfileMessage('compose')}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity min-h-[32px]"
              >
                <MessageCircle className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                <span>Message</span>
              </button>

              <button
                type="button"
                onClick={() => setShowCreatorCenter(true)}
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: theme.borderSubtle,
                  color: theme.textPrimary,
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-semibold whitespace-nowrap shrink-0 hover:opacity-85 transition-opacity min-h-[32px]"
              >
                <LayoutGrid className="w-3 h-3 shrink-0" style={{ color: theme.accentColor }} />
                <span>Creator Center</span>
              </button>

              <button
                type="button"
                onClick={() => openCreatorStudio('live_setup')}
                style={{
                  backgroundColor: isGalaLight ? '#FFF4D4' : '#24140d',
                  borderColor: isGalaLight ? 'rgba(208, 152, 24, 0.55)' : 'rgba(245, 214, 128, 0.6)',
                  color: isGalaLight ? '#4E3B18' : '#FCE9B2',
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[11px] font-bold whitespace-nowrap shrink-0 hover:opacity-90 transition-opacity min-h-[32px]"
              >
                <Radio className="w-3 h-3 text-[#ff3b4e] shrink-0" />
                <span>Creator Studio</span>
              </button>

              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={onOpenSvipPanel}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-gradient-to-r from-[#f6d365] to-[#b97729] text-[#221107] text-[11px] font-extrabold whitespace-nowrap shrink-0 hover:brightness-105 transition-all min-h-[32px] shadow-sm"
                >
                  <Crown className="w-3 h-3 shrink-0" />
                  <span>SVIP</span>
                </button>
              )}

              {hasAdminPanelAccess && !publicPreviewAsUser && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => onOpenAdminPanel('sa_hub')}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/60 text-amber-700 dark:text-amber-200 text-[11px] font-extrabold whitespace-nowrap shrink-0 hover:bg-amber-500/30 transition-colors min-h-[32px]"
                >
                  <ShieldCheck className="w-3 h-3 shrink-0" />
                  <span>{roleInfo?.isMainAdmin ? 'Main Admin' : 'Country Admin'}</span>
                </button>
              )}
            </div>

            <div className="mt-2 inline-flex flex-wrap items-center justify-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={async () => {
                  const ok = await copyTextWithFallback(displayedMeeiId);
                  onShowToast(
                    ok
                      ? `Copied Profile ID: ${displayedMeeiId}`
                      : `Profile ID: ${displayedMeeiId}`
                  );
                }}
                title="Tap to copy Profile ID"
                style={{
                  backgroundColor: theme.cardBg,
                  borderColor: isSubscribed ? 'rgba(245, 214, 128, 0.55)' : theme.borderSubtle,
                  color: theme.textSecondary,
                }}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-[10.5px] font-semibold hover:opacity-90 active:scale-95 transition-all"
              >
                {!userPrivacy.hideLocation && <span>{activeCountryOption.flag}</span>}
                <span className="font-mono tracking-wide">ID: {displayedMeeiId}</span>
                <Copy className="w-3 h-3 opacity-80" />
                {isSubscribed && (
                  <span className="text-[9.5px] font-bold" style={{ color: theme.accentColor }}>
                    · SVIP ({monthlyIdChangesLeft}/2)
                  </span>
                )}
              </button>
              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={onOpenSvipPanel}
                  style={{
                    backgroundColor: isGalaLight ? '#FFF4D4' : '#24140d',
                    borderColor: isGalaLight ? 'rgba(208, 152, 24, 0.45)' : 'rgba(245, 214, 128, 0.45)',
                    color: isGalaLight ? '#9A6B06' : '#f5d680',
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-bold hover:opacity-90 transition-opacity"
                >
                  <Sparkles className="w-2.5 h-2.5" />
                  <span>SVIP Hub</span>
                </button>
              )}
            </div>

            {/* Direct Profile Two-Theme Switcher: Espresso Gold Shine vs Gala Gold Light */}
            {onChangeThemeKey && (
              <div
                style={{
                  backgroundColor: isGalaLight ? '#FFF8E3' : '#1A100A',
                  borderColor: theme.borderSubtle,
                }}
                className="mt-3 w-full max-w-[300px] p-1 rounded-2xl border grid grid-cols-2 gap-1 pointer-events-auto shadow-sm"
                role="group"
                aria-label="Switch Profile Theme"
              >
                {(['espresso', 'gala'] as const).map((k) => {
                  const preset = THEME_PRESETS[k];
                  const active = activeThemeKey === k;
                  return (
                    <button
                      key={k}
                      type="button"
                      onClick={() => onChangeThemeKey(k)}
                      style={
                        active
                          ? undefined
                          : {
                              color: theme.textMuted,
                            }
                      }
                      className={`min-h-[34px] px-2.5 py-1.5 rounded-xl text-[10.5px] font-extrabold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                        active
                          ? 'golden-shine-btn shadow-sm'
                          : 'hover:opacity-85'
                      }`}
                    >
                      <span
                        className="w-3 h-3 rounded-full border shrink-0"
                        style={{
                          background:
                            k === 'espresso'
                              ? 'linear-gradient(135deg, #120B07 50%, #F4C96B 50%)'
                              : 'linear-gradient(135deg, #FFFFFF 45%, #FFE49D 75%, #C4880A 100%)',
                          borderColor: active ? '#1A0E07' : theme.borderSubtle,
                        }}
                      />
                      <span className="truncate">
                        {k === 'espresso' ? 'Espresso Gold' : preset.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}

            <p
              className="mt-2 text-[11px] font-semibold tracking-wide pointer-events-auto"
              style={{ color: theme.textSecondary }}
            >
              {profile.tagline}
            </p>

            <p
              className="mt-2 text-xs leading-relaxed max-w-[315px] pointer-events-auto"
              style={{ color: theme.textMuted }}
            >
              {profile.bio}
            </p>
            {(userPrivacy.hideLocation || userPrivacy.hideRecentActiveTime || userPrivacy.hideMyStreamTime || userPrivacy.hideDeviceModel || userPrivacy.hideTestingGameplayInProfile) && (
              <p className="mt-1 text-[10px] font-semibold opacity-75 pointer-events-auto" style={{ color: theme.accentColor }}>
                Privacy Shield Active
                {userPrivacy.hideLocation ? ' · Location Hidden' : ''}
                {userPrivacy.hideRecentActiveTime ? ' · Last Active Hidden' : ''}
                {userPrivacy.hideMyStreamTime ? ' · Stream Time Hidden' : ''}
                {userPrivacy.hideDeviceModel ? ' · Device Hidden' : ''}
                {userPrivacy.hideTestingGameplayInProfile ? ' · Gameplay Hidden' : ''}
              </p>
            )}

            {/* Social Buttons */}
            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-2 pointer-events-auto">
              {socials
                .filter((s) => s.enabled)
                .map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => onShowToast(`Opening ${s.name} (${s.handle})`)}
                    aria-label={s.name}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      color: theme.textPrimary,
                    }}
                    className="min-w-[40px] min-h-[40px] rounded-full border flex items-center justify-center hover:-translate-y-0.5 transition-transform"
                  >
                    {renderSocialGlyph(s.id)}
                  </button>
                ))}
            </div>
          </div>
        </section>

        {/* User Profile Action Row (Users Only: Submit App Opening Ad on LEFT corner; Upload always on RIGHT corner) */}
        <section className="px-3.5 mt-4 space-y-4">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            {showSubmitOpeningAdButton && (
              <button
                type="button"
                onClick={onOpenOpeningAds}
                style={{
                  backgroundColor: isGalaLight ? '#FFF4D4' : '#24140d',
                  borderColor: isGalaLight ? 'rgba(208, 152, 24, 0.55)' : 'rgba(245, 214, 128, 0.6)',
                  color: isGalaLight ? '#4E3B18' : '#FCE9B2',
                }}
                className="mr-auto px-3 py-2 rounded-xl border text-[11px] font-extrabold inline-flex items-center gap-1.5 min-h-[38px] shadow hover:opacity-90 transition-opacity cursor-pointer"
              >
                <Megaphone className="w-3.5 h-3.5" style={{ color: theme.accentColor }} />
                <span>Submit App Opening Ad</span>
                {userOpeningAds.length > 0 && (
                  <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#f5d680] text-[#221107] text-[9.5px] font-black leading-none">
                    {userOpeningAds.length}
                  </span>
                )}
              </button>
            )}
            <button
              type="button"
              onClick={() => openCreatePostComposer('post')}
              className="ml-auto golden-shine-btn px-4 py-2 rounded-xl text-xs font-extrabold inline-flex items-center gap-1.5 min-h-[38px] shadow cursor-pointer"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Create Post</span>
            </button>
          </div>

          {/* SHORTS / REELS GRID */}
          <div className="grid grid-cols-3 gap-2">
            {myProfileMediaItems
              .filter((m) => m.kind === 'reel')
              .map((reel) => {
                const promo = getPostPromoStatus(reel.id);
                return (
                  <div
                    key={reel.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${Math.max(10, theme.radius - 2)}px`,
                    }}
                    className="relative aspect-[9/15] border overflow-hidden text-left group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item: reel })}
                      className="w-full h-full block text-left"
                    >
                      {reel.isVideo ? (
                        <video
                          src={reel.mediaUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ResilientImage
                          src={reel.mediaUrl}
                          alt={reel.title}
                          fallbackLabel={reel.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/25 to-transparent" />
                      <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/65 border border-white/40 text-white flex items-center justify-center">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </span>
                      <div className="absolute bottom-7 inset-x-1.5">
                        <p className="text-[10px] font-bold text-white leading-tight line-clamp-2">
                          {reel.title}
                        </p>
                        <p className="text-[8.5px] text-white/75 mt-0.5 tabular-nums">
                          ▶ {reel.views || 'New'} · {reel.duration || '0:30'}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        openBoostPostSheet({
                          id: reel.id,
                          title: reel.title,
                          mediaType: 'reel',
                          thumbnail: reel.isVideo ? undefined : reel.mediaUrl,
                        })
                      }
                      className="absolute bottom-1.5 inset-x-1.5 py-1 rounded-lg bg-amber-400/90 hover:bg-amber-300 text-stone-950 text-[9px] font-extrabold inline-flex items-center justify-center gap-1 shadow"
                    >
                      <Megaphone className="w-2.5 h-2.5" />
                      <span>
                        {promo
                          ? promo.status === 'APPROVED'
                            ? 'Promoted'
                            : promo.status === 'REJECTED'
                              ? 'Boost Again'
                              : 'Pending'
                          : 'Boost Post'}
                      </span>
                    </button>
                  </div>
                );
              })}
          </div>

          {/* FEATURED & UPLOADED LONG VIDEOS */}
          <div className="space-y-3">
            <div
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                borderRadius: `${theme.radius}px`,
              }}
              className="border overflow-hidden flex items-stretch"
            >
              <button
                type="button"
                onClick={() => setSheet({ type: 'video' })}
                aria-label={`Play ${featuredVideo.title}`}
                className="relative w-[42%] min-h-[128px] group overflow-hidden shrink-0"
              >
                <ResilientImage
                  src={featuredVideo.thumbnailUrl}
                  alt={featuredVideo.title}
                  fallbackLabel={featuredVideo.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-black/25" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-10 h-10 rounded-full bg-black/70 backdrop-blur-sm border border-white/60 flex items-center justify-center text-white">
                    <Play className="w-4 h-4 ml-0.5 fill-current" />
                  </span>
                </div>
                {!userPrivacy.hideMyStreamTime && (
                  <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/75 text-[9px] font-bold text-white tabular-nums">
                    14:28
                  </span>
                )}
              </button>

              <div className="flex-1 p-3 flex flex-col justify-between min-w-0">
                <div>
                  <p
                    className="text-[10px] font-bold tracking-wide"
                    style={{ color: theme.accentColor }}
                  >
                    {featuredVideo.badge}
                  </p>
                  <h2
                    className="mt-1 font-serif text-[14px] font-bold leading-tight"
                    style={{ color: theme.textPrimary }}
                  >
                    {featuredVideo.title}
                  </h2>
                  <p
                    className="mt-1.5 text-[13px] font-semibold leading-snug line-clamp-2"
                    style={{ color: theme.textSecondary }}
                  >
                    {featuredVideo.description}
                  </p>
                </div>
                <div className="mt-2 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'video' })}
                    style={{
                      backgroundColor: theme.ctaBg,
                      color: theme.ctaText,
                    }}
                    className="flex-1 min-h-[30px] font-semibold text-[10px] px-2.5 py-1 rounded-full flex items-center justify-center gap-1 whitespace-nowrap"
                  >
                    <span className="truncate">{featuredVideo.ctaLabel}</span>
                    <ChevronRight className="w-3 h-3 shrink-0" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      openBoostPostSheet({
                        id: 'featured_video',
                        title: featuredVideo.title,
                        mediaType: 'long_video',
                        thumbnail: featuredVideo.thumbnailUrl,
                      })
                    }
                    className="min-h-[30px] px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-[10px] font-extrabold inline-flex items-center gap-1 shrink-0"
                  >
                    <Megaphone className="w-3 h-3" />
                    <span>Boost</span>
                  </button>
                </div>
              </div>
            </div>

            {myProfileMediaItems
              .filter((m) => m.kind === 'long_video')
              .map((vid) => {
                const promo = getPostPromoStatus(vid.id);
                return (
                  <div
                    key={vid.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${theme.radius}px`,
                    }}
                    className="w-full border overflow-hidden flex items-center gap-3 p-2.5 text-left group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                      className="relative w-28 aspect-video rounded-xl overflow-hidden shrink-0 bg-black"
                    >
                      {vid.isVideo ? (
                        <video
                          src={vid.mediaUrl}
                          poster={vid.posterUrl}
                          muted
                          playsInline
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ResilientImage
                          src={vid.mediaUrl}
                          alt={vid.title}
                          fallbackLabel={vid.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                        />
                      )}
                      <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                        <span className="w-7 h-7 rounded-full bg-black/70 border border-white/60 flex items-center justify-center text-white">
                          <Play className="w-3 h-3 fill-current ml-0.5" />
                        </span>
                      </span>
                      {!userPrivacy.hideMyStreamTime && (
                        <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white tabular-nums">
                          {vid.duration || '08:15'}
                        </span>
                      )}
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                        className="text-left block w-full"
                      >
                        <p className="text-[13.5px] font-bold leading-snug line-clamp-2" style={{ color: theme.textPrimary }}>
                          {vid.title}
                        </p>
                        <p className="text-[12px] font-semibold mt-0.5 line-clamp-2" style={{ color: theme.textSecondary }}>
                          {vid.caption}
                        </p>
                        <p className="text-[10.5px] font-medium mt-0.5 line-clamp-1" style={{ color: theme.textMuted }}>
                          {vid.views || '1'} views · {vid.createdAtLabel}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          openBoostPostSheet({
                            id: vid.id,
                            title: vid.title,
                            mediaType: 'long_video',
                            thumbnail: vid.isVideo ? vid.posterUrl : vid.mediaUrl,
                          })
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[9.5px] font-extrabold"
                      >
                        <Megaphone className="w-2.5 h-2.5" />
                        <span>
                          {promo
                            ? promo.status === 'APPROVED'
                              ? 'Promoted'
                              : promo.status === 'REJECTED'
                                ? 'Boost Again'
                                : 'Pending Admin'
                            : 'Boost Post'}
                        </span>
                      </button>
                    </div>
                  </div>
                );
              })}
          </div>

          {/* NORMAL POSTS */}
          <div className="space-y-3">
            {myProfileMediaItems
              .filter((m) => m.kind === 'post')
              .map((item) => {
                const promo = getPostPromoStatus(item.id);
                return (
                  <div
                    key={item.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${theme.radius}px`,
                    }}
                    className="w-full border overflow-hidden text-left p-2.5 flex items-center gap-3"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'mediaPlayer', item })}
                      className="w-16 h-16 rounded-xl overflow-hidden shrink-0"
                    >
                      <ResilientImage
                        src={item.mediaUrl}
                        alt={item.title}
                        fallbackLabel={item.title}
                        className="w-full h-full object-cover"
                      />
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'mediaPlayer', item })}
                        className="text-left block w-full"
                      >
                        <p className="text-[13.5px] font-bold truncate" style={{ color: theme.textPrimary }}>
                          {item.title}
                        </p>
                        <p className="text-[13px] font-semibold line-clamp-2 mt-0.5 leading-snug" style={{ color: theme.textSecondary }}>
                          {item.caption}
                        </p>
                      </button>
                      <div className="flex items-center justify-between">
                        <span className="text-[9.5px] font-semibold" style={{ color: theme.accentColor }}>
                          {item.createdAtLabel}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            openBoostPostSheet({
                              id: item.id,
                              title: item.title,
                              mediaType: 'post',
                              thumbnail: item.mediaUrl,
                            })
                          }
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-400 text-stone-950 text-[9.5px] font-extrabold"
                        >
                          <Megaphone className="w-2.5 h-2.5" />
                          <span>{promo ? promo.status : 'Boost Post'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}

            <div className="grid grid-cols-2 gap-2">
              {posts.map((post) => {
                const promo = getPostPromoStatus(post.id);
                return (
                  <div
                    key={post.id}
                    style={{
                      backgroundColor: theme.cardBg,
                      borderColor: theme.borderSubtle,
                      borderRadius: `${Math.max(10, theme.radius - 2)}px`,
                    }}
                    className="border overflow-hidden text-left flex flex-col justify-between group"
                  >
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'post', post })}
                      className="text-left block w-full"
                    >
                      <div className="h-24 w-full overflow-hidden">
                        <ResilientImage
                          src={post.image}
                          alt={post.title}
                          fallbackLabel={post.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                      </div>
                      <div className="p-2 pb-1">
                        <p
                          className="text-[11px] font-bold leading-snug line-clamp-2"
                          style={{ color: theme.textPrimary }}
                        >
                          {post.title}
                        </p>
                        <span className="text-[9.5px] block mt-1" style={{ color: theme.textMuted }}>
                          {post.date}
                        </span>
                      </div>
                    </button>
                    <div className="px-2 pb-2 pt-1 flex items-center justify-between gap-1">
                      <button
                        type="button"
                        onClick={() =>
                          openBoostPostSheet({
                            id: post.id,
                            title: post.title,
                            mediaType: 'post',
                            thumbnail: post.image,
                          })
                        }
                        className="flex-1 py-1 px-2 rounded-lg bg-amber-400/20 border border-amber-400/50 text-amber-300 text-[9.5px] font-extrabold inline-flex items-center justify-center gap-1"
                      >
                        <Megaphone className="w-2.5 h-2.5" />
                        <span>
                          {promo
                            ? promo.status === 'APPROVED'
                              ? 'Promoted'
                              : promo.status === 'REJECTED'
                                ? 'Re-Boost'
                                : 'Pending'
                            : 'Boost Post'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setSheet({ type: 'post', post })}
                        aria-label={`Open ${post.title}`}
                        style={{
                          backgroundColor: theme.elevBg,
                          color: theme.textPrimary,
                        }}
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[10px] shrink-0"
                      >
                        →
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        {/* Footer */}
        <footer className="mt-5 px-4 text-center">
          <p
            className="text-xs font-medium"
            style={{ color: theme.textSecondary }}
          >
            {footer.brandLabel}
          </p>
          <div
            className="mt-1.5 flex items-center justify-center gap-3 text-[11px]"
            style={{ color: theme.textMuted }}
          >
            <button
              type="button"
              onClick={() =>
                setShowSettingsHub({ open: true, initialSection: 'policies' })
              }
              className="hover:underline"
            >
              Privacy
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setShowSettingsHub({ open: true, initialSection: 'policies' })
              }
              className="hover:underline"
            >
              Terms
            </button>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              onClick={() =>
                setShowSettingsHub({ open: true, initialSection: 'jobs' })
              }
              className="hover:underline"
            >
              MEEi Jobs
            </button>
          </div>
        </footer>
        </div>
      )}

      {/* Main 7-Item App Bottom Navigation Bar (3 Left · + Center · 3 Right) */}
      <nav
        aria-label="Main app navigation"
        style={
          isGalaLight
            ? undefined
            : {
                backgroundColor: `${theme.cardBg}F2`,
                borderColor: theme.borderSubtle,
              }
        }
        className={`relative z-30 shrink-0 border-t backdrop-blur-md grid grid-cols-7 items-center px-1 pt-1.5 pb-1.5 ${
          isGalaLight ? 'meei-gala-bottom-dock' : ''
        }`}
      >
        {/* Left 1: Feed */}
        <button
          type="button"
          onClick={() => setActiveAppTab('feed')}
          style={{
            color: activeAppTab === 'feed' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Home className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Feed
          </span>
        </button>

        {/* Left 2: Search */}
        <button
          type="button"
          onClick={() => setActiveAppTab('search')}
          style={{
            color: activeAppTab === 'search' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Search className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Search
          </span>
        </button>

        {/* Left 3: Live */}
        <button
          type="button"
          onClick={() => setActiveAppTab('live')}
          style={{
            color: activeAppTab === 'live' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Radio className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Live
          </span>
        </button>

        {/* Center: + Action Button (Create Post & Go Live) */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={() => setSheet({ type: 'createMenu', mode: 'menu' })}
            aria-label="Create Post or Go Live"
            className="w-11 h-11 -mt-4 rounded-full golden-shine-btn flex items-center justify-center shadow-lg border-2 border-white/80 hover:scale-105 active:scale-95 transition-transform"
          >
            <Plus className="w-5 h-5" strokeWidth={2.75} />
          </button>
        </div>

        {/* Right 1: Games */}
        <button
          type="button"
          onClick={() => setActiveAppTab('games')}
          style={{
            color: activeAppTab === 'games' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <Gamepad2 className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Games
          </span>
        </button>

        {/* Right 2: IM */}
        <button
          type="button"
          onClick={() => setActiveAppTab('im')}
          style={{
            color: activeAppTab === 'im' ? theme.accentColor : theme.textMuted,
          }}
          className="relative flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <div className="relative">
            <MessageCircle className="w-[18px] h-[18px]" />
            {unreadImCount > 0 && (
              <span
                className="absolute -top-1.5 -right-2 min-w-[14px] h-[14px] px-0.5 rounded-full text-[8.5px] font-bold flex items-center justify-center tabular-nums"
                style={{ backgroundColor: theme.accentColor, color: '#0D0A08' }}
              >
                {unreadImCount}
              </span>
            )}
          </div>
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            IM
          </span>
        </button>

        {/* Right 3: Profile */}
        <button
          type="button"
          onClick={() => setActiveAppTab('profile')}
          style={{
            color: activeAppTab === 'profile' ? theme.accentColor : theme.textMuted,
          }}
          className="flex flex-col items-center justify-center min-h-[44px] transition-colors"
        >
          <UserIcon className="w-[18px] h-[18px]" />
          <span className="text-[9.5px] font-semibold mt-0.5 leading-none">
            Profile
          </span>
        </button>
      </nav>

      {/* Bottom Sheet Overlay inside Phone */}
      {sheet.type !== 'none' && (
        <>
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-xs z-40"
            onClick={closeSheet}
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 bg-[#1C120C] border-t border-[#E6B84C]/30 p-4 max-h-[82%] overflow-y-auto text-[#FBF6EF] shadow-2xl ${
              platform === 'ios' ? 'rounded-t-3xl' : 'rounded-t-[28px]'
            }`}
          >
            <div className="w-10 h-1 bg-[#E6B84C]/35 rounded-full mx-auto mb-3.5" />

            {sheet.type === 'createMenu' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {sheet.mode === 'menu'
                        ? 'Choose Action'
                        : 'Create Post on MEEi'}
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      {sheet.mode === 'menu'
                        ? 'Create a Post or Go Live right now'
                        : 'Upload Photo, Long Video, or Reels to Feed, Search & Profile'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sheet.mode === 'menu' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openCreatePostComposer('post')}
                      className="p-4 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 hover:border-amber-400/70 text-left space-y-2.5 transition-colors"
                    >
                      <span className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 flex items-center justify-center shadow-lg">
                        <FilePlus2 className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-white">Create Post</p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          Photo · Long Video · Reels
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openCreatorStudio('live_setup')}
                      className="p-4 rounded-2xl bg-gradient-to-br from-[#23140c] to-[#120a06] border border-[#f5d680]/60 hover:border-[#f5d680] text-left space-y-2.5 transition-colors"
                    >
                      <span className="w-11 h-11 rounded-2xl bg-rose-600 text-white flex items-center justify-center shadow-lg shadow-rose-600/35">
                        <Video className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="text-sm font-extrabold text-[#FCE9B2]">Go Live</p>
                        <p className="text-[11px] text-[#e7cf9a] mt-0.5">
                          Live Stream · PK · Audio
                        </p>
                      </div>
                    </button>
                  </div>
                )}

                {sheet.mode === 'create_post' && (
                  <form
                    onSubmit={(e) => handlePublishNewPost(e, createPostKind)}
                    className="space-y-3"
                  >
                    <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#120B07] border border-[#E6B84C]/20">
                      {(
                        [
                          { id: 'post', label: 'Photo', icon: Camera },
                          { id: 'long_video', label: 'Long Video', icon: Film },
                          { id: 'reel', label: 'Reels', icon: Clapperboard },
                        ] as { id: ProfileMediaKind; label: string; icon: React.ComponentType<{ className?: string }> }[]
                      ).map((tab) => {
                        const TabIcon = tab.icon;
                        const active = createPostKind === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setCreatePostKind(tab.id);
                              if (tab.id === 'post' && newPostIsVideo) {
                                setNewPostIsVideo(false);
                                setNewPostFile(null);
                                setNewPostMediaUrl(GENERATED_IMAGES.heroBanner);
                                setNewPostPosterUrl('');
                              } else if (tab.id !== 'post') {
                                setNewPostDuration(tab.id === 'reel' ? '0:30' : '06:40');
                              }
                            }}
                            className={`min-h-[38px] rounded-xl text-[11px] font-extrabold inline-flex items-center justify-center gap-1.5 transition-colors ${
                              active
                                ? 'bg-amber-400 text-stone-950 shadow'
                                : 'text-stone-300 hover:text-white'
                            }`}
                          >
                            <TabIcon className="w-3.5 h-3.5" />
                            <span>{tab.label}</span>
                          </button>
                        );
                      })}
                    </div>

                    <div
                      className={`relative rounded-2xl overflow-hidden bg-black border border-white/10 ${
                        createPostKind === 'reel'
                          ? 'aspect-[9/14] max-h-[190px] mx-auto'
                          : 'aspect-video max-h-[165px] w-full'
                      }`}
                    >
                      {newPostIsVideo ? (
                        <video
                          src={newPostMediaUrl}
                          poster={newPostPosterUrl || undefined}
                          controls
                          playsInline
                          muted
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <ResilientImage
                          src={newPostMediaUrl}
                          alt="Post media preview"
                          fallbackLabel="Media Preview"
                          className="w-full h-full object-cover"
                        />
                      )}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded-md bg-black/70 text-[10px] font-bold text-amber-300">
                        {createPostKind === 'reel'
                          ? `Reel · ${newPostDuration}`
                          : createPostKind === 'long_video'
                          ? `Long Video · ${newPostDuration}`
                          : 'Photo Post'}
                      </span>
                    </div>

                    <input
                      type="text"
                      value={newPostTitle}
                      onChange={(e) => setNewPostTitle(e.target.value)}
                      placeholder={
                        createPostKind === 'reel'
                          ? 'Reel title (e.g. Sunset Dance Challenge)'
                          : createPostKind === 'long_video'
                          ? 'Long video title (e.g. Full Trip Vlog)'
                          : 'Photo title / headline...'
                      }
                      className="w-full rounded-xl bg-[#120B07] border border-[#E6B84C]/25 px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60"
                    />
                    <textarea
                      rows={2}
                      required
                      value={newPostCaption}
                      onChange={(e) => setNewPostCaption(e.target.value)}
                      placeholder="Write a caption, story, or #hashtags..."
                      className="w-full rounded-xl bg-[#120B07] border border-[#E6B84C]/25 px-3 py-2 text-xs text-white outline-none focus:border-amber-400/60"
                    />
                    <div className="flex items-center gap-2">
                      <label className="flex-1 min-h-[42px] rounded-xl bg-[#120B07] border border-[#E6B84C]/25 hover:border-amber-400/50 text-xs font-semibold text-stone-100 flex items-center justify-center gap-2 cursor-pointer px-3">
                        <Upload className="w-3.5 h-3.5 text-amber-300" />
                        <span>
                          {newPostFile
                            ? `Selected: ${newPostFile.name.slice(0, 18)}`
                            : createPostKind === 'post'
                            ? 'Choose Photo'
                            : createPostKind === 'long_video'
                            ? 'Choose Long Video'
                            : 'Choose Reel Video'}
                        </span>
                        <input
                          type="file"
                          accept={createPostKind === 'post' ? 'image/*' : 'video/*,image/*'}
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            if (file.type.startsWith('video/')) {
                              const blobUrl = URL.createObjectURL(file);
                              setNewPostFile(file);
                              setNewPostMediaUrl(blobUrl);
                              setNewPostIsVideo(true);
                              const meta = await extractVideoThumbnailAndDuration(file);
                              setNewPostDuration(
                                meta.durationLabel || (createPostKind === 'reel' ? '0:28' : '08:12')
                              );
                              setNewPostPosterUrl(meta.posterDataUrl || '');
                              onShowToast(`Video attached: ${file.name}`);
                              return;
                            }
                            try {
                              const dataUrl = await processUploadedImage(file, 960, 0.8);
                              setNewPostFile(file);
                              setNewPostMediaUrl(dataUrl);
                              setNewPostPosterUrl('');
                              setNewPostIsVideo(false);
                              onShowToast('Photo attached');
                            } catch {
                              onShowToast('Unable to read media file');
                            }
                          }}
                        />
                      </label>
                      <button
                        type="button"
                        onClick={() =>
                          setSheet({ type: 'createMenu', mode: 'menu' })
                        }
                        className="px-3.5 min-h-[42px] rounded-xl bg-[#281910] border border-[#E6B84C]/25 text-xs font-semibold"
                      >
                        Back
                      </button>
                    </div>
                    <button
                      type="submit"
                      disabled={publishingPost}
                      className="w-full min-h-[44px] rounded-full golden-shine-btn font-extrabold text-xs disabled:opacity-60"
                    >
                      {publishingPost
                        ? 'Publishing Post...'
                        : createPostKind === 'reel'
                        ? 'Publish Reel'
                        : createPostKind === 'long_video'
                        ? 'Publish Long Video'
                        : 'Publish Photo Post'}
                    </button>
                  </form>
                )}
              </div>
            )}

            {sheet.type === 'mediaPlayer' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold text-amber-300 uppercase tracking-wider">
                    {sheet.item.kind === 'reel'
                      ? 'Shorts / Reel'
                      : sheet.item.kind === 'long_video'
                      ? 'Long Video'
                      : 'Photo Post'}{' '}
                    · {sheet.item.createdAtLabel}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {user && sheet.item.authorUid === user.uid && (
                      <button
                        type="button"
                        onClick={() => {
                          onDeleteUserPost?.(sheet.item.id, sheet.item.storagePath);
                          setUploadedMediaItems((prev) =>
                            prev.filter((item) => item.id !== sheet.item.id)
                          );
                          closeSheet();
                        }}
                        aria-label="Delete post"
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-rose-500/20 text-rose-300"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={closeSheet}
                      aria-label="Close"
                      className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>
                <div
                  className={`relative rounded-2xl overflow-hidden bg-black border border-white/10 ${
                    sheet.item.kind === 'reel'
                      ? 'aspect-[9/14] max-h-[340px] mx-auto'
                      : 'aspect-video'
                  }`}
                >
                  {sheet.item.isVideo ? (
                    <video
                      src={sheet.item.mediaUrl}
                      poster={sheet.item.posterUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <ResilientImage
                      src={sheet.item.mediaUrl}
                      alt={sheet.item.title}
                      fallbackLabel={sheet.item.title}
                      className="w-full h-full object-cover"
                    />
                  )}
                </div>
                <div>
                  <h4 className="font-serif text-base font-bold text-white">
                    {sheet.item.title}
                  </h4>
                  <p className="text-[14px] font-semibold text-stone-100 mt-1.5 leading-relaxed">
                    {sheet.item.caption}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    openBoostPostSheet({
                      id: sheet.item.id,
                      title: sheet.item.title,
                      mediaType: sheet.item.kind,
                      thumbnail: sheet.item.isVideo ? sheet.item.posterUrl : sheet.item.mediaUrl,
                    })
                  }
                  className="w-full min-h-[42px] rounded-full golden-shine-btn font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Boost Post (Paid Promotion)</span>
                </button>
              </div>
            )}

            {sheet.type === 'userProfile' && (() => {
              const targetAuthor = sheet.author;
              const authorPosts = (userPosts || []).filter(
                (p) =>
                  p.authorUid === targetAuthor.uid ||
                  (targetAuthor.publicId && p.authorPublicId === targetAuthor.publicId)
              );
              const authorReels = authorPosts.filter((p) => p.kind === 'reel');
              const authorVideos = authorPosts.filter((p) => p.kind === 'long_video');
              const authorPhotos = authorPosts.filter((p) => p.kind === 'post');
              const isFollowingTarget = followedUids.includes(targetAuthor.uid);
              return (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <ResilientImage
                        src={targetAuthor.avatar || GENERATED_IMAGES.avatarPortrait}
                        alt={targetAuthor.name}
                        fallbackLabel={targetAuthor.name}
                        className="w-12 h-12 rounded-full object-cover border border-amber-400/50 shrink-0"
                      />
                      <div className="min-w-0">
                        <h4 className="font-serif text-base font-bold text-white truncate">
                          {targetAuthor.name}
                        </h4>
                        <p className="text-[11px] text-amber-300 font-semibold truncate">
                          ID: {targetAuthor.publicId} · {authorPosts.length} Posts
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onToggleFollow?.(targetAuthor.uid, !isFollowingTarget)}
                        className={`px-3 py-1.5 rounded-full text-[11px] font-bold ${
                          isFollowingTarget
                            ? 'bg-[#281910] border border-[#E6B84C]/30 text-[#F3E5D0]'
                            : 'golden-shine-btn text-stone-950'
                        }`}
                      >
                        {isFollowingTarget ? 'Following' : 'Follow'}
                      </button>
                      <button
                        type="button"
                        onClick={closeSheet}
                        aria-label="Close"
                        className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {targetAuthor.bio && (
                    <p className="text-xs text-stone-300 leading-relaxed">
                      {targetAuthor.bio}
                    </p>
                  )}

                  {authorPosts.length === 0 ? (
                    <div className="p-4 rounded-2xl bg-[#120B07] border border-[#E6B84C]/20 text-center text-xs text-stone-400">
                      No uploaded posts yet from {targetAuthor.name}.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {authorReels.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-rose-300">
                            Reels ({authorReels.length})
                          </p>
                          <div className="grid grid-cols-3 gap-2">
                            {authorReels.map((post) => (
                              <button
                                key={post.postId}
                                type="button"
                                onClick={() =>
                                  setSheet({
                                    type: 'mediaPlayer',
                                    item: {
                                      id: post.postId,
                                      kind: post.kind,
                                      title: post.title,
                                      caption: post.caption,
                                      mediaUrl: post.mediaUrl,
                                      posterUrl: post.posterUrl,
                                      isVideo: post.isVideo,
                                      duration: post.duration,
                                      createdAtLabel: formatRelativeTimeLabel(post.createdAtMs),
                                      authorUid: post.authorUid,
                                      authorName: post.authorName,
                                      authorAvatar: post.authorAvatar,
                                      authorPublicId: post.authorPublicId,
                                    },
                                  })
                                }
                                className="relative aspect-[9/14] rounded-xl overflow-hidden bg-black border border-white/10 text-left"
                              >
                                {post.isVideo ? (
                                  <video
                                    src={post.mediaUrl}
                                    poster={post.posterUrl}
                                    muted
                                    playsInline
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <ResilientImage
                                    src={post.mediaUrl}
                                    alt={post.title}
                                    fallbackLabel={post.title}
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-transparent to-transparent" />
                                <p className="absolute bottom-1.5 inset-x-1.5 text-[10px] font-bold text-white line-clamp-2">
                                  {post.title}
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {authorVideos.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-sky-300">
                            Long Videos ({authorVideos.length})
                          </p>
                          <div className="space-y-2">
                            {authorVideos.map((post) => (
                              <button
                                key={post.postId}
                                type="button"
                                onClick={() =>
                                  setSheet({
                                    type: 'mediaPlayer',
                                    item: {
                                      id: post.postId,
                                      kind: post.kind,
                                      title: post.title,
                                      caption: post.caption,
                                      mediaUrl: post.mediaUrl,
                                      posterUrl: post.posterUrl,
                                      isVideo: post.isVideo,
                                      duration: post.duration,
                                      createdAtLabel: formatRelativeTimeLabel(post.createdAtMs),
                                      authorUid: post.authorUid,
                                      authorName: post.authorName,
                                      authorAvatar: post.authorAvatar,
                                      authorPublicId: post.authorPublicId,
                                    },
                                  })
                                }
                                className="w-full p-2 rounded-xl bg-[#120B07] border border-[#E6B84C]/20 flex items-center gap-2.5 text-left"
                              >
                                <div className="relative w-24 aspect-video rounded-lg overflow-hidden bg-black shrink-0">
                                  {post.isVideo ? (
                                    <video
                                      src={post.mediaUrl}
                                      poster={post.posterUrl}
                                      muted
                                      playsInline
                                      className="w-full h-full object-cover"
                                    />
                                  ) : (
                                    <ResilientImage
                                      src={post.mediaUrl}
                                      alt={post.title}
                                      fallbackLabel={post.title}
                                      className="w-full h-full object-cover"
                                    />
                                  )}
                                  <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white">
                                    {post.duration || '06:40'}
                                  </span>
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold text-white line-clamp-1">{post.title}</p>
                                  <p className="text-[11px] text-stone-400 line-clamp-2 mt-0.5">{post.caption}</p>
                                </div>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {authorPhotos.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                            Photos ({authorPhotos.length})
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            {authorPhotos.map((post) => (
                              <button
                                key={post.postId}
                                type="button"
                                onClick={() =>
                                  setSheet({
                                    type: 'mediaPlayer',
                                    item: {
                                      id: post.postId,
                                      kind: post.kind,
                                      title: post.title,
                                      caption: post.caption,
                                      mediaUrl: post.mediaUrl,
                                      posterUrl: post.posterUrl,
                                      isVideo: post.isVideo,
                                      duration: post.duration,
                                      createdAtLabel: formatRelativeTimeLabel(post.createdAtMs),
                                      authorUid: post.authorUid,
                                      authorName: post.authorName,
                                      authorAvatar: post.authorAvatar,
                                      authorPublicId: post.authorPublicId,
                                    },
                                  })
                                }
                                className="rounded-xl overflow-hidden bg-[#120B07] border border-[#E6B84C]/20 text-left"
                              >
                                <div className="aspect-[4/3] w-full overflow-hidden">
                                  <ResilientImage
                                    src={post.mediaUrl}
                                    alt={post.title}
                                    fallbackLabel={post.title}
                                    className="w-full h-full object-cover"
                                  />
                                </div>
                                <p className="p-2 text-[11px] font-bold text-white line-clamp-1">
                                  {post.title}
                                </p>
                              </button>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {sheet.type === 'boostPost' && (
              <BoostPostSheet
                initialPost={sheet.post}
                availablePosts={boostablePostOptions}
                userAdPromotions={userAdPromotions}
                saPricing={saPricing}
                onSubmitAdPromotion={onSubmitAdPromotion}
                onClose={closeSheet}
                onShowToast={onShowToast}
              />
            )}

            {sheet.type === 'profileMessages' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {profile.name} · Messages
                    </h4>
                    <p className="text-[10.5px] text-stone-400">
                      Main Message Box · Request Box · MEEi System Notices
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#120B07] border border-[#E6B84C]/20">
                  {(
                    [
                      { id: 'compose', label: 'Message' },
                      { id: 'inbox', label: `Inbox (${mainInboxCount})` },
                      { id: 'request', label: `Req (${requestBoxCount})` },
                      { id: 'system', label: `Sys (${unreadSystemBoxCount})` },
                    ] as { id: 'compose' | ImBoxTab; label: string }[]
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSheet({ type: 'profileMessages', tab: t.id })}
                      className={`py-1.5 px-1 rounded-lg text-[10px] font-bold transition-colors truncate ${
                        sheet.tab === t.id
                          ? 'bg-white text-stone-950'
                          : 'text-stone-400 hover:text-white'
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {sheet.tab === 'compose' && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = profileMsgText.trim();
                      if (!clean) return;
                      onSendProfileMessage?.({
                        text: clean,
                        isFollowingOwner: isFollowingProfile,
                        isVipSender: isSubscribed,
                      });
                      setProfileMsgText('');
                      setSheet({
                        type: 'profileMessages',
                        tab: isFollowingProfile || isSubscribed ? 'inbox' : 'request',
                      });
                    }}
                    className="space-y-3"
                  >
                    <div
                      className={`p-2.5 rounded-xl border text-[11px] flex items-center justify-between gap-2 ${
                        isFollowingProfile || isSubscribed
                          ? 'bg-emerald-500/10 border-emerald-400/35 text-emerald-200'
                          : 'bg-amber-500/10 border-amber-400/35 text-amber-200'
                      }`}
                    >
                      <span className="font-semibold">
                        {isFollowingProfile || isSubscribed
                          ? 'Followed / VIP Active -> Delivers to Main Message Box'
                          : 'Not Followed & No VIP -> Delivers to Request Message Box'}
                      </span>
                      <button
                        type="button"
                        onClick={() => onToggleFollow?.('creator_profile', !isFollowingProfile)}
                        className="px-2 py-1 rounded-lg bg-white/15 text-white text-[10px] font-bold shrink-0"
                      >
                        {isFollowingProfile ? 'Unfollow' : 'Follow'}
                      </button>
                    </div>

                    <textarea
                      rows={3}
                      required
                      value={profileMsgText}
                      onChange={(e) => setProfileMsgText(e.target.value)}
                      placeholder={`Write a message to ${profile.name}...`}
                      className="w-full rounded-xl bg-[#120B07] border border-[#E6B84C]/25 px-3 py-2 text-xs text-white outline-none focus:border-white/40"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={handleOpenDirectInbox}
                        className="min-h-[40px] rounded-xl bg-[#281910] border border-[#E6B84C]/25 text-xs font-semibold text-white"
                      >
                        Open Full IM Chat
                      </button>
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-xl golden-shine-btn text-xs font-bold inline-flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Send Message</span>
                      </button>
                    </div>
                  </form>
                )}

                {sheet.tab === 'inbox' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {localDirectMessages
                      .filter((m) => m.boxType === 'inbox')
                      .map((entry) => (
                        <div
                          key={entry.id}
                          className="p-2.5 rounded-xl bg-[#120B07] border border-[#E6B84C]/20 flex items-start gap-2.5"
                        >
                          <img
                            src={entry.senderAvatar}
                            alt={entry.senderName}
                            className="w-9 h-9 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {entry.senderName}
                              </span>
                              <span className="text-[9.5px] text-stone-400">
                                {entry.timeLabel}
                              </span>
                            </div>
                            <p className="text-[11px] text-stone-300 mt-0.5">{entry.text}</p>
                          </div>
                        </div>
                      ))}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('inbox')}
                      className="w-full py-2 rounded-xl bg-white text-stone-950 text-xs font-bold"
                    >
                      Open Main Inbox in IM
                    </button>
                  </div>
                )}

                {sheet.tab === 'request' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {localDirectMessages.filter((m) => m.boxType === 'request').length === 0 ? (
                      <p className="text-xs text-stone-400 text-center py-6">
                        No pending message requests.
                      </p>
                    ) : (
                      localDirectMessages
                        .filter((m) => m.boxType === 'request')
                        .map((entry) => (
                          <div
                            key={entry.id}
                            className="p-2.5 rounded-xl bg-stone-950 border border-amber-400/30 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-bold text-white truncate">
                                {entry.senderName}
                              </span>
                              <span className="text-[9.5px] text-amber-300">Request</span>
                            </div>
                            <p className="text-[11px] text-stone-300">{entry.text}</p>
                            <div className="grid grid-cols-3 gap-1.5">
                              <button
                                type="button"
                                onClick={() => onAcceptLocalRequest?.(entry.id, false)}
                                className="py-1.5 rounded-lg bg-emerald-500/20 text-emerald-300 text-[10px] font-bold"
                              >
                                Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onAcceptLocalRequest?.(entry.id, true)}
                                className="py-1.5 rounded-lg golden-shine-btn text-[10px] font-bold"
                              >
                                Follow &amp; Accept
                              </button>
                              <button
                                type="button"
                                onClick={() => onDeclineLocalRequest?.(entry.id)}
                                className="py-1.5 rounded-lg bg-rose-500/20 text-rose-300 text-[10px] font-semibold"
                              >
                                Decline
                              </button>
                            </div>
                          </div>
                        ))
                    )}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('request')}
                      className="w-full py-2 rounded-xl bg-amber-400 text-stone-950 text-xs font-bold"
                    >
                      Open Request Box in IM
                    </button>
                  </div>
                )}

                {sheet.tab === 'system' && (
                  <div className="space-y-2 max-h-56 overflow-y-auto">
                    {[
                      ...systemNotifications.map((n) => ({
                        id: n.notifId,
                        title: n.title,
                        body: n.body,
                        read: n.read,
                      })),
                      ...localSystemAlerts.map((n) => ({
                        id: n.id,
                        title: n.title,
                        body: n.body,
                        read: n.read,
                      })),
                    ].map((n) => (
                      <button
                        key={n.id}
                        type="button"
                        onClick={() => onMarkSystemRead?.(n.id)}
                        className="w-full text-left p-2.5 rounded-xl bg-stone-950 border border-sky-400/30"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-white truncate">{n.title}</span>
                          {!n.read && (
                            <span className="w-2 h-2 rounded-full bg-sky-400 shrink-0" />
                          )}
                        </div>
                        <p className="text-[11px] text-stone-300 mt-0.5">{n.body}</p>
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => handleJumpToImBox('system')}
                      className="w-full py-2 rounded-xl bg-sky-400 text-stone-950 text-xs font-bold"
                    >
                      Open MEEi System Box in IM
                    </button>
                  </div>
                )}
              </div>
            )}

            {sheet.type === 'share' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-serif text-base font-bold">
                    Share {profile.name}
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="bg-[#120B07] border border-[#E6B84C]/20 rounded-xl p-3 flex items-center justify-between gap-2">
                  <span className="text-xs text-stone-300 truncate">
                    {profile.url}
                  </span>
                  <button
                    type="button"
                    onClick={copyLink}
                    className="inline-flex items-center gap-1.5 bg-white text-stone-950 text-xs font-bold px-3 py-1.5 rounded-full shrink-0"
                  >
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </button>
                </div>
              </div>
            )}

            {sheet.type === 'editMedia' && onUpdateProfileMedia && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-serif text-base font-bold text-white">
                      {sheet.focus === 'avatar'
                        ? 'Edit Profile Photo'
                        : 'Edit Cover Photo'}
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      Upload from device, pick a preset, or paste an image URL
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Switch between Avatar & Cover */}
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#120B07] border border-[#E6B84C]/20">
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editMedia', focus: 'avatar' })}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      sheet.focus === 'avatar'
                        ? 'bg-white text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Profile Photo
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editMedia', focus: 'banner' })}
                    className={`py-2 rounded-lg text-xs font-semibold transition-colors ${
                      sheet.focus === 'banner'
                        ? 'bg-white text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    Cover Banner
                  </button>
                </div>

                {sheet.focus === 'avatar' ? (
                  <div className="space-y-3">
                    <div className="flex items-center gap-3 bg-[#120B07] border border-[#E6B84C]/20 rounded-2xl p-3">
                      <div className="w-16 h-16 rounded-full overflow-hidden border-2 border-white shrink-0">
                        <ResilientImage
                          src={profile.avatarUrl}
                          alt="Profile preview"
                          fallbackLabel={profile.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label className="flex-1 min-h-[44px] rounded-xl bg-white text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity px-3">
                        <Upload className="w-4 h-4" />
                        <span>Upload Profile Photo</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const dataUrl = await processUploadedImage(file, 512);
                              onUpdateProfileMedia({ avatarUrl: dataUrl });
                              onShowToast('Profile photo updated');
                            } catch {
                              onShowToast('Unable to read image file');
                            }
                          }}
                        />
                      </label>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {AVATAR_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            onUpdateProfileMedia({ avatarUrl: preset.url });
                            onShowToast(`Applied ${preset.label}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#120B07] border border-[#E6B84C]/25 text-[11px] font-medium text-stone-200 hover:border-white/40"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={profile.avatarUrl}
                      onChange={(e) =>
                        onUpdateProfileMedia({ avatarUrl: e.target.value })
                      }
                      placeholder="Paste profile image URL"
                      className="w-full rounded-xl bg-[#120B07] border border-[#E6B84C]/25 px-3 py-2.5 text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="relative h-24 rounded-2xl overflow-hidden border border-white/15">
                      <ResilientImage
                        src={profile.bannerUrl}
                        alt="Cover preview"
                        fallbackLabel={profile.name}
                        className="w-full h-full object-cover"
                      />
                    </div>

                    <label className="w-full min-h-[44px] rounded-xl bg-white text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity px-3">
                      <Upload className="w-4 h-4" />
                      <span>Upload Cover Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const dataUrl = await processUploadedImage(file, 1200);
                            onUpdateProfileMedia({ bannerUrl: dataUrl });
                            onShowToast('Cover photo updated');
                          } catch {
                            onShowToast('Unable to read image file');
                          }
                        }}
                      />
                    </label>

                    <div className="flex flex-wrap gap-2">
                      {BANNER_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            onUpdateProfileMedia({ bannerUrl: preset.url });
                            onShowToast(`Applied ${preset.label}`);
                          }}
                          className="px-3 py-1.5 rounded-lg bg-[#120B07] border border-[#E6B84C]/25 text-[11px] font-medium text-stone-200 hover:border-white/40"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>

                    <input
                      type="text"
                      value={profile.bannerUrl}
                      onChange={(e) =>
                        onUpdateProfileMedia({ bannerUrl: e.target.value })
                      }
                      placeholder="Paste cover image URL"
                      className="w-full rounded-xl bg-[#120B07] border border-[#E6B84C]/25 px-3 py-2.5 text-xs text-white outline-none focus:border-white/40"
                    />
                  </div>
                )}
              </div>
            )}

            {sheet.type === 'category' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-serif text-base font-bold">
                      {sheet.item.title}
                    </h4>
                    <p className="text-xs text-stone-400">
                      {sheet.item.subtitle}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2">
                  {sheet.item.items.map((entry) => (
                    <button
                      key={entry.label}
                      type="button"
                      onClick={() => {
                        onShowToast(`Opened ${entry.label}`);
                        closeSheet();
                      }}
                      className="w-full text-left bg-[#120B07] hover:bg-[#281910] border border-[#E6B84C]/25 rounded-xl p-3 flex items-center justify-between transition-colors"
                    >
                      <div>
                        <p className="text-xs font-semibold text-white">
                          {entry.label}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {entry.meta}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sheet.type === 'video' && (
              <div>
                <div className="flex items-center justify-between mb-2.5">
                  <span className="text-[11px] font-semibold text-stone-300">
                    {featuredVideo.badge} · 14:28
                  </span>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-[#281910] border border-[#E6B84C]/25"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="relative rounded-2xl overflow-hidden bg-black aspect-video border border-white/10">
                  <ResilientImage
                    src={featuredVideo.thumbnailUrl}
                    alt={featuredVideo.title}
                    fallbackLabel={featuredVideo.title}
                    className="w-full h-full object-cover opacity-80"
                  />
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/30">
                    <div className="w-12 h-12 rounded-full bg-white text-stone-950 flex items-center justify-center shadow-lg">
                      <Play className="w-5 h-5 fill-current ml-0.5" />
                    </div>
                    <span className="mt-2 text-[11px] font-semibold bg-black/75 px-3 py-1 rounded-full">
                      {featuredVideo.title}
                    </span>
                  </div>
                </div>
                <p className="text-[14px] font-semibold text-stone-100 mt-3 leading-relaxed">
                  {featuredVideo.description}
                </p>
              </div>
            )}

            {sheet.type === 'post' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-medium text-stone-400">
                    {sheet.post.date} · {sheet.post.readTime}
                  </span>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="h-36 rounded-xl overflow-hidden mb-3">
                  <ResilientImage
                    src={sheet.post.image}
                    alt={sheet.post.title}
                    fallbackLabel={sheet.post.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h4 className="font-serif text-lg font-bold text-white">
                  {sheet.post.title}
                </h4>
                <p className="mt-2 text-[14px] font-semibold text-stone-100 leading-relaxed">
                  {sheet.post.excerpt}
                </p>
                <button
                  type="button"
                  onClick={() =>
                    openBoostPostSheet({
                      id: sheet.post.id,
                      title: sheet.post.title,
                      mediaType: 'post',
                      thumbnail: sheet.post.image,
                    })
                  }
                  className="mt-4 w-full min-h-[42px] rounded-full golden-shine-btn font-extrabold text-xs inline-flex items-center justify-center gap-1.5"
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>Boost Post (Paid Promotion)</span>
                </button>
              </div>
            )}

            {sheet.type === 'allPosts' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <h4 className="font-serif text-base font-bold">
                    All Stories ({posts.length})
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <div className="space-y-2.5">
                  {posts.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSheet({ type: 'post', post: p })}
                      className="w-full text-left flex items-center gap-3 bg-stone-950 p-2.5 rounded-xl border border-white/10"
                    >
                      <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0">
                        <ResilientImage
                          src={p.image}
                          alt={p.title}
                          fallbackLabel={p.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold text-white truncate">
                          {p.title}
                        </p>
                        <p className="text-[11px] text-stone-400 mt-0.5">
                          {p.date} · {p.readTime}
                        </p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-stone-400 shrink-0" />
                    </button>
                  ))}
                </div>
              </div>
            )}

            {sheet.type === 'cart' && (
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div>
                    <h4 className="font-serif text-base font-bold">
                      Curated Shopping Bag
                    </h4>
                    <p className="text-[11px] text-stone-400">
                      Worldwide shipping available
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {cart.length === 0 ? (
                  <div className="py-8 text-center">
                    <p className="text-xs text-stone-400">
                      Your shopping bag is empty.
                    </p>
                    <p className="text-[11px] text-stone-300 mt-1">
                      Tap + on any favorite item to add it.
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                      {cart.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between bg-stone-950 p-2.5 rounded-xl border border-white/10"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-10 h-10 rounded-lg overflow-hidden shrink-0">
                              <ResilientImage
                                src={item.image}
                                alt={item.name}
                                fallbackLabel={item.name}
                                className="w-full h-full object-cover"
                              />
                            </div>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white truncate">
                                {item.name}
                              </p>
                              <p className="text-[11px] text-stone-400 tabular-nums">
                                ${(item.price * item.qty).toFixed(2)}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 bg-stone-800 px-2 py-1 rounded-full shrink-0">
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(item.id, -1)}
                              aria-label="Decrease quantity"
                              className="w-6 h-6 flex items-center justify-center"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-semibold tabular-nums min-w-[16px] text-center">
                              {item.qty}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(item.id, 1)}
                              aria-label="Increase quantity"
                              className="w-6 h-6 flex items-center justify-center"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="mt-3 pt-3 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="text-stone-400">Subtotal</span>
                      <span className="text-base font-bold text-white tabular-nums">
                        ${subtotal.toFixed(2)}
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        onCheckout();
                        closeSheet();
                      }}
                      className="mt-3 w-full min-h-[44px] bg-white text-stone-950 font-bold text-xs rounded-full hover:opacity-90 transition-opacity"
                    >
                      Express Checkout
                    </button>
                  </>
                )}
              </div>
            )}

            {sheet.type === 'subscription' && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full golden-shine-btn flex items-center justify-center">
                      <Crown className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="font-serif text-base font-bold text-white">
                        {profile.name} Golden VIP Pass
                      </h4>
                      <p className="text-[11px] text-amber-300">
                        VIP ID · 30m/Month Private Video Call · VIP Shine Direct Inbox
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {isSubscribed ? (
                  <div className="space-y-3">
                    {/* Active VIP Golden Shine Status */}
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-[#2a1a0d] to-stone-950 border border-amber-400/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold">
                          <Crown className="w-3 h-3" />
                          <span>VIP GOLDEN SHINE ACTIVE</span>
                        </span>
                        <span className="text-[10.5px] font-semibold text-emerald-300">
                          All 5 VIP Benefits Active
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-snug">
                        Your Golden Shine badge is live on profile &amp; Direct Inbox messaging with {profile.name} is active.
                      </p>
                      <button
                        type="button"
                        onClick={handleOpenDirectInbox}
                        className="w-full min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-amber-300/35 text-xs font-bold text-amber-200 flex items-center justify-center gap-2 transition-colors"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Open Direct Inbox Message</span>
                      </button>
                    </div>

                    {/* 1. VIP User ID Privilege (1 Time / Month, Own Country Only) */}
                    <div className="p-3 rounded-2xl bg-stone-950 border border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="text-xs font-bold text-white">
                            VIP User ID Privilege (1 Time / Month)
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                          {monthlyIdChangesLeft} / 1 left
                        </span>
                      </div>

                      <div className="flex items-center justify-between text-[11px] bg-stone-900/90 border border-white/10 rounded-xl px-2.5 py-1.5">
                        <span className="text-stone-400">Active User ID:</span>
                        <span className="font-mono font-bold text-white">
                          {activeCountryOption.flag} {displayedMeeiId}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 gap-2">
                        <div className="w-full rounded-xl bg-stone-900 border border-amber-400/25 px-2.5 py-2 text-xs text-amber-200 flex items-center justify-between">
                          <span>
                            {activeCountryOption.flag} {activeCountryOption.label}
                          </span>
                          <span className="text-[10px] font-bold text-amber-300 uppercase">
                            Own Country Locked
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={svipSlug}
                            onChange={(e) =>
                              setSvipSlug(e.target.value.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 14))
                            }
                            placeholder="New ID (e.g. KING007)"
                            className="flex-1 min-w-0 rounded-xl bg-stone-900 border border-white/15 px-2.5 py-2 text-xs font-mono text-white outline-none focus:border-amber-400"
                          />
                          <button
                            type="button"
                            disabled={svipSaving || monthlyIdChangesLeft <= 0 || svipSlug.trim().length < 3}
                            onClick={async () => {
                              setSvipSaving(true);
                              const ok = await onChangeSvipId?.(svipCountry, svipSlug);
                              if (ok) setSvipSlug('');
                              setSvipSaving(false);
                            }}
                            className="px-3 min-h-[36px] rounded-xl golden-shine-btn text-[11px] font-bold shrink-0 disabled:opacity-50"
                          >
                            {svipSaving ? 'Saving...' : 'Change ID'}
                          </button>
                        </div>
                      </div>
                      <p className="text-[10px] text-stone-400">
                        Change your User ID Once In a every month — own country User IDs only.
                      </p>
                    </div>

                    {/* 2. Total 30 Mins/Month Creator Video Call + ₹100 / 30 Mins Top-Up */}
                    <div className="p-3 rounded-2xl bg-stone-950 border border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Video className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="text-xs font-bold text-white">
                            Total 30Mins/Month Creator Video Call
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-emerald-300 tabular-nums">
                          30 mins/mo VIP
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs">
                        <div className="p-2 rounded-xl bg-stone-900 border border-white/10">
                          <p className="text-[10px] text-stone-400">Monthly Free Left</p>
                          <p className="font-mono font-bold text-amber-300 tabular-nums mt-0.5">
                            {formatTimerMmSs(monthlyVideoRemainingSec)} / 30:00
                          </p>
                        </div>
                        <div className="p-2 rounded-xl bg-stone-900 border border-white/10">
                          <p className="text-[10px] text-stone-400">Purchased Balance</p>
                          <p className="font-mono font-bold text-emerald-300 tabular-nums mt-0.5">
                            {Math.floor(extraVideoRemainingSec / 60)}m {extraVideoRemainingSec % 60}s
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-stone-900 border border-amber-400/20 text-[10.5px]">
                        <span className="text-stone-300">
                          Creator Available: <strong className="text-amber-300">{activeCreatorVideoSlot}</strong>
                        </span>
                        <span
                          className={`font-bold ${
                            isCreatorAvailableNow ? 'text-emerald-300' : 'text-amber-400'
                          }`}
                        >
                          {isCreatorAvailableNow ? 'Available Now' : 'Outside Slot'}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={handleOpenDirectInbox}
                          className="min-h-[38px] rounded-xl bg-stone-800 hover:bg-stone-700 text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          <Video className="w-3.5 h-3.5 text-amber-300" />
                          <span>Video Call</span>
                        </button>
                        <button
                          type="button"
                          disabled={buyingVideoPack}
                          onClick={async () => {
                            setBuyingVideoPack(true);
                            await onBuyExtraVideoPack?.();
                            setBuyingVideoPack(false);
                          }}
                          className="min-h-[38px] rounded-xl golden-shine-btn text-[10.5px] font-bold flex items-center justify-center gap-1 disabled:opacity-60 px-2"
                        >
                          <span>
                            {buyingVideoPack
                              ? 'Adding...'
                              : `+30 Mins · ₹${videoPackGst.baseAmount} + ₹${videoPackGst.gstAmount} GST (₹${videoPackGst.totalAmount})`}
                          </span>
                        </button>
                      </div>
                      <p className="text-[10px] text-stone-400">
                        After 30 mins finish, buy 30 extra mins for ₹{EXTRA_VIDEO_PACK_INR} (+ 18% GST = ₹{videoPackGst.totalAmount.toFixed(2)}).
                      </p>
                    </div>
                  </div>
                ) : (
                  <>
                    {/* Paid Subscription Pricing Cards (Service Price + 18% GST Extra) */}
                    <div className="grid grid-cols-2 gap-2.5">
                      <button
                        type="button"
                        onClick={() => setSelectedTier('monthly')}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selectedTier === 'monthly'
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-white/10 bg-stone-950'
                        }`}
                      >
                        <p className="text-[11px] font-semibold text-stone-300">
                          Monthly Pass
                        </p>
                        <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                          ${monthlyGst.totalAmount.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400 tabular-nums">
                          Base ${monthlyGst.baseAmount.toFixed(2)} + 18% GST (${monthlyGst.gstAmount.toFixed(2)})
                        </p>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedTier('annual')}
                        className={`p-3 rounded-xl border text-left transition-colors ${
                          selectedTier === 'annual'
                            ? 'border-amber-400 bg-amber-500/10'
                            : 'border-white/10 bg-stone-950'
                        }`}
                      >
                        <p className="text-[11px] font-semibold text-amber-300">
                          Annual · Save 25%
                        </p>
                        <p className="text-lg font-bold text-white tabular-nums mt-0.5">
                          ${annualGst.totalAmount.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400 tabular-nums">
                          Base ${annualGst.baseAmount.toFixed(2)} + 18% GST (${annualGst.gstAmount.toFixed(2)})
                        </p>
                      </button>
                    </div>

                    {/* 5 Core Paid Subscription Benefits */}
                    <div className="bg-stone-950 p-3 rounded-2xl border border-amber-400/25 space-y-2.5">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                        Included Golden VIP Benefits
                      </p>

                      <div className="space-y-2 text-xs text-stone-200">
                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Globe className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              1. VIP User ID Privilege (1 Time / Month)
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Change your User ID Once In a every month
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Video className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              2. Total 30Mins/Month Creator Video Call
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Video call subscribed creator 30mins monthly. After 30 mins finish, buy 30 extra mins for ₹100.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Crown className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              3. VIP Golden Shine Badge on Profile
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Glowing Golden Shine VIP badge displayed right on your profile &amp; chats.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <MessageCircle className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              4. Direct Inbox Message Access
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Send private direct inbox messages anytime with priority creator access.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Calendar className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              5. This creator available between {activeCreatorVideoSlot}
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Creator receives VIP video calls only during this 4-hour daily window.
                            </p>
                          </div>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isSubscribing}
                      onClick={() => {
                        const chosen =
                          selectedTier === 'monthly' ? monthlyGst : annualGst;
                        onSubscribeVip?.(
                          selectedTier,
                          chosen.totalAmount,
                          chosen.baseAmount,
                          chosen.gstAmount
                        );
                      }}
                      className="w-full min-h-[46px] rounded-full golden-shine-btn font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Crown className="w-4 h-4" />
                      <span>
                        {isSubscribing
                          ? 'Activating Golden VIP...'
                          : `Activate VIP · $${(selectedTier === 'monthly'
                              ? monthlyGst.totalAmount
                              : annualGst.totalAmount
                            ).toFixed(2)} (incl. 18% GST)`}
                      </span>
                    </button>
                  </>
                )}
              </div>
            )}

            {sheet.type === 'legal' && (
              <div>
                <div className="flex items-center justify-between mb-2">
                  <h4 className="font-serif text-base font-bold">
                    {sheet.title}
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-stone-800"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
                <p className="text-xs text-stone-300 leading-relaxed">
                  {profile.name} Studio respects your privacy. All Reels, Long Videos, Posts, and Direct Messages stay protected under MEEi privacy controls.
                </p>
              </div>
            )}
          </div>
        </>
      )}

      {/* Single-Tap Opening Ad Publisher Profile Viewer */}
      {viewedOpeningAdPublisher && (
        <div className="absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3">
          <div className="w-full max-w-[350px] rounded-2xl bg-[#18120e] border border-amber-400/50 p-4 space-y-3 text-white shadow-2xl">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-amber-300 to-amber-600 text-stone-950 font-black flex items-center justify-center text-sm shrink-0">
                  {viewedOpeningAdPublisher.ownerName.slice(0, 2).toUpperCase()}
                </div>
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                    Sponsored Spotlight Profile
                  </p>
                  <h4 className="text-sm font-extrabold text-white truncate">
                    {viewedOpeningAdPublisher.ownerName}
                  </h4>
                  <p className="text-[10.5px] font-mono text-stone-300">
                    ID: {viewedOpeningAdPublisher.publicId || getMeeiPublicId(viewedOpeningAdPublisher.ownerUid)}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClearViewedOpeningAdPublisher}
                aria-label="Close publisher card"
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-stone-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-[11px] text-stone-300 bg-black/40 border border-white/10 rounded-xl px-3 py-2">
              Campaign: <span className="font-semibold text-white">{viewedOpeningAdPublisher.adTitle}</span>
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => {
                  onToggleFollow?.(viewedOpeningAdPublisher.ownerUid, true);
                  onShowToast(`Following ${viewedOpeningAdPublisher.ownerName}`);
                }}
                className="min-h-[38px] rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white cursor-pointer"
              >
                Follow Profile
              </button>
              <button
                type="button"
                onClick={() => {
                  onClearViewedOpeningAdPublisher?.();
                  handleOpenProfileMessage('compose');
                }}
                className="min-h-[38px] rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
              >
                Direct Message
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const activeInnerContent = showSettingsHub.open ? (
    <MeeiSettingsHub
      theme={theme}
      themeKey={activeThemeKey}
      appearanceMode={appearanceMode}
      onChangeAppearanceMode={(m) => onChangeAppearanceMode?.(m)}
      onChangeThemeKey={(k) => onChangeThemeKey?.(k)}
      user={user}
      profile={profile}
      meeiPublicId={displayedMeeiId}
      isMainAdmin={Boolean(roleInfo?.isMainAdmin)}
      onSaveProfileDetails={(updates) => onSaveProfileDetails?.(updates)}
      onOpenAvatarCoverEditor={() => {
        setShowSettingsHub({ open: false });
        setActiveAppTab('profile');
        setSheet({ type: 'editMedia', focus: 'avatar' });
      }}
      privacy={userPrivacy}
      onUpdatePrivacy={async (next) => {
        await onUpdatePrivacy?.(next);
      }}
      onConfirmAge={async (ageYears) => {
        await onConfirmAge?.(ageYears);
      }}
      notificationPrefs={notificationPrefs}
      onSaveNotificationPrefs={async (next) => {
        await onSaveNotificationPrefs?.(next);
      }}
      blockedAccounts={blockedAccounts}
      onBlockAccount={async (params) => {
        await onBlockAccount?.(params);
      }}
      onUnblockAccount={async (blockId) => {
        await onUnblockAccount?.(blockId);
      }}
      legalPolicies={legalPolicies}
      grievanceTickets={grievanceTickets}
      publishedJobs={publishedJobs}
      allAdminJobs={allAdminJobs}
      userJobApplications={userJobApplications}
      allAdminJobApplications={allAdminJobApplications}
      onSignOut={() => {
        setShowSettingsHub({ open: false });
        onSignOut?.();
      }}
      onClose={() => setShowSettingsHub({ open: false })}
      onShowToast={onShowToast}
      initialSection={showSettingsHub.initialSection}
    />
  ) : studioOverlay.open ? (
    <MeeiCreatorStudio
      user={user}
      profileName={profile.name}
      profileAvatar={profile.avatarUrl}
      meeiPublicId={displayedMeeiId}
      initialScreen={studioOverlay.initialScreen}
      initialFlow={studioOverlay.initialFlow}
      watchingRoom={studioOverlay.watchingRoom}
      publicLiveRooms={publicLiveRooms}
      theme={theme}
      isLightMode={isGalaLight}
      isAdmin={Boolean((roleInfo ? roleInfo.isMainAdmin : isAdmin) && !publicPreviewAsUser)}
      virtualGifts={virtualGifts}
      userWallet={userWallet}
      saMarquee={streamPopupMarquee || saMarquee}
      streamPopupMarquee={streamPopupMarquee || saMarquee}
      saModerations={saModerations}
      canAccessLive18Plus={canAccessLive18Plus}
      isPermanentlyUnder18={isPermanentlyUnder18}
      userPrivacy={userPrivacy}
      followedUids={followedUids}
      messengerUnreadCount={imUnreadCount}
      onUpdatePrivacy={onUpdatePrivacy}
      onPurchaseDiamonds={onPurchaseDiamonds}
      onToggleFollow={(targetUid, nextFollow) =>
        onToggleFollow?.(targetUid, nextFollow)
      }
      onOpenProfile={() => {
        setSuspendedStudio(null);
        setStudioOverlay({
          open: false,
          initialScreen: 'live_setup',
          watchingRoom: null,
        });
        setActiveAppTab('profile');
      }}
      onOpenAdminPanel={(tab, giftCategory) => {
        onOpenAdminPanel?.(tab || 'sa_hub', giftCategory);
      }}
      onOpenMessenger={(opts) => {
        suspendStudioFor(() => {
          setShowCreatorCenter(false);
          setImBoxJumpTab(opts?.boxTab || 'inbox');
          if (opts?.peer) {
            const p = opts.peer;
            setInitialMessengerPeer({
              uid: p.uid,
              displayName: p.displayName,
              photoURL: p.photoURL,
            });
            if (
              user &&
              p.initialText?.trim() &&
              !p.uid.startsWith('cand_') &&
              !p.uid.startsWith('pk_')
            ) {
              void ensureDirectThread({
                currentUser: {
                  uid: user.uid,
                  displayName: user.displayName || profile.name,
                  photoURL: user.photoURL || profile.avatarUrl,
                },
                peerUser: {
                  uid: p.uid,
                  displayName: p.displayName,
                  photoURL: p.photoURL || '',
                },
                source: 'profile',
              })
                .then((threadId) =>
                  sendDirectMessage({
                    threadId,
                    senderUid: user.uid,
                    senderName: user.displayName || profile.name,
                    type: 'text',
                    text: p.initialText!.trim(),
                  })
                )
                .catch(() => {});
            }
          }
          setActiveAppTab('im');
        }, opts?.returnFlow);
      }}
      onOpenCreatorCenter={(returnFlow) => {
        suspendStudioFor(() => {
          setShowCreatorCenter(true);
        }, returnFlow);
      }}
      onOpenGame={(game, returnFlow) => {
        suspendStudioFor(() => {
          setShowCreatorCenter(false);
          setRequestedGameType(game);
          setActiveAppTab('games');
        }, returnFlow);
      }}
      onSendDirectMessage={(targetName, targetUid, text) => {
        if (text.trim()) {
          onSendProfileMessage?.({
            text: `@${targetName}: ${text.trim()}`,
            isFollowingOwner: followedUids.includes(targetUid),
            isVipSender: Boolean(isSubscribed),
          });
        }
        setStudioOverlay({
          open: false,
          initialScreen: 'live_setup',
          watchingRoom: null,
        });
        handleOpenProfileMessage('compose');
        onShowToast(`Direct message ready for ${targetName}`);
      }}
      onClose={() => {
        setSuspendedStudio(null);
        setStudioOverlay({
          open: false,
          initialScreen: 'live_setup',
          watchingRoom: null,
        });
      }}
      onShowToast={onShowToast}
    />
  ) : showCreatorCenter ? (
    <CreatorCenterView
      state={state}
      user={user}
      isVipSubscribed={isSubscribed}
      onOpenVipUpgrade={() => {
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
        setSheet({ type: 'subscription' });
      }}
      onBackToProfile={() => {
        setSuspendedStudio(null);
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
      }}
      existingApplications={existingApplications}
      onSubmitPremiumApplication={
        onSubmitPremiumApplication || (async () => null)
      }
      creatorVideoCallSlot={activeCreatorVideoSlot}
      onUpdateCreatorVideoCallSlot={onUpdateCreatorVideoCallSlot}
      onOpenCreatorStudio={() => openCreatorStudio('live_setup')}
      openedFromStudio={Boolean(suspendedStudio)}
      onReturnToStudio={resumeSuspendedStudio}
      userWallet={userWallet}
      onShowToast={onShowToast}
      saWalletCredits={saWalletCredits}
      userModeration={
        saModerations.find(
          (m) =>
            m.targetId === displayedMeeiId ||
            (user?.uid && m.targetId === user.uid)
        ) || null
      }
      meeiPublicId={displayedMeeiId}
      isAdmin={hasAdminPanelAccess && !publicPreviewAsUser}
      onOpenAdminPanel={() => {
        setShowCreatorCenter(false);
        onCloseExternalCenter?.();
        onOpenAdminPanel?.('wallet_center');
      }}
      onOpenSvipPanel={onOpenSvipPanel}
      themeKey={state.themeKey}
      onChangeThemeKey={onChangeThemeKey}
      onPurchaseDiamonds={onPurchaseDiamonds}
    />
  ) : (
    innerContent
  );

  if (isStandaloneMobile) {
    return (
      <div className="w-full h-full flex flex-col">{activeInnerContent}</div>
    );
  }

  return (
    <div className="flex flex-col items-center w-full">
      {/* iOS vs Android Device Segmented Switch */}
      <div className="mb-4 flex items-center gap-1 p-1 rounded-xl bg-stone-200/80 dark:bg-stone-800 border border-stone-300/60 dark:border-stone-700">
        <button
          type="button"
          onClick={() => onChangePlatform('ios')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
            platform === 'ios'
              ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{userPrivacy.hideDeviceModel ? 'iOS · Hidden' : 'iOS · iPhone 16 Pro'}</span>
        </button>
        <button
          type="button"
          onClick={() => onChangePlatform('android')}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[36px] ${
            platform === 'android'
              ? 'bg-white dark:bg-stone-950 text-stone-950 dark:text-white shadow-sm'
              : 'text-stone-600 dark:text-stone-400 hover:text-stone-900 dark:hover:text-white'
          }`}
        >
          <Smartphone className="w-3.5 h-3.5" />
          <span>{userPrivacy.hideDeviceModel ? 'Android · Hidden' : 'Android · Pixel 9 Pro'}</span>
        </button>
      </div>

      {/* Realistic iOS / Android Hardware Shell */}
      <div
        className={`relative w-full max-w-[396px] h-[740px] shadow-[0_24px_70px_rgba(0,0,0,0.45)] overflow-hidden flex flex-col border-[9px] transition-all duration-200 ${
          platform === 'ios'
            ? 'rounded-[48px] border-stone-800 dark:border-stone-700'
            : 'rounded-[34px] border-neutral-800 dark:border-neutral-700'
        }`}
        style={{
          backgroundColor: studioOverlay.open
            ? '#090503'
            : showCreatorCenter
              ? '#171311'
              : theme.canvasBg,
        }}
      >
        {/* Top OS Hardware Status Bar */}
        <div className="flex items-center justify-between px-7 pt-3 pb-1 text-[11px] font-semibold text-white/95 absolute top-0 inset-x-0 z-30 pointer-events-none">
          <span>9:41</span>
          {platform === 'ios' ? (
            <div className="w-24 h-6 bg-black rounded-full border border-white/10" />
          ) : (
            <div className="w-4 h-4 bg-black rounded-full border border-white/15" />
          )}
          <div className="flex items-center gap-1.5">
            <span>{platform === 'android' ? '5G' : 'LTE'}</span>
            <div className="w-5 h-2.5 border border-white/80 rounded-[3px] p-[1px] flex items-center">
              <div className="w-full h-full bg-white rounded-[1px]" />
            </div>
          </div>
        </div>

        {/* Viewport Body */}
        <div className="flex-1 min-h-0 relative">{activeInnerContent}</div>

        {/* Bottom System Gesture Indicator */}
        <div
          className="h-5 flex items-center justify-center shrink-0 pointer-events-none"
          style={{
            backgroundColor: studioOverlay.open
              ? '#090503'
              : showCreatorCenter
                ? '#171311'
                : theme.canvasBg,
          }}
        >
          <div
            className={`rounded-full opacity-45 ${
              platform === 'ios' ? 'w-28 h-1 bg-white' : 'w-20 h-1 bg-white'
            }`}
          />
        </div>
      </div>
    </div>
  );
};
