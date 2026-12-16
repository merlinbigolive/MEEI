import React, { useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  Eye,
  Flame,
  Gem,
  Heart,
  Menu,
  Search,
  Send,
  Shield,
  Trophy,
  UserCheck,
  X,
} from 'lucide-react';
import {
  AdminBannerConfigRecord,
  LiveRoomRecord,
  OWN_COUNTRY_CODE,
  SaMarqueeConfig,
  sendVirtualGiftTransaction,
  subscribeToRoomGiftEvents,
} from '../firebase';
import { DIAMOND_PACKS, calculateWithGst } from '../utils/pricing';
import { THEME_PRESETS } from '../data/defaults';
import {
  CreatorTheme,
  RoomGiftEventRecord,
  UserWalletRecord,
  VirtualGiftRecord,
} from '../types/creator';
import { LiveStreamItem } from './AppTabsContent';
import { BigScreenGiftOverlay } from './BigScreenGiftOverlay';
import { LiveGiftBox } from './LiveGiftBox';
import { ResilientImage } from './ResilientImage';

interface MeeiLiveViewProps {
  theme?: CreatorTheme;
  isLightMode?: boolean;
  currentUser?: User | null;
  userDisplayName?: string;
  profileName?: string;
  profileAvatar?: string;
  meeiPublicId?: string;
  publicLiveRooms: LiveRoomRecord[];
  activeStream?: LiveStreamItem | null;
  onClearActiveStream?: () => void;
  adminBanner: AdminBannerConfigRecord;
  isAdmin: boolean;
  followedUids?: string[];
  onToggleFollow?: (targetUid: string, nextFollow: boolean) => void;
  onOpenProfile?: () => void;
  onOpenAdminBanner?: () => void;
  onOpenSvipPanel?: () => void;
  onOpenSaAdminPanel?: (tab?: 'sa_hub' | 'gift_box' | 'stealth_live' | 'ads_banners') => void;
  virtualGifts?: VirtualGiftRecord[];
  userWallet?: UserWalletRecord;
  saMarquee?: SaMarqueeConfig;
  liveHouseMarquee?: SaMarqueeConfig;
  onOpenGoLive: () => void;
  onJoinLiveRoom: (room: LiveRoomRecord) => void;
  onPurchaseDiamonds?: (pack: {
    id: string;
    coins: number;
    label: string;
    baseInr: number;
    gstInr: number;
    totalInr: number;
  }) => void;
  onShowToast: (msg: string) => void;
}

interface CountryItem {
  name: string;
  flag: string;
  code: string;
  hot?: boolean;
}

interface UpcomingHostItem {
  id: string;
  uid: string;
  hostId: string;
  hostName: string;
  country: string;
  flag: string;
  topic: string;
  startIn: string;
  slotTime: string;
  bio: string;
  avatar: string;
}

interface DisplayHostRoom {
  id: string;
  uid: string;
  hostId: string;
  hostName: string;
  country: string;
  countryCode: string;
  flag: string;
  topic: string;
  viewers: number;
  beans: number;
  avatar: string;
  stageImg: string;
  comments: Array<{ id: string; user: string; text: string }>;
  realRoom?: LiveRoomRecord;
}

const POPULAR_COUNTRIES: CountryItem[] = [
  { name: 'USA', flag: '🇺🇸', code: 'US' },
  { name: 'Colombia', flag: '🇨🇴', code: 'CO' },
  { name: 'Philippines', flag: '🇵🇭', code: 'PH' },
  { name: 'India', flag: '🇮🇳', code: 'IN' },
  { name: 'Pakistan', flag: '🇵🇰', code: 'PK' },
  { name: 'Nepal', flag: '🇳🇵', code: 'NP' },
  { name: 'Brazil', flag: '🇧🇷', code: 'BR' },
  { name: 'Bangladesh', flag: '🇧🇩', code: 'BD' },
];

const INITIAL_WATCH_HISTORY: CountryItem[] = [
  { name: 'Philippines', flag: '🇵🇭', code: 'PH', hot: true },
  { name: 'Russia', flag: '🇷🇺', code: 'RU', hot: true },
  { name: 'USA', flag: '🇺🇸', code: 'US', hot: true },
  { name: 'Colombia', flag: '🇨🇴', code: 'CO', hot: false },
  { name: 'Pakistan', flag: '🇵🇰', code: 'PK', hot: true },
  { name: 'UK', flag: '🇬🇧', code: 'GB', hot: true },
];

const ASIA_COUNTRIES_GRID: CountryItem[] = [
  { name: 'Philippines', flag: '🇵🇭', code: 'PH', hot: true },
  { name: 'Vietnam', flag: '🇻🇳', code: 'VN', hot: true },
  { name: 'Pakistan', flag: '🇵🇰', code: 'PK', hot: true },
  { name: 'Myanmar', flag: '🇲🇲', code: 'MM' },
  { name: 'Turkey', flag: '🇹🇷', code: 'TR' },
  { name: 'Saudi Arabia', flag: '🇸🇦', code: 'SA' },
  { name: 'Indonesia', flag: '🇮🇩', code: 'ID' },
  { name: 'Iraq', flag: '🇮🇶', code: 'IQ' },
  { name: 'Uzbekistan', flag: '🇺🇿', code: 'UZ' },
  { name: 'Thailand', flag: '🇹🇭', code: 'TH' },
  { name: 'Hongkong', flag: '🇭🇰', code: 'HK' },
  { name: 'Malaysia', flag: '🇲🇾', code: 'MY' },
  { name: 'Bangladesh', flag: '🇧🇩', code: 'BD' },
  { name: 'Cambodia', flag: '🇰🇭', code: 'KH' },
  { name: 'Taiwan', flag: '🇹🇼', code: 'TW' },
  { name: 'Korea', flag: '🇰🇷', code: 'KR' },
  { name: 'UAE', flag: '🇦🇪', code: 'AE' },
  { name: 'Japan', flag: '🇯🇵', code: 'JP' },
  { name: 'Kuwait', flag: '🇰🇼', code: 'KW' },
  { name: 'India', flag: '🇮🇳', code: 'IN' },
  { name: 'Lebanon', flag: '🇱🇧', code: 'LB' },
  { name: 'Laos', flag: '🇱🇦', code: 'LA' },
  { name: 'Kazakstan', flag: '🇰🇿', code: 'KZ' },
  { name: 'Yemen', flag: '🇾🇪', code: 'YE' },
  { name: 'Jordan', flag: '🇯🇴', code: 'JO' },
  { name: 'Oman', flag: '🇴🇲', code: 'OM' },
  { name: 'Tajikistan', flag: '🇹🇯', code: 'TJ' },
  { name: 'Qatar', flag: '🇶🇦', code: 'QA' },
  { name: 'Singapore', flag: '🇸🇬', code: 'SG' },
  { name: 'Kyrgyzstan', flag: '🇰🇬', code: 'KG' },
  { name: 'Nepal', flag: '🇳🇵', code: 'NP' },
  { name: 'Other', flag: '🌍', code: 'GL' },
  { name: 'Afghanistan', flag: '🇦🇫', code: 'AF' },
  { name: 'Azerbaijan', flag: '🇦🇿', code: 'AZ' },
  { name: 'Palestine', flag: '🇵🇸', code: 'PS' },
  { name: 'Bahrain', flag: '🇧🇭', code: 'BH' },
  { name: 'Georgia', flag: '🇬🇪', code: 'GE' },
  { name: 'Israel', flag: '🇮🇱', code: 'IL' },
  { name: 'Macao', flag: '🇲🇴', code: 'MO' },
];

const UPCOMING_HOSTS_SCHEDULE: UpcomingHostItem[] = [
  {
    id: 'up-1',
    uid: 'live_upcoming_kavya',
    hostId: '610402',
    hostName: 'Kavya Menon',
    country: 'India',
    flag: '🇮🇳',
    topic: 'Midnight Ragas & Live Chat',
    startIn: 'Starts in 18m',
    slotTime: '07:30 IST',
    bio: 'Classical-meets-lofi vocal sessions, live shoutouts, and acoustic request rounds for global viewers.',
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'up-2',
    uid: 'live_upcoming_mateo',
    hostId: '610889',
    hostName: 'Mateo Cruz',
    country: 'Philippines',
    flag: '🇵🇭',
    topic: 'Acoustic Duets & Requests',
    startIn: 'Starts in 45m',
    slotTime: '08:00 IST',
    bio: 'Guitar harmonies, crowd duets, and late-evening acoustic storytelling straight from Manila.',
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'up-3',
    uid: 'live_upcoming_elena',
    hostId: '611205',
    hostName: 'Elena Vance',
    country: 'USA',
    flag: '🇺🇸',
    topic: 'Creator Lounge & Q&A',
    startIn: 'Starts in 1h 15m',
    slotTime: '08:30 IST',
    bio: 'Interactive stage Q&A, live guest drops, and high-energy community spotlights.',
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'up-4',
    uid: 'live_upcoming_tariq',
    hostId: '611734',
    hostName: 'Tariq Siddiqui',
    country: 'Pakistan',
    flag: '🇵🇰',
    topic: 'Live Jam & Story Hour',
    startIn: 'Starts in 2h',
    slotTime: '09:15 IST',
    bio: 'Soulful live percussion jams, poetry snippets, and real-time chat banter.',
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
  },
];

