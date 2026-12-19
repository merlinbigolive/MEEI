import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  Briefcase,
  Calendar,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Clapperboard,
  Compass,
  Crown,
  FilePlus2,
  Film,
  Gamepad2,
  Globe,
  Home,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MapPin,
  Maximize2,
  MessageCircle,
  MoreHorizontal,
  Pencil,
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
  Volume2,
  VolumeX,
  X,
  Copy,
  Megaphone,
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
  FeaturedVideo,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobPostingRecord,
  LegalPolicySection,
  MessageNotificationSettings,
  QuickHubItem,
  SocialLink,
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
  getUserIdChangeStatus,
  isWithinCreatorVideoCallSlot,
  LiveRoomRecord,
  MONTHLY_FREE_VIP_VIDEO_SECONDS,
  normalizeCreatorVideoCallSlot,
  OpeningAdRecord,
  OWN_COUNTRY_CODE,
  PremiumApplicationRecord,
  PRIME_HOST_MONTHLY_INR,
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
import type {
  ImBoxTab,
  LocalProfileMessageEntry,
  LocalSystemAlert,
} from './MeeiMessengerHub';
import type { StudioScreenId } from './MeeiCreatorStudio';
import type { BoostablePostOption } from './BoostPostSheet';
import type { SettingsSectionId } from './MeeiSettingsHub';
import { ResilientImage } from './ResilientImage';

const MeeiFeedView = React.lazy(() =>
  import('./MeeiFeedView').then((m) => ({ default: m.MeeiFeedView }))
);
const MeeiSearchView = React.lazy(() =>
  import('./MeeiSearchView').then((m) => ({ default: m.MeeiSearchView }))
);
const MeeiGamesHub = React.lazy(() =>
  import('./MeeiGamesHub').then((m) => ({ default: m.MeeiGamesHub }))
);
const MeeiMessengerHub = React.lazy(() =>
  import('./MeeiMessengerHub').then((m) => ({ default: m.MeeiMessengerHub }))
);
const MeeiCreatorStudio = React.lazy(() =>
  import('./MeeiCreatorStudio').then((m) => ({ default: m.MeeiCreatorStudio }))
);
const MeeiLiveView = React.lazy(() =>
  import('./MeeiLiveView').then((m) => ({ default: m.MeeiLiveView }))
);
const CreatorCenterView = React.lazy(() =>
  import('./CreatorCenterView').then((m) => ({ default: m.CreatorCenterView }))
);
const BoostPostSheet = React.lazy(() =>
  import('./BoostPostSheet').then((m) => ({ default: m.BoostPostSheet }))
);
const MeeiSettingsHub = React.lazy(() =>
  import('./MeeiSettingsHub').then((m) => ({ default: m.MeeiSettingsHub }))
);
import {
  ACTIVE_COVER_IDX_STORAGE_KEY,
  ACTIVE_COVER_VIDEO_BLOB_URLS,
  COVER_SLOTS_SYNC_EVENT,
  deleteCoverBlobFromIdb,
  loadCoverBlobFromIdb,
  saveCoverBlobToIdb,
} from '../utils/coverVideoStore';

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
const PROFILE_STORIES_STORAGE_KEY = 'meei_profile_stories_v1';
const PROFILE_COVERS_STORAGE_KEY = 'meei_profile_covers_v1';

interface LocalProfileStoryItem {
  id: string;
  url: string;
  isVideo: boolean;
  caption: string;
  tags: string;
  timeAgo: string;
}

