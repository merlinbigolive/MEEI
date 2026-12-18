import React, { useMemo, useState } from 'react';
import {
  Calendar,
  CheckCircle2,
  Clock,
  Globe,
  MapPin,
  Megaphone,
  Plus,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  AdPostMediaType,
  AdPromotionRecord,
  AdScopeType,
  DEFAULT_SA_PRICING,
  SaPricingConfig,
} from '../firebase';
import { calculateDynamicCampaignAdPricing } from '../utils/pricing';
import { ResilientImage } from './ResilientImage';

export interface BoostablePostOption {
  id: string;
  title: string;
  mediaType: AdPostMediaType;
  thumbnail?: string;
}

interface BoostPostSheetProps {
  initialPost?: BoostablePostOption | null;
  availablePosts: BoostablePostOption[];
  userAdPromotions: AdPromotionRecord[];
  saPricing?: SaPricingConfig;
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
    baseInr: number;
    gstInr: number;
    budgetInr: number;
    estimatedReach: number;
  }) => Promise<AdPromotionRecord | null>;
  onClose: () => void;
  onShowToast: (msg: string) => void;
}

const GLOBAL_COUNTRIES = [
  'India',
  'United States',
  'United Kingdom',
  'UAE',
  'Canada',
  'Australia',
  'Singapore',
  'Indonesia',
  'Germany',
  'France',
  'Japan',
  'Brazil',
  'Saudi Arabia',
  'Malaysia',
  'Nepal',
  'Bangladesh',
];

const INDIA_CITIES = [
  'Mumbai',
  'Delhi NCR',
  'Bengaluru',
  'Hyderabad',
  'Kolkata',
  'Chennai',
  'Pune',
  'Jaipur',
  'Ahmedabad',
  'Lucknow',
  'Chandigarh',
  'Surat',
];

const GLOBAL_CITIES = [
  'Dubai',
  'London',
  'New York',
  'Toronto',
  'Singapore',
  'Sydney',
  'Tokyo',
  'Jakarta',
  'Berlin',
  'Paris',
];

const GENDER_OPTIONS = ['All', 'Female', 'Male', 'Other'];

const BUDGET_PRESETS = [199, 499, 999, 2499];

function toLocalDateTimeInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

