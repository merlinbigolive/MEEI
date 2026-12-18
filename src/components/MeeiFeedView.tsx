import React, { useMemo, useRef, useState } from 'react';
import {
  Camera,
  Bell,
  Bookmark,
  Check,
  ChevronDown,
  Clapperboard,
  Film,
  Heart,
  Megaphone,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Plus,
  Repeat2,
  Send,
  Shield,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  CreatorProfile,
  CreatorTheme,
  MessageNotificationSettings,
  UserPostRecord,
} from '../types/creator';
import { AdPromotionRecord, SystemNotificationRecord } from '../firebase';
import { LocalSystemAlert } from './MeeiMessengerHub';
import { FeedPostItem, LiveStreamItem } from './AppTabsContent';
import type { ProfileMediaItem, ProfileMediaKind } from './DevicePreviewFrame';
import { ResilientImage } from './ResilientImage';
import {
  extractVideoThumbnailAndDuration,
  processUploadedImage,
} from '../utils/imageUpload';

type FeedFilterMode = 'all' | 'following' | 'ads' | 'media';
type RichFeedKind = 'reel' | 'video' | 'post' | 'ad-landscape' | 'ad-vertical';

interface RichFeedItem {
  id: string;
  firestorePostId?: string;
  authorUid: string;
  authorPublicId?: string;
  kind: RichFeedKind;
  isAd: boolean;
  username: string;
  handle: string;
  audio: string;
  avatarImg: string;
  mediaImg: string;
  posterUrl?: string;
  mediaUrl?: string;
  isVideoFile?: boolean;
  price?: string;
  ctaLabel?: string;
  likes: number;
  liked: boolean;
  reposts: number;
  reposted: boolean;
  saved: boolean;
  caption: string;
  fullCaption: string;
  translated: string;
  badge: string;
  isBoostable?: boolean;
}

interface StoryItem {
  id: string;
  name: string;
  avatarImg: string;
  isSelf?: boolean;
  ring: boolean;
  live: boolean;
  meta: string;
  headline: string;
  caption: string;
  photo: string;
  stream?: LiveStreamItem;
}

interface CommentEntry {
  author: string;
  text: string;
  time: string;
}

interface MeeiFeedViewProps {
  theme: CreatorTheme;
  isLightMode?: boolean;
  isStandaloneMobile?: boolean;
  profile: CreatorProfile;
  currentUserUid?: string;
  meeiPublicId: string;
  posts: FeedPostItem[];
  uploadedMediaItems: ProfileMediaItem[];
  userPosts?: UserPostRecord[];
  liveStreams: LiveStreamItem[];
  approvedAds?: AdPromotionRecord[];
  followedUids: string[];
  isAdmin?: boolean;
  systemNotifications?: SystemNotificationRecord[];
  localSystemAlerts?: LocalSystemAlert[];
  onToggleFollow: (targetUid: string, nextFollow: boolean) => void;
  onBoostFeedPost?: (post: FeedPostItem) => void;
  onToggleLike: (postId: string) => void;
  onToggleUserPostLike?: (postId: string, like: boolean) => Promise<void> | void;
  onAddComment: (postId: string, text: string) => void;
  onPublishMediaToProfile?: (params: {
    kind: ProfileMediaKind;
    title: string;
    caption: string;
    mediaUrl: string;
    posterUrl?: string;
    file?: File | null;
    isVideo: boolean;
    duration?: string;
  }) => Promise<void> | void;
  onOpenCreatePost?: (kind?: ProfileMediaKind) => void;
  onOpenAuthorProfile?: (author: {
    uid: string;
    name: string;
    avatar: string;
    publicId: string;
    bio?: string;
  }) => void;
  onOpenLiveStream: (stream: LiveStreamItem) => void;
  onOpenProfile: () => void;
  onOpenAdminPanel?: (tab?: 'sa_hub' | 'ads_banners') => void;
  onShowToast: (msg: string) => void;
  notificationPrefs?: MessageNotificationSettings;
}

const INITIAL_RICH_POSTS: RichFeedItem[] = [
  {
    id: 'p-reel-1',
    authorUid: 'creator_jeevraj',
    kind: 'reel',
    isAd: false,
    username: 'jeevraj_comedian',
    handle: '@jeevraj_881',
    audio: 'jeevraj_comedian · Original audio',
    avatarImg:
      'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=240&q=80',
    mediaImg:
      'https://images.unsplash.com/photo-1492684223066-81342ee5ff30?auto=format&fit=crop&w=1080&q=80',
    likes: 14280,
    liked: false,
    reposts: 842,
    reposted: false,
    saved: false,
    caption: 'Evening stage reel with crisp crowd atmosphere and clean framing.',
    fullCaption:
      'Evening stage reel with crisp crowd atmosphere and clean framing across MEEi public reels.',
    translated:
      'Translated: Evening stage reel with crisp crowd atmosphere and clean framing.',
    badge: 'Reel',
    isBoostable: true,
  },
  {
    id: 'p-ad-landscape',
    authorUid: 'sponsor_zencastr',
    kind: 'ad-landscape',
    isAd: true,
    username: 'zencastr',
    handle: '@zencastr_hi',
    audio: 'Sponsored · 16:9 Landscape',
    avatarImg:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=240&q=80',
    mediaImg:
      'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1280&q=80',
    price: '$3.00',
    ctaLabel: 'Explore Offer',
    likes: 7545,
    liked: false,
    reposts: 466,
    reposted: false,
    saved: false,
    caption:
      'Talk in Hindi with a friend for 5 min. You both get $3.00. Then keep going for $2/hour.',
    fullCaption:
      'Talk in Hindi with a friend for 5 min. You both get $3.00. Then keep going for $2/hour on voice conversations.',
    translated:
      'Translated: 5-minute Hindi voice session offer with a $3.00 reward and $2/hour continuation.',
    badge: 'Sponsored',
  },
  {
    id: 'p-video-1',
    authorUid: 'creator_ankit',
    kind: 'video',
    isAd: false,
    username: 'ankit.singhh_18',
    handle: '@ankit_109',
    audio: 'Santosh Narayanan · TAPATAP...',
    avatarImg:
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=240&q=80',
    mediaImg:
      'https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?auto=format&fit=crop&w=1080&q=80',
    likes: 9812,
    liked: false,
    reposts: 215,
    reposted: false,
    saved: false,
    caption: 'Studio soundcheck and session clip. Toggle play/pause or audio mute anytime.',
    fullCaption:
      'Studio soundcheck and session clip. Toggle play/pause or audio mute anytime directly in the feed.',
    translated:
      'Translated: Studio soundcheck and session clip with play/pause and mute controls.',
    badge: 'Video',
    isBoostable: true,
  },
  {
    id: 'p-ad-vertical',
    authorUid: 'sponsor_meei',
    kind: 'ad-vertical',
    isAd: true,
    username: 'meei_studio',
    handle: '@meei_official',
    audio: 'Sponsored · 9:16 Vertical',
    avatarImg:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=240&q=80',
    mediaImg:
      'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=900&q=80',
    ctaLabel: 'Learn More',
    likes: 11920,
    liked: false,
    reposts: 530,
    reposted: false,
    saved: false,
    caption: '9:16 vertical spotlight campaign for creators launching new reels and video drops.',
    fullCaption:
      '9:16 vertical spotlight campaign for creators launching new reels and video drops on MEEi.',
    translated:
      'Translated: 9:16 vertical campaign for creators sharing new reels and video drops.',
    badge: 'Sponsored',
  },
];

