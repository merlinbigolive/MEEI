import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BadgeCheck,
  Ban,
  Briefcase,
  CheckCircle2,
  Coins,
  Crown,
  DollarSign,
  Download,
  Edit3,
  Eye,
  EyeOff,
  Gift,
  Globe,
  Megaphone,
  MessageSquare,
  Palette,
  Play,
  Power,
  Radio,
  RotateCcw,
  Scale,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  UserPlus,
  VolumeX,
  Wallet,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { downloadCompleteSourceZip } from '../utils/downloadSourceZip';
import {
  ADMIN_EMAIL,
  AdPromotionRecord,
  AdminBannerConfigRecord,
  applySaModerationByAdmin,
  assignSaRoleByAdmin,
  ChatDirectoryUserRecord,
  CountryAdminMessageRecord,
  DEFAULT_ADMIN_BANNER,
  DEFAULT_LEGAL_POLICIES,
  DEFAULT_LIVE_HOUSE_MARQUEE,
  DEFAULT_PROFILE_PRIVILEGE_ID,
  DEFAULT_SA_PRICING,
  DEFAULT_STREAM_POPUP_MARQUEE,
  deleteOpeningAdByAdmin,
  deleteSaRoleByAdmin,
  deleteVirtualGiftByAdmin,
  issueSaWalletCreditByAdmin,
  LiveRoomRecord,
  MAIN_ADMIN_EMAIL,
  moderateLiveRoomByAdmin,
  OpeningAdDestinationType,
  OpeningAdRecord,
  OpeningAdScopeType,
  PremiumApplicationRecord,
  publishAdminDirectOpeningAd,
  reviewAdPromotionByAdmin,
  reviewOpeningAdByAdmin,
  reviewPremiumApplicationByAdmin,
  reviewSvipActionRequestByAdmin,
  SaMarqueeConfig,
  SaModerationRecord,
  SaPricingConfig,
  SaRoleAssignmentRecord,
  SaSvipGrantRecord,
  SaWalletCreditRecord,
  saveAdminBannerByAdmin,
  saveLiveHouseMarqueeByAdmin,
  saveProfilePrivilegesByAdmin,
  saveSaPricingByAdmin,
  saveStreamPopupMarqueeByAdmin,
  saveSvipGrantsByAdmin,
  saveVirtualGiftByAdmin,
  sendCountryAdminMessage,
  SvipActionRequestRecord,
  toggleCountryPowerByAdmin,
  toggleOpeningAdActiveByAdmin,
  toggleVirtualGiftActiveByAdmin,
  uploadLiveEventBannerImage,
  uploadOpeningBannerAsset,
  uploadVirtualGiftAsset,
  UserAdminRoleInfo,
} from '../firebase';
import { WORLD_COUNTRIES } from '../data/countries';
import { MeeiThemeKey, THEME_PRESETS, resolveMeeiThemeKey } from '../data/defaults';
import { SVIP_PRIVILEGES_CATALOG, DEFAULT_ACTIVE_SVIP_IDS } from '../data/svipPrivileges';
import { isValidHttpsUrl } from '../utils/pricing';
import { processUploadedImage } from '../utils/imageUpload';
import {
  CreatorProfile,
  GrievanceTicketRecord,
  JobApplicationRecord,
  JobPostingRecord,
  LegalPolicySection,
  VirtualGiftAnimationType,
  VirtualGiftCategory,
  VirtualGiftRecord,
  VirtualGiftSize,
} from '../types/creator';
import { BigScreenGiftOverlay } from './BigScreenGiftOverlay';
import { MeeiJobsPage } from './MeeiJobsPage';
import { MeeiPoliciesPage } from './MeeiPoliciesPage';

export type AdminPanelTab =
  | 'sa_hub'
  | 'stealth_live'
  | 'gift_box'
  | 'ads_banners'
  | 'svip_queue'
  | 'wallet_center'
  | 'privileges'
  | 'ads'
  | 'banner';

type NormalizedAdminTab =
  | 'sa_hub'
  | 'stealth_live'
  | 'gift_box'
  | 'ads_banners'
  | 'svip_queue'
  | 'wallet_center';

function normalizeTab(tab: AdminPanelTab): NormalizedAdminTab {
  if (tab === 'privileges') return 'sa_hub';
  if (tab === 'ads' || tab === 'banner') return 'ads_banners';
  return tab;
}

interface AdminPanelModalProps {
  open: boolean;
  initialTab?: AdminPanelTab;
  initialGiftCategory?: VirtualGiftCategory;
  authUser: User | null;
  roleInfo?: UserAdminRoleInfo;
  profile: CreatorProfile;
  adminBanner: AdminBannerConfigRecord;
  allAdPromotions: AdPromotionRecord[];
  allOpeningAds?: OpeningAdRecord[];
  virtualGifts?: VirtualGiftRecord[];
  allSvipRequests?: SvipActionRequestRecord[];
  saMarquee?: SaMarqueeConfig;
  liveHouseMarquee?: SaMarqueeConfig;
  streamPopupMarquee?: SaMarqueeConfig;
  saPricing?: SaPricingConfig;
  saSvipGrants?: SaSvipGrantRecord[];
  countryAdminMessages?: CountryAdminMessageRecord[];
  chatDirectory?: ChatDirectoryUserRecord[];
  disabledCountries?: string[];
  saRoles?: SaRoleAssignmentRecord[];
  saWalletCredits?: SaWalletCreditRecord[];
  saModerations?: SaModerationRecord[];
  allPremiumApplications?: PremiumApplicationRecord[];
  publicLiveRooms?: LiveRoomRecord[];
  publicPreviewAsUser?: boolean;
  onTogglePublicPreview?: (enabled: boolean) => void;
  themeKey?: string;
  onChangeThemeKey?: (key: MeeiThemeKey) => void;
  legalPolicies?: LegalPolicySection[];
  grievanceTickets?: GrievanceTicketRecord[];
  allAdminJobs?: JobPostingRecord[];
  allAdminJobApplications?: JobApplicationRecord[];
  onClose: () => void;
  onApplyPrivilegesLocally: (patch: {
    verified: boolean;
    goldenBadgeEnabled: boolean;
    subscriptionEnabled: boolean;
    subscriptionLabel: string;
    subscriptionMonthlyPrice: number;
  }) => void;
  onShowToast: (msg: string) => void;
}

const BANNER_ADMIN_PRESETS: Array<{
  key: string;
  label: string;
  tag: string;
  title: string;
  scheduleText: string;
  imageUrl: string;
}> = [
  {
    key: 'star_creator',
    label: 'Star Creator Gala',
    tag: 'GLOBAL GALA',
    title: 'Golden Star Creator Awards',
    scheduleText: 'TONIGHT · 20:00 UTC · 500K COINS',
    imageUrl: '/src/assets/images/creator_hero_banner_1796811089979.jpg',
  },
  {
    key: 'luxury_pk',
    label: 'Royal PK Showdown',
    tag: 'ROYAL PK',
    title: 'Royal PK Clash Championship',
    scheduleText: 'FRIDAY · 21:00 IST · 2X MULTIPLIER',
    imageUrl: '/src/assets/images/hub_travel_destinations_1796811091346.jpg',
  },
  {
    key: 'music_fest',
    label: 'Acoustic Music Fest',
    tag: 'LIVE MUSIC',
    title: 'Acoustic Gold Sessions',
    scheduleText: 'SAT · 19:30 IST · GLOBAL STAGE',
    imageUrl: '/src/assets/images/hub_outfits_lookbook_1796811091167.jpg',
  },
];

