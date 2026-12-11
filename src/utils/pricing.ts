import { AdScopeType, OpeningAdScopeType } from '../firebase';

export const GST_RATE = 0.18;

export interface GstBreakdown {
  baseAmount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
}

export function calculateWithGst(baseAmount: number): GstBreakdown {
  const safeBase = Math.max(0, Math.round(baseAmount * 100) / 100);
  const gstAmount = Math.round(safeBase * GST_RATE * 100) / 100;
  const totalAmount = Math.round((safeBase + gstAmount) * 100) / 100;
  return {
    baseAmount: safeBase,
    gstRate: GST_RATE,
    gstAmount,
    totalAmount,
  };
}

export interface CampaignReachEstimate {
  estimatedReach: number;
  baseInr: number;
  gstInr: number;
  totalInr: number;
}

/**
 * Dynamic Meta/Instagram-style reach-based pricing.
 * No fixed price: total adjusts automatically by selected geo scope,
 * audience breadth (age span + gender), duration days, and Main Admin rate.
 */
export function calculateDynamicCampaignAdPricing(params: {
  scopeType: AdScopeType;
  countriesCount: number;
  citiesCount: number;
  ageMin: number;
  ageMax: number;
  genders: string[];
  durationDays: number;
  ratePer1kInr: number;
}): CampaignReachEstimate {
  const rate = Math.max(15, Math.min(2000, Number(params.ratePer1kInr) || 85));
  const days = Math.max(1, Math.min(90, Math.trunc(params.durationDays || 3)));
  const ageSpan = Math.max(5, Math.min(86, (params.ageMax || 45) - (params.ageMin || 18)));
  const ageFactor = Math.max(0.45, Math.min(1.35, ageSpan / 35));
  const genderFactor =
    params.genders.includes('All') || params.genders.length >= 2 ? 1.15 : 0.78;

  let baseDailyReach = 4500;
  if (params.scopeType === 'specific_cities') {
    const cCount = Math.max(1, params.citiesCount);
    baseDailyReach = 2400 + cCount * 1950;
  } else if (params.scopeType === 'global') {
    const countryFactor = Math.max(1, Math.min(196, params.countriesCount || 195));
    baseDailyReach = countryFactor >= 50 ? 48000 : 7500 + countryFactor * 2600;
  } else {
    baseDailyReach = 9200;
  }

  const estimatedReach = Math.max(
    1200,
    Math.round(baseDailyReach * ageFactor * genderFactor * (0.75 + days * 0.55))
  );
  const rawBaseInr = Math.max(99, Math.round((estimatedReach / 1000) * rate));
  const gst = calculateWithGst(rawBaseInr);
  return {
    estimatedReach,
    baseInr: gst.baseAmount,
    gstInr: gst.gstAmount,
    totalInr: gst.totalAmount,
  };
}

export interface OpeningAdReachEstimate {
  estimatedImpressions: number;
  baseInr: number;
  gstInr: number;
  totalInr: number;
}

/**
 * Dynamic reach-based pricing for full-screen App Opening Ads controlled by Main Admin base rate.
 */
export function calculateDynamicOpeningAdPricing(params: {
  scopeType: OpeningAdScopeType;
  countriesCount: number;
  durationDays: number;
  mediaKind: 'photo' | 'video';
  baseDailyInr: number;
}): OpeningAdReachEstimate {
  const dailyRate = Math.max(50, Math.min(50000, Number(params.baseDailyInr) || 650));
  const days = Math.max(1, Math.min(30, Math.trunc(params.durationDays || 1)));
  const mediaMultiplier = params.mediaKind === 'video' ? 1.25 : 1.0;

  let scopeReachMultiplier = 1.0;
  let geoPriceMultiplier = 1.0;
  if (params.scopeType === 'countries') {
    const cnt = Math.max(1, params.countriesCount);
    scopeReachMultiplier = 1 + cnt * 0.62;
    geoPriceMultiplier = 1 + cnt * 0.45;
  } else if (params.scopeType === 'global') {
    scopeReachMultiplier = 8.4;
    geoPriceMultiplier = 4.5;
  }

  const estimatedImpressions = Math.max(
    5000,
    Math.round(14000 * days * scopeReachMultiplier * (params.mediaKind === 'video' ? 1.15 : 1))
  );
  const baseInr = Math.max(
    149,
    Math.round(dailyRate * days * geoPriceMultiplier * mediaMultiplier)
  );
  const gst = calculateWithGst(baseInr);
  return {
    estimatedImpressions,
    baseInr: gst.baseAmount,
    gstInr: gst.gstAmount,
    totalInr: gst.totalAmount,
  };
}

/**
 * Strict safe external website URL validation for App Opening Ad Website Links.
 * Accepts https:// only and blocks javascript:, data:, vbscript:, file:, etc.
 */
export function isValidHttpsUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' && Boolean(parsed.hostname) && parsed.hostname.includes('.');
  } catch {
    return false;
  }
}

export interface DiamondPackOption {
  id: string;
  diamonds: number;
  bonusDiamonds: number;
  label: string;
  baseInr: number;
}

export const DIAMOND_PACKS: DiamondPackOption[] = [
  { id: 'dia_100', diamonds: 100, bonusDiamonds: 10, label: 'Starter Pouch', baseInr: 99 },
  { id: 'dia_500', diamonds: 500, bonusDiamonds: 65, label: 'Creator Bag', baseInr: 449 },
  { id: 'dia_2000', diamonds: 2000, bonusDiamonds: 350, label: 'Royal Chest', baseInr: 1599 },
  { id: 'dia_6000', diamonds: 6000, bonusDiamonds: 1200, label: 'Sovereign Vault', baseInr: 4499 },
];

const OPENING_AD_CURSOR_KEY = 'meei_opening_ad_slot_cursor_v1';

/**
 * Rotates up to 4 active opening ads deterministically: Slot 1 -> 2 -> 3 -> 4 -> 1.
 */
export function pickNextOpeningAdFromPool<T extends { slotNumber?: number }>(ads: T[]): T | null {
  if (!ads || ads.length === 0) return null;
  const sorted = [...ads].sort((a, b) => (a.slotNumber || 99) - (b.slotNumber || 99));
  const pool = sorted.slice(0, 4);
  try {
    const prevRaw = localStorage.getItem(OPENING_AD_CURSOR_KEY);
    const prevIdx = prevRaw !== null ? parseInt(prevRaw, 10) : -1;
    const nextIdx = Number.isNaN(prevIdx) ? 0 : (prevIdx + 1) % pool.length;
    localStorage.setItem(OPENING_AD_CURSOR_KEY, String(nextIdx));
    return pool[nextIdx] || pool[0];
  } catch {
    return pool[0];
  }
}
