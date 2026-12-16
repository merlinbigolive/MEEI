import React, { useMemo, useState } from 'react';
import { RefreshCw, Shield, Sparkles, X } from 'lucide-react';
import { VirtualGiftCategory, VirtualGiftRecord } from '../../types/creator';

const GIFT_CATEGORIES: Array<'All' | VirtualGiftCategory> = [
  'All',
  'Big Screen',
  'Luxury',
  'SVIP',
  'Event',
];

interface CreatorStudioGiftSheetProps {
  open: boolean;
  onClose: () => void;
  gifts: VirtualGiftRecord[];
  diamondBalance: number;
  beansBalance: number;
  liveSessionBeans: number;
  hostName: string;
  pkSideLabel?: string | null;
  marqueeText?: string;
  sending?: boolean;
  isAdmin?: boolean;
  onOpenAdminGifts?: (category?: VirtualGiftCategory) => void;
  onOpenTopUp?: () => void;
  onSendGift: (gift: VirtualGiftRecord, qty: number) => Promise<void> | void;
}

/**
 * Unified Lavender-Plum & Cyan-Violet Gift Box drawer matching the Unified Live Studio kit.
 * Preserves the real Admin-managed virtualGifts catalog, Marquee strip, Diamond/Beans wallet toggle,
 * and atomic sendCreatorStudioGiftTransaction workflow.
 */
