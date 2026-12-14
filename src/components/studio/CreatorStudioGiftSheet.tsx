import React, { useMemo, useState } from 'react';
import { Repeat, Shield, Sparkles, X } from 'lucide-react';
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
  sending?: boolean;
  isAdmin?: boolean;
  onOpenAdminGifts?: () => void;
  onOpenTopUp?: () => void;
  onSendGift: (gift: VirtualGiftRecord, qty: number) => Promise<void> | void;
}

/**
 * White Gift Drawer (#FFFFFF + #D4AF37 + #060606) matching MEEi_Creator_Live_Studio_4eb7e3a8.html
 * with real Admin-managed virtualGifts catalog, Golden Shine Marquee, EXP bar, and atomic send flow.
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
  sending = false,
  isAdmin = false,
  onOpenAdminGifts,
  onOpenTopUp,
  onSendGift,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | VirtualGiftCategory>('All');
  const [selectedGiftId, setSelectedGiftId] = useState<string>('');
  const [qty, setQty] = useState<number>(1);
  const [customQtyOpen, setCustomQtyOpen] = useState(false);
  const [customQtyInput, setCustomQtyInput] = useState('1');
  const [walletDisplay, setWalletDisplay] = useState<'diamonds' | 'beans'>('diamonds');

  const activeGifts = useMemo(() => gifts.filter((g) => g.isActive), [gifts]);

  const filteredGifts = useMemo(() => {
    const list =
      selectedCategory === 'All'
        ? activeGifts
        : activeGifts.filter((g) => g.category === selectedCategory);
    return [...list].sort((a, b) => a.sortOrder - b.sortOrder || b.updatedAtMs - a.updatedAtMs);
  }, [activeGifts, selectedCategory]);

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
      className="absolute inset-0 z-50 bg-black/45 backdrop-blur-[1px] flex flex-col justify-end"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cs-sheet-enter mx-2 mb-2 rounded-3xl bg-[#FFFFFF] text-[#060606] border border-[#D4AF37] p-3 space-y-2 shadow-2xl overflow-hidden"
      >
        {/* Top Row: Host Target & Close */}
        <div className="flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-[11px] font-extrabold text-[#060606] truncate display-tight">
              Gift → {hostName}
              {pkSideLabel ? ` · ${pkSideLabel}` : ''}
            </p>
            <p className="text-[10px] font-mono-tabular font-bold text-[#5A5852] truncate">
              {selectedGift
                ? `${selectedGift.name} · ${selectedGift.diamondPrice.toLocaleString()} 💎 · +${selectedGift.beansReward.toLocaleString()} Beans`
                : 'Select a virtual gift'}
            </p>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isAdmin && onOpenAdminGifts && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenAdminGifts();
                }}
                className="cs-tactile px-2 py-1 rounded-xl bg-[#F8F7F4] border border-[#D4AF37]/75 text-[#9A7214] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer"
              >
                <Shield className="w-3 h-3" />
                <span>Admin</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Gift Drawer"
              className="w-7 h-7 rounded-full bg-[#F8F7F4] text-[#060606] flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Uppercase Golden Shine Marquee */}
        <div className="rounded-xl bg-[#060606] border border-[#D4AF37] overflow-hidden py-1.5 px-2">
          <div className="golden-marquee-track text-[10px] font-extrabold">
            <span className="golden-shine-caps pr-8">U NEED 50K EXP TO LEVEL UPGRADE •</span>
            <span className="golden-shine-caps pr-8">U NEED 50K EXP TO LEVEL UPGRADE •</span>
            <span className="golden-shine-caps pr-8">U NEED 50K EXP TO LEVEL UPGRADE •</span>
          </div>
        </div>

        {/* EXP Progress Bar */}
        <div className="rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] px-2.5 py-1.5 space-y-1">
          <div className="flex items-center justify-between text-[10px]">
            <span className="px-2 py-0.5 rounded-full bg-[#060606] text-[#F6E27A] font-extrabold">
              EXP {expPct}%
            </span>
            <span className="font-mono-tabular font-bold text-[#060606]">
              {expCurrent.toLocaleString()} / {expTarget.toLocaleString()} EXP
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-[#ECEAE4] overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#B88B1E] via-[#F6E27A] to-[#D4AF37] transition-all duration-300"
              style={{ width: `${Math.max(expCurrent > 0 ? 6 : 0, expPct)}%` }}
            />
          </div>
        </div>

        {/* Gift Category Tabs */}
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
          {GIFT_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2.5 py-1 rounded-xl text-[10px] font-extrabold shrink-0 transition cursor-pointer ${
                  active
                    ? 'bg-[#060606] text-[#F6E27A]'
                    : 'bg-[#F8F7F4] border border-[#ECEAE4] text-[#060606]'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {/* Gift Items Grid */}
        <div className="max-h-36 overflow-y-auto no-scrollbar">
          {filteredGifts.length === 0 ? (
            <div className="rounded-2xl bg-[#F8F7F4] border border-[#ECEAE4] p-4 text-center space-y-1">
              <Sparkles className="w-4 h-4 text-[#9A7214] mx-auto" />
              <p className="text-[11px] font-extrabold text-[#060606]">
                No Active Gifts in {selectedCategory}
              </p>
              <p className="text-[10px] text-[#5A5852]">
                Main Admin can activate virtual gifts in the Big-Screen Gift Manager.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {filteredGifts.map((gift) => {
                const isSelected = selectedGift?.giftId === gift.giftId;
                return (
                  <button
                    key={gift.giftId}
                    type="button"
                    onClick={() => setSelectedGiftId(gift.giftId)}
                    className={`p-1.5 rounded-xl border text-center transition cursor-pointer ${
                      isSelected
                        ? 'bg-[#F8F7F4] border-[#D4AF37] ring-1 ring-[#D4AF37]'
                        : 'bg-[#FFFFFF] border-[#ECEAE4]'
                    }`}
                  >
                    <div className="w-8 h-8 mx-auto rounded-lg overflow-hidden flex items-center justify-center bg-[#F8F7F4] border border-[#ECEAE4]">
                      <img
                        src={gift.thumbnailUrl}
                        alt={gift.name}
                        className="w-full h-full object-contain"
                      />
                    </div>
                    <p className="text-[9px] font-extrabold text-[#060606] truncate mt-1">
                      {gift.name}
                    </p>
                    <p className="text-[8px] font-mono-tabular font-bold text-[#5A5852]">
                      {gift.diamondPrice === 0 ? 'FREE' : `${gift.diamondPrice} 💎`} · +{gift.beansReward}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Custom Qty Input Bar */}
        {customQtyOpen && (
          <div className="flex items-center gap-1.5 rounded-xl bg-[#F8F7F4] border border-[#ECEAE4] p-1.5">
            <input
              type="number"
              min={1}
              max={999}
              value={customQtyInput}
              onChange={(e) => setCustomQtyInput(e.target.value)}
              className="flex-1 bg-white border border-[#ECEAE4] rounded-lg px-2.5 py-1 text-xs font-mono-tabular font-bold text-[#060606] focus:border-[#D4AF37] focus:outline-none"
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
              className="px-3 py-1 rounded-lg bg-[#060606] text-[#F6E27A] text-[10px] font-extrabold cursor-pointer"
            >
              Set Qty
            </button>
          </div>
        )}

        {/* Quantity Strip + Wallet Toggle (Diamonds / Beans) + Send Gift */}
        <div className="flex items-center justify-between gap-1.5 pt-0.5">
          <button
            type="button"
            onClick={() =>
              setWalletDisplay((prev) => (prev === 'diamonds' ? 'beans' : 'diamonds'))
            }
            aria-label="Switch Diamonds and Beans Display"
            className="px-2.5 py-1.5 rounded-xl bg-[#F8F7F4] hover:bg-[#F1EFEA] border border-[#D4AF37]/85 flex items-center gap-1 text-[10px] font-mono-tabular font-bold text-[#060606] transition shrink-0 cursor-pointer"
          >
            <span>{walletDisplay === 'diamonds' ? '💎' : '🫘'}</span>
            <span className="font-extrabold uppercase text-[#9A7214]">
              {walletDisplay === 'diamonds' ? 'Diamonds' : 'Beans'}
            </span>
            <span className="font-extrabold text-[#060606]">
              {(walletDisplay === 'diamonds' ? diamondBalance : beansBalance).toLocaleString()}
            </span>
            <Repeat className="w-2.5 h-2.5 text-[#9A7214]" />
          </button>

          <div className="flex items-center gap-0.5 bg-[#F8F7F4] border border-[#ECEAE4] rounded-xl p-0.5 overflow-x-auto no-scrollbar">
            {[1, 5, 10, 99].map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setQty(q)}
                className={`px-1.5 py-1 rounded-lg text-[9px] font-mono-tabular font-extrabold cursor-pointer ${
                  qty === q ? 'bg-[#060606] text-[#F6E27A]' : 'text-[#5A5852]'
                }`}
              >
                {q}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setCustomQtyOpen((v) => !v)}
              className={`px-1.5 py-1 rounded-lg text-[9px] font-mono-tabular font-extrabold cursor-pointer ${
                ![1, 5, 10, 99].includes(qty) ? 'bg-[#060606] text-[#F6E27A]' : 'text-[#5A5852]'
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
            className="px-3.5 py-1.5 rounded-xl bg-[#060606] hover:bg-[#1B1B1B] text-[#F6E27A] border border-[#D4AF37]/70 text-[11px] font-extrabold transition shrink-0 cursor-pointer disabled:opacity-50 font-mono-tabular"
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
