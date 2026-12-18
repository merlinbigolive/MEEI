import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, RotateCw, UserPlus, X } from 'lucide-react';
import { StudioAvatar } from './StudioAvatar';
import { StudioPersonProfile } from './studioTypes';

export interface SoloGuestWindowProps {
  slotIndex: number;
  widthPx: number;
  heightPx: number;
  guest: StudioPersonProfile | null;
  isOwnWindow: boolean;
  canRemove?: boolean;
  canInvite?: boolean;
  cameraOn: boolean;
  cameraReady: boolean;
  cameraFacing: 'user' | 'environment';
  videoStream: MediaStream | null;
  micActive: boolean;
  micMuted: boolean;
  audioLevel: number; // 0..1 from real Web Audio AnalyserNode
  audioBands: [number, number, number, number, number]; // 5 real FFT bands 0..1
  onTapWindow?: () => void;
  onFlipCamera?: (e: React.MouseEvent) => void;
  onToggleMic?: (e: React.MouseEvent) => void;
  onRemove?: (e: React.MouseEvent) => void;
}

export const SoloGuestWindow: React.FC<SoloGuestWindowProps> = ({
  slotIndex,
  widthPx,
  heightPx,
  guest,
  isOwnWindow,
  canRemove = false,
  canInvite = false,
  cameraOn,
  cameraReady,
  cameraFacing,
  videoStream,
  micActive,
  micMuted,
  audioLevel,
  audioBands,
  onTapWindow,
  onFlipCamera,
  onToggleMic,
  onRemove,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoElementHasFrame, setVideoElementHasFrame] = useState(false);

  // Attach MediaStream stably via ref + effect (avoids re-attaching on 30fps audio ticks)
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;

    if (!guest || !cameraOn || !videoStream) {
      if (el.srcObject) {
        el.srcObject = null;
      }
      setVideoElementHasFrame(false);
      return;
    }

    const activeVideoTrack = videoStream
      .getVideoTracks()
      .find((t) => t.readyState === 'live');
    if (!activeVideoTrack) {
      if (el.srcObject) {
        el.srcObject = null;
      }
      setVideoElementHasFrame(false);
      return;
    }

    if (el.srcObject !== videoStream) {
      el.srcObject = videoStream;
    }

    const attemptPlay = async () => {
      try {
        el.muted = isOwnWindow;
        await el.play();
      } catch {
        // Fallback: if browser blocks unmuted autoplay on remote guest, mute to ensure video plays
        if (!isOwnWindow) {
          try {
            el.muted = true;
            await el.play();
          } catch {
            // ignore until user interaction
          }
        }
      }
    };

    void attemptPlay();

    if (el.readyState >= 2 && el.videoWidth > 0) {
      setVideoElementHasFrame(true);
    }
  }, [guest, cameraOn, videoStream, isOwnWindow]);

  const boxStyle: React.CSSProperties = {
    width: `${widthPx}px`,
    height: `${heightPx}px`,
  };

  if (!guest) {
    const interactive = Boolean(canInvite && onTapWindow);
    return (
      <div
        role={interactive ? 'button' : undefined}
        tabIndex={interactive ? 0 : undefined}
        onClick={
          interactive
            ? (e) => {
                e.stopPropagation();
                onTapWindow?.();
              }
            : undefined
        }
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onTapWindow?.();
                }
              }
            : undefined
        }
        aria-label={interactive ? `Guest slot ${slotIndex + 1}` : undefined}
        data-guest-slot={slotIndex}
        data-slot-empty="true"
        style={boxStyle}
        className={`guest-pip-interactive guest-pip-window rounded-2xl overflow-hidden relative shrink-0 flex items-center justify-center ${
          interactive
            ? 'pointer-events-auto cursor-pointer hover:brightness-110 transition'
            : 'pointer-events-none'
        }`}
      >
        <span className="w-8 h-8 rounded-full bg-[#1C120C]/80 border border-[#F6D365]/40 flex items-center justify-center text-[#F6D365]/80">
          <UserPlus className="w-3.5 h-3.5" />
        </span>
      </div>
    );
  }

  const isAudioReactive = !cameraOn && micActive && !micMuted && audioLevel > 0.015;
  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const showLiveVideo = cameraOn && (cameraReady || videoElementHasFrame) && Boolean(videoStream);
  const avatarDiameterPx = Math.max(42, Math.min(64, Math.round(widthPx * 0.56)));
  const ringDiameterPx = avatarDiameterPx + 10;
  const canTapWindow = Boolean(onTapWindow && (isOwnWindow || canInvite));

  return (
    <div
      style={boxStyle}
      className="guest-pip-interactive pointer-events-auto guest-pip-window rounded-2xl overflow-hidden relative shrink-0"
      data-guest-slot={slotIndex}
      data-slot-empty="false"
      data-guest-uid={guest.uid}
    >
      {/* Full-area Tap Surface */}
      <div
        role={canTapWindow ? 'button' : undefined}
        tabIndex={canTapWindow ? 0 : undefined}
        onClick={
          canTapWindow
            ? (e) => {
                e.stopPropagation();
                onTapWindow?.();
              }
            : undefined
        }
        onKeyDown={
          canTapWindow
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  onTapWindow?.();
                }
              }
            : undefined
        }
        aria-label={
          isOwnWindow
            ? cameraOn
              ? 'Tap to turn guest camera OFF'
              : 'Tap to turn guest camera ON'
            : `Guest ${guest.name}`
        }
        className={`relative w-full h-full overflow-hidden bg-[#1C120C] flex items-center justify-center ${
          canTapWindow ? 'cursor-pointer' : ''
        }`}
      >
        {cameraOn ? (
          <>
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted={isOwnWindow}
              onLoadedMetadata={(e) => {
                const vid = e.currentTarget;
                if (vid.videoWidth > 0) setVideoElementHasFrame(true);
                void vid.play().catch(() => {});
              }}
              onCanPlay={(e) => {
                if (e.currentTarget.videoWidth > 0) setVideoElementHasFrame(true);
              }}
              className={`solo-guest-video ${
                showLiveVideo ? 'opacity-100' : 'opacity-0 pointer-events-none'
              }`}
              style={{
                transform: cameraFacing === 'user' ? 'scaleX(-1)' : 'none',
                filter: 'brightness(1.06) contrast(1.04) saturate(1.05)',
              }}
            />
            {!showLiveVideo && (
              <StudioAvatar
                src={guest.avatar}
                alt={guest.name}
                fallbackLabel={guest.name}
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}

            {/* Top-right camera flip icon ONLY when own camera is ON */}
            {isOwnWindow && onFlipCamera && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onFlipCamera(e);
                }}
                aria-label="Flip Guest Camera"
                title="Switch Front / Rear Camera"
                className="absolute top-1.5 right-1.5 z-20 w-6 h-6 rounded-full bg-[#120B07]/70 hover:bg-[#281910]/90 border border-[#F6D365]/75 text-[#FBF6EF] flex items-center justify-center shadow-md transition cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
              </button>
            )}

            {/* Leave guest seat button ONLY when genuinely needed */}
            {isOwnWindow && canRemove && onRemove && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(e);
                }}
                aria-label="Leave Guest Seat"
                title="Leave Guest Seat"
                className="absolute top-1.5 left-1.5 z-20 w-5 h-5 rounded-full bg-[#120B07]/70 hover:bg-[#281910]/90 border border-white/25 text-[#FBF6EF] flex items-center justify-center shadow-md cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}
          </>
        ) : (
          <div className="relative w-full h-full flex items-center justify-center overflow-hidden">
            {/* Soft dimmed backdrop of profile photo */}
            <StudioAvatar
              src={guest.avatar}
              alt={guest.name}
              fallbackLabel={guest.name}
              className="absolute inset-0 w-full h-full object-cover opacity-28 blur-[2px] scale-110"
            />
            <div className="absolute inset-0 bg-[#120B07]/45" />

            {/* Real-audio-reactive aura & rings around profile photo (only active when mic audio is active) */}
            <div className="relative z-10 flex items-center justify-center">
              {isAudioReactive && (
                <>
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-full border-2 border-[#F6D365] transition-transform duration-75"
                    style={{
                      width: `${ringDiameterPx}px`,
                      height: `${ringDiameterPx}px`,
                      transform: `scale(${(1.06 + clampedLevel * 0.44).toFixed(3)})`,
                      opacity: Number((0.3 + clampedLevel * 0.7).toFixed(3)),
                      boxShadow: `0 0 ${Math.round(8 + clampedLevel * 18)}px rgba(246, 211, 101, ${Number(
                        (0.35 + clampedLevel * 0.55).toFixed(2)
                      )})`,
                    }}
                  />
                  <span
                    aria-hidden="true"
                    className="pointer-events-none absolute rounded-full border border-[#FFF0A8] transition-transform duration-75"
                    style={{
                      width: `${ringDiameterPx}px`,
                      height: `${ringDiameterPx}px`,
                      transform: `scale(${(1.02 + clampedLevel * 0.24).toFixed(3)})`,
                      opacity: Number((0.45 + clampedLevel * 0.55).toFixed(3)),
                    }}
                  />
                </>
              )}

              {/* Circular profile photo with subtle reactive glow over photo */}
              <div
                className="relative rounded-full overflow-hidden border-2 transition-shadow duration-75"
                style={{
                  width: `${avatarDiameterPx}px`,
                  height: `${avatarDiameterPx}px`,
                  borderColor: isAudioReactive ? '#F6D365' : 'rgba(230, 184, 76, 0.55)',
                  boxShadow: isAudioReactive
                    ? `0 0 ${Math.round(10 + clampedLevel * 14)}px rgba(246, 211, 101, 0.65)`
                    : '0 4px 10px rgba(0,0,0,0.45)',
                }}
              >
                <StudioAvatar
                  src={guest.avatar}
                  alt={guest.name}
                  fallbackLabel={guest.name}
                  className="w-full h-full object-cover"
                />

                {/* Audio-reactive glow & live frequency bars over photo when microphone audio is active */}
                {isAudioReactive && (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-1"
                    style={{
                      background: `radial-gradient(circle at 50% 50%, rgba(246, 211, 101, ${(
                        clampedLevel * 0.28
                      ).toFixed(3)}) 0%, rgba(18, 11, 7, 0.45) 100%)`,
                    }}
                  >
                    <div className="flex items-end justify-center gap-[2px] h-3.5 px-1.5 py-0.5 rounded-full bg-[#120B07]/75 border border-[#F6D365]/60">
                      {audioBands.map((band, idx) => (
                        <span
                          key={idx}
                          className="w-[2.5px] rounded-full bg-gradient-to-t from-[#B97729] via-[#F6D365] to-[#FFF4C2] transition-transform duration-75 origin-bottom"
                          style={{
                            height: '10px',
                            transform: `scaleY(${(0.22 + Math.min(1, band) * 0.78).toFixed(3)})`,
                          }}
                        />
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Leave guest seat button (own window only) */}
            {isOwnWindow && canRemove && onRemove && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onRemove(e);
                }}
                aria-label="Leave Guest Seat"
                title="Leave Guest Seat"
                className="absolute top-1.5 left-1.5 z-20 w-5 h-5 rounded-full bg-[#120B07]/70 hover:bg-[#281910]/90 border border-white/25 text-[#FBF6EF] flex items-center justify-center shadow-md cursor-pointer"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            )}

            {/* Compact Mic control (own window when camera OFF, or muted indicator for remote guest) */}
            {isOwnWindow && onToggleMic ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleMic(e);
                }}
                aria-label={micMuted ? 'Unmute Guest Mic' : 'Mute Guest Mic'}
                title={micMuted ? 'Turn Mic ON' : 'Mute Mic'}
                className={`absolute bottom-1.5 right-1.5 z-20 w-6 h-6 rounded-full flex items-center justify-center shadow-md cursor-pointer ${
                  micMuted || !micActive
                    ? 'bg-[#1F1115]/90 text-[#FF8A9B] border border-[#FF8A9B]/55'
                    : 'bg-[#120B07]/75 text-[#86EFAC] border border-[#86EFAC]/55'
                }`}
              >
                {micMuted || !micActive ? (
                  <MicOff className="w-3 h-3" />
                ) : (
                  <Mic className="w-3 h-3" />
                )}
              </button>
            ) : (
              (micMuted || !micActive) && (
                <span
                  aria-label="Guest Mic Muted"
                  className="pointer-events-none absolute bottom-1.5 right-1.5 z-20 w-5 h-5 rounded-full bg-[#1F1115]/85 text-[#FF8A9B] border border-[#FF8A9B]/45 flex items-center justify-center"
                >
                  <MicOff className="w-2.5 h-2.5" />
                </span>
              )
            )}
          </div>
        )}
      </div>
    </div>
  );
};