export const AdminPanelModal: React.FC<AdminPanelModalProps> = ({
  open,
  initialTab = 'sa_hub',
  initialGiftCategory,
  authUser,
  roleInfo,
  profile,
  adminBanner,
  allAdPromotions,
  allOpeningAds = [],
  virtualGifts = [],
  allSvipRequests = [],
  saMarquee,
  liveHouseMarquee,
  streamPopupMarquee,
  saPricing = DEFAULT_SA_PRICING,
  saSvipGrants = [],
  countryAdminMessages = [],
  chatDirectory = [],
  disabledCountries = [],
  saRoles = [],
  saWalletCredits = [],
  saModerations = [],
  allPremiumApplications = [],
  publicLiveRooms = [],
  publicPreviewAsUser = false,
  onTogglePublicPreview,
  themeKey = 'espresso',
  onChangeThemeKey,
  legalPolicies = DEFAULT_LEGAL_POLICIES,
  grievanceTickets = [],
  allAdminJobs = [],
  allAdminJobApplications = [],
  onClose,
  onApplyPrivilegesLocally,
  onShowToast,
}) => {
  const effectiveRole: UserAdminRoleInfo = roleInfo ?? {
    isMainAdmin: Boolean(
      authUser &&
        (authUser.email || '').toLowerCase() === MAIN_ADMIN_EMAIL &&
        authUser.emailVerified
    ),
    isCountryAdmin: false,
    assignedCountry: null,
    hasAnyAdminAccess: Boolean(
      authUser &&
        (authUser.email || '').toLowerCase() === MAIN_ADMIN_EMAIL &&
        authUser.emailVerified
    ),
  };
  const isMainAdmin = effectiveRole.isMainAdmin;
  const isCountryAdmin = effectiveRole.isCountryAdmin && !isMainAdmin;

  const [activeTab, setActiveTab] = useState<NormalizedAdminTab>(normalizeTab(initialTab));
  const [adminSubView, setAdminSubView] = useState<'none' | 'jobs_admin' | 'policies_admin'>('none');
  const [selectedCountryCode, setSelectedCountryCode] = useState(
    effectiveRole.assignedCountry || 'IN'
  );
  const [countrySearch, setCountrySearch] = useState('');

  // SA Hub: Country Power, Role Assignment, Pricing & Dual Independent Marquees
  const [powerTargetCode, setPowerTargetCode] = useState('AE');
  const [roleUserIdInput, setRoleUserIdInput] = useState('');
  const [roleTypeInput, setRoleTypeInput] = useState<SaRoleAssignmentRecord['role']>('COUNTRY_ADMIN');
  const [roleCountryCode, setRoleCountryCode] = useState('AE');

  const resolvedLiveMarquee = liveHouseMarquee || saMarquee || DEFAULT_LIVE_HOUSE_MARQUEE;
  const resolvedStreamMarquee = streamPopupMarquee || DEFAULT_STREAM_POPUP_MARQUEE;

  const [liveMarqueeText, setLiveMarqueeText] = useState(resolvedLiveMarquee.text);
  const [liveMarqueeScope, setLiveMarqueeScope] = useState(resolvedLiveMarquee.scopeCountry);
  const [liveMarqueeActive, setLiveMarqueeActive] = useState(resolvedLiveMarquee.active !== false);

  const [streamMarqueeText, setStreamMarqueeText] = useState(resolvedStreamMarquee.text);
  const [streamMarqueeScope, setStreamMarqueeScope] = useState(resolvedStreamMarquee.scopeCountry);
  const [streamMarqueeActive, setStreamMarqueeActive] = useState(
    resolvedStreamMarquee.active !== false
  );

  // Main Admin Dynamic Pricing Rate inputs
  const [campaignRateInput, setCampaignRateInput] = useState<number>(
    saPricing.campaignCostPer1kReachInr
  );
  const [openingDailyRateInput, setOpeningDailyRateInput] = useState<number>(
    saPricing.openingAdBaseDailyInr
  );
  const [savingPricing, setSavingPricing] = useState(false);

  // Country Admin <-> Main Admin Direct Messaging
  const [caMessageCountry, setCaMessageCountry] = useState(effectiveRole.assignedCountry || 'AE');
  const [caMessageText, setCaMessageText] = useState('');
  const [sendingCaMessage, setSendingCaMessage] = useState(false);

  // Profile Privileges state
  const [verified, setVerified] = useState<boolean>(profile.verified);
  const [goldenBadgeEnabled, setGoldenBadgeEnabled] = useState<boolean>(
    profile.goldenBadgeEnabled !== false
  );
  const [subscriptionEnabled, setSubscriptionEnabled] = useState<boolean>(
    profile.subscriptionEnabled
  );
  const [subscriptionLabel, setSubscriptionLabel] = useState<string>(
    profile.subscriptionLabel || 'Prime Host VIP'
  );
  const [subscriptionMonthlyPrice, setSubscriptionMonthlyPrice] = useState<number>(
    profile.subscriptionMonthlyPrice >= 100 ? profile.subscriptionMonthlyPrice : 600
  );
  const [savingPrivileges, setSavingPrivileges] = useState(false);

  // Stealth Live state
  const [stealthCountryCode, setStealthCountryCode] = useState(
    effectiveRole.assignedCountry || 'IN'
  );
  const [stealthHostId, setStealthHostId] = useState('IN-MEEI01');
  const [stealthRoomId, setStealthRoomId] = useState('');
  const [stealthReason, setStealthReason] = useState('Silent live room policy compliance watch');
  const [stealthWarningText, setStealthWarningText] = useState(
    'SA Admin Warning: Please keep your live broadcast compliant with MEEi community guidelines.'
  );
  const [stealthWatchOpen, setStealthWatchOpen] = useState(false);
  const [auditLogs, setAuditLogs] = useState<
    Array<{ id: string; actor: string; scope: string; event: string; time: string }>
  >([
    {
      id: 'AUD-1',
      actor: isMainAdmin ? 'MAIN_ADMIN' : `CA_${effectiveRole.assignedCountry || 'IN'}`,
      scope: isMainAdmin ? 'GLOBAL' : effectiveRole.assignedCountry || 'IN',
      event: 'CONSOLE_READY',
      time: 'Now',
    },
  ]);

  // Virtual Gift Manager state (Main Admin only: Small & Big Gifts across all 4 categories)
  const [editingGiftId, setEditingGiftId] = useState<string | null>(null);
  const [draftGiftId, setDraftGiftId] = useState<string>(() => `vgift_${Date.now()}`);
  const [vgName, setVgName] = useState('');
  const [vgCategory, setVgCategory] = useState<VirtualGiftCategory>('Big Screen');
  const [vgGiftSize, setVgGiftSize] = useState<VirtualGiftSize>('big');
  const [vgDiamondPrice, setVgDiamondPrice] = useState<number>(299);
  const [vgBeansReward, setVgBeansReward] = useState<number>(150);
  const [vgDurationSec, setVgDurationSec] = useState<number>(6);
  const [vgSortOrder, setVgSortOrder] = useState<number>(10);
  const [vgIsActive, setVgIsActive] = useState<boolean>(true);
  const [vgThumbUrl, setVgThumbUrl] = useState<string>('');
  const [vgThumbPath, setVgThumbPath] = useState<string | undefined>(undefined);
  const [vgAnimUrl, setVgAnimUrl] = useState<string>('');
  const [vgAnimPath, setVgAnimPath] = useState<string | undefined>(undefined);
  const [vgAnimType, setVgAnimType] = useState<VirtualGiftAnimationType>('none');
  const [uploadingThumb, setUploadingThumb] = useState(false);
  const [uploadingAnim, setUploadingAnim] = useState(false);
  const [savingGift, setSavingGift] = useState(false);
  const [previewingGift, setPreviewingGift] = useState<VirtualGiftRecord | null>(null);
  const [vgInventoryFilter, setVgInventoryFilter] = useState<'All' | VirtualGiftCategory>('All');
  const [vgSizeFilter, setVgSizeFilter] = useState<'all' | VirtualGiftSize>('all');

  // Banner & Ads state + Admin Direct 9:16 App Opening Video / Poster Publisher
  const [bannerPresetKey, setBannerPresetKey] = useState<string>(
    adminBanner.presetKey || 'star_creator'
  );
  const [bannerTag, setBannerTag] = useState<string>(adminBanner.tag);
  const [bannerTitle, setBannerTitle] = useState<string>(adminBanner.title);
  const [bannerSchedule, setBannerSchedule] = useState<string>(adminBanner.scheduleText);
  const [bannerImageUrl, setBannerImageUrl] = useState<string>(
    adminBanner.imageUrl || DEFAULT_ADMIN_BANNER.imageUrl || ''
  );
  const [bannerActive, setBannerActive] = useState<boolean>(adminBanner.active);
  const [savingBanner, setSavingBanner] = useState(false);
  const [uploadingEventBanner, setUploadingEventBanner] = useState(false);

  const [directOpTitle, setDirectOpTitle] = useState('MEEi 9:16 App Opening Media');
  const [directOpSlot, setDirectOpSlot] = useState<number>(1);
  const [directOpMediaKind, setDirectOpMediaKind] = useState<'photo' | 'video'>('photo');
  const [directOpPreviewUrl, setDirectOpPreviewUrl] = useState(
    '/src/assets/images/creator_hero_banner_1796811089979.jpg'
  );
  const [directOpStoragePath, setDirectOpStoragePath] = useState<string | undefined>(undefined);
  const [directOpFileName, setDirectOpFileName] = useState('meei-opening-9x16.jpg');
  const [directOpBytes, setDirectOpBytes] = useState<number>(220000);
  const [directOpDurationSec, setDirectOpDurationSec] = useState<number>(0);
  const [uploadingDirectOp, setUploadingDirectOp] = useState(false);
  const [directOpScope, setDirectOpScope] = useState<OpeningAdScopeType>('global');
  const [directOpCountry, setDirectOpCountry] = useState('IN');
  const [directOpDestType, setDirectOpDestType] = useState<OpeningAdDestinationType>('profile');
  const [directOpWebsiteUrl, setDirectOpWebsiteUrl] = useState('https://meei.app');
  const [publishingDirectOp, setPublishingDirectOp] = useState(false);

  const [adminNotesById, setAdminNotesById] = useState<Record<string, string>>({});
  const [slotByOpeningId, setSlotByOpeningId] = useState<Record<string, number>>({});
  const [reviewingPromoId, setReviewingPromoId] = useState<string | null>(null);
  const [adFilter, setAdFilter] = useState<'ALL' | 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED'>(
    'PENDING_ADMIN_APPROVAL'
  );
  const [openingAdFilter, setOpeningAdFilter] = useState<'ALL' | 'PENDING_ADMIN_APPROVAL' | 'APPROVED' | 'REJECTED'>(
    'ALL'
  );
  const [reviewingOpeningId, setReviewingOpeningId] = useState<string | null>(null);

  // SVIP queue & direct 10-privilege grant controller
  const [reviewingSvipId, setReviewingSvipId] = useState<string | null>(null);
  const [svipGrantTargetId, setSvipGrantTargetId] = useState<string>('IN-MEEI01');
  const [svipGrantCountry, setSvipGrantCountry] = useState<string>('IN');
  const [svipGrantPrivilegeIds, setSvipGrantPrivilegeIds] = useState<string[]>(
    DEFAULT_ACTIVE_SVIP_IDS
  );
  const [savingSvipGrants, setSavingSvipGrants] = useState(false);

  // Wallet & Ban & Creator Center state
  const [walletCountryCode, setWalletCountryCode] = useState('IN');
  const [walletTargetId, setWalletTargetId] = useState('IN-MEEI01');
  const [walletAmount, setWalletAmount] = useState<number>(5000);
  const [walletNote, setWalletNote] = useState('SA Master monthly credit');
  const [banCountryCode, setBanCountryCode] = useState(effectiveRole.assignedCountry || 'IN');
  const [banTargetId, setBanTargetId] = useState('');
  const [banReason, setBanReason] = useState('Community policy enforcement');
  const [busyAction, setBusyAction] = useState(false);

  useEffect(() => {
    if (!open) return;
    const nextTab = normalizeTab(initialTab);
    if (
      isCountryAdmin &&
      (nextTab === 'gift_box' || nextTab === 'svip_queue')
    ) {
      setActiveTab('sa_hub');
    } else {
      setActiveTab(nextTab);
    }
    if (nextTab === 'gift_box' && initialGiftCategory) {
      setVgCategory(initialGiftCategory);
      setVgInventoryFilter(initialGiftCategory);
    }
    setAdminSubView('none');
  }, [open, initialTab, initialGiftCategory, isCountryAdmin]);

  useEffect(() => {
    if (effectiveRole.assignedCountry && isCountryAdmin) {
      setSelectedCountryCode(effectiveRole.assignedCountry);
      setStealthCountryCode(effectiveRole.assignedCountry);
      setBanCountryCode(effectiveRole.assignedCountry);
      setCaMessageCountry(effectiveRole.assignedCountry);
    }
  }, [effectiveRole.assignedCountry, isCountryAdmin]);

  useEffect(() => {
    setVerified(profile.verified);
    setGoldenBadgeEnabled(profile.goldenBadgeEnabled !== false);
    setSubscriptionEnabled(profile.subscriptionEnabled);
    setSubscriptionLabel(profile.subscriptionLabel || 'Prime Host VIP');
    setSubscriptionMonthlyPrice(
      profile.subscriptionMonthlyPrice >= 100 ? profile.subscriptionMonthlyPrice : 600
    );
  }, [profile]);

  useEffect(() => {
    setBannerPresetKey(adminBanner.presetKey || 'star_creator');
    setBannerTag(adminBanner.tag);
    setBannerTitle(adminBanner.title);
    setBannerSchedule(adminBanner.scheduleText);
    setBannerImageUrl(adminBanner.imageUrl || DEFAULT_ADMIN_BANNER.imageUrl || '');
    setBannerActive(adminBanner.active);
  }, [adminBanner]);

  useEffect(() => {
    const src = liveHouseMarquee || saMarquee;
    if (src) {
      setLiveMarqueeText(src.text);
      setLiveMarqueeScope(src.scopeCountry);
      setLiveMarqueeActive(src.active);
    }
  }, [liveHouseMarquee, saMarquee]);

  useEffect(() => {
    if (streamPopupMarquee) {
      setStreamMarqueeText(streamPopupMarquee.text);
      setStreamMarqueeScope(streamPopupMarquee.scopeCountry);
      setStreamMarqueeActive(streamPopupMarquee.active);
    }
  }, [streamPopupMarquee]);

  useEffect(() => {
    setCampaignRateInput(saPricing.campaignCostPer1kReachInr);
    setOpeningDailyRateInput(saPricing.openingAdBaseDailyInr);
  }, [saPricing]);

  const filteredCountries = useMemo(() => {
    const q = countrySearch.trim().toLowerCase();
    return WORLD_COUNTRIES.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.code.toLowerCase().includes(q)
    ).slice(0, 60);
  }, [countrySearch]);

  if (!open || !effectiveRole.hasAnyAdminAccess) return null;

  const isCountryPowerOn = (code: string) =>
    code === 'GLOBAL' || code === 'IN' || !disabledCountries.includes(code);

  const canActInScope = (scopeCode: string) => {
    if (isMainAdmin) return true;
    if (!isCountryAdmin || !effectiveRole.assignedCountry) return false;
    return (
      scopeCode.toUpperCase() === effectiveRole.assignedCountry.toUpperCase() &&
      isCountryPowerOn(effectiveRole.assignedCountry)
    );
  };

  const pushAudit = (event: string, scope = selectedCountryCode) => {
    setAuditLogs((prev) => [
      {
        id: `AUD-${Math.floor(100 + Math.random() * 899)}`,
        actor: isMainAdmin ? 'MAIN_ADMIN' : `CA_${effectiveRole.assignedCountry || 'IN'}`,
        scope,
        event,
        time: 'Just now',
      },
      ...prev.slice(0, 29),
    ]);
  };

  const handleSelectCountry = (code: string) => {
    if (isCountryAdmin && effectiveRole.assignedCountry) return;
    setSelectedCountryCode(code);
    if (code !== 'IN' && code !== 'GLOBAL') setPowerTargetCode(code);
    setRoleCountryCode(code);
    setStealthCountryCode(code);
    setWalletCountryCode(code);
    setBanCountryCode(code);
    if (code !== 'GLOBAL') setCaMessageCountry(code);
  };

  const requireAdminUser = (): User | null => {
    if (!authUser) {
      onShowToast(`Sign in with authorized Gmail (${ADMIN_EMAIL}) first`);
      return null;
    }
    return authUser;
  };

  const countryMatchesAd = (countries: string[]) => {
    if (isMainAdmin) return true;
    const assigned = (effectiveRole.assignedCountry || '').toUpperCase();
    const matchedName = WORLD_COUNTRIES.find((c) => c.code === assigned)?.name.toUpperCase();
    return countries.some((c) => {
      const cu = c.toUpperCase();
      return cu === assigned || (matchedName && cu === matchedName);
    });
  };

  const scopedBoostAds = allAdPromotions.filter((a) => countryMatchesAd(a.countries));
  const scopedOpeningAds = allOpeningAds.filter((a) => countryMatchesAd(a.countries));

  const pendingBoostCount = scopedBoostAds.filter(
    (ad) => ad.status === 'PENDING_ADMIN_APPROVAL'
  ).length;
  const pendingOpeningCount = scopedOpeningAds.filter(
    (ad) => ad.status === 'PENDING_ADMIN_APPROVAL'
  ).length;
  const pendingSvipCount = allSvipRequests.filter((r) => r.status === 'PENDING_ADMIN').length;
  const pendingPremiumCount = allPremiumApplications.filter(
    (p) => p.status === 'PENDING_ADMIN_APPROVAL'
  ).length;

  const filteredBoostAds =
    adFilter === 'ALL' ? scopedBoostAds : scopedBoostAds.filter((a) => a.status === adFilter);
  const filteredOpeningAds =
    openingAdFilter === 'ALL'
      ? scopedOpeningAds
      : scopedOpeningAds.filter((a) => a.status === openingAdFilter);

  const handleToggleCountryPower = async () => {
    if (!isMainAdmin) {
      onShowToast('Only Main Admin can toggle Country Admin power');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const nextEnabled = !isCountryPowerOn(powerTargetCode);
    setBusyAction(true);
    try {
      await toggleCountryPowerByAdmin(admin, powerTargetCode, nextEnabled);
      pushAudit(`COUNTRY_POWER_${nextEnabled ? 'ON' : 'OFF'}_${powerTargetCode}`, powerTargetCode);
      onShowToast(`${powerTargetCode} Admin power turned ${nextEnabled ? 'ON' : 'OFF'}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to toggle country power');
    } finally {
      setBusyAction(false);
    }
  };

  const handleAssignRole = async () => {
    if (!isMainAdmin) {
      onShowToast('Only Main Admin can assign Country Admins');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanUid = roleUserIdInput.trim();
    if (!cleanUid) {
      onShowToast('Select a user or paste User Auth UID first');
      return;
    }
    if (roleTypeInput === 'COUNTRY_ADMIN' && roleCountryCode === 'GLOBAL') {
      onShowToast('Country Admins must be scoped to a specific country (not GLOBAL).');
      return;
    }
    setBusyAction(true);
    try {
      await assignSaRoleByAdmin(admin, {
        userId: cleanUid,
        role: roleTypeInput,
        country: roleCountryCode,
      });
      pushAudit(`ASSIGNED_${roleTypeInput}_${cleanUid}`, roleCountryCode);
      setRoleUserIdInput('');
      onShowToast(`Assigned ${roleTypeInput} (${roleCountryCode}) to ${cleanUid}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Role assignment failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRevokeRole = async (role: SaRoleAssignmentRecord) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await deleteSaRoleByAdmin(admin, role.roleId);
      pushAudit(`REVOKED_${role.role}_${role.userId}`, role.country);
      onShowToast(`Revoked ${role.role} (${role.country})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to revoke role');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSavePricing = async () => {
    if (!isMainAdmin) {
      onShowToast('Only Main Admin can change ad pricing');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setSavingPricing(true);
    try {
      await saveSaPricingByAdmin(admin, {
        campaignCostPer1kReachInr: campaignRateInput,
        openingAdBaseDailyInr: openingDailyRateInput,
      });
      pushAudit(`PRICING_UPDATED_${campaignRateInput}_${openingDailyRateInput}`, 'GLOBAL');
      onShowToast('Campaign & Opening Ad pricing updated live!');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save pricing');
    } finally {
      setSavingPricing(false);
    }
  };

  const handlePublishLiveHouseMarquee = async () => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await saveLiveHouseMarqueeByAdmin(admin, {
        text: liveMarqueeText.trim() || DEFAULT_LIVE_HOUSE_MARQUEE.text,
        scopeCountry: liveMarqueeScope,
        active: liveMarqueeActive,
      });
      pushAudit(`LIVE_HOUSE_MARQUEE_${liveMarqueeActive ? 'LIVE' : 'PAUSED'}`, liveMarqueeScope);
      onShowToast(`Live House marquee updated (${liveMarqueeScope})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update Live House marquee');
    } finally {
      setBusyAction(false);
    }
  };

  const handlePublishStreamPopupMarquee = async () => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await saveStreamPopupMarqueeByAdmin(admin, {
        text: streamMarqueeText.trim() || DEFAULT_STREAM_POPUP_MARQUEE.text,
        scopeCountry: streamMarqueeScope,
        active: streamMarqueeActive,
      });
      pushAudit(`STREAM_POPUP_MARQUEE_${streamMarqueeActive ? 'LIVE' : 'PAUSED'}`, streamMarqueeScope);
      onShowToast(`Stream Pop-up marquee updated (${streamMarqueeScope})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update Stream Pop-up marquee');
    } finally {
      setBusyAction(false);
    }
  };

  const handleSendCountryAdminMsg = async (e: React.FormEvent) => {
    e.preventDefault();
    const admin = requireAdminUser();
    if (!admin) return;
    const targetCountry = isCountryAdmin
      ? effectiveRole.assignedCountry || 'IN'
      : caMessageCountry;
    if (!caMessageText.trim()) return;
    setSendingCaMessage(true);
    try {
      await sendCountryAdminMessage({
        senderUser: admin,
        countryCode: targetCountry,
        senderRole: isMainAdmin ? 'MAIN_ADMIN' : 'COUNTRY_ADMIN',
        text: caMessageText.trim(),
      });
      setCaMessageText('');
      onShowToast(
        isMainAdmin
          ? `Sent reply to ${targetCountry} Country Admin`
          : 'Message sent directly to Main Admin'
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setSendingCaMessage(false);
    }
  };

  const handleSavePrivileges = async () => {
    const admin = requireAdminUser();
    if (!admin) return;
    setSavingPrivileges(true);
    try {
      const next = {
        verified,
        goldenBadgeEnabled,
        subscriptionEnabled,
        subscriptionLabel: subscriptionLabel.trim() || 'Prime Host VIP',
        subscriptionMonthlyPrice: Math.max(1, Math.min(999, Number(subscriptionMonthlyPrice) || 600)),
      };
      await saveProfilePrivilegesByAdmin(admin, DEFAULT_PROFILE_PRIVILEGE_ID, next);
      onApplyPrivilegesLocally(next);
      pushAudit('UPDATED_PROFILE_PRIVILEGES', selectedCountryCode);
      onShowToast('Verify tick, Golden Shine badge & VIP pricing synced across MEEi');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save privileges');
    } finally {
      setSavingPrivileges(false);
    }
  };

  const handleSendStealthWarning = async () => {
    if (!canActInScope(stealthCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${stealthCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanHost = stealthHostId.trim();
    const cleanWarning = stealthWarningText.trim();
    if (!cleanHost || !cleanWarning) {
      onShowToast('Enter Host ID and Warning message');
      return;
    }
    setBusyAction(true);
    try {
      await applySaModerationByAdmin(admin, {
        targetId: cleanHost,
        countryCode: stealthCountryCode,
        banStatus: 'ACTIVE',
        warningText: cleanWarning,
      });
      pushAudit(`HOST_WARNING_POPUP_${cleanHost}`, stealthCountryCode);
      onShowToast(`Host-only Warning Pop-Up sent to ${cleanHost}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to dispatch warning');
    } finally {
      setBusyAction(false);
    }
  };

  const handleRoomPunishment = async (action: 'mute' | 'cut_live' | 'b_class_ban') => {
    if (!canActInScope(stealthCountryCode)) {
      onShowToast(`Country Admin power is OFF for ${stealthCountryCode}`);
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      if (action === 'b_class_ban') {
        await applySaModerationByAdmin(admin, {
          targetId: stealthHostId.trim() || 'IN-MEEI01',
          countryCode: stealthCountryCode,
          banStatus: 'B_CLASS_BAN',
          warningText: stealthReason || 'Live compliance violation',
        });
        pushAudit(`B_CLASS_BAN_${stealthHostId}`, stealthCountryCode);
        onShowToast(`B-Class ID Ban issued to ${stealthHostId}`);
      } else {
        const matchedRoom =
          publicLiveRooms.find((r) => r.roomId === stealthRoomId) ||
          publicLiveRooms.find((r) => r.status === 'live');
        if (matchedRoom) {
          await moderateLiveRoomByAdmin({
            adminUser: admin,
            roomId: matchedRoom.roomId,
            action,
            allowCountryAdmin: isCountryAdmin,
          });
        }
        pushAudit(
          action === 'mute' ? `ROOM_MUTED_${stealthHostId}` : `LIVE_CUT_${stealthHostId}`,
          stealthCountryCode
        );
        onShowToast(
          action === 'mute'
            ? `Room muted silently for ${stealthHostId}`
            : `Live stream cut immediately for ${stealthHostId}`
        );
      }
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Live moderation failed');
    } finally {
      setBusyAction(false);
    }
  };

  const resetVirtualGiftForm = () => {
    setEditingGiftId(null);
    setDraftGiftId(`vgift_${Date.now()}`);
    setVgName('');
    setVgGiftSize('big');
    setVgDiamondPrice(299);
    setVgBeansReward(150);
    setVgDurationSec(6);
    setVgSortOrder(10);
    setVgIsActive(true);
    setVgThumbUrl('');
    setVgThumbPath(undefined);
    setVgAnimUrl('');
    setVgAnimPath(undefined);
    setVgAnimType('none');
  };

  const extractVideoFrameFile = (videoFile: File): Promise<File | null> =>
    new Promise((resolve) => {
      try {
        const video = document.createElement('video');
        const url = URL.createObjectURL(videoFile);
        video.muted = true;
        video.playsInline = true;
        video.preload = 'metadata';
        video.src = url;
        const cleanup = () => {
          URL.revokeObjectURL(url);
        };
        const timer = window.setTimeout(() => {
          cleanup();
          resolve(null);
        }, 5000);
        video.onloadeddata = () => {
          try {
            const seekTime = Number.isFinite(video.duration) && video.duration > 0.6 ? 0.4 : 0;
            video.currentTime = seekTime;
          } catch {
            // Fall through to capture immediate frame
          }
        };
        video.onseeked = () => {
          window.clearTimeout(timer);
          try {
            const w = Math.min(360, video.videoWidth || 320);
            const h = Math.max(180, Math.round((w * (video.videoHeight || 320)) / (video.videoWidth || 320)));
            const canvas = document.createElement('canvas');
            canvas.width = w;
            canvas.height = h;
            const ctx = canvas.getContext('2d');
            if (!ctx) {
              cleanup();
              resolve(null);
              return;
            }
            ctx.drawImage(video, 0, 0, w, h);
            canvas.toBlob(
              (blob) => {
                cleanup();
                if (!blob) {
                  resolve(null);
                  return;
                }
                resolve(new File([blob], `thumb_${Date.now()}.png`, { type: 'image/png' }));
              },
              'image/png',
              0.9
            );
          } catch {
            cleanup();
            resolve(null);
          }
        };
        video.onerror = () => {
          window.clearTimeout(timer);
          cleanup();
          resolve(null);
        };
      } catch {
        resolve(null);
      }
    });

  const handleUploadGiftThumbnail = async (file: File) => {
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) {
      onShowToast('Only Main Admin can upload virtual gift assets.');
      return;
    }
    const lower = file.name.toLowerCase();
    const isAllowed =
      lower.endsWith('.png') ||
      lower.endsWith('.webp') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.gif') ||
      lower.endsWith('.svg');
    if (!isAllowed) {
      onShowToast('Thumbnail must be PNG, WebP, JPG, GIF, or SVG.');
      return;
    }
    setUploadingThumb(true);
    try {
      const targetId = editingGiftId || draftGiftId;
      const res = await uploadVirtualGiftAsset({
        adminUser: admin,
        giftId: targetId,
        slot: 'thumbnail',
        file,
      });
      setVgThumbUrl(res.downloadUrl);
      setVgThumbPath(res.storagePath);
      onShowToast('Gift icon uploaded to Cloud Storage!');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Thumbnail upload failed');
    } finally {
      setUploadingThumb(false);
    }
  };

  const handleUploadGiftAnimation = async (file: File) => {
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) {
      onShowToast('Only Main Admin can upload gift files.');
      return;
    }
    const lower = file.name.toLowerCase();
    let detectedType: VirtualGiftAnimationType = 'none';
    if (lower.endsWith('.json')) detectedType = 'lottie';
    else if (lower.endsWith('.mp4') || lower.endsWith('.webm') || lower.endsWith('.mov'))
      detectedType = 'mp4';
    else if (lower.endsWith('.gif')) detectedType = 'gif';
    else if (
      lower.endsWith('.webp') ||
      lower.endsWith('.png') ||
      lower.endsWith('.jpg') ||
      lower.endsWith('.jpeg') ||
      lower.endsWith('.svg')
    )
      detectedType = 'webp';
    else {
      onShowToast('Supported files: MP4, WebM, MOV, GIF, WebP, PNG, JPG, SVG, or Lottie JSON.');
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      onShowToast('Gift file must be 25 MB or smaller.');
      return;
    }
    setUploadingAnim(true);
    try {
      const targetId = editingGiftId || draftGiftId;
      const res = await uploadVirtualGiftAsset({
        adminUser: admin,
        giftId: targetId,
        slot: 'animation',
        file,
      });
      setVgAnimUrl(res.downloadUrl);
      setVgAnimPath(res.storagePath);
      setVgAnimType(detectedType);

      // Auto-populate thumbnail if none uploaded yet so single-file upload works cleanly
      if (!vgThumbUrl.trim()) {
        if (detectedType === 'mp4') {
          const frameFile = await extractVideoFrameFile(file);
          if (frameFile) {
            const thumbRes = await uploadVirtualGiftAsset({
              adminUser: admin,
              giftId: targetId,
              slot: 'thumbnail',
              file: frameFile,
            });
            setVgThumbUrl(thumbRes.downloadUrl);
            setVgThumbPath(thumbRes.storagePath);
          } else {
            setVgThumbUrl(
              'data:image/svg+xml;utf8,' +
                encodeURIComponent(
                  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2A1842"/><polygon points="24,18 48,32 24,46" fill="#F6C945"/></svg>'
                )
            );
          }
        } else if (detectedType === 'gif' || detectedType === 'webp') {
          setVgThumbUrl(res.downloadUrl);
          setVgThumbPath(res.storagePath);
        }
      }

      if (!vgName.trim()) {
        const baseName = file.name.replace(/\.[^/.]+$/, '').replace(/[_-]+/g, ' ').slice(0, 40);
        if (baseName) setVgName(baseName);
      }

      onShowToast(`Uploaded ${detectedType.toUpperCase()} gift asset!`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Gift asset upload failed');
    } finally {
      setUploadingAnim(false);
    }
  };

  const handleSaveVirtualGift = async (e: React.FormEvent) => {
    e.preventDefault();
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) {
      onShowToast('Only Main Admin can manage Virtual Gifts.');
      return;
    }
    const cleanName = vgName.trim();
    if (!cleanName) {
      onShowToast('Enter a gift name.');
      return;
    }
    const resolvedThumb = vgThumbUrl.trim() || vgAnimUrl.trim();
    if (!resolvedThumb) {
      onShowToast('Upload a Gift Media file (.mp4 / .gif / .png / .webp / .json) or thumbnail.');
      return;
    }
    setSavingGift(true);
    try {
      await saveVirtualGiftByAdmin(admin, {
        giftId: editingGiftId || draftGiftId,
        name: cleanName,
        category: vgCategory,
        giftSize: vgGiftSize,
        diamondPrice: Math.max(0, Number(vgDiamondPrice) || 0),
        beansReward: Math.max(0, Number(vgBeansReward) || 0),
        thumbnailUrl: resolvedThumb,
        thumbnailPath: vgThumbPath,
        animationUrl: vgAnimUrl.trim() || undefined,
        animationPath: vgAnimPath,
        animationType: vgAnimUrl.trim() ? vgAnimType : 'none',
        durationSeconds: Math.max(2, Math.min(20, Number(vgDurationSec) || 5)),
        isActive: vgIsActive,
        sortOrder: Math.max(0, Number(vgSortOrder) || 10),
      });
      pushAudit(
        `VIRTUAL_GIFT_${vgGiftSize.toUpperCase()}_${editingGiftId ? 'UPDATED' : 'CREATED'}_${cleanName}`,
        'GLOBAL'
      );
      onShowToast(
        editingGiftId
          ? `Updated "${cleanName}" (${vgGiftSize === 'small' ? 'Small Gift' : 'Big Gift'})!`
          : `Added "${cleanName}" (${vgGiftSize === 'small' ? 'Small Gift' : 'Big Gift'}) to Live Gift Boxes!`
      );
      resetVirtualGiftForm();
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to save virtual gift');
    } finally {
      setSavingGift(false);
    }
  };

  const handleEditVirtualGift = (gift: VirtualGiftRecord) => {
    setEditingGiftId(gift.giftId);
    setDraftGiftId(gift.giftId);
    setVgName(gift.name);
    setVgCategory(gift.category);
    setVgGiftSize(gift.giftSize || 'big');
    setVgDiamondPrice(gift.diamondPrice);
    setVgBeansReward(gift.beansReward);
    setVgDurationSec(gift.durationSeconds);
    setVgSortOrder(gift.sortOrder);
    setVgIsActive(gift.isActive);
    setVgThumbUrl(gift.thumbnailUrl);
    setVgThumbPath(gift.thumbnailPath);
    setVgAnimUrl(gift.animationUrl || '');
    setVgAnimPath(gift.animationPath);
    setVgAnimType(gift.animationType);
  };

  const handleToggleVirtualGift = async (gift: VirtualGiftRecord) => {
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) return;
    try {
      await toggleVirtualGiftActiveByAdmin(admin, gift);
      onShowToast(`${gift.name} is now ${gift.isActive ? 'Hidden' : 'Active'} in Gift Boxes`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleDeleteVirtualGift = async (gift: VirtualGiftRecord) => {
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) return;
    try {
      await deleteVirtualGiftByAdmin(admin, gift);
      if (editingGiftId === gift.giftId) {
        resetVirtualGiftForm();
      }
      pushAudit(`VIRTUAL_GIFT_DELETED_${gift.name}`, 'GLOBAL');
      onShowToast(`Permanently deleted "${gift.name}" from Firestore & Storage`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleReviewOpeningAd = async (
    ad: OpeningAdRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    if (!isMainAdmin && !countryMatchesAd(ad.countries)) {
      onShowToast('Scoped Country Admin can only review Opening Ads targeting their country.');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingOpeningId(ad.adId);
    const chosenSlot = slotByOpeningId[ad.adId] || ad.slotNumber || 1;
    try {
      await reviewOpeningAdByAdmin({
        adminUser: admin,
        ad,
        decision,
        slotNumber: chosenSlot,
        adminNote: adminNotesById[ad.adId] || '',
        allowCountryAdmin: isCountryAdmin,
      });
      pushAudit(`OPENING_AD_${decision}_SLOT_${chosenSlot}_${ad.adId}`, ad.scopeType === 'global' ? 'GLOBAL' : 'IN');
      onShowToast(
        decision === 'APPROVED'
          ? `Approved Opening Ad "${ad.title}" into Slot #${chosenSlot}`
          : `Rejected Opening Ad "${ad.title}"`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Opening ad review failed');
    } finally {
      setReviewingOpeningId(null);
    }
  };

  const handleUploadDirectOpeningFile = async (f: File) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    if (f.size > 30 * 1024 * 1024) {
      onShowToast('9:16 Opening Video / Poster must be ≤ 30 MB');
      return;
    }
    const isVideo = f.type.startsWith('video/') || /\.(mp4|webm|mov)$/i.test(f.name);
    setUploadingDirectOp(true);
    try {
      let measuredSec = 0;
      if (isVideo) {
        measuredSec = await new Promise<number>((resolve) => {
          const v = document.createElement('video');
          const u = URL.createObjectURL(f);
          v.preload = 'metadata';
          v.src = u;
          v.onloadedmetadata = () => {
            const d = Number.isFinite(v.duration) ? Math.min(30, Math.round(v.duration)) : 10;
            URL.revokeObjectURL(u);
            resolve(d);
          };
          v.onerror = () => {
            URL.revokeObjectURL(u);
            resolve(10);
          };
        });
      }
      const adDraftId = `opad_admin_slot_${directOpSlot}_${Date.now()}`;
      const uploaded = await uploadOpeningBannerAsset({
        adminUser: admin,
        adId: adDraftId,
        file: f,
      });
      setDirectOpMediaKind(isVideo ? 'video' : 'photo');
      setDirectOpPreviewUrl(uploaded.downloadUrl);
      setDirectOpStoragePath(uploaded.storagePath);
      setDirectOpFileName(f.name);
      setDirectOpBytes(f.size);
      setDirectOpDurationSec(measuredSec);
      onShowToast(
        isVideo
          ? '9:16 Opening Video uploaded to Cloud Storage! Tap Publish to go live.'
          : '9:16 Opening Poster uploaded to Cloud Storage! Tap Publish to go live.'
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : '9:16 upload failed');
    } finally {
      setUploadingDirectOp(false);
    }
  };

  const handlePublishDirectOpeningAd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    if (directOpDestType === 'website' && !isValidHttpsUrl(directOpWebsiteUrl)) {
      onShowToast('Enter a valid https:// website URL for Website Link.');
      return;
    }
    if (!directOpPreviewUrl.trim()) {
      onShowToast('Upload a 9:16 video or poster image first.');
      return;
    }
    setPublishingDirectOp(true);
    try {
      await publishAdminDirectOpeningAd({
        adminUser: admin,
        title: directOpTitle.trim() || 'MEEi 9:16 Opening Spotlight',
        mediaKind: directOpMediaKind,
        mediaFileName: directOpFileName,
        mediaSizeBytes: directOpBytes,
        mediaDurationSec: directOpDurationSec,
        mediaKey: `admin_slot_${directOpSlot}_${Date.now()}`,
        mediaUrl: directOpPreviewUrl.trim(),
        mediaStoragePath: directOpStoragePath,
        previewDataUrl: directOpMediaKind === 'photo' ? directOpPreviewUrl.trim() : undefined,
        scopeType: directOpScope,
        countries:
          directOpScope === 'global'
            ? ['GLOBAL']
            : [directOpCountry || 'IN'],
        slotNumber: directOpSlot,
        destinationType: directOpDestType,
        targetProfileUid: admin.uid,
        targetWebsiteUrl: directOpDestType === 'website' ? directOpWebsiteUrl.trim() : undefined,
        isActive: true,
      });
      pushAudit(`DIRECT_OPENING_SLOT_${directOpSlot}`, directOpScope === 'global' ? 'GLOBAL' : directOpCountry);
      onShowToast(`Published 9:16 Opening ${directOpMediaKind === 'video' ? 'Video' : 'Poster'} to Slot #${directOpSlot}!`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Direct banner publish failed');
    } finally {
      setPublishingDirectOp(false);
    }
  };

  const handleToggleOpeningAdActive = async (ad: OpeningAdRecord) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    try {
      await toggleOpeningAdActiveByAdmin(admin, ad);
      onShowToast(
        ad.isActive === false
          ? `Enabled 9:16 Opening "${ad.title}"`
          : `Paused 9:16 Opening "${ad.title}"`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Toggle failed');
    }
  };

  const handleDeleteOpeningAd = async (ad: OpeningAdRecord) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    try {
      await deleteOpeningAdByAdmin(admin, ad.adId, ad.mediaStoragePath);
      onShowToast(`Deleted Opening Media "${ad.title}"`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const handleReviewAd = async (
    promo: AdPromotionRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    if (!isMainAdmin && !countryMatchesAd(promo.countries)) {
      onShowToast('Country Admin can only review ads inside their assigned country.');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingPromoId(promo.promoId);
    try {
      await reviewAdPromotionByAdmin({
        adminUser: admin,
        promo,
        decision,
        adminNote: adminNotesById[promo.promoId] || '',
        allowCountryAdmin: isCountryAdmin,
      });
      onShowToast(
        decision === 'APPROVED'
          ? `Approved ad "${promo.postTitle}"`
          : `Rejected ad "${promo.postTitle}"`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Review update failed');
    } finally {
      setReviewingPromoId(null);
    }
  };

  const handleUploadEventBannerImage = async (file: File) => {
    const admin = requireAdminUser();
    if (!admin || !isMainAdmin) {
      onShowToast('Only Main Admin can upload the Live Event Banner.');
      return;
    }
    if (!file.type.startsWith('image/')) {
      onShowToast('Please select a JPG, PNG, or WebP banner image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      onShowToast('Banner image must be 5 MB or smaller.');
      return;
    }
    setUploadingEventBanner(true);
    try {
      const res = await uploadLiveEventBannerImage(admin, file);
      setBannerPresetKey('custom');
      setBannerImageUrl(res.downloadUrl);
      onShowToast('Live Event Banner uploaded! Tap Publish Banner Live to apply.');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Banner image upload failed');
    } finally {
      setUploadingEventBanner(false);
    }
  };

  const handleSaveBanner = async () => {
    const admin = requireAdminUser();
    if (!admin) return;
    setSavingBanner(true);
    try {
      await saveAdminBannerByAdmin(admin, {
        presetKey: bannerPresetKey,
        tag: bannerTag,
        title: bannerTitle,
        scheduleText: bannerSchedule,
        imageUrl: bannerImageUrl,
        active: bannerActive,
      });
      onShowToast('MEEi Live Golden Event Banner published live!');
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Unable to update banner');
    } finally {
      setSavingBanner(false);
    }
  };

  const handleReviewSvip = async (
    req: SvipActionRequestRecord,
    decision: 'APPROVED' | 'REJECTED_REFUNDED'
  ) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    setReviewingSvipId(req.reqId);
    try {
      await reviewSvipActionRequestByAdmin({
        adminUser: admin,
        req,
        decision,
        adminNote: adminNotesById[req.reqId] || '',
      });
      pushAudit(`SVIP_${decision}_${req.reqId}`, req.countryCode);
      onShowToast(
        decision === 'APPROVED'
          ? `Approved SVIP request (${req.actionTitle})`
          : `Rejected & refunded +${req.pointsSpent.toLocaleString()} PTS`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'SVIP review failed');
    } finally {
      setReviewingSvipId(null);
    }
  };

  const handleSaveSvipGrants = async () => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    if (!svipGrantTargetId.trim()) {
      onShowToast('Enter a target User ID or select a user first');
      return;
    }
    setSavingSvipGrants(true);
    try {
      await saveSvipGrantsByAdmin(admin, {
        targetId: svipGrantTargetId.trim(),
        countryCode: svipGrantCountry,
        enabledPrivilegeIds: svipGrantPrivilegeIds,
      });
      pushAudit(`SVIP_GRANTS_${svipGrantTargetId}`, svipGrantCountry);
      onShowToast(
        `Saved ${svipGrantPrivilegeIds.length} SVIP privileges for ${svipGrantTargetId}`
      );
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Failed to sync SVIP privileges');
    } finally {
      setSavingSvipGrants(false);
    }
  };

  const handleIssueCredit = async (kind: SaWalletCreditRecord['creditKind']) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanTarget = walletTargetId.trim();
    if (!cleanTarget || walletAmount <= 0) {
      onShowToast('Enter valid User ID and positive credit amount');
      return;
    }
    setBusyAction(true);
    try {
      await issueSaWalletCreditByAdmin(admin, {
        targetUserId: cleanTarget,
        countryCode: walletCountryCode,
        creditKind: kind,
        amount: walletAmount,
        note: walletNote,
      });
      pushAudit(`CREDIT_${kind}_${walletAmount}_${cleanTarget}`, walletCountryCode);
      onShowToast(`Credited ${walletAmount.toLocaleString()} ${kind} → ${cleanTarget}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Credit failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleApplyBan = async (
    banStatus: 'ACTIVE' | 'A_CLASS_BAN' | 'B_CLASS_BAN' | 'GLOBAL_BAN',
    label: string
  ) => {
    const effectiveBanCountry = isCountryAdmin
      ? effectiveRole.assignedCountry || 'IN'
      : banCountryCode;
    if (!canActInScope(effectiveBanCountry)) {
      onShowToast(`Country Admin power is OFF for ${effectiveBanCountry}`);
      return;
    }
    if (isCountryAdmin && banStatus === 'GLOBAL_BAN') {
      onShowToast('Only Main Admin can issue a Global Ban.');
      return;
    }
    const admin = requireAdminUser();
    if (!admin) return;
    const cleanId = banTargetId.trim();
    if (!cleanId) {
      onShowToast('Enter Target User ID first');
      return;
    }
    setBusyAction(true);
    try {
      await applySaModerationByAdmin(admin, {
        targetId: cleanId,
        countryCode: effectiveBanCountry,
        banStatus,
        warningText: banReason,
        allowCountryAdmin: isCountryAdmin,
      });
      pushAudit(`${label}_${cleanId}`, effectiveBanCountry);
      onShowToast(`${label} applied to ${cleanId} (${effectiveBanCountry})`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Moderation failed');
    } finally {
      setBusyAction(false);
    }
  };

  const handleReviewPremiumApp = async (
    app: PremiumApplicationRecord,
    decision: 'APPROVED' | 'REJECTED'
  ) => {
    if (!isMainAdmin) return;
    const admin = requireAdminUser();
    if (!admin) return;
    setBusyAction(true);
    try {
      await reviewPremiumApplicationByAdmin({
        adminUser: admin,
        appId: app.id,
        status: decision,
      });
      pushAudit(`PREMIUM_APP_${decision}_${app.applicantUid}`, 'IN');
      onShowToast(`Premium Creator application ${decision.toLowerCase()} for ${app.creatorName}`);
    } catch (err) {
      onShowToast(err instanceof Error ? err.message : 'Application review failed');
    } finally {
      setBusyAction(false);
    }
  };

  const totalPendingAds = pendingBoostCount + pendingOpeningCount;
  const resolvedThemeKey = resolveMeeiThemeKey(themeKey);
  const visibleCaMessages = isCountryAdmin
    ? countryAdminMessages.filter(
        (m) =>
          m.countryCode.toUpperCase() === (effectiveRole.assignedCountry || '').toUpperCase()
      )
    : countryAdminMessages.filter(
        (m) => m.countryCode.toUpperCase() === caMessageCountry.toUpperCase()
      );

  const adminTabs = isMainAdmin
    ? ([
        { id: 'sa_hub', label: 'Main Admin Hub', icon: ShieldCheck, badge: countryAdminMessages.length },
        { id: 'stealth_live', label: 'Stealth Live', icon: EyeOff, badge: publicLiveRooms.filter((r) => r.status === 'live').length },
        { id: 'gift_box', label: 'Gift Box', icon: Gift, badge: virtualGifts.length },
        { id: 'ads_banners', label: 'Ads & Banners', icon: Megaphone, badge: totalPendingAds },
        { id: 'svip_queue', label: 'SVIP Privileges', icon: Crown, badge: pendingSvipCount },
        { id: 'wallet_center', label: 'Wallet & Bans', icon: Wallet, badge: pendingPremiumCount },
      ] as const)
    : ([
        { id: 'sa_hub', label: 'Country Hub & Chat', icon: MessageSquare, badge: visibleCaMessages.length },
        { id: 'ads_banners', label: `${effectiveRole.assignedCountry || 'IN'} Ads`, icon: Megaphone, badge: totalPendingAds },
        { id: 'stealth_live', label: 'Country Live', icon: EyeOff, badge: 0 },
        { id: 'wallet_center', label: 'ID Moderation', icon: Ban, badge: 0 },
      ] as const);

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md flex items-center justify-center p-2.5 sm:p-5 pt-[max(0.625rem,env(safe-area-inset-top))] pb-[max(0.625rem,env(safe-area-inset-bottom))]"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[calc(100dvh-1.25rem-env(safe-area-inset-top)-env(safe-area-inset-bottom))] sm:max-h-[92dvh] flex flex-col rounded-3xl border border-amber-400/40 bg-[#120d0a] text-[#fff6eb] shadow-2xl overflow-hidden">
        {/* Master SA Header */}
        <div className="px-4 sm:px-5 py-3.5 border-b border-amber-400/20 bg-gradient-to-r from-[#26180d] via-[#170f0a] to-[#120d0a] space-y-2.5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-200 via-amber-400 to-amber-600 text-stone-950 flex items-center justify-center shadow-lg shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-sm sm:text-base font-extrabold tracking-tight truncate">
                    {isMainAdmin
                      ? 'MEEi Main Admin · Single Master Console'
                      : `Country Admin · ${effectiveRole.assignedCountry || 'IN'}`}
                  </h2>
                  <span className="px-2 py-0.5 rounded-full golden-shine-btn text-[9.5px] font-extrabold whitespace-nowrap">
                    {isMainAdmin
                      ? 'MAIN ADMIN LOCK'
                      : `SCOPED (${effectiveRole.assignedCountry || 'IN'})`}
                  </span>
                </div>
                <p className="text-[11px] text-amber-100/65 truncate">
                  {authUser?.email || ADMIN_EMAIL} ·{' '}
                  {isMainAdmin
                    ? 'Full Pricing, Opening Slots 1–4, SVIP & 196 Countries'
                    : `Scoped moderation & ad review for ${effectiveRole.assignedCountry || 'IN'} only`}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0 flex-wrap justify-end">
              {isMainAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    void downloadCompleteSourceZip(onShowToast);
                  }}
                  className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-amber-400/40 text-amber-200 text-[11px] font-extrabold flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Source ZIP</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Admin Panel"
                className="w-9 h-9 rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Searchable 196 Countries + GLOBAL Strip (Main Admin only) */}
          {isMainAdmin && (
            <div className="space-y-1.5">
              <input
                type="text"
                value={countrySearch}
                onChange={(e) => setCountrySearch(e.target.value)}
                placeholder="Search all 196 countries or GLOBAL..."
                className="w-full rounded-xl bg-black/45 border border-white/15 px-3 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
              />
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
                {filteredCountries.map((c) => {
                  const active = c.code === selectedCountryCode;
                  return (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => handleSelectCountry(c.code)}
                      className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold shrink-0 cursor-pointer transition ${
                        active
                          ? 'golden-shine-btn'
                          : 'bg-black/45 border border-white/10 text-amber-100/80 hover:border-amber-400/40'
                      }`}
                    >
                      {c.code} · {c.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="px-4 sm:px-5 py-2 border-b border-white/10 bg-black/35 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {adminTabs.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-[11px] font-bold whitespace-nowrap transition-colors min-h-[36px] cursor-pointer ${
                  active
                    ? 'golden-shine-btn shadow'
                    : 'bg-white/5 text-amber-100/80 hover:bg-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.badge > 0 && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full text-[9.5px] font-extrabold tabular-nums ${
                      active ? 'bg-[#120B07] text-[#F6D365]' : 'bg-rose-500 text-white'
                    }`}
                  >
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Main Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {isMainAdmin && adminSubView === 'jobs_admin' ? (
            <MeeiJobsPage
              theme={THEME_PRESETS.espresso}
              user={authUser}
              profileName={profile.name}
              isMainAdmin={true}
              initialAdminMode={true}
              publishedJobs={allAdminJobs.filter((j) => j.published)}
              allAdminJobs={allAdminJobs}
              userApplications={[]}
              allAdminApplications={allAdminJobApplications}
              onBack={() => setAdminSubView('none')}
              onShowToast={onShowToast}
            />
          ) : isMainAdmin && adminSubView === 'policies_admin' ? (
            <MeeiPoliciesPage
              theme={THEME_PRESETS.espresso}
              user={authUser}
              profileName={profile.name}
              isMainAdmin={true}
              policies={legalPolicies}
              grievanceTickets={grievanceTickets}
              onBack={() => setAdminSubView('none')}
              onShowToast={onShowToast}
            />
          ) : (
            <>
          {activeTab === 'sa_hub' && (
            <div className="space-y-4">

              {/* MAIN ADMIN EXCLUSIVE CONTROLS */}
              {isMainAdmin && (
                <>
                  {/* Main Admin Operations: MEEi Jobs & Resumes + Legal Policies & Grievances */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => setAdminSubView('jobs_admin')}
                      className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] hover:border-amber-300 text-left space-y-1.5 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          <Briefcase className="w-4 h-4 text-amber-300" />
                          <span>MEEi Jobs &amp; Resumes</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-200 text-[10px] font-bold">
                          {allAdminJobApplications.length} Applicants
                        </span>
                      </div>
                      <p className="text-[11px] text-white/65">
                        Create/publish job openings ({allAdminJobs.length} total), update applicant stages, and download private PDF resumes.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setAdminSubView('policies_admin')}
                      className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] hover:border-amber-300 text-left space-y-1.5 transition cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          <Scale className="w-4 h-4 text-amber-300" />
                          <span>Legal Policies &amp; Grievances</span>
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-200 text-[10px] font-bold">
                          {grievanceTickets.filter((t) => t.status === 'OPEN').length} Open
                        </span>
                      </div>
                      <p className="text-[11px] text-white/65">
                        Edit live Terms &amp; Privacy sections and resolve Section 10 Grievance Officer tickets.
                      </p>
                    </button>
                  </div>

                  {/* Main Admin Pricing Control (Campaign Ads & Opening Ads) */}
                  <div className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                          <DollarSign className="w-4 h-4 text-amber-300" />
                          <span>Main Admin Pricing Control (Live Reach &amp; Opening Ads)</span>
                        </h3>
                        <p className="text-[11px] text-white/60 mt-0.5">
                          Updates live pricing inside user Campaign Ad Boost &amp; App Opening Ad screens (+18% GST auto-calculated).
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="p-3 rounded-xl bg-black/45 border border-white/10 space-y-1">
                        <label className="block text-[11px] font-bold text-amber-200">
                          Campaign Boost Rate (₹ per 1,000 Reach)
                        </label>
                        <input
                          type="number"
                          min={5}
                          max={50000}
                          value={campaignRateInput}
                          onChange={(e) => setCampaignRateInput(Math.max(1, Number(e.target.value) || 45))}
                          className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white font-bold tabular-nums outline-none focus:border-amber-400"
                        />
                        <p className="text-[10px] text-white/50">
                          Default ₹45 / 1K reach · Higher reach auto-scales user payable price
                        </p>
                      </div>

                      <div className="p-3 rounded-xl bg-black/45 border border-white/10 space-y-1">
                        <label className="block text-[11px] font-bold text-amber-200">
                          App Opening Ad Base Daily Rate (₹ / Day)
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={500000}
                          value={openingDailyRateInput}
                          onChange={(e) =>
                            setOpeningDailyRateInput(Math.max(10, Number(e.target.value) || 799))
                          }
                          className="w-full rounded-xl bg-black/60 border border-white/15 px-3 py-2 text-xs text-white font-bold tabular-nums outline-none focus:border-amber-400"
                        />
                        <p className="text-[10px] text-white/50">
                          Default ₹799/day · Scaled by geo scope &amp; video duration + 18% GST
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingPricing}
                        onClick={handleSavePricing}
                        className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                      >
                        {savingPricing ? 'Updating Rates...' : 'Save Ad Pricing Live'}
                      </button>
                    </div>
                  </div>

                  {/* Country Power ON/OFF + Role Assignment */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          Country Admin Power ON / OFF
                        </h3>
                        <Power className="w-4 h-4 text-amber-300" />
                      </div>
                      <p className="text-[11px] text-white/60">
                        Main Admin can enable or pause Country Admin authority for any of the 196 countries.
                      </p>
                      <div className="flex gap-2">
                        <select
                          value={powerTargetCode}
                          onChange={(e) => setPowerTargetCode(e.target.value)}
                          className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          {WORLD_COUNTRIES.filter((c) => c.code !== 'IN' && c.code !== 'GLOBAL').map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.name} ({isCountryPowerOn(c.code) ? 'ON' : 'OFF'})
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handleToggleCountryPower}
                          className={`px-3.5 py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                            isCountryPowerOn(powerTargetCode)
                              ? 'golden-shine-btn'
                              : 'bg-rose-950/70 border border-rose-400/50 text-rose-200'
                          }`}
                        >
                          {isCountryPowerOn(powerTargetCode) ? 'Turn OFF' : 'Turn ON'}
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                          Assign Country Admin (Auth UID)
                        </h3>
                        <UserPlus className="w-4 h-4 text-amber-300" />
                      </div>
                      {chatDirectory.length > 0 && (
                        <select
                          value=""
                          onChange={(e) => {
                            if (e.target.value) setRoleUserIdInput(e.target.value);
                          }}
                          className="w-full rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-[11px] text-amber-200 outline-none"
                        >
                          <option value="">Quick Pick Signed-In User UID...</option>
                          {chatDirectory.map((u) => (
                            <option key={u.uid} value={u.uid}>
                              {u.displayName} ({u.uid.slice(0, 10)}...)
                            </option>
                          ))}
                        </select>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={roleUserIdInput}
                          onChange={(e) => setRoleUserIdInput(e.target.value)}
                          placeholder="Firebase Auth UID"
                          className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        />
                        <select
                          value={roleTypeInput}
                          onChange={(e) =>
                            setRoleTypeInput(e.target.value as SaRoleAssignmentRecord['role'])
                          }
                          className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          <option value="COUNTRY_ADMIN">Country Admin</option>
                          <option value="SALARY_ADMIN">Salary Approver</option>
                          <option value="BAN_MODERATOR">ID Ban Moderator</option>
                          <option value="BANNER_REVIEWER">Banner Reviewer</option>
                        </select>
                      </div>
                      <div className="flex gap-2">
                        <select
                          value={roleCountryCode}
                          onChange={(e) => setRoleCountryCode(e.target.value)}
                          className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          {WORLD_COUNTRIES.filter((c) => c.code !== 'GLOBAL').map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handleAssignRole}
                          className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                        >
                          Assign
                        </button>
                      </div>
                      {saRoles.length > 0 && (
                        <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar">
                          {saRoles.slice(0, 8).map((r) => (
                            <div
                              key={r.roleId}
                              className="flex items-center justify-between gap-2 text-[10.5px] bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/10"
                            >
                              <span className="font-bold truncate">
                                {r.userId} · {r.role}
                              </span>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span className="text-amber-300 font-extrabold">{r.country}</span>
                                <button
                                  type="button"
                                  onClick={() => handleRevokeRole(r)}
                                  title="Revoke Role"
                                  className="p-1 rounded bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Dual Independent Marquees: Live House ONLY & Live Broadcast Pop-up ONLY */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    <div className="p-4 rounded-2xl border border-amber-400/30 bg-[#1b130d] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                            <Radio className="w-4 h-4 text-amber-300" />
                            <span>Live House Marquee ONLY</span>
                          </h3>
                          <p className="text-[10.5px] text-white/60 mt-0.5">
                            Displays strictly inside the MEEi Live House page.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={liveMarqueeActive}
                            onChange={(e) => setLiveMarqueeActive(e.target.checked)}
                            className="w-4 h-4 accent-amber-400"
                          />
                          <span>On</span>
                        </label>
                      </div>
                      <div className="rounded-xl bg-black/60 border border-amber-400/35 px-3 py-1.5 overflow-hidden whitespace-nowrap">
                        <span className="meei-marquee-medium text-[11px] font-extrabold text-amber-200">
                          📣 {liveMarqueeText}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={liveMarqueeText}
                        onChange={(e) => setLiveMarqueeText(e.target.value)}
                        placeholder="Live House marquee text..."
                        className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                      <div className="flex gap-2">
                        <select
                          value={liveMarqueeScope}
                          onChange={(e) => setLiveMarqueeScope(e.target.value)}
                          className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          {WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handlePublishLiveHouseMarquee}
                          className="px-3.5 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                        >
                          Save Live House
                        </button>
                      </div>
                    </div>

                    <div className="p-4 rounded-2xl border border-amber-400/30 bg-[#1b130d] space-y-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                            <Sparkles className="w-4 h-4 text-amber-300" />
                            <span>Live Broadcast Pop-up Marquee ONLY</span>
                          </h3>
                          <p className="text-[10.5px] text-white/60 mt-0.5">
                            Medium-speed marquee shown strictly inside active Live Stream rooms.
                          </p>
                        </div>
                        <label className="inline-flex items-center gap-1.5 text-xs font-bold cursor-pointer">
                          <input
                            type="checkbox"
                            checked={streamMarqueeActive}
                            onChange={(e) => setStreamMarqueeActive(e.target.checked)}
                            className="w-4 h-4 accent-amber-400"
                          />
                          <span>On</span>
                        </label>
                      </div>
                      <div className="rounded-xl bg-black/60 border border-amber-400/35 px-3 py-1.5 overflow-hidden whitespace-nowrap">
                        <span className="meei-marquee-medium text-[11px] font-extrabold text-amber-200">
                          ✨ {streamMarqueeText}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={streamMarqueeText}
                        onChange={(e) => setStreamMarqueeText(e.target.value)}
                        placeholder="Stream pop-up marquee text..."
                        className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                      />
                      <div className="flex gap-2">
                        <select
                          value={streamMarqueeScope}
                          onChange={(e) => setStreamMarqueeScope(e.target.value)}
                          className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          {WORLD_COUNTRIES.map((c) => (
                            <option key={c.code} value={c.code}>
                              {c.code} · {c.name}
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={busyAction}
                          onClick={handlePublishStreamPopupMarquee}
                          className="px-3.5 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                        >
                          Save Stream Marquee
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Profile Privileges (Verify Tick, Golden Shine Badge, Paid VIP Price) */}
                  <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3.5">
                    <div>
                      <h3 className="text-sm font-bold text-amber-200">
                        User Profile Verify Tick, Golden Badge &amp; VIP Pricing (Main Admin Only)
                      </h3>
                      <p className="text-xs text-white/60 mt-0.5">
                        Connected directly to User Profile &amp; Subscription Paywall.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-white/10 bg-black/35 cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <BadgeCheck className="w-5 h-5 text-sky-400 shrink-0" />
                          <div>
                            <span className="text-xs font-bold block">Verified Blue Tick</span>
                            <span className="text-[11px] text-white/55">
                              Official creator check on profile &amp; chats
                            </span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={verified}
                          onChange={(e) => setVerified(e.target.checked)}
                          className="w-4 h-4 accent-sky-500"
                        />
                      </label>

                      <label className="flex items-center justify-between gap-3 p-3 rounded-xl border border-amber-400/30 bg-amber-950/20 cursor-pointer">
                        <div className="flex items-center gap-2.5">
                          <Crown className="w-5 h-5 text-amber-300 shrink-0" />
                          <div>
                            <span className="text-xs font-bold block text-amber-100">
                              VIP Golden Shine Badge
                            </span>
                            <span className="text-[11px] text-amber-200/65">
                              Glowing Golden badge displayed on profile
                            </span>
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={goldenBadgeEnabled}
                          onChange={(e) => setGoldenBadgeEnabled(e.target.checked)}
                          className="w-4 h-4 accent-amber-400"
                        />
                      </label>
                    </div>

                    <div className="p-3.5 rounded-xl border border-white/10 bg-black/35 space-y-3">
                      <label className="flex items-center justify-between cursor-pointer">
                        <span className="text-xs font-bold text-amber-200">
                          Enable Paid VIP Subscription Tier on Profile
                        </span>
                        <input
                          type="checkbox"
                          checked={subscriptionEnabled}
                          onChange={(e) => setSubscriptionEnabled(e.target.checked)}
                          className="w-4 h-4 accent-amber-400"
                        />
                      </label>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-[11px] font-semibold text-white/70 mb-1">
                            Subscription Label
                          </label>
                          <input
                            type="text"
                            value={subscriptionLabel}
                            onChange={(e) => setSubscriptionLabel(e.target.value)}
                            className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold text-white/70 mb-1">
                            Monthly Price (₹ INR)
                          </label>
                          <input
                            type="number"
                            step="1"
                            min={100}
                            max={999}
                            value={subscriptionMonthlyPrice}
                            onChange={(e) =>
                              setSubscriptionMonthlyPrice(parseFloat(e.target.value) || 600)
                            }
                            className="w-full rounded-xl border border-white/15 bg-black/50 px-3 py-2 text-xs text-white tabular-nums outline-none focus:border-amber-400"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={savingPrivileges}
                        onClick={handleSavePrivileges}
                        className="px-5 py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold shadow-lg disabled:opacity-60 cursor-pointer"
                      >
                        {savingPrivileges ? 'Syncing...' : 'Save Profile Privileges'}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* COUNTRY ADMIN <-> MAIN ADMIN DIRECT MESSAGING CHANNEL */}
              <div className="p-4 rounded-2xl border border-amber-400/30 bg-[#1b130d] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-amber-300" />
                      <span>
                        {isMainAdmin
                          ? 'Country Admin <-> Main Admin Direct Inbox'
                          : `Direct Message to Main Admin (${effectiveRole.assignedCountry || 'IN'})`}
                      </span>
                    </h3>
                    <p className="text-[11px] text-white/60 mt-0.5">
                      {isMainAdmin
                        ? 'Review regional escalations and send instructions to any Country Admin.'
                        : 'Escalate policy cases, pricing questions, or requests directly to Main Admin.'}
                    </p>
                  </div>
                  {isMainAdmin && (
                    <select
                      value={caMessageCountry}
                      onChange={(e) => setCaMessageCountry(e.target.value)}
                      className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                    >
                      {WORLD_COUNTRIES.filter((c) => c.code !== 'GLOBAL').map((c) => (
                        <option key={c.code} value={c.code}>
                          {c.code} · {c.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="max-h-44 overflow-y-auto space-y-2 p-2.5 rounded-xl bg-black/45 border border-white/10">
                  {visibleCaMessages.length === 0 ? (
                    <p className="text-[11px] text-white/50 text-center py-4">
                      No messages in this Country Admin thread yet.
                    </p>
                  ) : (
                    visibleCaMessages.map((msg) => (
                      <div
                        key={msg.msgId}
                        className={`p-2.5 rounded-xl border text-xs ${
                          msg.senderRole === 'MAIN_ADMIN'
                            ? 'bg-amber-500/15 border-amber-400/35 text-amber-100'
                            : 'bg-white/5 border-white/15 text-white'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px]">
                          <span className="font-extrabold">
                            {msg.senderRole === 'MAIN_ADMIN' ? '👑 MAIN ADMIN' : `🌍 ${msg.countryCode} ADMIN`} · {msg.senderName}
                          </span>
                          <span className="text-white/50">
                            {new Date(msg.createdAtMs).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </span>
                        </div>
                        <p className="mt-1 text-[11.5px] leading-snug">{msg.text}</p>
                      </div>
                    ))
                  )}
                </div>

                <form onSubmit={handleSendCountryAdminMsg} className="flex gap-2">
                  <input
                    type="text"
                    value={caMessageText}
                    onChange={(e) => setCaMessageText(e.target.value)}
                    placeholder={
                      isMainAdmin
                        ? `Reply to ${caMessageCountry} Country Admin...`
                        : 'Write a direct message to Main Admin...'
                    }
                    className="flex-1 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <button
                    type="submit"
                    disabled={sendingCaMessage || !caMessageText.trim()}
                    className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{sendingCaMessage ? 'Sending...' : 'Send'}</span>
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'stealth_live' && (
            <div className="space-y-4">
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <EyeOff className="w-4 h-4 text-amber-300" />
                      <span>Stealth Full-Screen Live Watch (Hidden From Host &amp; Viewers)</span>
                    </h3>
                    <p className="text-[11px] text-white/60">
                      Zero viewer ping. Send Host-Only Warning Pop-Up or Mute/Cut Live remotely.
                    </p>
                  </div>
                  <span className="px-2.5 py-1 rounded-full bg-black/50 border border-amber-400/40 text-[10px] font-extrabold text-amber-200">
                    STEALTH ON
                  </span>
                </div>

                {/* Live Rooms Quick Picker */}
                {publicLiveRooms.filter((r) => r.status === 'live').length > 0 && (
                  <div className="flex gap-2 overflow-x-auto no-scrollbar pb-1">
                    {publicLiveRooms
                      .filter((r) => r.status === 'live')
                      .map((room) => (
                        <button
                          key={room.roomId}
                          type="button"
                          onClick={() => {
                            setStealthRoomId(room.roomId);
                            setStealthHostId(room.hostUid);
                            setStealthCountryCode(room.countryCode || 'IN');
                            setStealthWatchOpen(true);
                          }}
                          className="shrink-0 px-3 py-2 rounded-xl bg-black/50 border border-amber-400/35 text-left hover:border-amber-300 cursor-pointer"
                        >
                          <div className="text-[11px] font-bold text-white flex items-center gap-1.5">
                            <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                            <span>{room.hostName}</span>
                          </div>
                          <div className="text-[9.5px] text-amber-200/75 font-mono">
                            {room.countryCode || 'IN'} · {room.title}
                          </div>
                        </button>
                      ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={stealthCountryCode}
                    onChange={(e) => setStealthCountryCode(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={stealthHostId}
                    onChange={(e) => setStealthHostId(e.target.value)}
                    placeholder="Live Host UID / MEEi ID"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={stealthReason}
                    onChange={(e) => setStealthReason(e.target.value)}
                    placeholder="Monitoring reason"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStealthWatchOpen(true);
                    pushAudit(`STEALTH_OPEN_${stealthHostId}`, stealthCountryCode);
                    onShowToast(
                      `Watching Host ${stealthHostId} (${stealthCountryCode}) silently — 0 viewer ping`
                    );
                  }}
                  className="w-full py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                >
                  Open Stealth Full-Screen Monitor ({stealthHostId} · {stealthCountryCode})
                </button>

                {stealthWatchOpen && (
                  <div className="p-3.5 rounded-2xl bg-black/65 border border-amber-400/40 space-y-2.5">
                    <div className="flex items-center justify-between text-[10.5px]">
                      <span className="font-extrabold text-amber-200">
                        STEALTH FEED · {stealthHostId} ({stealthCountryCode})
                      </span>
                      <span className="text-emerald-300 font-bold">0 Viewer Ping · Hidden</span>
                    </div>
                    <div className="h-28 rounded-xl bg-[#160e0a] border border-white/10 flex flex-col items-center justify-center text-center p-3">
                      <EyeOff className="w-6 h-6 text-amber-300 mb-1" />
                      <div className="text-xs font-extrabold text-white">
                        Silent Stream Monitor Active
                      </div>
                      <div className="text-[10.5px] text-white/60">{stealthReason}</div>
                    </div>
                  </div>
                )}

                {/* Send Host Screen Warning Pop-Up */}
                <div className="p-3.5 rounded-2xl bg-black/45 border border-amber-400/25 space-y-2.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-extrabold text-amber-200 flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                      <span>SEND WARNING POP-UP TO HOST SCREEN (Host Only)</span>
                    </span>
                  </div>
                  <input
                    type="text"
                    value={stealthWarningText}
                    onChange={(e) => setStealthWarningText(e.target.value)}
                    placeholder="Warning message displayed on host live screen..."
                    className="w-full rounded-xl bg-black/55 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setStealthWarningText(
                          'Audio/Video Guideline Warning: Fix stream audio or framing within 60 seconds.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[10.5px] font-bold cursor-pointer"
                    >
                      Preset: Guideline
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setStealthWarningText(
                          'Final Warning from MEEi SA: Next violation will cut your live room immediately.'
                        )
                      }
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 text-[10.5px] font-bold cursor-pointer"
                    >
                      Preset: Final Warning
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={handleSendStealthWarning}
                      className="ml-auto px-4 py-1.5 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer"
                    >
                      Send Warning Pop-Up
                    </button>
                  </div>
                </div>

                {/* Live Room Enforcement Buttons */}
                <div className="grid grid-cols-3 gap-2">
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('mute')}
                    className="py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <VolumeX className="w-3.5 h-3.5 text-amber-300" />
                    <span>Mute Room</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('cut_live')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Cut Live</span>
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleRoomPunishment('b_class_ban')}
                    className="py-2 rounded-xl golden-shine-btn text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Ban className="w-3.5 h-3.5" />
                    <span>B-Class Ban</span>
                  </button>
                </div>
              </div>

              {/* Stealth & Security Audit Trail */}
              <div className="p-3.5 rounded-2xl border border-white/10 bg-black/35 space-y-2">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-extrabold text-amber-200">STEALTH &amp; SECURITY AUDIT LOG</span>
                  <span className="text-white/55">{auditLogs.length} events</span>
                </div>
                <div className="space-y-1 max-h-32 overflow-y-auto no-scrollbar">
                  {auditLogs.map((a) => (
                    <div
                      key={a.id}
                      className="flex items-center justify-between text-[10.5px] bg-black/45 px-2.5 py-1.5 rounded-lg border border-white/10"
                    >
                      <span className="truncate font-semibold">
                        {a.actor} · {a.event}
                      </span>
                      <span className="text-amber-300 font-bold shrink-0">{a.scope}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'gift_box' && isMainAdmin && (
            <div className="space-y-4">
              <form
                onSubmit={handleSaveVirtualGift}
                className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] space-y-3"
              >
                <div className="flex items-center justify-between gap-2 flex-wrap">
                  <div>
                    <h3 className="text-sm font-extrabold text-amber-200 flex items-center gap-1.5">
                      <Gift className="w-4 h-4 text-amber-300" />
                      <span>
                        {editingGiftId
                          ? 'Edit Virtual Gift'
                          : 'Gift Box Manager (Small & Big Gifts · MP4 / GIF / PNG / Lottie)'}
                      </span>
                    </h3>
                    <p className="text-[11px] text-white/70 mt-0.5">
                      Add Small (Chota) or Big (Full-Screen) gifts with MP4, WebM, MOV, GIF, WebP, PNG, JPG, SVG, or Lottie files. Syncs live to Creator Studio &amp; Live House.
                    </p>
                  </div>
                  {editingGiftId && (
                    <button
                      type="button"
                      onClick={resetVirtualGiftForm}
                      className="px-2.5 py-1 rounded-lg bg-white/10 text-[11px] font-bold text-white cursor-pointer"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                {/* Small vs Big Gift Size Selector */}
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      {
                        size: 'small' as VirtualGiftSize,
                        title: 'Small Gift (Chota)',
                        desc: 'Compact floating stage card & combo effect',
                      },
                      {
                        size: 'big' as VirtualGiftSize,
                        title: 'Big Gift (Full Screen)',
                        desc: 'Full-screen MP4 / Lottie / GIF celebration overlay',
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = vgGiftSize === opt.size;
                    return (
                      <button
                        key={opt.size}
                        type="button"
                        onClick={() => setVgGiftSize(opt.size)}
                        className={`text-left p-2.5 rounded-xl border transition-all cursor-pointer ${
                          selected
                            ? 'border-amber-400 bg-amber-500/20 text-amber-100'
                            : 'border-white/15 bg-black/35 text-white/70 hover:bg-white/5'
                        }`}
                      >
                        <div className="text-xs font-extrabold">{opt.title}</div>
                        <div className="text-[10px] opacity-80 mt-0.5">{opt.desc}</div>
                      </button>
                    );
                  })}
                </div>

                {/* Upload Media File (MP4/GIF/WebP/PNG/Lottie) + Optional Thumbnail */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="p-3 rounded-xl border border-amber-400/25 bg-black/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-200">
                        Gift Media (.mp4 / .gif / .png / .webp / .json)
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-extrabold uppercase text-amber-300">
                        {vgAnimType}
                      </span>
                    </div>
                    <label className="w-full py-2.5 px-3 rounded-xl bg-amber-500/20 border border-amber-400/45 text-amber-100 text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-amber-500/30">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>
                        {uploadingAnim ? 'Uploading File...' : 'Upload MP4 / GIF / Image / JSON'}
                      </span>
                      <input
                        type="file"
                        accept=".mp4,.webm,.mov,.gif,.webp,.png,.jpg,.jpeg,.svg,.json,video/*,image/*,application/json"
                        className="hidden"
                        disabled={uploadingAnim}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) handleUploadGiftAnimation(f);
                        }}
                      />
                    </label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="url"
                        value={vgAnimUrl}
                        onChange={(e) => setVgAnimUrl(e.target.value)}
                        placeholder="Or paste MP4 / GIF / Lottie URL"
                        className="flex-1 rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
                      />
                      <select
                        value={vgAnimType}
                        onChange={(e) => setVgAnimType(e.target.value as VirtualGiftAnimationType)}
                        className="rounded-lg bg-black/60 border border-white/15 px-2 py-1.5 text-[11px] text-amber-200 font-bold outline-none"
                      >
                        <option value="none">Static</option>
                        <option value="mp4">MP4 Video</option>
                        <option value="gif">GIF Anim</option>
                        <option value="webp">WebP / Img</option>
                        <option value="lottie">Lottie JSON</option>
                      </select>
                    </div>
                  </div>

                  <div className="p-3 rounded-xl border border-white/15 bg-black/40 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold text-amber-200">
                        Gift Icon Thumbnail (Auto-filled on MP4)
                      </span>
                      {vgThumbUrl && (
                        <img
                          src={vgThumbUrl}
                          alt="Thumb preview"
                          className="w-9 h-9 rounded-lg object-contain bg-black/50 border border-amber-400/40"
                        />
                      )}
                    </div>
                    <label className="w-full py-2 px-3 rounded-xl bg-white/10 border border-white/20 text-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-white/15">
                      <Upload className="w-3.5 h-3.5" />
                      <span>{uploadingThumb ? 'Uploading Icon...' : 'Upload PNG / JPG / GIF / WebP'}</span>
                      <input
                        type="file"
                        accept=".png,.webp,.jpg,.jpeg,.gif,.svg,image/*"
                        className="hidden"
                        disabled={uploadingThumb}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) handleUploadGiftThumbnail(f);
                        }}
                      />
                    </label>
                    <input
                      type="url"
                      value={vgThumbUrl}
                      onChange={(e) => setVgThumbUrl(e.target.value)}
                      placeholder="Or paste Thumbnail URL"
                      className="w-full rounded-lg bg-black/50 border border-white/15 px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-amber-400"
                    />
                    <div className="flex items-center gap-1 flex-wrap pt-0.5">
                      <span className="text-[9.5px] text-white/60 mr-0.5">Quick Icon:</span>
                      {[
                        {
                          label: 'Crown',
                          cat: 'SVIP' as VirtualGiftCategory,
                          url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2A1842"/><path d="M12 44L8 20l14 10 10-16 10 16 14-10-4 24H12z" fill="#F6C945"/><rect x="12" y="46" width="40" height="6" rx="3" fill="#FFD970"/></svg>'),
                        },
                        {
                          label: 'Diamond',
                          cat: 'Luxury' as VirtualGiftCategory,
                          url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#13253D"/><polygon points="20,14 44,14 54,26 32,52 10,26" fill="#2AC8E6"/><polygon points="20,14 44,14 32,26" fill="#9AF0FF"/></svg>'),
                        },
                        {
                          label: 'Stage',
                          cat: 'Big Screen' as VirtualGiftCategory,
                          url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#2B1438"/><polygon points="32,8 39,23 55,25 43,36 46,52 32,44 18,52 21,36 9,25 25,23" fill="#FF66B3"/></svg>'),
                        },
                        {
                          label: 'Trophy',
                          cat: 'Event' as VirtualGiftCategory,
                          url: 'data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#291A0D"/><path d="M20 14h24v14a12 12 0 0 1-24 0V14z" fill="#F59E0B"/><rect x="28" y="39" width="8" height="9" fill="#FBBF24"/><rect x="20" y="48" width="24" height="6" rx="3" fill="#FDE68A"/></svg>'),
                        },
                      ].map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setVgThumbUrl(preset.url);
                            setVgThumbPath(undefined);
                            if (!vgName.trim()) setVgName(`Royal ${preset.label}`);
                            setVgCategory(preset.cat);
                          }}
                          className="px-2 py-0.5 rounded-md bg-white/10 hover:bg-amber-400/25 text-[9.5px] font-bold text-amber-200 cursor-pointer"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                {/* Metadata Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="sm:col-span-2">
                    <label className="block text-[10.5px] text-white/70 mb-1">Gift Name</label>
                    <input
                      type="text"
                      value={vgName}
                      onChange={(e) => setVgName(e.target.value)}
                      placeholder="e.g. Golden Rose or Imperial Phoenix Entry"
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none focus:border-amber-400"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-white/70 mb-1">Category</label>
                    <select
                      value={vgCategory}
                      onChange={(e) => setVgCategory(e.target.value as VirtualGiftCategory)}
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs font-bold text-white outline-none"
                    >
                      <option value="Big Screen">Big Screen</option>
                      <option value="Luxury">Luxury</option>
                      <option value="SVIP">SVIP</option>
                      <option value="Event">Event</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                  <div>
                    <label className="block text-[10.5px] text-white/70 mb-1">Diamond Price</label>
                    <input
                      type="number"
                      min={0}
                      max={1000000}
                      value={vgDiamondPrice}
                      onChange={(e) => setVgDiamondPrice(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-white/70 mb-1">Beans Reward</label>
                    <input
                      type="number"
                      min={0}
                      max={2000000}
                      value={vgBeansReward}
                      onChange={(e) => setVgBeansReward(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-white/70 mb-1">Duration (sec)</label>
                    <input
                      type="number"
                      min={2}
                      max={20}
                      value={vgDurationSec}
                      onChange={(e) =>
                        setVgDurationSec(Math.max(2, Math.min(20, Number(e.target.value) || 5)))
                      }
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] text-white/70 mb-1">Sort Order</label>
                    <input
                      type="number"
                      min={0}
                      max={9999}
                      value={vgSortOrder}
                      onChange={(e) => setVgSortOrder(Math.max(0, Number(e.target.value) || 0))}
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white outline-none"
                    />
                  </div>
                  <div className="flex flex-col justify-end">
                    <label className="flex items-center gap-2 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs font-bold text-white cursor-pointer">
                      <input
                        type="checkbox"
                        checked={vgIsActive}
                        onChange={(e) => setVgIsActive(e.target.checked)}
                      />
                      <span>Active</span>
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {(vgThumbUrl || vgAnimUrl) && (
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewingGift({
                          giftId: editingGiftId || draftGiftId,
                          name: vgName.trim() || 'Virtual Gift Preview',
                          category: vgCategory,
                          giftSize: vgGiftSize,
                          diamondPrice: vgDiamondPrice,
                          beansReward: vgBeansReward,
                          thumbnailUrl: vgThumbUrl || vgAnimUrl,
                          animationUrl: vgAnimUrl || undefined,
                          animationType: vgAnimUrl ? vgAnimType : 'none',
                          durationSeconds: vgDurationSec,
                          isActive: vgIsActive,
                          sortOrder: vgSortOrder,
                          createdByEmail: authUser?.email || MAIN_ADMIN_EMAIL,
                          createdAtMs: Date.now(),
                          updatedAtMs: Date.now(),
                        })
                      }
                      className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-extrabold text-amber-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Preview {vgGiftSize === 'small' ? 'Small Card' : 'Full Screen'}</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={savingGift || uploadingThumb || uploadingAnim}
                    className="flex-1 py-2.5 px-4 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {savingGift
                      ? 'Saving Gift...'
                      : editingGiftId
                      ? 'Update Virtual Gift'
                      : `+ Publish ${vgGiftSize === 'small' ? 'Small' : 'Big'} Gift to Gift Boxes`}
                  </button>
                </div>
              </form>

              {/* Published Virtual Gifts Inventory */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between flex-wrap gap-2 text-xs font-bold text-amber-200">
                  <span>Virtual Gifts Catalog ({virtualGifts.length})</span>
                  <div className="flex items-center gap-1">
                    {(
                      [
                        ['all', 'All Sizes'],
                        ['small', 'Small (Chote)'],
                        ['big', 'Big Screen'],
                      ] as const
                    ).map(([sz, label]) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setVgSizeFilter(sz)}
                        className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          vgSizeFilter === sz
                            ? 'bg-amber-400 text-stone-950'
                            : 'bg-white/10 text-white/70 hover:bg-white/15'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {(['All', 'Big Screen', 'Luxury', 'SVIP', 'Event'] as const).map((cat) => {
                    const count =
                      cat === 'All'
                        ? virtualGifts.length
                        : virtualGifts.filter((g) => g.category === cat).length;
                    const active = vgInventoryFilter === cat;
                    return (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => {
                          setVgInventoryFilter(cat);
                          if (cat !== 'All') setVgCategory(cat);
                        }}
                        className={`px-3 py-1 rounded-full text-[11px] font-extrabold cursor-pointer transition-colors ${
                          active
                            ? 'golden-shine-btn'
                            : 'bg-white/10 text-white/75 hover:bg-white/20'
                        }`}
                      >
                        {cat} ({count})
                      </button>
                    );
                  })}
                </div>
                {(() => {
                  const visibleGifts = virtualGifts.filter((g) => {
                    const catOk = vgInventoryFilter === 'All' || g.category === vgInventoryFilter;
                    const sizeOk =
                      vgSizeFilter === 'all' || (g.giftSize || 'big') === vgSizeFilter;
                    return catOk && sizeOk;
                  });
                  if (visibleGifts.length === 0) {
                    return (
                      <div className="p-6 rounded-2xl border border-white/10 bg-black/35 text-center text-xs text-white/65 space-y-1.5">
                        <p>
                          No virtual gifts in {vgInventoryFilter === 'All' ? 'any category' : vgInventoryFilter} yet.
                        </p>
                        <p className="text-[10.5px] text-white/50">
                          Choose Small or Big Gift above and upload an MP4, GIF, PNG, WebP, or Lottie file to publish immediately.
                        </p>
                      </div>
                    );
                  }
                  return (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {visibleGifts.map((g) => (
                        <div
                          key={g.giftId}
                          className="p-3 rounded-2xl border border-amber-400/25 bg-[#1b130d] flex items-center justify-between gap-2.5"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-12 h-12 rounded-xl bg-black/50 border border-amber-400/30 flex items-center justify-center overflow-hidden shrink-0">
                              <img
                                src={g.thumbnailUrl}
                                alt={g.name}
                                className="w-full h-full object-contain"
                              />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="text-xs font-extrabold text-white truncate">{g.name}</p>
                                <span
                                  className={`px-1.5 py-0.5 rounded text-[9px] font-extrabold uppercase shrink-0 ${
                                    (g.giftSize || 'big') === 'small'
                                      ? 'bg-[#F4C96B]/20 text-[#F6D365]'
                                      : 'bg-amber-500/25 text-amber-200'
                                  }`}
                                >
                                  {(g.giftSize || 'big') === 'small' ? 'Small' : 'Big'}
                                </span>
                              </div>
                              <p className="text-[10.5px] text-amber-200/85">
                                {g.category} · 💎 {g.diamondPrice.toLocaleString()} · +{g.beansReward} Beans
                              </p>
                              <p className="text-[10px] text-white/55">
                                #{g.sortOrder} · {g.animationType.toUpperCase()} ({g.durationSeconds}s)
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => setPreviewingGift(g)}
                              title="Preview Gift"
                              className="p-1.5 rounded-lg bg-white/10 text-amber-200 hover:bg-white/20 cursor-pointer"
                            >
                              <Play className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleEditVirtualGift(g)}
                              title="Edit Gift"
                              className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleToggleVirtualGift(g)}
                              className={`px-2 py-1 rounded-lg text-[10px] font-bold cursor-pointer ${
                                g.isActive
                                  ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                                  : 'bg-white/10 text-white/60'
                              }`}
                            >
                              {g.isActive ? 'Active' : 'Hidden'}
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVirtualGift(g)}
                              aria-label={`Permanently delete ${g.name}`}
                              className="p-1.5 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  );
                })()}
              </div>
            </div>
          )}

          {activeTab === 'ads_banners' && (
            <div className="space-y-5">
              {/* 0. MEEi Live Page ~202px Golden Event Banner Upload & Publisher (Main Admin Only) */}
              {isMainAdmin && (
                <div className="p-4 rounded-2xl border border-amber-400/45 bg-gradient-to-br from-[#24160a] to-[#170f0a] space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                        <Sparkles className="w-4 h-4 text-amber-300" />
                        <span>Live Page ~202px Golden Event Banner Upload</span>
                      </h3>
                      <p className="text-[11px] text-white/65">
                        Upload an event banner photo from device or paste an image URL, then publish directly to MEEi Live House.
                      </p>
                    </div>
                    <label className="px-3.5 py-2 rounded-xl golden-shine-btn text-xs font-extrabold flex items-center gap-1.5 cursor-pointer shrink-0">
                      <Upload className="w-3.5 h-3.5" />
                      <span>
                        {uploadingEventBanner ? 'Uploading...' : 'Upload Banner Photo'}
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="hidden"
                        disabled={uploadingEventBanner}
                        onChange={async (e) => {
                          const f = e.target.files?.[0];
                          e.target.value = '';
                          if (f) await handleUploadEventBannerImage(f);
                        }}
                      />
                    </label>
                  </div>

                  {/* Live ~202px Golden Event Banner Preview */}
                  <div className="relative h-32 w-full rounded-2xl overflow-hidden border border-amber-400/50 bg-[#0d0d12]">
                    {bannerImageUrl ? (
                      <img
                        src={bannerImageUrl}
                        alt={bannerTitle || 'Live Event Banner Preview'}
                        className="w-full h-full object-cover opacity-85"
                      />
                    ) : null}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/25 p-3 flex flex-col justify-between">
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-full bg-amber-300 text-stone-950 text-[9px] font-extrabold uppercase tracking-wider">
                          {bannerTag || 'GLOBAL GALA'}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-black/70 border border-amber-400/40 text-amber-200 text-[9px] font-bold">
                          {bannerActive ? 'Visible on Live Page' : 'Hidden'}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-extrabold text-white truncate">
                          {bannerTitle || 'Golden Star Creator Awards'}
                        </p>
                        <p className="text-[10px] font-semibold text-amber-200 truncate">
                          {bannerSchedule || 'TONIGHT · 20:00 UTC'}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    {BANNER_ADMIN_PRESETS.map((preset) => (
                      <button
                        key={preset.key}
                        type="button"
                        onClick={() => {
                          setBannerPresetKey(preset.key);
                          setBannerTag(preset.tag);
                          setBannerTitle(preset.title);
                          setBannerSchedule(preset.scheduleText);
                          setBannerImageUrl(preset.imageUrl);
                        }}
                        className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                          bannerPresetKey === preset.key
                            ? 'border-amber-400 bg-amber-500/15'
                            : 'border-white/10 bg-black/35'
                        }`}
                      >
                        <div className="text-[10px] font-bold text-amber-300">{preset.tag}</div>
                        <div className="text-xs font-bold text-white truncate">{preset.label}</div>
                      </button>
                    ))}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={bannerTag}
                      onChange={(e) => {
                        setBannerPresetKey('custom');
                        setBannerTag(e.target.value);
                      }}
                      placeholder="Banner Tag (e.g. GLOBAL GALA)"
                      className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={bannerSchedule}
                      onChange={(e) => {
                        setBannerPresetKey('custom');
                        setBannerSchedule(e.target.value);
                      }}
                      placeholder="Schedule Text"
                      className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={bannerTitle}
                      onChange={(e) => {
                        setBannerPresetKey('custom');
                        setBannerTitle(e.target.value);
                      }}
                      placeholder="Event Headline"
                      className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                    <input
                      type="text"
                      value={bannerImageUrl}
                      onChange={(e) => {
                        setBannerPresetKey('custom');
                        setBannerImageUrl(e.target.value);
                      }}
                      placeholder="Uploaded URL or Image URL (<= 500 chars)"
                      className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={bannerActive}
                        onChange={(e) => setBannerActive(e.target.checked)}
                        className="w-4 h-4 accent-amber-400"
                      />
                      <span>Show Golden Event Banner on MEEi Live</span>
                    </label>
                    <button
                      type="button"
                      disabled={savingBanner || uploadingEventBanner}
                      onClick={handleSaveBanner}
                      className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-50"
                    >
                      {savingBanner ? 'Publishing...' : 'Publish Banner Live'}
                    </button>
                  </div>
                </div>
              )}

              {/* 1. Main Admin Direct 9:16 App Opening Video / Poster Studio (Slots 1-4) */}
              {isMainAdmin && (
                <form
                  onSubmit={handlePublishDirectOpeningAd}
                  className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] space-y-3"
                >
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div className="flex-1 min-w-[220px] space-y-2.5">
                      <div>
                        <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                          <Upload className="w-4 h-4 text-amber-300" />
                          <span>App Opening 9:16 Video / Poster Studio (Slots 1–4)</span>
                        </h3>
                        <p className="text-[11px] text-white/65">
                          Upload any 9:16 portrait video (.mp4 / .webm / .mov) or 9:16 poster (.png / .jpg / .webp) to Firebase Cloud Storage so it plays for every user on app open.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                        <input
                          type="text"
                          value={directOpTitle}
                          onChange={(e) => setDirectOpTitle(e.target.value)}
                          placeholder="Opening Title"
                          className="sm:col-span-2 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                        />
                        <select
                          value={directOpSlot}
                          onChange={(e) => setDirectOpSlot(Number(e.target.value))}
                          className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-amber-200 font-bold outline-none"
                        >
                          <option value={1}>Assign to Slot #1</option>
                          <option value={2}>Assign to Slot #2</option>
                          <option value={3}>Assign to Slot #3</option>
                          <option value={4}>Assign to Slot #4</option>
                        </select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={directOpScope}
                          onChange={(e) => setDirectOpScope(e.target.value as OpeningAdScopeType)}
                          className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          <option value="global">Global (All Countries)</option>
                          <option value="own_country">Own Country Only</option>
                          <option value="countries">Selected Country</option>
                        </select>
                        {directOpScope !== 'global' ? (
                          <select
                            value={directOpCountry}
                            onChange={(e) => setDirectOpCountry(e.target.value)}
                            className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                          >
                            {WORLD_COUNTRIES.filter((c) => c.code !== 'GLOBAL').map((c) => (
                              <option key={c.code} value={c.code}>
                                {c.code} · {c.name}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-[11px] font-semibold text-amber-200/85 flex items-center">
                            Visible Worldwide after Animated Splash
                          </div>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <label className="rounded-xl bg-amber-500/20 border border-amber-400/50 px-3 py-2.5 text-xs text-amber-100 font-extrabold flex items-center justify-center gap-1.5 cursor-pointer hover:bg-amber-500/30">
                          <Upload className="w-3.5 h-3.5" />
                          <span>
                            {uploadingDirectOp
                              ? 'Uploading 9:16 Media...'
                              : 'Upload 9:16 Video / Poster (≤30MB)'}
                          </span>
                          <input
                            type="file"
                            accept=".mp4,.webm,.mov,.png,.jpg,.jpeg,.webp,video/*,image/*"
                            className="hidden"
                            disabled={uploadingDirectOp}
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              e.target.value = '';
                              if (f) handleUploadDirectOpeningFile(f);
                            }}
                          />
                        </label>
                        <input
                          type="url"
                          value={directOpPreviewUrl}
                          onChange={(e) => setDirectOpPreviewUrl(e.target.value)}
                          placeholder="Or paste 9:16 Video/Image URL"
                          className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <select
                          value={directOpDestType}
                          onChange={(e) => setDirectOpDestType(e.target.value as OpeningAdDestinationType)}
                          className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                        >
                          <option value="profile">Tap Action: Open Admin/Creator Profile</option>
                          <option value="website">Tap Action: Open Website Link (HTTPS)</option>
                        </select>
                        {directOpDestType === 'website' ? (
                          <input
                            type="url"
                            value={directOpWebsiteUrl}
                            onChange={(e) => setDirectOpWebsiteUrl(e.target.value)}
                            placeholder="https://meei.app"
                            className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                          />
                        ) : (
                          <div className="rounded-xl bg-black/40 border border-white/10 px-3 py-2 text-[11px] text-white/70 flex items-center justify-between">
                            <span>Kind: {directOpMediaKind.toUpperCase()}</span>
                            <span>Ratio: 9:16</span>
                          </div>
                        )}
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="submit"
                          disabled={publishingDirectOp || uploadingDirectOp}
                          className="px-4 py-2.5 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                        >
                          {publishingDirectOp
                            ? 'Publishing 9:16 Opening...'
                            : `Publish 9:16 Media to Slot #${directOpSlot}`}
                        </button>
                      </div>
                    </div>

                    {/* 9:16 Live Preview Card */}
                    <div className="w-[126px] shrink-0 mx-auto sm:mx-0">
                      <div className="text-[10px] font-bold text-amber-200/80 mb-1 text-center">
                        9:16 Preview
                      </div>
                      <div className="aspect-[9/16] w-full rounded-2xl overflow-hidden border border-amber-400/45 bg-black shadow-lg relative">
                        {directOpPreviewUrl ? (
                          directOpMediaKind === 'video' ? (
                            <video
                              src={directOpPreviewUrl}
                              autoPlay
                              muted
                              loop
                              playsInline
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <img
                              src={directOpPreviewUrl}
                              alt="9:16 Opening Preview"
                              className="w-full h-full object-cover"
                            />
                          )
                        ) : (
                          <div className="w-full h-full flex items-center justify-center text-[10px] text-white/45 px-2 text-center">
                            9:16 Portrait Stage
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                </form>
              )}

              {/* 1. App Opening Ads Review Queue (Slots 1-4) */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200">
                      App Opening 9:16 Media &amp; Ad Queue (Rotating Slots 1–4 · 4s Skip)
                    </h3>
                    <p className="text-xs text-white/60">
                      {isMainAdmin
                        ? 'Approve into Slots 1–4, pause/enable active 9:16 opening videos/posters, or delete anytime.'
                        : `Scoped to ${effectiveRole.assignedCountry} Opening Ad submissions.`}
                    </p>
                  </div>
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {(
                      [
                        ['PENDING_ADMIN_APPROVAL', 'Pending'],
                        ['APPROVED', 'Approved'],
                        ['REJECTED', 'Rejected'],
                        ['ALL', 'All'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setOpeningAdFilter(key)}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          openingAdFilter === key ? 'bg-amber-400 text-stone-950' : 'text-white/70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredOpeningAds.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                    No App Opening Ads in this filter right now.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredOpeningAds.map((ad) => (
                      <div
                        key={ad.adId}
                        className="p-3.5 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2.5"
                      >
                        <div className="flex items-start gap-3">
                          {ad.mediaKind === 'video' && ad.mediaUrl ? (
                            <video
                              src={ad.mediaUrl}
                              muted
                              loop
                              playsInline
                              className="w-14 aspect-[9/16] rounded-xl object-cover border border-amber-400/35 shrink-0 bg-black"
                            />
                          ) : ad.mediaUrl || ad.previewDataUrl ? (
                            <img
                              src={ad.mediaUrl || ad.previewDataUrl}
                              alt={ad.title}
                              className="w-14 aspect-[9/16] rounded-xl object-cover border border-white/15 shrink-0"
                            />
                          ) : (
                            <div className="w-14 aspect-[9/16] rounded-xl bg-amber-400/15 border border-amber-400/30 flex items-center justify-center shrink-0 text-xl">
                              {ad.mediaKind === 'video' ? '🎬' : '🖼️'}
                            </div>
                          )}
                          <div className="min-w-0 flex-1 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                                {ad.title} {ad.slotNumber ? `· Slot #${ad.slotNumber}` : ''}
                              </h4>
                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className={`px-2 py-0.5 rounded-full text-[9.5px] font-bold ${
                                    ad.status === 'APPROVED'
                                      ? 'bg-emerald-500/20 text-emerald-300'
                                      : ad.status === 'REJECTED'
                                        ? 'bg-rose-500/20 text-rose-300'
                                        : 'bg-amber-500/20 text-amber-200'
                                  }`}
                                >
                                  {ad.status}
                                </span>
                                {isMainAdmin && ad.status === 'APPROVED' && (
                                  <button
                                    type="button"
                                    onClick={() => handleToggleOpeningAdActive(ad)}
                                    className={`px-2 py-0.5 rounded-lg text-[10px] font-bold cursor-pointer ${
                                      ad.isActive !== false
                                        ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/40'
                                        : 'bg-white/10 text-white/60'
                                    }`}
                                  >
                                    {ad.isActive !== false ? 'Live' : 'Paused'}
                                  </button>
                                )}
                                {isMainAdmin && (
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteOpeningAd(ad)}
                                    title="Delete Opening Ad"
                                    className="p-1 rounded-lg bg-rose-500/20 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </div>
                            <p className="text-[11px] text-white/65">
                              By <strong>{ad.ownerName}</strong> · 9:16 {ad.mediaKind.toUpperCase()} ·{' '}
                              {(ad.mediaSizeBytes / (1024 * 1024)).toFixed(2)} MB
                              {ad.mediaDurationSec ? ` · ${ad.mediaDurationSec.toFixed(1)}s` : ''} ·{' '}
                              <strong className="text-amber-300">
                                ₹{ad.budgetInr.toLocaleString()}
                              </strong>{' '}
                              <span className="text-white/45">
                                (Base ₹{ad.baseInr ?? Math.round(ad.budgetInr / 1.18)} + 18% GST)
                              </span>
                            </p>
                            <p className="text-[10.5px] text-amber-200">
                              Target ({ad.scopeType}): {ad.countries.join(', ')} · Tap Action:{' '}
                              <strong>
                                {ad.destinationType === 'website'
                                  ? ad.targetWebsiteUrl || 'Website Link'
                                  : `Creator Profile (${ad.targetProfilePublicId || ad.ownerUid.slice(0, 8)})`}
                              </strong>
                            </p>
                          </div>
                        </div>

                        {ad.status === 'PENDING_ADMIN_APPROVAL' && (
                          <div className="flex flex-wrap items-center gap-2">
                            <select
                              value={slotByOpeningId[ad.adId] || 1}
                              onChange={(e) =>
                                setSlotByOpeningId((p) => ({
                                  ...p,
                                  [ad.adId]: Number(e.target.value),
                                }))
                              }
                              className="rounded-xl bg-black/50 border border-amber-400/35 px-2.5 py-1.5 text-xs text-amber-200 font-bold outline-none"
                            >
                              <option value={1}>Slot #1</option>
                              <option value={2}>Slot #2</option>
                              <option value={3}>Slot #3</option>
                              <option value={4}>Slot #4</option>
                            </select>
                            <input
                              type="text"
                              placeholder="Optional note..."
                              value={adminNotesById[ad.adId] || ''}
                              onChange={(e) =>
                                setAdminNotesById((p) => ({ ...p, [ad.adId]: e.target.value }))
                              }
                              className="flex-1 min-w-[120px] rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              disabled={reviewingOpeningId === ad.adId}
                              onClick={() => handleReviewOpeningAd(ad, 'APPROVED')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingOpeningId === ad.adId}
                              onClick={() => handleReviewOpeningAd(ad, 'REJECTED')}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 2. Paid Post Boost Campaigns */}
              <div className="space-y-3 pt-2 border-t border-white/10">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200">
                      Paid Post Boost Campaigns ({scopedBoostAds.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10">
                    {(
                      [
                        ['PENDING_ADMIN_APPROVAL', 'Pending'],
                        ['APPROVED', 'Approved'],
                        ['REJECTED', 'Rejected'],
                        ['ALL', 'All'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => setAdFilter(key)}
                        className={`px-2 py-1 rounded-lg text-[10.5px] font-bold cursor-pointer ${
                          adFilter === key ? 'bg-amber-400 text-stone-950' : 'text-white/70'
                        }`}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                {filteredBoostAds.length === 0 ? (
                  <div className="p-5 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                    No post boost campaigns in this filter.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {filteredBoostAds.map((promo) => (
                      <div
                        key={promo.promoId}
                        className="p-3.5 rounded-2xl border border-amber-400/20 bg-[#1b130d] space-y-2"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <h4 className="text-xs font-bold text-white truncate">
                              {promo.postTitle}
                            </h4>
                            <p className="text-[10.5px] text-white/65">
                              {promo.ownerName} · {promo.countries.join(', ')} · Ages{' '}
                              {promo.ageMin}–{promo.ageMax} · Est {promo.estimatedReach.toLocaleString()} reach ·{' '}
                              <strong className="text-amber-300">₹{promo.budgetInr.toLocaleString()}</strong>{' '}
                              <span className="text-white/45">(incl. 18% GST)</span>
                            </p>
                          </div>
                          <span className="text-[10px] font-bold text-amber-300 shrink-0">
                            {promo.status}
                          </span>
                        </div>
                        {promo.status === 'PENDING_ADMIN_APPROVAL' && (
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              placeholder="Review note..."
                              value={adminNotesById[promo.promoId] || ''}
                              onChange={(e) =>
                                setAdminNotesById((p) => ({
                                  ...p,
                                  [promo.promoId]: e.target.value,
                                }))
                              }
                              className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                            />
                            <button
                              type="button"
                              disabled={reviewingPromoId === promo.promoId}
                              onClick={() => handleReviewAd(promo, 'APPROVED')}
                              className="px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              disabled={reviewingPromoId === promo.promoId}
                              onClick={() => handleReviewAd(promo, 'REJECTED')}
                              className="px-3 py-1.5 rounded-xl bg-rose-500/25 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>

            </div>
          )}

          {activeTab === 'svip_queue' && isMainAdmin && (
            <div className="space-y-4">
              {/* Direct 10-Privilege SVIP Manager synced to User SVIP Panel */}
              <div className="p-4 rounded-2xl border border-amber-400/35 bg-[#1b130d] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                      <Crown className="w-4 h-4 text-amber-300" />
                      <span>Direct User SVIP 10-Privilege Controller</span>
                    </h3>
                    <p className="text-xs text-white/60 mt-0.5">
                      Toggle all 10 SVIP privileges for any user — reflects immediately in their User SVIP Panel.
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setSvipGrantPrivilegeIds(SVIP_PRIVILEGES_CATALOG.map((p) => p.id))
                      }
                      className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-200 text-[10.5px] font-bold cursor-pointer"
                    >
                      Enable All 10
                    </button>
                    <button
                      type="button"
                      onClick={() => setSvipGrantPrivilegeIds([])}
                      className="px-2.5 py-1 rounded-lg bg-white/10 text-white/75 text-[10.5px] font-bold cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <input
                    type="text"
                    value={svipGrantTargetId}
                    onChange={(e) => setSvipGrantTargetId(e.target.value)}
                    placeholder="Target User ID or UID (e.g. IN-MEEI01)"
                    className="sm:col-span-2 rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none focus:border-amber-400"
                  />
                  <select
                    value={svipGrantCountry}
                    onChange={(e) => setSvipGrantCountry(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                  >
                    {WORLD_COUNTRIES.filter((c) => c.code !== 'GLOBAL').map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {SVIP_PRIVILEGES_CATALOG.map((priv) => {
                    const checked = svipGrantPrivilegeIds.includes(priv.id);
                    return (
                      <label
                        key={priv.id}
                        className={`flex items-start justify-between gap-2 p-2.5 rounded-xl border cursor-pointer ${
                          checked
                            ? 'border-amber-400/50 bg-amber-500/15'
                            : 'border-white/10 bg-black/40'
                        }`}
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate">
                            {priv.title}
                          </div>
                          <div className="text-[10px] text-amber-200/70">
                            SVIP {priv.tierRequired} · {priv.pointsCost.toLocaleString()} PTS
                          </div>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            setSvipGrantPrivilegeIds((prev) =>
                              e.target.checked
                                ? Array.from(new Set([...prev, priv.id]))
                                : prev.filter((id) => id !== priv.id)
                            );
                          }}
                          className="w-4 h-4 accent-amber-400 mt-0.5 shrink-0"
                        />
                      </label>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] text-amber-200 font-semibold">
                    {svipGrantPrivilegeIds.length} / 10 privileges active
                  </span>
                  <button
                    type="button"
                    disabled={savingSvipGrants}
                    onClick={handleSaveSvipGrants}
                    className="px-4 py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer disabled:opacity-60"
                  >
                    {savingSvipGrants ? 'Saving...' : 'Sync SVIP Privileges'}
                  </button>
                </div>

                {saSvipGrants.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar pt-1 border-t border-white/10">
                    {saSvipGrants.map((g) => (
                      <button
                        key={g.targetId}
                        type="button"
                        onClick={() => {
                          setSvipGrantTargetId(g.targetId);
                          setSvipGrantCountry(g.countryCode);
                          setSvipGrantPrivilegeIds(g.enabledPrivilegeIds);
                        }}
                        className="w-full flex items-center justify-between text-[10.5px] bg-black/45 px-2.5 py-1.5 rounded-lg border border-white/10 hover:border-amber-400/40 cursor-pointer"
                      >
                        <span className="font-bold text-white">
                          {g.targetId} ({g.countryCode})
                        </span>
                        <span className="text-amber-300 font-bold">
                          {g.enabledPrivilegeIds.length}/10 Active · Tap to Edit
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <h3 className="text-sm font-bold text-amber-200 flex items-center gap-1.5">
                  <Crown className="w-4 h-4 text-amber-300" />
                  <span>SVIP Point-Spend Requests &amp; Refund-on-Reject Queue</span>
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Users submit SVIP privilege activations, Bans, or Unbans with SVIP points. Rejecting automatically refunds their points.
                </p>
              </div>

              {allSvipRequests.length === 0 ? (
                <div className="p-8 rounded-2xl border border-white/10 bg-black/30 text-center text-xs text-white/60">
                  No SVIP privilege requests queued yet.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {allSvipRequests.map((req) => (
                    <div
                      key={req.reqId}
                      className="p-3.5 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <h4 className="text-xs sm:text-sm font-bold text-white truncate">
                            {req.actionTitle} · Target {req.targetUserId} ({req.countryCode})
                          </h4>
                          <p className="text-[11px] text-white/65">
                            By {req.requesterName} ({req.requesterPublicId}) · Action:{' '}
                            <strong className="text-amber-300">{req.kind}</strong> ·{' '}
                            <strong className="text-amber-200">
                              {req.pointsSpent.toLocaleString()} PTS
                            </strong>
                          </p>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[9.5px] font-extrabold shrink-0 ${
                            req.status === 'APPROVED'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : req.status === 'REJECTED_REFUNDED'
                                ? 'bg-rose-500/20 text-rose-300'
                                : 'bg-amber-500/20 text-amber-200'
                          }`}
                        >
                          {req.status}
                        </span>
                      </div>

                      {req.status === 'PENDING_ADMIN' && (
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            placeholder="Admin review note..."
                            value={adminNotesById[req.reqId] || ''}
                            onChange={(e) =>
                              setAdminNotesById((p) => ({
                                ...p,
                                [req.reqId]: e.target.value,
                              }))
                            }
                            className="flex-1 rounded-xl bg-black/50 border border-white/15 px-2.5 py-1.5 text-xs text-white outline-none"
                          />
                          <button
                            type="button"
                            disabled={reviewingSvipId === req.reqId}
                            onClick={() => handleReviewSvip(req, 'APPROVED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 text-stone-950 text-xs font-extrabold cursor-pointer"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve</span>
                          </button>
                          <button
                            type="button"
                            disabled={reviewingSvipId === req.reqId}
                            onClick={() => handleReviewSvip(req, 'REJECTED_REFUNDED')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-rose-500/20 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                          >
                            <RotateCcw className="w-3.5 h-3.5" />
                            <span>Reject &amp; Refund</span>
                          </button>
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {activeTab === 'wallet_center' && (
            <div className="space-y-4">
              {isMainAdmin && (
                <>
                  {/* Creator Center Premium Applications */}
                  <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-2.5">
                    <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
                      Creator Center Premium Creator Applications ({allPremiumApplications.length})
                    </h3>
                    {allPremiumApplications.length === 0 ? (
                      <p className="text-xs text-white/55">No pending Premium Creator applications.</p>
                    ) : (
                      <div className="space-y-2">
                        {allPremiumApplications.map((app) => (
                          <div
                            key={app.id}
                            className="p-3 rounded-xl bg-black/45 border border-white/10 flex flex-wrap items-center justify-between gap-2"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-white truncate">
                                {app.creatorName} · {app.category}
                              </div>
                              <div className="text-[10.5px] text-white/60 truncate">
                                UID: {app.applicantUid} · Slot: {app.videoCallSlot || '1-4 PM'} · Status: {app.status}
                              </div>
                            </div>
                            {app.status === 'PENDING_ADMIN_APPROVAL' && (
                              <div className="flex gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleReviewPremiumApp(app, 'APPROVED')}
                                  className="px-3 py-1.5 rounded-lg bg-emerald-500 text-stone-950 text-[11px] font-extrabold cursor-pointer"
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  disabled={busyAction}
                                  onClick={() => handleReviewPremiumApp(app, 'REJECTED')}
                                  className="px-3 py-1.5 rounded-lg bg-rose-500/25 border border-rose-400/40 text-rose-200 text-[11px] font-bold cursor-pointer"
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Wallet Credits: Beans / Salary / Diamonds / Referral Commission */}
                  <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                        <Coins className="w-4 h-4 text-amber-300" />
                        <span>Credit Beans · Salary Approval · Diamonds · Referral (Creator Center)</span>
                      </h3>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      <select
                        value={walletCountryCode}
                        onChange={(e) => setWalletCountryCode(e.target.value)}
                        className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none"
                      >
                        {WORLD_COUNTRIES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.code} · {c.name}
                          </option>
                        ))}
                      </select>
                      <input
                        type="text"
                        value={walletTargetId}
                        onChange={(e) => setWalletTargetId(e.target.value)}
                        placeholder="Target User ID (e.g. IN-MEEI01)"
                        className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                      />
                      <input
                        type="number"
                        min={1}
                        value={walletAmount}
                        onChange={(e) => setWalletAmount(Math.max(1, Number(e.target.value) || 0))}
                        placeholder="Amount"
                        className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                      />
                    </div>
                    <input
                      type="text"
                      value={walletNote}
                      onChange={(e) => setWalletNote(e.target.value)}
                      placeholder="Credit memo (displayed in Creator Center)"
                      className="w-full rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                    />
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleIssueCredit('BEANS_SALARY')}
                        className="py-2 rounded-xl bg-black/55 border border-amber-400/35 text-[11px] font-bold text-amber-200 cursor-pointer"
                      >
                        + Beans
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleIssueCredit('SALARY_APPROVAL')}
                        className="py-2 rounded-xl bg-black/55 border border-emerald-400/40 text-[11px] font-bold text-emerald-300 cursor-pointer"
                      >
                        Approve Salary
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleIssueCredit('DIAMONDS')}
                        className="py-2 rounded-xl bg-black/55 border border-sky-400/40 text-[11px] font-bold text-sky-300 cursor-pointer"
                      >
                        + Diamonds
                      </button>
                      <button
                        type="button"
                        disabled={busyAction}
                        onClick={() => handleIssueCredit('REFERRAL_COMMISSION')}
                        className="py-2 rounded-xl golden-shine-btn text-[11px] font-extrabold cursor-pointer"
                      >
                        + Referral Bonus
                      </button>
                    </div>

                    {saWalletCredits.length > 0 && (
                      <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar pt-1">
                        {saWalletCredits.slice(0, 6).map((c) => (
                          <div
                            key={c.creditId}
                            className="flex items-center justify-between text-[10.5px] bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/10"
                          >
                            <span className="truncate font-semibold">
                              {c.creditKind} → {c.targetUserId} ({c.countryCode})
                            </span>
                            <span className="text-amber-300 font-extrabold shrink-0">
                              +{c.amount.toLocaleString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* A-Class, B-Class, Global ID Ban / Unban */}
              <div className="p-4 rounded-2xl border border-amber-400/25 bg-[#1b130d] space-y-3">
                <h3 className="text-xs font-extrabold uppercase tracking-wider text-amber-200 flex items-center gap-1.5">
                  <Ban className="w-4 h-4 text-rose-400" />
                  <span>
                    {isMainAdmin
                      ? 'A-Class · B-Class · Global ID Ban / Unban'
                      : `${effectiveRole.assignedCountry || 'IN'} Scoped ID Ban / Unban`}
                  </span>
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={isCountryAdmin ? (effectiveRole.assignedCountry || 'IN') : banCountryCode}
                    disabled={isCountryAdmin}
                    onChange={(e) => setBanCountryCode(e.target.value)}
                    className="rounded-xl bg-black/50 border border-white/15 px-2.5 py-2 text-xs text-white outline-none disabled:opacity-70"
                  >
                    {WORLD_COUNTRIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    value={banTargetId}
                    onChange={(e) => setBanTargetId(e.target.value)}
                    placeholder="Target User ID (e.g. IN-MEEI01)"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                  <input
                    type="text"
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="Moderation reason"
                    className="rounded-xl bg-black/50 border border-white/15 px-3 py-2 text-xs text-white outline-none"
                  />
                </div>
                <div className={`grid gap-2 ${isMainAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('A_CLASS_BAN', 'A-Class Ban')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    A-Class Ban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('B_CLASS_BAN', 'B-Class Ban')}
                    className="py-2 rounded-xl bg-rose-950/70 border border-rose-400/40 text-rose-200 text-xs font-bold cursor-pointer"
                  >
                    B-Class Ban
                  </button>
                  {isMainAdmin && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleApplyBan('GLOBAL_BAN', 'Global Ban')}
                      className="py-2 rounded-xl golden-shine-btn text-xs font-extrabold cursor-pointer"
                    >
                      Global Ban
                    </button>
                  )}
                </div>
                <div className={`grid gap-2 ${isMainAdmin ? 'grid-cols-3' : 'grid-cols-2'}`}>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('ACTIVE', 'A-Class Unban')}
                    className="py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-white/85 cursor-pointer"
                  >
                    A-Class Unban
                  </button>
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => handleApplyBan('ACTIVE', 'B-Class Unban')}
                    className="py-1.5 rounded-xl bg-white/5 border border-white/15 text-xs font-bold text-white/85 cursor-pointer"
                  >
                    B-Class Unban
                  </button>
                  {isMainAdmin && (
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => handleApplyBan('ACTIVE', 'Global Unban')}
                      className="py-1.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-xs font-bold text-emerald-300 cursor-pointer"
                    >
                      Global Unban
                    </button>
                  )}
                </div>

                {saModerations.length > 0 && (
                  <div className="space-y-1 max-h-28 overflow-y-auto no-scrollbar pt-1">
                    {saModerations
                      .filter((m) =>
                        isMainAdmin
                          ? true
                          : m.countryCode.toUpperCase() ===
                            (effectiveRole.assignedCountry || '').toUpperCase()
                      )
                      .slice(0, 6)
                      .map((m) => (
                        <div
                          key={m.targetId}
                          className="flex items-center justify-between text-[10.5px] bg-black/40 px-2.5 py-1.5 rounded-lg border border-white/10"
                        >
                          <span className="truncate">
                            <strong>{m.targetId}</strong> · {m.banStatus}
                            {m.warningText ? ` · Warning: ${m.warningText}` : ''}
                          </span>
                          <span className="text-amber-300 font-bold shrink-0">{m.countryCode}</span>
                        </div>
                      ))}
                  </div>
                )}
              </div>
            </div>
          )}
            </>
          )}
        </div>
      </div>

      {previewingGift && (
        <>
          <BigScreenGiftOverlay
            events={[]}
            previewGift={previewingGift}
            onFinishPreview={() => setPreviewingGift(null)}
          />
          <button
            type="button"
            onClick={() => setPreviewingGift(null)}
            className="fixed bottom-6 right-6 z-[60] px-4 py-2 rounded-full bg-rose-600 text-white text-xs font-extrabold shadow-2xl cursor-pointer"
          >
            Close Gift Preview
          </button>
        </>
      )}
    </div>
  );
};
