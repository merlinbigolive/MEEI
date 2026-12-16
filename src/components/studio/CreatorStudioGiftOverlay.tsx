import React, { useEffect, useRef, useState } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import { Gem, Sparkles } from 'lucide-react';
import { RoomGiftEventRecord, VirtualGiftRecord } from '../../types/creator';

interface CreatorStudioGiftOverlayProps {
  events: RoomGiftEventRecord[];
  previewGift?: VirtualGiftRecord | null;
  onFinishPreview?: () => void;
  className?: string;
}

/**
 * Unified Cyan-Violet & Plum Studio Big-Screen virtual gift playback overlay.
 * Plays Admin-configured Lottie JSON, MP4, WebP, or crisp gift cards sequentially.
 */
export const CreatorStudioGiftOverlay: React.FC<CreatorStudioGiftOverlayProps> = ({
  events,
  previewGift = null,
  onFinishPreview,
  className = '',
}) => {
  const [queue, setQueue] = useState<RoomGiftEventRecord[]>([]);
  const [currentEvent, setCurrentEvent] = useState<RoomGiftEventRecord | null>(null);
  const seenIdsRef = useRef<Set<string>>(new Set());
  const mountedAtRef = useRef<number>(Date.now());
  const lottieHostRef = useRef<HTMLDivElement | null>(null);
  const lottieInstanceRef = useRef<AnimationItem | null>(null);
  const timerRef = useRef<number | null>(null);

  useEffect(() => {
    const fresh: RoomGiftEventRecord[] = [];
    for (const ev of events) {
      if (!ev.eventId || seenIdsRef.current.has(ev.eventId)) continue;
      seenIdsRef.current.add(ev.eventId);
      if (ev.createdAtMs >= mountedAtRef.current - 4000) {
        fresh.push(ev);
      }
    }
    if (fresh.length > 0) {
      fresh.sort((a, b) => a.createdAtMs - b.createdAtMs);
      setQueue((prev) => [...prev, ...fresh]);
    }
  }, [events]);

  const activeItem: RoomGiftEventRecord | null = previewGift
    ? {
        eventId: `preview_${previewGift.giftId}`,
        roomId: 'studio_preview',
        roomType: 'live_house',
        senderUid: 'admin',
        senderName: 'Studio Host',
        hostUid: 'preview_host',
        hostName: 'Stage Preview',
        giftId: previewGift.giftId,
        giftName: previewGift.name,
        giftSize: previewGift.giftSize || 'big',
        thumbnailUrl: previewGift.thumbnailUrl,
        animationUrl: previewGift.animationUrl,
        animationType: previewGift.animationType,
        durationSeconds: Math.max(2, previewGift.durationSeconds || 5),
        qty: 1,
        diamondsSpent: previewGift.diamondPrice,
        beansEarned: previewGift.beansReward,
        createdAtMs: Date.now(),
      }
    : currentEvent;

  useEffect(() => {
    if (previewGift || currentEvent || queue.length === 0) return;
    const [next, ...rest] = queue;
    setCurrentEvent(next);
    setQueue(rest);
  }, [previewGift, currentEvent, queue]);

  useEffect(() => {
    if (!activeItem) return;

    if (lottieInstanceRef.current) {
      lottieInstanceRef.current.destroy();
      lottieInstanceRef.current = null;
    }

    const durationMs = Math.min(18000, Math.max(2200, (activeItem.durationSeconds || 5) * 1000));
    let cancelled = false;

    if (activeItem.animationType === 'lottie' && activeItem.animationUrl && lottieHostRef.current) {
      fetch(activeItem.animationUrl)
        .then((res) => {
          if (!res.ok) throw new Error('Lottie fetch failed');
          return res.json();
        })
        .then((animationData) => {
          if (cancelled || !lottieHostRef.current) return;
          lottieInstanceRef.current = lottie.loadAnimation({
            container: lottieHostRef.current,
            renderer: 'svg',
            loop: true,
            autoplay: true,
            animationData,
          });
        })
        .catch(() => {
          // Graceful fallback to thumbnail render
        });
    }

    timerRef.current = window.setTimeout(() => {
      if (previewGift) {
        onFinishPreview?.();
      } else {
        setCurrentEvent(null);
      }
    }, durationMs);

    return () => {
      cancelled = true;
      if (timerRef.current) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (lottieInstanceRef.current) {
        lottieInstanceRef.current.destroy();
        lottieInstanceRef.current = null;
      }
    };
  }, [
    activeItem?.eventId,
    activeItem?.animationType,
    activeItem?.animationUrl,
    activeItem?.durationSeconds,
    previewGift,
    onFinishPreview,
  ]);

  if (!activeItem) return null;

  const hasAnimUrl = Boolean(activeItem.animationUrl && activeItem.animationType !== 'none');
  const isImageAnim = activeItem.animationType === 'webp' || activeItem.animationType === 'gif';
  const isSmallGift = activeItem.giftSize === 'small';

  if (isSmallGift) {
    return (
      <div
        className={`pointer-events-none absolute inset-x-0 top-20 z-50 flex flex-col items-center px-4 ${className}`}
        aria-live="polite"
      >
        <div className="cs-gift-overlay-pop w-full max-w-[248px] rounded-3xl sheet-surface border-2 border-[#E6B84C]/65 shadow-2xl p-3 flex flex-col items-center gap-2">
          <div className="w-full px-2.5 py-1 rounded-full pill-gradient-active flex items-center justify-center gap-1.5">
            <Sparkles className="w-3 h-3 shrink-0" />
            <span className="text-[10.5px] font-extrabold truncate">
              {activeItem.senderName} → {activeItem.giftName} ×{activeItem.qty}
            </span>
          </div>

          <div className="w-28 h-28 rounded-2xl bg-[#120B07] border border-[#E6B84C]/35 flex items-center justify-center overflow-hidden p-1.5">
            {hasAnimUrl && activeItem.animationType === 'lottie' && (
              <div ref={lottieHostRef} className="w-full h-full" />
            )}

            {hasAnimUrl && activeItem.animationType === 'mp4' && (
              <video
                key={activeItem.animationUrl}
                src={activeItem.animationUrl}
                autoPlay
                muted
                playsInline
                loop
                className="w-full h-full object-contain rounded-xl"
              />
            )}

            {hasAnimUrl && isImageAnim && (
              <img
                src={activeItem.animationUrl}
                alt={activeItem.giftName}
                className="w-full h-full object-contain rounded-xl"
              />
            )}

            {(!hasAnimUrl || activeItem.animationType === 'none') && activeItem.thumbnailUrl && (
              <img
                src={activeItem.thumbnailUrl}
                alt={activeItem.giftName}
                className="w-full h-full object-contain rounded-xl"
              />
            )}
          </div>

          <div className="font-mono-tabular px-3 py-1 rounded-full pill-gradient-active text-[10px] font-extrabold flex items-center gap-1">
            <Gem className="w-3 h-3" />
            <span>{activeItem.diamondsSpent.toLocaleString()}</span>
            <span className="opacity-65">·</span>
            <span>+{activeItem.beansEarned.toLocaleString()} Beans</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none absolute inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-[#120B07]/45 backdrop-blur-[2px] ${className}`}
      aria-live="polite"
    >
      {/* Top Celebration Banner */}
      <div className="absolute top-14 inset-x-4 flex justify-center z-20">
        <div className="cs-gift-overlay-pop px-4 py-2 rounded-full sheet-surface border-2 border-[#E6B84C]/65 shadow-2xl flex items-center gap-2 max-w-[92%]">
          <span className="w-6 h-6 rounded-full pill-gradient-active flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" />
          </span>
          <span className="text-xs font-extrabold text-[#FBF6EF] truncate">
            {activeItem.senderName} sent{' '}
            <span className="text-[#F6D365]">
              {activeItem.giftName} ×{activeItem.qty}
            </span>{' '}
            → {activeItem.hostName}
          </span>
        </div>
      </div>

      {/* Main Animation Stage */}
      <div className="relative w-full h-full flex items-center justify-center p-6">
        {hasAnimUrl && activeItem.animationType === 'lottie' && (
          <div ref={lottieHostRef} className="w-full h-full max-w-[380px] max-h-[540px]" />
        )}

        {hasAnimUrl && activeItem.animationType === 'mp4' && (
          <video
            key={activeItem.animationUrl}
            src={activeItem.animationUrl}
            autoPlay
            muted
            playsInline
            loop
            className="w-full h-full max-w-[390px] max-h-[620px] object-contain drop-shadow-[0_18px_36px_rgba(244,201,107,0.3)]"
          />
        )}

        {hasAnimUrl && isImageAnim && (
          <img
            src={activeItem.animationUrl}
            alt={activeItem.giftName}
            className="w-full h-full max-w-[380px] max-h-[540px] object-contain cs-gift-overlay-pop drop-shadow-[0_18px_36px_rgba(212,175,55,0.3)]"
          />
        )}

        {(!hasAnimUrl || activeItem.animationType === 'none') && activeItem.thumbnailUrl && (
          <div className="flex flex-col items-center gap-2 gift-float-pop px-6 py-4 rounded-3xl sheet-surface border-2 border-[#E6B84C]/65">
            <img
              src={activeItem.thumbnailUrl}
              alt={activeItem.giftName}
              className="w-36 h-36 object-contain rounded-2xl"
            />
            <span className="text-xs font-extrabold text-[#FBF6EF]">{activeItem.giftName}</span>
            <span className="text-[10px] font-mono-tabular font-extrabold text-[#F6D365]">
              💎 {activeItem.diamondsSpent.toLocaleString()}
            </span>
          </div>
        )}
      </div>

      {/* Bottom Reward Chip */}
      <div className="absolute bottom-20 inset-x-4 flex justify-center z-20">
        <div className="font-mono-tabular px-4 py-1.5 rounded-full pill-gradient-active text-xs font-extrabold shadow-xl flex items-center gap-1.5">
          <Gem className="w-3.5 h-3.5" />
          <span>{activeItem.diamondsSpent.toLocaleString()}</span>
          <span className="opacity-65">·</span>
          <span>+{activeItem.beansEarned.toLocaleString()} Beans</span>
        </div>
      </div>
    </div>
  );
};
