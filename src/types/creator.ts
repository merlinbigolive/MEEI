export type DevicePlatform = 'ios' | 'android';

export type WorkspaceView = 'studio' | 'code';

export type MobileTab = 'preview' | 'customize' | 'bag' | 'export';

export type EditorSection =
  | 'theme'
  | 'profile'
  | 'socials'
  | 'hub'
  | 'video'
  | 'content'
  | 'footer';

export type CodeTab = 'reactNative' | 'swiftui' | 'compose' | 'tokens';

export interface CreatorTheme {
  name: string;
  canvasBg: string;
  cardBg: string;
  elevBg: string;
  accentColor: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  borderSubtle: string;
  ctaBg: string;
  ctaText: string;
  radius: number;
}

export interface CreatorProfile {
  name: string;
  verified: boolean;
  goldenBadgeEnabled?: boolean;
  subscriptionEnabled: boolean;
  subscriptionLabel: string;
  subscriptionMonthlyPrice: number;
  tagline: string;
  bio: string;
  scriptText: string;
  bannerUrl: string;
  bannerMediaType?: 'image' | 'video';
  avatarUrl: string;
  url: string;
  videoCallSlot?: string;
}

export interface SocialLink {
  id: string;
  name: string;
  enabled: boolean;
  handle: string;
  url: string;
}

export interface QuickHubCollectionItem {
  label: string;
  meta: string;
}

export interface QuickHubItem {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  items: QuickHubCollectionItem[];
}

export interface FeaturedVideo {
  badge: string;
  title: string;
  description: string;
  thumbnailUrl: string;
  ctaLabel: string;
}

export interface EditorialPost {
  id: string;
  title: string;
  readTime: string;
  date: string;
  image: string;
  excerpt: string;
}

export interface ShopProduct {
  id: string;
  name: string;
  price: number;
  subtitle: string;
  image: string;
}

export interface FooterConfig {
  brandLabel: string;
}

export interface CreatorAppState {
  themeKey: string;
  theme: CreatorTheme;
  profile: CreatorProfile;
  socials: SocialLink[];
  quickHub: QuickHubItem[];
  featuredVideo: FeaturedVideo;
  posts: EditorialPost[];
  products: ShopProduct[];
  footer: FooterConfig;
}

export interface CartItem extends ShopProduct {
  qty: number;
}

export type AppearanceMode = 'system' | 'light' | 'dark';

export interface UserPrivacySettings {
  uid: string;
  hideLocation: boolean;
  hideOnlineStatus: boolean;
  hideDeviceModel: boolean;
  hideRecentActiveTime: boolean;
  hideRealmatchModule: boolean;
  hideTestingGameplayInProfile: boolean;
  hideMyStreamTime: boolean;
  doNotDisturbFromStrangers: boolean;
  strangerMessagesCollapse: boolean;
  doNotAcceptStrangerPkInvites: boolean;
  liveRecording: boolean;
  closeProfileScreenshots: boolean;
  verifiedAge: number | null;
  age18Confirmed: boolean;
  updatedAtMs: number;
}

export interface MessageNotificationSettings {
  uid: string;
  directInboxAlerts: boolean;
  strangerRequestAlerts: boolean;
  soundAndVibration: boolean;
  pkAndLiveInviteAlerts: boolean;
  jobsAndSystemAlerts: boolean;
  updatedAtMs: number;
}

export interface BlockedAccountRecord {
  blockId: string;
  ownerUid: string;
  blockedUid: string;
  blockedName: string;
  blockedPublicId?: string;
  blockedAvatar?: string;
  reason?: string;
  createdAtMs: number;
}

export interface LegalPolicySection {
  policyId: string;
  orderIndex: number;
  title: string;
  summary: string;
  body: string;
  version: string;
  updatedAtMs: number;
  updatedByEmail: string;
}

export type GrievanceCategory =
  | 'Privacy'
  | 'Payment'
  | 'Copyright'
  | 'Harassment'
  | 'Suspension Appeal'
  | 'General';