interface CoverSlotItem {
  id: string;
  type: 'image' | 'video';
  url: string;
  label: string;
}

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
  isBlueTickVerified?: boolean;
  isPurchasingBlueTick?: boolean;
  onPurchaseBlueTick?: () => Promise<void> | void;
  subscribedHostNames?: string[];
  vipPerks?: VipMemberPerksRecord | null;
  onSubscribeVip?: (
    tier: 'monthly' | 'annual',
    priceUsd: number,
    basePriceUsd?: number,
    gstUsd?: number,
    hostName?: string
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
    bannerMediaType?: 'image' | 'video';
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
  onUpdateCreatorSections?: (
    updates: Partial<
      Pick<
        CreatorAppState,
        'socials' | 'quickHub' | 'featuredVideo' | 'posts' | 'footer' | 'profile'
      >
    >
  ) => void;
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
  | { type: 'editProfile' }
  | { type: 'editUserId' }
  | { type: 'coverManager' }
  | { type: 'editSocials'; tab: 'socials' | 'website' }
  | { type: 'editCategories' }
  | { type: 'editFeatured' }
  | { type: 'editPosts' }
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
  | { type: 'subscription'; targetHostName?: string; targetHostUid?: string }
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
  isBlueTickVerified = false,
  isPurchasingBlueTick = false,
  onPurchaseBlueTick,
  subscribedHostNames = [],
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
  onUpdateCreatorSections,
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
  const [draftUserId, setDraftUserId] = useState<string>('');
  const [savingUserId, setSavingUserId] = useState(false);
  const [buyingVideoPack, setBuyingVideoPack] = useState(false);
  const [openDirectInboxTrigger, setOpenDirectInboxTrigger] = useState(false);
  const [imBoxJumpTab, setImBoxJumpTab] = useState<ImBoxTab | null>(null);

  const handleConsumedInitialGame = React.useCallback(() => {
    setRequestedGameType(null);
  }, []);
  const handleConsumedDirectCreatorTrigger = React.useCallback(() => {
    setOpenDirectInboxTrigger(false);
  }, []);
  const handleConsumedBoxTab = React.useCallback(() => {
    setImBoxJumpTab(null);
  }, []);
  const handleConsumedInitialPeerChat = React.useCallback(() => {
    setInitialMessengerPeer(null);
  }, []);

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

  const [uploadStudioTab, setUploadStudioTab] = useState<'story' | 'post' | 'longvideo'>('post');
  const [uploadPhotoReelSubType, setUploadPhotoReelSubType] = useState<'photo' | 'reel'>('photo');
  const [newPostTitle, setNewPostTitle] = useState('');
  const [newPostCaption, setNewPostCaption] = useState('');
  const [newPostTags, setNewPostTags] = useState('');
  const [newPostMediaUrl, setNewPostMediaUrl] = useState<string>('');
  const [newPostPosterUrl, setNewPostPosterUrl] = useState<string>('');
  const [newPostFile, setNewPostFile] = useState<File | null>(null);
  const [newPostThumbFile, setNewPostThumbFile] = useState<File | null>(null);
  const [newPostIsVideo, setNewPostIsVideo] = useState<boolean>(false);
  const [newPostDuration, setNewPostDuration] = useState<string>('0:30');
  const [studioSetFeaturedVideo, setStudioSetFeaturedVideo] = useState<boolean>(true);
  const [publishingPost, setPublishingPost] = useState<boolean>(false);
  const [featuredVideoStreamUrl, setFeaturedVideoStreamUrl] = useState<string>('');
  const [uploadedStories, setUploadedStories] = useState<LocalProfileStoryItem[]>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_STORIES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as LocalProfileStoryItem[];
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore
    }
    return [];
  });
  const [coverSlots, setCoverSlots] = useState<CoverSlotItem[]>(() => {
    try {
      const saved = localStorage.getItem(PROFILE_COVERS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as CoverSlotItem[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.slice(0, 3).map((item) =>
            item.url.includes('assets.mixkit.co/videos/preview/mixkit-waves-in-the-water')
              ? { ...item, type: 'video', url: '/intro.mp4', label: '9:16 Motion Cover' }
              : item
          );
        }
      }
    } catch {
      // Ignore
    }
    return [
      {
        id: 'cov-1',
        type: 'image',
        url: state.profile.bannerUrl || GENERATED_IMAGES.heroBanner,
        label: 'Primary Cover',
      },
      {
        id: 'cov-2',
        type: 'video',
        url: '/intro.mp4',
        label: '9:16 Motion Cover',
      },
      {
        id: 'cov-3',
        type: 'image',
        url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=85',
        label: 'Amalfi Golden Coast',
      },
    ];
  });
  const [activeCoverIdx, setActiveCoverIdx] = useState<number>(() => {
    try {
      const savedIdx = Number(localStorage.getItem(ACTIVE_COVER_IDX_STORAGE_KEY));
      if (Number.isInteger(savedIdx) && savedIdx >= 0 && savedIdx <= 2) {
        return savedIdx;
      }
    } catch {
      // Ignore
    }
    return 0;
  });
  const [isCoverMuted, setIsCoverMuted] = useState<boolean>(true);
  const coverVideoRef = React.useRef<HTMLVideoElement | null>(null);
  const idbHydratedRef = React.useRef<boolean>(false);

  // New Profile modal drafts
  const [draftProfName, setDraftProfName] = useState(state.profile.name);
  const [draftProfTagline, setDraftProfTagline] = useState(state.profile.tagline);
  const [draftProfBio, setDraftProfBio] = useState(state.profile.bio);
  const [draftProfScript, setDraftProfScript] = useState(state.profile.scriptText);
  const [draftSocialUrls, setDraftSocialUrls] = useState<Record<string, string>>({});
  const [draftWebsiteUrl, setDraftWebsiteUrl] = useState(state.profile.url);
  const [draftCategories, setDraftCategories] = useState<QuickHubItem[]>(state.quickHub);
  const [draftFeatTitle, setDraftFeatTitle] = useState(state.featuredVideo.title);
  const [draftFeatDesc, setDraftFeatDesc] = useState(state.featuredVideo.description);

  const [profileMsgText, setProfileMsgText] = useState('');
  const [isCoverExpanded, setIsCoverExpanded] = useState(false);
  const [storyViewerOpen, setStoryViewerOpen] = useState(false);
  const [activeStoryIndex, setActiveStoryIndex] = useState(0);
  const [storyReplyText, setStoryReplyText] = useState('');
  const [avatarDragOffset, setAvatarDragOffset] = useState(0);
  const avatarDragRef = React.useRef<{
    active: boolean;
    startY: number;
    deltaY: number;
    didDrag: boolean;
  }>({ active: false, startY: 0, deltaY: 0, didDrag: false });
  const coverPullRef = React.useRef<{
    active: boolean;
    startY: number;
    deltaY: number;
  }>({ active: false, startY: 0, deltaY: 0 });
  const [coverRestorePullPx, setCoverRestorePullPx] = useState(0);
  const profileScrollRef = React.useRef<HTMLDivElement | null>(null);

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

  React.useEffect(() => {
    try {
      const serializable = uploadedStories.filter(
        (s) => !s.url.startsWith('blob:')
      );
      localStorage.setItem(
        PROFILE_STORIES_STORAGE_KEY,
        JSON.stringify(serializable)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [uploadedStories]);

  React.useEffect(() => {
    let cancelled = false;
    (async () => {
      const hasPendingIdb = coverSlots.some((c) => c.url.startsWith('idb://'));
      if (!hasPendingIdb) {
        idbHydratedRef.current = true;
        return;
      }
      const nextSlots = [...coverSlots];
      let changed = false;
      let restoredActiveBanner: { url: string; type: 'image' | 'video' } | null = null;
      for (let i = 0; i < nextSlots.length; i += 1) {
        const slot = nextSlots[i];
        if (!slot?.url.startsWith('idb://')) continue;
        const blob = await loadCoverBlobFromIdb(slot.id);
        if (cancelled) return;
        if (blob) {
          const freshUrl = URL.createObjectURL(blob);
          ACTIVE_COVER_VIDEO_BLOB_URLS.add(freshUrl);
          nextSlots[i] = { ...slot, url: freshUrl };
          changed = true;
          if (i === activeCoverIdx) {
            restoredActiveBanner = { url: freshUrl, type: slot.type };
          }
        } else {
          nextSlots[i] = {
            ...slot,
            type: 'video',
            url: '/intro.mp4',
            label: slot.label || '9:16 Motion Cover',
          };
          changed = true;
          if (i === activeCoverIdx) {
            restoredActiveBanner = { url: '/intro.mp4', type: 'video' };
          }
        }
      }
      if (cancelled) return;
      idbHydratedRef.current = true;
      if (changed) {
        setCoverSlots(nextSlots);
        if (restoredActiveBanner) {
          onUpdateProfileMedia?.({
            bannerUrl: restoredActiveBanner.url,
            bannerMediaType: restoredActiveBanner.type,
          });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // Run once on mount to rehydrate IndexedDB cover videos
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  React.useEffect(() => {
    const onSync = (ev: Event) => {
      const detail = (ev as CustomEvent<{ slots?: CoverSlotItem[]; activeIdx?: number }>).detail;
      if (detail?.slots && Array.isArray(detail.slots)) {
        setCoverSlots(detail.slots);
      }
      if (typeof detail?.activeIdx === 'number') {
        setActiveCoverIdx(detail.activeIdx);
      }
    };
    window.addEventListener(COVER_SLOTS_SYNC_EVENT, onSync);
    return () => window.removeEventListener(COVER_SLOTS_SYNC_EVENT, onSync);
  }, []);

  React.useEffect(() => {
    try {
      const serializable = coverSlots.map((c) =>
        c.url.startsWith('blob:') ? { ...c, url: `idb://${c.id}` } : c
      );
      if (serializable.length > 0) {
        localStorage.setItem(
          PROFILE_COVERS_STORAGE_KEY,
          JSON.stringify(serializable)
        );
      }
      localStorage.setItem(ACTIVE_COVER_IDX_STORAGE_KEY, String(activeCoverIdx));
    } catch {
      // Ignore storage quota errors
    }
  }, [coverSlots, activeCoverIdx]);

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
      setPublicLiveRooms((prev) => (prev.length === 0 ? prev : []));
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
  const monthlyPrice = PRIME_HOST_MONTHLY_INR;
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
    vipPerks?.customMeeiId || (user?.uid ? getMeeiPublicId(user.uid) : '104829');
  const idChangeStatus = getUserIdChangeStatus(vipPerks, isSubscribed);
  const matchingCoverSlot = coverSlots.find((c) => c.url === profile.bannerUrl);
  const isBannerVideo = Boolean(
    profile.bannerMediaType === 'video' ||
      matchingCoverSlot?.type === 'video' ||
      ACTIVE_COVER_VIDEO_BLOB_URLS.has(profile.bannerUrl) ||
      /\.(mp4|webm|mov|m4v)(\?|$)/i.test(profile.bannerUrl) ||
      profile.bannerUrl.startsWith('data:video/')
  );

  const broadcastCoverSlotsSync = React.useCallback(
    (nextSlots: CoverSlotItem[], nextActiveIdx: number) => {
      window.dispatchEvent(
        new CustomEvent(COVER_SLOTS_SYNC_EVENT, {
          detail: { slots: nextSlots, activeIdx: nextActiveIdx },
        })
      );
    },
    []
  );

  const attemptPlayCoverVideo = React.useCallback(
    (videoEl: HTMLVideoElement | null) => {
      if (!videoEl) return;
      videoEl.defaultMuted = true;
      videoEl.muted = isCoverMuted;
      videoEl.playsInline = true;
      const playPromise = videoEl.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          videoEl.defaultMuted = true;
          videoEl.muted = true;
          setIsCoverMuted(true);
          videoEl.play().catch(() => {});
        });
      }
    },
    [isCoverMuted]
  );

  React.useEffect(() => {
    if (!idbHydratedRef.current) return;
    if (
      profile.bannerUrl.startsWith('blob:') &&
      !ACTIVE_COVER_VIDEO_BLOB_URLS.has(profile.bannerUrl) &&
      !coverSlots.some((c) => c.url === profile.bannerUrl)
    ) {
      const fallbackSlot = coverSlots.find((c) => !c.url.startsWith('blob:') && !c.url.startsWith('idb://'));
      const fallback = fallbackSlot?.url || GENERATED_IMAGES.heroBanner;
      onUpdateProfileMedia?.({
        bannerUrl: fallback,
        bannerMediaType: fallbackSlot?.type || 'image',
      });
    }
  }, [profile.bannerUrl, coverSlots, onUpdateProfileMedia]);

  React.useEffect(() => {
    if (activeAppTab !== 'profile' || !isBannerVideo) return;
    attemptPlayCoverVideo(coverVideoRef.current);
  }, [activeAppTab, profile.bannerUrl, isBannerVideo, isCoverExpanded, isCoverMuted, attemptPlayCoverVideo]);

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

  const openCreatorUploadStudio = (
    tab: 'story' | 'post' | 'longvideo' = 'post',
    subType: 'photo' | 'reel' = 'photo'
  ) => {
    setUploadStudioTab(tab);
    setUploadPhotoReelSubType(subType);
    setNewPostTitle('');
    setNewPostCaption('');
    setNewPostTags('');
    setNewPostMediaUrl('');
    setNewPostPosterUrl('');
    setNewPostFile(null);
    setNewPostThumbFile(null);
    setNewPostIsVideo(tab === 'longvideo' || (tab === 'post' && subType === 'reel'));
    setNewPostDuration(tab === 'longvideo' ? '12:40' : '0:30');
    setStudioSetFeaturedVideo(true);
    setSheet({ type: 'createMenu', mode: 'create_post' });
  };

  const openCreatePostComposer = (initialKind: ProfileMediaKind = 'post') => {
    if (initialKind === 'long_video') {
      openCreatorUploadStudio('longvideo', 'photo');
    } else if (initialKind === 'reel') {
      openCreatorUploadStudio('post', 'reel');
    } else {
      openCreatorUploadStudio('post', 'photo');
    }
  };

  const openProfileEditModal = () => {
    setDraftProfName(profile.name);
    setDraftProfTagline(profile.tagline);
    setDraftProfBio(profile.bio);
    setDraftProfScript(profile.scriptText);
    setSheet({ type: 'editProfile' });
  };

  const openEditUserIdModal = () => {
    const cleanCurrent = displayedMeeiId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6);
    setDraftUserId(cleanCurrent);
    setSheet({ type: 'editUserId' });
  };

  const openSocialEditModal = (tab: 'socials' | 'website' = 'socials') => {
    const map: Record<string, string> = {};
    socials.forEach((s) => {
      map[s.id] = s.url || '';
    });
    setDraftSocialUrls(map);
    setDraftWebsiteUrl(profile.url || '');
    setSheet({ type: 'editSocials', tab });
  };

  const openCategoryEditModal = () => {
    setDraftCategories(quickHub.map((c) => ({ ...c })));
    setSheet({ type: 'editCategories' });
  };

  const openFeaturedEditModal = () => {
    setDraftFeatTitle(featuredVideo.title);
    setDraftFeatDesc(featuredVideo.description);
    setSheet({ type: 'editFeatured' });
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

  const handlePublishCreatorUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (publishingPost) return;

    const cleanCaption = newPostCaption.trim();
    const cleanTags = newPostTags.trim();
    const combinedCaption = [cleanCaption, cleanTags].filter(Boolean).join(' ');

    if (uploadStudioTab === 'story') {
      const storyUrl =
        newPostMediaUrl || profile.bannerUrl || GENERATED_IMAGES.heroBanner;
      const newStory: LocalProfileStoryItem = {
        id: `story_${Date.now()}`,
        url: storyUrl,
        isVideo: newPostIsVideo,
        caption: cleanCaption || 'New Story update',
        tags: cleanTags || `#${profile.name.replace(/\s+/g, '')}`,
        timeAgo: 'Just now',
      };
      setUploadedStories((prev) => [newStory, ...prev]);
      setNewPostTitle('');
      setNewPostCaption('');
      setNewPostTags('');
      setNewPostMediaUrl('');
      setNewPostPosterUrl('');
      setNewPostFile(null);
      setNewPostThumbFile(null);
      closeSheet();
      onShowToast('Story published to your profile ring ✨');
      return;
    }

    const mode: ProfileMediaKind =
      uploadStudioTab === 'longvideo'
        ? 'long_video'
        : uploadPhotoReelSubType === 'reel'
        ? 'reel'
        : 'post';

    const cleanTitle =
      newPostTitle.trim() ||
      (mode === 'reel'
        ? 'New Reel'
        : mode === 'long_video'
        ? 'New Video'
        : 'New Photo Post');

    const fallbackImg = GENERATED_IMAGES.heroBanner;
    const fallbackVid =
      'https://assets.mixkit.co/videos/preview/mixkit-waves-in-the-water-1164-large.mp4';
    const previewOrFallback =
      newPostMediaUrl || (mode === 'post' ? fallbackImg : fallbackVid);
    const posterOrFallback =
      mode === 'long_video'
        ? newPostPosterUrl || fallbackImg
        : newPostPosterUrl || undefined;

    const postId = `up_${Date.now()}`;
    const resolvedDuration =
      mode === 'reel'
        ? newPostDuration || '0:30'
        : mode === 'long_video'
        ? newPostDuration || '12:40'
        : undefined;

    setPublishingPost(true);
    try {
      const savedCloud = onPublishUserPost
        ? await onPublishUserPost({
            postId,
            kind: mode,
            title: cleanTitle,
            caption: combinedCaption || cleanTitle,
            file: newPostFile,
            previewUrl: previewOrFallback,
            posterUrl: posterOrFallback,
            isVideo: mode === 'long_video' || mode === 'reel' ? true : newPostIsVideo,
            duration: resolvedDuration,
          })
        : null;

      const resolvedMediaUrl = savedCloud?.mediaUrl || previewOrFallback;
      const resolvedPoster = savedCloud?.posterUrl || posterOrFallback;
      const isVidResolved = mode === 'long_video' || mode === 'reel' || newPostIsVideo;

      const newItem: ProfileMediaItem = {
        id: savedCloud?.postId || postId,
        kind: mode,
        title: cleanTitle,
        caption: combinedCaption || cleanTitle,
        mediaUrl: resolvedMediaUrl,
        posterUrl: resolvedPoster,
        storagePath: savedCloud?.storagePath,
        isVideo: isVidResolved,
        duration: resolvedDuration,
        views: mode === 'post' ? undefined : '1',
        createdAtLabel: 'Just now',
        createdAtMs: Date.now(),
        authorUid: user?.uid,
        authorName: user?.displayName || profile.name,
        authorAvatar: user?.photoURL || profile.avatarUrl,
        authorPublicId: displayedMeeiId,
      };
      setUploadedMediaItems((prev) => [
        newItem,
        ...prev.filter((x) => x.id !== newItem.id),
      ]);

      if (mode === 'long_video' && studioSetFeaturedVideo) {
        setFeaturedVideoStreamUrl(resolvedMediaUrl);
        onUpdateCreatorSections?.({
          featuredVideo: {
            ...featuredVideo,
            title: cleanTitle,
            description: combinedCaption || featuredVideo.description,
            thumbnailUrl: resolvedPoster || featuredVideo.thumbnailUrl,
          },
        });
      }

      if (mode === 'post' || mode === 'reel') {
        const editorialAdded: EditorialPost = {
          id: newItem.id,
          title: cleanTitle,
          readTime: mode === 'reel' ? '9:16 Reel' : '9:16 Post',
          date: 'Just now',
          image: (mode === 'reel' ? resolvedPoster : resolvedMediaUrl) || fallbackImg,
          excerpt: combinedCaption || cleanTitle,
        };
        onUpdateCreatorSections?.({
          posts: [editorialAdded, ...posts.filter((p) => p.id !== editorialAdded.id)],
        });
      }

      if (!savedCloud) {
        const feedCreated: FeedPostItem = {
          id: `fp_${Date.now()}`,
          authorName: user?.displayName || profile.name,
          authorAvatar: user?.photoURL || profile.avatarUrl,
          handle: `@${(user?.displayName || profile.name)
            .toLowerCase()
            .replace(/\s+/g, '')}`,
          timeAgo: 'Just now',
          caption: `${
            mode === 'reel'
              ? '🎬 [Reel] '
              : mode === 'long_video'
              ? '📺 [Video] '
              : ''
          }${cleanTitle}${combinedCaption ? ` — ${combinedCaption}` : ''}`,
          image: isVidResolved ? resolvedPoster : resolvedMediaUrl,
          likes: 1,
          liked: true,
          comments: [],
        };
        setFeedPosts((prev) => [feedCreated, ...prev]);
      }

      setNewPostTitle('');
      setNewPostCaption('');
      setNewPostTags('');
      setNewPostMediaUrl('');
      setNewPostPosterUrl('');
      setNewPostFile(null);
      setNewPostThumbFile(null);
      setNewPostIsVideo(false);
      closeSheet();
      onShowToast(
        mode === 'reel'
          ? 'Reel published ✨'
          : mode === 'long_video'
          ? 'Video published with thumbnail ✨'
          : 'Photo published ✨'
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

  const formatCompactStat = (num: number) => {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, '')}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1).replace(/\.0$/, '')}K`;
    return String(num);
  };

  const profileStories = React.useMemo(() => {
    const mediaStories = myProfileMediaItems.slice(0, 4).map((item) => ({
      id: `story_${item.id}`,
      url: item.mediaUrl,
      isVideo: item.isVideo,
      caption: item.caption || item.title,
      tags: item.kind === 'reel' ? '#Reels #TravelDiary' : '#MEEi #Lifestyle',
      timeAgo: item.createdAtLabel || '2h ago',
    }));
    const merged = [...uploadedStories, ...mediaStories];
    if (merged.length > 0) return merged;
    return [
      {
        id: 'story_default_1',
        url: profile.bannerUrl || GENERATED_IMAGES.heroBanner,
        isVideo: false,
        caption: `Morning light & coastal views ✨`,
        tags: '#Santorini #TravelDiary #MEEi',
        timeAgo: '2h ago',
      },
    ];
  }, [uploadedStories, myProfileMediaItems, profile.bannerUrl]);

  React.useEffect(() => {
    if (!storyViewerOpen) return;
    const timer = window.setTimeout(() => {
      if (activeStoryIndex < profileStories.length - 1) {
        setActiveStoryIndex((idx) => idx + 1);
      } else {
        setStoryViewerOpen(false);
      }
    }, 6500);
    return () => window.clearTimeout(timer);
  }, [storyViewerOpen, activeStoryIndex, profileStories.length]);

  React.useEffect(() => {
    if (activeAppTab !== 'profile' && isCoverExpanded) {
      setIsCoverExpanded(false);
    }
  }, [activeAppTab, isCoverExpanded]);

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
        <div
          className={`shrink-0 z-30 px-3 pb-1.5 bg-gradient-to-r from-[#28160C]/95 via-[#1C120C]/95 to-[#28160C]/95 border-b border-[#E6B84C]/45 flex items-center justify-between gap-2 ${
            isStandaloneMobile ? 'pt-2.5' : 'pt-10'
          }`}
        >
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
        <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B]">Loading Feed…</div>}>
          <MeeiFeedView
            theme={theme}
            isLightMode={isGalaLight}
            isStandaloneMobile={isStandaloneMobile}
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
        </React.Suspense>
      )}

      {activeAppTab === 'search' && (
        <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B]">Loading Search…</div>}>
          <MeeiSearchView
            theme={theme}
            isLightMode={isGalaLight}
            isStandaloneMobile={isStandaloneMobile}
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
        </React.Suspense>
      )}

      {activeAppTab === 'live' &&
        (canAccessLive18Plus ? (
          <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B]">Loading Live House…</div>}>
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
          </React.Suspense>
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
        <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B] bg-[#120B07]">Loading MEEi Games…</div>}>
          <MeeiGamesHub
            theme={theme}
            isStandaloneMobile={isStandaloneMobile}
            user={user}
            playerName={user?.displayName || profile.name}
            userPrivacy={userPrivacy}
            initialGame={requestedGameType}
            onConsumedInitialGame={handleConsumedInitialGame}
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
        </React.Suspense>
      )}

      {activeAppTab === 'im' && (
        <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B]">Loading Messenger…</div>}>
          <MeeiMessengerHub
            theme={theme}
            isLightMode={isGalaLight}
            isStandaloneMobile={isStandaloneMobile}
            user={user}
            profileName={profile.name}
            profileAvatar={profile.avatarUrl}
            isVipSubscribed={isSubscribed}
            vipPerks={vipPerks}
            creatorVideoCallSlot={activeCreatorVideoSlot}
            onOpenVipUpgrade={() => {
              setActiveAppTab('profile');
              onShowToast('Tap the Prime Host badge on a Prime Host profile to subscribe');
            }}
            onBuyExtraVideoPack={onBuyExtraVideoPack}
            onConsumeVideoSeconds={onConsumeVideoSeconds}
            initialDirectCreatorOpen={openDirectInboxTrigger}
            onConsumedDirectCreatorTrigger={handleConsumedDirectCreatorTrigger}
            initialBoxTab={imBoxJumpTab}
            onConsumedBoxTab={handleConsumedBoxTab}
            initialPeerChat={initialMessengerPeer}
            onConsumedInitialPeerChat={handleConsumedInitialPeerChat}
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
        </React.Suspense>
      )}

      {activeAppTab === 'profile' && (
        <div className="relative flex-1 min-h-0 flex flex-col overflow-hidden">
          {/* Full-Cover Expanded Controls */}
          <div
            className={`absolute inset-x-0 top-9 z-40 px-4 flex items-center justify-between gap-2 transition-opacity duration-300 ${
              isCoverExpanded
                ? 'opacity-100 pointer-events-auto'
                : 'opacity-0 pointer-events-none'
            }`}
          >
            <button
              type="button"
              onClick={() => setIsCoverExpanded(false)}
              className="px-3.5 py-2 rounded-full bg-black/75 backdrop-blur-md text-white text-xs font-extrabold flex items-center gap-1.5 border border-white/25 shadow-lg active:scale-95 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back</span>
            </button>
            <div className="flex items-center gap-1.5">
              {isBannerVideo && (
                <button
                  type="button"
                  onClick={() => setIsCoverMuted((m) => !m)}
                  aria-label={isCoverMuted ? 'Unmute cover video' : 'Mute cover video'}
                  className="px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md text-white text-[11px] font-bold border border-white/25 flex items-center gap-1.5 shadow-lg cursor-pointer active:scale-95"
                >
                  {isCoverMuted ? (
                    <>
                      <VolumeX className="w-3.5 h-3.5" />
                      <span>Muted</span>
                    </>
                  ) : (
                    <>
                      <Volume2 className="w-3.5 h-3.5 text-[#E5B96B]" />
                      <span>Sound On</span>
                    </>
                  )}
                </button>
              )}
              <div className="px-3 py-1.5 rounded-full bg-black/65 backdrop-blur-md text-white text-[11px] font-bold border border-white/20 flex items-center gap-1.5">
                <ChevronDown className="w-3.5 h-3.5" />
                <span>Pull down or Back</span>
              </div>
            </div>
          </div>

          {isCoverExpanded && coverRestorePullPx > 14 && (
            <div
              style={{
                transform: `translate(-50%, ${Math.min(coverRestorePullPx * 0.3, 28)}px)`,
              }}
              className="absolute top-20 left-1/2 z-40 px-4 py-1.5 rounded-full bg-white text-[#120E0B] text-xs font-extrabold shadow-2xl pointer-events-none"
            >
              Release to restore profile
            </div>
          )}

          {/* Scrollable Profile Viewport */}
          <div
            ref={profileScrollRef}
            onContextMenu={(e) => {
              if (userPrivacy.closeProfileScreenshots) e.preventDefault();
            }}
            onWheel={(e) => {
              if (isCoverExpanded && e.deltaY < -35) {
                setIsCoverExpanded(false);
              }
            }}
            onTouchStart={(e) => {
              if (isCoverExpanded && (profileScrollRef.current?.scrollTop ?? 0) <= 0) {
                coverPullRef.current = {
                  active: true,
                  startY: e.touches[0].clientY,
                  deltaY: 0,
                };
              }
            }}
            onTouchMove={(e) => {
              if (!coverPullRef.current.active || !isCoverExpanded) return;
              const dy = e.touches[0].clientY - coverPullRef.current.startY;
              coverPullRef.current.deltaY = dy;
              if (dy > 14) setCoverRestorePullPx(dy);
            }}
            onTouchEnd={() => {
              if (!coverPullRef.current.active) return;
              const dy = coverPullRef.current.deltaY;
              coverPullRef.current.active = false;
              setCoverRestorePullPx(0);
              if (dy > 55 && isCoverExpanded) {
                setIsCoverExpanded(false);
              }
            }}
            className={`flex-1 overflow-x-hidden no-scrollbar transition-all ${
              isCoverExpanded ? 'overflow-y-hidden touch-none' : 'overflow-y-auto pb-8'
            } ${userPrivacy.closeProfileScreenshots ? 'select-none' : ''} ${
              profileScreenshotBlur ? 'blur-md' : ''
            }`}
          >
            {/* 1. CLEAN HERO COVER BANNER */}
            <section
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('button')) return;
                if (!isCoverExpanded && isBannerVideo) {
                  if (profileScrollRef.current) profileScrollRef.current.scrollTop = 0;
                  setIsCoverExpanded(true);
                }
              }}
              className={`relative w-full overflow-hidden shrink-0 select-none transition-[height] duration-500 ease-out bg-black ${
                isCoverExpanded
                  ? 'h-full min-h-full flex items-center justify-center'
                  : 'h-[295px]'
              } ${!isCoverExpanded && isBannerVideo ? 'cursor-pointer' : ''}`}
            >
              {isBannerVideo ? (
                <video
                  key={profile.bannerUrl}
                  ref={(el) => {
                    coverVideoRef.current = el;
                    if (el) {
                      el.defaultMuted = true;
                      el.muted = isCoverMuted;
                      el.playsInline = true;
                    }
                  }}
                  src={
                    profile.bannerUrl.startsWith('idb://') ||
                    (profile.bannerUrl.startsWith('blob:') &&
                      !ACTIVE_COVER_VIDEO_BLOB_URLS.has(profile.bannerUrl) &&
                      !matchingCoverSlot)
                      ? undefined
                      : profile.bannerUrl
                  }
                  poster={profile.bannerUrl === '/intro.mp4' ? '/intro-poster.jpg' : undefined}
                  autoPlay
                  muted
                  loop
                  playsInline
                  preload="auto"
                  onLoadedMetadata={(e) => attemptPlayCoverVideo(e.currentTarget)}
                  onLoadedData={(e) => attemptPlayCoverVideo(e.currentTarget)}
                  onCanPlay={(e) => attemptPlayCoverVideo(e.currentTarget)}
                  className={
                    isCoverExpanded
                      ? 'w-full h-full max-h-full aspect-[9/16] object-cover object-center'
                      : 'w-full h-full object-cover object-center'
                  }
                />
              ) : (
                <ResilientImage
                  src={profile.bannerUrl}
                  alt={`${profile.name} cover`}
                  fallbackLabel={profile.name}
                  className="w-full h-full object-cover object-top"
                />
              )}

              {!isCoverExpanded && isBannerVideo && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setIsCoverMuted((m) => !m);
                  }}
                  aria-label={isCoverMuted ? 'Unmute cover video' : 'Mute cover video'}
                  title={isCoverMuted ? 'Unmute cover video' : 'Mute cover video'}
                  className="absolute bottom-[132px] left-3.5 z-20 px-2.5 py-1 rounded-full bg-black/55 backdrop-blur-md border border-white/25 text-white text-[10px] font-bold flex items-center gap-1 hover:bg-black/75 transition active:scale-95 cursor-pointer"
                >
                  {isCoverMuted ? (
                    <VolumeX className="w-3 h-3" />
                  ) : (
                    <Volume2 className="w-3 h-3 text-[#E5B96B]" />
                  )}
                  <span>9:16 Video</span>
                </button>
              )}

              {profile.scriptText && (
                <div className="absolute top-11 left-4 z-10 pointer-events-none select-none">
                  <p
                    className="font-script text-[25px] leading-[0.94] text-white whitespace-pre-line"
                    style={{ textShadow: '0 2px 10px rgba(0,0,0,0.55)' }}
                  >
                    {profile.scriptText}
                  </p>
                </div>
              )}

              {/* Smooth Gradient Fade into App Canvas Background */}
              <div
                className="absolute inset-0 pointer-events-none transition-opacity duration-300"
                style={{
                  background: 'var(--meei-hero-fade)',
                  opacity: isCoverExpanded ? 0.06 : 1,
                }}
              />

              {/* Top-Right Cover Cluster: Notifications · Settings · Edit Pencil · More Dots */}
              {!isCoverExpanded && (
                <div className="absolute top-11 right-4 z-20 flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleOpenProfileMessage('system')}
                    aria-label="System Notifications"
                    className="relative w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/65 transition active:scale-95 cursor-pointer"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadSystemBoxCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-[16px] px-1 rounded-full text-[9px] font-black flex items-center justify-center tabular-nums bg-sky-400 text-stone-950">
                        {unreadSystemBoxCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowSettingsHub({ open: true, initialSection: 'menu' })
                    }
                    aria-label="Profile Settings"
                    title="Settings"
                    className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/65 transition active:scale-95 cursor-pointer"
                  >
                    <Settings className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={openProfileEditModal}
                    aria-label="Edit Profile and Theme"
                    title="Edit Profile & Theme"
                    className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/65 transition active:scale-95 cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'share' })}
                    aria-label="More Options"
                    title="More"
                    className="w-9 h-9 rounded-full bg-black/45 backdrop-blur-md border border-white/25 text-white flex items-center justify-center hover:bg-black/65 transition active:scale-95 cursor-pointer"
                  >
                    <MoreHorizontal className="w-4 h-4" />
                  </button>
                </div>
              )}
            </section>

            {/* 2. PROFILE IDENTITY & CONTENT SHEET */}
            <div
              className={`relative z-20 -mt-[125px] px-4 pb-6 transition-all duration-500 ease-out ${
                isCoverExpanded
                  ? 'translate-y-full opacity-0 pointer-events-none'
                  : 'translate-y-0 opacity-100'
              }`}
            >
              {/* Centered Circular Avatar (88px Story Ring + Pull-Down) & Unobstructed Edit Cover Button */}
              <div className="relative flex flex-col items-center">
                <div className="relative flex items-center justify-center w-full">
                  <div
                    role="button"
                    tabIndex={0}
                    title="Tap for Story · Pull down for Full Cover"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setActiveStoryIndex(0);
                        setStoryViewerOpen(true);
                      }
                    }}
                    onPointerDown={(e) => {
                      if ((e.target as HTMLElement).closest('button')) return;
                      avatarDragRef.current = {
                        active: true,
                        startY: e.clientY,
                        deltaY: 0,
                        didDrag: false,
                      };
                      try {
                        (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
                      } catch {
                        // Ignore capture errors
                      }
                    }}
                    onPointerMove={(e) => {
                      if (!avatarDragRef.current.active) return;
                      const dy = e.clientY - avatarDragRef.current.startY;
                      avatarDragRef.current.deltaY = dy;
                      if (Math.abs(dy) > 6) {
                        avatarDragRef.current.didDrag = true;
                      }
                      if (dy > 0 && !isCoverExpanded) {
                        setAvatarDragOffset(Math.min(dy, 110));
                      }
                    }}
                    onPointerUp={(e) => {
                      if (!avatarDragRef.current.active) return;
                      const { deltaY, didDrag } = avatarDragRef.current;
                      avatarDragRef.current.active = false;
                      setAvatarDragOffset(0);
                      try {
                        (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
                      } catch {
                        // Ignore release errors
                      }
                      if (deltaY > 42 && !isCoverExpanded) {
                        if (profileScrollRef.current) profileScrollRef.current.scrollTop = 0;
                        setIsCoverExpanded(true);
                      } else if (!didDrag) {
                        setActiveStoryIndex(0);
                        setStoryViewerOpen(true);
                      }
                    }}
                    onPointerCancel={() => {
                      avatarDragRef.current.active = false;
                      setAvatarDragOffset(0);
                    }}
                    style={{
                      transform:
                        avatarDragOffset > 0
                          ? `translateY(${avatarDragOffset * 0.45}px) scale(${1 + avatarDragOffset * 0.0012})`
                          : undefined,
                    }}
                    className="story-ring-active relative w-[88px] h-[88px] rounded-full shadow-2xl cursor-grab active:cursor-grabbing touch-none select-none transition-transform duration-150"
                  >
                    <ResilientImage
                      src={profile.avatarUrl}
                      alt={profile.name}
                      fallbackLabel={profile.name}
                      className="w-full h-full object-cover rounded-full border-[2px] border-white"
                    />
                    <span className="absolute -top-0.5 -left-0.5 px-1.5 py-0.5 rounded-full text-[8px] font-black uppercase tracking-wider bg-[#E5B96B] text-[#120E0B] border border-[#120E0B] shadow pointer-events-none">
                      Story
                    </span>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openProfileEditModal();
                      }}
                      aria-label="Edit Profile Photo"
                      title="Edit Profile Photo"
                      className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-[#E5B96B] text-[#120E0B] border-2 border-[#120E0B] flex items-center justify-center shadow-md cursor-pointer hover:scale-105 transition-transform"
                    >
                      <Camera className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'coverManager' })}
                    aria-label="Edit cover media"
                    title="Edit Cover (Up to 3 Photos/Videos)"
                    className="absolute right-0 bottom-2 z-30 px-2.5 py-1.5 rounded-full bg-black/85 backdrop-blur-md text-[#F7D88B] border border-[#E5B96B]/75 text-[10.5px] font-extrabold flex items-center gap-1 shadow-xl hover:bg-black transition active:scale-95 cursor-pointer"
                  >
                    <Camera className="w-3 h-3" />
                    <span>Edit Cover</span>
                  </button>
                </div>

                {/* Subtle Pull & Story Cue */}
                <div
                  className="mt-1.5 flex items-center gap-1 text-[10px] font-bold"
                  style={{ color: 'var(--meei-text-muted)' }}
                >
                  <ChevronDown
                    className="w-3 h-3 pull-hint-arrow"
                    style={{ color: 'var(--meei-accent)' }}
                  />
                  <span>Tap photo for Story · Pull down for full cover</span>
                </div>
              </div>

              {/* Name + Verified + VIP Badges + Bold Gold Shine Tagline + Bold White/Black Bio */}
              <div className="text-center mt-1.5 px-1">
                <div className="inline-flex flex-wrap items-center justify-center gap-1.5">
                  <h1
                    className="font-serif text-[30px] font-bold tracking-tight leading-none"
                    style={{ color: 'var(--meei-text)' }}
                  >
                    {profile.name}
                  </h1>
                  {(isBlueTickVerified || profile.verified) && (
                    <span
                      className="inline-flex items-center justify-center w-[18px] h-[18px] rounded-full bg-[#1D9BF0] text-white shadow-sm shrink-0"
                      title="Verified Creator"
                    >
                      <Check className="w-3 h-3" strokeWidth={3} />
                    </span>
                  )}
                  {profile.goldenBadgeEnabled !== false && (() => {
                    const isPrimeHostCreator =
                      Boolean(profile.subscriptionEnabled) ||
                      existingApplications.some((app) => app.status === 'APPROVED');

                    if (isSubscribed) {
                      return (
                        <>
                          <button
                            type="button"
                            onClick={() =>
                              setSheet({
                                type: 'subscription',
                                targetHostName: subscribedHostNames[0] || profile.name,
                              })
                            }
                            className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black tracking-wide shrink-0 shadow cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
                            title="VIP Shine Badge Active"
                          >
                            <Crown className="w-3 h-3 shrink-0" />
                            <span>VIP Shine</span>
                          </button>
                          {isPrimeHostCreator && (
                            <button
                              type="button"
                              onClick={() =>
                                setSheet({
                                  type: 'subscription',
                                  targetHostName: profile.name,
                                })
                              }
                              className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black tracking-wide shrink-0 shadow cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
                              title="Prime Host Badge (₹600/mo Subscription)"
                            >
                              <Crown className="w-3 h-3 shrink-0" />
                              <span>Prime Host</span>
                            </button>
                          )}
                        </>
                      );
                    }

                    if (isPrimeHostCreator) {
                      return (
                        <button
                          type="button"
                          onClick={() =>
                            setSheet({
                              type: 'subscription',
                              targetHostName: profile.name,
                            })
                          }
                          className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black tracking-wide shrink-0 shadow cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
                          title="Tap Prime Host Badge to Subscribe (₹600/mo)"
                        >
                          <Crown className="w-3 h-3 shrink-0" />
                          <span>Prime Host</span>
                        </button>
                      );
                    }

                    return (
                      <button
                        type="button"
                        onClick={() =>
                          onShowToast('Subscription is available only on Prime Host profile badges')
                        }
                        className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[9.5px] font-black tracking-wide shrink-0 shadow cursor-pointer opacity-90"
                        title="Normal Host"
                      >
                        <Crown className="w-3 h-3 shrink-0" />
                        <span>Host</span>
                      </button>
                    );
                  })()}
                </div>

                <p className="gold-shine-tagline mt-1.5 text-[10.5px] tracking-[0.20em] uppercase">
                  {profile.tagline}
                </p>

                <p
                  className="mt-2 text-[12.5px] font-bold leading-[1.45] max-w-[335px] mx-auto"
                  style={{ color: 'var(--meei-bio-color)' }}
                >
                  {profile.bio}
                </p>

                {(userPrivacy.hideLocation ||
                  userPrivacy.hideRecentActiveTime ||
                  userPrivacy.hideMyStreamTime ||
                  userPrivacy.hideDeviceModel ||
                  userPrivacy.hideTestingGameplayInProfile) && (
                  <p
                    className="mt-1.5 text-[10px] font-bold"
                    style={{ color: 'var(--meei-accent)' }}
                  >
                    Privacy Shield Active
                    {userPrivacy.hideLocation ? ' · Location Hidden' : ''}
                    {userPrivacy.hideRecentActiveTime ? ' · Last Active Hidden' : ''}
                    {userPrivacy.hideMyStreamTime ? ' · Stream Time Hidden' : ''}
                    {userPrivacy.hideDeviceModel ? ' · Device Hidden' : ''}
                    {userPrivacy.hideTestingGameplayInProfile ? ' · Gameplay Hidden' : ''}
                  </p>
                )}

                {/* Connected MEEi ID (with Pencil Edit Icon) & Creator Tools Compact Pill Strip */}
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-1.5">
                  <div
                    style={{
                      backgroundColor: 'var(--meei-card)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="inline-flex items-center rounded-full border text-[10px] font-extrabold overflow-hidden"
                  >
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
                      className="inline-flex items-center gap-1 pl-2.5 pr-1.5 py-1 hover:opacity-85 active:scale-95 transition cursor-pointer"
                    >
                      {!userPrivacy.hideLocation && <span>{activeCountryOption.flag}</span>}
                      <span className="font-mono tracking-wider">ID: {displayedMeeiId}</span>
                      <Copy className="w-2.5 h-2.5 opacity-75" />
                    </button>
                    <span
                      className="w-px h-3.5 opacity-30"
                      style={{ backgroundColor: 'var(--meei-border)' }}
                    />
                    <button
                      type="button"
                      onClick={openEditUserIdModal}
                      aria-label="Edit 6-character User ID"
                      title={
                        isSubscribed
                          ? 'Edit 6-char ID (Prime Host: 1 change / month)'
                          : 'Edit 6-char ID (1 change every 6 months)'
                      }
                      className="inline-flex items-center justify-center px-2 py-1 hover:opacity-85 active:scale-95 transition cursor-pointer"
                      style={{ color: 'var(--meei-accent)' }}
                    >
                      <Pencil className="w-3 h-3" />
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setShowCreatorCenter(true)}
                    style={{
                      backgroundColor: 'var(--meei-card)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-extrabold hover:opacity-90 transition cursor-pointer"
                  >
                    <LayoutGrid className="w-3 h-3" style={{ color: 'var(--meei-accent)' }} />
                    <span>Creator Center</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreatorStudio('live_setup')}
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border text-[10px] font-extrabold hover:opacity-90 transition cursor-pointer"
                  >
                    <Radio className="w-3 h-3 text-[#ff3b4e]" />
                    <span>Creator Studio</span>
                  </button>

                  {onOpenSvipPanel && (
                    <button
                      type="button"
                      onClick={onOpenSvipPanel}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-gradient-to-r from-[#f6d365] to-[#b97729] text-[#221107] text-[10px] font-black cursor-pointer shadow-sm"
                    >
                      <Crown className="w-2.5 h-2.5" />
                      <span>SVIP Hub</span>
                    </button>
                  )}

                  {hasAdminPanelAccess && !publicPreviewAsUser && onOpenAdminPanel && (
                    <button
                      type="button"
                      onClick={() => onOpenAdminPanel('sa_hub')}
                      className="meei-boost-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] cursor-pointer"
                    >
                      <ShieldCheck className="w-3 h-3" />
                      <span>{roleInfo?.isMainAdmin ? 'Main Admin' : 'Country Admin'}</span>
                    </button>
                  )}
                </div>
              </div>

              {/* BOLD HIGH-CONTRAST FOLLOW & MESSAGE BUTTONS */}
              <div className="mt-3.5 px-2">
                <div className="grid grid-cols-2 gap-2.5 max-w-[320px] mx-auto">
                  <button
                    type="button"
                    onClick={() => onToggleFollow?.('creator_profile', !isFollowingProfile)}
                    className={`btn-follow py-2.5 px-4 rounded-full text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer ${
                      isFollowingProfile ? 'is-following' : ''
                    }`}
                  >
                    {isFollowingProfile ? (
                      <UserCheck className="w-3.5 h-3.5" />
                    ) : (
                      <UserPlus className="w-3.5 h-3.5" />
                    )}
                    <span>{isFollowingProfile ? 'Following' : 'Follow'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleOpenProfileMessage('compose')}
                    className="btn-message py-2.5 px-4 rounded-full text-xs tracking-wide flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MessageCircle className="w-3.5 h-3.5" />
                    <span>Message</span>
                  </button>
                </div>
              </div>

              {/* 4-COLUMN STATS STRIP: Fans · Following · Beans · Diamonds */}
              <div className="mt-3.5 px-0.5">
                <div
                  className="grid grid-cols-4 divide-x rounded-2xl py-2.5 px-1 border"
                  style={{
                    backgroundColor: 'var(--meei-card)',
                    borderColor: 'var(--meei-border)',
                    boxShadow: 'var(--meei-shadow-card)',
                  }}
                >
                  <div className="text-center px-1" style={{ borderColor: 'var(--meei-border-strong)' }}>
                    <p
                      className="text-[13px] font-extrabold leading-tight tabular-nums"
                      style={{ color: 'var(--meei-text)' }}
                    >
                      {formatCompactStat(148200 + (isFollowingProfile ? 1 : 0))}
                    </p>
                    <p
                      className="text-[10px] font-bold mt-0.5"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Fans
                    </p>
                  </div>
                  <div className="text-center px-1" style={{ borderColor: 'var(--meei-border-strong)' }}>
                    <p
                      className="text-[13px] font-extrabold leading-tight tabular-nums"
                      style={{ color: 'var(--meei-text)' }}
                    >
                      {formatCompactStat(428 + followedUids.length)}
                    </p>
                    <p
                      className="text-[10px] font-bold mt-0.5"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Following
                    </p>
                  </div>
                  <div className="text-center px-1" style={{ borderColor: 'var(--meei-border-strong)' }}>
                    <p
                      className="text-[13px] font-extrabold leading-tight tabular-nums"
                      style={{ color: 'var(--meei-text)' }}
                    >
                      {formatCompactStat(userWallet?.beansBalance ?? 892500)}
                    </p>
                    <p
                      className="text-[10px] font-bold mt-0.5"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Beans
                    </p>
                  </div>
                  <div className="text-center px-1" style={{ borderColor: 'var(--meei-border-strong)' }}>
                    <p
                      className="text-[13px] font-extrabold leading-tight tabular-nums"
                      style={{ color: 'var(--meei-text)' }}
                    >
                      {formatCompactStat(userWallet?.diamondBalance ?? 64100)}
                    </p>
                    <p
                      className="text-[10px] font-bold mt-0.5"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Diamonds
                    </p>
                  </div>
                </div>
              </div>

              {/* 7 ROUNDED-SQUARE SOCIAL + WEBSITE ICONS */}
              <div className="mt-3.5 flex flex-col items-center w-full">
                <div className="flex items-center justify-center gap-[7px] w-full min-h-[40px]">
                  {socials
                    .filter((s) => s.enabled)
                    .map((s) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() =>
                          onShowToast(
                            s.url
                              ? `${s.name}: ${s.url}`
                              : `Set ${s.name} link in Edit Social Links`
                          )
                        }
                        aria-label={s.name}
                        title={s.url || `${s.name} (${s.handle})`}
                        className="social-squircle cursor-pointer"
                      >
                        {renderSocialGlyph(s.id)}
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={() =>
                      onShowToast(
                        profile.url
                          ? `Website: ${profile.url}`
                          : 'Set website link in Edit Social Links'
                      )
                    }
                    aria-label="Website"
                    title={profile.url}
                    className="social-squircle cursor-pointer"
                  >
                    <Globe className="w-4 h-4" />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => openSocialEditModal('socials')}
                  className="mt-2 text-[11px] font-bold underline underline-offset-4 inline-flex items-center gap-1 cursor-pointer hover:opacity-85"
                  style={{ color: 'var(--meei-accent)' }}
                >
                  <Link2 className="w-3 h-3" />
                  <span>Edit Social Links &amp; Website</span>
                </button>
              </div>

              {/* ACTION BAR: SUBMIT APP OPENING AD (if eligible) + GOLDEN SHINE UPLOAD */}
              <div className="mt-3.5 flex items-center justify-between gap-2 px-0.5 flex-wrap">
                {showSubmitOpeningAdButton && (
                  <button
                    type="button"
                    onClick={onOpenOpeningAds}
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="px-3 py-2 rounded-full border text-[11px] font-extrabold inline-flex items-center gap-1.5 min-h-[38px] shadow hover:opacity-90 transition cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5" style={{ color: 'var(--meei-accent)' }} />
                    <span>Submit Opening Ad</span>
                    {userOpeningAds.length > 0 && (
                      <span className="ml-0.5 px-1.5 py-0.5 rounded-full bg-[#E5B96B] text-[#120E0B] text-[9.5px] font-black leading-none">
                        {userOpeningAds.length}
                      </span>
                    )}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => openCreatorUploadStudio('post', 'photo')}
                  className={`btn-gold-shine px-4 py-2 rounded-full text-[11.5px] tracking-wider uppercase flex items-center gap-2 cursor-pointer ${
                    showSubmitOpeningAdButton ? 'ml-auto' : ''
                  }`}
                >
                  <span className="w-5 h-5 rounded-full bg-[#120E0B] text-[#F5D076] flex items-center justify-center">
                    <Plus className="w-3 h-3" strokeWidth={3} />
                  </span>
                  <span>UPLOAD</span>
                </button>
              </div>

              {/* 4-COLUMN CATEGORY HIGHLIGHTS GRID */}
              <section className="mt-4">
                <div className="flex items-center justify-end mb-1.5">
                  <button
                    type="button"
                    onClick={openCategoryEditModal}
                    className="text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-85"
                    style={{ color: 'var(--meei-accent)' }}
                  >
                    <Pencil className="w-3 h-3" />
                    <span>Edit 4 Cards</span>
                  </button>
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {quickHub.map((item) => {
                    const CategoryIcon =
                      item.id === 'outfits'
                        ? Camera
                        : item.id === 'blog'
                        ? MapPin
                        : item.id === 'destinations'
                        ? Compass
                        : Briefcase;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSheet({ type: 'category', item })}
                        className="relative h-[112px] rounded-[15px] overflow-hidden cursor-pointer group border shadow-md text-left"
                        style={{ borderColor: 'var(--meei-border)' }}
                      >
                        <ResilientImage
                          src={item.image}
                          alt={item.title}
                          fallbackLabel={item.title}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-transparent" />
                        <div className="absolute bottom-[36px] left-2 w-6 h-6 rounded-full bg-white text-[#120E0B] flex items-center justify-center shadow">
                          <CategoryIcon className="w-3 h-3" />
                        </div>
                        <div className="absolute bottom-2 left-2 right-1.5 flex items-end justify-between gap-1">
                          <div className="min-w-0">
                            <p className="text-[10px] font-extrabold text-white leading-tight truncate">
                              {item.title}
                            </p>
                            <p className="text-[8px] font-semibold text-white/85 leading-tight truncate">
                              {item.subtitle}
                            </p>
                          </div>
                          <span className="w-4 h-4 rounded-full bg-white/25 backdrop-blur-sm text-white flex items-center justify-center shrink-0">
                            <ChevronRight className="w-2.5 h-2.5" />
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </section>

              {/* FEATURED VIDEO CARD (16:9 LANDSCAPE) + EXTRA LONG VIDEOS */}
              <section className="mt-3.5">
                <div
                  className="rounded-[16px] p-2.5 border transition-all"
                  style={{
                    backgroundColor: 'var(--meei-card)',
                    borderColor: 'var(--meei-border)',
                    boxShadow: 'var(--meei-shadow-card)',
                  }}
                >
                  <div className="grid grid-cols-12 gap-2.5 items-center">
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'video' })}
                      aria-label={`Play ${featuredVideo.title}`}
                      className="col-span-6 relative h-[126px] rounded-[12px] overflow-hidden cursor-pointer group"
                    >
                      <ResilientImage
                        src={featuredVideo.thumbnailUrl}
                        alt={featuredVideo.title}
                        fallbackLabel={featuredVideo.title}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-black/25 group-hover:bg-black/35 transition-colors flex items-center justify-center">
                        <span className="w-10 h-10 rounded-full bg-white/30 backdrop-blur-md border border-white/60 text-white flex items-center justify-center shadow-lg group-hover:scale-110 transition-transform">
                          <Play className="w-4 h-4 fill-current ml-0.5" />
                        </span>
                      </div>
                      {!userPrivacy.hideMyStreamTime && (
                        <span className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[8.5px] font-extrabold text-white tabular-nums">
                          14:28
                        </span>
                      )}
                    </button>

                    <div className="col-span-6 pr-0.5 flex flex-col justify-between">
                      <div>
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className="inline-block px-2 py-0.5 rounded-full text-[8px] font-extrabold tracking-[0.12em] uppercase"
                            style={{
                              backgroundColor: 'var(--meei-featured-badge-bg)',
                              color: 'var(--meei-featured-badge-text)',
                            }}
                          >
                            {featuredVideo.badge}
                          </span>
                          <button
                            type="button"
                            onClick={openFeaturedEditModal}
                            title="Edit Video"
                            aria-label="Edit Featured Video"
                            className="text-[11px] cursor-pointer hover:opacity-80"
                            style={{ color: 'var(--meei-accent)' }}
                          >
                            <Pencil className="w-3 h-3" />
                          </button>
                        </div>
                        <h2
                          className="font-serif text-[18px] font-bold leading-[1.12] mt-1"
                          style={{ color: 'var(--meei-text)' }}
                        >
                          {featuredVideo.title}
                        </h2>
                        <p
                          className="text-[11px] font-semibold leading-[1.35] mt-1 line-clamp-2"
                          style={{ color: 'var(--meei-text-sec)' }}
                        >
                          {featuredVideo.description}
                        </p>
                      </div>

                      <div className="mt-2 flex flex-col gap-1.5">
                        <button
                          type="button"
                          onClick={() => setSheet({ type: 'video' })}
                          className="w-full py-1.5 px-2.5 rounded-full text-[10px] font-extrabold flex items-center justify-center gap-1.5 shadow-sm active:scale-95 transition cursor-pointer"
                          style={{
                            backgroundColor: 'var(--meei-cta-bg)',
                            color: 'var(--meei-cta-text)',
                          }}
                        >
                          <span className="w-4 h-3 rounded-[3px] bg-[#120E0B] text-white inline-flex items-center justify-center shrink-0">
                            <Play className="w-2 h-2 fill-current" />
                          </span>
                          <span className="truncate">{featuredVideo.ctaLabel}</span>
                          <ChevronRight className="w-2.5 h-2.5 shrink-0" />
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
                          className="meei-boost-pill w-full py-1.5 px-2.5 rounded-full text-[10px] inline-flex items-center justify-center gap-1 cursor-pointer"
                        >
                          <Megaphone className="w-3 h-3 shrink-0" />
                          <span>Boost Post</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Uploaded 16:9 Long Videos */}
                  {myProfileMediaItems.filter((m) => m.kind === 'long_video').length > 0 && (
                    <div
                      className="mt-2.5 pt-2.5 border-t space-y-2"
                      style={{ borderColor: 'var(--meei-border-strong)' }}
                    >
                      {myProfileMediaItems
                        .filter((m) => m.kind === 'long_video')
                        .map((vid) => {
                          const promo = getPostPromoStatus(vid.id);
                          return (
                            <div
                              key={vid.id}
                              className="flex items-center gap-2.5 p-2 rounded-xl"
                              style={{ backgroundColor: 'var(--meei-elev)' }}
                            >
                              <button
                                type="button"
                                onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                                className="relative w-24 h-14 rounded-lg overflow-hidden shrink-0 bg-black cursor-pointer"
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
                                    className="w-full h-full object-cover"
                                  />
                                )}
                                <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
                                  <Play className="w-4 h-4 text-white fill-current" />
                                </div>
                                {!userPrivacy.hideMyStreamTime && (
                                  <span className="absolute bottom-1 right-1 px-1 rounded bg-black/80 text-white text-[8px] font-extrabold tabular-nums">
                                    {vid.duration || '16:9'}
                                  </span>
                                )}
                              </button>

                              <div className="min-w-0 flex-1 space-y-1">
                                <button
                                  type="button"
                                  onClick={() => setSheet({ type: 'mediaPlayer', item: vid })}
                                  className="text-left block w-full cursor-pointer"
                                >
                                  <p
                                    className="text-[12px] font-extrabold truncate"
                                    style={{ color: 'var(--meei-text)' }}
                                  >
                                    {vid.title}
                                  </p>
                                  <p
                                    className="text-[10.5px] font-semibold line-clamp-1 mt-0.5"
                                    style={{ color: 'var(--meei-text-sec)' }}
                                  >
                                    {vid.caption}
                                  </p>
                                </button>
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className="text-[9.5px] font-bold truncate"
                                    style={{ color: 'var(--meei-text-muted)' }}
                                  >
                                    {vid.views || '1'} views · {vid.createdAtLabel}
                                  </span>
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
                                    className="meei-boost-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9.5px] shrink-0 cursor-pointer"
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
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>
              </section>

              {/* REELS STRIP (WHEN AVAILABLE) */}
              {myProfileMediaItems.filter((m) => m.kind === 'reel').length > 0 && (
                <section className="mt-4">
                  <div className="flex items-center justify-between mb-2 px-0.5">
                    <h2
                      className="font-serif text-[18px] font-bold"
                      style={{ color: 'var(--meei-text)' }}
                    >
                      Reels &amp; Shorts
                    </h2>
                    <span
                      className="text-[10.5px] font-bold"
                      style={{ color: 'var(--meei-text-muted)' }}
                    >
                      {myProfileMediaItems.filter((m) => m.kind === 'reel').length} clips
                    </span>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    {myProfileMediaItems
                      .filter((m) => m.kind === 'reel')
                      .map((reel) => {
                        const promo = getPostPromoStatus(reel.id);
                        return (
                          <div
                            key={reel.id}
                            style={{
                              backgroundColor: 'var(--meei-card)',
                              borderColor: 'var(--meei-border)',
                            }}
                            className="relative aspect-[9/15] rounded-[14px] border overflow-hidden text-left group"
                          >
                            <button
                              type="button"
                              onClick={() => setSheet({ type: 'mediaPlayer', item: reel })}
                              className="w-full h-full block text-left cursor-pointer"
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
                              <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 border border-white/40 text-white flex items-center justify-center">
                                <Play className="w-3 h-3 fill-current ml-0.5" />
                              </span>
                              <div className="absolute bottom-8 inset-x-1.5">
                                <p className="text-[10px] font-extrabold text-white leading-tight line-clamp-2">
                                  {reel.title}
                                </p>
                                <p className="text-[8.5px] font-bold text-white/85 mt-0.5 tabular-nums">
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
                              className="meei-boost-pill absolute bottom-1.5 inset-x-1.5 py-1 rounded-full text-[9px] inline-flex items-center justify-center gap-1 cursor-pointer"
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
                </section>
              )}

              {/* UPLOADED PHOTO POSTS */}
              {myProfileMediaItems.filter((m) => m.kind === 'post').length > 0 && (
                <section className="mt-4 space-y-2.5">
                  {myProfileMediaItems
                    .filter((m) => m.kind === 'post')
                    .map((item) => {
                      const promo = getPostPromoStatus(item.id);
                      return (
                        <div
                          key={item.id}
                          style={{
                            backgroundColor: 'var(--meei-card)',
                            borderColor: 'var(--meei-border)',
                          }}
                          className="w-full rounded-2xl border overflow-hidden text-left p-2.5 flex items-center gap-3"
                        >
                          <button
                            type="button"
                            onClick={() => setSheet({ type: 'mediaPlayer', item })}
                            className="w-16 h-16 rounded-xl overflow-hidden shrink-0 cursor-pointer"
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
                              className="text-left block w-full cursor-pointer"
                            >
                              <p
                                className="text-[13px] font-extrabold truncate"
                                style={{ color: 'var(--meei-text)' }}
                              >
                                {item.title}
                              </p>
                              <p
                                className="text-[12px] font-semibold line-clamp-2 mt-0.5 leading-snug"
                                style={{ color: 'var(--meei-text-sec)' }}
                              >
                                {item.caption}
                              </p>
                            </button>
                            <div className="flex items-center justify-between gap-2">
                              <span
                                className="text-[10px] font-bold"
                                style={{ color: 'var(--meei-accent)' }}
                              >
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
                                className="meei-boost-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[9.5px] cursor-pointer"
                              >
                                <Megaphone className="w-2.5 h-2.5" />
                                <span>{promo ? promo.status : 'Boost Post'}</span>
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                </section>
              )}

              {/* LATEST POSTS (4-COLUMN EDITORIAL CARD GRID + UNIFIED DARK BOOST PILL) */}
              <section className="mt-4">
                <div className="flex items-center justify-between mb-2 px-0.5">
                  <h2
                    className="font-serif text-[19px] font-bold"
                    style={{ color: 'var(--meei-text)' }}
                  >
                    Latest Posts
                  </h2>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'editPosts' })}
                      className="text-[11px] font-bold flex items-center gap-1 cursor-pointer hover:opacity-85"
                      style={{ color: 'var(--meei-accent)' }}
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSheet({ type: 'allPosts' })}
                      className="text-[11px] font-extrabold flex items-center gap-1 hover:opacity-80 cursor-pointer"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      <span>View All</span>
                      <ArrowRight className="w-3 h-3" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2">
                  {posts.slice(0, 4).map((post) => {
                    const promo = getPostPromoStatus(post.id);
                    return (
                      <div
                        key={post.id}
                        className="rounded-[12px] overflow-hidden border flex flex-col shadow-sm"
                        style={{
                          backgroundColor: 'var(--meei-post-footer-bg)',
                          borderColor: 'var(--meei-border)',
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setSheet({ type: 'post', post })}
                          className="text-left block w-full flex-1 flex flex-col cursor-pointer group"
                        >
                          <div className="relative h-[66px] w-full overflow-hidden">
                            <ResilientImage
                              src={post.image}
                              alt={post.title}
                              fallbackLabel={post.title}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            />
                          </div>
                          <div
                            className="p-1.5 flex items-center justify-between gap-1 flex-1"
                            style={{
                              backgroundColor: 'var(--meei-post-footer-bg)',
                              color: 'var(--meei-post-footer-text)',
                            }}
                          >
                            <p className="text-[8.5px] font-extrabold leading-[1.18] line-clamp-2 text-left">
                              {post.title}
                            </p>
                            <span
                              className="w-4 h-4 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: 'var(--meei-post-arrow-bg)',
                                color: 'var(--meei-post-arrow-text)',
                              }}
                            >
                              <ArrowRight className="w-2 h-2" />
                            </span>
                          </div>
                        </button>
                        <div className="px-1 pb-1 pt-0.5 bg-white">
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
                            className="meei-boost-pill w-full py-1 rounded-full text-[8px] inline-flex items-center justify-center gap-0.5 cursor-pointer"
                          >
                            <Megaphone className="w-2.5 h-2.5 shrink-0" />
                            <span className="truncate">
                              {promo
                                ? promo.status === 'APPROVED'
                                  ? 'Promoted'
                                  : promo.status === 'REJECTED'
                                  ? 'Re-Boost'
                                  : 'Pending'
                                : 'Boost'}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>

              {/* MINIMAL LUXURY FOOTER */}
              <footer className="mt-6 pt-3 text-center">
                <div
                  className="flex items-center justify-center gap-2.5 text-[13px] font-serif font-bold"
                  style={{ color: 'var(--meei-text)' }}
                >
                  <span
                    className="w-12 h-[1px]"
                    style={{ backgroundColor: 'var(--meei-border-strong)' }}
                  />
                  <span>{footer.brandLabel}</span>
                  <span style={{ color: 'var(--meei-accent)' }}>♥</span>
                  <span
                    className="w-12 h-[1px]"
                    style={{ backgroundColor: 'var(--meei-border-strong)' }}
                  />
                </div>
                <div
                  className="mt-1.5 flex items-center justify-center gap-3 text-[10.5px] font-bold"
                  style={{ color: 'var(--meei-text-muted)' }}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setShowSettingsHub({ open: true, initialSection: 'policies' })
                    }
                    className="hover:underline cursor-pointer"
                  >
                    Privacy
                  </button>
                  <span>|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setShowSettingsHub({ open: true, initialSection: 'policies' })
                    }
                    className="hover:underline cursor-pointer"
                  >
                    Terms
                  </button>
                  <span>|</span>
                  <button
                    type="button"
                    onClick={() =>
                      setShowSettingsHub({ open: true, initialSection: 'jobs' })
                    }
                    className="hover:underline cursor-pointer"
                  >
                    MEEi Jobs
                  </button>
                </div>
              </footer>
            </div>
          </div>

          {/* 9:16 STORY VIEWER OVERLAY */}
          {storyViewerOpen && profileStories[activeStoryIndex] && (
            <div className="absolute inset-0 z-50 bg-black flex flex-col justify-between select-none">
              <div className="relative z-20 pt-10 px-3 bg-gradient-to-b from-black/85 via-black/45 to-transparent pb-6">
                <div className="flex items-center gap-1 mb-2.5">
                  {profileStories.map((st, idx) => (
                    <div
                      key={st.id}
                      className="h-1 flex-1 rounded-full overflow-hidden bg-white/30"
                    >
                      <div
                        className="h-full bg-[#F5D076] transition-all duration-300"
                        style={{ width: idx <= activeStoryIndex ? '100%' : '0%' }}
                      />
                    </div>
                  ))}
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ResilientImage
                      src={profile.avatarUrl}
                      alt={profile.name}
                      className="w-8 h-8 rounded-full object-cover border border-[#E5B96B]"
                    />
                    <div>
                      <p className="text-xs font-extrabold text-white leading-tight">
                        {profile.name}
                      </p>
                      <p className="text-[10px] font-semibold text-white/80">
                        {profileStories[activeStoryIndex].timeAgo}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setStoryViewerOpen(false)}
                    aria-label="Close Story"
                    className="w-8 h-8 rounded-full bg-white/20 backdrop-blur-md text-white flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="absolute inset-0 flex items-center justify-center bg-black">
                {profileStories[activeStoryIndex].isVideo ? (
                  <video
                    src={profileStories[activeStoryIndex].url}
                    autoPlay
                    playsInline
                    loop
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <ResilientImage
                    src={profileStories[activeStoryIndex].url}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="absolute inset-y-24 inset-x-0 z-10 flex">
                <button
                  type="button"
                  aria-label="Previous Story"
                  onClick={() =>
                    setActiveStoryIndex((idx) => Math.max(0, idx - 1))
                  }
                  className="w-1/3 h-full cursor-pointer bg-transparent"
                />
                <button
                  type="button"
                  aria-label="Next Story"
                  onClick={() => {
                    if (activeStoryIndex < profileStories.length - 1) {
                      setActiveStoryIndex((idx) => idx + 1);
                    } else {
                      setStoryViewerOpen(false);
                    }
                  }}
                  className="w-2/3 h-full cursor-pointer bg-transparent"
                />
              </div>

              <div className="relative z-20 p-4 bg-gradient-to-t from-black/90 via-black/55 to-transparent">
                <p className="text-xs font-bold text-white mb-1">
                  {profileStories[activeStoryIndex].caption}
                </p>
                <p className="text-[11px] font-extrabold text-[#F5D076] mb-3">
                  {profileStories[activeStoryIndex].tags}
                </p>
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const clean = storyReplyText.trim();
                    if (!clean) return;
                    onSendProfileMessage?.({
                      text: `Replied to story: "${clean}"`,
                      isFollowingOwner: isFollowingProfile,
                      isVipSender: isSubscribed,
                    });
                    setStoryReplyText('');
                    onShowToast(`Reply sent to ${profile.name}`);
                  }}
                  className="flex items-center gap-2"
                >
                  <input
                    type="text"
                    value={storyReplyText}
                    onChange={(e) => setStoryReplyText(e.target.value)}
                    placeholder="Send a reply to story..."
                    className="flex-1 px-3.5 py-2 rounded-full bg-white/15 backdrop-blur-md border border-white/25 text-xs font-semibold text-white placeholder-white/75 outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Send Story Reply"
                    className="w-9 h-9 rounded-full bg-[#E5B96B] text-[#120E0B] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </form>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Main 7-Item App Bottom Navigation Bar (3 Left · + Center · 3 Right) */}
      <nav
        aria-label="Main app navigation"
        style={
          isGalaLight
            ? isStandaloneMobile
              ? {
                  paddingBottom:
                    'max(0.625rem, calc(0.375rem + env(safe-area-inset-bottom)))',
                }
              : undefined
            : {
                backgroundColor: `${theme.cardBg}F2`,
                borderColor: theme.borderSubtle,
                ...(isStandaloneMobile
                  ? {
                      paddingBottom:
                        'max(0.625rem, calc(0.375rem + env(safe-area-inset-bottom)))',
                    }
                  : {}),
              }
        }
        className={`relative z-30 shrink-0 border-t backdrop-blur-md grid grid-cols-7 items-center px-1 pt-1.5 ${
          isStandaloneMobile ? '' : 'pb-1.5'
        } ${isGalaLight ? 'meei-gala-bottom-dock' : ''}`}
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
      {sheet.type !== 'none' && (() => {
        const isPermittedSheet = [
          'createMenu',
          'boostPost',
          'cart',
          'userProfile',
          'mediaPlayer',
          'legal',
        ].includes(sheet.type);
        return (
        <>
          <div
            className="absolute inset-0 bg-black/65 backdrop-blur-xs z-40"
            onClick={closeSheet}
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 bg-[#1C120C] border-t border-[#E6B84C]/30 p-4 ${
              isStandaloneMobile && isPermittedSheet
                ? 'max-h-[88dvh] pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : 'max-h-[82%]'
            } overflow-y-auto overscroll-contain text-[#FBF6EF] shadow-2xl ${
              platform === 'ios' ? 'rounded-t-3xl' : 'rounded-t-[28px]'
            }`}
          >
            <div className="w-10 h-1 bg-[#E6B84C]/35 rounded-full mx-auto mb-3.5" />

            {sheet.type === 'createMenu' && (
              <div
                className={`-m-4 p-4 space-y-3 ${
                  isStandaloneMobile
                    ? 'pb-[max(1rem,calc(1rem+env(safe-area-inset-bottom)))]'
                    : ''
                }`}
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    {sheet.mode === 'create_post' && (
                      <span className="w-7 h-7 rounded-full btn-gold-shine flex items-center justify-center shrink-0">
                        <Upload className="w-3.5 h-3.5" />
                      </span>
                    )}
                    <div>
                      <h4 className="font-serif text-lg font-bold leading-tight">
                        {sheet.mode === 'menu'
                          ? 'Choose Action'
                          : 'Creator Upload Studio'}
                      </h4>
                      {sheet.mode === 'menu' && (
                        <p
                          className="text-[11px]"
                          style={{ color: 'var(--meei-text-sec)' }}
                        >
                          Upload Story, Photo/Reels, Video or Go Live right now
                        </p>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {sheet.mode === 'menu' && (
                  <div className="grid grid-cols-2 gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openCreatorUploadStudio('post', 'photo')}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                      }}
                      className="p-4 rounded-2xl border text-left space-y-2.5 transition cursor-pointer"
                    >
                      <span className="w-11 h-11 rounded-2xl btn-gold-shine flex items-center justify-center shadow-lg">
                        <FilePlus2 className="w-5 h-5" />
                      </span>
                      <div>
                        <p
                          className="text-sm font-extrabold"
                          style={{ color: 'var(--meei-text)' }}
                        >
                          Creator Upload
                        </p>
                        <p
                          className="text-[11px] mt-0.5"
                          style={{ color: 'var(--meei-text-sec)' }}
                        >
                          Story · Photo/Reels · Video
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => openCreatorStudio('live_setup')}
                      className="p-4 rounded-2xl bg-gradient-to-br from-[#23140c] to-[#120a06] border border-[#f5d680]/60 text-left space-y-2.5 transition cursor-pointer"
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

                {sheet.mode === 'create_post' && (() => {
                  const isVideoTab = uploadStudioTab === 'longvideo';
                  const isPhotoReelsTab = uploadStudioTab === 'post';
                  const isReelSelected = isPhotoReelsTab && uploadPhotoReelSubType === 'reel';
                  const pickerMeta = isVideoTab
                    ? {
                        heading: 'Upload Video File',
                        badge: 'Video',
                        buttonLabel: newPostMediaUrl
                          ? 'Change Video File'
                          : 'Select Video from Device',
                        accept: 'video/*',
                        isVideo: true,
                      }
                    : uploadStudioTab === 'story'
                    ? {
                        heading: 'Upload Story Media File',
                        badge: 'Story',
                        buttonLabel: newPostMediaUrl
                          ? 'Change Photo/Reel File'
                          : 'Select Photo/Reel from Device',
                        accept: 'image/*,video/*',
                        isVideo: newPostIsVideo,
                      }
                    : isReelSelected
                    ? {
                        heading: 'Upload Reel File',
                        badge: 'Reel',
                        buttonLabel: newPostMediaUrl
                          ? 'Change Reel File'
                          : 'Select Reel from Device',
                        accept: 'video/*',
                        isVideo: true,
                      }
                    : {
                        heading: 'Upload Photo File',
                        badge: 'Photo',
                        buttonLabel: newPostMediaUrl
                          ? 'Change Photo File'
                          : 'Select Photo from Device',
                        accept: 'image/*',
                        isVideo: false,
                      };

                  return (
                    <form onSubmit={handlePublishCreatorUpload} className="space-y-3">
                      {/* Strict 3-Tab Switch: Story | Photo/Reels | Video */}
                      <div
                        className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
                        style={{
                          backgroundColor: 'var(--meei-elev)',
                          borderColor: 'var(--meei-border)',
                        }}
                      >
                        {(
                          [
                            { id: 'story', label: 'Story', icon: Sparkles },
                            { id: 'post', label: 'Photo/Reels', icon: ImageIcon },
                            { id: 'longvideo', label: 'Video', icon: Film },
                          ] as const
                        ).map((tab) => {
                          const TabIcon = tab.icon;
                          const active = uploadStudioTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => {
                                setUploadStudioTab(tab.id);
                                setNewPostMediaUrl('');
                                setNewPostPosterUrl('');
                                setNewPostFile(null);
                                setNewPostThumbFile(null);
                                setNewPostIsVideo(
                                  tab.id === 'longvideo' ||
                                    (tab.id === 'post' && uploadPhotoReelSubType === 'reel')
                                );
                                setNewPostDuration(tab.id === 'longvideo' ? '12:40' : '0:30');
                              }}
                              className={`py-2 px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                active ? 'btn-gold-shine' : ''
                              }`}
                              style={!active ? { color: 'var(--meei-text)' } : undefined}
                            >
                              <TabIcon className="w-3.5 h-3.5" />
                              <span>{tab.label}</span>
                            </button>
                          );
                        })}
                      </div>

                      {/* Photo vs Reel Sub-Toggle inside Photo/Reels Tab */}
                      {isPhotoReelsTab && (
                        <div
                          className="grid grid-cols-2 gap-1.5 p-1 rounded-xl border"
                          style={{
                            backgroundColor: 'var(--meei-elev)',
                            borderColor: 'var(--meei-border)',
                          }}
                        >
                          {(
                            [
                              { id: 'photo', label: 'Photo', icon: ImageIcon },
                              { id: 'reel', label: 'Reel', icon: Clapperboard },
                            ] as const
                          ).map((sub) => {
                            const SubIcon = sub.icon;
                            const active = uploadPhotoReelSubType === sub.id;
                            return (
                              <button
                                key={sub.id}
                                type="button"
                                onClick={() => {
                                  setUploadPhotoReelSubType(sub.id);
                                  setNewPostMediaUrl('');
                                  setNewPostPosterUrl('');
                                  setNewPostFile(null);
                                  setNewPostIsVideo(sub.id === 'reel');
                                  setNewPostDuration('0:30');
                                }}
                                className={`py-1.5 px-2 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                                  active ? 'btn-gold-shine' : ''
                                }`}
                                style={!active ? { color: 'var(--meei-text)' } : undefined}
                              >
                                <SubIcon className="w-3 h-3" />
                                <span>{sub.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      )}

                      {/* Device File Picker Section (Local Files Only — No URL Inputs) */}
                      <div
                        className="p-3 rounded-2xl border space-y-2"
                        style={{
                          backgroundColor: 'var(--meei-elev)',
                          borderColor: 'var(--meei-border)',
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-bold">{pickerMeta.heading}</span>
                          <span
                            className="px-2 py-0.5 rounded-full text-[9px] font-extrabold"
                            style={{
                              backgroundColor: 'var(--meei-featured-badge-bg)',
                              color: 'var(--meei-accent)',
                            }}
                          >
                            {pickerMeta.badge}
                          </span>
                        </div>

                        <label
                          className="w-full py-2.5 px-3 rounded-xl text-xs font-bold cursor-pointer border flex items-center justify-center gap-2 transition hover:opacity-90"
                          style={{
                            backgroundColor: 'var(--meei-card)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                        >
                          {pickerMeta.isVideo ? (
                            <Video
                              className="w-4 h-4"
                              style={{ color: 'var(--meei-accent)' }}
                            />
                          ) : (
                            <Upload
                              className="w-4 h-4"
                              style={{ color: 'var(--meei-accent)' }}
                            />
                          )}
                          <span>{pickerMeta.buttonLabel}</span>
                          <input
                            type="file"
                            accept={pickerMeta.accept}
                            className="hidden"
                            onChange={async (e) => {
                              const file = e.target.files?.[0];
                              e.target.value = '';
                              if (!file) return;
                              const isSelectedVideo =
                                isVideoTab ||
                                isReelSelected ||
                                file.type.startsWith('video/');
                              if (isSelectedVideo && file.type.startsWith('video/')) {
                                const blobUrl = URL.createObjectURL(file);
                                setNewPostFile(file);
                                setNewPostMediaUrl(blobUrl);
                                setNewPostIsVideo(true);
                                const meta = await extractVideoThumbnailAndDuration(file);
                                setNewPostDuration(
                                  meta.durationLabel || (isReelSelected ? '0:28' : '12:40')
                                );
                                if (meta.posterDataUrl && !newPostThumbFile) {
                                  setNewPostPosterUrl(meta.posterDataUrl);
                                }
                                onShowToast(`Selected: ${file.name}`);
                                return;
                              }
                              try {
                                const dataUrl = await processUploadedImage(file, 960, 0.82);
                                setNewPostFile(file);
                                setNewPostMediaUrl(dataUrl);
                                setNewPostIsVideo(false);
                                if (!isVideoTab) setNewPostPosterUrl('');
                                onShowToast(`Selected: ${file.name}`);
                              } catch {
                                onShowToast('Unable to read media file');
                              }
                            }}
                          />
                        </label>

                        {newPostMediaUrl && (
                          <div
                            className="h-28 rounded-xl overflow-hidden border bg-black"
                            style={{ borderColor: 'var(--meei-border)' }}
                          >
                            {newPostIsVideo || isVideoTab ? (
                              <video
                                src={newPostMediaUrl}
                                poster={newPostPosterUrl || undefined}
                                muted
                                loop
                                autoPlay
                                playsInline
                                controls
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ResilientImage
                                src={newPostMediaUrl}
                                alt="Selected preview"
                                fallbackLabel="Preview"
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        )}
                      </div>

                      {/* Video Thumbnail Picker (Shown ONLY on Video Tab) */}
                      {isVideoTab && (
                        <div
                          className="p-3 rounded-2xl border space-y-2"
                          style={{
                            backgroundColor: 'var(--meei-elev)',
                            borderColor: 'var(--meei-border)',
                          }}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold">
                              Upload Video Thumbnail
                            </span>
                            <span
                              className="text-[9.5px] font-bold"
                              style={{ color: 'var(--meei-accent)' }}
                            >
                              Thumbnail
                            </span>
                          </div>

                          <label
                            className="w-full py-2 px-3 rounded-xl text-xs font-bold cursor-pointer border flex items-center justify-center gap-2 transition hover:opacity-90"
                            style={{
                              backgroundColor: 'var(--meei-card)',
                              borderColor: 'var(--meei-border)',
                              color: 'var(--meei-text)',
                            }}
                          >
                            <ImageIcon
                              className="w-4 h-4"
                              style={{ color: 'var(--meei-accent)' }}
                            />
                            <span>
                              {newPostPosterUrl
                                ? 'Change Thumbnail Image'
                                : 'Select Thumbnail Image'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                try {
                                  const dataUrl = await processUploadedImage(file, 960, 0.82);
                                  setNewPostThumbFile(file);
                                  setNewPostPosterUrl(dataUrl);
                                  onShowToast('Thumbnail attached');
                                } catch {
                                  onShowToast('Unable to read thumbnail image');
                                }
                              }}
                            />
                          </label>

                          {newPostPosterUrl && (
                            <div
                              className="h-24 rounded-xl overflow-hidden border bg-black"
                              style={{ borderColor: 'var(--meei-border)' }}
                            >
                              <ResilientImage
                                src={newPostPosterUrl}
                                alt="Video thumbnail preview"
                                fallbackLabel="Thumbnail"
                                className="w-full h-full object-cover"
                              />
                            </div>
                          )}
                        </div>
                      )}

                      {uploadStudioTab !== 'story' && (
                        <div>
                          <label className="block text-[11px] font-bold mb-1">Title</label>
                          <input
                            type="text"
                            required
                            value={newPostTitle}
                            onChange={(e) => setNewPostTitle(e.target.value)}
                            onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                            placeholder={
                              isVideoTab
                                ? 'e.g., Sunset Yacht Tour in Positano'
                                : isReelSelected
                                ? 'e.g., Santorini Cliff Reel'
                                : 'e.g., Golden Hour in Oia'
                            }
                            style={{
                              backgroundColor: 'var(--meei-elev)',
                              borderColor: 'var(--meei-border)',
                              color: 'var(--meei-text)',
                            }}
                            className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                          />
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-bold mb-1">Caption</label>
                        <textarea
                          rows={2}
                          required
                          value={newPostCaption}
                          onChange={(e) => setNewPostCaption(e.target.value)}
                          onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                          placeholder="Write an engaging caption for your followers..."
                          style={{
                            backgroundColor: 'var(--meei-elev)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                        />
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold mb-1">Tags</label>
                        <input
                          type="text"
                          value={newPostTags}
                          onChange={(e) => setNewPostTags(e.target.value)}
                          onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                          placeholder="#Travel #Luxury #Santorini #Vlog"
                          style={{
                            backgroundColor: 'var(--meei-elev)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                        />
                      </div>

                      {isVideoTab && (
                        <label className="flex items-center gap-2 text-xs font-semibold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={studioSetFeaturedVideo}
                            onChange={(e) => setStudioSetFeaturedVideo(e.target.checked)}
                            className="accent-[#E5B96B] w-4 h-4"
                          />
                          <span>Set as Featured Video on Profile</span>
                        </label>
                      )}

                      <button
                        type="submit"
                        disabled={publishingPost}
                        className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine uppercase tracking-wider disabled:opacity-60 cursor-pointer"
                      >
                        {publishingPost
                          ? 'Publishing...'
                          : uploadStudioTab === 'story'
                          ? 'Publish Story'
                          : isVideoTab
                          ? 'Publish Video'
                          : isReelSelected
                          ? 'Publish Reel'
                          : 'Publish Photo'}
                      </button>
                    </form>
                  );
                })()}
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
              const isTargetPrimeHost = !['creator_ankit', 'creator_ravi'].includes(targetAuthor.uid);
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
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-serif text-base font-bold text-white truncate">
                            {targetAuthor.name}
                          </h4>
                          {isTargetPrimeHost ? (
                            <button
                              type="button"
                              onClick={() =>
                                setSheet({
                                  type: 'subscription',
                                  targetHostName: targetAuthor.name,
                                  targetHostUid: targetAuthor.uid,
                                })
                              }
                              className="golden-shine-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide shrink-0 shadow cursor-pointer hover:scale-[1.03] active:scale-[0.98] transition-transform"
                              title="Tap Prime Host badge to subscribe (₹600/mo)"
                            >
                              <Crown className="w-2.5 h-2.5 shrink-0" />
                              <span>Prime Host</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() =>
                                onShowToast('Subscription is available only on Prime Host profiles')
                              }
                              className="golden-shine-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide shrink-0 shadow cursor-pointer opacity-85"
                            >
                              <Crown className="w-2.5 h-2.5 shrink-0" />
                              <span>Host</span>
                            </button>
                          )}
                        </div>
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
              <React.Suspense fallback={<div className="p-6 text-center text-xs text-stone-400">Loading boost options…</div>}>
                <BoostPostSheet
                  initialPost={sheet.post}
                  availablePosts={boostablePostOptions}
                  userAdPromotions={userAdPromotions}
                  saPricing={saPricing}
                  onSubmitAdPromotion={onSubmitAdPromotion}
                  onClose={closeSheet}
                  onShowToast={onShowToast}
                />
              </React.Suspense>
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
              <div
                className="-m-4 p-4 space-y-2.5"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between mb-1">
                  <h4 className="font-serif text-lg font-bold">Profile Options</h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    onClick={copyLink}
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-between border cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Link2 className="w-4 h-4" />
                      <span>Copy Profile Link</span>
                    </span>
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      closeSheet();
                      setActiveAppTab('profile');
                      if (profileScrollRef.current) profileScrollRef.current.scrollTop = 0;
                      setIsCoverExpanded(true);
                    }}
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-between border cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Maximize2 className="w-4 h-4" />
                      <span>View Full-Screen Cover</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => openCreatorUploadStudio('post', 'photo')}
                    className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-between btn-gold-shine cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <Upload className="w-4 h-4" />
                      <span>UPLOAD Story / Photo-Reels / Video</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'coverManager' })}
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-full py-2.5 px-3.5 rounded-2xl text-xs font-bold flex items-center justify-between border cursor-pointer"
                  >
                    <span className="flex items-center gap-2">
                      <ImageIcon className="w-4 h-4" />
                      <span>Manage Cover Photos &amp; Videos (Max 3)</span>
                    </span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}

            {sheet.type === 'editProfile' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg font-bold">
                    Edit Profile &amp; Theme
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {/* Two-Theme Switcher (Espresso Gold | Gala Gold Lite) */}
                <div
                  className="p-2.5 rounded-2xl border space-y-1.5"
                  style={{
                    backgroundColor: 'var(--meei-elev)',
                    borderColor: 'var(--meei-border)',
                  }}
                >
                  <label
                    className="block text-[10.5px] font-bold uppercase tracking-wider"
                    style={{ color: 'var(--meei-accent)' }}
                  >
                    Profile Theme
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        onChangeThemeKey?.('espresso');
                        onShowToast('Espresso Gold theme active');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                        !isGalaLight
                          ? 'border-2 border-[#E5B96B] bg-[#120E0B] text-[#F7D88B] shadow'
                          : 'border opacity-80'
                      }`}
                      style={
                        isGalaLight
                          ? {
                              backgroundColor: 'var(--meei-card)',
                              borderColor: 'var(--meei-border)',
                              color: 'var(--meei-text)',
                            }
                          : undefined
                      }
                    >
                      <span className="w-3 h-3 rounded-full bg-[#120E0B] border border-[#E5B96B]" />
                      <span>Espresso Gold</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onChangeThemeKey?.('gala');
                        onShowToast('Gala Gold Lite theme active');
                      }}
                      className={`py-2 px-3 rounded-xl text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition ${
                        isGalaLight
                          ? 'border-2 border-[#B8862D] bg-[#FBF8F3] text-[#1B1410] shadow'
                          : 'border opacity-80'
                      }`}
                      style={
                        !isGalaLight
                          ? {
                              backgroundColor: 'var(--meei-card)',
                              borderColor: 'var(--meei-border)',
                              color: 'var(--meei-text)',
                            }
                          : undefined
                      }
                    >
                      <span className="w-3 h-3 rounded-full bg-[#FBF8F3] border border-[#B8862D]" />
                      <span>Gala Gold Lite</span>
                    </button>
                  </div>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onSaveProfileDetails?.({
                      name: draftProfName.trim() || profile.name,
                      tagline: draftProfTagline.trim() || profile.tagline,
                      bio: draftProfBio.trim() || profile.bio,
                      scriptText: draftProfScript,
                    });
                    closeSheet();
                    onShowToast('Profile updated ✨');
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Profile Photo</label>
                    <div className="flex items-center gap-2">
                      <div className="w-11 h-11 rounded-full overflow-hidden border shrink-0">
                        <ResilientImage
                          src={profile.avatarUrl}
                          alt={profile.name}
                          fallbackLabel={profile.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <label
                        className="px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer"
                        style={{
                          backgroundColor: 'var(--meei-elev)',
                          borderColor: 'var(--meei-border)',
                          color: 'var(--meei-text)',
                        }}
                      >
                        Upload New Photo
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={async (e) => {
                            const file = e.target.files?.[0];
                            e.target.value = '';
                            if (!file) return;
                            try {
                              const dataUrl = await processUploadedImage(file, 512, 0.85);
                              onUpdateProfileMedia?.({ avatarUrl: dataUrl });
                              onShowToast('Profile photo updated');
                            } catch {
                              onShowToast('Unable to read image file');
                            }
                          }}
                        />
                      </label>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1">Display Name</label>
                    <input
                      type="text"
                      required
                      value={draftProfName}
                      onChange={(e) => setDraftProfName(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Gold Shine Subtitle Tagline
                    </label>
                    <input
                      type="text"
                      required
                      value={draftProfTagline}
                      onChange={(e) => setDraftProfTagline(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1">Bio</label>
                    <textarea
                      rows={2}
                      required
                      value={draftProfBio}
                      onChange={(e) => setDraftProfBio(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold mb-1">
                      Cover Handwritten Script
                    </label>
                    <textarea
                      rows={3}
                      value={draftProfScript}
                      onChange={(e) => setDraftProfScript(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer"
                  >
                    Save Profile
                  </button>
                </form>
              </div>
            )}

            {sheet.type === 'coverManager' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-serif text-lg font-bold">Manage Cover Media</h4>
                    <p
                      className="text-[10.5px]"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Upload up to 3 photos or videos from your device. Only 1 displays cleanly on your profile.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2.5">
                  {[0, 1, 2].map((idx) => {
                    const item = coverSlots[idx];
                    const isActive = activeCoverIdx === idx && Boolean(item);
                    return (
                      <div
                        key={idx}
                        className={`p-2.5 rounded-2xl border space-y-2 ${
                          isActive ? 'ring-2 ring-[#E5B96B]' : ''
                        }`}
                        style={{
                          backgroundColor: 'var(--meei-elev)',
                          borderColor: 'var(--meei-border)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-bold">
                            Cover Slot #{idx + 1}{' '}
                            {item ? `(${item.type.toUpperCase()})` : '(Empty)'}
                          </span>
                          {item && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveCoverIdx(idx);
                                broadcastCoverSlotsSync(coverSlots, idx);
                                onUpdateProfileMedia?.({
                                  bannerUrl: item.url,
                                  bannerMediaType: item.type,
                                });
                                onShowToast(`Cover #${idx + 1} is now live`);
                              }}
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer ${
                                isActive
                                  ? 'bg-[#E5B96B] text-[#120E0B]'
                                  : 'border'
                              }`}
                              style={
                                !isActive
                                  ? {
                                      borderColor: 'var(--meei-accent)',
                                      color: 'var(--meei-text)',
                                    }
                                  : undefined
                              }
                            >
                              {isActive ? '✓ Active on Profile' : 'Set as Cover'}
                            </button>
                          )}
                        </div>

                        {item && (
                          <div
                            className={`relative rounded-xl overflow-hidden bg-black ${
                              item.type === 'video'
                                ? 'w-24 aspect-[9/16] mx-auto border border-white/15'
                                : 'h-20'
                            }`}
                          >
                            {item.type === 'video' ? (
                              <video
                                key={item.url}
                                ref={(el) => {
                                  if (el) {
                                    el.defaultMuted = true;
                                    el.muted = true;
                                    el.playsInline = true;
                                  }
                                }}
                                src={item.url.startsWith('idb://') ? undefined : item.url}
                                poster={item.url === '/intro.mp4' ? '/intro-poster.jpg' : undefined}
                                muted
                                loop
                                autoPlay
                                playsInline
                                preload="auto"
                                onLoadedData={(e) => {
                                  e.currentTarget.muted = true;
                                  e.currentTarget.play().catch(() => {});
                                }}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <ResilientImage
                                src={item.url}
                                alt={item.label}
                                fallbackLabel={`Cover ${idx + 1}`}
                                className="w-full h-full object-cover"
                              />
                            )}
                          </div>
                        )}

                        <div className="grid grid-cols-2 gap-1.5">
                          <label
                            className="py-1.5 px-2 rounded-xl text-[10px] font-bold text-center cursor-pointer border flex items-center justify-center gap-1"
                            style={{
                              borderColor: 'var(--meei-border)',
                              backgroundColor: 'var(--meei-card)',
                              color: 'var(--meei-text)',
                            }}
                          >
                            <Upload className="w-3 h-3" />
                            <span>Photo / 9:16 Video</span>
                            <input
                              type="file"
                              accept="image/*,video/*"
                              className="hidden"
                              onChange={async (e) => {
                                const file = e.target.files?.[0];
                                e.target.value = '';
                                if (!file) return;
                                const isVid =
                                  file.type.startsWith('video/') ||
                                  /\.(mp4|mov|webm|m4v)$/i.test(file.name);
                                try {
                                  const nextId = `cov_${Date.now()}`;
                                  let nextUrl: string;
                                  if (isVid) {
                                    nextUrl = URL.createObjectURL(file);
                                    ACTIVE_COVER_VIDEO_BLOB_URLS.add(nextUrl);
                                    await saveCoverBlobToIdb(nextId, file);
                                  } else {
                                    nextUrl = await processUploadedImage(file, 1200, 0.84);
                                  }
                                  const nextItem: CoverSlotItem = {
                                    id: nextId,
                                    type: isVid ? 'video' : 'image',
                                    url: nextUrl,
                                    label: file.name,
                                  };
                                  const copy = [...coverSlots];
                                  copy[idx] = nextItem;
                                  setCoverSlots(copy);
                                  setActiveCoverIdx(idx);
                                  broadcastCoverSlotsSync(copy, idx);
                                  onUpdateProfileMedia?.({
                                    bannerUrl: nextUrl,
                                    bannerMediaType: isVid ? 'video' : 'image',
                                  });
                                  onShowToast(
                                    `${isVid ? 'Video' : 'Photo'} set to Cover #${idx + 1}`
                                  );
                                } catch {
                                  onShowToast('Unable to read cover file');
                                }
                              }}
                            />
                          </label>

                          <button
                            type="button"
                            onClick={() => {
                              if (coverSlots.filter(Boolean).length <= 1) {
                                onShowToast('At least 1 cover item must remain');
                                return;
                              }
                              const removed = coverSlots[idx];
                              if (removed?.id) {
                                deleteCoverBlobFromIdb(removed.id).catch(() => {});
                              }
                              const next = coverSlots.filter((_, i) => i !== idx);
                              const nextActive = Math.max(0, Math.min(activeCoverIdx, next.length - 1));
                              setCoverSlots(next);
                              setActiveCoverIdx(nextActive);
                              broadcastCoverSlotsSync(next, nextActive);
                              if (next[nextActive]) {
                                onUpdateProfileMedia?.({
                                  bannerUrl: next[nextActive].url,
                                  bannerMediaType: next[nextActive].type,
                                });
                              }
                              onShowToast(`Cover Slot #${idx + 1} removed`);
                            }}
                            style={{
                              borderColor: 'var(--meei-border)',
                              backgroundColor: 'var(--meei-card)',
                            }}
                            className="py-1.5 px-2 rounded-xl text-[10px] font-bold border flex items-center justify-center gap-1 text-rose-500 cursor-pointer"
                          >
                            <Trash2 className="w-3 h-3" />
                            <span>Remove</span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {sheet.type === 'editSocials' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg font-bold">Links &amp; Website</h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl border"
                  style={{
                    backgroundColor: 'var(--meei-elev)',
                    borderColor: 'var(--meei-border)',
                  }}
                >
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editSocials', tab: 'socials' })}
                    className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      sheet.tab === 'socials' ? 'btn-gold-shine' : ''
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    <span>Social Links</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSheet({ type: 'editSocials', tab: 'website' })}
                    className={`py-1.5 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition cursor-pointer ${
                      sheet.tab === 'website' ? 'btn-gold-shine' : ''
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Website Link</span>
                  </button>
                </div>

                {sheet.tab === 'socials' ? (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const nextSocials: SocialLink[] = socials.map((s) => ({
                        ...s,
                        url: (draftSocialUrls[s.id] ?? s.url).trim(),
                      }));
                      onUpdateCreatorSections?.({ socials: nextSocials });
                      closeSheet();
                      onShowToast('Social links updated');
                    }}
                    className="space-y-2.5"
                  >
                    {socials.map((s) => (
                      <div key={s.id} className="flex items-center gap-2">
                        <span className="social-squircle shrink-0">
                          {renderSocialGlyph(s.id)}
                        </span>
                        <div className="flex-1">
                          <label className="block text-[10px] font-bold mb-0.5">
                            {s.name}
                          </label>
                          <input
                            type="url"
                            value={draftSocialUrls[s.id] ?? ''}
                            onChange={(e) =>
                              setDraftSocialUrls((prev) => ({
                                ...prev,
                                [s.id]: e.target.value,
                              }))
                            }
                            placeholder={`https://${s.id}.com/username`}
                            style={{
                              backgroundColor: 'var(--meei-elev)',
                              borderColor: 'var(--meei-border)',
                              color: 'var(--meei-text)',
                            }}
                            className="w-full px-3 py-1.5 rounded-xl text-xs border outline-none"
                          />
                        </div>
                      </div>
                    ))}
                    <button
                      type="submit"
                      className="w-full mt-2 py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer"
                    >
                      Save Social Links
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const val = draftWebsiteUrl.trim();
                      onSaveProfileDetails?.({ url: val });
                      closeSheet();
                      onShowToast(val ? 'Website link updated ✨' : 'Website link cleared');
                    }}
                    className="space-y-3"
                  >
                    <div
                      className="p-3 rounded-2xl border space-y-2.5"
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <span className="social-squircle shrink-0">
                          <Globe className="w-4 h-4" />
                        </span>
                        <div>
                          <p className="text-xs font-bold">Official Website URL</p>
                          <p
                            className="text-[10px]"
                            style={{ color: 'var(--meei-text-sec)' }}
                          >
                            Displayed as a clickable Globe icon in your social links bar.
                          </p>
                        </div>
                      </div>
                      <div>
                        <label className="block text-[10.5px] font-bold mb-1">
                          Website URL
                        </label>
                        <input
                          type="url"
                          value={draftWebsiteUrl}
                          onChange={(e) => setDraftWebsiteUrl(e.target.value)}
                          placeholder="https://yourwebsite.com"
                          style={{
                            backgroundColor: 'var(--meei-card)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                          className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                        />
                      </div>
                      <div className="flex items-center justify-between pt-1">
                        <span
                          className="text-[10.5px] font-semibold"
                          style={{ color: 'var(--meei-text-sec)' }}
                        >
                          Leave empty to clear link
                        </span>
                        <button
                          type="button"
                          onClick={() => setDraftWebsiteUrl('')}
                          className="text-[10.5px] font-bold text-rose-500 hover:underline cursor-pointer"
                        >
                          Clear Link
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer"
                    >
                      Save Website Link
                    </button>
                  </form>
                )}
              </div>
            )}

            {sheet.type === 'editCategories' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg font-bold">
                    Edit 4 Highlight Cards
                  </h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    onUpdateCreatorSections?.({ quickHub: draftCategories });
                    closeSheet();
                    onShowToast('Highlight cards updated');
                  }}
                  className="space-y-2.5"
                >
                  {draftCategories.map((c, idx) => (
                    <div
                      key={c.id}
                      className="p-2.5 rounded-2xl border grid grid-cols-2 gap-2"
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                      }}
                    >
                      <div>
                        <label className="block text-[9.5px] font-bold">
                          Card #{idx + 1} Title
                        </label>
                        <input
                          type="text"
                          required
                          value={c.title}
                          onChange={(e) => {
                            const v = e.target.value;
                            setDraftCategories((prev) =>
                              prev.map((item, i) => (i === idx ? { ...item, title: v } : item))
                            );
                          }}
                          style={{
                            backgroundColor: 'var(--meei-card)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs border mt-0.5 outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[9.5px] font-bold">Subtitle</label>
                        <input
                          type="text"
                          required
                          value={c.subtitle}
                          onChange={(e) => {
                            const v = e.target.value;
                            setDraftCategories((prev) =>
                              prev.map((item, i) =>
                                i === idx ? { ...item, subtitle: v } : item
                              )
                            );
                          }}
                          style={{
                            backgroundColor: 'var(--meei-card)',
                            borderColor: 'var(--meei-border)',
                            color: 'var(--meei-text)',
                          }}
                          className="w-full px-2.5 py-1.5 rounded-lg text-xs border mt-0.5 outline-none"
                        />
                      </div>
                    </div>
                  ))}
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer"
                  >
                    Save Highlight Cards
                  </button>
                </form>
              </div>
            )}

            {sheet.type === 'editFeatured' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg font-bold">Edit Featured Video</h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const nextFeat: FeaturedVideo = {
                      ...featuredVideo,
                      title: draftFeatTitle.trim() || featuredVideo.title,
                      description: draftFeatDesc.trim() || featuredVideo.description,
                    };
                    onUpdateCreatorSections?.({ featuredVideo: nextFeat });
                    closeSheet();
                    onShowToast('Featured video updated');
                  }}
                  className="space-y-3"
                >
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Video Title</label>
                    <input
                      type="text"
                      required
                      value={draftFeatTitle}
                      onChange={(e) => setDraftFeatTitle(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold mb-1">Description</label>
                    <textarea
                      rows={2}
                      required
                      value={draftFeatDesc}
                      onChange={(e) => setDraftFeatDesc(e.target.value)}
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2 rounded-xl text-xs border outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer"
                  >
                    Save Featured Video
                  </button>
                </form>
              </div>
            )}

            {sheet.type === 'editPosts' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-center justify-between">
                  <h4 className="font-serif text-lg font-bold">Manage Latest Posts</h4>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="space-y-2">
                  {posts.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between p-2 rounded-xl border"
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                      }}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-9 h-9 rounded-lg overflow-hidden shrink-0">
                          <ResilientImage
                            src={p.image}
                            alt={p.title}
                            fallbackLabel={p.title}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <p className="text-xs font-bold truncate">{p.title}</p>
                      </div>
                      {posts.length > 1 && (
                        <button
                          type="button"
                          onClick={() => {
                            const remaining = posts.filter((item) => item.id !== p.id);
                            onUpdateCreatorSections?.({ posts: remaining });
                            onShowToast('Post removed');
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/15 text-rose-500 text-[10px] font-bold shrink-0 cursor-pointer"
                        >
                          Delete
                        </button>
                      )}
                    </div>
                  ))}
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
                    <div className="relative h-28 rounded-2xl overflow-hidden border border-white/15 bg-black">
                      {isBannerVideo ? (
                        <video
                          key={profile.bannerUrl}
                          ref={(el) => {
                            if (el) {
                              el.defaultMuted = true;
                              el.muted = true;
                              el.playsInline = true;
                            }
                          }}
                          src={profile.bannerUrl.startsWith('idb://') ? undefined : profile.bannerUrl}
                          muted
                          loop
                          autoPlay
                          playsInline
                          preload="auto"
                          onLoadedData={(e) => {
                            e.currentTarget.muted = true;
                            e.currentTarget.play().catch(() => {});
                          }}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <ResilientImage
                          src={profile.bannerUrl}
                          alt="Cover preview"
                          fallbackLabel={profile.name}
                          className="w-full h-full object-cover"
                        />
                      )}
                    </div>

                    <label className="w-full min-h-[44px] rounded-xl bg-white text-stone-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer hover:opacity-90 transition-opacity px-3">
                      <Upload className="w-4 h-4" />
                      <span>Upload Cover Photo / 9:16 Video</span>
                      <input
                        type="file"
                        accept="image/*,video/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          const isVid =
                            file.type.startsWith('video/') ||
                            /\.(mp4|mov|webm|m4v)$/i.test(file.name);
                          try {
                            const nextId = `cov_${Date.now()}`;
                            const nextUrl = isVid
                              ? URL.createObjectURL(file)
                              : await processUploadedImage(file, 1200, 0.84);
                            if (isVid) {
                              ACTIVE_COVER_VIDEO_BLOB_URLS.add(nextUrl);
                              await saveCoverBlobToIdb(nextId, file);
                            }
                            const copy = [...coverSlots];
                            copy[0] = {
                              id: nextId,
                              type: isVid ? 'video' : 'image',
                              url: nextUrl,
                              label: file.name,
                            };
                            setCoverSlots(copy);
                            setActiveCoverIdx(0);
                            broadcastCoverSlotsSync(copy, 0);
                            onUpdateProfileMedia?.({
                              bannerUrl: nextUrl,
                              bannerMediaType: isVid ? 'video' : 'image',
                            });
                            onShowToast(isVid ? 'Cover video updated' : 'Cover photo updated');
                          } catch {
                            onShowToast('Unable to read cover file');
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
                            onUpdateProfileMedia?.({
                              bannerUrl: preset.url,
                              bannerMediaType: 'image',
                            });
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
                      onChange={(e) => {
                        const val = e.target.value;
                        const isVidUrl = /\.(mp4|webm|mov|m4v)(\?|$)/i.test(val) || val.startsWith('data:video/');
                        onUpdateProfileMedia?.({
                          bannerUrl: val,
                          bannerMediaType: isVidUrl ? 'video' : 'image',
                        });
                      }}
                      placeholder="Paste cover image or .mp4 video URL"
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
                  {featuredVideoStreamUrl ? (
                    <video
                      src={featuredVideoStreamUrl}
                      poster={featuredVideo.thumbnailUrl}
                      controls
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <>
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
                    </>
                  )}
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

            {sheet.type === 'subscription' && (() => {
              const targetHostDisplayName = sheet.targetHostName || profile.name;
              const isViewingCustomHost = Boolean(
                sheet.targetHostName && sheet.targetHostName !== profile.name
              );
              const alreadySubscribedToTarget = isViewingCustomHost
                ? subscribedHostNames.includes(targetHostDisplayName)
                : isSubscribed;
              return (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-8 h-8 rounded-full golden-shine-btn flex items-center justify-center">
                      <Crown className="w-4 h-4" />
                    </span>
                    <div>
                      <h4 className="font-serif text-base font-bold text-white">
                        {targetHostDisplayName} · Prime Host Pass
                      </h4>
                      <p className="text-[11px] text-amber-300">
                        Unlocks VIP Shine Badge · 1x/Mo ID · 30m Video Call · Direct Inbox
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

                {alreadySubscribedToTarget ? (
                  <div className="space-y-3">
                    {/* Active VIP Shine Status */}
                    <div className="p-3 rounded-2xl bg-gradient-to-br from-[#2a1a0d] to-stone-950 border border-amber-400/50 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="golden-shine-btn inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold">
                          <Crown className="w-3 h-3" />
                          <span>VIP SHINE ACTIVE</span>
                        </span>
                        <span className="text-[10.5px] font-semibold text-emerald-300">
                          Subscribed to {subscribedHostNames[0] || targetHostDisplayName}
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-300 leading-snug">
                        Your VIP Shine badge is active on your profile &amp; chats, and Direct Inbox messaging with {targetHostDisplayName} is unlocked.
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

                    {/* 1. Custom 6-Char User ID Privilege */}
                    <div className="p-3 rounded-2xl bg-stone-950 border border-white/15 space-y-2.5">
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                          <span className="text-xs font-bold text-white">
                            6-Char User ID ({isSubscribed ? '1 Time / Month' : '1 Time / 6 Months'})
                          </span>
                        </div>
                        <span className="text-[10px] font-bold text-amber-300 tabular-nums">
                          {idChangeStatus.remainingChanges} / 1 left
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
                            6 Letters / Numbers Only
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            maxLength={6}
                            value={svipSlug}
                            onChange={(e) =>
                              setSvipSlug(
                                e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
                              )
                            }
                            placeholder="6-char ID (e.g. MEEI07)"
                            className="flex-1 min-w-0 rounded-xl bg-stone-900 border border-white/15 px-2.5 py-2 text-xs font-mono tracking-widest uppercase text-white outline-none focus:border-amber-400"
                          />
                          <button
                            type="button"
                            disabled={svipSaving || !idChangeStatus.canChange || svipSlug.trim().length !== 6}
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
                        {isSubscribed
                          ? 'VIP Shine: Change your 6-character ID once every month.'
                          : idChangeStatus.canChange
                            ? 'Normal users can change their 6-character ID once every 6 months.'
                            : `ID change locked — next change available in ${idChangeStatus.monthsRemaining} month(s).`}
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
                    {/* Paid Subscription Pricing Cards (₹600/month + 18% GST Extra) */}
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
                          ₹{monthlyGst.totalAmount.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400 tabular-nums">
                          Base ₹{monthlyGst.baseAmount.toFixed(2)} + 18% GST (₹{monthlyGst.gstAmount.toFixed(2)})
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
                          ₹{annualGst.totalAmount.toFixed(2)}
                        </p>
                        <p className="text-[10px] text-stone-400 tabular-nums">
                          Base ₹{annualGst.baseAmount.toFixed(2)} + 18% GST (₹{annualGst.gstAmount.toFixed(2)})
                        </p>
                      </button>
                    </div>

                    {/* 5 Core Paid Subscription Benefits */}
                    <div className="bg-stone-950 p-3 rounded-2xl border border-amber-400/25 space-y-2.5">
                      <p className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300">
                        Included VIP Shine Benefits
                      </p>

                      <div className="space-y-2 text-xs text-stone-200">
                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Crown className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              1. Unlock VIP Shine Badge on Your Profile
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Subscribing from {targetHostDisplayName}’s Prime Host profile immediately grants your profile &amp; chats the glowing VIP Shine badge.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Globe className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              2. 6-Char User ID Privilege (1 Time / Month)
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Change your 6-character alphanumeric User ID once every month.
                            </p>
                          </div>
                        </div>

                        <div className="flex items-start gap-2">
                          <span className="w-5 h-5 rounded-full bg-amber-500/20 text-amber-300 flex items-center justify-center shrink-0 mt-0.5">
                            <Video className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="font-bold text-white leading-snug">
                              3. Total 30Mins/Month Creator Video Call
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Video call {targetHostDisplayName} 30mins monthly. After 30 mins finish, buy 30 extra mins for ₹100.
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
                              5. Available Between {activeCreatorVideoSlot}
                            </p>
                            <p className="text-[10.5px] text-stone-400 leading-snug">
                              Prime Host receives VIP video calls only during this 4-hour daily window.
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
                          chosen.gstAmount,
                          targetHostDisplayName
                        );
                      }}
                      className="w-full min-h-[46px] rounded-full golden-shine-btn font-bold text-xs flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <Crown className="w-4 h-4" />
                      <span>
                        {isSubscribing
                          ? 'Unlocking VIP Shine...'
                          : `Subscribe · ₹${(selectedTier === 'monthly'
                              ? monthlyGst.totalAmount
                              : annualGst.totalAmount
                            ).toFixed(2)} (incl. 18% GST)`}
                      </span>
                    </button>
                  </>
                )}
              </div>
              );
            })()}

            {sheet.type === 'editUserId' && (
              <div
                className="-m-4 p-4 space-y-3"
                style={{
                  backgroundColor: 'var(--meei-card)',
                  color: 'var(--meei-text)',
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h4 className="font-serif text-lg font-bold">Edit 6-Digit User ID</h4>
                    <p
                      className="text-[10.5px]"
                      style={{ color: 'var(--meei-text-sec)' }}
                    >
                      Use strictly 6 letters or numbers (e.g. 482910 or MEEI07).
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={closeSheet}
                    aria-label="Close"
                    style={{
                      backgroundColor: 'var(--meei-elev)',
                      borderColor: 'var(--meei-border)',
                      color: 'var(--meei-text)',
                    }}
                    className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div
                  className="p-2.5 rounded-2xl border flex items-center justify-between text-xs"
                  style={{
                    backgroundColor: 'var(--meei-elev)',
                    borderColor: 'var(--meei-border)',
                  }}
                >
                  <span style={{ color: 'var(--meei-text-sec)' }}>Current ID</span>
                  <span className="font-mono font-extrabold tracking-widest">
                    {activeCountryOption.flag} {displayedMeeiId}
                  </span>
                </div>

                <div
                  className="p-2.5 rounded-2xl border text-[11px] space-y-1"
                  style={{
                    backgroundColor: 'var(--meei-elev)',
                    borderColor: 'var(--meei-border)',
                  }}
                >
                  <div className="flex items-center justify-between font-bold">
                    <span>{isSubscribed ? 'Prime Host Limit' : 'Normal User Limit'}</span>
                    <span style={{ color: 'var(--meei-accent)' }}>
                      {idChangeStatus.canChange
                        ? '1 change available'
                        : `Locked (${idChangeStatus.monthsRemaining} mo left)`}
                    </span>
                  </div>
                  <p className="text-[10px]" style={{ color: 'var(--meei-text-muted)' }}>
                    {isSubscribed
                      ? 'Prime Host can change their 6-character ID once every month.'
                      : 'Normal users can change their 6-character ID once every 6 months.'}
                  </p>
                </div>

                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const clean = draftUserId.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
                    if (!/^[A-Z0-9]{6}$/.test(clean)) {
                      onShowToast('User ID must be strictly 6 letters or numbers');
                      return;
                    }
                    if (clean === displayedMeeiId.toUpperCase()) {
                      onShowToast('Enter a new 6-character ID different from current ID');
                      return;
                    }
                    if (!idChangeStatus.canChange) {
                      onShowToast(
                        isSubscribed
                          ? 'You already changed your ID this month.'
                          : `Normal users can change ID once every 6 months (${idChangeStatus.monthsRemaining} month(s) remaining).`
                      );
                      return;
                    }
                    setSavingUserId(true);
                    try {
                      const ok = await onChangeSvipId?.(activeCountryOption.code, clean);
                      if (ok) {
                        closeSheet();
                      }
                    } finally {
                      setSavingUserId(false);
                    }
                  }}
                  className="space-y-3"
                >
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-bold">New 6-Character ID</label>
                      <span
                        className="text-[10px] font-mono font-bold"
                        style={{
                          color:
                            draftUserId.length === 6
                              ? 'var(--meei-accent)'
                              : 'var(--meei-text-muted)',
                        }}
                      >
                        {draftUserId.length}/6
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={6}
                      required
                      disabled={!idChangeStatus.canChange}
                      value={draftUserId}
                      onChange={(e) =>
                        setDraftUserId(
                          e.target.value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 6)
                        )
                      }
                      placeholder="e.g. 482910 or MEEI07"
                      style={{
                        backgroundColor: 'var(--meei-elev)',
                        borderColor: 'var(--meei-border)',
                        color: 'var(--meei-text)',
                      }}
                      className="w-full px-3 py-2.5 rounded-xl text-sm font-mono font-bold tracking-[0.25em] uppercase border outline-none disabled:opacity-50"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={
                      savingUserId ||
                      !idChangeStatus.canChange ||
                      !/^[A-Z0-9]{6}$/.test(draftUserId)
                    }
                    className="w-full py-2.5 rounded-full text-xs font-extrabold btn-gold-shine cursor-pointer disabled:opacity-50"
                  >
                    {savingUserId
                      ? 'Saving ID...'
                      : !idChangeStatus.canChange
                        ? `Available in ${idChangeStatus.monthsRemaining} Month(s)`
                        : 'Save 6-Char User ID'}
                  </button>
                </form>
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
        );
      })()}

      {/* Single-Tap Opening Ad Publisher Profile Viewer */}
      {viewedOpeningAdPublisher && (
        <div
          className={`absolute inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-3 ${
            isStandaloneMobile
              ? 'pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
              : ''
          }`}
        >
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
    <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B] bg-[#120B07]">Loading Settings…</div>}>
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
    </React.Suspense>
  ) : studioOverlay.open ? (
    <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B] bg-[#090503]">Loading Creator Studio…</div>}>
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
    </React.Suspense>
  ) : showCreatorCenter ? (
    <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-[#E5B96B] bg-[#171311]">Loading Creator Center…</div>}>
      <CreatorCenterView
        state={state}
        user={user}
        isVipSubscribed={isSubscribed}
        isBlueTickVerified={Boolean(isBlueTickVerified || profile.verified)}
        isPurchasingBlueTick={isPurchasingBlueTick}
        onPurchaseBlueTick={onPurchaseBlueTick}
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
    </React.Suspense>
  ) : (
    innerContent
  );

  if (isStandaloneMobile) {
    return (
      <div className="w-full h-full min-h-0 flex flex-col overflow-hidden">{activeInnerContent}</div>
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
