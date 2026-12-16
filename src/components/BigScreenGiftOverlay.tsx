import React, { useEffect, useRef, useState } from 'react';
import lottie, { AnimationItem } from 'lottie-web';
import { Sparkles } from 'lucide-react';
import { RoomGiftEventRecord, VirtualGiftRecord } from '../types/creator';

interface BigScreenGiftOverlayProps {
  events: RoomGiftEventRecord[];
  previewGift?: VirtualGiftRecord | null;
  onFinishPreview?: () => void;
  className?: string;
}

export const BigScreenGiftOverlay: React.FC<BigScreenGiftOverlayProps> = ({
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

  // Enqueue only new real-time events emitted after mount (or within last 4 seconds)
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

  // If Admin triggers instant preview inside Admin Panel
  const activeItem: RoomGiftEventRecord | null = previewGift
    ? {
        eventId: `preview_${previewGift.giftId}`,
        roomId: 'admin_preview',
        roomType: 'live_house',
        senderUid: 'admin',
        senderName: 'Main Admin',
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

  // Dequeue next item sequentially so virtual gifts never overlap
  useEffect(() => {
    if (previewGift || currentEvent || queue.length === 0) return;
    const [next, ...rest] = queue;
    setCurrentEvent(next);
    setQueue(rest);
  }, [previewGift, currentEvent, queue]);

  // Lifecycle for current virtual gift animation (Lottie JSON / MP4 / GIF / WebP / Thumbnail fallback)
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
          // Graceful fallback to thumbnail image handled in render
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
  }, [activeItem?.eventId, activeItem?.animationType, activeItem?.animationUrl, activeItem?.durationSeconds, previewGift, onFinishPreview]);

  if (!activeItem) return null;

  const hasAnimUrl = Boolean(activeItem.animationUrl && activeItem.animationType !== 'none');
  const isImageAnim = activeItem.animationType === 'webp' || activeItem.animationType === 'gif';
  const isSmallGift = activeItem.giftSize === 'small';

  if (isSmallGift) {
    return (
      <div
        className={`pointer-events-none fixed inset-x-0 top-20 z-50 flex flex-col items-center justify-start px-4 ${className}`}
        aria-live="polite"
      >
        <div className="meei-gift-blast-pop w-full max-w-[260px] rounded-3xl bg-[#1A0E07]/90 border border-amber-400/65 shadow-[0_16px_38px_rgba(0,0,0,0.6)] backdrop-blur-md p-3 flex flex-col items-center gap-2">
          <div className="w-full px-2.5 py-1 rounded-full bg-gradient-to-r from-[#261409] via-[#b45309]/80 to-[#261409] border border-amber-300/60 flex items-center justify-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-amber-200 shrink-0 animate-pulse" />
            <span className="text-[11px] font-black text-amber-50 truncate">
              {activeItem.senderName} → {activeItem.giftName} ×{activeItem.qty}
            </span>
          </div>

          <div className="w-32 h-32 rounded-2xl bg-black/45 border border-amber-300/30 flex items-center justify-center overflow-hidden p-1.5">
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

          <div className="px-3 py-1 rounded-full bg-black/75 border border-amber-400/45 text-amber-200 text-[10px] font-extrabold">
            💎 {activeItem.diamondsSpent.toLocaleString()} · +{activeItem.beansEarned.toLocaleString()} Beans
          </div>
        </div>
      </div>
    );
  }

  return (
    <div
      className={`pointer-events-none fixed inset-0 z-50 flex flex-col items-center justify-center overflow-hidden bg-black/55 backdrop-blur-[2px] ${className}`}
      aria-live="polite"
    >
      {/* Top Celebration Banner */}
      <div className="absolute top-12 inset-x-4 flex justify-center z-20">
        <div className="px-4 py-2 rounded-full bg-gradient-to-r from-[#261409]/95 via-[#b45309]/90 to-[#261409]/95 border border-amber-300/75 shadow-[0_10px_30px_rgba(0,0,0,0.6)] flex items-center gap-2 max-w-[92%]">
          <Sparkles className="w-4 h-4 text-amber-200 shrink-0 animate-pulse" />
          <span className="text-xs sm:text-sm font-black text-amber-50 truncate">
            {activeItem.senderName} sent {activeItem.giftName} ×{activeItem.qty} → {activeItem.hostName}
          </span>
        </div>
      </div>

      {/* Main Full-Screen Animation Stage */}
      <div className="relative w-full h-full flex items-center justify-center p-6">
        {hasAnimUrl && activeItem.animationType === 'lottie' && (
          <div ref={lottieHostRef} className="w-full h-full max-w-[420px] max-h-[640px]" />
        )}

        {hasAnimUrl && activeItem.animationType === 'mp4' && (
          <video
            key={activeItem.animationUrl}
            src={activeItem.animationUrl}
            autoPlay
            muted
            playsInline
            loop
            className="w-full h-full max-w-[430px] max-h-[760px] object-contain drop-shadow-[0_18px_40px_rgba(251,191,36,0.45)]"
          />
        )}

        {hasAnimUrl && isImageAnim && (
          <img
            src={activeItem.animationUrl}
            alt={activeItem.giftName}
            className="w-full h-full max-w-[420px] max-h-[640px] object-contain meei-gift-blast-pop drop-shadow-[0_18px_40px_rgba(251,191,36,0.45)]"
          />
        )}

        {(!hasAnimUrl || activeItem.animationType === 'none') && activeItem.thumbnailUrl && (
          <div className="flex flex-col items-center gap-3 meei-gift-blast-pop">
            <img
              src={activeItem.thumbnailUrl}
              alt={activeItem.giftName}
              className="w-44 h-44 object-contain rounded-3xl drop-shadow-[0_0_32px_rgba(251,191,36,0.75)]"
            />
          </div>
        )}
      </div>

      {/* Bottom Reward Tag */}
      <div className="absolute bottom-14 inset-x-4 flex justify-center z-20">
        <div className="px-4 py-1.5 rounded-full bg-black/75 border border-amber-400/50 text-amber-200 text-xs font-extrabold shadow-lg">
          💎 {activeItem.diamondsSpent.toLocaleString()} · +{activeItem.beansEarned.toLocaleString()} Beans
        </div>
      </div>
    </div>
  );
};
