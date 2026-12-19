import React, { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut, User } from 'firebase/auth';
import {
  Code2,
  Download,
  Eye,
  LogOut,
  Moon,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  ShoppingBag,
  Sun,
} from 'lucide-react';
import {
  DEFAULT_CREATOR_STATE,
  GENERATED_IMAGES,
  MeeiThemeKey,
  THEME_PRESETS,
  resolveMeeiThemeKey,
} from './data/defaults';
import {
  AppearanceMode,
  BlockedAccountRecord,
  CartItem,
  CreatorAppState,
  CreatorProfile,
  DevicePlatform,
  EditorSection,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobPostingRecord,
  LegalPolicySection,
  MessageNotificationSettings,
  MobileTab,
  UserPostKind,
  UserPostRecord,
  UserPrivacySettings,
  UserWalletRecord,
  VirtualGiftCategory,
  VirtualGiftRecord,
  WorkspaceView,
} from './types/creator';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
  AdminBannerConfigRecord,
  auth,
  blockUserAccount,
  BLUE_TICK_MONTHLY_INR,
  BLUE_TICK_SUBSCRIPTION_KEY,
  buyExtraVideoMinutesPack,
  changeSvipUserId,
  ChatDirectoryUserRecord,
  confirmUserAgeVerification,
  consumeVipVideoCallSeconds,
  CountryAdminMessageRecord,
  createSystemNotification,
  createVipSubscription,
  CreatorVideoCallSlotId,
  creditWalletDiamonds,
  DEFAULT_ADMIN_BANNER,
  DEFAULT_LEGAL_POLICIES,
  DEFAULT_LIVE_HOUSE_MARQUEE,
  DEFAULT_PROFILE_PRIVILEGE_ID,
  DEFAULT_SA_MARQUEE,
  DEFAULT_SA_PRICING,
  DEFAULT_STREAM_POPUP_MARQUEE,
  ensureVipPerksDoc,
  fetchPremiumApplications,
  fetchUserAppearancePreference,
  fetchUserSubscriptions,
  fetchUserThemePreference,
  getDefaultMessageNotificationPrefs,
  getDefaultUserPrivacySettings,
  getMeeiPublicId,
  getUserAdminRoleInfo,
  googleProvider,
  LiveRoomRecord,
  markSystemNotificationRead,
  OpeningAdDestinationType,
  OpeningAdRecord,
  OpeningAdScopeType,
  PremiumApplicationRecord,
  SaMarqueeConfig,
  SaModerationRecord,
  SaPricingConfig,
  SaRoleAssignmentRecord,
  SaSvipGrantRecord,
  SaWalletCreditRecord,
  saveCreatorStorefront,
  saveMessageNotificationPrefs,
  saveUserAppearancePreference,
  saveUserPrivacySettings,
  saveUserThemePreference,
  submitAdPromotion,
  submitOpeningAd,
  submitPremiumApplication,
  submitSvipActionRequest,
  subscribeToAdminBanner,
  subscribeToAllAdPromotionsForAdmin,
  subscribeToAllJobApplicationsForAdmin,
  subscribeToAllJobsForAdmin,
  subscribeToAllOpeningAdsForAdmin,
  subscribeToAllPremiumApplicationsForAdmin,
  subscribeToAllSvipRequestsForAdmin,
  subscribeToApprovedAdPromotions,
  subscribeToApprovedOpeningAds,
  subscribeToBlockedAccounts,
  subscribeToChatDirectory,
  subscribeToCountryAdminMessages,
  subscribeToCountryPower,
  subscribeToGrievanceTickets,
  subscribeToLegalPolicies,
  subscribeToLiveHouseMarquee,
  subscribeToMessageNotificationPrefs,
  subscribeToProfilePrivileges,
  subscribeToPublicLiveRooms,
  subscribeToPublishedJobs,
  subscribeToSaMarquee,
  deleteUserPost,
  subscribeToPublicUserPosts,
  subscribeToSaModerations,
  subscribeToSaPricing,
  subscribeToSaRoles,
  subscribeToSaSvipGrants,
  subscribeToSaWalletCredits,
  subscribeToStreamPopupMarquee,
  subscribeToUserWallet,
  subscribeToVirtualGifts,
  subscribeToSystemNotifications,
  subscribeToUserAdPromotions,
  subscribeToUserFollows,
  subscribeToUserJobApplications,
  subscribeToUserOpeningAds,
  subscribeToUserPrivacySettings,
  subscribeToUserSvipRequests,
  subscribeToVipPerks,
  SvipActionKind,
  SvipActionRequestRecord,
  syncChatDirectoryUser,
  syncUserProfile,
  SystemNotificationRecord,
  toggleFollowTarget,
  toggleUserPostLikeCount,
  unblockUserAccount,
  updateVipPerksSvipState,
  uploadPostMediaFile,
  publishUserPost,
  VipMemberPerksRecord,
} from './firebase';
import { OpeningSplashLogin } from './components/OpeningSplashLogin';
import type { LocalProfileMessageEntry, LocalSystemAlert } from './components/MeeiMessengerHub';
import type { AdminPanelTab } from './components/AdminPanelModal';
import {
  OfflineIndicator,
  PWAInstallButton,
} from './components/PWAInstallControl';
import { calculateWithGst } from './utils/pricing';
import { processUploadedImage } from './utils/imageUpload';

import { EditorPanel } from './components/EditorPanel';
import { DevicePreviewFrame } from './components/DevicePreviewFrame';

function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
): React.LazyExoticComponent<T> {
  return React.lazy(async () => {
    try {
      return await factory();
    } catch {
      await new Promise((resolve) => window.setTimeout(resolve, 250));
      return await factory();
    }
  });
}

const AdminPanelModal = lazyWithRetry(() =>
  import('./components/AdminPanelModal').then((m) => ({
    default: m.AdminPanelModal,
  }))
);
const CodeExportPanel = lazyWithRetry(() =>
  import('./components/CodeExportPanel').then((m) => ({
    default: m.CodeExportPanel,
  }))
);
const MeeiSvipPanel = lazyWithRetry(() =>
  import('./components/MeeiSvipPanel').then((m) => ({
    default: m.MeeiSvipPanel,
  }))
);
const AppOpeningAdSheet = lazyWithRetry(() =>
  import('./components/AppOpeningAdSheet').then((m) => ({
    default: m.AppOpeningAdSheet,
  }))
);

const STORAGE_KEY = 'creatorkit_mobile_studio_v1';
const THEME_STORAGE_KEY = 'meei_selected_theme_v1';
const APPEARANCE_STORAGE_KEY = 'meei_appearance_mode_v1';
const DIAMOND_PURCHASE_STORAGE_KEY = 'meei_purchased_diamonds_v1';

function mergeWithDefaults(parsed: Partial<CreatorAppState>): CreatorAppState {
  const savedSocials = Array.isArray(parsed.socials) ? parsed.socials : [];
  const normalizedSocials = DEFAULT_CREATOR_STATE.socials.map((def) => {
    const match = savedSocials.find((s) => s.id === def.id);
    return match ? { ...def, ...match } : def;
  });

  let storedTheme: string | null = null;
  try {
    storedTheme = localStorage.getItem(THEME_STORAGE_KEY);
  } catch {
    storedTheme = null;
  }
  const resolvedThemeKey = resolveMeeiThemeKey(storedTheme || parsed.themeKey);
  const presetTheme = THEME_PRESETS[resolvedThemeKey] || DEFAULT_CREATOR_STATE.theme;

  const shouldUpgradeLegacyPreset =
    (resolvedThemeKey === 'espresso' &&
      (!parsed.theme ||
        parsed.theme.canvasBg === '#120F0D' ||
        parsed.theme.canvasBg === '#120B07' ||
        parsed.theme.canvasBg === '#0A0F1E' ||
        parsed.theme.accentColor === '#F4C96B')) ||
    (resolvedThemeKey === 'gala' &&
      (!parsed.theme ||
        parsed.theme.canvasBg === '#FAF7F2' ||
        parsed.theme.canvasBg === '#FFFFFF' ||
        parsed.themeKey !== 'gala'));

  return {
    themeKey: resolvedThemeKey,
    theme: shouldUpgradeLegacyPreset
      ? { ...presetTheme }
      : {
          ...presetTheme,
          ...(parsed.theme && parsed.themeKey === resolvedThemeKey ? parsed.theme : {}),
        },
    profile: {
      ...DEFAULT_CREATOR_STATE.profile,
      ...(parsed.profile || {}),
    },
    socials: normalizedSocials,
    quickHub: Array.isArray(parsed.quickHub) && parsed.quickHub.length > 0
      ? parsed.quickHub
      : DEFAULT_CREATOR_STATE.quickHub,
    featuredVideo: {
      ...DEFAULT_CREATOR_STATE.featuredVideo,
      ...(parsed.featuredVideo || {}),
    },
    posts: Array.isArray(parsed.posts) && parsed.posts.length > 0
      ? parsed.posts
      : DEFAULT_CREATOR_STATE.posts,
    products: Array.isArray(parsed.products) && parsed.products.length > 0
      ? parsed.products
      : DEFAULT_CREATOR_STATE.products,
    footer: {
      ...DEFAULT_CREATOR_STATE.footer,
      ...(parsed.footer || {}),
    },
  };
}