export const BoostPostSheet: React.FC<BoostPostSheetProps> = ({
  initialPost,
  availablePosts,
  userAdPromotions,
  saPricing = DEFAULT_SA_PRICING,
  onSubmitAdPromotion,
  onClose,
  onShowToast,
}) => {
  const [selectedPostId, setSelectedPostId] = useState<string>(
    initialPost?.id || availablePosts[0]?.id || 'post_default'
  );
  const selectedPost = useMemo(
    () =>
      availablePosts.find((p) => p.id === selectedPostId) ||
      initialPost || {
        id: 'post_default',
        title: 'Creator Spotlight Post',
        mediaType: 'post' as AdPostMediaType,
      },
    [availablePosts, selectedPostId, initialPost]
  );

  const [scopeType, setScopeType] = useState<AdScopeType>('own_country');
  const [selectedCountries, setSelectedCountries] = useState<string[]>(['India']);
  const [selectedCities, setSelectedCities] = useState<string[]>(['Mumbai', 'Delhi NCR']);
  const [customCityInput, setCustomCityInput] = useState('');

  const [ageMin, setAgeMin] = useState<number>(18);
  const [ageMax, setAgeMax] = useState<number>(35);
  const [genders, setGenders] = useState<string[]>(['All']);

  const [startAt, setStartAt] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 15 * 60 * 1000))
  );
  const [endAt, setEndAt] = useState<string>(() =>
    toLocalDateTimeInputValue(new Date(Date.now() + 3 * 24 * 60 * 60 * 1000))
  );

  const [durationDays, setDurationDays] = useState<number>(3);
  const [paymentMethod, setPaymentMethod] = useState<'upi' | 'card' | 'wallet'>('upi');
  const [submitting, setSubmitting] = useState(false);

  const cityPool = useMemo(
    () => (scopeType === 'global' ? [...INDIA_CITIES, ...GLOBAL_CITIES] : INDIA_CITIES),
    [scopeType]
  );

  const computedDays = useMemo(() => {
    const startMs = new Date(startAt).getTime();
    const endMs = new Date(endAt).getTime();
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
      return Math.max(1, Math.min(90, Math.round((endMs - startMs) / (24 * 60 * 60 * 1000)) || 1));
    }
    return durationDays;
  }, [startAt, endAt, durationDays]);

  const dynamicQuote = useMemo(
    () =>
      calculateDynamicCampaignAdPricing({
        scopeType,
        countriesCount: selectedCountries.length,
        citiesCount: selectedCities.length,
        ageMin,
        ageMax: Math.max(ageMin, ageMax),
        genders,
        durationDays: computedDays,
        ratePer1kInr: saPricing.campaignCostPer1kReachInr,
      }),
    [
      scopeType,
      selectedCountries.length,
      selectedCities.length,
      ageMin,
      ageMax,
      genders,
      computedDays,
      saPricing.campaignCostPer1kReachInr,
    ]
  );

  const handleChangeScope = (next: AdScopeType) => {
    setScopeType(next);
    if (next === 'own_country') {
      setSelectedCountries(['India']);
      setSelectedCities([]);
    } else if (next === 'specific_cities') {
      setSelectedCountries(['India']);
      if (selectedCities.length === 0) {
        setSelectedCities(['Mumbai', 'Delhi NCR']);
      }
    } else {
      setSelectedCountries(['India', 'United States', 'UAE', 'United Kingdom']);
    }
  };

  const toggleCountry = (country: string) => {
    setSelectedCountries((prev) => {
      if (prev.includes(country)) {
        return prev.length > 1 ? prev.filter((c) => c !== country) : prev;
      }
      return [...prev, country];
    });
  };

  const toggleCity = (city: string) => {
    setSelectedCities((prev) =>
      prev.includes(city) ? prev.filter((c) => c !== city) : [...prev, city]
    );
  };

  const handleAddCustomCity = () => {
    const clean = customCityInput.trim();
    if (!clean) return;
    if (!selectedCities.includes(clean)) {
      setSelectedCities((prev) => [...prev, clean]);
    }
    setCustomCityInput('');
  };

  const toggleGender = (g: string) => {
    if (g === 'All') {
      setGenders(['All']);
      return;
    }
    setGenders((prev) => {
      const withoutAll = prev.filter((x) => x !== 'All');
      const next = withoutAll.includes(g)
        ? withoutAll.filter((x) => x !== g)
        : [...withoutAll, g];
      return next.length === 0 ? ['All'] : next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSubmitAdPromotion) return;

    const startMs = new Date(startAt).getTime();
    const endMs = new Date(endAt).getTime();
    if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) {
      onShowToast('End date & time must be after start date & time');
      return;
    }
    if (scopeType === 'specific_cities' && selectedCities.length === 0) {
      onShowToast('Select at least 1 city for specific city targeting');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmitAdPromotion({
        postId: selectedPost.id,
        postTitle: selectedPost.title,
        postMediaType: selectedPost.mediaType,
        postThumbnail: selectedPost.thumbnail,
        scopeType,
        countries:
          scopeType === 'own_country'
            ? ['India']
            : selectedCountries.length > 0
              ? selectedCountries
              : ['India'],
        cities: scopeType === 'own_country' ? [] : selectedCities,
        ageMin,
        ageMax: Math.max(ageMin, ageMax),
        genders,
        startAtIso: startAt.replace('T', ' '),
        endAtIso: endAt.replace('T', ' '),
        baseInr: dynamicQuote.baseInr,
        gstInr: dynamicQuote.gstInr,
        budgetInr: dynamicQuote.totalInr,
        estimatedReach: dynamicQuote.estimatedReach,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 pb-4">
      {/* Sheet Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-300 to-amber-500 text-stone-950 flex items-center justify-center shrink-0">
            <Megaphone className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            <h4 className="font-serif text-base font-bold text-white truncate">
              Boost Post · Paid Promotion
            </h4>
            <p className="text-[10.5px] text-amber-200/75 truncate">
              Choose location, age, gender, schedule &amp; submit for Admin approval
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-full bg-[#281910] shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* 1. Select Post */}
        <div className="p-3 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 space-y-2">
          <label className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 block">
            1. Select Post / Video to Boost
          </label>
          <div className="flex items-center gap-2.5">
            {selectedPost.thumbnail && (
              <div className="w-12 h-12 rounded-xl overflow-hidden shrink-0 border border-[#E6B84C]/30">
                <ResilientImage
                  src={selectedPost.thumbnail}
                  alt={selectedPost.title}
                  fallbackLabel={selectedPost.title}
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <select
              value={selectedPost.id}
              onChange={(e) => setSelectedPostId(e.target.value)}
              className="flex-1 min-w-0 rounded-xl bg-[#1C120C] border border-[#E6B84C]/30 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-amber-400"
            >
              {availablePosts.map((p) => (
                <option key={p.id} value={p.id}>
                  [{p.mediaType === 'reel' ? 'Reel' : p.mediaType === 'long_video' ? 'Video' : 'Post'}]{' '}
                  {p.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* 2. Target Location (Own Country / Specific Cities / Global) */}
        <div className="p-3 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              <span>2. Where to Show Ad</span>
            </span>
            <span className="text-[10px] text-[#D6C2AA]">
              {selectedCountries.length} country · {selectedCities.length || 'All'} cities
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['own_country', 'Own Country'],
                ['specific_cities', 'Specific Cities'],
                ['global', 'Global'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => handleChangeScope(key)}
                className={`py-2 px-1.5 rounded-xl text-[10.5px] font-bold border transition-colors ${
                  scopeType === key
                    ? 'golden-shine-btn text-[#1A0E07] border-[#FFF0A8]/60'
                    : 'bg-[#1C120C] text-[#F3E5D0] border-[#E6B84C]/25'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {scopeType === 'global' && (
            <div className="space-y-1.5 pt-1">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-[#D6C2AA] inline-flex items-center gap-1">
                  <Globe className="w-3 h-3 text-amber-300" />
                  <span>Select Countries</span>
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCountries([...GLOBAL_COUNTRIES])}
                  className="text-[10px] font-bold text-amber-300 hover:underline"
                >
                  Select All Countries
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
                {GLOBAL_COUNTRIES.map((country) => {
                  const active = selectedCountries.includes(country);
                  return (
                    <button
                      key={country}
                      type="button"
                      onClick={() => toggleCountry(country)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                          : 'bg-[#1C120C] border-[#E6B84C]/25 text-[#D6C2AA]'
                      }`}
                    >
                      {country}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {scopeType !== 'own_country' && (
            <div className="space-y-1.5 pt-1">
              <span className="text-[10px] font-semibold text-[#D6C2AA] block">
                Select Cities (tap multiple or add custom city)
              </span>
              <div className="flex flex-wrap gap-1.5 max-h-24 overflow-y-auto no-scrollbar">
                {Array.from(new Set([...cityPool, ...selectedCities])).map((city) => {
                  const active = selectedCities.includes(city);
                  return (
                    <button
                      key={city}
                      type="button"
                      onClick={() => toggleCity(city)}
                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold border transition-colors ${
                        active
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                          : 'bg-[#1C120C] border-[#E6B84C]/25 text-[#D6C2AA]'
                      }`}
                    >
                      {city}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 pt-1">
                <input
                  type="text"
                  value={customCityInput}
                  onChange={(e) => setCustomCityInput(e.target.value)}
                  placeholder="Add any city (e.g. Indore, Dubai...)"
                  className="flex-1 min-w-0 rounded-lg bg-[#1C120C] border border-[#E6B84C]/30 px-2.5 py-1.5 text-[11px] text-white outline-none"
                />
                <button
                  type="button"
                  onClick={handleAddCustomCity}
                  className="px-2.5 py-1.5 rounded-lg bg-[#281910] border border-[#E6B84C]/30 text-[10.5px] font-bold text-amber-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3 h-3" />
                  <span>Add</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* 3. Target Age & Gender */}
        <div className="p-3 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 space-y-2.5">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
            <Users className="w-3 h-3" />
            <span>3. Audience Age &amp; Gender</span>
          </span>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['All (13–65)', 13, 65],
                ['18–24', 18, 24],
                ['25–34', 25, 34],
                ['35–44', 35, 44],
                ['45+', 45, 65],
              ] as const
            ).map(([label, minV, maxV]) => {
              const active = ageMin === minV && ageMax === maxV;
              return (
                <button
                  key={label}
                  type="button"
                  onClick={() => {
                    setAgeMin(minV);
                    setAgeMax(maxV);
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                    active
                      ? 'golden-shine-btn text-[#1A0E07] border-[#FFF0A8]/60'
                      : 'bg-[#1C120C] text-[#F3E5D0] border-[#E6B84C]/25'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-[#D6C2AA] block mb-0.5">Min Age</label>
              <input
                type="number"
                min={13}
                max={80}
                value={ageMin}
                onChange={(e) => {
                  const val = Math.max(13, Math.min(80, Number(e.target.value) || 13));
                  setAgeMin(val);
                  if (val > ageMax) setAgeMax(val);
                }}
                className="w-full rounded-lg bg-[#1C120C] border border-[#E6B84C]/30 px-2.5 py-1.5 text-xs text-white tabular-nums"
              />
            </div>
            <div>
              <label className="text-[10px] text-[#D6C2AA] block mb-0.5">Max Age</label>
              <input
                type="number"
                min={ageMin}
                max={99}
                value={ageMax}
                onChange={(e) =>
                  setAgeMax(Math.max(ageMin, Math.min(99, Number(e.target.value) || 45)))
                }
                className="w-full rounded-lg bg-[#1C120C] border border-[#E6B84C]/30 px-2.5 py-1.5 text-xs text-white tabular-nums"
              />
            </div>
          </div>

          <div>
            <span className="text-[10px] text-[#D6C2AA] block mb-1">Target Gender</span>
            <div className="grid grid-cols-4 gap-1.5">
              {GENDER_OPTIONS.map((g) => {
                const active = genders.includes(g);
                return (
                  <button
                    key={g}
                    type="button"
                    onClick={() => toggleGender(g)}
                    className={`py-1.5 rounded-lg text-[10.5px] font-bold border transition-colors ${
                      active
                        ? 'bg-amber-400/20 border-amber-400 text-amber-200'
                        : 'bg-[#1C120C] border-[#E6B84C]/25 text-[#D6C2AA]'
                    }`}
                  >
                    {g}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* 4. Schedule Date & Time */}
        <div className="p-3 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 space-y-2">
          <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
            <Calendar className="w-3 h-3" />
            <span>4. Ad Start &amp; End Date/Time</span>
          </span>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="min-w-0">
              <label className="text-[10px] text-[#D6C2AA] block mb-0.5">Start Date &amp; Time</label>
              <input
                type="datetime-local"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                required
                className="w-full min-w-0 rounded-lg bg-[#1C120C] border border-[#E6B84C]/30 px-2.5 py-1.5 text-[11px] text-white"
              />
            </div>
            <div className="min-w-0">
              <label className="text-[10px] text-[#D6C2AA] block mb-0.5">End Date &amp; Time</label>
              <input
                type="datetime-local"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
                onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                required
                className="w-full min-w-0 rounded-lg bg-[#1C120C] border border-[#E6B84C]/30 px-2.5 py-1.5 text-[11px] text-white"
              />
            </div>
          </div>
        </div>

        {/* 5. Dynamic Reach Pricing + 18% GST & Payment */}
        <div className="p-3 rounded-2xl bg-[#120B07] border border-amber-400/30 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[10.5px] font-bold uppercase tracking-wider text-amber-300 inline-flex items-center gap-1">
              <Wallet className="w-3 h-3" />
              <span>5. Dynamic Reach Quote &amp; GST</span>
            </span>
            <span className="text-[10px] font-bold text-amber-200 bg-amber-400/15 border border-amber-400/40 rounded-full px-2 py-0.5 tabular-nums">
              Rate: ₹{saPricing.campaignCostPer1kReachInr}/1K reach
            </span>
          </div>

          <div className="flex items-center justify-between gap-1.5">
            <span className="text-[10px] text-[#D6C2AA]">Quick Duration</span>
            <div className="flex gap-1">
              {[1, 3, 7, 14, 30].map((d) => (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setDurationDays(d);
                    const baseMs = new Date(startAt).getTime() || Date.now();
                    setEndAt(toLocalDateTimeInputValue(new Date(baseMs + d * 24 * 60 * 60 * 1000)));
                  }}
                  className={`px-2 py-1 rounded-lg text-[10px] font-bold border cursor-pointer ${
                    computedDays === d
                      ? 'golden-shine-btn text-[#1A0E07] border-[#FFF0A8]/60'
                      : 'bg-[#1C120C] text-[#F3E5D0] border-[#E6B84C]/25'
                  }`}
                >
                  {d}d
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-xl bg-[#1C120C] border border-[#E6B84C]/25 p-2.5 space-y-1.5 text-[11px]">
            <div className="flex items-center justify-between">
              <span className="text-[#D6C2AA]">Estimated Reach ({computedDays}d)</span>
              <span className="font-extrabold text-emerald-300 tabular-nums">
                {dynamicQuote.estimatedReach.toLocaleString()} People
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#D6C2AA]">Service Price (Base)</span>
              <span className="font-bold text-white tabular-nums">
                ₹{dynamicQuote.baseInr.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#D6C2AA]">GST (18% Extra)</span>
              <span className="font-bold text-amber-200 tabular-nums">
                +₹{dynamicQuote.gstInr.toLocaleString('en-IN')}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 border-t border-[#E6B84C]/25 text-xs">
              <span className="font-extrabold text-amber-200">Total Payable</span>
              <span className="font-black text-amber-300 tabular-nums">
                ₹{dynamicQuote.totalInr.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {(
              [
                ['upi', 'UPI Instant'],
                ['card', 'Card'],
                ['wallet', 'MEEi Wallet'],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPaymentMethod(key)}
                className={`py-1.5 rounded-lg text-[10px] font-bold border ${
                  paymentMethod === key
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                    : 'bg-[#1C120C] border-[#E6B84C]/25 text-[#D6C2AA]'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[44px] rounded-full golden-shine-btn font-extrabold text-xs flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Megaphone className="w-4 h-4" />
            <span>
              {submitting
                ? 'Processing Payment & Submitting...'
                : `Pay ₹${dynamicQuote.totalInr.toLocaleString('en-IN')} (incl. 18% GST) & Submit`}
            </span>
          </button>
        </div>
      </form>

      {/* Submitted Promotions Status List */}
      {userAdPromotions.length > 0 && (
        <div className="p-3 rounded-2xl bg-[#120B07] border border-[#E6B84C]/25 space-y-2">
          <h5 className="text-[10.5px] font-bold uppercase tracking-wider text-[#D6C2AA]">
            My Ad Campaigns ({userAdPromotions.length})
          </h5>
          <div className="space-y-2">
            {userAdPromotions.slice(0, 5).map((ad) => (
              <div
                key={ad.promoId}
                className="p-2.5 rounded-xl bg-[#1C120C] border border-[#E6B84C]/25 flex items-center justify-between gap-2 text-[11px]"
              >
                <div className="min-w-0">
                  <p className="font-bold text-white truncate">{ad.postTitle}</p>
                  <p className="text-[10px] text-[#D6C2AA] truncate">
                    ₹{ad.budgetInr} · {ad.countries.slice(0, 2).join(', ')} · Ages {ad.ageMin}–{ad.ageMax}
                  </p>
                  {ad.adminNote && (
                    <p className="text-[9.5px] text-amber-200/80 truncate mt-0.5">
                      Admin: {ad.adminNote}
                    </p>
                  )}
                </div>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9.5px] font-bold shrink-0 ${
                    ad.status === 'APPROVED'
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : ad.status === 'REJECTED'
                        ? 'bg-rose-500/20 text-rose-300'
                        : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {ad.status === 'APPROVED' ? (
                    <CheckCircle2 className="w-3 h-3" />
                  ) : ad.status === 'REJECTED' ? (
                    <XCircle className="w-3 h-3" />
                  ) : (
                    <Clock className="w-3 h-3" />
                  )}
                  <span>
                    {ad.status === 'PENDING_ADMIN_APPROVAL' ? 'Pending' : ad.status}
                  </span>
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