const SEEDED_COUNTRY_HOSTS: DisplayHostRoom[] = [
  {
    id: 'live-in-1',
    uid: 'host_ananya_209411',
    hostId: '209411',
    hostName: 'Ananya Roy',
    country: 'India',
    countryCode: 'IN',
    flag: '🇮🇳',
    topic: 'Acoustic & Evening Requests',
    viewers: 8420,
    beans: 34500,
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c1', user: 'Kabir', text: 'Love this evening session!' }],
  },
  {
    id: 'live-in-2',
    uid: 'host_devansh_209588',
    hostId: '209588',
    hostName: 'Devansh Raj',
    country: 'India',
    countryCode: 'IN',
    flag: '🇮🇳',
    topic: 'Country Clash Warmup',
    viewers: 6190,
    beans: 28900,
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c2', user: 'Aarav', text: 'Ready for the gala clash!' }],
  },
  {
    id: 'live-in-3',
    uid: 'host_simran_209702',
    hostId: '209702',
    hostName: 'Simran Kaur',
    country: 'India',
    countryCode: 'IN',
    flag: '🇮🇳',
    topic: 'Studio Talk & Vibes',
    viewers: 5340,
    beans: 19400,
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c3', user: 'Neha', text: 'Great lighting and sound.' }],
  },
  {
    id: 'live-in-4',
    uid: 'host_arjun_209845',
    hostId: '209845',
    hostName: 'Arjun Nair',
    country: 'India',
    countryCode: 'IN',
    flag: '🇮🇳',
    topic: 'Live Beat & Rhythm Set',
    viewers: 4780,
    beans: 22100,
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c4', user: 'Vikram', text: 'Clean beat transition!' }],
  },
  {
    id: 'live-ph-1',
    uid: 'host_camille_301190',
    hostId: '301190',
    hostName: 'Camille Reyes',
    country: 'Philippines',
    countryCode: 'PH',
    flag: '🇵🇭',
    topic: 'Manila Pop Showcase',
    viewers: 9120,
    beans: 41200,
    avatar:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c5', user: 'Mateo', text: 'Amazing vocals tonight!' }],
  },
  {
    id: 'live-vn-1',
    uid: 'host_linh_304512',
    hostId: '304512',
    hostName: 'Linh Nguyen',
    country: 'Vietnam',
    countryCode: 'VN',
    flag: '🇻🇳',
    topic: 'Saigon Evening Session',
    viewers: 5890,
    beans: 23600,
    avatar:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c6', user: 'Minh', text: 'Hello from Vietnam!' }],
  },
  {
    id: 'live-us-1',
    uid: 'host_chloe_408819',
    hostId: '408819',
    hostName: 'Chloe Bennett',
    country: 'USA',
    countryCode: 'US',
    flag: '🇺🇸',
    topic: 'Creator Spotlight Live',
    viewers: 11400,
    beans: 54000,
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c7', user: 'Noah', text: 'Awesome stage energy!' }],
  },
  {
    id: 'live-pk-1',
    uid: 'host_zoya_502314',
    hostId: '502314',
    hostName: 'Zoya Khan',
    country: 'Pakistan',
    countryCode: 'PK',
    flag: '🇵🇰',
    topic: 'Evening Melodies Live',
    viewers: 7310,
    beans: 31800,
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    stageImg:
      'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=720&q=80',
    comments: [{ id: 'c8', user: 'Hamza', text: 'Joining live from Lahore!' }],
  },
];

