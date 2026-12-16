import React, { useMemo, useState } from 'react';
import { Gem, Gift, Sparkles, X } from 'lucide-react';
import { CreatorTheme, VirtualGiftCategory, VirtualGiftRecord } from '../types/creator';
import { THEME_PRESETS } from '../data/defaults';

const GIFT_CATEGORIES: Array<'All' | VirtualGiftCategory> = [
  'All',
  'Big Screen',
  'Luxury',
  'SVIP',
  'Event',
];

interface LiveGiftBoxProps {
  open: boolean;
  onClose: () => void;
  gifts: VirtualGiftRecord[];
  diamondBalance: number;
  hostName: string;
  hostFlag?: string;
  theme?: CreatorTheme;
  sending?: boolean;
  isAdmin?: boolean;
  onOpenAdminGifts?: () => void;
  onOpenTopUp?: () => void;
  onSendGift: (gift: VirtualGiftRecord, qty: number) => Promise<void> | void;
}

export const LiveGiftBox: React.FC<LiveGiftBoxProps> = ({
  open,
  onClose,
  gifts,
  diamondBalance,
  hostName,
  hostFlag = '🇮🇳',
  theme = THEME_PRESETS.espresso,
  sending = false,
  isAdmin = false,
  onOpenAdminGifts,
  onOpenTopUp,
  onSendGift,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | VirtualGiftCategory>('All');
  const [sizeFilter, setSizeFilter] = useState<'all' | 'small' | 'big'>('all');
  const [selectedGiftId, setSelectedGiftId] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [customQtyOpen, setCustomQtyOpen] = useState(false);
  const [customQtyInput, setCustomQtyInput] = useState('1');

  const activeGifts = useMemo(
    () => gifts.filter((g) => g.isActive),
    [gifts]
  );

  const filteredGifts = useMemo(() => {
    const byCategory =
      selectedCategory === 'All'
        ? activeGifts
        : activeGifts.filter((g) => g.category === selectedCategory);
    const bySize =
      sizeFilter === 'all'
        ? byCategory
        : byCategory.filter((g) => (g.giftSize || 'big') === sizeFilter);
    return [...bySize].sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAtMs - a.updatedAtMs);
  }, [activeGifts, selectedCategory, sizeFilter]);

  const selectedGift = useMemo(
    () => filteredGifts.find((g) => g.giftId === selectedGiftId) || filteredGifts[0] || null,
    [filteredGifts, selectedGiftId]
  );

  if (!open) return null;

  const totalCost = selectedGift ? selectedGift.diamondPrice * qty : 0;
  const hasEnoughBalance = diamondBalance >= totalCost;

  return (
    <div
      className="fixed inset-0 z-50 bg-black/65 backdrop-blur-[2px] flex flex-col justify-end max-w-[430px] mx-auto"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          backgroundColor: theme.cardBg,
          borderColor: theme.borderSubtle,
          color: theme.textPrimary,
        }}
        className="w-full rounded-t-[24px] border-t shadow-2xl overflow-hidden"
      >
        {/* Header Bar */}
        <div
          style={{
            backgroundColor: theme.elevBg,
            borderColor: theme.borderSubtle,
          }}
          className="px-3.5 py-2.5 border-b flex items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 min-w-0">
            <span className="w-7 h-7 rounded-full golden-shine-btn flex items-center justify-center shrink-0">
              <Gift className="w-4 h-4" />
            </span>
            <div className="min-w-0">
              <p className="text-xs font-extrabold truncate">
                Live Gift Box → {hostFlag} {hostName}
              </p>
              <p className="text-[10.5px] font-bold truncate" style={{ color: theme.textMuted }}>
                {selectedGift
                  ? `${selectedGift.name} (${selectedGift.giftSize === 'small' ? 'Small' : 'Big'}) · 💎 ${selectedGift.diamondPrice.toLocaleString()}`
                  : 'Small & Big-Screen Gifts managed by Main Admin'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && onOpenAdminGifts && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminGifts();
                }}
                className="px-2 py-1 rounded-full bg-amber-500/20 border border-amber-400/50 text-[10px] font-extrabold text-amber-300 cursor-pointer"
              >
                Admin Gifts
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              style={{ backgroundColor: theme.cardBg, color: theme.textPrimary }}
              className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 cursor-pointer border"
              aria-label="Close Gift Box"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Category + Gift Size Filter Bar */}
        <div
          style={{ borderColor: theme.borderSubtle }}
          className="px-3 py-2 border-b space-y-1.5"
        >
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {GIFT_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  style={{
                    backgroundColor: active ? theme.accentColor : theme.elevBg,
                    color: active ? theme.ctaText : theme.textSecondary,
                    borderColor: active ? theme.accentColor : theme.borderSubtle,
                  }}
                  className="shrink-0 px-3 py-1 rounded-full text-[11px] font-extrabold border transition cursor-pointer"
                >
                  {cat}
                </button>
              );
            })}
          </div>
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Gifts' },
                { id: 'small', label: 'Small (Chote)' },
                { id: 'big', label: 'Big Screen' },
              ] as const
            ).map((opt) => {
              const active = sizeFilter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSizeFilter(opt.id)}
                  style={{
                    backgroundColor: active ? theme.cardBg : 'transparent',
                    color: active ? theme.accentColor : theme.textMuted,
                    borderColor: active ? theme.accentColor : theme.borderSubtle,
                  }}
                  className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold border transition cursor-pointer"
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gift Grid */}
        <div className="p-3 max-h-[245px] overflow-y-auto no-scrollbar">
          {filteredGifts.length === 0 ? (
            <div
              style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
              className="rounded-2xl border p-6 text-center space-y-1.5"
            >
              <Sparkles className="w-6 h-6 mx-auto" style={{ color: theme.accentColor }} />
              <p className="text-xs font-extrabold" style={{ color: theme.textPrimary }}>
                No Active Virtual Gifts Yet
              </p>
              <p className="text-[11px] font-semibold" style={{ color: theme.textMuted }}>
                Main Admin can upload MP4, GIF, WebP, PNG, or Lottie Small &amp; Big gifts in Admin Gift Box.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {filteredGifts.map((gift) => {
                const isSelected = selectedGift?.giftId === gift.giftId;
                const isSmall = gift.giftSize === 'small';
                return (
                  <button
                    key={gift.giftId}
                    type="button"
                    onClick={() => setSelectedGiftId(gift.giftId)}
                    style={{
                      backgroundColor: isSelected ? theme.elevBg : theme.canvasBg,
                      borderColor: isSelected ? '#F59E0B' : theme.borderSubtle,
                    }}
                    className={`relative rounded-xl p-1.5 min-h-[96px] flex flex-col items-center justify-between border transition cursor-pointer ${
                      isSelected ? 'ring-2 ring-amber-400/55 shadow-lg' : ''
                    }`}
                  >
                    <span className="absolute top-1 left-1 px-1 py-0.5 rounded bg-amber-500/85 text-[#1A0E07] text-[8px] font-black uppercase">
                      {gift.animationType === 'none' ? 'IMG' : gift.animationType}
                    </span>
                    <span
                      className={`absolute top-1 right-1 px-1 py-0.5 rounded text-[7.5px] font-black uppercase ${
                        isSmall
                          ? 'bg-emerald-500/85 text-white'
                          : 'bg-purple-500/85 text-white'
                      }`}
                    >
                      {isSmall ? 'SM' : 'BIG'}
                    </span>

                    <div className="mt-3.5 w-11 h-11 rounded-lg overflow-hidden flex items-center justify-center bg-black/15">
                      <img
                        src={gift.thumbnailUrl}
                        alt={gift.name}
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div
                      className="w-full text-[10px] font-extrabold truncate text-center"
                      style={{ color: theme.textPrimary }}
                    >
                      {gift.name}
                    </div>
                    <div
                      className="text-[10px] font-black tabular-nums"
                      style={{ color: theme.accentColor }}
                    >
                      {gift.diamondPrice === 0 ? 'FREE' : `💎 ${gift.diamondPrice.toLocaleString()}`}
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Custom Qty Input */}
        {customQtyOpen && (
          <div
            style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
            className="px-3 py-2 border-t flex items-center gap-2"
          >
            <input
              type="number"
              min={1}
              max={999}
              value={customQtyInput}
              onChange={(e) => setCustomQtyInput(e.target.value)}
              style={{
                backgroundColor: theme.cardBg,
                borderColor: theme.borderSubtle,
                color: theme.textPrimary,
              }}
              className="flex-1 border rounded-full px-3 py-1.5 text-xs font-bold outline-none"
            />
            <button
              type="button"
              onClick={() => {
                const parsed = parseInt(customQtyInput || '1', 10);
                if (!Number.isNaN(parsed) && parsed > 0) {
                  setQty(Math.min(999, parsed));
                }
                setCustomQtyOpen(false);
              }}
              className="px-3.5 py-1.5 rounded-full golden-shine-btn text-[11px] font-black cursor-pointer"
            >
              Set Qty
            </button>
          </div>
        )}

        {/* Footer Wallet & Send Controls */}
        <div
          style={{ backgroundColor: theme.elevBg, borderColor: theme.borderSubtle }}
          className="border-t px-3 py-2.5 flex items-center justify-between gap-2"
        >
          <button
            type="button"
            onClick={onOpenTopUp}
            style={{
              backgroundColor: theme.cardBg,
              borderColor: theme.borderSubtle,
              color: theme.accentColor,
            }}
            className="px-2.5 py-1.5 rounded-full border text-[11px] font-black inline-flex items-center gap-1 shrink-0 cursor-pointer tabular-nums"
            title="Top-Up Diamonds"
          >
            <Gem className="w-3.5 h-3.5" />
            <span>{diamondBalance.toLocaleString()}</span>
            {onOpenTopUp && <span className="text-[10px]">+</span>}
          </button>

          <div
            style={{ backgroundColor: theme.cardBg, borderColor: theme.borderSubtle }}
            className="flex items-center border rounded-full p-0.5 overflow-x-auto no-scrollbar"
          >
            {[1, 5, 10, 50, 99].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQty(q)}
                style={{
                  backgroundColor: qty === q ? theme.accentColor : 'transparent',
                  color: qty === q ? theme.ctaText : theme.textMuted,
                }}
                className="px-2 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer transition"
              >
                {q}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCustomQtyOpen((v) => !v)}
              style={{
                backgroundColor: ![1, 5, 10, 50, 99].includes(qty)
                  ? theme.accentColor
                  : 'transparent',
                color: ![1, 5, 10, 50, 99].includes(qty) ? theme.ctaText : theme.textMuted,
              }}
              className="px-2 py-0.5 rounded-full text-[10px] font-extrabold cursor-pointer"
            >
              {![1, 5, 10, 50, 99].includes(qty) ? qty : 'Qty'}
            </button>
          </div>

          <button
            type="button"
            disabled={!selectedGift || sending}
            onClick={() => {
              if (!selectedGift) return;
              if (!hasEnoughBalance) {
                onOpenTopUp?.();
                return;
              }
              onSendGift(selectedGift, qty);
            }}
            className="px-4 py-1.5 rounded-full golden-shine-btn text-[11px] font-black shadow-lg shrink-0 cursor-pointer disabled:opacity-50"
          >
            {sending
              ? 'Sending...'
              : !selectedGift
              ? 'No Gift'
              : hasEnoughBalance
              ? `Send (${totalCost.toLocaleString()})`
              : 'Top-Up'}
          </button>
        </div>
      </div>
    </div>
  );
};