export interface GrievanceTicketRecord {
  ticketId: string;
  ownerUid: string;
  ownerName: string;
  ownerEmail: string;
  category: GrievanceCategory;
  subject: string;
  details: string;
  status: 'OPEN' | 'UNDER_REVIEW' | 'RESOLVED';
  adminResponse?: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export type JobType = 'Full-time' | 'Part-time' | 'Contract' | 'Internship';
export type JobWorkLocation = 'Remote' | 'On-site' | 'Hybrid';
export type JobApplicationStatus =
  | 'Submitted'
  | 'Under Review'
  | 'Shortlisted'
  | 'Interview Scheduled'
  | 'Selected'
  | 'Rejected'
  | 'Withdrawn';

export interface JobPostingRecord {
  jobId: string;
  title: string;
  department: string;
  description: string;
  responsibilities: string;
  requiredSkills: string;
  experience: string;
  jobType: JobType;
  workLocation: JobWorkLocation;
  salaryRange: string;
  deadlineIso: string;
  status: 'Open' | 'Closed';
  published: boolean;
  createdByEmail: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface JobApplicationStatusHistoryItem {
  status: JobApplicationStatus;
  note: string;
  changedByEmail: string;
  changedAtMs: number;
}

export interface JobApplicationRecord {
  appId: string;
  jobId: string;
  jobTitle: string;
  applicantUid: string;
  fullName: string;
  meeiUsername: string;
  meeiPublicId: string;
  email: string;
  mobileNumber: string;
  country: string;
  city: string;
  skills: string;
  workExperience: string;
  education: string;
  resumeFileName: string;
  resumeSizeBytes: number;
  portfolioUrl?: string;
  coverLetter: string;
  status: JobApplicationStatus;
  adminNotes?: string;
  allowResubmission: boolean;
  statusHistory: JobApplicationStatusHistoryItem[];
  createdAtMs: number;
  updatedAtMs: number;
}

export type VirtualGiftCategory = 'Big Screen' | 'Luxury' | 'SVIP' | 'Event';

export type VirtualGiftAnimationType = 'lottie' | 'mp4' | 'webp' | 'gif' | 'none';

export type VirtualGiftSize = 'small' | 'big';

export interface VirtualGiftRecord {
  giftId: string;
  name: string;
  category: VirtualGiftCategory;
  giftSize?: VirtualGiftSize;
  diamondPrice: number;
  beansReward: number;
  thumbnailUrl: string;
  thumbnailPath?: string;
  animationUrl?: string;
  animationPath?: string;
  animationType: VirtualGiftAnimationType;
  durationSeconds: number;
  isActive: boolean;
  sortOrder: number;
  createdByEmail: string;
  createdAtMs: number;
  updatedAtMs: number;
}

export interface UserWalletRecord {
  uid: string;
  diamondBalance: number;
  beansBalance: number;
  updatedAtMs: number;
}

export interface GiftTransactionRecord {
  txId: string;
  senderUid: string;
  senderName: string;
  hostUid: string;
  hostName: string;
  giftId: string;
  giftName: string;
  giftSize?: VirtualGiftSize;
  thumbnailUrl: string;
  animationUrl?: string;
  animationType: VirtualGiftAnimationType;
  durationSeconds: number;
  diamondPrice: number;
  diamondsSpent: number;
  beansReward: number;
  beansEarned: number;
  qty: number;
  roomId: string;
  roomType: 'live_house' | 'creator_studio';
  createdAtMs: number;
}

export interface RoomGiftEventRecord {
  eventId: string;
  roomId: string;
  roomType: 'live_house' | 'creator_studio';
  senderUid: string;
  senderName: string;
  hostUid: string;
  hostName: string;
  giftId: string;
  giftName: string;
  giftSize?: VirtualGiftSize;
  thumbnailUrl: string;
  animationUrl?: string;
  animationType: VirtualGiftAnimationType;
  durationSeconds: number;
  qty: number;
  diamondsSpent: number;
  beansEarned: number;
  createdAtMs: number;
}

export type UserPostKind = 'post' | 'long_video' | 'reel';

export interface UserPostRecord {
  postId: string;
  authorUid: string;
  authorName: string;
  authorPublicId: string;
  authorAvatar?: string;
  kind: UserPostKind;
  title: string;
  caption: string;
  mediaUrl: string;
  posterUrl?: string;
  storagePath?: string;
  isVideo: boolean;
  duration?: string;
  visibility: 'public';
  likesCount: number;
  viewsCount: number;
  createdAtMs: number;
  updatedAtMs: number;
}