export const CreatorStudioGiftSheet: React.FC<CreatorStudioGiftSheetProps> = ({
  open,
  onClose,
  gifts,
  diamondBalance,
  beansBalance,
  liveSessionBeans,
  hostName,
  pkSideLabel = null,
  marqueeText = '✦ MEEi LIVE STUDIO · Send gifts, boost PK scores & join guest live seats ✦',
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
  const [walletDisplay, setWalletDisplay] = useState<'diamonds' | 'beans'>('diamonds');

  const activeGifts = useMemo(() => gifts.filter((g) => g.isActive), [gifts]);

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
  const expTarget = 50000;
  const expCurrent = Math.max(0, liveSessionBeans);
  const expPct = Math.min(100, Math.round((expCurrent / expTarget) * 100));

  return (
    <div
      className="absolute inset-0 z-50 bg-[#120B07]/60 backdrop-blur-[1px] flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter w-full rounded-t-[30px] sheet-surface p-4 flex flex-col justify-between gap-2.5 max-h-[76%] overflow-hidden"
      >
        {/* Top Row: Host Target & Close */}
        <div className="space-y-2 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-[#F6D365]">
                Gift Box · {hostName}
                {pkSideLabel ? ` · ${pkSideLabel}` : ''}
              </h3>
              <p className="text-[10px] font-bold text-[#D6C2AA] truncate">
                {selectedGift
                  ? `${selectedGift.name} (${selectedGift.giftSize === 'small' ? 'Small' : 'Big'}) · 💎 ${selectedGift.diamondPrice.toLocaleString()}`
                  : 'Select a Small or Big gift and tap Send'}
              </p>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {isAdmin && onOpenAdminGifts && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminGifts(
                      selectedCategory === 'All' ? undefined : selectedCategory
                    );
                  }}
                  className="cs-tactile px-2.5 py-1 rounded-full option-card text-[9.5px] font-extrabold flex items-center gap-1 cursor-pointer"
                >
                  <Shield className="w-3 h-3 text-[#F4C96B]" />
                  <span>Admin</span>
                </button>
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Gift Drawer"
                className="w-7 h-7 rounded-full pill-gradient-active flex items-center justify-center cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Gift Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {GIFT_CATEGORIES.map((cat) => {
              const active = selectedCategory === cat;
              const count =
                cat === 'All'
                  ? activeGifts.length
                  : activeGifts.filter((g) => g.category === cat).length;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1 rounded-full text-[10px] font-extrabold shrink-0 transition cursor-pointer ${
                    active ? 'option-card-active' : 'option-card'
                  }`}
                >
                  {cat} ({count})
                </button>
              );
            })}
          </div>

          {/* Gift Size Filter */}
          <div className="flex items-center gap-1.5">
            {(
              [
                { id: 'all', label: 'All Sizes' },
                { id: 'small', label: 'Small (Chote)' },
                { id: 'big', label: 'Big Screen' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSizeFilter(opt.id)}
                className={`px-2.5 py-0.5 rounded-full text-[9.5px] font-extrabold transition cursor-pointer ${
                  sizeFilter === opt.id ? 'pill-gradient-active' : 'option-card'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Premium Scrolling Marquee Strip */}
        <div className="premium-marquee-shell rounded-2xl py-2 px-3 shrink-0">
          <div className="premium-marquee-track flex items-center">
            <span className="text-[12px] font-extrabold tracking-wide meei-marquee-text whitespace-nowrap pr-10">
              {marqueeText}
            </span>
            <span
              aria-hidden="true"
              className="text-[12px] font-extrabold tracking-wide meei-marquee-text whitespace-nowrap pr-10"
            >
              {marqueeText}
            </span>
          </div>
        </div>

        {/* Studio EXP Progress Pill */}
        <div className="rounded-2xl bg-[#120B07] border border-[#E6B84C]/30 px-3 py-1.5 space-y-1 shrink-0">
          <div className="flex items-center justify-between text-[9.5px]">
            <span className="px-2 py-0.5 rounded-full pill-gradient-active font-extrabold">
              EXP {expPct}%
            </span>
            <span className="font-mono-tabular font-bold text-[#FBF6EF]">
              {expCurrent.toLocaleString()} / {expTarget.toLocaleString()} EXP
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#281910] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#F6D365] to-[#FFF0A8] transition-all duration-300"
              style={{ width: `${Math.max(expCurrent > 0 ? 6 : 0, expPct)}%` }}
            />
          </div>
        </div>

        {/* Gift Items Grid */}
        <div className="flex-1 overflow-y-auto no-scrollbar min-h-[120px] max-h-44">
          {filteredGifts.length === 0 ? (
            <div className="rounded-2xl option-card p-4 text-center space-y-2">
              <Sparkles className="w-4 h-4 text-[#F4C96B] mx-auto" />
              <p className="text-[11px] font-extrabold text-[#FBF6EF]">
                No Active Gifts in {selectedCategory}
              </p>
              <p className="text-[10px] text-[#D6C2AA]">
                Main Admin can add Small &amp; Big MP4/GIF/WebP/PNG/Lottie gifts across all categories.
              </p>
              {isAdmin && onOpenAdminGifts && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminGifts(
                      selectedCategory === 'All' ? undefined : selectedCategory
                    );
                  }}
                  className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-full pill-gradient-active text-[10px] font-extrabold cursor-pointer"
                >
                  <Shield className="w-3 h-3" />
                  <span>
                    Add Gift in {selectedCategory === 'All' ? 'Gift Box' : selectedCategory}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2 py-0.5">
              {filteredGifts.map((gift) => {
                const isSelected = selectedGift?.giftId === gift.giftId;
                const isSmall = gift.giftSize === 'small';
                const isBigTile = !isSmall;
                return (
                  <button
                    key={gift.giftId}
                    type="button"
                    onClick={() => setSelectedGiftId(gift.giftId)}
                    className={`relative p-2 rounded-2xl flex flex-col items-center justify-center gap-1 transition active:scale-95 cursor-pointer ${
                      isBigTile ? 'big-gift-tile' : 'option-card'
                    } ${isSelected ? 'option-card-active' : ''}`}
                  >
                    <span
                      className={`absolute top-1 right-1 px-1 py-0.2 rounded text-[7px] font-black uppercase ${
                        isSmall
                          ? 'bg-emerald-600/90 text-white'
                          : 'bg-[#F4C96B] text-[#1A0E07]'
                      }`}
                    >
                      {isSmall ? 'SM' : 'BIG'}
                    </span>
                    <div className="mt-1 w-9 h-9 rounded-xl overflow-hidden flex items-center justify-center bg-[#120B07]/90 border border-[#E6B84C]/30">
                      <img
                        src={gift.thumbnailUrl}
                        alt={gift.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <span className="text-[9px] font-extrabold truncate w-full text-center">
                      {gift.name}
                    </span>
                    <span className="text-[8.5px] font-mono-tabular font-extrabold opacity-90">
                      {gift.diamondPrice === 0 ? 'FREE' : `💎 ${gift.diamondPrice.toLocaleString()}`}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Custom Qty Bar */}
        {customQtyOpen && (
          <div className="flex items-center gap-1.5 rounded-2xl option-card p-1.5 shrink-0">
            <input
              type="number"
              min={1}
              max={999}
              value={customQtyInput}
              onChange={(e) => setCustomQtyInput(e.target.value)}
              className="flex-1 bg-[#120B07] border border-[#E6B84C]/35 rounded-xl px-2.5 py-1 text-xs font-mono-tabular font-bold text-[#FBF6EF] focus:outline-none"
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
              className="px-3 py-1 rounded-xl pill-gradient-active text-[10px] font-extrabold cursor-pointer"
            >
              Set Qty
            </button>
          </div>
        )}

        {/* Quantity Strip + Wallet Toggle + Send Gift */}
        <div className="pt-2 border-t border-[#E6B84C]/20 flex items-center justify-between gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() =>
              setWalletDisplay((prev) => (prev === 'diamonds' ? 'beans' : 'diamonds'))
            }
            aria-label="Switch Diamonds and Beans Display"
            className="px-3 py-1.5 rounded-2xl option-card flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span className="text-sm leading-none">{walletDisplay === 'diamonds' ? '💎' : '🪙'}</span>
            <div className="flex flex-col items-start text-left">
              <span className="text-[8px] font-extrabold uppercase tracking-wider text-[#D6C2AA] leading-none">
                {walletDisplay === 'diamonds' ? 'DIAMONDS' : 'BEANS'}
              </span>
              <span className="text-[11px] font-mono-tabular font-extrabold text-[#F6D365] leading-tight mt-0.5">
                {(walletDisplay === 'diamonds' ? diamondBalance : beansBalance).toLocaleString()}
              </span>
            </div>
            <RefreshCw className="w-2.5 h-2.5 text-[#D6C2AA]" />
          </button>

          <div className="flex items-center gap-0.5 bg-[#120B07] border border-[#E6B84C]/25 rounded-2xl p-0.5 overflow-x-auto no-scrollbar">
            {[1, 5, 10, 99].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQty(q)}
                className={`px-1.5 py-1 rounded-xl text-[9px] font-mono-tabular font-extrabold cursor-pointer ${
                  qty === q ? 'pill-gradient-active' : 'text-[#D6C2AA]'
                }`}
              >
                {q}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCustomQtyOpen((v) => !v)}
              className={`px-1.5 py-1 rounded-xl text-[9px] font-mono-tabular font-extrabold cursor-pointer ${
                ![1, 5, 10, 99].includes(qty) ? 'pill-gradient-active' : 'text-[#D6C2AA]'
              }`}
            >
              {![1, 5, 10, 99].includes(qty) ? qty : 'Qty'}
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
            className="px-4 py-2 rounded-2xl pill-gradient-active text-[11px] font-extrabold uppercase tracking-wider shrink-0 cursor-pointer disabled:opacity-50 font-mono-tabular"
          >
            {sending
              ? 'Sending...'
              : !selectedGift
              ? 'No Gift'
              : hasEnoughBalance
              ? `Send (${totalCost.toLocaleString()})`
              : 'Wallet'}
          </button>
        </div>
      </div>
    </div>
  );
};