const SMALL_EMOJI_GROUPS = [
  {
    label: 'Smileys',
    emojis: ['😀', '😂', '🥰', '😍', '🤩', '😎', '🥳', '🤗', '😇', '😜', '🥺', '🫡', '😏', '🤭', '🙌', '👏'],
  },
  {
    label: 'Hearts & Love',
    emojis: ['❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '💖', '💘', '💝', '💕', '💞', '💓', '💗', '❤️‍🔥'],
  },
  {
    label: 'Gestures',
    emojis: ['👍', '👎', '👌', '✌️', '🤞', '🤟', '🤘', '🤙', '🙏', '💪', '🫶', '🤝', '👋', '✨', '🔥', '💯'],
  },
  {
    label: 'Party & Vibes',
    emojis: ['🎉', '🎊', '🎈', '🥂', '🍾', '🎶', '🎵', '🎤', '🎧', '🌟', '⭐', '💫', '👑', '💎', '🏆', '🚀'],
  },
];

const BIG_ANIMATED_EMOJIS = [
  { id: 'big-fire', emoji: '🔥', label: 'Blaze' },
  { id: 'big-heart', emoji: '❤️‍🔥', label: 'Passion' },
  { id: 'big-party', emoji: '🎉', label: 'Celebration' },
  { id: 'big-crown', emoji: '👑', label: 'Royal' },
  { id: 'big-star', emoji: '🌟', label: 'Starlight' },
  { id: 'big-rocket', emoji: '🚀', label: 'Launch' },
  { id: 'big-love', emoji: '💛', label: 'Gold Love' },
  { id: 'big-spark', emoji: '✨', label: 'Shine' },
];

const DEFAULT_STAGE_MAIN_IMG =
  'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=900&q=80';
const DEFAULT_STAGE_ALT_IMG =
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80';
const DEFAULT_HOST_AVATAR =
  'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80';

function formatCompactCount(n: number): string {
  if (n >= 1000000) return `${(n / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(n);
}

function flagFromCountryCode(code?: string): string {
  const c = String(code || '').toUpperCase();
  if (c === 'IN') return '🇮🇳';
  if (c === 'US') return '🇺🇸';
  if (c === 'PH') return '🇵🇭';
  if (c === 'PK') return '🇵🇰';
  if (c === 'VN') return '🇻🇳';
  if (c === 'BD') return '🇧🇩';
  if (c === 'NP') return '🇳🇵';
  if (c === 'BR') return '🇧🇷';
  if (c === 'CO') return '🇨🇴';
  if (c === 'GB') return '🇬🇧';
  return '🌐';
}

function countryNameFromCode(code?: string): string {
  const c = String(code || '').toUpperCase();
  const match = [...POPULAR_COUNTRIES, ...ASIA_COUNTRIES_GRID].find((x) => x.code === c);
  return match?.name || 'India';
}

export const MeeiLiveView: React.FC<MeeiLiveViewProps> = ({
  theme = THEME_PRESETS.espresso,
  isLightMode = true,
  currentUser = null,
  userDisplayName,
  profileName,
  profileAvatar,
  meeiPublicId,
  publicLiveRooms,
  activeStream,
  onClearActiveStream,
  adminBanner,
  isAdmin,
  followedUids = [],
  onToggleFollow,
  onOpenProfile,
  onOpenAdminBanner,
  onOpenSvipPanel,
  onOpenSaAdminPanel,
  virtualGifts = [],
  userWallet,
  saMarquee,
  liveHouseMarquee,
  onOpenGoLive,
  onJoinLiveRoom,
  onPurchaseDiamonds,
  onShowToast,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);

  // Navigation & View States
  const [selectedCountry, setSelectedCountry] = useState<string>('India');
  const [displayScope, setDisplayScope] = useState<'country' | 'all'>('country');
  const [stageAltMode, setStageAltMode] = useState(false);
  const [liveHouseView, setLiveHouseView] = useState<'stage' | 'upcoming'>('stage');
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [countriesHubOpen, setCountriesHubOpen] = useState(false);
  const [countriesDirOpen, setCountriesDirOpen] = useState(false);
  const [countryQuery, setCountryQuery] = useState('');
  const [watchHistory, setWatchHistory] = useState<CountryItem[]>(INITIAL_WATCH_HISTORY);

  // Stage Host & Active Selection
  const [stageHost, setStageHost] = useState<{
    id: string;
    uid: string;
    hostId: string;
    hostName: string;
    country: string;
    flag: string;
    topic: string;
    viewers: number;
    beans: number;
    avatar: string;
    stageImg: string;
  }>({
    id: 'stage-global-live-house',
    uid: 'stage_aarohi_104829',
    hostId: '104829',
    hostName: 'Aarohi Sharma',
    country: 'Global',
    flag: '🌐',
    topic: 'GLOBAL LIVE HOUSE',
    viewers: 48600,
    beans: 192400,
    avatar: DEFAULT_HOST_AVATAR,
    stageImg: DEFAULT_STAGE_MAIN_IMG,
  });

  // Sync when caller passes an activeStream from Feed/Search/Profile
  useEffect(() => {
    if (!activeStream) return;
    setStageHost({
      id: `stream_${activeStream.id}`,
      uid: `stream_${activeStream.hostName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
      hostId: '104829',
      hostName: activeStream.hostName,
      country: 'Global',
      flag: '🇮🇳',
      topic: activeStream.title || 'GLOBAL LIVE HOUSE',
      viewers: Number(String(activeStream.viewers || '48600').replace(/[^0-9]/g, '')) || 48600,
      beans: 192400,
      avatar: activeStream.hostAvatar || DEFAULT_HOST_AVATAR,
      stageImg: activeStream.thumbnail || activeStream.hostAvatar || DEFAULT_STAGE_MAIN_IMG,
    });
    setLiveHouseView('stage');
  }, [activeStream]);

  // Comments, Emojis & Particles
  const [stageComments, setStageComments] = useState<Array<{ id: string; user: string; text: string }>>([
    { id: 'sc_1', user: 'Rohan', text: 'GLOBAL LIVE HOUSE vibe is unreal!' },
    { id: 'sc_2', user: 'Meera', text: 'Sending love from India ✨' },
  ]);
  const [stageInput, setStageInput] = useState('');
  const [emojiMenuOpen, setEmojiMenuOpen] = useState(false);
  const [emojiTab, setEmojiTab] = useState<'small' | 'big'>('small');
  const [stageBursts, setStageBursts] = useState<Array<{ id: number; emoji: string }>>([]);
  const [particles, setParticles] = useState<Array<{ id: number; emoji: string; leftPx: number }>>([]);

  // Host ID Popup, Modals & Sheets
  const [hostIdPopupOpen, setHostIdPopupOpen] = useState(false);
  const [hostIdPopupTarget, setHostIdPopupTarget] = useState<{
    uid: string;
    hostId: string;
    hostName: string;
    avatar: string;
  } | null>(null);
  const [activeRoomModal, setActiveRoomModal] = useState<DisplayHostRoom | null>(null);
  const [roomModalInput, setRoomModalInput] = useState('');
  const [roomModalHearts, setRoomModalHearts] = useState<Array<{ id: number; emoji: string; rightPx: number }>>([]);
  const [roomGiftBanner, setRoomGiftBanner] = useState<string | null>(null);

  // Upcoming Hosts & Reminders + Upcoming Host Main Profile Modal
  const [remindedIds, setRemindedIds] = useState<Record<string, boolean>>({ 'up-2': true });
  const [upcomingProfileTarget, setUpcomingProfileTarget] = useState<UpcomingHostItem | null>(null);

  // Event Details & RSVP Modal (connected to Royal Golden Shine Admin Banner)
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [hasRsvp, setHasRsvp] = useState(false);
  const [rsvpCount, setRsvpCount] = useState(14820);

  // Admin Virtual Gift Box, Events & Diamond Store (+18% GST)
  const [giftBoxOpen, setGiftBoxOpen] = useState(false);
  const [diamondShopOpen, setDiamondShopOpen] = useState(false);
  const [sendingGift, setSendingGift] = useState(false);
  const [localCoinBalance, setLocalCoinBalance] = useState(2500);
  const [roomGiftEvents, setRoomGiftEvents] = useState<RoomGiftEventRecord[]>([]);
  const [localGiftEvents, setLocalGiftEvents] = useState<RoomGiftEventRecord[]>([]);

  // Follow state local fallback synced cleanly with followedUids
  const [localFollowedUids, setLocalFollowedUids] = useState<string[]>([
    'up-3',
    'live_upcoming_elena',
    'host_devansh_209588',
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

  // Subscribe to Firestore Room Gift Events for Global Live House
  const activeStageRoomId = useMemo(
    () => activeRoomModal?.realRoom?.roomId || 'global_live_house',
    [activeRoomModal?.realRoom?.roomId]
  );

  useEffect(() => {
    const unsub = subscribeToRoomGiftEvents(
      activeStageRoomId,
      (events) => setRoomGiftEvents(events),
      () => {}
    );
    return () => unsub();
  }, [activeStageRoomId]);

  const combinedGiftEvents = useMemo(
    () => [...roomGiftEvents, ...localGiftEvents],
    [roomGiftEvents, localGiftEvents]
  );

  const effectiveDiamonds = userWallet ? userWallet.diamondBalance : localCoinBalance;
  const activeHouseMarquee = liveHouseMarquee || saMarquee;

  // Ambient rising particles near Gift button
  useEffect(() => {
    if (countriesHubOpen || countriesDirOpen || activeRoomModal) return;
    const timer = window.setInterval(() => {
      const icons = ['💛', '✨', '🤍', '🌟'];
      const id = Date.now() + Math.random();
      const emoji = icons[Math.floor(Math.random() * icons.length)];
      const leftPx = 4 + Math.floor(Math.random() * 26);
      setParticles((prev) => [...prev.slice(-8), { id, emoji, leftPx }]);
      window.setTimeout(() => {
        setParticles((prev) => prev.filter((p) => p.id !== id));
      }, 2350);
    }, 950);
    return () => window.clearInterval(timer);
  }, [countriesHubOpen, countriesDirOpen, activeRoomModal]);

  const spawnParticle = (emoji: string) => {
    const id = Date.now() + Math.random();
    const leftPx = 4 + Math.floor(Math.random() * 26);
    setParticles((prev) => [...prev.slice(-10), { id, emoji, leftPx }]);
    window.setTimeout(() => {
      setParticles((prev) => prev.filter((p) => p.id !== id));
    }, 2350);
  };

  const spawnRoomHeart = (emoji = '💛') => {
    const id = Date.now() + Math.random();
    const rightPx = 14 + Math.floor(Math.random() * 28);
    setRoomModalHearts((prev) => [...prev.slice(-10), { id, emoji, rightPx }]);
    window.setTimeout(() => {
      setRoomModalHearts((prev) => prev.filter((h) => h.id !== id));
    }, 1250);
  };

  const triggerBigEmojiBurst = (item: { id: string; emoji: string; label: string }) => {
    setStageComments((prev) => [
      ...prev.slice(-24),
      { id: `be_${Date.now()}`, user: 'You', text: `${item.emoji} ${item.label}` },
    ]);
    const id = Date.now() + Math.random();
    setStageBursts((prev) => [...prev.slice(-4), { id, emoji: item.emoji }]);
    window.setTimeout(() => {
      setStageBursts((prev) => prev.filter((b) => b.id !== id));
    }, 1850);
    spawnParticle(item.emoji);
    spawnParticle('✨');
    onShowToast(`Sent ${item.emoji} ${item.label}`);
  };

  // Merge real active Firestore liveRooms + curated country hosts for Display Lives
  const allDisplayHosts = useMemo<DisplayHostRoom[]>(() => {
    const realRoomsMapped: DisplayHostRoom[] = publicLiveRooms
      .filter((r) => r.status === 'live')
      .map((r) => {
        const cCode = (r.countryCode || OWN_COUNTRY_CODE).toUpperCase();
        return {
          id: `real_${r.roomId}`,
          uid: r.hostUid,
          hostId: r.hostPublicId || r.hostUid.slice(0, 6),
          hostName: r.hostName,
          country: countryNameFromCode(cCode),
          countryCode: cCode,
          flag: flagFromCountryCode(cCode),
          topic: r.title || 'Live Stage',
          viewers: Math.max(1, r.viewerCount || 1),
          beans: r.giftPool || 0,
          avatar: r.hostAvatar || DEFAULT_HOST_AVATAR,
          stageImg: r.hostAvatar || DEFAULT_STAGE_ALT_IMG,
          comments: [{ id: `rc_${r.roomId}`, user: r.hostName, text: `Welcome to ${r.title || 'my Live Room'}!` }],
          realRoom: r,
        };
      });
    return [...realRoomsMapped, ...SEEDED_COUNTRY_HOSTS];
  }, [publicLiveRooms]);

  const filteredDisplayHosts = useMemo(() => {
    if (displayScope === 'all') return allDisplayHosts;
    const matches = allDisplayHosts.filter(
      (h) => h.country.toLowerCase() === selectedCountry.toLowerCase()
    );
    return matches.length > 0 ? matches : allDisplayHosts.slice(0, 4);
  }, [allDisplayHosts, displayScope, selectedCountry]);

  const hasExactCountryMatches = useMemo(
    () =>
      allDisplayHosts.some((h) => h.country.toLowerCase() === selectedCountry.toLowerCase()),
    [allDisplayHosts, selectedCountry]
  );

  const countryFlagLookup = (name: string) => {
    const t = name.toLowerCase();
    const hit = [...POPULAR_COUNTRIES, ...watchHistory, ...ASIA_COUNTRIES_GRID].find(
      (c) => c.name.toLowerCase() === t
    );
    return hit?.flag || '🌍';
  };

  const chooseCountry = (name: string, flag?: string, code = 'GL') => {
    const resolvedFlag = flag || countryFlagLookup(name);
    setSelectedCountry(name);
    setDisplayScope('country');
    setWatchHistory((prev) => [
      { name, flag: resolvedFlag, code, hot: true },
      ...prev.filter((x) => x.name.toLowerCase() !== name.toLowerCase()),
    ].slice(0, 6));
    setCountriesDirOpen(false);
    setCountriesHubOpen(false);
    scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    onShowToast(`Country set to ${resolvedFlag} ${name}`);
  };

  const handleOpenRoomCard = (room: DisplayHostRoom) => {
    if (room.realRoom) {
      onJoinLiveRoom(room.realRoom);
      return;
    }
    setHostIdPopupOpen(false);
    setActiveRoomModal(room);
    spawnRoomHeart('💛');
  };

  const handleSendStageComment = (e: React.FormEvent) => {
    e.preventDefault();
    const txt = stageInput.trim();
    if (!txt) return;
    setStageComments((prev) => [
      ...prev.slice(-24),
      { id: `sc_${Date.now()}`, user: profileName || userDisplayName || 'You', text: txt },
    ]);
    setStageInput('');
    spawnParticle('💛');
    spawnParticle('✨');
  };

  const handleSendRoomModalComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeRoomModal) return;
    const txt = roomModalInput.trim();
    if (!txt) return;
    const msgObj = {
      id: `rm_${Date.now()}`,
      user: profileName || userDisplayName || 'You',
      text: txt,
    };
    setActiveRoomModal((prev) =>
      prev ? { ...prev, comments: [...prev.comments.slice(-18), msgObj] } : null
    );
    setRoomModalInput('');
    spawnRoomHeart('💛');
  };

  // Connected Admin Big-Screen Virtual Gift transaction handler
  const handleSendVirtualGift = async (gift: VirtualGiftRecord, qty: number) => {
    const cleanQty = Math.max(1, Math.min(999, Math.round(qty || 1)));
    const totalCost = gift.diamondPrice * cleanQty;
    const totalBeans = gift.beansReward * cleanQty;
    const senderLabel = profileName || userDisplayName || currentUser?.displayName || 'You';
    const recipientHost = activeRoomModal || stageHost;
    const targetName = recipientHost.hostName;
    const hostUid = recipientHost.uid || `host_${targetName.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;

    if (effectiveDiamonds < totalCost) {
      onShowToast('Not enough Diamonds. Top-up your wallet first.');
      setGiftBoxOpen(false);
      setDiamondShopOpen(true);
      return;
    }

    if (currentUser) {
      setSendingGift(true);
      try {
        await sendVirtualGiftTransaction({
          senderUid: currentUser.uid,
          senderName: senderLabel,
          hostUid,
          hostName: targetName,
          gift,
          qty: cleanQty,
          roomId: activeStageRoomId,
          roomType: 'live_house',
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
        roomId: activeStageRoomId,
        roomType: 'live_house',
        senderUid: 'local_guest',
        senderName: senderLabel,
        hostUid,
        hostName: targetName,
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

    setGiftBoxOpen(false);
    setStageHost((prev) => ({ ...prev, beans: prev.beans + totalBeans }));
    if (activeRoomModal) {
      setActiveRoomModal((prev) =>
        prev
          ? {
              ...prev,
              beans: prev.beans + totalBeans,
              comments: [
                ...prev.comments.slice(-18),
                {
                  id: `gf_${Date.now()}`,
                  user: senderLabel,
                  text: `Sent 🎁 ${gift.name} ×${cleanQty} (+${totalBeans.toLocaleString()} Beans)`,
                },
              ],
            }
          : null
      );
      setRoomGiftBanner(`Sent ${gift.name} ×${cleanQty} · +${totalBeans.toLocaleString()} Beans`);
      window.setTimeout(() => setRoomGiftBanner(null), 2200);
      spawnRoomHeart('🎁');
      spawnRoomHeart('✨');
    } else {
      setStageComments((prev) => [
        ...prev.slice(-24),
        {
          id: `gf_${Date.now()}`,
          user: senderLabel,
          text: `Sent 🎁 ${gift.name} ×${cleanQty} → ${targetName} (💎 ${totalCost.toLocaleString()})`,
        },
      ]);
      spawnParticle('💛');
      spawnParticle('✨');
    }
    onShowToast(`Sent ${gift.name} ×${cleanQty} → ${targetName}`);
  };

  // Theme-adaptive editorial tokens (Gala Gold Light screenshot palette vs Espresso Gold Shine)
  const canvasBg = isLightMode ? '#FFFFFF' : theme.canvasBg;
  const surfaceBg = isLightMode ? '#FFF6DB' : theme.elevBg;
  const cardBg = isLightMode ? '#FFFDF7' : theme.cardBg;
  const borderCol = isLightMode ? 'rgba(208, 152, 24, 0.28)' : theme.borderSubtle;
  const inkPrimary = isLightMode ? '#1A1308' : theme.textPrimary;
  const inkMuted = isLightMode ? '#8D6D2C' : theme.textMuted;
  const goldAccent = isLightMode ? '#C4880A' : '#F6E27A';

  return (
    <div
      style={{ backgroundColor: canvasBg, color: inkPrimary }}
      className="relative flex-1 h-full flex flex-col overflow-hidden select-none"
    >
      {/* Big-Screen Virtual Gift Overlay (Admin Managed Lottie/MP4/WebP) */}
      <BigScreenGiftOverlay events={combinedGiftEvents} />

      {/* ===================================================================
           (1) COMPACT TOP BAR: GLOBAL LIVE HOUSE + DROPDOWN | MORE > COUNTRY
           (Zero Go Live button above stage; SA button strictly for Main Admin)
           =================================================================== */}
      <header
        style={{
          background: isLightMode
            ? 'linear-gradient(180deg, #FFE69F 0%, #FFF4D2 66%, #FFFDF7 100%)'
            : cardBg,
          borderColor: borderCol,
        }}
        className="px-3 py-2.5 border-b flex items-center justify-between gap-1.5 shrink-0 z-20"
      >
        <div className="relative flex items-center gap-1.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              onClearActiveStream?.();
              setStageAltMode((prev) => {
                const next = !prev;
                onShowToast(
                  next ? 'GLOBAL LIVE HOUSE · Spotlight' : 'GLOBAL LIVE HOUSE · Main Stage'
                );
                return next;
              });
            }}
            className="golden-shine-btn px-2.5 py-1.5 rounded-full border border-[#FFE596]/85 text-[10px] sm:text-[10.5px] font-extrabold tracking-wide flex items-center gap-1.5 whitespace-nowrap shrink-0 hover:scale-[1.02] active:scale-[0.98] transition-transform cursor-pointer min-h-[30px]"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#1A0E07] shrink-0" />
            <span>GLOBAL LIVE HOUSE</span>
          </button>

          <button
            type="button"
            onClick={() => setDropdownOpen((v) => !v)}
            style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
            className="px-2 py-1.5 rounded-full border text-[10px] font-extrabold flex items-center gap-1 shrink-0 transition cursor-pointer"
          >
            <span>{liveHouseView === 'upcoming' ? 'Upcoming' : 'Live Stage'}</span>
            <ChevronDown className="w-3 h-3" style={{ color: goldAccent }} />
          </button>

          {dropdownOpen && (
            <div
              style={{
                backgroundColor: cardBg,
                borderColor: 'rgba(212, 175, 55, 0.8)',
                color: inkPrimary,
              }}
              className="absolute left-0 top-10 w-56 rounded-2xl border shadow-2xl p-2 space-y-1 z-40"
            >
              <button
                type="button"
                onClick={() => {
                  setLiveHouseView('stage');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-amber-500/10 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs font-extrabold">
                  <Eye className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                  <span>Main Live Stage</span>
                </span>
                {liveHouseView === 'stage' && (
                  <span className="text-[10px] font-extrabold" style={{ color: goldAccent }}>
                    ●
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => {
                  setLiveHouseView('upcoming');
                  setDropdownOpen(false);
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-amber-500/10 text-left flex items-center justify-between gap-2 cursor-pointer"
              >
                <span className="flex items-center gap-2 text-xs font-extrabold">
                  <Clock className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                  <span>Upcoming Hosts</span>
                </span>
                <span className="px-1.5 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] text-[9px] font-mono font-extrabold">
                  {UPCOMING_HOSTS_SCHEDULE.length}
                </span>
              </button>

              {onOpenSvipPanel && (
                <button
                  type="button"
                  onClick={() => {
                    setDropdownOpen(false);
                    onOpenSvipPanel();
                  }}
                  className="w-full px-3 py-2 rounded-xl hover:bg-amber-500/10 text-left flex items-center justify-between gap-2 cursor-pointer"
                >
                  <span className="flex items-center gap-2 text-xs font-extrabold">
                    <Crown className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                    <span>SVIP Lounge</span>
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setDropdownOpen(false);
                  onOpenGoLive();
                }}
                className="w-full px-3 py-2 rounded-xl hover:bg-amber-500/10 text-left flex items-center justify-between gap-2 cursor-pointer border-t"
                style={{ borderColor: borderCol }}
              >
                <span className="flex items-center gap-2 text-xs font-extrabold">
                  <Flame className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                  <span>Creator Studio</span>
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {isAdmin && onOpenSaAdminPanel && (
            <button
              type="button"
              onClick={() => onOpenSaAdminPanel('sa_hub')}
              className="px-2 py-1.5 rounded-full bg-[#060606] border border-[#D4AF37]/80 text-[#F6E27A] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
              title="Open SA Admin Panel"
            >
              <Shield className="w-3 h-3" />
              <span>SA</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setDiamondShopOpen(true)}
            style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
            className="px-2 py-1.5 rounded-full border text-[10px] font-mono font-extrabold flex items-center gap-1 cursor-pointer"
            title="Diamond Wallet"
          >
            <Gem className="w-3 h-3" style={{ color: goldAccent }} />
            <span>{effectiveDiamonds.toLocaleString()}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setHostIdPopupOpen(false);
              setCountriesHubOpen(true);
            }}
            style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
            className="px-2.5 py-1.5 rounded-full border text-[11px] font-extrabold flex items-center gap-1 transition cursor-pointer"
          >
            <span className="text-sm leading-none">{countryFlagLookup(selectedCountry)}</span>
            <span>More</span>
            <ChevronRight className="w-3 h-3" style={{ color: goldAccent }} />
          </button>
        </div>
      </header>

      {/* Admin Live House Marquee (when enabled by SA Admin) */}
      {activeHouseMarquee?.active && activeHouseMarquee.text && (
        <div className="bg-[#060606] border-b border-[#D4AF37]/60 px-3 py-1 overflow-hidden shrink-0">
          <p className="meei-marquee-medium text-[10.5px] font-extrabold tracking-wide text-[#F6E27A]">
            👑 {activeHouseMarquee.text}
          </p>
        </div>
      )}

      {/* ===================================================================
           SCROLLABLE BODY: UPCOMING HOSTS / 9:16 STAGE + GOLDEN BANNER + DISPLAY LIVES
           =================================================================== */}
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto no-scrollbar pb-6"
        onClick={() => {
          if (dropdownOpen) setDropdownOpen(false);
        }}
      >
        {/* UPCOMING HOSTS PANEL */}
        {liveHouseView === 'upcoming' && (
          <section
            style={{ backgroundColor: surfaceBg, borderColor: 'rgba(212, 175, 55, 0.7)' }}
            className="mx-3 mt-3 rounded-3xl border p-3.5 space-y-3"
          >
            <div
              style={{ borderColor: borderCol }}
              className="flex items-center justify-between gap-2 pb-2 border-b"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <span className="px-2 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] text-[9px] font-extrabold uppercase tracking-wider">
                    GLOBAL LIVE HOUSE
                  </span>
                  <span
                    className="text-[10px] font-mono font-bold"
                    style={{ color: goldAccent }}
                  >
                    SCHEDULE
                  </span>
                </div>
                <h2 className="text-sm font-extrabold mt-1">Upcoming Hosts</h2>
                <p className="text-[10px] font-semibold" style={{ color: inkMuted }}>
                  Tap any card for Host Profile or set reminders
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLiveHouseView('stage')}
                style={{ backgroundColor: cardBg, borderColor: borderCol, color: inkPrimary }}
                className="px-2.5 py-1.5 rounded-xl border text-[10px] font-extrabold shrink-0 cursor-pointer"
              >
                Back to Stage
              </button>
            </div>

            <div className="space-y-2.5 max-h-[360px] overflow-y-auto no-scrollbar pr-0.5">
              {UPCOMING_HOSTS_SCHEDULE.map((item) => {
                const reminded = Boolean(remindedIds[item.id]);
                const following = isUidFollowed(item.uid);
                return (
                  <div
                    key={item.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setUpcomingProfileTarget(item)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setUpcomingProfileTarget(item);
                      }
                    }}
                    style={{ backgroundColor: cardBg, borderColor: borderCol }}
                    className="cursor-pointer rounded-2xl border hover:border-[#D4AF37]/80 p-3 flex items-center justify-between gap-2.5 transition"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-11 h-11 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                        <ResilientImage
                          src={item.avatar}
                          alt={item.hostName}
                          fallbackLabel={item.hostName}
                          className="w-full h-full rounded-full object-cover bg-[#18181B]"
                        />
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <p className="text-xs font-extrabold truncate">{item.hostName}</p>
                          <span className="text-[11px] leading-none shrink-0">{item.flag}</span>
                        </div>
                        <p
                          className="text-[10px] font-mono font-bold truncate"
                          style={{ color: inkMuted }}
                        >
                          ID {item.hostId} ·{' '}
                          <span style={{ color: goldAccent }}>{item.startIn}</span> ({item.slotTime})
                        </p>
                        <p className="text-[10px] font-semibold truncate mt-0.5" style={{ color: inkMuted }}>
                          {item.country} · {item.topic}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setRemindedIds((prev) => {
                            const next = !prev[item.id];
                            onShowToast(
                              next
                                ? `Reminder set for ${item.hostName}`
                                : `Reminder removed for ${item.hostName}`
                            );
                            return { ...prev, [item.id]: next };
                          });
                        }}
                        className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold transition cursor-pointer ${
                          reminded
                            ? 'bg-[#060606] text-[#F6E27A]'
                            : 'bg-[#F8F7F4] border border-[#D4AF37]/80 text-[#060606]'
                        }`}
                      >
                        {reminded ? 'Reminded ✓' : 'Remind'}
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleFollowToggle(item.uid, item.hostName);
                        }}
                        className={`px-2.5 py-0.5 rounded-lg text-[9px] font-extrabold transition cursor-pointer ${
                          following
                            ? 'bg-[#F8F7F4] text-[#9A7214] border border-[#D4AF37]/60'
                            : 'bg-[#ECEAE4] text-[#060606]'
                        }`}
                      >
                        {following ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* (2) FULL 9:16 GLOBAL LIVE HOUSE STAGE */}
        {liveHouseView === 'stage' && (
          <section className="p-3">
            <div
              style={{ borderColor: borderCol }}
              className="relative w-full aspect-[9/16] rounded-3xl overflow-hidden border bg-[#0E0E12] flex flex-col justify-between p-3"
            >
              <ResilientImage
                src={stageAltMode ? DEFAULT_STAGE_ALT_IMG : stageHost.stageImg}
                alt="GLOBAL LIVE HOUSE Stage"
                fallbackLabel="GLOBAL LIVE HOUSE"
                className="absolute inset-0 w-full h-full object-cover opacity-90 transition-all duration-300"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E12]/90 via-black/15 to-[#0E0E12]/45 pointer-events-none" />

              {/* Top Stage Strip: • LIVE badge + White VIEW HOST ID pill + Viewer count */}
              <div className="relative z-10 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="px-2.5 py-1 rounded-full bg-[#0E0E12]/88 text-[#F6E27A] border border-[#D4AF37]/70 text-[10px] font-extrabold uppercase flex items-center gap-1.5 shrink-0">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F6E27A] animate-pulse" />
                    <span>LIVE</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      if (hostIdPopupOpen) {
                        setHostIdPopupOpen(false);
                        return;
                      }
                      setHostIdPopupTarget({
                        uid: stageHost.uid,
                        hostId: stageHost.hostId,
                        hostName: stageHost.hostName,
                        avatar: stageHost.avatar,
                      });
                      setHostIdPopupOpen(true);
                    }}
                    className="px-3 py-1 rounded-full bg-[#FFFFFF] hover:bg-[#F8F7F4] text-[#060606] border border-[#D4AF37]/80 text-[10px] font-extrabold tracking-wide uppercase truncate shadow-sm transition cursor-pointer"
                  >
                    VIEW HOST ID
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handleOpenRoomCard({
                      id: stageHost.id,
                      uid: stageHost.uid,
                      hostId: stageHost.hostId,
                      hostName: stageHost.hostName,
                      country: stageHost.country,
                      countryCode: OWN_COUNTRY_CODE,
                      flag: stageHost.flag,
                      topic: stageHost.topic,
                      viewers: stageHost.viewers,
                      beans: stageHost.beans,
                      avatar: stageHost.avatar,
                      stageImg: stageHost.stageImg,
                      comments: stageComments,
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-[#0E0E12]/80 text-[#FFFDF7] border border-white/15 text-[10px] font-mono font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                >
                  <Eye className="w-3 h-3 text-[#F6E27A]" />
                  <span>{formatCompactCount(stageHost.viewers)}</span>
                </button>
              </div>

              {/* Compact Host ID Popup */}
              {hostIdPopupOpen && hostIdPopupTarget && (
                <>
                  <div
                    onClick={() => setHostIdPopupOpen(false)}
                    className="absolute inset-0 z-20 bg-black/25"
                  />
                  <div className="absolute top-12 inset-x-2 z-30 bg-[#FFFFFF] text-[#060606] rounded-2xl border border-[#D4AF37]/80 px-3 py-2.5 shadow-xl">
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setHostIdPopupOpen(false);
                          onOpenProfile?.();
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                      >
                        <div className="w-10 h-10 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                          <ResilientImage
                            src={hostIdPopupTarget.avatar}
                            alt={hostIdPopupTarget.hostName}
                            fallbackLabel={hostIdPopupTarget.hostName}
                            className="w-full h-full rounded-full object-cover bg-[#F8F7F4]"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold text-[#060606] truncate">
                            {hostIdPopupTarget.hostName}
                          </p>
                          <p className="text-[11px] font-mono font-bold text-[#5A5852] truncate mt-0.5">
                            ID: {hostIdPopupTarget.hostId}
                          </p>
                        </div>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleFollowToggle(hostIdPopupTarget.uid, hostIdPopupTarget.hostName)
                        }
                        className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition cursor-pointer ${
                          isUidFollowed(hostIdPopupTarget.uid)
                            ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#060606]'
                            : 'bg-[#060606] text-[#F6E27A]'
                        }`}
                      >
                        {isUidFollowed(hostIdPopupTarget.uid) ? 'Following' : 'Follow'}
                      </button>
                    </div>
                  </div>
                </>
              )}

              {/* Big Animated Emoji Burst Overlay */}
              {stageBursts.length > 0 && (
                <div className="pointer-events-none absolute inset-x-0 bottom-28 flex flex-col items-center justify-end gap-1 z-20">
                  {stageBursts.map((b) => (
                    <div key={b.id} className="text-5xl leading-none animate-bounce">
                      {b.emoji}
                    </div>
                  ))}
                </div>
              )}

              {/* Lower Stage Area: Host Strip + Dark Frosted Comments + Input + ☰ Menu + 🎁 Gift Box */}
              <div className="relative z-10 space-y-2.5">
                {/* Host Strip */}
                <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-2xl bg-[#0E0E12]/72 backdrop-blur-md border border-white/10">
                  <button
                    type="button"
                    onClick={() =>
                      handleOpenRoomCard({
                        id: stageHost.id,
                        uid: stageHost.uid,
                        hostId: stageHost.hostId,
                        hostName: stageHost.hostName,
                        country: stageHost.country,
                        countryCode: OWN_COUNTRY_CODE,
                        flag: stageHost.flag,
                        topic: stageHost.topic,
                        viewers: stageHost.viewers,
                        beans: stageHost.beans,
                        avatar: stageHost.avatar,
                        stageImg: stageHost.stageImg,
                        comments: stageComments,
                      })
                    }
                    className="flex items-center gap-2 min-w-0 text-left cursor-pointer"
                  >
                    <div className="w-7 h-7 rounded-full p-[1.5px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                      <ResilientImage
                        src={stageHost.avatar}
                        alt="Host Avatar"
                        fallbackLabel={stageHost.hostName}
                        className="w-full h-full rounded-full object-cover bg-[#0E0E12]"
                      />
                    </div>
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold text-[#FFFDF7] truncate">
                        {stageHost.hostName}
                      </p>
                      <p className="text-[9px] font-semibold text-[#F6E27A]/90 truncate">
                        {stageAltMode ? 'Spotlight Feed · Tap room' : 'Global Stage · Tap room'}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleFollowToggle(stageHost.uid, stageHost.hostName)}
                    className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold shrink-0 transition cursor-pointer ${
                      isUidFollowed(stageHost.uid)
                        ? 'bg-[#F8F7F4] text-[#060606]'
                        : 'bg-[#F6E27A] text-[#060606]'
                    }`}
                  >
                    {isUidFollowed(stageHost.uid) ? 'Following' : 'Follow'}
                  </button>
                </div>

                {/* Dark Frosted Comments Overlay */}
                <div className="flex flex-col gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
                  {stageComments.slice(-3).map((c) => (
                    <div
                      key={c.id}
                      className="self-start px-3 py-1 rounded-full text-[10px] max-w-full truncate bg-[#0E0E12]/75 backdrop-blur-md border border-[#F6E27A]/30 text-[#FFFDF7]"
                    >
                      <span className="font-extrabold text-[#F6E27A] mr-1">{c.user}:</span>
                      <span className="font-medium text-[#FFFDF7]">{c.text}</span>
                    </div>
                  ))}
                </div>

                {/* Three-Lines (☰) Emoji Menu Popover */}
                {emojiMenuOpen && (
                  <div className="rounded-2xl bg-[#FFFFFF] text-[#060606] border border-[#D4AF37]/80 p-2.5 space-y-2 shadow-2xl">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1 p-0.5 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4]">
                        <button
                          type="button"
                          onClick={() => setEmojiTab('small')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                            emojiTab === 'small'
                              ? 'bg-[#060606] text-[#F6E27A]'
                              : 'text-[#060606]'
                          }`}
                        >
                          Small Emojis
                        </button>
                        <button
                          type="button"
                          onClick={() => setEmojiTab('big')}
                          className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                            emojiTab === 'big'
                              ? 'bg-[#060606] text-[#F6E27A]'
                              : 'text-[#060606]'
                          }`}
                        >
                          Big Animated
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => setEmojiMenuOpen(false)}
                        aria-label="Close Emoji Menu"
                        className="w-6 h-6 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center text-[10px] cursor-pointer"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>

                    {emojiTab === 'small' ? (
                      <div className="max-h-36 overflow-y-auto no-scrollbar space-y-2">
                        {SMALL_EMOJI_GROUPS.map((group) => (
                          <div key={group.label} className="space-y-1">
                            <p className="text-[9px] font-extrabold uppercase tracking-wider text-[#5A5852]">
                              {group.label}
                            </p>
                            <div className="grid grid-cols-8 gap-1">
                              {group.emojis.map((em) => (
                                <button
                                  key={em}
                                  type="button"
                                  onClick={() => {
                                    setStageInput((prev) => `${prev}${em}`);
                                    onShowToast(`Added ${em}`);
                                  }}
                                  className="h-7 rounded-lg bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] text-sm flex items-center justify-center cursor-pointer"
                                >
                                  {em}
                                </button>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="max-h-36 overflow-y-auto no-scrollbar grid grid-cols-4 gap-1.5">
                        {BIG_ANIMATED_EMOJIS.map((item) => (
                          <button
                            key={item.id}
                            type="button"
                            onClick={() => triggerBigEmojiBurst(item)}
                            className="p-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#ECEAE4] flex flex-col items-center gap-0.5 cursor-pointer"
                          >
                            <span className="text-2xl leading-none">{item.emoji}</span>
                            <span className="text-[9px] font-bold text-[#060606] truncate w-full text-center">
                              {item.label}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Bottom Comment Input + ☰ Menu + 🎁 Admin Gift Box Trigger */}
                <div className="relative flex items-center gap-1.5">
                  {/* Rising hearts & gold sparkles above 🎁 */}
                  {particles.length > 0 && (
                    <div className="pointer-events-none absolute right-1 bottom-10 w-12 h-28 overflow-visible z-20">
                      {particles.map((p) => (
                        <span
                          key={p.id}
                          className="meei-particle-emoji"
                          style={{ left: `${p.leftPx}px` }}
                        >
                          {p.emoji}
                        </span>
                      ))}
                    </div>
                  )}

                  <form
                    onSubmit={handleSendStageComment}
                    className="flex-1 flex items-center gap-1.5 rounded-full bg-[#0E0E12]/78 backdrop-blur-md border border-[#F6E27A]/35 px-3 py-1.5 min-w-0"
                  >
                    <input
                      type="text"
                      value={stageInput}
                      onChange={(e) => setStageInput(e.target.value)}
                      placeholder="Say something live..."
                      className="flex-1 bg-transparent text-xs font-medium text-[#FFFDF7] placeholder-[#FFFDF7]/60 focus:outline-none min-w-0"
                    />
                    <button
                      type="submit"
                      aria-label="Send comment"
                      className="w-7 h-7 rounded-full bg-[#F6E27A] text-[#060606] flex items-center justify-center shrink-0 cursor-pointer"
                    >
                      <Send className="w-3 h-3" />
                    </button>
                  </form>

                  <button
                    type="button"
                    onClick={() => setEmojiMenuOpen((v) => !v)}
                    aria-label="Open Emoji Menu"
                    className="w-9 h-9 rounded-full bg-[#0E0E12]/85 hover:bg-[#17171F] border border-[#F6E27A]/55 text-[#F6E27A] flex items-center justify-center shrink-0 cursor-pointer"
                  >
                    <Menu className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setEmojiMenuOpen(false);
                      setGiftBoxOpen(true);
                    }}
                    aria-label="Open Gift Box"
                    className="relative w-10 h-10 rounded-full bg-[#FFFFFF] hover:bg-[#F8F7F4] border border-[#D4AF37] text-lg flex items-center justify-center shrink-0 shadow-lg cursor-pointer"
                  >
                    <span>🎁</span>
                  </button>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ===================================================================
             (5) ~202PX ROYAL GOLDEN SHINE ADMIN BANNER IN LIVE EVENT SLOT BELOW STAGE
             =================================================================== */}
        <section className="px-3 pb-3">
          <div className="meei-golden-banner-shell">
            <div
              onClick={() => setEventModalOpen(true)}
              className="relative w-full h-[202px] rounded-[17px] overflow-hidden bg-[radial-gradient(circle_at_50%_35%,#6B1414_0%,#330808_58%,#140404_100%)] flex flex-col items-center justify-center text-center cursor-pointer"
            >
              {isAdmin && onOpenAdminBanner && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onOpenAdminBanner();
                  }}
                  className="absolute top-2.5 right-2.5 z-20 bg-[#0A0604]/85 text-amber-200 border border-amber-400/60 rounded-full px-2.5 py-1 text-[10px] font-extrabold backdrop-blur-md flex items-center gap-1 cursor-pointer"
                >
                  <Shield className="w-3 h-3" />
                  <span>Admin Edit</span>
                </button>
              )}

              {adminBanner.imageUrl ? (
                <>
                  <ResilientImage
                    src={adminBanner.imageUrl}
                    alt={adminBanner.title}
                    fallbackLabel={adminBanner.title}
                    className="absolute inset-0 w-full h-full object-cover z-0"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/35 to-black/45 z-[1]" />
                </>
              ) : (
                <svg
                  className="absolute inset-0 w-full h-full z-0 pointer-events-none"
                  viewBox="0 0 400 202"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <radialGradient id="meeiBannerCenterGlow" cx="50%" cy="46%" r="54%">
                      <stop offset="0%" stopColor="#FBBF24" stopOpacity="0.44" />
                      <stop offset="100%" stopColor="#450A0A" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  <rect width="400" height="202" fill="url(#meeiBannerCenterGlow)" />
                  <path d="M0 0 L78 0 C60 72, 38 136, 0 202 Z" fill="#7F1D1D" opacity="0.78" />
                  <path d="M400 0 L322 0 C340 72, 362 136, 400 202 Z" fill="#7F1D1D" opacity="0.78" />
                  <circle
                    cx="200"
                    cy="101"
                    r="105"
                    fill="none"
                    stroke="#FDE68A"
                    strokeWidth="1.2"
                    strokeDasharray="5 5"
                    opacity="0.5"
                  />
                  <circle
                    cx="200"
                    cy="101"
                    r="145"
                    fill="none"
                    stroke="#F59E0B"
                    strokeWidth="1.5"
                    opacity="0.38"
                  />
                </svg>
              )}

              <div className="relative z-10 px-4 py-3 flex flex-col items-center gap-1.5">
                <span className="text-[10px] font-black tracking-wider uppercase text-[#1A0E07] bg-gradient-to-b from-[#FEF08A] to-[#F59E0B] px-3 py-0.5 rounded-full shadow-md flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  <span>{adminBanner.tag || 'LIVE EVENT · MEEi OFFICIAL'}</span>
                </span>
                <h2
                  className="text-[21px] font-black leading-tight"
                  style={{
                    background: 'linear-gradient(180deg, #FFFBEB 0%, #FDE68A 48%, #F59E0B 100%)',
                    WebkitBackgroundClip: 'text',
                    WebkitTextFillColor: 'transparent',
                    filter: 'drop-shadow(0 3px 6px rgba(0,0,0,0.92))',
                  }}
                >
                  {adminBanner.title || 'MEEi Global Gala & Country Clash'}
                </h2>
                <span className="text-[10px] font-extrabold text-amber-200 bg-[#0A0604]/85 border border-amber-400/55 rounded-full px-3 py-1">
                  {hasRsvp
                    ? `RSVP Confirmed · ${rsvpCount.toLocaleString()} going`
                    : adminBanner.scheduleText || 'Tonight 20:00 UTC · Tap for details & RSVP'}
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* ===================================================================
             DISPLAY LIVES SECTION (MY COUNTRY DEFAULT INDIA / ALL REGIONS)
             =================================================================== */}
        <section className="px-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold truncate">
                {displayScope === 'all'
                  ? 'Display Lives · All Regions'
                  : `Display Lives · ${countryFlagLookup(selectedCountry)} ${selectedCountry}`}
              </h2>
              <p className="text-[10px] font-semibold truncate" style={{ color: inkMuted }}>
                {displayScope === 'all'
                  ? `Showing live hosts across regions (${filteredDisplayHosts.length} live)`
                  : hasExactCountryMatches
                  ? `Showing live hosts in ${selectedCountry} (${filteredDisplayHosts.length} live)`
                  : `Showing regional live rooms near ${selectedCountry}`}
              </p>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="flex items-center gap-1 p-1 rounded-xl border shrink-0"
            >
              <button
                type="button"
                onClick={() => setDisplayScope('country')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                  displayScope === 'country'
                    ? 'bg-[#060606] text-[#FFFFFF]'
                    : isLightMode
                    ? 'text-[#060606]'
                    : 'text-white/80'
                }`}
              >
                My Country
              </button>
              <button
                type="button"
                onClick={() => setDisplayScope('all')}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-extrabold transition cursor-pointer ${
                  displayScope === 'all'
                    ? 'bg-[#060606] text-[#FFFFFF]'
                    : isLightMode
                    ? 'text-[#060606]'
                    : 'text-white/80'
                }`}
              >
                All Regions
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5">
            {filteredDisplayHosts.map((host) => {
              const followed = isUidFollowed(host.uid);
              return (
                <div
                  key={host.id}
                  style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                  className="rounded-3xl border overflow-hidden flex flex-col"
                >
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => handleOpenRoomCard(host)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        handleOpenRoomCard(host);
                      }
                    }}
                    className="cursor-pointer relative aspect-[9/16] max-h-[245px] bg-[#0E0E12] overflow-hidden"
                  >
                    <ResilientImage
                      src={host.stageImg}
                      alt={host.hostName}
                      fallbackLabel={host.hostName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E12]/85 via-transparent to-[#0E0E12]/25 pointer-events-none" />

                    <span className="px-2 py-0.5 rounded-full bg-[#0E0E12]/85 text-[#F6E27A] border border-[#D4AF37]/60 text-[8px] font-extrabold uppercase absolute top-2 left-2 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F6E27A] animate-pulse" />
                      <span>{host.realRoom ? 'LIVE NOW' : 'LIVE'}</span>
                    </span>

                    <span className="px-2 py-0.5 rounded-full bg-[#FFFFFF]/95 text-[#060606] text-[9px] font-mono font-extrabold absolute top-2 right-2">
                      {formatCompactCount(host.viewers)}
                    </span>

                    <div className="absolute bottom-2 inset-x-2 text-white">
                      <p className="text-[11px] font-extrabold text-white truncate">
                        {host.hostName}
                      </p>
                      <p className="text-[9px] font-bold text-white/85 truncate">
                        {host.flag} {host.country} · {host.topic}
                      </p>
                    </div>
                  </div>

                  <div
                    style={{ backgroundColor: surfaceBg }}
                    className="px-2.5 py-2 flex items-center justify-between gap-1.5"
                  >
                    <span
                      className="text-[10px] font-mono font-bold truncate"
                      style={{ color: inkMuted }}
                    >
                      ID {host.hostId}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleFollowToggle(host.uid, host.hostName)}
                      className={`px-2 py-0.5 rounded-lg text-[9px] font-extrabold shrink-0 transition cursor-pointer ${
                        followed
                          ? 'bg-[#FFFFFF] border border-[#D4AF37]/80 text-[#060606]'
                          : 'bg-[#060606] text-[#FFFFFF]'
                      }`}
                    >
                      {followed ? 'Following' : 'Follow'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* ===================================================================
           EVENT DETAILS & RSVP MODAL
           =================================================================== */}
      {eventModalOpen && (
        <div
          onClick={() => setEventModalOpen(false)}
          className="absolute inset-0 z-40 bg-black/45 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, borderColor: borderCol, color: inkPrimary }}
            className="w-full rounded-t-3xl border-t p-4 space-y-3 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-start justify-between gap-2">
              <div>
                <span
                  style={{ backgroundColor: surfaceBg, color: goldAccent }}
                  className="px-2 py-0.5 rounded-full border border-[#D4AF37]/70 text-[10px] font-extrabold"
                >
                  {adminBanner.tag || 'FEATURED SHOWCASE'}
                </span>
                <h3 className="text-base font-extrabold mt-1">
                  {adminBanner.title || 'MEEi Global Gala & Country Clash'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                aria-label="Close Event Modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-2xl border p-3 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <span className="font-semibold" style={{ color: inkMuted }}>
                  Schedule
                </span>
                <span className="font-mono font-extrabold">
                  {adminBanner.scheduleText || 'Tonight · 20:00 UTC'}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold" style={{ color: inkMuted }}>
                  Selected Country
                </span>
                <span className="font-extrabold" style={{ color: goldAccent }}>
                  {countryFlagLookup(selectedCountry)} {selectedCountry}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-semibold" style={{ color: inkMuted }}>
                  Confirmed RSVPs
                </span>
                <span className="font-mono font-extrabold">{rsvpCount.toLocaleString()}</span>
              </div>
              <p
                style={{ borderColor: borderCol, color: inkMuted }}
                className="text-[11px] font-medium pt-1 border-t"
              >
                Watch country creators battle live in GLOBAL LIVE HOUSE, send Admin Big-Screen
                Gifts, and lock in your RSVP spot.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setEventModalOpen(false)}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="py-2.5 rounded-2xl border text-xs font-extrabold cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = !hasRsvp;
                  setHasRsvp(next);
                  setRsvpCount((c) => c + (next ? 1 : -1));
                  onShowToast(next ? 'RSVP confirmed' : 'RSVP removed');
                }}
                className={`py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer ${
                  hasRsvp
                    ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#9A7214]'
                    : 'bg-[#060606] text-[#F6E27A]'
                }`}
              >
                {hasRsvp ? 'RSVP Confirmed ✓' : 'RSVP Now'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           STEP 1 ('More >'): COUNTRIES & REGIONS HUB
           =================================================================== */}
      {countriesHubOpen && (
        <div
          style={{ backgroundColor: canvasBg, color: inkPrimary }}
          className="absolute inset-0 z-50 flex flex-col overflow-hidden"
        >
          <div
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() => setCountriesHubOpen(false)}
              aria-label="Back to Live"
              style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <div className="flex items-center gap-1.5 min-w-0">
              <h1 className="text-sm font-extrabold truncate">Countries &amp; regions</h1>
              <span
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: goldAccent }}
                className="px-2 py-0.5 rounded-full border text-[10px] font-extrabold shrink-0"
              >
                {countryFlagLookup(selectedCountry)} {selectedCountry}
              </span>
            </div>

            <button
              type="button"
              onClick={() => setCountriesDirOpen(true)}
              aria-label="Search Countries"
              style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            >
              <Search className="w-4 h-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-6 p-3.5 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold">Popular Countries &amp; Regions</h2>
              <button
                type="button"
                onClick={() => setCountriesDirOpen(true)}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="px-2.5 py-1 rounded-full border text-[11px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <span>MORE</span>
                <ChevronRight className="w-3 h-3" style={{ color: goldAccent }} />
              </button>
            </div>

            <div className="grid grid-cols-4 gap-2.5">
              {POPULAR_COUNTRIES.map((c) => {
                const active = selectedCountry.toLowerCase() === c.name.toLowerCase();
                return (
                  <button
                    key={c.name}
                    type="button"
                    onClick={() => chooseCountry(c.name, c.flag, c.code)}
                    style={{
                      backgroundColor: active ? surfaceBg : cardBg,
                      borderColor: active ? '#D4AF37' : borderCol,
                    }}
                    className="p-2 rounded-2xl border flex flex-col items-center gap-1 transition cursor-pointer"
                  >
                    <span className="text-2xl leading-none">{c.flag}</span>
                    <span className="text-[10px] font-extrabold truncate w-full text-center">
                      {c.name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-extrabold">Live Hosts by Region</h3>
                <button
                  type="button"
                  onClick={() => setCountriesDirOpen(true)}
                  style={{ color: goldAccent }}
                  className="text-[11px] font-bold hover:underline cursor-pointer"
                >
                  All Countries &gt;
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {allDisplayHosts.slice(0, 6).map((h) => (
                  <button
                    key={h.id}
                    type="button"
                    onClick={() => {
                      setCountriesHubOpen(false);
                      handleOpenRoomCard(h);
                    }}
                    style={{ borderColor: borderCol, backgroundColor: surfaceBg }}
                    className="relative aspect-[3/4] rounded-2xl overflow-hidden border text-left cursor-pointer"
                  >
                    <ResilientImage
                      src={h.stageImg}
                      alt={h.hostName}
                      fallbackLabel={h.hostName}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                    <span className="px-1.5 py-0.5 rounded-full bg-[#FFFFFF]/95 text-[#060606] text-[8px] font-extrabold absolute bottom-1.5 left-1.5 flex items-center gap-1 max-w-[90%] truncate">
                      <span>{h.flag}</span>
                      <span className="truncate">{h.country}</span>
                    </span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================
           STEP 2 ('MORE >'): FULL COUNTRIES DIRECTORY (WATCH HISTORY + ASIA GRID)
           =================================================================== */}
      {countriesDirOpen && (
        <div
          style={{ backgroundColor: canvasBg, color: inkPrimary }}
          className="absolute inset-0 z-50 flex flex-col overflow-hidden"
        >
          <div
            style={{ backgroundColor: cardBg, borderColor: borderCol }}
            className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
          >
            <button
              type="button"
              onClick={() => setCountriesDirOpen(false)}
              aria-label="Back to Countries Hub"
              style={{ borderColor: borderCol, color: inkPrimary }}
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <h1 className="text-sm font-extrabold truncate">Countries &amp; regions</h1>
            <span className="w-8 h-8" />
          </div>

          <div
            style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
            className="px-3.5 py-2.5 border-b"
          >
            <div
              style={{ backgroundColor: cardBg, borderColor: borderCol }}
              className="flex items-center gap-2 rounded-2xl border px-3 py-1.5"
            >
              <Search className="w-3.5 h-3.5" style={{ color: inkMuted }} />
              <input
                type="text"
                value={countryQuery}
                onChange={(e) => setCountryQuery(e.target.value)}
                placeholder="Search country..."
                style={{ color: inkPrimary }}
                className="flex-1 bg-transparent text-xs font-bold focus:outline-none min-w-0"
              />
              {countryQuery && (
                <button
                  type="button"
                  onClick={() => setCountryQuery('')}
                  aria-label="Clear Country Search"
                  className="cursor-pointer"
                  style={{ color: inkMuted }}
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto no-scrollbar pb-6 p-3.5 space-y-5">
            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Clock className="w-3.5 h-3.5" />
                <h2 className="text-xs font-extrabold">Watch History</h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {watchHistory
                  .filter(
                    (c) =>
                      !countryQuery.trim() ||
                      c.name.toLowerCase().includes(countryQuery.trim().toLowerCase())
                  )
                  .map((item) => {
                    const active = selectedCountry.toLowerCase() === item.name.toLowerCase();
                    return (
                      <button
                        key={`wh_${item.name}`}
                        type="button"
                        onClick={() => chooseCountry(item.name, item.flag, item.code)}
                        style={{
                          backgroundColor: active ? '#060606' : cardBg,
                          borderColor: active ? '#060606' : borderCol,
                          color: active ? '#F6E27A' : inkPrimary,
                        }}
                        className="px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 truncate cursor-pointer"
                      >
                        {item.hot && <Flame className="w-3 h-3 text-[#D4AF37] shrink-0" />}
                        <span className="truncate">{item.name}</span>
                      </button>
                    );
                  })}
              </div>
            </section>

            <section className="space-y-2.5">
              <div className="flex items-center gap-2">
                <Crown className="w-3.5 h-3.5" />
                <h2 className="text-xs font-extrabold">Asia &amp; Regions</h2>
              </div>
              <div className="grid grid-cols-3 gap-2">
                {ASIA_COUNTRIES_GRID.filter(
                  (c) =>
                    !countryQuery.trim() ||
                    c.name.toLowerCase().includes(countryQuery.trim().toLowerCase())
                ).map((item) => {
                  const active = selectedCountry.toLowerCase() === item.name.toLowerCase();
                  return (
                    <button
                      key={`asia_${item.name}`}
                      type="button"
                      onClick={() => chooseCountry(item.name, item.flag, item.code)}
                      style={{
                        backgroundColor: active ? '#060606' : cardBg,
                        borderColor: active ? '#060606' : borderCol,
                        color: active ? '#F6E27A' : inkPrimary,
                      }}
                      className="px-2.5 py-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 truncate cursor-pointer"
                    >
                      {item.hot && <Flame className="w-3 h-3 text-[#D4AF37] shrink-0" />}
                      <span className="truncate">{item.name}</span>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* ===================================================================
           LIVE ROOM MODAL (Dark Frosted Comments + Gift Box + Heart Reaction)
           =================================================================== */}
      {activeRoomModal && (
        <div
          style={{ backgroundColor: canvasBg, color: inkPrimary }}
          className="absolute inset-0 z-50 flex flex-col justify-between p-3.5"
        >
          <div
            style={{ borderColor: borderCol }}
            className="flex items-center justify-between gap-2 border-b pb-2.5"
          >
            <button
              type="button"
              onClick={() => {
                setActiveRoomModal(null);
                onOpenProfile?.();
              }}
              className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                <ResilientImage
                  src={activeRoomModal.avatar}
                  alt={activeRoomModal.hostName}
                  fallbackLabel={activeRoomModal.hostName}
                  className="w-full h-full rounded-full object-cover bg-[#F8F7F4]"
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1.5">
                  <p className="text-xs font-extrabold truncate">{activeRoomModal.hostName}</p>
                  <span
                    style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                    className="px-1.5 py-0.5 rounded-full border text-[9px] font-extrabold shrink-0"
                  >
                    {activeRoomModal.flag} {activeRoomModal.country}
                  </span>
                </div>
                <p
                  className="text-[10px] font-mono font-bold truncate"
                  style={{ color: goldAccent }}
                >
                  ID {activeRoomModal.hostId} · {formatCompactCount(activeRoomModal.viewers)}{' '}
                  viewers · {formatCompactCount(activeRoomModal.beans)} beans
                </p>
              </div>
            </button>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() =>
                  handleFollowToggle(activeRoomModal.uid, activeRoomModal.hostName)
                }
                className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold transition cursor-pointer ${
                  isUidFollowed(activeRoomModal.uid)
                    ? 'bg-[#F8F7F4] border border-[#D4AF37]/80 text-[#060606]'
                    : 'bg-[#060606] text-[#F6E27A]'
                }`}
              >
                {isUidFollowed(activeRoomModal.uid) ? 'Following' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={() => setActiveRoomModal(null)}
                aria-label="Close Room"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            style={{ borderColor: borderCol }}
            className="relative my-auto w-full aspect-[9/16] max-h-[450px] rounded-3xl overflow-hidden border bg-[#0E0E12] flex flex-col justify-between p-3"
          >
            <ResilientImage
              src={activeRoomModal.stageImg}
              alt={activeRoomModal.hostName}
              fallbackLabel={activeRoomModal.hostName}
              className="absolute inset-0 w-full h-full object-cover opacity-85"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0E0E12]/88 via-transparent to-[#0E0E12]/35 pointer-events-none" />

            <div className="relative z-10 flex items-center justify-between">
              <span className="px-2.5 py-0.5 rounded-full bg-[#0E0E12]/85 text-[#F6E27A] border border-[#D4AF37]/60 text-[9px] font-extrabold uppercase flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-[#F6E27A] animate-pulse" />
                <span>LIVE</span>
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-[#0E0E12]/80 text-[#FFFDF7] border border-[#F6E27A]/30 text-[9px] font-extrabold truncate max-w-[65%]">
                {activeRoomModal.topic}
              </span>
            </div>

            {roomModalHearts.length > 0 && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden z-20">
                {roomModalHearts.map((h) => (
                  <div
                    key={h.id}
                    className="meei-particle-emoji"
                    style={{ right: `${h.rightPx}px`, bottom: '12px' }}
                  >
                    {h.emoji}
                  </div>
                ))}
              </div>
            )}

            {roomGiftBanner && (
              <div className="relative z-20 self-center px-3 py-1 rounded-full bg-[#0E0E12] text-[#F6E27A] border border-[#D4AF37] text-[11px] font-extrabold">
                {roomGiftBanner}
              </div>
            )}

            <div className="relative z-10 max-h-28 overflow-y-auto no-scrollbar space-y-1.5">
              {activeRoomModal.comments.slice(-5).map((msg) => (
                <div
                  key={msg.id}
                  className="self-start px-3 py-1.5 rounded-2xl text-[10px] max-w-[94%] flex items-baseline gap-1.5 bg-[#0E0E12]/78 backdrop-blur-md border border-[#D4AF37]/35 text-[#FFFDF7]"
                >
                  <span className="font-extrabold text-[#F6E27A] shrink-0">{msg.user}:</span>
                  <span className="font-medium text-[#FFFDF7] break-words">{msg.text}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-1">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setGiftBoxOpen(true)}
                className="flex-1 py-2 rounded-2xl bg-[#060606] text-[#F6E27A] border border-[#D4AF37]/75 text-xs font-extrabold cursor-pointer"
              >
                🎁 Open Admin Live Gift Box
              </button>
              <button
                type="button"
                onClick={() => setDiamondShopOpen(true)}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="px-3 py-2 rounded-2xl border text-xs font-mono font-extrabold cursor-pointer"
              >
                💎 {effectiveDiamonds.toLocaleString()}
              </button>
            </div>

            <form onSubmit={handleSendRoomModalComment} className="flex items-center gap-2">
              <input
                type="text"
                value={roomModalInput}
                onChange={(e) => setRoomModalInput(e.target.value)}
                placeholder="Write a comment..."
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="flex-1 rounded-full border px-3.5 py-2 text-xs font-semibold focus:outline-none min-w-0"
              />
              <button
                type="button"
                onClick={() => spawnRoomHeart('💛')}
                aria-label="Send Heart"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                className="w-9 h-9 rounded-full border text-[#B88B1E] flex items-center justify-center shrink-0 cursor-pointer"
              >
                <Heart className="w-4 h-4" />
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-full bg-[#060606] text-[#F6E27A] text-xs font-extrabold shrink-0 cursor-pointer"
              >
                Send
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================
           UPCOMING HOST MAIN PROFILE MODAL
           =================================================================== */}
      {upcomingProfileTarget && (
        <div
          onClick={() => setUpcomingProfileTarget(null)}
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex items-end"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, borderColor: 'rgba(212, 175, 55, 0.8)', color: inkPrimary }}
            className="w-full rounded-t-3xl border-t p-4 space-y-3.5 shadow-2xl"
          >
            <div className="w-10 h-1 rounded-full bg-white/20 mx-auto" />
            <div className="flex items-start justify-between gap-2.5">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-14 h-14 rounded-full p-[2px] bg-gradient-to-br from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                  <ResilientImage
                    src={upcomingProfileTarget.avatar}
                    alt={upcomingProfileTarget.hostName}
                    fallbackLabel={upcomingProfileTarget.hostName}
                    className="w-full h-full rounded-full object-cover bg-[#F8F7F4]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span
                      style={{ backgroundColor: surfaceBg, color: goldAccent }}
                      className="px-2 py-0.5 rounded-full border border-[#D4AF37]/70 text-[9px] font-extrabold uppercase"
                    >
                      UPCOMING HOST
                    </span>
                    <span
                      style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
                      className="px-2 py-0.5 rounded-full border text-[9px] font-extrabold truncate"
                    >
                      {upcomingProfileTarget.flag} {upcomingProfileTarget.country}
                    </span>
                  </div>
                  <h3 className="text-base font-extrabold truncate mt-1">
                    {upcomingProfileTarget.hostName}
                  </h3>
                  <p className="text-[11px] font-mono font-bold truncate" style={{ color: inkMuted }}>
                    Host ID: {upcomingProfileTarget.hostId}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setUpcomingProfileTarget(null)}
                aria-label="Close Host Profile"
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-2xl border p-3 space-y-2 text-xs"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold" style={{ color: inkMuted }}>
                  Schedule Slot
                </span>
                <span className="font-mono font-extrabold text-right" style={{ color: goldAccent }}>
                  {upcomingProfileTarget.startIn} · {upcomingProfileTarget.slotTime}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold" style={{ color: inkMuted }}>
                  Show Topic
                </span>
                <span className="font-extrabold text-right truncate">
                  {upcomingProfileTarget.topic}
                </span>
              </div>
              <div className="pt-1.5 border-t space-y-1" style={{ borderColor: borderCol }}>
                <p className="text-[10px] font-extrabold uppercase tracking-wider" style={{ color: goldAccent }}>
                  Bio &amp; Highlights
                </p>
                <p className="text-[11px] font-medium leading-relaxed" style={{ color: inkMuted }}>
                  {upcomingProfileTarget.bio}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  const id = upcomingProfileTarget.id;
                  const hostName = upcomingProfileTarget.hostName;
                  setRemindedIds((prev) => {
                    const next = !prev[id];
                    onShowToast(next ? `Reminder set for ${hostName}` : `Reminder removed`);
                    return { ...prev, [id]: next };
                  });
                }}
                className={`py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer ${
                  remindedIds[upcomingProfileTarget.id]
                    ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#9A7214]'
                    : 'bg-[#F8F7F4] border border-[#ECEAE4] text-[#060606]'
                }`}
              >
                {remindedIds[upcomingProfileTarget.id] ? 'Reminded ✓' : 'Remind Me'}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleFollowToggle(upcomingProfileTarget.uid, upcomingProfileTarget.hostName)
                }
                className={`py-2.5 rounded-2xl text-xs font-extrabold transition cursor-pointer ${
                  isUidFollowed(upcomingProfileTarget.uid)
                    ? 'bg-[#F8F7F4] border border-[#D4AF37] text-[#060606]'
                    : 'bg-[#060606] text-[#F6E27A]'
                }`}
              >
                {isUidFollowed(upcomingProfileTarget.uid) ? 'Following ✓' : 'Follow'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setUpcomingProfileTarget(null);
                  onOpenProfile?.();
                }}
                style={{ backgroundColor: surfaceBg, borderColor: borderCol, color: inkPrimary }}
                className="py-2.5 rounded-2xl border text-xs font-extrabold flex items-center justify-center gap-1 cursor-pointer"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>Profile</span>
              </button>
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
        hostName={(activeRoomModal || stageHost).hostName}
        hostFlag={(activeRoomModal || stageHost).flag}
        theme={theme}
        sending={sendingGift}
        isAdmin={isAdmin}
        onOpenAdminGifts={() => onOpenSaAdminPanel?.('gift_box')}
        onOpenTopUp={() => {
          setGiftBoxOpen(false);
          setDiamondShopOpen(true);
        }}
        onSendGift={handleSendVirtualGift}
      />

      {diamondShopOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-3 max-w-[430px] mx-auto"
          onClick={() => setDiamondShopOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ backgroundColor: cardBg, borderColor: borderCol, color: inkPrimary }}
            className="w-full rounded-t-3xl sm:rounded-3xl border p-4 space-y-3 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <p
                  className="text-[10px] font-black uppercase tracking-wider"
                  style={{ color: goldAccent }}
                >
                  MEEi Diamond Store · +18% GST
                </p>
                <h4 className="text-sm font-black">Recharge Diamonds &amp; Coins</h4>
              </div>
              <button
                type="button"
                onClick={() => setDiamondShopOpen(false)}
                style={{ backgroundColor: surfaceBg, color: inkPrimary }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
                aria-label="Close Diamond Store"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderCol }}
              className="rounded-xl border px-3 py-2 flex items-center justify-between text-xs"
            >
              <span style={{ color: inkMuted }}>Current Balance</span>
              <span className="font-black tabular-nums" style={{ color: goldAccent }}>
                💎 {effectiveDiamonds.toLocaleString()}
              </span>
            </div>

            <div className="space-y-2 max-h-[55vh] overflow-y-auto no-scrollbar">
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
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-black">
                          💎 {coins.toLocaleString()} · {pack.label}
                        </span>
                        {pack.bonusDiamonds > 0 && (
                          <span className="px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-500 text-[9px] font-black">
                            +{pack.bonusDiamonds} Bonus
                          </span>
                        )}
                      </div>
                      <p className="text-[10.5px] tabular-nums mt-0.5" style={{ color: inkMuted }}>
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
                        onShowToast(
                          `Added ${coins.toLocaleString()} Diamonds · Paid ₹${gst.totalAmount} (incl. 18% GST)`
                        );
                        setDiamondShopOpen(false);
                      }}
                      className="px-3 py-2 rounded-xl golden-shine-btn text-[11px] font-black shrink-0 tabular-nums cursor-pointer"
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
