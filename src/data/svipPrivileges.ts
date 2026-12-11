export type SvipPrivilegeIconKey =
  | 'user'
  | 'eyeOff'
  | 'gift'
  | 'refresh'
  | 'shieldCheck'
  | 'shieldAlert'
  | 'globe'
  | 'sparkles'
  | 'award'
  | 'shield';

export interface SvipPrivilegeItem {
  id: string;
  num: string;
  title: string;
  subtitle: string;
  tierRequired: number;
  minTier: number;
  pointsCost: number;
  summary: string;
  category: 'privacy' | 'identity' | 'moderation' | 'stage';
  iconKey: SvipPrivilegeIconKey;
}

export const SVIP_PRIVILEGES_CATALOG: SvipPrivilegeItem[] = [
  {
    id: 'mystery_man',
    num: '01',
    title: 'Mystery Man Identity',
    subtitle: 'Enter rooms under a masked Mystery Alias.',
    tierRequired: 4,
    minTier: 4,
    pointsCost: 8000,
    summary: 'Join live rooms under a masked Mystery Alias without exposing your real User ID.',
    category: 'privacy',
    iconKey: 'user',
  },
  {
    id: 'invisible_visitor',
    num: '02',
    title: 'Invisible Profile Visitor',
    subtitle: 'View profiles and rooms with zero visitor trace.',
    tierRequired: 4,
    minTier: 4,
    pointsCost: 6000,
    summary: 'Browse any profile and check live house rooms without leaving visitor footprints.',
    category: 'privacy',
    iconKey: 'eyeOff',
  },
  {
    id: 'mystery_gifter',
    num: '03',
    title: 'Mystery Gifter Mode',
    subtitle: 'Send luxury gifts anonymously as Mystery Patron.',
    tierRequired: 5,
    minTier: 5,
    pointsCost: 9000,
    summary: 'Send Royal gifts anonymously as Mystery Patron while still unlocking room XP.',
    category: 'privacy',
    iconKey: 'gift',
  },
  {
    id: 'reset_id',
    num: '04',
    title: 'VIP User ID Reset (Own Country)',
    subtitle: 'Switch or reset your own-country MEEi ID (2x/mo).',
    tierRequired: 3,
    minTier: 3,
    pointsCost: 5000,
    summary: 'Customize or reset your MEEi User ID within your own country (2x/month free for VIP).',
    category: 'identity',
    iconKey: 'refresh',
  },
  {
    id: 'unban_b_class',
    num: '05',
    title: 'B-Class Live Unban Shield',
    subtitle: 'Priority SVIP point appeal for B-Class rooms.',
    tierRequired: 6,
    minTier: 6,
    pointsCost: 15000,
    summary: 'Submit priority SVIP point appeal for B-Class room or live suspension recovery.',
    category: 'moderation',
    iconKey: 'shieldCheck',
  },
  {
    id: 'unban_a_class',
    num: '06',
    title: 'A-Class ID Unban Priority',
    subtitle: 'Top-tier appeal queue for A-Class IDs.',
    tierRequired: 7,
    minTier: 7,
    pointsCost: 22000,
    summary: 'Highest-tier SVIP point appeal queue for A-Class account moderation review.',
    category: 'moderation',
    iconKey: 'shieldAlert',
  },
  {
    id: 'ban_b_class_target',
    num: '07',
    title: 'Report & B-Class Room Freeze',
    subtitle: 'Flag rule-breakers for instant Country Admin freeze.',
    tierRequired: 6,
    minTier: 6,
    pointsCost: 18000,
    summary: 'Flag rule-breaking hosts/spammers for immediate Country Admin moderation freeze.',
    category: 'moderation',
    iconKey: 'globe',
  },
  {
    id: 'golden_entry_ride',
    num: '08',
    title: 'Golden Royal Entry Ride',
    subtitle: 'Animated Golden Chariot arrival in Live House.',
    tierRequired: 2,
    minTier: 2,
    pointsCost: 4000,
    summary: 'Trigger animated Golden Chariot & shimmer banner upon entering Live House rooms.',
    category: 'stage',
    iconKey: 'sparkles',
  },
  {
    id: 'custom_nameplate',
    num: '09',
    title: 'Sovereign Crown Nameplate',
    subtitle: 'Embossed gold nameplate across chat & comments.',
    tierRequired: 3,
    minTier: 3,
    pointsCost: 4500,
    summary: 'Display embossed SVIP gold border & glowing nameplate across comments and IM.',
    category: 'stage',
    iconKey: 'award',
  },
  {
    id: 'anti_kick_mute_shield',
    num: '10',
    title: 'Anti-Kick & Mute Immunity',
    subtitle: 'Protected from non-admin room kicks & mutes.',
    tierRequired: 5,
    minTier: 5,
    pointsCost: 12000,
    summary: 'Protect your seat from non-admin room kicks and temporary viewer chat mutes.',
    category: 'moderation',
    iconKey: 'shield',
  },
];

export const DEFAULT_ACTIVE_SVIP_IDS: string[] = [
  'mystery_man',
  'invisible_visitor',
  'golden_entry_ride',
  'custom_nameplate',
];
