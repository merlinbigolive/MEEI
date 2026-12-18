import React, { useMemo, useState } from 'react';
import {
  Bookmark,
  Clapperboard,
  Crown,
  Film,
  Image as ImageIcon,
  Heart,
  MessageCircle,
  Pause,
  Play,
  Radio,
  Repeat2,
  Search,
  Send,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { CreatorProfile, CreatorTheme, UserPostRecord } from '../types/creator';
import { LiveStreamItem } from './AppTabsContent';
import type { ProfileMediaItem } from './DevicePreviewFrame';
import { ResilientImage } from './ResilientImage';

type SearchCategoryFilter = 'all' | 'creators' | 'reels' | 'videos' | 'portraits';
type SearchSortMode = 'Top' | 'Popular' | 'ID';

interface SearchCreatorItem {
  id: string;
  uid: string;
  numericId: string;
  handle: string;
  name: string;
  category: string;
  bio: string;
  followers: number;
  postsCount: number;
  avatar: string;
  isSelf?: boolean;
}

interface SearchReelItem {
  id: string;
  title: string;
  creator: string;
  creatorUid?: string;
  handle: string;
  numericId: string;
  views: number;
  playing: boolean;
  muted: boolean;
  thumb: string;
  posterUrl?: string;
  isVideoFile?: boolean;
}

interface SearchLongVideoItem {
  id: string;
  title: string;
  caption: string;
  creator: string;
  creatorUid: string;
  creatorAvatar: string;
  handle: string;
  numericId: string;
  duration: string;
  views: number;
  mediaUrl: string;
  posterUrl?: string;
  isVideoFile?: boolean;
}

interface SearchPortraitPost {
  id: string;
  creatorId: string;
  creatorUid: string;
  username: string;
  handle: string;
  numericId: string;
  avatar: string;
  photo: string;
  location: string;
  liked: boolean;
  reposted: boolean;
  saved: boolean;
  likes: number;
  reposts: number;
  caption: string;
  fullCaption: string;
  translated: string;
  expanded: boolean;
  isTranslated: boolean;
}

interface SearchCommentItem {
  author: string;
  text: string;
  time: string;
}

interface MeeiSearchViewProps {
  theme: CreatorTheme;
  isLightMode?: boolean;
  isStandaloneMobile?: boolean;
  profile: CreatorProfile;
  currentUserUid?: string;
  meeiPublicId: string;
  uploadedMediaItems: ProfileMediaItem[];
  userPosts?: UserPostRecord[];
  liveStreams: LiveStreamItem[];
  followedUids: string[];
  onToggleFollow: (targetUid: string, nextFollow: boolean) => void;
  onOpenProfile: () => void;
  onOpenAuthorProfile?: (author: {
    uid: string;
    name: string;
    avatar: string;
    publicId: string;
    bio?: string;
  }) => void;
  onOpenLiveStream: (stream: LiveStreamItem) => void;
  onMessageCreator?: () => void;
  onShowToast: (msg: string) => void;
}

const INITIAL_CREATORS: SearchCreatorItem[] = [
  {
    id: 'c-1',
    uid: 'creator_aarohi',
    numericId: '104829',
    handle: '@aarohi.live',
    name: 'Aarohi Sharma',
    category: 'Portrait & Live Host',
    bio: 'Editorial 3:4 portraits, acoustic reels, and high-energy live sessions on MEEi.',
    followers: 128400,
    postsCount: 94,
    avatar:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'c-2',
    uid: 'creator_meera',
    numericId: '884152',
    handle: '@meera_art',
    name: 'Meera Kapoor',
    category: '3:4 Portrait Photographer',
    bio: 'Natural daylight portraits, warm film tones, and curated studio collections.',
    followers: 84200,
    postsCount: 142,
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'c-3',
    uid: 'creator_jeevraj',
    numericId: '884198',
    handle: '@jeevraj_881',
    name: 'Jeevraj Comedian',
    category: 'Reels & Stage Creator',
    bio: 'High-energy stage reels, expressive comedy clips, and community showcases.',
    followers: 215600,
    postsCount: 178,
    avatar:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'c-4',
    uid: 'creator_ankit',
    numericId: '884231',
    handle: '@ankit_109',
    name: 'Ankit Singhh',
    category: 'Sound & Video Creator',
    bio: 'Clean studio beats, rhythm edits, and vertical reels crafted for mobile.',
    followers: 63900,
    postsCount: 68,
    avatar:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
  },
  {
    id: 'c-5',
    uid: 'creator_tara',
    numericId: '884305',
    handle: '@tara_studio',
    name: 'Tara Verma',
    category: 'Editorial & Reels',
    bio: 'Minimalist street frames, vertical reels, and visual storytelling.',
    followers: 95100,
    postsCount: 112,
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
  },
];

const INITIAL_REELS: SearchReelItem[] = [
  {
    id: 'r-1',
    title: 'Golden Stage Cut',
    creator: 'Aarohi Sharma',
    handle: '@aarohi.live',
    numericId: '104829',
    views: 943200,
    playing: true,
    muted: true,
    thumb:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'r-2',
    title: 'Crowd Showcase Reel',
    creator: 'Jeevraj Comedian',
    handle: '@jeevraj_881',
    numericId: '884198',
    views: 1420000,
    playing: false,
    muted: true,
    thumb:
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'r-3',
    title: 'Studio Beat Drop',
    creator: 'Ankit Singhh',
    handle: '@ankit_109',
    numericId: '884231',
    views: 676500,
    playing: false,
    muted: true,
    thumb:
      'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=720&q=80',
  },
  {
    id: 'r-4',
    title: 'Morning Walk Frame',
    creator: 'Tara Verma',
    handle: '@tara_studio',
    numericId: '884305',
    views: 518900,
    playing: false,
    muted: true,
    thumb:
      'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=720&q=80',
  },
];

const INITIAL_PORTRAITS: SearchPortraitPost[] = [
  {
    id: 'pp-1',
    creatorId: 'c-2',
    creatorUid: 'creator_meera',
    username: 'Meera Kapoor',
    handle: '@meera_art',
    numericId: '884152',
    avatar:
      'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
    photo:
      'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=900&q=80',
    location: 'New Delhi · #Portrait',
    liked: false,
    reposted: false,
    saved: false,
    likes: 18420,
    reposts: 612,
    caption: 'Soft afternoon portrait in crisp 3:4 framing with clean natural light.',
    fullCaption:
      'Soft afternoon portrait in crisp 3:4 framing with clean natural light and zero clutter #Portrait #MEEi.',
    translated: 'Translated: Soft afternoon portrait in 3:4 framing with natural daylight.',
    expanded: false,
    isTranslated: false,
  },
  {
    id: 'pp-2',
    creatorId: 'c-1',
    creatorUid: 'creator_aarohi',
    username: 'Aarohi Sharma',
    handle: '@aarohi.live',
    numericId: '104829',
    avatar:
      'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80',
    photo:
      'https://images.unsplash.com/photo-1529626455594-4ff0802cfb7e?auto=format&fit=crop&w=900&q=80',
    location: 'Mumbai · #Editorial',
    liked: false,
    reposted: false,
    saved: true,
    likes: 24910,
    reposts: 940,
    caption: 'Backstage 3:4 portrait before tonight’s live session on MEEi.',
    fullCaption:
      'Backstage 3:4 portrait before tonight’s live session on MEEi #Editorial #LiveCreator.',
    translated: 'Translated: Backstage 3:4 portrait ahead of tonight’s live broadcast.',
    expanded: false,
    isTranslated: false,
  },
  {
    id: 'pp-3',
    creatorId: 'c-5',
    creatorUid: 'creator_tara',
    username: 'Tara Verma',
    handle: '@tara_studio',
    numericId: '884305',
    avatar:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    photo:
      'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=900&q=80',
    location: 'Bengaluru · #Portrait',
    liked: false,
    reposted: false,
    saved: false,
    likes: 15340,
    reposts: 408,
    caption: 'Clean monochrome-inspired street portrait framed in 3:4.',
    fullCaption:
      'Clean street portrait framed in 3:4 with sharp focus and balanced highlights #Portrait.',
    translated: 'Translated: Clean street portrait framed in 3:4 with balanced highlights.',
    expanded: false,
    isTranslated: false,
  },
];

const INITIAL_COMMENTS: Record<string, SearchCommentItem[]> = {
  'pp-1': [
    { author: '@aarohi_live', text: 'So clean! That natural lighting is spot on.', time: '5m' },
    { author: '@ankit_109', text: '3:4 framing looks super sharp.', time: '2m' },
  ],
  'pp-2': [{ author: '@meera_art', text: 'Ready for the live showcase!', time: '9m' }],
  'pp-3': [{ author: '@jeevraj_881', text: 'Great composition.', time: '15m' }],
};

const formatCompactNumber = (num: number): string => {
  if (num >= 1000000) return `${(num / 1000000).toFixed(1).replace(/\.0$/, '')}M`;
  if (num >= 1000) return `${(num / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  return String(num);
};

const matchesQuery = (fields: Array<string | undefined>, term: string): boolean => {
  if (!term) return true;
  const cleanTerm = term.trim().toLowerCase().replace(/^[@#]/, '');
  if (!cleanTerm) return true;
  return fields.some((f) => String(f || '').toLowerCase().includes(cleanTerm));
};

export const MeeiSearchView: React.FC<MeeiSearchViewProps> = ({
  theme,
  isLightMode = false,
  isStandaloneMobile = false,
  profile,
  currentUserUid,
  meeiPublicId,
  uploadedMediaItems,
  userPosts = [],
  liveStreams,
  followedUids,
  onToggleFollow,
  onOpenProfile,
  onOpenAuthorProfile,
  onOpenLiveStream,
  onMessageCreator,
  onShowToast,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<SearchCategoryFilter>('all');
  const sortModes: SearchSortMode[] = ['Top', 'Popular', 'ID'];
  const [sortModeIdx, setSortModeIdx] = useState(0);

  const [reelsState, setReelsState] = useState<SearchReelItem[]>(INITIAL_REELS);
  const [portraitsState, setPortraitsState] = useState<SearchPortraitPost[]>(INITIAL_PORTRAITS);
  const [commentsMap, setCommentsMap] = useState<Record<string, SearchCommentItem[]>>(INITIAL_COMMENTS);

  const [reelViewerId, setReelViewerId] = useState<string | null>(null);
  const [activeLongVideoId, setActiveLongVideoId] = useState<string | null>(null);
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [savedModalOpen, setSavedModalOpen] = useState(false);
  const [quickViewCreatorId, setQuickViewCreatorId] = useState<string | null>(null);

  const selfHandle = useMemo(() => {
    const clean = (profile.name || 'creator').toLowerCase().replace(/[^a-z0-9]/g, '');
    return `@${clean || 'meei_creator'}`;
  }, [profile.name]);

  const numericIdFromPublic = useMemo(() => {
    const digits = (meeiPublicId || '').replace(/[^0-9]/g, '');
    return digits || '100001';
  }, [meeiPublicId]);

  // Surface tokens aligned with Gala Gold Lite vs Espresso Gold Shine
  const surfaceCanvas = isLightMode ? '#FBF8F3' : theme.canvasBg;
  const surfaceCard = isLightMode ? '#FFFFFF' : theme.cardBg;
  const surfaceElevated = isLightMode ? '#F3EDE3' : theme.elevBg;
  const borderHairline = isLightMode ? 'rgba(184, 134, 45, 0.34)' : theme.borderSubtle;
  const textPrimary = isLightMode ? '#1B1410' : '#FFFFFF';
  const textMuted = isLightMode ? '#3E3024' : '#E5DCD3';
  const goldAccent = isLightMode ? '#9A6708' : theme.accentColor;

  // Merge user profile + posting Firestore authors + live hosts + curated creators
  const allCreators = useMemo<SearchCreatorItem[]>(() => {
    const selfItem: SearchCreatorItem = {
      id: 'c-self',
      uid: currentUserUid || 'creator_profile',
      numericId: meeiPublicId || numericIdFromPublic,
      handle: selfHandle,
      name: profile.name,
      category: `${profile.tagline || 'Creator'} · Your Profile`,
      bio: profile.bio || 'Official MEEi Creator Profile',
      followers: 24800,
      postsCount: uploadedMediaItems.length,
      avatar: profile.avatarUrl,
      isSelf: true,
    };

    const existingUids = new Set<string>([selfItem.uid, 'creator_profile']);
    const communityCreators: SearchCreatorItem[] = [];
    const postCountByUid: Record<string, number> = {};
    for (const p of userPosts) {
      postCountByUid[p.authorUid] = (postCountByUid[p.authorUid] || 0) + 1;
    }

    for (const p of userPosts) {
      if (existingUids.has(p.authorUid)) continue;
      existingUids.add(p.authorUid);
      communityCreators.push({
        id: `c-user-${p.authorUid}`,
        uid: p.authorUid,
        numericId: p.authorPublicId || p.authorUid.slice(0, 8),
        handle: `@${p.authorName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator'}`,
        name: p.authorName,
        category: 'MEEi Community Creator',
        bio: `Active MEEi creator · ${postCountByUid[p.authorUid] || 1} published posts`,
        followers: 1200 + (postCountByUid[p.authorUid] || 1) * 150,
        postsCount: postCountByUid[p.authorUid] || 1,
        avatar: p.authorAvatar || profile.avatarUrl,
      });
    }

    const existingNames = new Set([
      selfItem.name.toLowerCase(),
      ...communityCreators.map((c) => c.name.toLowerCase()),
      ...INITIAL_CREATORS.map((c) => c.name.toLowerCase()),
    ]);

    const liveCreators: SearchCreatorItem[] = liveStreams
      .filter((s) => s.hostName && !existingNames.has(s.hostName.toLowerCase()))
      .slice(0, 4)
      .map((s, idx) => ({
        id: `c-live-${s.id}`,
        uid: `live_${s.id}`,
        numericId: String(885100 + idx),
        handle: `@${s.hostName.toLowerCase().replace(/[^a-z0-9]/g, '')}`,
        name: s.hostName,
        category: `Live Now · ${s.category}`,
        bio: s.title,
        followers: 31200 + s.viewers * 12,
        postsCount: 24 + idx * 5,
        avatar: s.hostAvatar,
      }));

    return [selfItem, ...communityCreators, ...liveCreators, ...INITIAL_CREATORS];
  }, [
    currentUserUid,
    meeiPublicId,
    numericIdFromPublic,
    selfHandle,
    profile.name,
    profile.tagline,
    profile.bio,
    profile.avatarUrl,
    uploadedMediaItems.length,
    userPosts,
    liveStreams,
  ]);

  // Merge Firestore userPosts reels + local uploaded reels + curated Reels
  const mergedReels = useMemo<SearchReelItem[]>(() => {
    const cloudReels: SearchReelItem[] = userPosts
      .filter((p) => p.kind === 'reel')
      .map((p) => {
        const override = reelsState.find((r) => r.id === p.postId);
        return (
          override || {
            id: p.postId,
            title: p.title,
            creator: p.authorName,
            creatorUid: p.authorUid,
            handle: `@${p.authorName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator'}`,
            numericId: p.authorPublicId,
            views: Math.max(1, p.viewsCount || 120),
            playing: false,
            muted: true,
            thumb: p.mediaUrl,
            posterUrl: p.posterUrl,
            isVideoFile: p.isVideo,
          }
        );
      });
    const cloudIds = new Set(cloudReels.map((r) => r.id));

    const userReels: SearchReelItem[] = uploadedMediaItems
      .filter((m) => m.kind === 'reel' && !cloudIds.has(m.id))
      .map((m) => {
        const override = reelsState.find((r) => r.id === m.id);
        return (
          override || {
            id: m.id,
            title: m.title,
            creator: m.authorName || profile.name,
            creatorUid: m.authorUid || currentUserUid || 'creator_profile',
            handle: selfHandle,
            numericId: m.authorPublicId || meeiPublicId || numericIdFromPublic,
            views: 1200,
            playing: false,
            muted: true,
            thumb: m.mediaUrl,
            posterUrl: m.posterUrl,
            isVideoFile: m.isVideo,
          }
        );
      });
    const userIds = new Set([...cloudIds, ...userReels.map((r) => r.id)]);
    return [...cloudReels, ...userReels, ...reelsState.filter((r) => !userIds.has(r.id))];
  }, [
    userPosts,
    uploadedMediaItems,
    reelsState,
    profile.name,
    currentUserUid,
    selfHandle,
    meeiPublicId,
    numericIdFromPublic,
  ]);

  // Merge Firestore userPosts long_video + local uploaded long_video
  const mergedLongVideos = useMemo<SearchLongVideoItem[]>(() => {
    const cloudVideos: SearchLongVideoItem[] = userPosts
      .filter((p) => p.kind === 'long_video')
      .map((p) => ({
        id: p.postId,
        title: p.title,
        caption: p.caption || p.title,
        creator: p.authorName,
        creatorUid: p.authorUid,
        creatorAvatar: p.authorAvatar || profile.avatarUrl,
        handle: `@${p.authorName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator'}`,
        numericId: p.authorPublicId,
        duration: p.duration || '06:40',
        views: Math.max(1, p.viewsCount || 180),
        mediaUrl: p.mediaUrl,
        posterUrl: p.posterUrl,
        isVideoFile: p.isVideo,
      }));
    const cloudIds = new Set(cloudVideos.map((v) => v.id));
    const localVideos: SearchLongVideoItem[] = uploadedMediaItems
      .filter((m) => m.kind === 'long_video' && !cloudIds.has(m.id))
      .map((m) => ({
        id: m.id,
        title: m.title,
        caption: m.caption || m.title,
        creator: m.authorName || profile.name,
        creatorUid: m.authorUid || currentUserUid || 'creator_profile',
        creatorAvatar: m.authorAvatar || profile.avatarUrl,
        handle: selfHandle,
        numericId: m.authorPublicId || meeiPublicId || numericIdFromPublic,
        duration: m.duration || '06:40',
        views: 420,
        mediaUrl: m.mediaUrl,
        posterUrl: m.posterUrl,
        isVideoFile: m.isVideo,
      }));
    return [...cloudVideos, ...localVideos];
  }, [userPosts, uploadedMediaItems, profile.name, profile.avatarUrl, currentUserUid, selfHandle, meeiPublicId, numericIdFromPublic]);

  // Merge Firestore userPosts photos + local uploaded posts + curated 3:4 portrait posts
  const mergedPortraits = useMemo<SearchPortraitPost[]>(() => {
    const cloudPhotos: SearchPortraitPost[] = userPosts
      .filter((p) => p.kind === 'post')
      .map((p) => {
        const override = portraitsState.find((x) => x.id === p.postId);
        return (
          override || {
            id: p.postId,
            creatorId: p.authorUid === currentUserUid ? 'c-self' : `c-user-${p.authorUid}`,
            creatorUid: p.authorUid,
            username: p.authorName,
            handle: `@${p.authorName.toLowerCase().replace(/[^a-z0-9]/g, '') || 'creator'}`,
            numericId: p.authorPublicId,
            avatar: p.authorAvatar || profile.avatarUrl,
            photo: p.mediaUrl,
            location: p.title || 'MEEi Photo Post',
            liked: false,
            reposted: false,
            saved: false,
            likes: p.likesCount || 0,
            reposts: 0,
            caption: p.caption || p.title,
            fullCaption: `${p.title}${p.caption && p.caption !== p.title ? ` — ${p.caption}` : ''}`,
            translated: `Translated: ${p.caption || p.title}`,
            expanded: false,
            isTranslated: false,
          }
        );
      });
    const cloudIds = new Set(cloudPhotos.map((p) => p.id));

    const userPortraits: SearchPortraitPost[] = uploadedMediaItems
      .filter((m) => m.kind === 'post' && !cloudIds.has(m.id))
      .map((m) => {
        const override = portraitsState.find((p) => p.id === m.id);
        return (
          override || {
            id: m.id,
            creatorId: 'c-self',
            creatorUid: m.authorUid || currentUserUid || 'creator_profile',
            username: m.authorName || profile.name,
            handle: selfHandle,
            numericId: m.authorPublicId || meeiPublicId || numericIdFromPublic,
            avatar: m.authorAvatar || profile.avatarUrl,
            photo: m.mediaUrl,
            location: m.title || 'Your Profile · #Photo',
            liked: false,
            reposted: false,
            saved: false,
            likes: 128,
            reposts: 14,
            caption: m.caption || m.title,
            fullCaption: `${m.caption || m.title} #MEEi #Photo`,
            translated: `Translated: ${m.caption || m.title}`,
            expanded: false,
            isTranslated: false,
          }
        );
      });
    const userIds = new Set([...cloudIds, ...userPortraits.map((p) => p.id)]);
    return [...cloudPhotos, ...userPortraits, ...portraitsState.filter((p) => !userIds.has(p.id))];
  }, [
    userPosts,
    uploadedMediaItems,
    portraitsState,
    currentUserUid,
    profile.name,
    profile.avatarUrl,
    selfHandle,
    meeiPublicId,
    numericIdFromPublic,
  ]);

  const sortBy = sortModes[sortModeIdx];

  const filteredCreators = useMemo(() => {
    return allCreators
      .filter((c) => matchesQuery([c.name, c.handle, c.numericId, c.category, c.bio], query))
      .sort((a, b) => {
        if (sortBy === 'Popular') return b.followers - a.followers;
        if (sortBy === 'ID') return a.numericId.localeCompare(b.numericId);
        return 0;
      });
  }, [allCreators, query, sortBy]);

  const filteredReels = useMemo(() => {
    return mergedReels
      .filter((r) => matchesQuery([r.title, r.creator, r.handle, r.numericId], query))
      .sort((a, b) => {
        if (sortBy === 'Popular') return b.views - a.views;
        if (sortBy === 'ID') return a.numericId.localeCompare(b.numericId);
        return 0;
      });
  }, [mergedReels, query, sortBy]);

  const filteredLongVideos = useMemo(() => {
    return mergedLongVideos
      .filter((v) => matchesQuery([v.title, v.caption, v.creator, v.handle, v.numericId], query))
      .sort((a, b) => {
        if (sortBy === 'Popular') return b.views - a.views;
        if (sortBy === 'ID') return a.numericId.localeCompare(b.numericId);
        return 0;
      });
  }, [mergedLongVideos, query, sortBy]);

  const filteredPortraits = useMemo(() => {
    return mergedPortraits
      .filter((p) =>
        matchesQuery([p.username, p.handle, p.numericId, p.location, p.caption, p.fullCaption], query)
      )
      .sort((a, b) => {
        if (sortBy === 'Popular') return b.likes - a.likes;
        if (sortBy === 'ID') return a.numericId.localeCompare(b.numericId);
        return 0;
      });
  }, [mergedPortraits, query, sortBy]);

  const showCreators = (category === 'all' || category === 'creators') && filteredCreators.length > 0;
  const showReels = (category === 'all' || category === 'reels') && filteredReels.length > 0;
  const showVideos = (category === 'all' || category === 'videos') && filteredLongVideos.length > 0;
  const showPortraits = (category === 'all' || category === 'portraits') && filteredPortraits.length > 0;
  const visibleTotal =
    (showCreators ? filteredCreators.length : 0) +
    (showReels ? filteredReels.length : 0) +
    (showVideos ? filteredLongVideos.length : 0) +
    (showPortraits ? filteredPortraits.length : 0);

  const savedPortraits = useMemo(
    () => mergedPortraits.filter((p) => p.saved),
    [mergedPortraits]
  );

  const isFollowingUid = (uid: string) => followedUids.includes(uid);

  const handleToggleCreatorFollow = (creator: SearchCreatorItem) => {
    if (creator.isSelf) {
      onOpenProfile();
      return;
    }
    const next = !isFollowingUid(creator.uid);
    onToggleFollow(creator.uid, next);
    onShowToast(next ? `Following ${creator.name}` : `Unfollowed ${creator.name}`);
  };

  const upsertReelOverride = (reel: SearchReelItem, updater: (r: SearchReelItem) => SearchReelItem) => {
    setReelsState((prev) => {
      const exists = prev.some((r) => r.id === reel.id);
      if (exists) return prev.map((r) => (r.id === reel.id ? updater(r) : r));
      return [...prev, updater(reel)];
    });
  };

  const handleToggleReelPlay = (reel: SearchReelItem) => {
    const nextPlaying = !reel.playing;
    upsertReelOverride(reel, (r) => ({ ...r, playing: nextPlaying }));
    onShowToast(nextPlaying ? `Playing ${reel.title}` : `Paused ${reel.title}`);
  };

  const handleToggleReelMute = (reel: SearchReelItem) => {
    const nextMuted = !reel.muted;
    upsertReelOverride(reel, (r) => ({ ...r, muted: nextMuted }));
    onShowToast(nextMuted ? 'Reel muted' : 'Reel audio on');
  };

  const upsertPortraitOverride = (
    post: SearchPortraitPost,
    updater: (p: SearchPortraitPost) => SearchPortraitPost
  ) => {
    setPortraitsState((prev) => {
      const exists = prev.some((p) => p.id === post.id);
      if (exists) return prev.map((p) => (p.id === post.id ? updater(p) : p));
      return [...prev, updater(post)];
    });
  };

  const activeViewerReelIndex = useMemo(
    () => (reelViewerId ? mergedReels.findIndex((r) => r.id === reelViewerId) : -1),
    [reelViewerId, mergedReels]
  );
  const activeViewerReel =
    activeViewerReelIndex >= 0 ? mergedReels[activeViewerReelIndex] : null;

  const stepReelViewer = (delta: number) => {
    if (!mergedReels.length) return;
    const base = activeViewerReelIndex >= 0 ? activeViewerReelIndex : 0;
    const nextIdx = (base + delta + mergedReels.length) % mergedReels.length;
    setReelViewerId(mergedReels[nextIdx].id);
  };

  const quickViewCreator = useMemo(
    () => (quickViewCreatorId ? allCreators.find((c) => c.id === quickViewCreatorId) || null : null),
    [quickViewCreatorId, allCreators]
  );

  const activeLongVideo = useMemo(
    () => (activeLongVideoId ? mergedLongVideos.find((v) => v.id === activeLongVideoId) || null : null),
    [activeLongVideoId, mergedLongVideos]
  );

  const quickViewLiveStream = useMemo(() => {
    if (!quickViewCreator) return null;
    return (
      liveStreams.find(
        (s) => s.hostName.toLowerCase() === quickViewCreator.name.toLowerCase()
      ) || null
    );
  }, [quickViewCreator, liveStreams]);

  const activeCommentPost = useMemo(
    () => (commentPostId ? mergedPortraits.find((p) => p.id === commentPostId) || null : null),
    [commentPostId, mergedPortraits]
  );

  const handleSubmitComment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPostId || !commentInput.trim()) return;
    const txt = commentInput.trim();
    setCommentsMap((prev) => ({
      ...prev,
      [commentPostId]: [
        ...(prev[commentPostId] || []),
        { author: selfHandle, text: txt, time: 'Now' },
      ],
    }));
    setCommentInput('');
  };

  const quickChips = useMemo(
    () => [
      meeiPublicId || 'IN-MEEI01',
      '104829',
      '@aarohi.live',
      'Meera',
      '#Portrait',
      '@ankit_109',
    ],
    [meeiPublicId]
  );

  return (
    <div
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden select-none"
      style={{ backgroundColor: surfaceCanvas, color: textPrimary }}
    >
      {/* 1. TOP SEARCH BAR & FILTER CHIPS (Strictly NO Top Title / Brand Name & NO Bottom Nav) */}
      <header
        className="sticky top-0 z-20 backdrop-blur-md border-b px-3.5 pt-3 pb-2.5 space-y-2 shrink-0"
        style={{
          background: isLightMode
            ? 'linear-gradient(180deg, #FFE69F 0%, #FFF4D2 64%, #FBF8F3 100%)'
            : surfaceCanvas,
          borderColor: borderHairline,
        }}
      >
        {/* Instant Search Input + Sort + Saved */}
        <div className="flex items-center gap-2">
          <div
            className="flex-1 flex items-center gap-2 rounded-2xl border px-3 py-2 transition min-w-0"
            style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
          >
            <Search className="w-3.5 h-3.5 shrink-0" style={{ color: textMuted }} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
              placeholder="Search User ID (@aarohi.live / 104829) or name..."
              className="flex-1 bg-transparent text-xs font-bold focus:outline-none min-w-0"
              style={{ color: textPrimary }}
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                aria-label="Clear Search"
                className="w-5 h-5 rounded-full flex items-center justify-center shrink-0"
                style={{
                  backgroundColor: isLightMode ? '#060606' : '#FFFFFF',
                  color: isLightMode ? '#FFFFFF' : '#060606',
                }}
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              const nextIdx = (sortModeIdx + 1) % sortModes.length;
              setSortModeIdx(nextIdx);
              onShowToast(`Sorted by ${sortModes[nextIdx]}`);
            }}
            aria-label="Toggle Sort Order"
            className="h-9 px-2.5 rounded-2xl border flex items-center gap-1 text-[10px] font-extrabold active:scale-95 transition shrink-0"
            style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
          >
            <SlidersHorizontal className="w-3 h-3" style={{ color: goldAccent }} />
            <span>{sortBy}</span>
          </button>

          <button
            type="button"
            onClick={() => setSavedModalOpen(true)}
            aria-label="Saved Items"
            className="relative w-9 h-9 rounded-2xl border flex items-center justify-center active:scale-95 transition shrink-0"
            style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
          >
            <Bookmark className="w-3.5 h-3.5" />
            {savedPortraits.length > 0 && (
              <span
                className="min-w-[16px] h-4 px-1 rounded-full text-[9px] font-mono font-extrabold flex items-center justify-center absolute -top-1 -right-1"
                style={{
                  backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                  color: isLightMode ? '#F6E27A' : '#060606',
                }}
              >
                {savedPortraits.length}
              </span>
            )}
          </button>
        </div>

        {/* Quick Recent / Trending Search Chips */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {quickChips.map((chip) => (
            <button
              key={chip}
              type="button"
              onClick={() => setQuery(chip)}
              className="px-2.5 py-1 rounded-full border text-[10px] font-bold shrink-0 transition active:scale-95"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              {chip}
            </button>
          ))}
        </div>

        {/* Category Filter Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'creators', label: 'Creators & IDs' },
              { id: 'reels', label: 'Reels' },
              { id: 'videos', label: 'Long Videos' },
              { id: 'portraits', label: 'Photos' },
            ] as const
          ).map((pill) => {
            const active = category === pill.id;
            return (
              <button
                key={pill.id}
                type="button"
                onClick={() => setCategory(pill.id)}
                className="px-3 py-1 rounded-full text-[11px] font-extrabold shrink-0 transition border"
                style={
                  active
                    ? {
                        backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                        color: isLightMode ? '#FFFFFF' : '#060606',
                        borderColor: 'transparent',
                      }
                    : {
                        backgroundColor: surfaceCard,
                        color: textPrimary,
                        borderColor: borderHairline,
                      }
                }
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </header>

      {/* 2. SCROLLABLE SEARCH RESULTS STREAM */}
      <main
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pb-8"
        style={{ backgroundColor: surfaceCanvas }}
      >
        {/* Active Query Summary Strip */}
        {(query.trim() || category !== 'all') && (
          <div
            className="px-4 py-2 border-b flex items-center justify-between gap-2"
            style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
          >
            <p className="text-[11px] font-bold truncate" style={{ color: textPrimary }}>
              {visibleTotal} matches for {query.trim() ? `"${query.trim()}"` : 'All queries'} ·{' '}
              {category.toUpperCase()}
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setSortModeIdx(0);
              }}
              className="text-[11px] font-extrabold shrink-0 hover:underline"
              style={{ color: goldAccent }}
            >
              Reset
            </button>
          </div>
        )}

        {/* Creators & User IDs Matching Section */}
        {showCreators && (
          <section
            className="px-3.5 py-3.5 border-b space-y-2.5"
            style={{ borderColor: borderHairline, backgroundColor: surfaceCanvas }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-extrabold tracking-tight" style={{ color: textPrimary }}>
                Creators &amp; User IDs
              </h2>
              <span className="text-[10px] font-mono font-bold" style={{ color: textMuted }}>
                {filteredCreators.length} accounts
              </span>
            </div>

            <div className="space-y-2">
              {filteredCreators.map((creator) => {
                const following = isFollowingUid(creator.uid);
                return (
                  <div
                    key={creator.id}
                    className="p-2.5 rounded-2xl border flex items-center justify-between gap-2.5"
                    style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
                  >
                    <button
                      type="button"
                      onClick={() => setQuickViewCreatorId(creator.id)}
                      className="flex items-center gap-2.5 min-w-0 flex-1 text-left"
                    >
                      <div
                        className="w-10 h-10 rounded-full p-[2px] shrink-0"
                        style={{
                          background: 'linear-gradient(135deg, #B88B1E, #F6E27A, #D4AF37)',
                        }}
                      >
                        <ResilientImage
                          src={creator.avatar}
                          alt={creator.name}
                          className="w-full h-full rounded-full object-cover bg-[#FFFFFF]"
                        />
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate" style={{ color: textPrimary }}>
                          {creator.name}
                        </p>
                        <p className="text-[10px] font-mono font-bold truncate" style={{ color: goldAccent }}>
                          {creator.handle} · ID: {creator.numericId}
                        </p>
                        <p className="text-[11px] font-semibold truncate" style={{ color: textMuted }}>
                          {creator.category} · {formatCompactNumber(creator.followers)} followers
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleToggleCreatorFollow(creator)}
                      className="px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition border"
                      style={
                        creator.isSelf
                          ? {
                              backgroundColor: surfaceElevated,
                              borderColor: 'rgba(212,175,55,0.7)',
                              color: goldAccent,
                            }
                          : following
                          ? {
                              backgroundColor: surfaceElevated,
                              borderColor: 'rgba(212,175,55,0.7)',
                              color: textPrimary,
                            }
                          : {
                              backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                              color: isLightMode ? '#FFFFFF' : '#060606',
                              borderColor: 'transparent',
                            }
                      }
                    >
                      {creator.isSelf ? 'Open' : following ? 'Following' : 'Follow'}
                    </button>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Top Vertical 9:16 Reels Strip */}
        {showReels && (
          <section
            className="py-3.5 border-b space-y-2.5"
            style={{ borderColor: borderHairline, backgroundColor: surfaceCanvas }}
          >
            <div className="px-3.5 flex items-center justify-between">
              <h2
                className="text-xs font-extrabold tracking-tight flex items-center gap-1.5"
                style={{ color: textPrimary }}
              >
                <Clapperboard className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                <span>Reels</span>
              </h2>
              <span className="text-[10px] font-mono font-bold" style={{ color: textMuted }}>
                {filteredReels.length} reels
              </span>
            </div>

            <div className="px-3.5 flex gap-3 overflow-x-auto no-scrollbar">
              {filteredReels.map((reel) => (
                <div
                  key={reel.id}
                  className="w-36 shrink-0 rounded-2xl border overflow-hidden flex flex-col"
                  style={{ borderColor: borderHairline, backgroundColor: surfaceCard }}
                >
                  <div
                    onClick={() => setReelViewerId(reel.id)}
                    className="cursor-pointer relative w-full aspect-[9/16] bg-[#060606] overflow-hidden"
                  >
                    {reel.isVideoFile ? (
                      <video
                        src={reel.thumb}
                        poster={reel.posterUrl}
                        muted={reel.muted}
                        autoPlay={reel.playing}
                        loop
                        playsInline
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <ResilientImage
                        src={reel.thumb}
                        alt={reel.title}
                        className={`w-full h-full object-cover transition-transform duration-500 ${
                          reel.playing ? 'scale-[1.03]' : 'scale-100 opacity-90'
                        }`}
                      />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />

                    <span
                      className={`px-2 py-0.5 rounded-full text-[9px] font-mono font-extrabold absolute top-2 left-2 flex items-center gap-1 ${
                        isLightMode
                          ? 'bg-[#FFFFFF]/95 text-[#060606]'
                          : 'bg-[#1C120C]/90 border border-[#E6B84C]/40 text-[#F6D365]'
                      }`}
                    >
                      <Play className="w-2.5 h-2.5 text-[#D4AF37] fill-current" />
                      <span>{formatCompactNumber(reel.views)}</span>
                    </span>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="absolute top-2 right-2 flex items-center gap-1"
                    >
                      <button
                        type="button"
                        onClick={() => handleToggleReelPlay(reel)}
                        aria-label="Play or Pause Reel"
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          isLightMode
                            ? 'bg-[#FFFFFF]/95 text-[#060606]'
                            : 'bg-[#1C120C]/90 border border-[#E6B84C]/40 text-[#FBF6EF]'
                        }`}
                      >
                        {reel.playing ? (
                          <Pause className="w-2.5 h-2.5" />
                        ) : (
                          <Play className="w-2.5 h-2.5 fill-current" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleReelMute(reel)}
                        aria-label="Mute or Unmute Reel"
                        className={`w-6 h-6 rounded-full flex items-center justify-center ${
                          isLightMode
                            ? 'bg-[#FFFFFF]/95 text-[#060606]'
                            : 'bg-[#1C120C]/90 border border-[#E6B84C]/40 text-[#FBF6EF]'
                        }`}
                      >
                        {reel.muted ? (
                          <VolumeX className="w-2.5 h-2.5" />
                        ) : (
                          <Volume2 className="w-2.5 h-2.5" />
                        )}
                      </button>
                    </div>

                    <div className="absolute bottom-2 inset-x-2 text-white">
                      <p className="text-[11px] font-extrabold text-white truncate">{reel.title}</p>
                      <p className="text-[9px] font-mono text-white/85 truncate">
                        {reel.handle} · {reel.numericId}
                      </p>
                    </div>
                  </div>

                  <div
                    className="px-2.5 py-1.5 flex items-center justify-between gap-1"
                    style={{ backgroundColor: surfaceCard }}
                  >
                    <span className="text-[10px] font-bold truncate" style={{ color: textPrimary }}>
                      {reel.creator}
                    </span>
                    <span className="text-[9px] font-extrabold shrink-0" style={{ color: goldAccent }}>
                      {reel.playing ? 'Playing' : 'Paused'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Long Videos Search Section */}
        {showVideos && (
          <section
            className="px-3.5 py-3.5 border-b space-y-2.5"
            style={{ borderColor: borderHairline, backgroundColor: surfaceCanvas }}
          >
            <div className="flex items-center justify-between">
              <h2
                className="text-xs font-extrabold tracking-tight flex items-center gap-1.5"
                style={{ color: textPrimary }}
              >
                <Film className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                <span>Long Videos</span>
              </h2>
              <span className="text-[10px] font-mono font-bold" style={{ color: textMuted }}>
                {filteredLongVideos.length} videos
              </span>
            </div>

            <div className="space-y-2.5">
              {filteredLongVideos.map((vid) => (
                <div
                  key={vid.id}
                  className="rounded-2xl border p-2.5 flex items-center gap-3"
                  style={{ borderColor: borderHairline, backgroundColor: surfaceCard }}
                >
                  <button
                    type="button"
                    onClick={() => setActiveLongVideoId(vid.id)}
                    className="relative w-28 aspect-video rounded-xl overflow-hidden bg-black shrink-0"
                  >
                    {vid.isVideoFile ? (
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
                        className="w-full h-full object-cover"
                      />
                    )}
                    <span className="absolute inset-0 flex items-center justify-center bg-black/30">
                      <span className="w-7 h-7 rounded-full bg-black/75 border border-white/60 text-white flex items-center justify-center">
                        <Play className="w-3 h-3 fill-current ml-0.5" />
                      </span>
                    </span>
                    <span className="absolute bottom-1 right-1 px-1 py-0.5 rounded bg-black/80 text-[8.5px] font-bold text-white tabular-nums">
                      {vid.duration}
                    </span>
                  </button>
                  <div className="min-w-0 flex-1 space-y-1">
                    <button
                      type="button"
                      onClick={() => setActiveLongVideoId(vid.id)}
                      className="text-left block w-full"
                    >
                      <p className="text-xs font-extrabold line-clamp-1" style={{ color: textPrimary }}>
                        {vid.title}
                      </p>
                      <p className="text-[11.5px] font-semibold line-clamp-2 mt-0.5 leading-snug" style={{ color: textMuted }}>
                        {vid.caption}
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (vid.creatorUid === 'creator_profile' || (currentUserUid && vid.creatorUid === currentUserUid)) {
                          onOpenProfile();
                        } else if (onOpenAuthorProfile) {
                          onOpenAuthorProfile({
                            uid: vid.creatorUid,
                            name: vid.creator,
                            avatar: vid.creatorAvatar,
                            publicId: vid.numericId,
                          });
                        }
                      }}
                      className="text-[10px] font-mono font-bold truncate hover:underline"
                      style={{ color: goldAccent }}
                    >
                      {vid.creator} · ID: {vid.numericId}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Photo & 3:4 Portrait Posts Section */}
        {showPortraits && (
          <section className="px-3.5 pt-3.5 space-y-3.5" style={{ backgroundColor: surfaceCanvas }}>
            <div className="flex items-center justify-between">
              <h2
                className="text-xs font-extrabold tracking-tight flex items-center gap-1.5"
                style={{ color: textPrimary }}
              >
                <ImageIcon className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                <span>Photo Posts</span>
              </h2>
              <span className="text-[10px] font-mono font-bold" style={{ color: textMuted }}>
                {filteredPortraits.length} posts
              </span>
            </div>

            <div className="space-y-4">
              {filteredPortraits.map((post) => {
                const following = isFollowingUid(post.creatorUid);
                const cCount = (commentsMap[post.id] || []).length;
                const textShown = post.isTranslated
                  ? post.translated
                  : post.expanded
                  ? post.fullCaption
                  : post.caption;

                return (
                  <article
                    key={post.id}
                    className="rounded-3xl border overflow-hidden pb-3"
                    style={{ backgroundColor: surfaceElevated, borderColor: borderHairline }}
                  >
                    {/* Header */}
                    <div className="px-3.5 py-2.5 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          const foundCreator = allCreators.find(
                            (c) => c.id === post.creatorId || c.uid === post.creatorUid
                          );
                          if (foundCreator) {
                            setQuickViewCreatorId(foundCreator.id);
                          } else if (onOpenAuthorProfile) {
                            onOpenAuthorProfile({
                              uid: post.creatorUid,
                              name: post.username,
                              avatar: post.avatar,
                              publicId: post.numericId,
                            });
                          }
                        }}
                        className="flex items-center gap-2.5 min-w-0 text-left"
                      >
                        <div
                          className="w-8 h-8 rounded-full p-[2px] shrink-0"
                          style={{
                            background: 'linear-gradient(135deg, #B88B1E, #F6E27A, #D4AF37)',
                          }}
                        >
                          <ResilientImage
                            src={post.avatar}
                            alt={post.username}
                            className="w-full h-full rounded-full object-cover bg-[#1C120C]"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-extrabold truncate" style={{ color: textPrimary }}>
                            {post.username}
                          </p>
                          <p className="text-[10px] font-mono font-bold truncate" style={{ color: textMuted }}>
                            {post.handle} · ID: {post.numericId} · {post.location}
                          </p>
                        </div>
                      </button>

                      {post.creatorUid !== 'creator_profile' && (
                        <button
                          type="button"
                          onClick={() => {
                            const next = !following;
                            onToggleFollow(post.creatorUid, next);
                            onShowToast(next ? `Following ${post.handle}` : `Unfollowed ${post.handle}`);
                          }}
                          className="px-3 py-1 rounded-xl text-[11px] font-extrabold shrink-0 transition border"
                          style={
                            following
                              ? {
                                  backgroundColor: surfaceCard,
                                  borderColor: 'rgba(212,175,55,0.7)',
                                  color: textPrimary,
                                }
                              : {
                                  backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                                  color: isLightMode ? '#FFFFFF' : '#060606',
                                  borderColor: 'transparent',
                                }
                          }
                        >
                          {following ? 'Following' : 'Follow'}
                        </button>
                      )}
                    </div>

                    {/* 3:4 Portrait Photo */}
                    <div className="px-3.5">
                      <div
                        className="w-full aspect-[3/4] rounded-2xl overflow-hidden border"
                        style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
                      >
                        <ResilientImage
                          src={post.photo}
                          alt={`${post.username} portrait`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="px-3.5 pt-2.5 flex items-center justify-between" style={{ color: textPrimary }}>
                      <div className="flex items-center gap-4 text-xs font-bold">
                        <button
                          type="button"
                          onClick={() =>
                            upsertPortraitOverride(post, (p) => ({
                              ...p,
                              liked: !p.liked,
                              likes: p.liked ? Math.max(0, p.likes - 1) : p.likes + 1,
                            }))
                          }
                          className="flex items-center gap-1.5 active:scale-95 transition"
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              post.liked ? 'text-[#D4AF37] fill-[#D4AF37]' : ''
                            }`}
                          />
                          <span className="font-mono font-extrabold">
                            {post.likes.toLocaleString()}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => setCommentPostId(post.id)}
                          className="flex items-center gap-1.5 active:scale-95 transition"
                        >
                          <MessageCircle className="w-4 h-4" />
                          <span className="font-mono font-extrabold">{cCount}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() => {
                            const nextReposted = !post.reposted;
                            upsertPortraitOverride(post, (p) => ({
                              ...p,
                              reposted: nextReposted,
                              reposts: nextReposted ? p.reposts + 1 : Math.max(0, p.reposts - 1),
                            }));
                            onShowToast(nextReposted ? 'Reposted portrait' : 'Repost removed');
                          }}
                          className="flex items-center gap-1.5 active:scale-95 transition"
                          style={post.reposted ? { color: goldAccent } : undefined}
                        >
                          <Repeat2 className="w-4 h-4" />
                          <span className="font-mono font-extrabold">
                            {post.reposts.toLocaleString()}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => onShowToast(`Shared ${post.handle}`)}
                          aria-label="Share Portrait Post"
                          className="active:scale-95 transition"
                        >
                          <Send className="w-4 h-4" />
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          const nextSaved = !post.saved;
                          upsertPortraitOverride(post, (p) => ({ ...p, saved: nextSaved }));
                          onShowToast(nextSaved ? 'Saved to collection' : 'Removed from saved');
                        }}
                        aria-label="Bookmark Portrait Post"
                        className="active:scale-95 transition"
                      >
                        <Bookmark
                          className={`w-4 h-4 ${post.saved ? 'fill-current' : ''}`}
                          style={post.saved ? { color: '#B88B1E' } : undefined}
                        />
                      </button>
                    </div>

                    {/* Caption, More/Less & Translation */}
                    <div className="px-3.5 pt-2 text-[13px] font-bold leading-relaxed" style={{ color: textPrimary }}>
                      <span className="font-extrabold mr-1.5">{post.handle}</span>
                      <span>{textShown}</span>
                      <button
                        type="button"
                        onClick={() =>
                          upsertPortraitOverride(post, (p) => ({ ...p, expanded: !p.expanded }))
                        }
                        className="text-[11px] font-extrabold ml-1 hover:underline"
                        style={{ color: textMuted }}
                      >
                        {post.expanded ? 'less' : 'more'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          upsertPortraitOverride(post, (p) => ({
                            ...p,
                            isTranslated: !p.isTranslated,
                          }))
                        }
                        className="block text-[11px] font-bold hover:underline mt-0.5"
                        style={{ color: goldAccent }}
                      >
                        {post.isTranslated ? 'See original' : 'See translation'}
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        )}

        {/* Empty State */}
        {visibleTotal === 0 && (
          <div className="py-16 px-5 text-center space-y-2.5">
            <div
              className="w-11 h-11 rounded-full border mx-auto flex items-center justify-center"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              <Search className="w-4 h-4" />
            </div>
            <p className="text-xs font-extrabold" style={{ color: textPrimary }}>
              No matching results found
            </p>
            <p className="text-[11px] font-semibold" style={{ color: textMuted }}>
              Try searching another User ID, @handle, name, or filter pill.
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setCategory('all');
                setSortModeIdx(0);
              }}
              className="px-4 py-1.5 rounded-full text-xs font-extrabold"
              style={{
                backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                color: isLightMode ? '#F6E27A' : '#060606',
              }}
            >
              Show All
            </button>
          </div>
        )}
      </main>

      {/* INTERACTIVE 9:16 REEL VIEWER MODAL */}
      {activeViewerReel && (
        <div
          className={`absolute inset-0 z-50 flex flex-col justify-between p-4 gap-2.5 overflow-hidden ${
            isStandaloneMobile
              ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
              : ''
          }`}
          style={{ backgroundColor: surfaceCanvas, color: textPrimary }}
        >
          <div
            className="shrink-0 flex items-center justify-between border-b pb-2.5"
            style={{ borderColor: borderHairline }}
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate" style={{ color: textPrimary }}>
                {activeViewerReel.title}
              </p>
              <p className="text-[10px] font-mono font-bold truncate" style={{ color: goldAccent }}>
                {activeViewerReel.handle} · User ID: {activeViewerReel.numericId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setReelViewerId(null)}
              aria-label="Close Reel Viewer"
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-0 flex items-center justify-center overflow-hidden">
            <div
              className="relative h-full max-h-full aspect-[9/16] max-w-full rounded-3xl overflow-hidden border bg-[#060606]"
              style={{ borderColor: borderHairline }}
            >
              {activeViewerReel.isVideoFile ? (
                <video
                  src={activeViewerReel.thumb}
                  poster={activeViewerReel.posterUrl}
                  muted={activeViewerReel.muted}
                  autoPlay={activeViewerReel.playing}
                  loop
                  playsInline
                  className="w-full h-full object-cover"
                />
              ) : (
                <ResilientImage
                  src={activeViewerReel.thumb}
                  alt={activeViewerReel.title}
                  className={`w-full h-full object-cover transition-transform duration-500 ${
                    activeViewerReel.playing ? 'scale-[1.03]' : 'scale-100 opacity-85'
                  }`}
                />
              )}
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
              <div
                className={`absolute top-3 left-3 px-2.5 py-0.5 rounded-full text-[10px] font-mono font-extrabold ${
                  isLightMode
                    ? 'bg-[#FFFFFF]/95 text-[#060606]'
                    : 'bg-[#1C120C]/90 border border-[#E6B84C]/40 text-[#F6D365]'
                }`}
              >
                {formatCompactNumber(activeViewerReel.views)} views
              </div>
              <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white truncate">
                  {activeViewerReel.creator}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleReelPlay(activeViewerReel)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold ${
                      isLightMode
                        ? 'bg-[#FFFFFF] text-[#060606]'
                        : 'golden-shine-btn text-[#1A0E07]'
                    }`}
                  >
                    {activeViewerReel.playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleReelMute(activeViewerReel)}
                    className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold border border-[#D4AF37]/60 ${
                      isLightMode
                        ? 'bg-[#060606] text-[#F6E27A]'
                        : 'bg-[#1C120C]/95 text-[#F6D365]'
                    }`}
                  >
                    {activeViewerReel.muted ? 'Muted' : 'Audio On'}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="shrink-0 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => stepReelViewer(-1)}
              className="py-2 rounded-xl border text-xs font-extrabold"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              Previous Reel
            </button>
            <button
              type="button"
              onClick={() => stepReelViewer(1)}
              className="py-2 rounded-xl text-xs font-extrabold"
              style={{
                backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                color: isLightMode ? '#FFFFFF' : '#060606',
              }}
            >
              Next Reel
            </button>
          </div>
        </div>
      )}

      {/* COMMENT DRAWER MODAL */}
      {activeCommentPost && (
        <>
          <div
            onClick={() => setCommentPostId(null)}
            className="absolute inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 rounded-t-3xl border-t p-4 space-y-3 shadow-2xl max-h-[82dvh] flex flex-col overscroll-contain ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
            style={{ backgroundColor: surfaceElevated, borderColor: borderHairline, color: textPrimary }}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: borderHairline }} />
            <div
              className="flex items-center justify-between border-b pb-2.5"
              style={{ borderColor: borderHairline }}
            >
              <h3 className="text-xs font-extrabold">
                Comments · {activeCommentPost.handle}
              </h3>
              <button
                type="button"
                onClick={() => setCommentPostId(null)}
                className="w-7 h-7 rounded-full flex items-center justify-center"
                style={{ backgroundColor: surfaceCard, color: textPrimary }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {(commentsMap[activeCommentPost.id] || []).length === 0 ? (
                <p className="text-xs font-semibold text-center py-5" style={{ color: textMuted }}>
                  No comments yet.
                </p>
              ) : (
                (commentsMap[activeCommentPost.id] || []).map((item, idx) => (
                  <div
                    key={`${item.author}-${idx}`}
                    className="p-2.5 rounded-2xl border flex items-start justify-between gap-2"
                    style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold" style={{ color: textPrimary }}>
                        {item.author}
                      </p>
                      <p className="text-xs font-semibold break-words" style={{ color: textPrimary }}>
                        {item.text}
                      </p>
                    </div>
                    <span className="text-[10px] font-mono shrink-0" style={{ color: textMuted }}>
                      {item.time}
                    </span>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleSubmitComment}
              className="flex items-center gap-2 pt-2 border-t"
              style={{ borderColor: borderHairline }}
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                placeholder="Write a comment..."
                className="flex-1 rounded-full border px-3.5 py-2 text-xs font-semibold focus:outline-none min-w-0"
                style={{
                  backgroundColor: surfaceCard,
                  borderColor: borderHairline,
                  color: textPrimary,
                }}
              />
              <button
                type="submit"
                className="px-4 py-2 rounded-full text-xs font-extrabold shrink-0"
                style={{
                  backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                  color: isLightMode ? '#F6E27A' : '#060606',
                }}
              >
                Post
              </button>
            </form>
          </div>
        </>
      )}

      {/* SAVED COLLECTION MODAL */}
      {savedModalOpen && (
        <>
          <div
            onClick={() => setSavedModalOpen(false)}
            className="absolute inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 rounded-t-3xl border-t p-4 space-y-3 shadow-2xl max-h-[82dvh] flex flex-col overscroll-contain ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
            style={{ backgroundColor: surfaceElevated, borderColor: borderHairline, color: textPrimary }}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: borderHairline }} />
            <div
              className="flex items-center justify-between border-b pb-2"
              style={{ borderColor: borderHairline }}
            >
              <h3 className="text-xs font-extrabold">Saved Portrait Posts</h3>
              <button
                type="button"
                onClick={() => setSavedModalOpen(false)}
                className="text-xs font-bold"
                style={{ color: textMuted }}
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {savedPortraits.length === 0 ? (
                <p className="text-xs font-semibold text-center py-6" style={{ color: textMuted }}>
                  No saved portrait posts yet.
                </p>
              ) : (
                savedPortraits.map((p) => (
                  <div
                    key={p.id}
                    className="p-2.5 rounded-2xl border flex items-center justify-between gap-2.5"
                    style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <ResilientImage
                        src={p.photo}
                        alt={p.username}
                        className="w-11 h-14 rounded-xl object-cover shrink-0 border"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-extrabold truncate" style={{ color: textPrimary }}>
                          {p.username}
                        </p>
                        <p className="text-[10px] font-mono font-bold truncate" style={{ color: textMuted }}>
                          {p.handle} · ID {p.numericId}
                        </p>
                        <p className="text-[11px] font-semibold truncate" style={{ color: textPrimary }}>
                          {p.caption}
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => upsertPortraitOverride(p, (x) => ({ ...x, saved: false }))}
                      className="text-[11px] font-extrabold shrink-0"
                      style={{ color: goldAccent }}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </>
      )}

      {/* CREATOR PROFILE QUICK-VIEW MODAL */}
      {quickViewCreator && (
        <>
          <div
            onClick={() => setQuickViewCreatorId(null)}
            className="absolute inset-0 z-40 bg-black/40 backdrop-blur-[1px]"
          />
          <div
            className={`absolute inset-x-0 bottom-0 z-50 rounded-t-3xl border-t p-4 space-y-3 shadow-2xl max-h-[85dvh] overflow-y-auto overscroll-contain ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
            style={{ backgroundColor: surfaceElevated, borderColor: borderHairline, color: textPrimary }}
          >
            <div className="w-10 h-1 rounded-full mx-auto" style={{ backgroundColor: borderHairline }} />
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-12 h-12 rounded-full p-[2px] shrink-0"
                  style={{
                    background: 'linear-gradient(135deg, #B88B1E, #F6E27A, #D4AF37)',
                  }}
                >
                  <ResilientImage
                    src={quickViewCreator.avatar}
                    alt={quickViewCreator.name}
                    className="w-full h-full rounded-full object-cover bg-[#1C120C]"
                  />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <p className="text-sm font-extrabold truncate" style={{ color: textPrimary }}>
                      {quickViewCreator.name}
                    </p>
                    {!quickViewCreator.isSelf && (() => {
                      const isPrime = !['creator_ankit', 'creator_ravi'].includes(quickViewCreator.uid);
                      return (
                        <button
                          type="button"
                          onClick={() => {
                            if (isPrime && onOpenAuthorProfile) {
                              const target = quickViewCreator;
                              setQuickViewCreatorId(null);
                              onOpenAuthorProfile({
                                uid: target.uid,
                                name: target.name,
                                avatar: target.avatar,
                                publicId: target.numericId,
                                bio: target.bio,
                              });
                            }
                          }}
                          className="golden-shine-btn inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wide shrink-0 shadow"
                        >
                          <Crown className="w-2.5 h-2.5 shrink-0" />
                          <span>{isPrime ? 'Prime Host' : 'Host'}</span>
                        </button>
                      );
                    })()}
                  </div>
                  <p className="text-[11px] font-mono font-bold truncate" style={{ color: goldAccent }}>
                    {quickViewCreator.handle} · User ID: {quickViewCreator.numericId}
                  </p>
                  <p className="text-[10px] font-bold" style={{ color: textMuted }}>
                    {quickViewCreator.category}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setQuickViewCreatorId(null)}
                className="w-8 h-8 rounded-full flex items-center justify-center"
                style={{ backgroundColor: surfaceCard, color: textPrimary }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <p
              className="text-xs font-semibold leading-relaxed border rounded-2xl p-3"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              {quickViewCreator.bio}
            </p>

            <div className="grid grid-cols-2 gap-2.5 text-center">
              <div
                className="rounded-2xl border p-2.5"
                style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
              >
                <p className="text-xs font-extrabold font-mono" style={{ color: textPrimary }}>
                  {formatCompactNumber(quickViewCreator.followers)}
                </p>
                <p className="text-[10px] font-semibold" style={{ color: textMuted }}>
                  Followers
                </p>
              </div>
              <div
                className="rounded-2xl border p-2.5"
                style={{ backgroundColor: surfaceCard, borderColor: borderHairline }}
              >
                <p className="text-xs font-extrabold font-mono" style={{ color: textPrimary }}>
                  {quickViewCreator.postsCount}
                </p>
                <p className="text-[10px] font-semibold" style={{ color: textMuted }}>
                  Featured Drops
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleToggleCreatorFollow(quickViewCreator)}
                className="flex-1 min-w-[120px] py-2.5 rounded-2xl text-xs font-extrabold transition"
                style={{
                  backgroundColor: isLightMode ? '#060606' : theme.accentColor,
                  color: isLightMode ? '#F6E27A' : '#060606',
                }}
              >
                {quickViewCreator.isSelf
                  ? 'Open My Profile'
                  : isFollowingUid(quickViewCreator.uid)
                  ? 'Following'
                  : 'Follow Creator'}
              </button>

              {onOpenAuthorProfile && !quickViewCreator.isSelf && (
                <button
                  type="button"
                  onClick={() => {
                    const target = quickViewCreator;
                    setQuickViewCreatorId(null);
                    onOpenAuthorProfile({
                      uid: target.uid,
                      name: target.name,
                      avatar: target.avatar,
                      publicId: target.numericId,
                      bio: target.bio,
                    });
                  }}
                  className="px-4 py-2.5 rounded-2xl border text-xs font-extrabold"
                  style={{
                    backgroundColor: surfaceCard,
                    borderColor: borderHairline,
                    color: textPrimary,
                  }}
                >
                  View Posts
                </button>
              )}

              {onMessageCreator && !quickViewCreator.isSelf && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickViewCreatorId(null);
                    onMessageCreator();
                  }}
                  className="px-4 py-2.5 rounded-2xl border text-xs font-extrabold flex items-center gap-1.5"
                  style={{
                    backgroundColor: surfaceCard,
                    borderColor: borderHairline,
                    color: textPrimary,
                  }}
                >
                  <MessageCircle className="w-3.5 h-3.5" style={{ color: goldAccent }} />
                  <span>Message</span>
                </button>
              )}

              {quickViewLiveStream && (
                <button
                  type="button"
                  onClick={() => {
                    setQuickViewCreatorId(null);
                    onOpenLiveStream(quickViewLiveStream);
                  }}
                  className="px-4 py-2.5 rounded-2xl text-xs font-extrabold flex items-center gap-1.5 bg-[#E11D48] text-white"
                >
                  <Radio className="w-3.5 h-3.5" />
                  <span>Watch Live</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  const handle = quickViewCreator.handle;
                  setQuickViewCreatorId(null);
                  setQuery(handle);
                }}
                className="px-4 py-2.5 rounded-2xl border text-xs font-extrabold"
                style={{
                  backgroundColor: surfaceCard,
                  borderColor: borderHairline,
                  color: textPrimary,
                }}
              >
                Filter Posts
              </button>
            </div>
          </div>
        </>
      )}

      {/* LONG VIDEO PLAYER MODAL */}
      {activeLongVideo && (
        <div
          className={`absolute inset-0 z-50 flex flex-col justify-between p-4 gap-3 overflow-hidden ${
            isStandaloneMobile
              ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
              : ''
          }`}
          style={{ backgroundColor: surfaceCanvas, color: textPrimary }}
        >
          <div
            className="shrink-0 flex items-center justify-between border-b pb-2.5"
            style={{ borderColor: borderHairline }}
          >
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate" style={{ color: textPrimary }}>
                {activeLongVideo.title}
              </p>
              <p className="text-[10px] font-mono font-bold truncate" style={{ color: goldAccent }}>
                {activeLongVideo.creator} · ID: {activeLongVideo.numericId} · {activeLongVideo.duration}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveLongVideoId(null)}
              aria-label="Close Video Player"
              className="w-8 h-8 rounded-full border flex items-center justify-center shrink-0"
              style={{ backgroundColor: surfaceCard, borderColor: borderHairline, color: textPrimary }}
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto flex flex-col justify-center space-y-3">
            <div
              className="w-full aspect-video rounded-2xl overflow-hidden border bg-black shrink-0"
              style={{ borderColor: borderHairline }}
            >
              {activeLongVideo.isVideoFile ? (
                <video
                  src={activeLongVideo.mediaUrl}
                  poster={activeLongVideo.posterUrl}
                  controls
                  autoPlay
                  playsInline
                  className="w-full h-full object-contain"
                />
              ) : (
                <ResilientImage
                  src={activeLongVideo.mediaUrl}
                  alt={activeLongVideo.title}
                  className="w-full h-full object-cover"
                />
              )}
            </div>
            <p className="text-xs font-semibold leading-relaxed" style={{ color: textPrimary }}>
              {activeLongVideo.caption}
            </p>
          </div>

          <button
            type="button"
            onClick={() => setActiveLongVideoId(null)}
            className="shrink-0 w-full py-2.5 rounded-2xl text-xs font-extrabold"
            style={{
              backgroundColor: isLightMode ? '#060606' : theme.accentColor,
              color: isLightMode ? '#F6E27A' : '#060606',
            }}
          >
            Done
          </button>
        </div>
      )}
    </div>
  );
};