export const MeeiFeedView: React.FC<MeeiFeedViewProps> = ({
  theme,
  isLightMode = false,
  isStandaloneMobile = false,
  profile,
  currentUserUid,
  meeiPublicId,
  posts,
  uploadedMediaItems,
  userPosts = [],
  liveStreams,
  approvedAds = [],
  followedUids,
  isAdmin = false,
  systemNotifications = [],
  localSystemAlerts = [],
  onToggleFollow,
  onBoostFeedPost,
  onToggleLike,
  onToggleUserPostLike,
  onAddComment,
  onPublishMediaToProfile,
  onOpenCreatePost,
  onOpenAuthorProfile,
  onOpenLiveStream,
  onOpenProfile,
  onOpenAdminPanel,
  onShowToast,
}) => {
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const [activeFilter, setActiveFilter] = useState<FeedFilterMode>('all');
  const [filterMenuOpen, setFilterMenuOpen] = useState(false);

  const [richItems, setRichItems] = useState<RichFeedItem[]>(INITIAL_RICH_POSTS);
  const [playingMap, setPlayingMap] = useState<Record<string, boolean>>({
    'p-reel-1': true,
    'p-ad-vertical': true,
  });
  const [mutedMap, setMutedMap] = useState<Record<string, boolean>>({
    'p-reel-1': true,
    'p-video-1': true,
    'p-ad-vertical': true,
  });
  const [likedLocalMap, setLikedLocalMap] = useState<Record<string, boolean>>({});
  const [repostedMap, setRepostedMap] = useState<Record<string, boolean>>({});
  const [savedMap, setSavedMap] = useState<Record<string, boolean>>({});
  const [expandedMap, setExpandedMap] = useState<Record<string, boolean>>({});
  const [translatedMap, setTranslatedMap] = useState<Record<string, boolean>>({});
  const [commentsStore, setCommentsStore] = useState<Record<string, CommentEntry[]>>({
    'p-reel-1': [
      { author: '@aarav_k', text: 'Super clean layout and sharp contrast.', time: '3m' },
      { author: '@meera_art', text: 'Love this reel!', time: '1m' },
    ],
    'p-ad-landscape': [
      { author: '@rohit_v', text: 'Clean card layout and clear details.', time: '11m' },
    ],
    'p-video-1': [
      { author: '@vikram_b', text: 'Audio & preview controls feel effortless.', time: '7m' },
    ],
  });

  // Modals / Drawers state
  const [storyViewerIdx, setStoryViewerIdx] = useState<number | null>(null);
  const [storyReplyInput, setStoryReplyInput] = useState('');
  const [commentPostId, setCommentPostId] = useState<string | null>(null);
  const [commentInput, setCommentInput] = useState('');
  const [uploadModalOpen, setUploadModalOpen] = useState(false);
  const [uploadKind, setUploadKind] = useState<'post' | 'reel' | 'video'>('post');
  const [uploadMediaUrl, setUploadMediaUrl] = useState('');
  const [uploadPosterUrl, setUploadPosterUrl] = useState('');
  const [uploadFileObj, setUploadFileObj] = useState<File | null>(null);
  const [uploadDurationLabel, setUploadDurationLabel] = useState('0:30');
  const [uploadFileName, setUploadFileName] = useState('');
  const [uploadIsVideoFile, setUploadIsVideoFile] = useState(false);
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadCaption, setUploadCaption] = useState('');
  const [uploadHashtags, setUploadHashtags] = useState('');
  const [uploadingFeedPost, setUploadingFeedPost] = useState(false);
  const [activityOpen, setActivityOpen] = useState(false);
  const [unreadActivityDot, setUnreadActivityDot] = useState(true);
  const [savedDrawerOpen, setSavedDrawerOpen] = useState(false);

  // Polarity-aware high-contrast tokens (Gala Gold Lite vs Espresso Gold Shine)
  const canvasBg = isLightMode ? '#FBF8F3' : theme.canvasBg;
  const surfaceBg = isLightMode ? '#FFFFFF' : theme.cardBg;
  const elevSurfaceBg = isLightMode ? '#F3EDE3' : theme.elevBg;
  const inkPrimary = isLightMode ? '#1B1410' : '#FFFFFF';
  const inkMuted = isLightMode ? '#3E3024' : '#E5DCD3';
  const borderHairline = isLightMode ? 'rgba(184, 134, 45, 0.34)' : theme.borderSubtle;
  const goldDeep = isLightMode ? '#9A6708' : theme.accentColor;

  // Stories merged from current user + liveStreams + curated creators
  const stories: StoryItem[] = useMemo(() => {
    const liveStories: StoryItem[] = liveStreams.slice(0, 3).map((stream) => ({
      id: `live_${stream.id}`,
      name: stream.hostName,
      avatarImg: stream.hostAvatar,
      ring: true,
      live: true,
      meta: `Live · ${stream.category} · ${stream.viewers.toLocaleString()} watching`,
      headline: stream.title,
      caption: `Tap "Watch Live" to enter ${stream.hostName}'s room on MEEi Live.`,
      photo: stream.thumbnail || stream.hostAvatar,
      stream,
    }));

    return [
      {
        id: 's_self',
        name: 'Your story',
        avatarImg: profile.avatarUrl,
        isSelf: true,
        ring: false,
        live: false,
        meta: `${profile.name} · ${meeiPublicId}`,
        headline: 'Share Today’s Highlight',
        caption: 'Tap + in the top bar to publish a photo, reel, or video from your gallery.',
        photo: profile.bannerUrl || profile.avatarUrl,
      },
      ...liveStories,
      {
        id: 's_aarohi',
        name: 'aarohi_m',
        avatarImg:
          'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?auto=format&fit=crop&w=240&q=80',
        ring: true,
        live: true,
        meta: 'Live · Studio Session',
        headline: 'Acoustic Set & Studio Cut',
        caption: 'Warm golden-hour recording session on MEEi.',
        photo:
          'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=900&q=80',
      },
      {
        id: 's_meera',
        name: 'meera_art',
        avatarImg:
          'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=240&q=80',
        ring: true,
        live: false,
        meta: '1h ago · Editorial',
        headline: 'Morning Light in the City',
        caption: 'Clean natural tones and calm framing.',
        photo:
          'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
      },
    ];
  }, [liveStreams, meeiPublicId, profile.avatarUrl, profile.bannerUrl, profile.name]);

  // Unified Feed stream combining:
  // 1) Admin-approved Paid Ad Campaigns (16:9 & 9:16)
  // 2) Connected Profile uploads (Reels / Long Videos / Posts)
  // 3) External `posts` state from DevicePreviewFrame (likes/comments persisted)
  // 4) Curated MEEi Feed stream
  const mergedFeed = useMemo<RichFeedItem[]>(() => {
    const adminApprovedItems: RichFeedItem[] = approvedAds.map((ad, idx) => ({
      id: `approved_ad_${ad.promoId}`,
      authorUid: ad.ownerUid,
      kind: ad.postMediaType === 'reel' || idx % 2 === 1 ? 'ad-vertical' : 'ad-landscape',
      isAd: true,
      username: ad.ownerName,
      handle: `@${ad.ownerName.toLowerCase().replace(/\s+/g, '_')}`,
      audio: `Sponsored · ${ad.scopeType.toUpperCase()} (${ad.estimatedReach.toLocaleString()} reach)`,
      avatarImg: ad.postThumbnail || profile.avatarUrl,
      mediaImg:
        ad.postThumbnail ||
        'https://images.unsplash.com/photo-1522071820081-009f0129c71c?auto=format&fit=crop&w=1280&q=80',
      price: `₹${ad.budgetInr.toLocaleString('en-IN')}`,
      ctaLabel: 'Explore Campaign',
      likes: Math.max(120, Math.round(ad.estimatedReach * 0.04)),
      liked: false,
      reposts: Math.max(14, Math.round(ad.estimatedReach * 0.005)),
      reposted: false,
      saved: false,
      caption: ad.postTitle,
      fullCaption: `${ad.postTitle} — Targeted across ${ad.countries.join(', ') || 'Global'} (${ad.ageMin}-${ad.ageMax} yrs).`,
      translated: `Translated: ${ad.postTitle}`,
      badge: 'Sponsored',
    }));

    const userPostIds = new Set(userPosts.map((up) => up.postId));

    const firestorePostsMapped: RichFeedItem[] = userPosts.map((up) => ({
      id: up.postId,
      firestorePostId: up.postId,
      authorUid: up.authorUid,
      authorPublicId: up.authorPublicId,
      kind: up.kind === 'long_video' ? 'video' : up.kind === 'reel' ? 'reel' : 'post',
      isAd: false,
      username: up.authorName,
      handle: up.authorPublicId,
      audio: `${up.authorName} · ${up.duration || (up.kind === 'post' ? 'Photo Post' : 'Original audio')}`,
      avatarImg: up.authorAvatar || profile.avatarUrl,
      mediaImg: up.posterUrl || up.mediaUrl,
      posterUrl: up.posterUrl,
      mediaUrl: up.isVideo ? up.mediaUrl : undefined,
      isVideoFile: up.isVideo,
      likes: up.likesCount,
      liked: Boolean(likedLocalMap[up.postId]),
      reposts: 0,
      reposted: false,
      saved: false,
      caption: up.caption || up.title,
      fullCaption: `${up.title}${up.caption && up.caption !== up.title ? ` — ${up.caption}` : ''}`,
      translated: `Translated: ${up.caption || up.title}`,
      badge: up.kind === 'long_video' ? 'Long Video' : up.kind === 'reel' ? 'Reel' : 'Photo',
      isBoostable: up.authorUid === currentUserUid,
    }));

    const profileUploadsMapped: RichFeedItem[] = uploadedMediaItems
      .filter((m) => !userPostIds.has(m.id))
      .map((m) => ({
        id: `pm_feed_${m.id}`,
        authorUid: m.authorUid || 'creator_profile',
        authorPublicId: m.authorPublicId || meeiPublicId,
        kind: m.kind === 'long_video' ? 'video' : m.kind === 'reel' ? 'reel' : 'post',
        isAd: false,
        username: m.authorName || profile.name,
        handle: m.authorPublicId || `@${(m.authorName || profile.name).toLowerCase().replace(/\s+/g, '')}`,
        audio: `${m.authorName || profile.name} · ${m.duration || 'Original audio'}`,
        avatarImg: m.authorAvatar || profile.avatarUrl,
        mediaImg: m.posterUrl || m.mediaUrl,
        posterUrl: m.posterUrl,
        mediaUrl: m.isVideo ? m.mediaUrl : undefined,
        isVideoFile: m.isVideo,
        likes: 240,
        liked: false,
        reposts: 18,
        reposted: false,
        saved: false,
        caption: m.caption || m.title,
        fullCaption: `${m.title}${m.caption ? ` — ${m.caption}` : ''}`,
        translated: `Translated: ${m.caption || m.title}`,
        badge: m.kind === 'long_video' ? 'Long Video' : m.kind === 'reel' ? 'Reel' : 'Photo',
        isBoostable: true,
      }));

    const externalPostsMapped: RichFeedItem[] = posts.map((p) => ({
      id: p.id,
      authorUid: 'creator_profile',
      authorPublicId: meeiPublicId,
      kind: 'post',
      isAd: false,
      username: p.authorName,
      handle: p.handle,
      audio: `${p.authorName} · ${p.timeAgo}`,
      avatarImg: p.authorAvatar,
      mediaImg: p.image || profile.bannerUrl,
      likes: p.likes,
      liked: p.liked,
      reposts: 32,
      reposted: false,
      saved: false,
      caption: p.caption,
      fullCaption: p.caption,
      translated: `Translated: ${p.caption}`,
      badge: 'Photo',
      isBoostable: true,
    }));

    const seen = new Set<string>();
    const combined: RichFeedItem[] = [];
    for (const item of [
      ...firestorePostsMapped,
      ...profileUploadsMapped,
      ...adminApprovedItems,
      ...richItems,
      ...externalPostsMapped,
    ]) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      combined.push(item);
    }
    return combined;
  }, [userPosts, approvedAds, uploadedMediaItems, profile.name, profile.avatarUrl, profile.bannerUrl, meeiPublicId, currentUserUid, posts, richItems, likedLocalMap]);

  const filteredPosts = useMemo(() => {
    return mergedFeed.filter((post) => {
      const isFollowing = followedUids.includes(post.authorUid);
      if (activeFilter === 'following') return isFollowing;
      if (activeFilter === 'ads') return post.isAd;
      if (activeFilter === 'media')
        return post.kind === 'reel' || post.kind === 'video' || post.kind === 'ad-vertical';
      return true;
    });
  }, [mergedFeed, activeFilter, followedUids]);

  const savedPosts = useMemo(
    () => mergedFeed.filter((p) => Boolean(savedMap[p.id])),
    [mergedFeed, savedMap]
  );

  const handleLike = (post: RichFeedItem) => {
    const isExternal = posts.some((p) => p.id === post.id);
    if (isExternal) {
      onToggleLike(post.id);
      return;
    }
    const nextLiked = !likedLocalMap[post.id];
    setLikedLocalMap((prev) => ({ ...prev, [post.id]: nextLiked }));
    if (post.firestorePostId && onToggleUserPostLike) {
      onToggleUserPostLike(post.firestorePostId, nextLiked);
    }
  };

  const handleCommentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!commentPostId || !commentInput.trim()) return;
    const text = commentInput.trim();
    const isExternal = posts.some((p) => p.id === commentPostId);
    if (isExternal) {
      onAddComment(commentPostId, text);
    }
    setCommentsStore((prev) => ({
      ...prev,
      [commentPostId]: [
        ...(prev[commentPostId] || []),
        { author: `@${profile.name.toLowerCase().replace(/\s+/g, '')}`, text, time: 'Now' },
      ],
    }));
    setCommentInput('');
  };

  const handleGalleryFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const isVid = file.type.startsWith('video/');
    setUploadFileName(file.name);
    setUploadFileObj(file);
    setUploadIsVideoFile(isVid);
    if (isVid) {
      if (uploadKind === 'post') setUploadKind('reel');
      const url = URL.createObjectURL(file);
      setUploadMediaUrl(url);
      const meta = await extractVideoThumbnailAndDuration(file);
      setUploadDurationLabel(meta.durationLabel || '0:30');
      setUploadPosterUrl(meta.posterDataUrl || '');
      return;
    }
    try {
      const compressed = await processUploadedImage(file, 960, 0.8);
      setUploadMediaUrl(compressed);
      setUploadPosterUrl('');
    } catch {
      const url = URL.createObjectURL(file);
      setUploadMediaUrl(url);
      setUploadPosterUrl('');
    }
  };

  const handlePublishGalleryPost = async () => {
    if (uploadingFeedPost) return;
    const cap = uploadCaption.trim() || uploadTitle.trim() || 'Fresh post on MEEi feed';
    const titleFinal =
      uploadTitle.trim() ||
      (uploadKind === 'reel' ? 'New Reel' : uploadKind === 'video' ? 'New Long Video' : 'New Photo Post');
    const tags = uploadHashtags.trim();
    const fullText = [cap, tags].filter(Boolean).join(' ');
    const mediaFinal =
      uploadMediaUrl ||
      'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=80';

    const mappedKind: ProfileMediaKind =
      uploadKind === 'video' ? 'long_video' : uploadKind === 'reel' ? 'reel' : 'post';

    setUploadingFeedPost(true);
    try {
      await onPublishMediaToProfile?.({
        kind: mappedKind,
        title: titleFinal.slice(0, 120),
        caption: fullText,
        mediaUrl: mediaFinal,
        posterUrl: uploadPosterUrl || undefined,
        file: uploadFileObj,
        isVideo: uploadIsVideoFile,
        duration: mappedKind === 'long_video' ? uploadDurationLabel || '06:40' : mappedKind === 'reel' ? uploadDurationLabel || '0:28' : undefined,
      });

      setUploadModalOpen(false);
      setUploadTitle('');
      setUploadCaption('');
      setUploadHashtags('');
      setUploadMediaUrl('');
      setUploadPosterUrl('');
      setUploadFileObj(null);
      setUploadFileName('');
      setUploadIsVideoFile(false);
      setActiveFilter('all');
      scrollRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
      onShowToast('Published to Feed, Search & Profile');
    } finally {
      setUploadingFeedPost(false);
    }
  };

  const activeCommentPost = mergedFeed.find((p) => p.id === commentPostId) || null;
  const activeCommentsList = useMemo(() => {
    if (!commentPostId) return [];
    const ext = posts.find((p) => p.id === commentPostId);
    const localList = commentsStore[commentPostId] || [];
    if (!ext) return localList;
    const extMapped: CommentEntry[] = ext.comments.map((c) => ({
      author: c.user,
      text: c.text,
      time: 'Recent',
    }));
    return [...extMapped, ...localList];
  }, [commentPostId, posts, commentsStore]);

  return (
    <div
      className="relative flex-1 min-h-0 flex flex-col overflow-hidden transition-colors duration-200"
      style={{ backgroundColor: canvasBg, color: inkPrimary }}
    >
      {/* =====================================================================
           1. TOP APP BAR ('+' | 'MEEi' Filter Menu | Saved + Bell Activity)
           ===================================================================== */}
      <header
        style={{
          background: isLightMode
            ? 'linear-gradient(180deg, #FFE69F 0%, #FFF4D2 64%, #FBF8F3 100%)'
            : theme.cardBg,
          borderColor: borderHairline,
        }}
        className="sticky top-0 z-30 backdrop-blur-md border-b px-3.5 sm:px-4 py-2.5 flex items-center justify-between gap-2 shrink-0"
      >
        <button
          type="button"
          onClick={() => {
            if (onOpenCreatePost) {
              onOpenCreatePost('post');
            } else {
              setUploadModalOpen(true);
            }
          }}
          aria-label="Create New Post"
          style={{
            backgroundColor: surfaceBg,
            borderColor: borderHairline,
            color: inkPrimary,
          }}
          className="w-9 h-9 rounded-full border flex items-center justify-center active:scale-95 transition cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
        </button>

        {/* Brand Title + Filter Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setFilterMenuOpen((v) => !v)}
            style={{
              backgroundColor: surfaceBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border transition cursor-pointer"
          >
            <span className="text-[17px] font-extrabold tracking-tight leading-none">
              MEEi
            </span>
            {activeFilter !== 'all' && (
              <span className="text-[11px] font-bold" style={{ color: goldDeep }}>
                ·{' '}
                {activeFilter === 'following'
                  ? 'Following'
                  : activeFilter === 'ads'
                  ? 'Ads'
                  : 'Reels & Videos'}
              </span>
            )}
            <ChevronDown
              className={`w-3 h-3 transition-transform ${
                filterMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {filterMenuOpen && (
            <div
              style={{
                backgroundColor: canvasBg,
                borderColor: borderHairline,
                color: inkPrimary,
              }}
              className="absolute left-1/2 -translate-x-1/2 mt-2 w-48 rounded-2xl border shadow-2xl py-1.5 z-40"
            >
              {(
                [
                  ['all', 'All'],
                  ['following', 'Following'],
                  ['ads', 'Paid Ads'],
                  ['media', 'Reels & Videos'],
                ] as const
              ).map(([mode, label]) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => {
                    setActiveFilter(mode);
                    setFilterMenuOpen(false);
                  }}
                  style={{ color: inkPrimary }}
                  className="w-full px-3.5 py-2 text-left text-xs font-extrabold hover:opacity-80 flex items-center justify-between cursor-pointer"
                >
                  <span>{label}</span>
                  {activeFilter === mode && (
                    <Check className="w-3.5 h-3.5" style={{ color: goldDeep }} />
                  )}
                </button>
              ))}
              <div style={{ borderColor: borderHairline }} className="my-1 border-t" />
              <button
                type="button"
                onClick={() => {
                  setFilterMenuOpen(false);
                  setSavedDrawerOpen(true);
                }}
                style={{ color: inkPrimary }}
                className="w-full px-3.5 py-2 text-left text-xs font-extrabold flex items-center justify-between cursor-pointer"
              >
                <span>Saved Posts</span>
                <span className="text-[11px] font-mono tabular-nums" style={{ color: goldDeep }}>
                  {savedPosts.length}
                </span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          {isAdmin && onOpenAdminPanel && (
            <button
              type="button"
              onClick={() => onOpenAdminPanel('ads_banners')}
              aria-label="Admin Ads Manager"
              style={{
                backgroundColor: surfaceBg,
                borderColor: borderHairline,
                color: goldDeep,
              }}
              className="w-9 h-9 rounded-full border flex items-center justify-center active:scale-95 transition cursor-pointer"
              title="Open Admin Ads & Banners"
            >
              <Shield className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setUnreadActivityDot(false);
              setActivityOpen(true);
            }}
            aria-label="Activity Notifications"
            style={{
              backgroundColor: surfaceBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className="relative w-9 h-9 rounded-full border flex items-center justify-center active:scale-95 transition cursor-pointer"
          >
            <Bell className="w-4 h-4 stroke-[2.2]" />
            {unreadActivityDot && (
              <span
                className={`w-2 h-2 rounded-full bg-[#D4AF37] ring-2 ${
                  isLightMode ? 'ring-white' : 'ring-[#1C120C]'
                } absolute top-2 right-2`}
              />
            )}
          </button>
        </div>
      </header>

      {/* =====================================================================
           2. SCROLLABLE FEED STREAM (NO BOTTOM NAVIGATION INSIDE FEED)
           ===================================================================== */}
      <main
        ref={scrollRef}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden no-scrollbar pb-8"
        style={{ backgroundColor: canvasBg }}
      >
        {/* Horizontal Stories Strip */}
        <section
          aria-label="Stories"
          style={{ borderColor: borderHairline, backgroundColor: canvasBg }}
          className="px-3.5 py-3 flex items-start gap-3.5 overflow-x-auto no-scrollbar border-b"
        >
          {stories.map((st, idx) => (
            <button
              key={st.id}
              type="button"
              onClick={() => setStoryViewerIdx(idx)}
              className="flex flex-col items-center gap-1.5 shrink-0 w-16 group cursor-pointer"
            >
              <div
                className={`relative w-14 h-14 rounded-full p-[2px] ${
                  st.ring
                    ? 'bg-gradient-to-tr from-[#B88B1E] via-[#F6E27A] to-[#D4AF37]'
                    : isLightMode
                    ? 'bg-stone-300'
                    : 'bg-[#281910]'
                }`}
              >
                <ResilientImage
                  src={st.avatarImg}
                  alt={st.name}
                  fallbackLabel={st.name}
                  className="w-full h-full rounded-full object-cover"
                />
                {st.isSelf && (
                  <span
                    className={`w-5 h-5 rounded-full border-2 text-[10px] font-extrabold flex items-center justify-center absolute -bottom-0.5 -right-0.5 ${
                      isLightMode
                        ? 'bg-[#060606] text-[#F6E27A] border-white'
                        : 'golden-shine-btn text-[#1A0E07] border-[#120B07]'
                    }`}
                  >
                    +
                  </span>
                )}
                {st.live && (
                  <span
                    className={`px-1.5 py-0.5 rounded-full border border-[#D4AF37]/80 text-[7px] font-extrabold uppercase tracking-wider absolute -bottom-1 left-1/2 -translate-x-1/2 flex items-center gap-1 whitespace-nowrap ${
                      isLightMode
                        ? 'bg-[#060606] text-[#F6E27A]'
                        : 'bg-[#1C120C] text-[#F6D365]'
                    }`}
                  >
                    <span className="w-1.5 h-1.5 rounded-full bg-[#F6E27A] animate-pulse" />
                    <span>Live</span>
                  </span>
                )}
              </div>
              <span
                className="text-[11px] font-extrabold truncate w-full text-center"
                style={{ color: inkPrimary }}
              >
                {st.name}
              </span>
            </button>
          ))}
        </section>

        {/* Active Filter Bar */}
        {activeFilter !== 'all' && (
          <div
            style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
            className="px-4 py-2 border-b flex items-center justify-between"
          >
            <span className="text-[11px] font-extrabold" style={{ color: inkPrimary }}>
              Filter:{' '}
              {activeFilter === 'following'
                ? 'Following'
                : activeFilter === 'ads'
                ? 'Paid Ads (16:9 & 9:16)'
                : 'Public Reels & Videos'}
            </span>
            <button
              type="button"
              onClick={() => setActiveFilter('all')}
              className="text-[11px] font-extrabold hover:underline cursor-pointer"
              style={{ color: goldDeep }}
            >
              Clear
            </button>
          </div>
        )}

        {/* Feed Cards */}
        <section
          aria-label="Feed Posts"
          className="divide-y"
          style={{ borderColor: borderHairline }}
        >
          {filteredPosts.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2.5">
              <p className="text-sm font-bold" style={{ color: inkMuted }}>
                No posts in this filter right now.
              </p>
              <button
                type="button"
                onClick={() => setActiveFilter('all')}
                className={`px-4 py-1.5 rounded-full text-xs font-extrabold cursor-pointer ${
                  isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
                }`}
              >
                Reset Filter
              </button>
            </div>
          ) : (
            filteredPosts.map((post) => {
              const isExternal = posts.some((p) => p.id === post.id);
              const liked = isExternal ? post.liked : Boolean(likedLocalMap[post.id]);
              const likesCount =
                isExternal || post.firestorePostId
                  ? post.likes
                  : post.likes + (likedLocalMap[post.id] ? 1 : 0);
              const reposted = Boolean(repostedMap[post.id]);
              const repostCount = post.reposts + (reposted ? 1 : 0);
              const saved = Boolean(savedMap[post.id]);
              const expanded = Boolean(expandedMap[post.id]);
              const isTranslated = Boolean(translatedMap[post.id]);
              const isFollowing = followedUids.includes(post.authorUid);
              const playing = Boolean(playingMap[post.id]);
              const muted = mutedMap[post.id] ?? true;

              const extCommentsCount =
                posts.find((p) => p.id === post.id)?.comments.length || 0;
              const cCount = extCommentsCount + (commentsStore[post.id]?.length || 0);

              const captionShown = isTranslated
                ? post.translated
                : expanded
                ? post.fullCaption
                : post.caption;

              return (
                <article
                  key={post.id}
                  style={{ backgroundColor: canvasBg, borderColor: borderHairline }}
                  className="pb-4"
                >
                  {/* Header */}
                  <div className="px-3.5 py-3 flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (
                          post.authorUid === 'creator_profile' ||
                          (currentUserUid && post.authorUid === currentUserUid)
                        ) {
                          onOpenProfile();
                        } else if (onOpenAuthorProfile) {
                          onOpenAuthorProfile({
                            uid: post.authorUid,
                            name: post.username,
                            avatar: post.avatarImg,
                            publicId: post.authorPublicId || post.handle,
                          });
                        } else {
                          onShowToast(`Viewing ${post.username} (${post.handle})`);
                        }
                      }}
                      className="flex items-center gap-2.5 min-w-0 text-left cursor-pointer"
                    >
                      <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                        <ResilientImage
                          src={post.avatarImg}
                          alt={post.username}
                          fallbackLabel={post.username}
                          className="w-full h-full rounded-full object-cover"
                        />
                      </div>
                      <div className="min-w-0">
                        <p
                          className="text-[13px] font-extrabold tracking-tight truncate"
                          style={{ color: inkPrimary }}
                        >
                          {post.username}{' '}
                          <span
                            className="text-[11px] font-mono font-bold ml-0.5"
                            style={{ color: inkMuted }}
                          >
                            {post.handle}
                          </span>
                        </p>
                        <p
                          className="text-[11px] font-bold truncate"
                          style={{ color: inkMuted }}
                        >
                          {post.audio}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onToggleFollow(post.authorUid, !isFollowing);
                        onShowToast(
                          !isFollowing
                            ? `Following ${post.username}`
                            : `Unfollowed ${post.username}`
                        );
                      }}
                      style={
                        isFollowing
                          ? {
                              backgroundColor: surfaceBg,
                              borderColor: goldDeep,
                              color: inkPrimary,
                            }
                          : undefined
                      }
                      className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 transition cursor-pointer ${
                        isFollowing
                          ? 'border'
                          : isLightMode
                          ? 'bg-[#060606] text-[#FFFFFF] border border-[#D4AF37]/40'
                          : 'golden-shine-btn text-[#1A0E07] border border-[#FFF0A8]/50'
                      }`}
                    >
                      {isFollowing ? 'Following' : 'Follow'}
                    </button>
                  </div>

                  {/* Media */}
                  {post.kind === 'ad-landscape' && (
                    <div className="px-3.5">
                      <div
                        style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                        className="rounded-2xl border overflow-hidden"
                      >
                        <div className="relative w-full aspect-video bg-black overflow-hidden">
                          <ResilientImage
                            src={post.mediaImg}
                            alt={post.username}
                            fallbackLabel={post.username}
                            className="w-full h-full object-cover"
                          />
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold absolute top-2.5 left-2.5 ${
                              isLightMode
                                ? 'bg-white/95 border-[#D4AF37]/60 text-[#060606]'
                                : 'bg-[#1C120C]/90 border-[#E6B84C]/45 text-[#F6D365]'
                            }`}
                          >
                            Sponsored
                          </span>
                          {post.price && (
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-xs font-extrabold font-mono tabular-nums absolute top-2.5 right-2.5 ${
                                isLightMode
                                  ? 'bg-[#060606]/90 text-[#F6E27A]'
                                  : 'bg-[#120B07]/90 border border-[#E6B84C]/35 text-[#F6D365]'
                              }`}
                            >
                              {post.price}
                            </span>
                          )}
                        </div>
                        <div
                          style={{ backgroundColor: surfaceBg }}
                          className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                        >
                          <p
                            className="text-xs font-extrabold leading-snug line-clamp-2 flex-1"
                            style={{ color: inkPrimary }}
                          >
                            {post.caption}
                          </p>
                          <button
                            type="button"
                            onClick={() => onShowToast(`Opened ${post.username} campaign`)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 cursor-pointer ${
                              isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
                            }`}
                          >
                            {post.ctaLabel || 'Explore Offer'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {post.kind === 'ad-vertical' && (
                    <div className="px-10">
                      <div
                        style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                        className="w-full aspect-[9/16] max-h-[370px] rounded-2xl border overflow-hidden relative flex flex-col justify-between"
                      >
                        <ResilientImage
                          src={post.mediaImg}
                          alt={post.username}
                          fallbackLabel={post.username}
                          className={`w-full h-full object-cover ${
                            playing ? '' : 'opacity-85'
                          }`}
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/25 pointer-events-none" />
                        <div className="absolute top-2.5 inset-x-2.5 flex items-center justify-between">
                          <span
                            className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold ${
                              isLightMode
                                ? 'bg-white/95 border-[#D4AF37]/60 text-[#060606]'
                                : 'bg-[#1C120C]/90 border-[#E6B84C]/45 text-[#F6D365]'
                            }`}
                          >
                            Sponsored
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() =>
                                setPlayingMap((prev) => ({ ...prev, [post.id]: !playing }))
                              }
                              aria-label="Toggle Ad Preview"
                              className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                                isLightMode
                                  ? 'bg-white/95 text-[#060606]'
                                  : 'bg-[#1C120C]/90 border border-[#E6B84C]/35 text-[#FBF6EF]'
                              }`}
                            >
                              {playing ? (
                                <Pause className="w-3.5 h-3.5" />
                              ) : (
                                <Play className="w-3.5 h-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setMutedMap((prev) => ({ ...prev, [post.id]: !muted }))
                              }
                              aria-label="Toggle Ad Mute"
                              className={`w-7 h-7 rounded-full flex items-center justify-center cursor-pointer ${
                                isLightMode
                                  ? 'bg-white/95 text-[#060606]'
                                  : 'bg-[#1C120C]/90 border border-[#E6B84C]/35 text-[#FBF6EF]'
                              }`}
                            >
                              {muted ? (
                                <VolumeX className="w-3.5 h-3.5" />
                              ) : (
                                <Volume2 className="w-3.5 h-3.5" />
                              )}
                            </button>
                          </div>
                        </div>
                        <div className="absolute bottom-2.5 inset-x-2.5 flex items-center justify-between gap-2">
                          <span className="text-xs font-extrabold text-white truncate">
                            {post.username}
                          </span>
                          <button
                            type="button"
                            onClick={() => onShowToast(`Opened ${post.username} ad`)}
                            className={`px-3 py-1.5 rounded-xl text-[11px] font-extrabold shrink-0 cursor-pointer ${
                              isLightMode ? 'bg-white text-[#060606]' : 'golden-shine-btn text-[#1A0E07]'
                            }`}
                          >
                            {post.ctaLabel || 'Learn More'}
                          </button>
                        </div>
                      </div>
                    </div>
                  )}

                  {post.kind !== 'ad-landscape' && post.kind !== 'ad-vertical' && (
                    <div
                      style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                      className="relative w-full h-[270px] border-y overflow-hidden"
                    >
                      {post.mediaUrl && post.isVideoFile ? (
                        <video
                          src={post.mediaUrl}
                          poster={post.posterUrl}
                          muted={muted}
                          loop
                          playsInline
                          autoPlay={playing}
                          className="w-full h-full object-cover bg-black"
                        />
                      ) : (
                        <ResilientImage
                          src={post.mediaImg}
                          alt={post.username}
                          fallbackLabel={post.username}
                          className={`w-full h-full object-cover transition-transform duration-500 ${
                            playing ? 'scale-[1.02]' : 'scale-100'
                          }`}
                        />
                      )}

                      <span
                        className={`px-2.5 py-0.5 rounded-full border text-[10px] font-extrabold absolute top-2.5 left-3 ${
                          isLightMode
                            ? 'bg-white/95 border-stone-200 text-[#060606]'
                            : 'bg-[#1C120C]/90 border-[#E6B84C]/35 text-[#F6D365]'
                        }`}
                      >
                        {post.badge}
                      </span>

                      <span
                        className={`px-2.5 py-1 rounded-full border text-[10px] font-bold absolute bottom-2.5 left-3 max-w-[62%] truncate flex items-center gap-1.5 ${
                          isLightMode
                            ? 'bg-white/95 border-stone-200 text-[#060606]'
                            : 'bg-[#1C120C]/90 border-[#E6B84C]/35 text-[#FBF6EF]'
                        }`}
                      >
                        <Music2 className="w-3 h-3 text-[#B88B1E] shrink-0" />
                        <span className="truncate">{post.audio}</span>
                      </span>

                      <div className="absolute bottom-2.5 right-3 flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            setPlayingMap((prev) => ({ ...prev, [post.id]: !playing }))
                          }
                          aria-label="Play or Pause"
                          className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
                            isLightMode
                              ? 'bg-white/95 border-stone-200 text-[#060606]'
                              : 'bg-[#1C120C]/90 border-[#E6B84C]/35 text-[#FBF6EF]'
                          }`}
                        >
                          {playing ? (
                            <Pause className="w-3.5 h-3.5" />
                          ) : (
                            <Play className="w-3.5 h-3.5" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setMutedMap((prev) => ({ ...prev, [post.id]: !muted }))
                          }
                          aria-label="Mute or Unmute"
                          className={`w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer ${
                            isLightMode
                              ? 'bg-white/95 border-stone-200 text-[#060606]'
                              : 'bg-[#1C120C]/90 border-[#E6B84C]/35 text-[#FBF6EF]'
                          }`}
                        >
                          {muted ? (
                            <VolumeX className="w-3.5 h-3.5" />
                          ) : (
                            <Volume2 className="w-3.5 h-3.5" />
                          )}
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Action Row */}
                  <div
                    className="px-3.5 pt-3 flex items-center justify-between gap-2"
                    style={{ color: inkPrimary }}
                  >
                    <div className="flex items-center flex-wrap gap-x-3.5 gap-y-2 text-xs font-extrabold min-w-0">
                      <button
                        type="button"
                        onClick={() => handleLike(post)}
                        className="flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            liked ? 'fill-[#D4AF37] text-[#D4AF37]' : ''
                          }`}
                        />
                        <span className="font-mono tabular-nums font-extrabold">
                          {likesCount.toLocaleString()}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setCommentPostId(post.id)}
                        className="flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
                      >
                        <MessageCircle className="w-4 h-4" />
                        <span className="font-mono tabular-nums font-extrabold">
                          {cCount}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setRepostedMap((prev) => ({ ...prev, [post.id]: !reposted }));
                          onShowToast(reposted ? 'Repost removed' : 'Reposted to Feed');
                        }}
                        style={reposted ? { color: goldDeep } : undefined}
                        className="flex items-center gap-1.5 active:scale-95 transition cursor-pointer"
                      >
                        <Repeat2 className="w-4 h-4" />
                        <span className="font-mono tabular-nums font-extrabold">
                          {repostCount.toLocaleString()}
                        </span>
                      </button>

                      <button
                        type="button"
                        onClick={() => onShowToast(`Shared ${post.username}`)}
                        aria-label="Share"
                        className="active:scale-95 transition cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                      </button>

                      {post.isBoostable && onBoostFeedPost && (
                        <button
                          type="button"
                          onClick={() =>
                            onBoostFeedPost({
                              id: post.id,
                              authorName: post.username,
                              authorAvatar: post.avatarImg,
                              handle: post.handle,
                              timeAgo: 'Now',
                              caption: post.caption,
                              image: post.mediaImg,
                              likes: likesCount,
                              liked,
                              comments: [],
                            })
                          }
                          aria-label="Boost Post"
                          className="meei-boost-pill inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10.5px] font-extrabold active:scale-95 transition cursor-pointer"
                        >
                          <Megaphone className="w-3 h-3" />
                          <span>Boost Post</span>
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setSavedMap((prev) => ({ ...prev, [post.id]: !saved }));
                        onShowToast(saved ? 'Removed from saved' : 'Saved post');
                      }}
                      aria-label="Bookmark"
                      className="active:scale-95 transition cursor-pointer"
                    >
                      <Bookmark
                        className={`w-4 h-4 ${
                          saved ? 'fill-[#B88B1E] text-[#B88B1E]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  {/* Caption, More/Less & Translation */}
                  <div
                    className="px-3.5 pt-2 text-[13.5px] font-bold leading-relaxed"
                    style={{ color: inkPrimary }}
                  >
                    <span className="font-extrabold mr-1.5">{post.username}</span>
                    <span>{captionShown}</span>
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedMap((prev) => ({ ...prev, [post.id]: !expanded }))
                      }
                      className="text-[11px] font-extrabold ml-1.5 cursor-pointer"
                      style={{ color: inkMuted }}
                    >
                      {expanded ? 'less' : 'more'}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setTranslatedMap((prev) => ({
                          ...prev,
                          [post.id]: !isTranslated,
                        }))
                      }
                      className="block text-[11px] font-extrabold hover:underline mt-0.5 cursor-pointer"
                      style={{ color: goldDeep }}
                    >
                      {isTranslated ? 'See original' : 'See translation'}
                    </button>
                  </div>
                </article>
              );
            })
          )}
        </section>
      </main>

      {/* =====================================================================
           STORY VIEWER MODAL (5-segment progress + Watch Live / Reply)
           ===================================================================== */}
      {storyViewerIdx !== null && stories[storyViewerIdx] && (
        <div
          style={{ backgroundColor: canvasBg, color: inkPrimary }}
          className={`absolute inset-0 z-50 flex flex-col justify-between p-4 gap-2.5 overflow-hidden ${
            isStandaloneMobile
              ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
              : ''
          }`}
        >
          <div className="shrink-0 space-y-2.5">
            <div className="grid grid-cols-5 gap-1">
              {stories.slice(0, 5).map((_, i) => (
                <div
                  key={i}
                  className="h-1 rounded-full"
                  style={{
                    backgroundColor:
                      i <= storyViewerIdx ? inkPrimary : borderHairline,
                  }}
                />
              ))}
            </div>

            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-full p-[2px] bg-gradient-to-tr from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] shrink-0">
                  <ResilientImage
                    src={stories[storyViewerIdx].avatarImg}
                    alt={stories[storyViewerIdx].name}
                    fallbackLabel={stories[storyViewerIdx].name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-extrabold truncate">
                    {stories[storyViewerIdx].name}
                  </p>
                  <p className="text-[10.5px] font-bold truncate" style={{ color: inkMuted }}>
                    {stories[storyViewerIdx].meta}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setStoryViewerIdx(null)}
                style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
                aria-label="Close Story"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div
            style={{ borderColor: borderHairline, backgroundColor: surfaceBg }}
            className="relative flex-1 min-h-0 w-full max-w-sm mx-auto rounded-3xl overflow-hidden border shadow-sm"
          >
            <ResilientImage
              src={stories[storyViewerIdx].photo}
              alt={stories[storyViewerIdx].headline}
              fallbackLabel={stories[storyViewerIdx].name}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-4 text-white space-y-2">
              <p className="text-sm font-extrabold">{stories[storyViewerIdx].headline}</p>
              <p className="text-xs font-semibold text-white/90">
                {stories[storyViewerIdx].caption}
              </p>
              {stories[storyViewerIdx].stream && (
                <button
                  type="button"
                  onClick={() => {
                    const stream = stories[storyViewerIdx].stream;
                    setStoryViewerIdx(null);
                    if (stream) onOpenLiveStream(stream);
                  }}
                  className="px-3.5 py-1.5 rounded-full golden-shine-btn text-xs font-black cursor-pointer"
                >
                  Watch Live Room →
                </button>
              )}
            </div>
          </div>

          <div className="shrink-0 space-y-2">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!storyReplyInput.trim()) return;
                onShowToast(`Sent reply to ${stories[storyViewerIdx].name}`);
                setStoryReplyInput('');
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={storyReplyInput}
                onChange={(e) => setStoryReplyInput(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                placeholder="Send a reply..."
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="flex-1 rounded-full border px-3.5 py-2 text-xs font-bold focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className={`px-4 py-2 rounded-full text-xs font-extrabold shrink-0 cursor-pointer ${
                  isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
                }`}
              >
                Send
              </button>
            </form>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() =>
                  setStoryViewerIdx((storyViewerIdx - 1 + stories.length) % stories.length)
                }
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="py-2 rounded-xl border text-xs font-extrabold cursor-pointer"
              >
                Previous
              </button>
              <button
                type="button"
                onClick={() => setStoryViewerIdx((storyViewerIdx + 1) % stories.length)}
                className={`py-2 rounded-xl text-xs font-extrabold cursor-pointer ${
                  isLightMode ? 'bg-[#060606] text-[#FFFFFF]' : 'golden-shine-btn text-[#1A0E07]'
                }`}
              >
                Next
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
           COMMENT DRAWER MODAL
           ===================================================================== */}
      {activeCommentPost && (
        <div
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex flex-col justify-end"
          onClick={() => setCommentPostId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: canvasBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className={`rounded-t-3xl border-t p-4 space-y-3 shadow-2xl max-h-[82dvh] flex flex-col overscroll-contain ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
          >
            <div
              className="w-10 h-1 rounded-full mx-auto"
              style={{ backgroundColor: borderHairline }}
            />
            <div
              style={{ borderColor: borderHairline }}
              className="flex items-center justify-between border-b pb-2.5"
            >
              <h3 className="text-xs font-extrabold">
                Comments · {activeCommentPost.username}
              </h3>
              <button
                type="button"
                onClick={() => setCommentPostId(null)}
                style={{ backgroundColor: surfaceBg }}
                className="w-7 h-7 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {activeCommentsList.length === 0 ? (
                <p
                  className="text-xs font-bold text-center py-5"
                  style={{ color: inkMuted }}
                >
                  No comments yet.
                </p>
              ) : (
                activeCommentsList.map((item, idx) => (
                  <div
                    key={idx}
                    style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                    className="p-2.5 rounded-2xl border flex items-start justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-[11px] font-extrabold">{item.author}</p>
                      <p className="text-xs font-semibold break-words">{item.text}</p>
                    </div>
                    <span
                      className="text-[10px] font-mono tabular-nums shrink-0"
                      style={{ color: inkMuted }}
                    >
                      {item.time}
                    </span>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleCommentSubmit}
              style={{ borderColor: borderHairline }}
              className="flex items-center gap-2 pt-2 border-t"
            >
              <input
                type="text"
                value={commentInput}
                onChange={(e) => setCommentInput(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'nearest', behavior: 'smooth' })}
                placeholder="Add a comment..."
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="flex-1 rounded-full border px-3.5 py-2 text-xs font-bold focus:outline-none min-w-0"
              />
              <button
                type="submit"
                className={`px-4 py-2 rounded-full text-xs font-extrabold shrink-0 cursor-pointer ${
                  isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
                }`}
              >
                Post
              </button>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
           GALLERY UPLOAD MODAL (Connects directly to Feed & User Profile)
           ===================================================================== */}
      {uploadModalOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex flex-col justify-end"
          onClick={() => setUploadModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: canvasBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className={`rounded-t-3xl border-t p-4 space-y-3 shadow-2xl max-h-[88dvh] overflow-y-auto overscroll-contain no-scrollbar ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
          >
            <div
              className="w-10 h-1 rounded-full mx-auto"
              style={{ backgroundColor: borderHairline }}
            />
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-extrabold">New Post</h2>
              <button
                type="button"
                onClick={() => setUploadModalOpen(false)}
                style={{ backgroundColor: surfaceBg }}
                className="w-8 h-8 rounded-full flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
              className="rounded-2xl border p-3 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold">Gallery Media</p>
                  <p className="text-[11px] font-bold truncate" style={{ color: inkMuted }}>
                    {uploadFileName || 'Choose a photo or video from device'}
                  </p>
                </div>
                <label
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold cursor-pointer flex items-center gap-1.5 shrink-0 ${
                    isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  <span>Browse</span>
                  <input
                    type="file"
                    accept="image/*,video/*"
                    onChange={handleGalleryFileChange}
                    className="hidden"
                  />
                </label>
              </div>

              <div
                style={{ backgroundColor: elevSurfaceBg, borderColor: borderHairline }}
                className="w-full h-40 rounded-xl overflow-hidden border flex items-center justify-center"
              >
                {uploadMediaUrl && uploadIsVideoFile ? (
                  <video
                    src={uploadMediaUrl}
                    controls
                    playsInline
                    className="w-full h-full object-cover bg-black"
                  />
                ) : (
                  <ResilientImage
                    src={
                      uploadMediaUrl ||
                      'https://images.unsplash.com/photo-1516450360452-9312f5e86fc7?auto=format&fit=crop&w=900&q=80'
                    }
                    alt="Upload Preview"
                    fallbackLabel="MEEi Media"
                    className="w-full h-full object-cover"
                  />
                )}
              </div>

              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'post', label: 'Photo', icon: Camera },
                    { id: 'video', label: 'Long Video', icon: Film },
                    { id: 'reel', label: 'Reels', icon: Clapperboard },
                  ] as const
                ).map((tab) => {
                  const Icon = tab.icon;
                  const active = uploadKind === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setUploadKind(tab.id)}
                      style={
                        active
                          ? undefined
                          : {
                              backgroundColor: canvasBg,
                              borderColor: borderHairline,
                              color: inkPrimary,
                            }
                      }
                      className={`py-2 rounded-xl text-xs font-extrabold inline-flex items-center justify-center gap-1 cursor-pointer ${
                        active
                          ? isLightMode
                            ? 'bg-[#060606] text-[#F6E27A]'
                            : 'golden-shine-btn text-[#1A0E07]'
                          : 'border'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <input
                type="text"
                value={uploadTitle}
                onChange={(e) => setUploadTitle(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                placeholder="Post title..."
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="w-full rounded-xl border px-3.5 py-2 text-xs font-bold focus:outline-none"
              />
              <textarea
                rows={2}
                value={uploadCaption}
                onChange={(e) => setUploadCaption(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                placeholder="Write a caption..."
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="w-full rounded-2xl border px-3.5 py-2 text-xs font-bold focus:outline-none"
              />
              <input
                type="text"
                value={uploadHashtags}
                onChange={(e) => setUploadHashtags(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                placeholder="#MEEi #Reels #Creator"
                style={{
                  backgroundColor: surfaceBg,
                  borderColor: borderHairline,
                  color: inkPrimary,
                }}
                className="w-full rounded-xl border px-3.5 py-2 text-xs font-bold focus:outline-none"
              />
            </div>

            <button
              type="button"
              disabled={uploadingFeedPost}
              onClick={handlePublishGalleryPost}
              className={`w-full py-2.5 rounded-2xl text-xs font-extrabold border border-[#D4AF37]/60 cursor-pointer disabled:opacity-60 ${
                isLightMode ? 'bg-[#060606] text-[#F6E27A]' : 'golden-shine-btn text-[#1A0E07]'
              }`}
            >
              {uploadingFeedPost ? 'Publishing...' : 'Publish to Feed, Search & Profile'}
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
           ACTIVITY NOTIFICATIONS DRAWER
           ===================================================================== */}
      {activityOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex flex-col justify-end"
          onClick={() => setActivityOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: canvasBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className={`rounded-t-3xl border-t p-4 space-y-2.5 shadow-2xl max-h-[75dvh] overflow-y-auto overscroll-contain no-scrollbar ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
          >
            <div
              className="w-10 h-1 rounded-full mx-auto"
              style={{ backgroundColor: borderHairline }}
            />
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold">Activity &amp; Alerts</h3>
              <button
                type="button"
                onClick={() => setActivityOpen(false)}
                className="text-xs font-extrabold cursor-pointer"
                style={{ color: inkMuted }}
              >
                Close
              </button>
            </div>
            <div className="space-y-2 text-xs">
              {systemNotifications.slice(0, 3).map((n) => (
                <div
                  key={n.notifId}
                  style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                  className="p-2.5 rounded-2xl border flex items-center justify-between gap-2"
                >
                  <span className="font-extrabold">{n.title}</span>
                  <span className="text-[10px] font-mono" style={{ color: inkMuted }}>
                    System
                  </span>
                </div>
              ))}
              {localSystemAlerts.slice(0, 2).map((a) => (
                <div
                  key={a.id}
                  style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                  className="p-2.5 rounded-2xl border flex items-center justify-between gap-2"
                >
                  <span className="font-extrabold">{a.title}</span>
                  <span className="text-[10px] font-mono" style={{ color: inkMuted }}>
                    {a.timeLabel}
                  </span>
                </div>
              ))}
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                className="p-2.5 rounded-2xl border flex items-center justify-between"
              >
                <span className="font-extrabold">Aarav liked your reel post</span>
                <span className="text-[10px] font-mono" style={{ color: inkMuted }}>
                  3m
                </span>
              </div>
              <div
                style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                className="p-2.5 rounded-2xl border flex items-center justify-between"
              >
                <span className="font-extrabold">Meera reposted your video</span>
                <span className="text-[10px] font-mono" style={{ color: inkMuted }}>
                  18m
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
           SAVED BOOKMARKS SHEET
           ===================================================================== */}
      {savedDrawerOpen && (
        <div
          className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex flex-col justify-end"
          onClick={() => setSavedDrawerOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              backgroundColor: canvasBg,
              borderColor: borderHairline,
              color: inkPrimary,
            }}
            className={`rounded-t-3xl border-t p-4 space-y-2.5 shadow-2xl max-h-[75dvh] flex flex-col overscroll-contain ${
              isStandaloneMobile
                ? 'pb-[max(1rem,calc(0.75rem+env(safe-area-inset-bottom)))]'
                : ''
            }`}
          >
            <div
              className="w-10 h-1 rounded-full mx-auto"
              style={{ backgroundColor: borderHairline }}
            />
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-extrabold">Saved Posts</h3>
              <button
                type="button"
                onClick={() => setSavedDrawerOpen(false)}
                className="text-xs font-extrabold cursor-pointer"
                style={{ color: inkMuted }}
              >
                Close
              </button>
            </div>
            <div className="flex-1 overflow-y-auto no-scrollbar space-y-2 py-1">
              {savedPosts.length === 0 ? (
                <p
                  className="text-xs font-bold text-center py-6"
                  style={{ color: inkMuted }}
                >
                  Tap the bookmark icon on any post to save it here.
                </p>
              ) : (
                savedPosts.map((p) => (
                  <div
                    key={p.id}
                    style={{ backgroundColor: surfaceBg, borderColor: borderHairline }}
                    className="p-2.5 rounded-2xl border flex items-center justify-between gap-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold">{p.username}</p>
                      <p className="text-[11px] font-semibold truncate" style={{ color: inkMuted }}>
                        {p.caption}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setSavedMap((prev) => ({ ...prev, [p.id]: false }))
                      }
                      className="text-[11px] font-extrabold shrink-0 cursor-pointer"
                      style={{ color: goldDeep }}
                    >
                      Remove
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