export default function App() {
  const [state, setState] = useState<CreatorAppState>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        return mergeWithDefaults(JSON.parse(saved) as Partial<CreatorAppState>);
      }
    } catch {
      // Ignore invalid local draft
    }
    return DEFAULT_CREATOR_STATE;
  });

  const [showOpeningIntro, setShowOpeningIntro] = useState(true);
  const [introInitialStage, setIntroInitialStage] = useState<'splash' | 'login'>('splash');
  const [user, setUser] = useState<User | null>(null);
  const [isVipSubscribed, setIsVipSubscribed] = useState(false);
  const [isBlueTickSubscribed, setIsBlueTickSubscribed] = useState(false);
  const [isPurchasingBlueTick, setIsPurchasingBlueTick] = useState(false);
  const [subscribedHostNames, setSubscribedHostNames] = useState<string[]>([]);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const [vipPerks, setVipPerks] = useState<VipMemberPerksRecord | null>(null);
  const [premiumApplications, setPremiumApplications] = useState<
    PremiumApplicationRecord[]
  >([]);

  const [cart, setCart] = useState<CartItem[]>([]);
  const [platform, setPlatform] = useState<DevicePlatform>('ios');
  const [workspaceView, setWorkspaceView] = useState<WorkspaceView>('studio');
  const [mobileTab, setMobileTab] = useState<MobileTab>('preview');
  const [editorSection, setEditorSection] = useState<EditorSection>('theme');
  const [studioDark, setStudioDark] = useState<boolean>(true);
  const [cartOpenTrigger, setCartOpenTrigger] = useState<boolean>(false);
  const [centerOpenTrigger, setCenterOpenTrigger] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [adminModalOpen, setAdminModalOpen] = useState<boolean>(false);
  const [adminInitialTab, setAdminInitialTab] = useState<AdminPanelTab>('sa_hub');
  const [adminInitialGiftCategory, setAdminInitialGiftCategory] = useState<
    VirtualGiftCategory | undefined
  >(undefined);
  const [svipModalOpen, setSvipModalOpen] = useState<boolean>(false);
  const [openingAdModalOpen, setOpeningAdModalOpen] = useState<boolean>(false);
  const [adminBanner, setAdminBanner] = useState<AdminBannerConfigRecord>(DEFAULT_ADMIN_BANNER);
  const [userAdPromotions, setUserAdPromotions] = useState<AdPromotionRecord[]>([]);
  const [approvedAdPromotions, setApprovedAdPromotions] = useState<AdPromotionRecord[]>([]);
  const [allAdPromotions, setAllAdPromotions] = useState<AdPromotionRecord[]>([]);

  const [userOpeningAds, setUserOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [approvedOpeningAds, setApprovedOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [allOpeningAds, setAllOpeningAds] = useState<OpeningAdRecord[]>([]);
  const [virtualGifts, setVirtualGifts] = useState<VirtualGiftRecord[]>([]);
  const [userWallet, setUserWallet] = useState<UserWalletRecord>({
    uid: '',
    diamondBalance: 2500,
    beansBalance: 0,
    updatedAtMs: 0,
  });
  const [svipRequests, setSvipRequests] = useState<SvipActionRequestRecord[]>([]);
  const [allSvipRequests, setAllSvipRequests] = useState<SvipActionRequestRecord[]>([]);
  const [saMarquee, setSaMarquee] = useState<SaMarqueeConfig>(DEFAULT_SA_MARQUEE);
  const [liveHouseMarquee, setLiveHouseMarquee] = useState<SaMarqueeConfig>(
    DEFAULT_LIVE_HOUSE_MARQUEE
  );
  const [streamPopupMarquee, setStreamPopupMarquee] = useState<SaMarqueeConfig>(
    DEFAULT_STREAM_POPUP_MARQUEE
  );
  const [saPricing, setSaPricing] = useState<SaPricingConfig>(DEFAULT_SA_PRICING);
  const [saSvipGrants, setSaSvipGrants] = useState<SaSvipGrantRecord[]>([]);
  const [countryAdminMessages, setCountryAdminMessages] = useState<
    CountryAdminMessageRecord[]
  >([]);
  const [chatDirectory, setChatDirectory] = useState<ChatDirectoryUserRecord[]>([]);
  const [disabledCountries, setDisabledCountries] = useState<string[]>([]);
  const [saRoles, setSaRoles] = useState<SaRoleAssignmentRecord[]>([]);
  const [saWalletCredits, setSaWalletCredits] = useState<SaWalletCreditRecord[]>([]);
  const [purchasedDiamondCredits, setPurchasedDiamondCredits] = useState<
    SaWalletCreditRecord[]
  >(() => {
    try {
      const saved = localStorage.getItem(DIAMOND_PURCHASE_STORAGE_KEY);
      if (saved) return JSON.parse(saved) as SaWalletCreditRecord[];
    } catch {
      // Ignore
    }
    return [];
  });
  const [saModerations, setSaModerations] = useState<SaModerationRecord[]>([]);
  const [allPremiumAppsForAdmin, setAllPremiumAppsForAdmin] = useState<
    Array<PremiumApplicationRecord & { appId: string }>
  >([]);
  const [publicLiveRooms, setPublicLiveRooms] = useState<LiveRoomRecord[]>([]);
  const [publicPreviewAsUser, setPublicPreviewAsUser] = useState<boolean>(false);
  const [viewedOpeningAdPublisher, setViewedOpeningAdPublisher] = useState<{
    ownerName: string;
    ownerUid: string;
    publicId?: string;
    adTitle: string;
  } | null>(null);

  const [appearanceMode, setAppearanceMode] = useState<AppearanceMode>(() => {
    try {
      const saved = localStorage.getItem(APPEARANCE_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {
      // Ignore
    }
    return 'system';
  });
  const [osPrefersDark, setOsPrefersDark] = useState<boolean>(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return true;
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  });
  const [userPrivacy, setUserPrivacy] = useState<UserPrivacySettings>(() =>
    getDefaultUserPrivacySettings()
  );
  const [notificationPrefs, setNotificationPrefs] = useState<MessageNotificationSettings>(() =>
    getDefaultMessageNotificationPrefs()
  );
  const [blockedAccounts, setBlockedAccounts] = useState<BlockedAccountRecord[]>([]);
  const [legalPolicies, setLegalPolicies] = useState<LegalPolicySection[]>(DEFAULT_LEGAL_POLICIES);
  const [grievanceTickets, setGrievanceTickets] = useState<GrievanceTicketRecord[]>([]);
  const [publishedJobs, setPublishedJobs] = useState<JobPostingRecord[]>([]);
  const [allAdminJobs, setAllAdminJobs] = useState<JobPostingRecord[]>([]);
  const [userJobApplications, setUserJobApplications] = useState<JobApplicationRecord[]>([]);
  const [allAdminJobApplications, setAllAdminJobApplications] = useState<JobApplicationRecord[]>([]);
  const [userPosts, setUserPosts] = useState<UserPostRecord[]>([]);

  const roleInfo = React.useMemo(
    () => getUserAdminRoleInfo(user, saRoles, disabledCountries),
    [user, saRoles, disabledCountries]
  );
  const isAdmin = roleInfo.hasAnyAdminAccess;
  const effectiveWalletCredits = React.useMemo(
    () => [...purchasedDiamondCredits, ...saWalletCredits],
    [purchasedDiamondCredits, saWalletCredits]
  );

  const [followedUids, setFollowedUids] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem('meei_followed_uids_v1');
      if (saved) return JSON.parse(saved) as string[];
    } catch {
      // Ignore
    }
    return [];
  });

  const [systemNotifications, setSystemNotifications] = useState<
    SystemNotificationRecord[]
  >([]);

  const [localSystemAlerts, setLocalSystemAlerts] = useState<LocalSystemAlert[]>(() => [
    {
      id: 'sys_welcome_1',
      category: 'service',
      title: 'MEEi Message Routing Active',
      body: 'Followers & Golden VIP members land in Main Inbox. Unfollowed free users go to Request Message Box.',
      timeLabel: 'Now',
      read: false,
    },
    {
      id: 'sys_vip_info_2',
      category: 'vip',
      title: 'Own Country VIP User ID Policy',
      body: 'Golden VIP members can update their User ID 1 time/month within their own country only.',
      timeLabel: 'Today',
      read: true,
    },
  ]);

  const [localDirectMessages, setLocalDirectMessages] = useState<
    LocalProfileMessageEntry[]
  >(() => [
    {
      id: 'lmsg_inbox_1',
      senderId: 'aarav_mehta',
      senderName: 'Aarav Mehta',
      senderAvatar: GENERATED_IMAGES.outfitsLookbook,
      text: 'Followed you on MEEi! Let’s co-host a live PK tonight at 9 PM.',
      boxType: 'inbox',
      isFollowingSender: true,
      isVipSender: true,
      timeLabel: '12m ago',
    },
    {
      id: 'lmsg_req_1',
      senderId: 'riya_sharma',
      senderName: 'Riya Sharma',
      senderAvatar: GENERATED_IMAGES.sunglassesHat,
      text: 'Hi! Loved your Santorini reel — would love to collaborate!',
      boxType: 'request',
      isFollowingSender: false,
      isVipSender: false,
      timeLabel: '25m ago',
    },
  ]);

  useEffect(() => {
    try {
      localStorage.setItem('meei_followed_uids_v1', JSON.stringify(followedUids));
    } catch {
      // Ignore
    }
  }, [followedUids]);

  useEffect(() => {
    const unsubApprovedOpening = subscribeToApprovedOpeningAds(
      (ads) => setApprovedOpeningAds(ads),
      () => {}
    );
    const unsubVirtualGifts = subscribeToVirtualGifts(
      { activeOnly: false },
      (gifts) => setVirtualGifts(gifts),
      () => {}
    );
    const unsubMarquee = subscribeToSaMarquee(
      (m) => setSaMarquee(m),
      () => {}
    );
    const unsubLiveHouseMarquee = subscribeToLiveHouseMarquee(
      (m) => setLiveHouseMarquee(m),
      () => {}
    );
    const unsubStreamPopupMarquee = subscribeToStreamPopupMarquee(
      (m) => setStreamPopupMarquee(m),
      () => {}
    );
    const unsubSaPricing = subscribeToSaPricing(
      (p) => setSaPricing(p),
      () => {}
    );
    const unsubSvipGrants = subscribeToSaSvipGrants(
      (grants) => setSaSvipGrants(grants),
      () => {}
    );
    const unsubCountryPower = subscribeToCountryPower(
      (countries) => setDisabledCountries(countries),
      () => {}
    );
    const unsubSaRoles = subscribeToSaRoles(
      (roles) => setSaRoles(roles),
      () => {}
    );
    const unsubWalletCredits = subscribeToSaWalletCredits(
      (credits) => setSaWalletCredits(credits),
      () => {}
    );
    const unsubMods = subscribeToSaModerations(
      (mods) => setSaModerations(mods),
      () => {}
    );
    const unsubPolicies = subscribeToLegalPolicies(
      (policies) => setLegalPolicies(policies),
      () => {}
    );
    const unsubUserPosts = subscribeToPublicUserPosts(
      (posts) => setUserPosts(posts),
      () => {}
    );

    return () => {
      unsubApprovedOpening();
      unsubVirtualGifts();
      unsubMarquee();
      unsubLiveHouseMarquee();
      unsubStreamPopupMarquee();
      unsubSaPricing();
      unsubSvipGrants();
      unsubCountryPower();
      unsubSaRoles();
      unsubWalletCredits();
      unsubMods();
      unsubPolicies();
      unsubUserPosts();
    };
  }, []);

  // OS light/dark media listener for appearanceMode === 'system'
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = (ev: MediaQueryListEvent) => setOsPrefersDark(ev.matches);
    setOsPrefersDark(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Live Rooms strictly gated by Main Admin OR confirmed 18+ age verification
  useEffect(() => {
    const canAccessLive18Plus = Boolean(
      user && (roleInfo.hasAnyAdminAccess || userPrivacy.age18Confirmed)
    );
    if (!canAccessLive18Plus) {
      setPublicLiveRooms((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const unsubPublicRooms = subscribeToPublicLiveRooms(
      (rooms) => setPublicLiveRooms(rooms),
      () => {}
    );
    return () => unsubPublicRooms();
  }, [user, roleInfo.hasAnyAdminAccess, userPrivacy.age18Confirmed]);

  useEffect(() => {
    let unsubPerks: (() => void) | undefined;
    let unsubWallet: (() => void) | undefined;
    let unsubFollows: (() => void) | undefined;
    let unsubSysNotifs: (() => void) | undefined;
    let unsubBanner: (() => void) | undefined;
    let unsubPrivileges: (() => void) | undefined;
    let unsubUserAds: (() => void) | undefined;
    let unsubApprovedAds: (() => void) | undefined;
    let unsubAdminAds: (() => void) | undefined;
    let unsubUserOpeningAds: (() => void) | undefined;
    let unsubUserSvipReqs: (() => void) | undefined;
    let unsubPrivacy: (() => void) | undefined;
    let unsubNotifPrefs: (() => void) | undefined;
    let unsubBlocked: (() => void) | undefined;
    let unsubPublishedJobs: (() => void) | undefined;
    let unsubUserJobsApps: (() => void) | undefined;
    let unsubAdminOpeningAds: (() => void) | undefined;
    let unsubAdminSvipReqs: (() => void) | undefined;
    let unsubAdminPremiumApps: (() => void) | undefined;

    const cleanupSubs = () => {
      if (unsubPerks) {
        unsubPerks();
        unsubPerks = undefined;
      }
      if (unsubWallet) {
        unsubWallet();
        unsubWallet = undefined;
      }
      if (unsubFollows) {
        unsubFollows();
        unsubFollows = undefined;
      }
      if (unsubSysNotifs) {
        unsubSysNotifs();
        unsubSysNotifs = undefined;
      }
      if (unsubBanner) {
        unsubBanner();
        unsubBanner = undefined;
      }
      if (unsubPrivileges) {
        unsubPrivileges();
        unsubPrivileges = undefined;
      }
      if (unsubUserAds) {
        unsubUserAds();
        unsubUserAds = undefined;
      }
      if (unsubApprovedAds) {
        unsubApprovedAds();
        unsubApprovedAds = undefined;
      }
      if (unsubAdminAds) {
        unsubAdminAds();
        unsubAdminAds = undefined;
      }
      if (unsubUserOpeningAds) {
        unsubUserOpeningAds();
        unsubUserOpeningAds = undefined;
      }
      if (unsubUserSvipReqs) {
        unsubUserSvipReqs();
        unsubUserSvipReqs = undefined;
      }
      if (unsubPrivacy) {
        unsubPrivacy();
        unsubPrivacy = undefined;
      }
      if (unsubNotifPrefs) {
        unsubNotifPrefs();
        unsubNotifPrefs = undefined;
      }
      if (unsubBlocked) {
        unsubBlocked();
        unsubBlocked = undefined;
      }
      if (unsubPublishedJobs) {
        unsubPublishedJobs();
        unsubPublishedJobs = undefined;
      }
      if (unsubUserJobsApps) {
        unsubUserJobsApps();
        unsubUserJobsApps = undefined;
      }
      if (unsubAdminOpeningAds) {
        unsubAdminOpeningAds();
        unsubAdminOpeningAds = undefined;
      }
      if (unsubAdminSvipReqs) {
        unsubAdminSvipReqs();
        unsubAdminSvipReqs = undefined;
      }
      if (unsubAdminPremiumApps) {
        unsubAdminPremiumApps();
        unsubAdminPremiumApps = undefined;
      }
    };

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      cleanupSubs();
      setUser(firebaseUser);
      if (firebaseUser) {
        unsubPerks = subscribeToVipPerks(
          firebaseUser.uid,
          (perks) => setVipPerks(perks),
          () => {}
        );
        unsubWallet = subscribeToUserWallet(
          firebaseUser.uid,
          (wallet) => setUserWallet(wallet),
          () => {}
        );
        unsubFollows = subscribeToUserFollows(
          firebaseUser.uid,
          (uids) =>
            setFollowedUids((prev) => Array.from(new Set([...prev, ...uids]))),
          () => {}
        );
        unsubSysNotifs = subscribeToSystemNotifications(
          firebaseUser.uid,
          (notifs) => setSystemNotifications(notifs),
          () => {}
        );
        unsubBanner = subscribeToAdminBanner(
          (banner) => setAdminBanner(banner),
          () => {}
        );
        unsubPrivileges = subscribeToProfilePrivileges(
          DEFAULT_PROFILE_PRIVILEGE_ID,
          (priv) => {
            if (!priv) return;
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                verified: priv.verified,
                goldenBadgeEnabled: priv.goldenBadgeEnabled,
                subscriptionEnabled: priv.subscriptionEnabled,
                subscriptionLabel: priv.subscriptionLabel,
                subscriptionMonthlyPrice: priv.subscriptionMonthlyPrice,
              },
            }));
          },
          () => {}
        );
        unsubUserAds = subscribeToUserAdPromotions(
          firebaseUser.uid,
          (ads) => setUserAdPromotions(ads),
          () => {}
        );
        unsubApprovedAds = subscribeToApprovedAdPromotions(
          (ads) => setApprovedAdPromotions(ads),
          () => {}
        );
        unsubUserOpeningAds = subscribeToUserOpeningAds(
          firebaseUser.uid,
          (ads) => setUserOpeningAds(ads),
          () => {}
        );
        unsubUserSvipReqs = subscribeToUserSvipRequests(
          firebaseUser.uid,
          (reqs) => setSvipRequests(reqs),
          () => {}
        );
        unsubPrivacy = subscribeToUserPrivacySettings(
          firebaseUser.uid,
          (settings) => setUserPrivacy(settings),
          () => {}
        );
        unsubNotifPrefs = subscribeToMessageNotificationPrefs(
          firebaseUser.uid,
          (prefs) => setNotificationPrefs(prefs),
          () => {}
        );
        unsubBlocked = subscribeToBlockedAccounts(
          firebaseUser.uid,
          (items) => setBlockedAccounts(items),
          () => {}
        );
        unsubPublishedJobs = subscribeToPublishedJobs(
          (jobs) => setPublishedJobs(jobs),
          () => {}
        );
        unsubUserJobsApps = subscribeToUserJobApplications(
          firebaseUser.uid,
          (apps) => setUserJobApplications(apps),
          () => {}
        );
        syncChatDirectoryUser({
          uid: firebaseUser.uid,
          displayName: firebaseUser.displayName,
          photoURL: firebaseUser.photoURL,
          isOnline: true,
          videoCallSlot: state.profile.videoCallSlot,
        }).catch(() => {});
        try {
          const [subs, apps, savedThemeKey, savedAppearance] = await Promise.all([
            fetchUserSubscriptions(firebaseUser.uid),
            fetchPremiumApplications(firebaseUser.uid),
            fetchUserThemePreference(firebaseUser.uid),
            fetchUserAppearancePreference(firebaseUser.uid),
          ]);
          const blueTickActive = subs.some(
            (s) => s.status === 'active' && s.creatorName === BLUE_TICK_SUBSCRIPTION_KEY
          );
          const vipHostSubs = subs.filter(
            (s) => s.status === 'active' && s.creatorName !== BLUE_TICK_SUBSCRIPTION_KEY
          );
          setIsBlueTickSubscribed(blueTickActive);
          setIsVipSubscribed(vipHostSubs.length > 0);
          setSubscribedHostNames(
            Array.from(new Set(vipHostSubs.map((s) => s.creatorName).filter(Boolean)))
          );
          setPremiumApplications(apps);
          if (apps[0]?.videoCallSlot) {
            setState((prev) => ({
              ...prev,
              profile: {
                ...prev.profile,
                videoCallSlot: apps[0].videoCallSlot,
              },
            }));
          }
          if (savedAppearance) {
            setAppearanceMode(savedAppearance);
            try {
              localStorage.setItem(APPEARANCE_STORAGE_KEY, savedAppearance);
            } catch {
              // Ignore
            }
          }
          if (savedThemeKey) {
            const resolved = resolveMeeiThemeKey(savedThemeKey);
            setState((prev) => ({
              ...prev,
              themeKey: resolved,
              theme: { ...THEME_PRESETS[resolved] },
            }));
            try {
              localStorage.setItem(THEME_STORAGE_KEY, resolved);
            } catch {
              // Ignore
            }
          }
        } catch {
          // Non-fatal if rules/network delay
        }
      } else {
        setIsBlueTickSubscribed(false);
        setIsVipSubscribed(false);
        setSubscribedHostNames([]);
        setVipPerks(null);
        setUserWallet({
          uid: '',
          diamondBalance: 2500,
          beansBalance: 0,
          updatedAtMs: 0,
        });
        setSystemNotifications([]);
        setPremiumApplications([]);
        setUserAdPromotions([]);
        setApprovedAdPromotions([]);
        setAllAdPromotions([]);
        setUserOpeningAds([]);
        setSvipRequests([]);
        setAllOpeningAds([]);
        setAllSvipRequests([]);
        setAllPremiumAppsForAdmin([]);
        setCountryAdminMessages([]);
        setChatDirectory([]);
        setUserPrivacy(getDefaultUserPrivacySettings());
        setNotificationPrefs(getDefaultMessageNotificationPrefs());
        setBlockedAccounts([]);
        setGrievanceTickets([]);
        setPublishedJobs([]);
        setAllAdminJobs([]);
        setUserJobApplications([]);
        setAllAdminJobApplications([]);
        setPublicPreviewAsUser(false);
        setAdminModalOpen(false);
        setAdminBanner(DEFAULT_ADMIN_BANNER);
      }
    });
    return () => {
      cleanupSubs();
      unsubscribe();
    };
  }, []);

  // Sync hideOnlineStatus & creator videoCallSlot to chat directory
  useEffect(() => {
    if (!user) return;
    syncChatDirectoryUser({
      uid: user.uid,
      displayName: user.displayName,
      photoURL: user.photoURL,
      isOnline: !userPrivacy.hideOnlineStatus,
      hideOnlineStatus: userPrivacy.hideOnlineStatus,
      videoCallSlot: state.profile.videoCallSlot,
    }).catch(() => {});
  }, [user, userPrivacy.hideOnlineStatus, state.profile.videoCallSlot]);

  // Scoped Grievance Tickets + Main Admin Jobs & Resumes live subscriptions
  useEffect(() => {
    if (!user) {
      setGrievanceTickets((prev) => (prev.length === 0 ? prev : []));
      setAllAdminJobs((prev) => (prev.length === 0 ? prev : []));
      setAllAdminJobApplications((prev) => (prev.length === 0 ? prev : []));
      return;
    }
    const unsubTickets = subscribeToGrievanceTickets(
      user.uid,
      roleInfo.isMainAdmin,
      (tickets) => setGrievanceTickets(tickets),
      () => {}
    );
    const unsubAdminJobs = roleInfo.isMainAdmin
      ? subscribeToAllJobsForAdmin(
          user,
          (jobs) => setAllAdminJobs(jobs),
          () => {}
        )
      : () => {};
    const unsubAdminApps = roleInfo.isMainAdmin
      ? subscribeToAllJobApplicationsForAdmin(
          user,
          (apps) => setAllAdminJobApplications(apps),
          () => {}
        )
      : () => {};
    return () => {
      unsubTickets();
      unsubAdminJobs();
      unsubAdminApps();
    };
  }, [user, roleInfo.isMainAdmin]);

  // Scoped Admin Panel live subscriptions (Main Admin vs active Country Admin; never regular users)
  useEffect(() => {
    if (!user || !roleInfo.hasAnyAdminAccess) {
      setAllAdPromotions((prev) => (prev.length === 0 ? prev : []));
      setAllOpeningAds((prev) => (prev.length === 0 ? prev : []));
      setAllSvipRequests((prev) => (prev.length === 0 ? prev : []));
      setAllPremiumAppsForAdmin((prev) => (prev.length === 0 ? prev : []));
      setCountryAdminMessages((prev) => (prev.length === 0 ? prev : []));
      setChatDirectory((prev) => (prev.length === 0 ? prev : []));
      if (adminModalOpen) setAdminModalOpen(false);
      return;
    }

    const unsubAds = subscribeToAllAdPromotionsForAdmin(
      user,
      (ads) => setAllAdPromotions(ads),
      () => {},
      roleInfo.isCountryAdmin
    );
    const unsubOpenAds = subscribeToAllOpeningAdsForAdmin(
      user,
      (ads) => setAllOpeningAds(ads),
      () => {},
      roleInfo.isCountryAdmin
    );
    const unsubMsgs = subscribeToCountryAdminMessages(
      (msgs) => setCountryAdminMessages(msgs),
      () => {},
      roleInfo.isMainAdmin ? null : roleInfo.assignedCountry
    );
    const unsubDir = roleInfo.isMainAdmin
      ? subscribeToChatDirectory(
          (users) => setChatDirectory(users),
          () => {}
        )
      : () => {};
    const unsubSvip = roleInfo.isMainAdmin
      ? subscribeToAllSvipRequestsForAdmin(
          user,
          (reqs) => setAllSvipRequests(reqs),
          () => {}
        )
      : () => {};
    const unsubApps = roleInfo.isMainAdmin
      ? subscribeToAllPremiumApplicationsForAdmin(
          user,
          (apps) => setAllPremiumAppsForAdmin(apps),
          () => {}
        )
      : () => {};

    return () => {
      unsubAds();
      unsubOpenAds();
      unsubMsgs();
      unsubDir();
      unsubSvip();
      unsubApps();
    };
  }, [
    user,
    roleInfo.hasAnyAdminAccess,
    roleInfo.isMainAdmin,
    roleInfo.isCountryAdmin,
    roleInfo.assignedCountry,
    adminModalOpen,
  ]);

  useEffect(() => {
    if (!roleInfo.isMainAdmin && publicPreviewAsUser) {
      setPublicPreviewAsUser(false);
    }
  }, [roleInfo.isMainAdmin, publicPreviewAsUser]);

  // Apply persistent 3-theme CSS variables across the entire app
  useEffect(() => {
    const resolved = resolveMeeiThemeKey(state.themeKey);
    const activeTheme = THEME_PRESETS[resolved] || state.theme;
    const root = document.documentElement;
    root.setAttribute('data-meei-theme', resolved);
    root.style.setProperty('--meei-canvas', activeTheme.canvasBg);
    root.style.setProperty('--meei-card', activeTheme.cardBg);
    root.style.setProperty('--meei-elev', activeTheme.elevBg);
    root.style.setProperty('--meei-accent', activeTheme.accentColor);
    root.style.setProperty('--meei-text-primary', activeTheme.textPrimary);
    root.style.setProperty('--meei-text-secondary', activeTheme.textSecondary);
    root.style.setProperty('--meei-text-muted', activeTheme.textMuted);
    root.style.setProperty('--meei-border', activeTheme.borderSubtle);
    root.style.setProperty('--meei-cta-bg', activeTheme.ctaBg);
    root.style.setProperty('--meei-cta-text', activeTheme.ctaText);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
    } catch {
      // Ignore
    }
  }, [state.themeKey, state.theme]);

  useEffect(() => {
    try {
      localStorage.setItem(
        DIAMOND_PURCHASE_STORAGE_KEY,
        JSON.stringify(purchasedDiamondCredits)
      );
    } catch {
      // Ignore
    }
  }, [purchasedDiamondCredits]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors
    }
  }, [state]);

  useEffect(() => {
    if (!user) return;
    const timer = setTimeout(() => {
      saveCreatorStorefront(user.uid, state).catch(() => {
        // Handled cleanly in firebase helper
      });
    }, 1200);
    return () => clearTimeout(timer);
  }, [state, user]);

  useEffect(() => {
    const resolvedDark =
      appearanceMode === 'system' ? osPrefersDark : appearanceMode === 'dark';
    setStudioDark(resolvedDark);
  }, [appearanceMode, osPrefersDark]);

  useEffect(() => {
    const root = document.documentElement;
    if (studioDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [studioDark]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  const handleUpdateProfileMedia = useCallback(
    (updates: Partial<CreatorProfile>) => {
      setState((prev) => ({
        ...prev,
        profile: { ...prev.profile, ...updates },
      }));
    },
    []
  );

  useEffect(() => {
    if (!toastMessage) return;
    const timer = setTimeout(() => setToastMessage(null), 2400);
    return () => clearTimeout(timer);
  }, [toastMessage]);

  const handleChangeThemeKey = (key: MeeiThemeKey) => {
    const resolved = resolveMeeiThemeKey(key);
    const preset = THEME_PRESETS[resolved];
    const nextAppearance: AppearanceMode = resolved === 'gala' ? 'light' : 'dark';
    setState((prev) => ({
      ...prev,
      themeKey: resolved,
      theme: { ...preset },
    }));
    setAppearanceMode(nextAppearance);
    setStudioDark(resolved !== 'gala');
    try {
      localStorage.setItem(THEME_STORAGE_KEY, resolved);
      localStorage.setItem(APPEARANCE_STORAGE_KEY, nextAppearance);
    } catch {
      // Ignore
    }
    if (auth.currentUser) {
      saveUserThemePreference(auth.currentUser.uid, resolved).catch(() => {});
      saveUserAppearancePreference(auth.currentUser.uid, nextAppearance).catch(() => {});
    }
    showToast(`Theme switched to ${preset.name}`);
  };

  const handleChangeAppearanceMode = (mode: AppearanceMode) => {
    setAppearanceMode(mode);
    try {
      localStorage.setItem(APPEARANCE_STORAGE_KEY, mode);
    } catch {
      // Ignore
    }
    const targetDark = mode === 'system' ? osPrefersDark : mode === 'dark';
    setStudioDark(targetDark);
    const nextThemeKey: MeeiThemeKey = targetDark ? 'espresso' : 'gala';
    const preset = THEME_PRESETS[nextThemeKey];
    setState((prev) => ({
      ...prev,
      themeKey: nextThemeKey,
      theme: { ...preset },
    }));
    try {
      localStorage.setItem(THEME_STORAGE_KEY, nextThemeKey);
    } catch {
      // Ignore
    }
    if (auth.currentUser) {
      saveUserAppearancePreference(auth.currentUser.uid, mode).catch(() => {});
      saveUserThemePreference(auth.currentUser.uid, nextThemeKey).catch(() => {});
    }
    showToast(
      mode === 'system'
        ? 'Appearance synced with Device System'
        : mode === 'light'
          ? 'Gala Gold Light Mode active'
          : 'Espresso Gold Dark Mode active'
    );
  };

  const handleSaveProfileDetails = (updates: Partial<CreatorProfile>) => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        ...updates,
      },
      footer: updates.name
        ? { ...prev.footer, brandLabel: updates.name }
        : prev.footer,
    }));
    showToast('Profile details saved');
  };

  const handleUpdateCreatorSections = (
    updates: Partial<
      Pick<
        CreatorAppState,
        'socials' | 'quickHub' | 'featuredVideo' | 'posts' | 'footer' | 'profile'
      >
    >
  ) => {
    setState((prev) => ({
      ...prev,
      ...updates,
      profile: updates.profile
        ? { ...prev.profile, ...updates.profile }
        : prev.profile,
    }));
  };

  const handlePublishUserPost = async (params: {
    postId: string;
    kind: UserPostKind;
    title: string;
    caption: string;
    file?: File | null;
    previewUrl: string;
    posterUrl?: string;
    isVideo: boolean;
    duration?: string;
  }): Promise<UserPostRecord | null> => {
    if (!auth.currentUser) {
      return null;
    }
    const currentUser = auth.currentUser;
    let finalMediaUrl = params.previewUrl;
    let finalStoragePath: string | undefined;

    if (params.file) {
      try {
        const uploaded = await uploadPostMediaFile({
          uid: currentUser.uid,
          postId: params.postId,
          file: params.file,
        });
        finalMediaUrl = uploaded.downloadUrl;
        finalStoragePath = uploaded.storagePath;
      } catch {
        if (!params.isVideo) {
          try {
            const compressed = await processUploadedImage(params.file, 720, 0.72);
            if (compressed.length <= 345000) {
              finalMediaUrl = compressed;
            }
          } catch {
            // Keep previewUrl if already data/https
          }
        }
      }
    }

    // Never store raw blob: URLs in shared Firestore documents (other devices cannot load blob:)
    if (finalMediaUrl.startsWith('blob:')) {
      if (params.posterUrl && !params.posterUrl.startsWith('blob:') && params.posterUrl.length <= 345000) {
        finalMediaUrl = params.posterUrl;
      } else {
        return null;
      }
    }
    if (finalMediaUrl.length > 350000) {
      return null;
    }

    try {
      const saved = await publishUserPost({
        user: currentUser,
        postId: params.postId,
        authorName: state.profile.name || currentUser.displayName || 'MEEi Creator',
        authorPublicId: getMeeiPublicId(currentUser.uid),
        authorAvatar: state.profile.avatarUrl || currentUser.photoURL || undefined,
        kind: params.kind,
        title: params.title,
        caption: params.caption,
        mediaUrl: finalMediaUrl,
        posterUrl: params.posterUrl,
        storagePath: finalStoragePath,
        isVideo: params.isVideo,
        duration: params.duration,
      });
      setUserPosts((prev) => {
        const exists = prev.some((item) => item.postId === saved.postId);
        return exists
          ? prev.map((item) => (item.postId === saved.postId ? saved : item))
          : [saved, ...prev];
      });
      return saved;
    } catch {
      return null;
    }
  };

  const handleToggleUserPostLike = async (postId: string, like: boolean) => {
    if (!auth.currentUser) return;
    setUserPosts((prev) =>
      prev.map((item) =>
        item.postId === postId
          ? { ...item, likesCount: like ? item.likesCount + 1 : Math.max(0, item.likesCount - 1) }
          : item
      )
    );
    try {
      await toggleUserPostLikeCount({ postId, like });
    } catch {
      // Ignore transient failure
    }
  };

  const handleDeleteUserPost = async (postId: string, storagePath?: string) => {
    if (!auth.currentUser) return;
    setUserPosts((prev) => prev.filter((item) => item.postId !== postId));
    try {
      await deleteUserPost({ postId, storagePath });
      showToast('Post deleted');
    } catch {
      showToast('Unable to delete post right now');
    }
  };

  const handleUpdatePrivacy = async (next: UserPrivacySettings) => {
    setUserPrivacy(next);
    if (!auth.currentUser) {
      showToast('Sign in to sync privacy settings across devices');
      return;
    }
    try {
      await saveUserPrivacySettings(auth.currentUser.uid, next);
      await syncChatDirectoryUser({
        uid: auth.currentUser.uid,
        displayName: auth.currentUser.displayName,
        photoURL: auth.currentUser.photoURL,
        isOnline: !next.hideOnlineStatus,
        hideOnlineStatus: next.hideOnlineStatus,
      }).catch(() => {});
    } catch {
      showToast('Unable to save privacy setting right now');
    }
  };

  const handleConfirmAge = async (ageYears: number) => {
    if (!auth.currentUser) {
      showToast('Sign in with Gmail first to verify age');
      return;
    }
    try {
      const updated = await confirmUserAgeVerification(
        auth.currentUser.uid,
        userPrivacy,
        ageYears
      );
      setUserPrivacy(updated);
      showToast(
        updated.age18Confirmed
          ? '18+ Live access verified & unlocked'
          : 'Under-18 safe mode saved (Live features locked)'
      );
    } catch {
      showToast('Unable to save age verification right now');
    }
  };

  const handleSaveNotificationPrefs = async (next: MessageNotificationSettings) => {
    setNotificationPrefs(next);
    if (!auth.currentUser) return;
    try {
      await saveMessageNotificationPrefs(auth.currentUser.uid, next);
    } catch {
      showToast('Unable to save notification preferences');
    }
  };

  const handleBlockAccount = async (params: {
    blockedUid: string;
    blockedName: string;
    blockedPublicId?: string;
    blockedAvatar?: string;
    reason?: string;
  }) => {
    if (!auth.currentUser) {
      showToast('Sign in to block accounts');
      return;
    }
    try {
      await blockUserAccount({
        ownerUid: auth.currentUser.uid,
        blockedUid: params.blockedUid,
        blockedName: params.blockedName,
        blockedPublicId: params.blockedPublicId,
        blockedAvatar: params.blockedAvatar,
        reason: params.reason,
      });
      showToast(`Blocked ${params.blockedName}`);
    } catch {
      showToast('Unable to block account right now');
    }
  };

  const handleUnblockAccount = async (blockId: string) => {
    if (!auth.currentUser) return;
    try {
      await unblockUserAccount(blockId);
      showToast('Account unblocked');
    } catch {
      showToast('Unable to unblock account');
    }
  };

  const handleSubscribeVip = async (
    tier: 'monthly' | 'annual',
    priceUsd: number,
    basePriceUsd?: number,
    gstUsd?: number,
    hostName?: string
  ) => {
    setIsSubscribing(true);
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }

      if (activeUser) {
        const cleanHostName = (hostName || state.profile.name || 'Prime Host').slice(0, 80);
        await createVipSubscription({
          subscriberUid: activeUser.uid,
          creatorName: cleanHostName,
          tier,
          priceUsd,
          basePriceUsd,
          gstUsd,
        });
        const perks = await ensureVipPerksDoc(activeUser.uid).catch(() => null);
        if (perks) setVipPerks(perks);
        setIsVipSubscribed(true);
        setSubscribedHostNames((prev) =>
          Array.from(new Set([cleanHostName, ...prev]))
        );
        createSystemNotification({
          recipientUid: activeUser.uid,
          category: 'vip',
          title: 'VIP Shine Badge Unlocked',
          body: `Subscribed to Prime Host ${cleanHostName} (₹${priceUsd.toFixed(2)} incl. 18% GST). Your VIP Shine badge, monthly 6-char ID change, 30m/month Video Call & Direct Inbox access are active.`,
        }).catch(() => {});
        showToast(`VIP Shine unlocked via ${cleanHostName} (₹${priceUsd.toFixed(2)} incl. 18% GST)!`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Subscription could not be completed';
      if (message.includes('popup-closed-by-user')) {
        showToast('Sign in with Gmail to subscribe to Prime Host');
      } else {
        showToast('Unable to complete subscription right now');
      }
    } finally {
      setIsSubscribing(false);
    }
  };

  const handlePurchaseBlueTick = async () => {
    setIsPurchasingBlueTick(true);
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }

      if (activeUser) {
        const gst = calculateWithGst(BLUE_TICK_MONTHLY_INR);
        await createVipSubscription({
          subscriberUid: activeUser.uid,
          creatorName: BLUE_TICK_SUBSCRIPTION_KEY,
          tier: 'monthly',
          priceUsd: gst.totalAmount,
          basePriceUsd: gst.baseAmount,
          gstUsd: gst.gstAmount,
        });
        setIsBlueTickSubscribed(true);
        setState((prev) => ({
          ...prev,
          profile: {
            ...prev.profile,
            verified: true,
          },
        }));
        createSystemNotification({
          recipientUid: activeUser.uid,
          category: 'service',
          title: 'Verified Blue Tick Activated',
          body: `Paid ₹${gst.totalAmount.toFixed(2)} (₹${gst.baseAmount} + 18% GST). Your MEEi Verified Blue Tick badge is now active on your profile & Creator Center.`,
        }).catch(() => {});
        showToast(`Blue Tick Verified activated (₹${gst.totalAmount.toFixed(2)}/mo)!`);
      }
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Blue Tick payment failed';
      if (message.includes('popup-closed-by-user')) {
        showToast('Sign in with Gmail to purchase Verified Blue Tick');
      } else {
        showToast('Unable to activate Blue Tick right now');
      }
    } finally {
      setIsPurchasingBlueTick(false);
    }
  };

  const handleChangeSvipId = async (countryCode: string, customSlug: string): Promise<boolean> => {
    if (!auth.currentUser) {
      showToast('Sign in to save your 6-character User ID');
      return false;
    }
    try {
      const updated = await changeSvipUserId({
        uid: auth.currentUser.uid,
        countryCode,
        customSlug,
        isSubscribed: isVipSubscribed,
      });
      setVipPerks(updated);
      const cooldownLabel = isVipSubscribed ? '1 month' : '6 months';
      createSystemNotification({
        recipientUid: auth.currentUser.uid,
        category: 'id_change',
        title: 'User ID Updated',
        body: `Your User ID changed to ${updated.customMeeiId}. Next change available after ${cooldownLabel}.`,
      }).catch(() => {});
      showToast(
        `User ID updated to ${updated.customMeeiId} (Next change in ${cooldownLabel})`
      );
      return true;
    } catch (error) {
      showToast(error instanceof Error ? error.message : 'Unable to update User ID');
      return false;
    }
  };

  const handleBuyExtraVideoPack = async (): Promise<void> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return;
      const gst = calculateWithGst(100);
      const updated = await buyExtraVideoMinutesPack({ uid: activeUser.uid, packs: 1 });
      setVipPerks(updated);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'video_pack',
        title: '+30 Mins Video Call Credited',
        body: `₹${gst.baseAmount} + ₹${gst.gstAmount} (18% GST) = ₹${gst.totalAmount.toFixed(2)} paid for +30 extra Creator Video Call minutes.`,
      }).catch(() => {});
      showToast(`Added +30 mins Video Call (₹${gst.totalAmount.toFixed(2)} incl. 18% GST)`);
    } catch {
      showToast('Unable to add extra video minutes right now');
    }
  };

  const handlePurchaseDiamonds = async (pack: {
    id: string;
    coins: number;
    label: string;
    baseInr: number;
    gstInr: number;
    totalInr: number;
  }): Promise<void> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      const targetId =
        vipPerks?.customMeeiId ||
        (activeUser?.uid ? getMeeiPublicId(activeUser.uid) : '104829');
      const newCredit: SaWalletCreditRecord = {
        creditId: `dia_buy_${Date.now()}`,
        targetUserId: targetId,
        creditKind: 'DIAMONDS',
        amount: pack.coins,
        countryCode: vipPerks?.countryCode || 'IN',
        note: `${pack.label} · Base ₹${pack.baseInr} + 18% GST ₹${pack.gstInr} = ₹${pack.totalInr}`,
        issuedByEmail: activeUser?.email || 'self_recharge',
        updatedAtMs: Date.now(),
      };
      setPurchasedDiamondCredits((prev) => [newCredit, ...prev]);
      if (activeUser) {
        creditWalletDiamonds(activeUser.uid, pack.coins)
          .then((updatedWallet) => setUserWallet(updatedWallet))
          .catch(() => {});
        createSystemNotification({
          recipientUid: activeUser.uid,
          category: 'service',
          title: `💎 +${pack.coins.toLocaleString()} Diamonds Added`,
          body: `${pack.label}: Base ₹${pack.baseInr.toFixed(2)} + 18% GST ₹${pack.gstInr.toFixed(2)} = ₹${pack.totalInr.toFixed(2)} paid.`,
        }).catch(() => {});
      }
      showToast(
        `+${pack.coins.toLocaleString()} Diamonds added (₹${pack.totalInr.toFixed(2)} incl. 18% GST)`
      );
    } catch {
      showToast('Sign in with Gmail to recharge Diamonds');
    }
  };

  const handleConsumeVideoSeconds = (secondsUsed: number) => {
    if (!auth.currentUser || secondsUsed <= 0) return;
    const uid = auth.currentUser.uid;
    consumeVipVideoCallSeconds({ uid, secondsUsed })
      .then((updated) => setVipPerks(updated))
      .catch(() => {});
  };

  const handleToggleFollow = (targetUid: string, nextFollow: boolean) => {
    setFollowedUids((prev) =>
      nextFollow
        ? Array.from(new Set([...prev, targetUid]))
        : prev.filter((id) => id !== targetUid)
    );
    if (auth.currentUser) {
      toggleFollowTarget({
        uid: auth.currentUser.uid,
        targetUid,
        follow: nextFollow,
      }).catch(() => {});
    }
    showToast(nextFollow ? 'Following creator · Messages go to Main Inbox' : 'Unfollowed creator');
  };

  const handleMarkSystemRead = (notifId: string) => {
    setLocalSystemAlerts((prev) =>
      prev.map((n) => (n.id === notifId ? { ...n, read: true } : n))
    );
    if (auth.currentUser && !notifId.startsWith('sys_welcome') && !notifId.startsWith('sys_vip') && !notifId.startsWith('sys_local_')) {
      markSystemNotificationRead(notifId).catch(() => {});
    }
  };

  const handleSendProfileMessage = (params: {
    text: string;
    isFollowingOwner: boolean;
    isVipSender: boolean;
  }) => {
    const deliversToInbox = params.isFollowingOwner || params.isVipSender;
    const boxType: 'inbox' | 'request' = deliversToInbox ? 'inbox' : 'request';
    const senderName = user?.displayName || 'Guest Visitor';
    const senderAvatar = user?.photoURL || state.profile.avatarUrl;
    const newEntry: LocalProfileMessageEntry = {
      id: `pmsg_${Date.now()}`,
      senderId: user?.uid || 'guest_visitor',
      senderName,
      senderAvatar,
      text: params.text,
      boxType,
      isFollowingSender: params.isFollowingOwner,
      isVipSender: params.isVipSender,
      timeLabel: 'Just now',
    };
    setLocalDirectMessages((prev) => [newEntry, ...prev]);

    setLocalSystemAlerts((prev) => [
      {
        id: `sys_local_${Date.now()}`,
        category: 'message_route',
        title: deliversToInbox ? 'Delivered to Main Message Box' : 'New Message Request',
        body: deliversToInbox
          ? `${senderName}'s message delivered to Main Inbox (Followed / VIP).`
          : `${senderName} is not followed & has no VIP — routed to Request Message Box.`,
        timeLabel: 'Just now',
        read: false,
      },
      ...prev,
    ]);

    if (auth.currentUser) {
      createSystemNotification({
        recipientUid: auth.currentUser.uid,
        category: 'message_route',
        title: deliversToInbox ? 'Message in Main Inbox' : 'New Request Message',
        body: deliversToInbox
          ? `Message from ${senderName} arrived in Main Inbox.`
          : `${senderName} sent a message to Request Message Box.`,
      }).catch(() => {});
    }

    showToast(
      deliversToInbox
        ? 'Message sent to Main Message Box'
        : 'Sent to Request Message Box (not followed / no VIP)'
    );
  };

  const handleAcceptLocalRequest = (entryId: string, alsoFollowBack = false) => {
    const target = localDirectMessages.find((m) => m.id === entryId);
    setLocalDirectMessages((prev) =>
      prev.map((m) =>
        m.id === entryId
          ? {
              ...m,
              boxType: 'inbox',
              isFollowingSender: alsoFollowBack ? true : m.isFollowingSender,
            }
          : m
      )
    );
    if (alsoFollowBack && target) {
      handleToggleFollow(target.senderId, true);
    } else {
      showToast('Moved to Main Message Box');
    }
  };

  const handleDeclineLocalRequest = (entryId: string) => {
    setLocalDirectMessages((prev) => prev.filter((m) => m.id !== entryId));
    showToast('Request declined');
  };

  const handleUpdateCreatorVideoCallSlot = async (
    slot: CreatorVideoCallSlotId
  ): Promise<void> => {
    setState((prev) => ({
      ...prev,
      profile: {
        ...prev.profile,
        videoCallSlot: slot,
      },
    }));
    const activeUser = auth.currentUser;
    if (activeUser) {
      await syncChatDirectoryUser({
        uid: activeUser.uid,
        displayName: activeUser.displayName,
        photoURL: activeUser.photoURL,
        isOnline: !userPrivacy.hideOnlineStatus,
        hideOnlineStatus: userPrivacy.hideOnlineStatus,
        videoCallSlot: slot,
      }).catch(() => {});
    }
  };

  const handleSubmitPremiumApplication = async (
    category: string,
    note: string,
    videoCallSlot: CreatorVideoCallSlotId
  ): Promise<PremiumApplicationRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitPremiumApplication({
        applicantUid: activeUser.uid,
        creatorName: state.profile.name,
        category,
        videoCallSlot,
        note,
      });
      setPremiumApplications((prev) => [record, ...prev]);
      await handleUpdateCreatorVideoCallSlot(videoCallSlot);
      return record;
    } catch {
      showToast('Sign in with Gmail to submit Premium application');
      return null;
    }
  };

  const handleSubmitAdPromotion = async (params: {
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
  }): Promise<AdPromotionRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitAdPromotion({
        ownerUid: activeUser.uid,
        ownerName: state.profile.name || activeUser.displayName || 'MEEi Creator',
        ...params,
      });
      setUserAdPromotions((prev) => [record, ...prev]);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'ad_promotion',
        title: 'Ad Payment Received · Pending Admin Approval',
        body: `Campaign "${record.postTitle}" (₹${record.budgetInr} incl. 18% GST) sent to MEEi Admin for approval.`,
      }).catch(() => {});
      showToast('Paid Ad submitted! Waiting for MEEi Admin approval.');
      return record;
    } catch {
      showToast('Sign in with verified Gmail to submit paid post promotion');
      return null;
    }
  };

  const handleSubmitOpeningAd = async (params: {
    title: string;
    mediaKind: 'photo' | 'video';
    mediaFileName: string;
    mediaSizeBytes: number;
    mediaDurationSec: number;
    mediaKey: string;
    previewDataUrl?: string;
    scopeType: OpeningAdScopeType;
    countries: string[];
    durationDays: number;
    baseInr: number;
    gstInr: number;
    budgetInr: number;
    destinationType: OpeningAdDestinationType;
    targetWebsiteUrl?: string;
    localObjectUrl?: string;
  }): Promise<OpeningAdRecord | null> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
        if (activeUser) {
          await syncUserProfile({
            uid: activeUser.uid,
            displayName: activeUser.displayName,
            email: activeUser.email,
            photoURL: activeUser.photoURL,
          });
        }
      }
      if (!activeUser) return null;
      const record = await submitOpeningAd({
        ownerUid: activeUser.uid,
        ownerName: state.profile.name || activeUser.displayName || 'MEEi Advertiser',
        title: params.title,
        mediaKind: params.mediaKind,
        mediaFileName: params.mediaFileName,
        mediaSizeBytes: params.mediaSizeBytes,
        mediaDurationSec: params.mediaDurationSec,
        mediaKey: params.mediaKey,
        previewDataUrl: params.previewDataUrl,
        scopeType: params.scopeType,
        countries: params.countries,
        durationDays: params.durationDays,
        baseInr: params.baseInr,
        gstInr: params.gstInr,
        budgetInr: params.budgetInr,
        destinationType: params.destinationType,
        targetProfileUid: activeUser.uid,
        targetProfilePublicId:
          vipPerks?.customMeeiId || getMeeiPublicId(activeUser.uid),
        targetWebsiteUrl: params.targetWebsiteUrl,
      });
      setUserOpeningAds((prev) => [record, ...prev]);
      createSystemNotification({
        recipientUid: activeUser.uid,
        category: 'opening_ad',
        title: 'App Opening Ad Submitted · Pending Admin Approval',
        body: `Campaign "${record.title}" (₹${record.budgetInr.toLocaleString()} incl. 18% GST) sent for review.`,
      }).catch(() => {});
      showToast('App Opening Ad paid & submitted for MEEi Admin approval.');
      return record;
    } catch {
      showToast('Sign in with Gmail to submit App Opening Ad');
      return null;
    }
  };

  const handleUpdateSvipPrefs = async (patch: {
    svipTier?: number;
    mysteryAlias?: string;
    activePrivileges?: string[];
  }): Promise<void> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return;
      const updated = await updateVipPerksSvipState({
        uid: activeUser.uid,
        ...patch,
      });
      setVipPerks(updated);
      showToast('SVIP privileges updated');
    } catch {
      showToast('Sign in with Gmail to save SVIP privileges');
    }
  };

  const handleSubmitSvipPointAction = async (params: {
    targetUserId: string;
    actionId: string;
    actionTitle: string;
    kind: SvipActionKind;
    pointsSpent: number;
    countryCode: string;
    reason: string;
  }): Promise<boolean> => {
    try {
      let activeUser = auth.currentUser;
      if (!activeUser) {
        const result = await signInWithPopup(auth, googleProvider);
        activeUser = result.user;
      }
      if (!activeUser) return false;
      const requesterPublicId =
        vipPerks?.customMeeiId || getMeeiPublicId(activeUser.uid);
      const record = await submitSvipActionRequest({
        requesterUid: activeUser.uid,
        requesterName: state.profile.name || activeUser.displayName || 'SVIP Member',
        requesterPublicId,
        ...params,
      });
      setSvipRequests((prev) => [record, ...prev]);
      const refreshed = await ensureVipPerksDoc(activeUser.uid).catch(() => null);
      if (refreshed) setVipPerks(refreshed);
      showToast(
        `${params.actionTitle} sent to SA Admin (${params.pointsSpent.toLocaleString()} PTS staked)`
      );
      return true;
    } catch (error) {
      showToast(
        error instanceof Error
          ? error.message
          : 'Unable to submit SVIP point request'
      );
      return false;
    }
  };

  const openAdminPanel = (
    tab: AdminPanelTab = 'sa_hub',
    giftCategory?: VirtualGiftCategory
  ) => {
    if (!roleInfo.hasAnyAdminAccess) {
      showToast('Authorized Admins Only');
      return;
    }
    setAdminInitialTab(tab);
    setAdminInitialGiftCategory(giftCategory);
    setAdminModalOpen(true);
  };

  const handleSignOut = async () => {
    const current = auth.currentUser;
    if (current) {
      await syncChatDirectoryUser({
        uid: current.uid,
        displayName: current.displayName,
        photoURL: current.photoURL,
        isOnline: false,
      }).catch(() => {});
    }
    await signOut(auth);
    setIntroInitialStage('login');
    setShowOpeningIntro(true);
    showToast('Signed out of MEEi');
  };

  const addToCart = (productId: string) => {
    const product = state.products.find((p) => p.id === productId);
    if (!product) return;
    setCart((prev) => {
      const existing = prev.find((item) => item.id === productId);
      if (existing) {
        return prev.map((item) =>
          item.id === productId
            ? { ...item, qty: item.qty + 1, name: product.name, price: product.price }
            : item
        );
      }
      return [...prev, { ...product, qty: 1 }];
    });
    showToast(`Added ${product.name} ($${Number(product.price).toFixed(2)}) to bag`);
  };

  const updateCartQty = (productId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.id === productId ? { ...item, qty: item.qty + delta } : item
        )
        .filter((item) => item.qty > 0)
    );
  };

  const handleCheckout = () => {
    setCart([]);
    showToast('Order placed successfully');
  };

  const handleReset = () => {
    setState(DEFAULT_CREATOR_STATE);
    setCart([]);
    localStorage.removeItem(STORAGE_KEY);
    showToast('Reset to default template');
  };

  const handleDownloadHtml = async () => {
    const { buildStandaloneHtml } = await import('./utils/codeGenerators');
    const html = buildStandaloneHtml(state);
    const blob = new Blob([html], { type: 'text/html' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.profile.name.toLowerCase().replace(/\s+/g, '_')}_storefront.html`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported standalone HTML storefront');
  };

  const handleDownloadJson = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${state.profile.name.toLowerCase().replace(/\s+/g, '_')}_config.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('Exported JSON configuration');
  };

  const totalBagCount = cart.reduce((sum, item) => sum + item.qty, 0);

  return (
    <div
      className={`${
        mobileTab === 'preview'
          ? 'h-dvh overflow-hidden md:h-auto md:min-h-dvh md:overflow-visible'
          : 'min-h-dvh'
      } flex flex-col bg-stone-50 dark:bg-[#120B07] text-stone-900 dark:text-[#FBF6EF] transition-colors`}
    >
      {showOpeningIntro && (
        <OpeningSplashLogin
          initialStage={introInitialStage}
          onComplete={() => setShowOpeningIntro(false)}
        />
      )}

      {/* Three-Zone Top Bar */}
      <header className="sticky top-0 z-40 shrink-0 min-h-[calc(3.5rem+env(safe-area-inset-top))] pt-[env(safe-area-inset-top)] px-3.5 sm:px-6 bg-white/90 dark:bg-[#160D08]/95 backdrop-blur-md border-b border-stone-200 dark:border-[#E6B84C]/25 flex items-center justify-between gap-2 sm:gap-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            setWorkspaceView('studio');
            setMobileTab('preview');
          }}
          className="font-serif text-lg font-bold tracking-tight text-stone-900 dark:text-[#F6D365] whitespace-nowrap shrink-0"
        >
          MEEi
        </a>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-stone-600 dark:text-[#D6C2AA]">
          <button
            type="button"
            onClick={() => setWorkspaceView('studio')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-[#FFF5DC] ${
              workspaceView === 'studio'
                ? 'text-stone-950 dark:text-[#F4C96B] underline underline-offset-8 decoration-2'
                : ''
            }`}
          >
            Studio
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('studio');
              setCenterOpenTrigger(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-[#FFF5DC]"
          >
            Creator Center
          </button>
          <button
            type="button"
            onClick={() => setWorkspaceView('code')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-[#FFF5DC] ${
              workspaceView === 'code'
                ? 'text-stone-950 dark:text-[#F4C96B] underline underline-offset-8 decoration-2'
                : ''
            }`}
          >
            iOS &amp; Android Code
          </button>
          <button
            type="button"
            onClick={() => {
              setWorkspaceView('studio');
              setCartOpenTrigger(true);
            }}
            className="whitespace-nowrap shrink-0 transition-colors hover:text-stone-950 dark:hover:text-[#FFF5DC] tabular-nums"
          >
            Bag ({totalBagCount})
          </button>
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              void import('./utils/downloadSourceZip').then(({ downloadCompleteSourceZip }) =>
                downloadCompleteSourceZip(showToast)
              );
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-stone-300 dark:border-[#E6B84C]/35 bg-white dark:bg-[#1C120C] text-stone-900 dark:text-[#F3E5D0] text-xs font-semibold hover:bg-stone-100 dark:hover:bg-[#281910] transition-colors whitespace-nowrap shrink-0 min-h-[38px] cursor-pointer"
          >
            <Download className="w-3.5 h-3.5 dark:text-[#F4C96B]" />
            <span>Source ZIP</span>
          </button>

          <button
            type="button"
            onClick={handleDownloadHtml}
            className="px-4 py-2 rounded-lg bg-stone-900 text-white dark:bg-gradient-to-r dark:from-[#F6D365] dark:via-[#FFF0A8] dark:to-[#D4AF37] dark:text-[#1A0E07] text-xs font-bold hover:opacity-95 transition-opacity whitespace-nowrap shrink-0 min-h-[38px] dark:shadow-[0_4px_14px_rgba(244,201,107,0.28)]"
          >
            Export HTML
          </button>
        </div>
      </header>

      {/* Desktop Workspace Toolbar (Below Header) */}
      <div className="hidden md:flex items-center justify-between px-6 py-2.5 border-b border-stone-200 dark:border-[#E6B84C]/20 bg-stone-100/70 dark:bg-[#1C120C]/90">
        <p className="text-xs text-stone-600 dark:text-[#D6C2AA]">
          MEEi Social Live Fun · {user?.email ? `Signed in as ${user.email}` : state.theme.name}
        </p>

        <div className="flex items-center gap-2.5">
          {isAdmin && (
            <button
              type="button"
              onClick={() => openAdminPanel('sa_hub')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg golden-shine-btn text-xs font-extrabold shadow-sm hover:brightness-105 transition-all whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>
                {roleInfo.isMainAdmin ? 'Main Admin' : `Country Admin (${roleInfo.assignedCountry})`}
                {allAdPromotions.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                  allOpeningAds.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                  (roleInfo.isMainAdmin
                    ? allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length
                    : 0) >
                0
                  ? ` (${
                      allAdPromotions.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                      allOpeningAds.filter((a) => a.status === 'PENDING_ADMIN_APPROVAL').length +
                      (roleInfo.isMainAdmin
                        ? allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length
                        : 0)
                    })`
                  : ''}
              </span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIntroInitialStage('splash');
              setShowOpeningIntro(true);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#281910] text-xs font-medium text-stone-800 dark:text-[#F3E5D0] hover:bg-stone-50 dark:hover:bg-[#352216] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            <Play className="w-3.5 h-3.5 dark:text-[#F4C96B]" />
            <span>Opening Intro</span>
          </button>

          {user ? (
            <button
              type="button"
              onClick={handleSignOut}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#281910] text-xs font-medium text-stone-800 dark:text-[#F3E5D0] hover:bg-stone-50 dark:hover:bg-[#352216] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <LogOut className="w-3.5 h-3.5 dark:text-[#F4C96B]" />
              <span>Sign out</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                setIntroInitialStage('login');
                setShowOpeningIntro(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#281910] text-xs font-semibold text-stone-900 dark:text-[#F6D365] hover:bg-stone-50 dark:hover:bg-[#352216] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
            >
              <span>Gmail Sign in</span>
            </button>
          )}

          <PWAInstallButton variant="header" />

          <button
            type="button"
            onClick={() => setStudioDark((prev) => !prev)}
            aria-label="Toggle studio appearance"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#281910] text-xs font-medium text-stone-800 dark:text-[#F3E5D0] hover:bg-stone-50 dark:hover:bg-[#352216] transition-colors whitespace-nowrap shrink-0 min-h-[38px]"
          >
            {studioDark ? <Sun className="w-3.5 h-3.5 dark:text-[#F4C96B]" /> : <Moon className="w-3.5 h-3.5" />}
            <span>{studioDark ? 'Light Studio' : 'Dark Studio'}</span>
          </button>
        </div>
      </div>

      {/* Desktop Main Workspace */}
      <main className="hidden md:block flex-1">
        {workspaceView === 'studio' ? (
          <div className="max-w-[1440px] mx-auto grid grid-cols-12 min-h-[calc(100vh-105px)]">
            <aside className="col-span-6 lg:col-span-7 border-r border-stone-200 dark:border-[#E6B84C]/20 bg-stone-50 dark:bg-[#120B07] flex flex-col h-[calc(100vh-105px)]">
              <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-stone-400">Loading editor…</div>}>
                <EditorPanel
                  state={state}
                  activeSection={editorSection}
                  onSelectSection={setEditorSection}
                  onChangeState={setState}
                  onReset={handleReset}
                  isAdmin={isAdmin}
                  onOpenAdminPanel={() => openAdminPanel('privileges')}
                />
              </React.Suspense>
            </aside>

            <section className="col-span-6 lg:col-span-5 flex items-start justify-center py-6 px-4 bg-stone-100 dark:bg-[#0D0704] overflow-y-auto h-[calc(100vh-105px)]">
              <React.Suspense fallback={<div className="w-full max-w-[396px] h-[740px] rounded-[48px] bg-[#120B07] flex items-center justify-center text-sm font-serif text-[#F5D680]">MEEi…</div>}>
                <DevicePreviewFrame
                state={state}
                platform={platform}
                onChangePlatform={setPlatform}
                cart={cart}
                onAddToCart={addToCart}
                onUpdateCartQty={updateCartQty}
                onCheckout={handleCheckout}
                onShowToast={showToast}
                user={user}
                isAdmin={isAdmin}
                roleInfo={roleInfo}
                publicPreviewAsUser={publicPreviewAsUser}
                onChangeThemeKey={handleChangeThemeKey}
                adminBanner={adminBanner}
                onOpenAdminBanner={() => openAdminPanel('banner')}
                userAdPromotions={userAdPromotions}
                approvedAdPromotions={approvedAdPromotions}
                onSubmitAdPromotion={handleSubmitAdPromotion}
                isSubscribed={isVipSubscribed}
                isSubscribing={isSubscribing}
                isBlueTickVerified={Boolean(state.profile.verified || isBlueTickSubscribed)}
                isPurchasingBlueTick={isPurchasingBlueTick}
                onPurchaseBlueTick={handlePurchaseBlueTick}
                subscribedHostNames={subscribedHostNames}
                vipPerks={vipPerks}
                onSubscribeVip={handleSubscribeVip}
                onChangeSvipId={handleChangeSvipId}
                onBuyExtraVideoPack={handleBuyExtraVideoPack}
                onConsumeVideoSeconds={handleConsumeVideoSeconds}
                existingApplications={premiumApplications}
                onSubmitPremiumApplication={handleSubmitPremiumApplication}
                onUpdateCreatorVideoCallSlot={handleUpdateCreatorVideoCallSlot}
                onUpdateProfileMedia={handleUpdateProfileMedia}
                followedUids={followedUids}
                onToggleFollow={handleToggleFollow}
                systemNotifications={systemNotifications}
                localSystemAlerts={localSystemAlerts}
                onMarkSystemRead={handleMarkSystemRead}
                localDirectMessages={localDirectMessages}
                onSendProfileMessage={handleSendProfileMessage}
                onAcceptLocalRequest={handleAcceptLocalRequest}
                onDeclineLocalRequest={handleDeclineLocalRequest}
                externalCartOpen={cartOpenTrigger}
                onCloseExternalCart={() => setCartOpenTrigger(false)}
                externalCenterOpen={centerOpenTrigger}
                onCloseExternalCenter={() => setCenterOpenTrigger(false)}
                onOpenSvipPanel={() => setSvipModalOpen(true)}
                onOpenOpeningAds={() => {
                  if (isAdmin && !publicPreviewAsUser) {
                    showToast('Use Main Admin Panel to publish direct Opening Banners');
                    return;
                  }
                  setOpeningAdModalOpen(true);
                }}
                onOpenAdminPanel={(tab, giftCategory) =>
                  openAdminPanel(tab || 'sa_hub', giftCategory)
                }
                virtualGifts={virtualGifts}
                userWallet={user ? userWallet : undefined}
                saMarquee={saMarquee}
                liveHouseMarquee={liveHouseMarquee}
                streamPopupMarquee={streamPopupMarquee}
                saPricing={saPricing}
                saSvipGrants={saSvipGrants}
                saWalletCredits={effectiveWalletCredits}
                saModerations={saModerations}
                userOpeningAds={userOpeningAds}
                viewedOpeningAdPublisher={viewedOpeningAdPublisher}
                onClearViewedOpeningAdPublisher={() => setViewedOpeningAdPublisher(null)}
                onPurchaseDiamonds={handlePurchaseDiamonds}
                appearanceMode={appearanceMode}
                onChangeAppearanceMode={handleChangeAppearanceMode}
                onSaveProfileDetails={handleSaveProfileDetails}
                onUpdateCreatorSections={handleUpdateCreatorSections}
                userPrivacy={userPrivacy}
                onUpdatePrivacy={handleUpdatePrivacy}
                onConfirmAge={handleConfirmAge}
                notificationPrefs={notificationPrefs}
                onSaveNotificationPrefs={handleSaveNotificationPrefs}
                blockedAccounts={blockedAccounts}
                onBlockAccount={handleBlockAccount}
                onUnblockAccount={handleUnblockAccount}
                legalPolicies={legalPolicies}
                grievanceTickets={grievanceTickets}
                publishedJobs={publishedJobs}
                allAdminJobs={allAdminJobs}
                userJobApplications={userJobApplications}
                allAdminJobApplications={allAdminJobApplications}
                userPosts={userPosts}
                onPublishUserPost={handlePublishUserPost}
                onToggleUserPostLike={handleToggleUserPostLike}
                onDeleteUserPost={handleDeleteUserPost}
                onSignOut={handleSignOut}
              />
              </React.Suspense>
            </section>
          </div>
        ) : (
          <React.Suspense fallback={<div className="p-8 text-center text-xs text-stone-400">Loading export tools…</div>}>
            <CodeExportPanel
              state={state}
              onDownloadHtml={handleDownloadHtml}
              onDownloadJson={handleDownloadJson}
              onShowToast={showToast}
            />
          </React.Suspense>
        )}
      </main>

      {/* Mobile Studio Mode Switcher (< 768px) placed below header so MEEi Main App Bottom Nav owns the bottom thumb zone */}
      <nav
        aria-label="Mobile studio mode"
        className="md:hidden sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-30 bg-white/95 dark:bg-[#160D08]/95 backdrop-blur-md border-b border-stone-200 dark:border-[#E6B84C]/25 grid grid-cols-4 h-11 shrink-0"
      >
        <button
          type="button"
          onClick={() => setMobileTab('preview')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'preview'
              ? 'text-stone-950 dark:text-[#F4C96B] border-stone-950 dark:border-[#F4C96B]'
              : 'text-stone-500 dark:text-[#D6C2AA] border-transparent'
          }`}
        >
          <Eye className="w-3.5 h-3.5" />
          <span>App</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('customize')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'customize'
              ? 'text-stone-950 dark:text-[#F4C96B] border-stone-950 dark:border-[#F4C96B]'
              : 'text-stone-500 dark:text-[#D6C2AA] border-transparent'
          }`}
        >
          <SlidersHorizontal className="w-3.5 h-3.5" />
          <span>Edit</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('bag')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors tabular-nums ${
            mobileTab === 'bag'
              ? 'text-stone-950 dark:text-[#F4C96B] border-stone-950 dark:border-[#F4C96B]'
              : 'text-stone-500 dark:text-[#D6C2AA] border-transparent'
          }`}
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span>Bag ({totalBagCount})</span>
        </button>

        <button
          type="button"
          onClick={() => setMobileTab('export')}
          className={`flex items-center justify-center gap-1.5 text-xs font-semibold border-b-2 transition-colors ${
            mobileTab === 'export'
              ? 'text-stone-950 dark:text-[#F4C96B] border-stone-950 dark:border-[#F4C96B]'
              : 'text-stone-500 dark:text-[#D6C2AA] border-transparent'
          }`}
        >
          <Code2 className="w-3.5 h-3.5" />
          <span>Export</span>
        </button>
      </nav>

      {/* Mobile Native Touch-First Layout (< 768px) */}
      <main className="md:hidden flex-1 min-h-0 flex flex-col w-full overflow-x-hidden">
        {mobileTab === 'preview' && (
          <div className="flex-1 min-h-0 w-full flex flex-col overflow-hidden">
            <React.Suspense fallback={<div className="flex-1 bg-[#120B07] flex items-center justify-center text-base font-serif text-[#F5D680]">Loading MEEi…</div>}>
              <DevicePreviewFrame
              state={state}
              platform={platform}
              onChangePlatform={setPlatform}
              cart={cart}
              onAddToCart={addToCart}
              onUpdateCartQty={updateCartQty}
              onCheckout={handleCheckout}
              onShowToast={showToast}
              user={user}
              isAdmin={isAdmin}
              roleInfo={roleInfo}
              publicPreviewAsUser={publicPreviewAsUser}
              onChangeThemeKey={handleChangeThemeKey}
              adminBanner={adminBanner}
              onOpenAdminBanner={() => openAdminPanel('banner')}
              userAdPromotions={userAdPromotions}
              approvedAdPromotions={approvedAdPromotions}
              onSubmitAdPromotion={handleSubmitAdPromotion}
              isSubscribed={isVipSubscribed}
              isSubscribing={isSubscribing}
              isBlueTickVerified={Boolean(state.profile.verified || isBlueTickSubscribed)}
              isPurchasingBlueTick={isPurchasingBlueTick}
              onPurchaseBlueTick={handlePurchaseBlueTick}
              subscribedHostNames={subscribedHostNames}
              vipPerks={vipPerks}
              onSubscribeVip={handleSubscribeVip}
              onChangeSvipId={handleChangeSvipId}
              onBuyExtraVideoPack={handleBuyExtraVideoPack}
              onConsumeVideoSeconds={handleConsumeVideoSeconds}
              existingApplications={premiumApplications}
              onSubmitPremiumApplication={handleSubmitPremiumApplication}
              onUpdateCreatorVideoCallSlot={handleUpdateCreatorVideoCallSlot}
              onUpdateProfileMedia={handleUpdateProfileMedia}
              followedUids={followedUids}
              onToggleFollow={handleToggleFollow}
              systemNotifications={systemNotifications}
              localSystemAlerts={localSystemAlerts}
              onMarkSystemRead={handleMarkSystemRead}
              localDirectMessages={localDirectMessages}
              onSendProfileMessage={handleSendProfileMessage}
              onAcceptLocalRequest={handleAcceptLocalRequest}
              onDeclineLocalRequest={handleDeclineLocalRequest}
              isStandaloneMobile
              externalCartOpen={cartOpenTrigger}
              onCloseExternalCart={() => setCartOpenTrigger(false)}
              externalCenterOpen={centerOpenTrigger}
              onCloseExternalCenter={() => setCenterOpenTrigger(false)}
              onOpenSvipPanel={() => setSvipModalOpen(true)}
              onOpenOpeningAds={() => {
                if (isAdmin && !publicPreviewAsUser) {
                  showToast('Use Main Admin Panel to publish direct Opening Banners');
                  return;
                }
                setOpeningAdModalOpen(true);
              }}
              onOpenAdminPanel={(tab, giftCategory) =>
                openAdminPanel(tab || 'sa_hub', giftCategory)
              }
              virtualGifts={virtualGifts}
              userWallet={user ? userWallet : undefined}
              saMarquee={saMarquee}
              liveHouseMarquee={liveHouseMarquee}
              streamPopupMarquee={streamPopupMarquee}
              saPricing={saPricing}
              saSvipGrants={saSvipGrants}
              saWalletCredits={effectiveWalletCredits}
              saModerations={saModerations}
              userOpeningAds={userOpeningAds}
              viewedOpeningAdPublisher={viewedOpeningAdPublisher}
              onClearViewedOpeningAdPublisher={() => setViewedOpeningAdPublisher(null)}
              onPurchaseDiamonds={handlePurchaseDiamonds}
              appearanceMode={appearanceMode}
              onChangeAppearanceMode={handleChangeAppearanceMode}
              onSaveProfileDetails={handleSaveProfileDetails}
              onUpdateCreatorSections={handleUpdateCreatorSections}
              userPrivacy={userPrivacy}
              onUpdatePrivacy={handleUpdatePrivacy}
              onConfirmAge={handleConfirmAge}
              notificationPrefs={notificationPrefs}
              onSaveNotificationPrefs={handleSaveNotificationPrefs}
              blockedAccounts={blockedAccounts}
              onBlockAccount={handleBlockAccount}
              onUnblockAccount={handleUnblockAccount}
              legalPolicies={legalPolicies}
              grievanceTickets={grievanceTickets}
              publishedJobs={publishedJobs}
              allAdminJobs={allAdminJobs}
              userJobApplications={userJobApplications}
              allAdminJobApplications={allAdminJobApplications}
              userPosts={userPosts}
              onPublishUserPost={handlePublishUserPost}
              onToggleUserPostLike={handleToggleUserPostLike}
              onDeleteUserPost={handleDeleteUserPost}
              onSignOut={handleSignOut}
            />
            </React.Suspense>
          </div>
        )}

        {mobileTab === 'customize' && (
          <div className="flex-1 min-h-0 flex flex-col pb-[env(safe-area-inset-bottom)]">
            <React.Suspense fallback={<div className="flex-1 flex items-center justify-center text-xs text-stone-400">Loading editor…</div>}>
              <EditorPanel
                state={state}
                activeSection={editorSection}
                onSelectSection={setEditorSection}
                onChangeState={setState}
                onReset={handleReset}
                isAdmin={isAdmin}
                onOpenAdminPanel={() => openAdminPanel('privileges')}
              />
            </React.Suspense>
          </div>
        )}

        {mobileTab === 'bag' && (
          <div className="flex-1 p-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold dark:text-[#FFF5DC]">Shopping Bag</h2>
              <span className="text-xs text-stone-500 dark:text-[#D6C2AA] tabular-nums">
                {totalBagCount} items
              </span>
            </div>

            {cart.length === 0 ? (
              <div className="rounded-2xl border border-stone-200 dark:border-[#E6B84C]/25 bg-white dark:bg-[#1C120C] p-8 text-center space-y-3">
                <ShoppingBag className="w-8 h-8 mx-auto text-stone-400 dark:text-[#F4C96B]" />
                <p className="text-sm font-medium text-stone-600 dark:text-[#F3E5D0]">
                  Your bag is currently empty.
                </p>
                <button
                  type="button"
                  onClick={() => setMobileTab('preview')}
                  className="px-4 py-2.5 rounded-xl bg-stone-900 text-white dark:bg-gradient-to-r dark:from-[#F6D365] dark:to-[#D4AF37] dark:text-[#1A0E07] text-xs font-bold min-h-[44px]"
                >
                  Browse Storefront
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl border border-stone-200 dark:border-[#E6B84C]/25 bg-white dark:bg-[#1C120C] p-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold truncate">{item.name}</p>
                      <p className="text-xs text-stone-500 dark:text-[#F4C96B] tabular-nums mt-0.5">
                        ${(item.price * item.qty).toFixed(2)}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, -1)}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 dark:border-[#E6B84C]/30 dark:bg-[#281910] flex items-center justify-center text-sm font-bold"
                      >
                        -
                      </button>
                      <span className="text-sm font-semibold tabular-nums w-6 text-center">
                        {item.qty}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, 1)}
                        className="min-w-[40px] min-h-[40px] rounded-xl border border-stone-200 dark:border-[#E6B84C]/30 dark:bg-[#281910] flex items-center justify-center text-sm font-bold"
                      >
                        +
                      </button>
                    </div>
                  </div>
                ))}

                <div className="rounded-2xl border border-stone-200 dark:border-[#E6B84C]/25 bg-white dark:bg-[#1C120C] p-4 flex items-center justify-between">
                  <span className="text-sm text-stone-500 dark:text-[#D6C2AA]">Subtotal</span>
                  <span className="text-lg font-bold tabular-nums dark:text-[#F6D365]">
                    $
                    {cart
                      .reduce((sum, i) => sum + i.price * i.qty, 0)
                      .toFixed(2)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleCheckout}
                  className="w-full min-h-[48px] rounded-xl bg-stone-900 text-white dark:bg-gradient-to-r dark:from-[#F6D365] dark:via-[#FFF0A8] dark:to-[#D4AF37] dark:text-[#1A0E07] font-bold text-sm"
                >
                  Express Checkout
                </button>
              </div>
            )}
          </div>
        )}

        {mobileTab === 'export' && (
          <div className="flex-1 space-y-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))]">
            <div className="px-4 pt-4 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => {
                  setIntroInitialStage('splash');
                  setShowOpeningIntro(true);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#1C120C] text-xs font-semibold min-h-[44px]"
              >
                <Play className="w-3.5 h-3.5 dark:text-[#F4C96B]" />
                <span>Replay Intro</span>
              </button>
              {user ? (
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-stone-300 dark:border-[#E6B84C]/30 bg-white dark:bg-[#1C120C] text-xs font-semibold min-h-[44px]"
                >
                  <LogOut className="w-3.5 h-3.5 dark:text-[#F4C96B]" />
                  <span>Sign out ({user.email || user.phoneNumber || 'Account'})</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setIntroInitialStage('login');
                    setShowOpeningIntro(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-stone-900 text-white dark:bg-gradient-to-r dark:from-[#F6D365] dark:to-[#D4AF37] dark:text-[#1A0E07] text-xs font-bold min-h-[44px]"
                >
                  <span>Login / Continue</span>
                </button>
              )}
            </div>

            <React.Suspense fallback={<div className="p-6 text-center text-xs text-stone-400">Loading export tools…</div>}>
              <CodeExportPanel
                state={state}
                onDownloadHtml={handleDownloadHtml}
                onDownloadJson={handleDownloadJson}
                onShowToast={showToast}
              />
            </React.Suspense>
          </div>
        )}
      </main>

      <OfflineIndicator />

      <React.Suspense fallback={null}>
        {svipModalOpen && (
          <MeeiSvipPanel
            open={svipModalOpen}
            onClose={() => setSvipModalOpen(false)}
            meeiPublicId={
              vipPerks?.customMeeiId ||
              (user?.uid ? getMeeiPublicId(user.uid) : '104829')
            }
            svipPoints={vipPerks?.svipPoints ?? 124500}
            svipTier={vipPerks?.svipTier ?? 4}
            mysteryAlias={vipPerks?.mysteryAlias ?? 'Shadow Sovereign #07'}
            activePrivileges={
              vipPerks?.activePrivileges ?? [
                'mystery_man',
                'invisible_visitor',
                'golden_entry_ride',
              ]
            }
            adminSvipGrants={saSvipGrants}
            svipRequests={svipRequests}
            onUpdateSvipPrefs={handleUpdateSvipPrefs}
            onSubmitSvipPointAction={handleSubmitSvipPointAction}
            onOpenOpeningAdUploader={
              !isAdmin || publicPreviewAsUser
                ? () => {
                    setSvipModalOpen(false);
                    setOpeningAdModalOpen(true);
                  }
                : undefined
            }
            onShowToast={showToast}
          />
        )}

        {openingAdModalOpen && (!isAdmin || publicPreviewAsUser) && (
          <AppOpeningAdSheet
            open={openingAdModalOpen}
            onClose={() => setOpeningAdModalOpen(false)}
            ownerName={state.profile.name}
            ownPublicId={
              vipPerks?.customMeeiId ||
              (user?.uid ? getMeeiPublicId(user.uid) : '104829')
            }
            saPricing={saPricing}
            userOpeningAds={userOpeningAds}
            onSubmitOpeningAd={handleSubmitOpeningAd}
            onShowToast={showToast}
          />
        )}

        {adminModalOpen && roleInfo.hasAnyAdminAccess && (
          <AdminPanelModal
            open={adminModalOpen}
            initialTab={adminInitialTab}
            initialGiftCategory={adminInitialGiftCategory}
            authUser={user}
            roleInfo={roleInfo}
            profile={state.profile}
            adminBanner={adminBanner}
            allAdPromotions={allAdPromotions}
            allOpeningAds={allOpeningAds}
            virtualGifts={virtualGifts}
            allSvipRequests={allSvipRequests}
            saMarquee={saMarquee}
            liveHouseMarquee={liveHouseMarquee}
            streamPopupMarquee={streamPopupMarquee}
            saPricing={saPricing}
            saSvipGrants={saSvipGrants}
            countryAdminMessages={countryAdminMessages}
            chatDirectory={chatDirectory}
            disabledCountries={disabledCountries}
            saRoles={saRoles}
            saWalletCredits={effectiveWalletCredits}
            saModerations={saModerations}
            allPremiumApplications={allPremiumAppsForAdmin}
            publicLiveRooms={publicLiveRooms}
            publicPreviewAsUser={publicPreviewAsUser}
            onTogglePublicPreview={(enabled) => setPublicPreviewAsUser(enabled)}
            themeKey={state.themeKey}
            onChangeThemeKey={handleChangeThemeKey}
            onClose={() => setAdminModalOpen(false)}
            onApplyPrivilegesLocally={(patch) =>
              setState((prev) => ({
                ...prev,
                profile: { ...prev.profile, ...patch },
              }))
            }
            onShowToast={showToast}
            legalPolicies={legalPolicies}
            grievanceTickets={grievanceTickets}
            allAdminJobs={allAdminJobs}
            allAdminJobApplications={allAdminJobApplications}
          />
        )}
      </React.Suspense>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[calc(5.25rem+env(safe-area-inset-bottom))] md:bottom-6 left-1/2 -translate-x-1/2 z-[130] max-w-[calc(100vw-2rem)] truncate bg-stone-900 dark:bg-gradient-to-r dark:from-[#F6D365] dark:via-[#FFF0A8] dark:to-[#D4AF37] text-white dark:text-[#1A0E07] border border-transparent dark:border-[#FFF0A8]/50 px-4 py-2.5 rounded-full text-xs font-bold shadow-xl whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
