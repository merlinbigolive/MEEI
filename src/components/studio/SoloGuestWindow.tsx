import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, PhoneOff, SwitchCamera } from 'lucide-react';
import { StudioAvatar } from './StudioAvatar';
import { StudioPersonProfile } from './studioTypes';

const CONTROLS_AUTO_HIDE_MS = 1000;

export interface SoloGuestWindowProps {
  slotIndex: number;
  widthPx: number;
  heightPx: number;
  guest: StudioPersonProfile | null;
  isOwnWindow: boolean;
  cameraOn: boolean;
  cameraReady: boolean;
  cameraFacing: 'user' | 'environment';
  videoStream: MediaStream | null;
  micActive: boolean;
  micMuted: boolean;
  audioLevel: number; // 0..1 from real Web Audio AnalyserNode
  audioBands: [number, number, number, number, number]; // 5 real FFT bands 0..1
  isDisconnecting?: boolean;
  onFlipCamera?: (e: React.MouseEvent) => void;
  onToggleMic?: (e: React.MouseEvent) => void;
  onDisconnect?: (e: React.MouseEvent) => void;
}

export const SoloGuestWindow: React.FC<SoloGuestWindowProps> = ({
  slotIndex,
  widthPx,
  heightPx,
  guest,
  isOwnWindow,
  cameraOn,
  cameraFacing,
  videoStream,
  micActive,
  micMuted,
  audioLevel,
  audioBands,
  isDisconnecting = false,
  onFlipCamera,
  onToggleMic,
  onDisconnect,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const [videoElementHasFrame, setVideoElementHasFrame] = useState(false);
  const [controlsVisible, setControlsVisible] = useState(false);

  const clearHideTimer = useCallback(() => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const revealControlsTemporarily = useCallback(() => {
    setControlsVisible(true);
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
      hideTimerRef.current = null;
    }, CONTROLS_AUTO_HIDE_MS);
  }, [clearHideTimer]);

  // Clear auto-hide timer on unmount, disconnect, or when guest changes
  useEffect(() => {
    if (!guest || !isOwnWindow || isDisconnecting) {
      clearHideTimer();
      setControlsVisible(false);
    }
    return () => {
      clearHideTimer();
    };
  }, [guest?.uid, isOwnWindow, isDisconnecting, clearHideTimer]);

  // Attach remote guest audio to a dedicated <audio> element so voice stays audible even when camera is OFF
  useEffect(() => {
    const audioEl = remoteAudioRef.current;
    if (!audioEl) return;

    if (!guest || isOwnWindow || !videoStream) {
      if (audioEl.srcObject) {
        audioEl.srcObject = null;
      }
      return;
    }

    const hasLiveAudio = videoStream.getAudioTracks().some((t) => t.readyState === 'live');
    if (!hasLiveAudio) {
      if (audioEl.srcObject) {
        audioEl.srcObject = null;
      }
      return;
    }

    if (audioEl.srcObject !== videoStream) {
      audioEl.srcObject = videoStream;
    }
    audioEl.muted = false;
    void audioEl.play().catch(() => {
      // Autoplay resumes after the next user gesture on the page
    });
  }, [guest, isOwnWindow, videoStream]);

  // Attach real MediaStream video track stably via ref + effect (kept muted so mobile autoplay never blocks)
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

    if (!activeVideoTrack.enabled) {
      activeVideoTrack.enabled = true;
    }

    el.muted = true;
    el.autoplay = true;
    el.setAttribute('playsinline', 'true');
    el.setAttribute('webkit-playsinline', 'true');

    if (el.srcObject !== videoStream) {
      el.srcObject = videoStream;
    }

    if (el.readyState >= 2 && el.videoWidth > 0) {
      setVideoElementHasFrame(true);
    }

    void el.play().catch(() => {
      // Retry on unmute/loadedmetadata or next gesture
    });

    const handleReady = () => {
      if (el.videoWidth > 0) {
        setVideoElementHasFrame(true);
      }
      void el.play().catch(() => {});
    };

    activeVideoTrack.addEventListener('unmute', handleReady);
    return () => {
      activeVideoTrack.removeEventListener('unmute', handleReady);
    };
  }, [guest, cameraOn, videoStream]);

  const stopBubble = (e: React.SyntheticEvent) => {
    e.stopPropagation();
  };

  const handleWindowTap = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (!isOwnWindow || isDisconnecting) return;
    revealControlsTemporarily();
  };

  const handleFlipClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    revealControlsTemporarily();
    onFlipCamera?.(e);
  };

  const handleMicClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    revealControlsTemporarily();
    onToggleMic?.(e);
  };

  const handleDisconnectClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    clearHideTimer();
    setControlsVisible(false);
    onDisconnect?.(e);
  };

  const boxStyle: React.CSSProperties = {
    width: `${widthPx}px`,
    height: `${heightPx}px`,
  };

  // Hide empty guest slots completely while preserving the fixed lower-slot vertical anchor
  if (!guest) {
    return (
      <div
        aria-hidden="true"
        data-guest-slot={slotIndex}
        data-slot-empty="true"
        style={boxStyle}
        className="pointer-events-none shrink-0"
      />
    );
  }

  const isAudioReactive = !cameraOn && micActive && !micMuted && audioLevel > 0.01;
  const clampedLevel = Math.min(1, Math.max(0, audioLevel));
  const hasLiveVideoTrack = Boolean(
    videoStream?.getVideoTracks().some((t) => t.readyState === 'live')
  );
  const avatarDiameterPx = Math.max(48, Math.min(70, Math.round(widthPx * 0.56)));
  const ringDiameterPx = avatarDiameterPx + 10;
  const showOwnControls =
    isOwnWindow &&
    !isDisconnecting &&
    controlsVisible &&
    Boolean(onFlipCamera || onToggleMic || onDisconnect);

  return (
    <div
      style={boxStyle}
      className="relative shrink-0 overflow-visible pointer-events-none"
    >
      <div
        onClick={handleWindowTap}
        onPointerDown={stopBubble}
        onTouchStart={stopBubble}
        onTouchEnd={stopBubble}
        onMouseDown={stopBubble}
        role={isOwnWindow ? 'button' : undefined}
        tabIndex={isOwnWindow ? 0 : undefined}
        onKeyDown={
          isOwnWindow
            ? (e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  e.stopPropagation();
                  if (!isDisconnecting) {
                    revealControlsTemporarily();
                  }
                }
              }
            : undefined
        }
        aria-label={isOwnWindow ? 'Tap to show guest window controls' : `Guest ${guest.name}`}
        className={`guest-pip-interactive pointer-events-auto touch-manipulation select-none guest-pip-window guest-pip-window-docked rounded-l-2xl overflow-hidden relative w-full h-full ${
          isOwnWindow && !isDisconnecting ? 'cursor-pointer' : ''
        }`}
        data-guest-slot={slotIndex}
        data-slot-empty="false"
        data-guest-uid={guest.uid}
      >
        {/* Persistent remote audio playback regardless of camera ON/OFF state */}
        {!isOwnWindow && (
          <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />
        )}

        <div className="absolute inset-0 w-full h-full overflow-hidden bg-[#1C120C] flex items-center justify-center">
          {cameraOn ? (
            <>
              {/* Profile photo shown strictly while the real video stream initializes first frame */}
              {(!hasLiveVideoTrack || !videoElementHasFrame) && (
                <StudioAvatar
                  src={guest.avatar}
                  alt={guest.name}
                  fallbackLabel={guest.name}
                  className="absolute inset-0 w-full h-full object-cover object-center"
                />
              )}
              {/* Keep <video> at opacity-100 whenever a live track exists so mobile decoders never throttle */}
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  if (vid.videoWidth > 0) setVideoElementHasFrame(true);
                  void vid.play().catch(() => {});
                }}
                onLoadedData={(e) => {
                  if (e.currentTarget.videoWidth > 0) setVideoElementHasFrame(true);
                }}
                onCanPlay={(e) => {
                  if (e.currentTarget.videoWidth > 0) setVideoElementHasFrame(true);
                }}
                onPlaying={(e) => {
                  if (e.currentTarget.videoWidth > 0) setVideoElementHasFrame(true);
                }}
                className="solo-guest-video block bg-transparent"
                style={{
                  opacity: hasLiveVideoTrack ? 1 : 0,
                  transform: cameraFacing === 'user' ? 'scaleX(-1)' : 'none',
                  filter: 'brightness(1.06) contrast(1.04) saturate(1.05)',
                }}
              />
            </>
          ) : (
            <div className="relative w-full h-full flex items-center justify-center overflow-hidden bg-[#3B2F27]">
              {/* Soft tinted backdrop of profile photo */}
              <StudioAvatar
                src={guest.avatar}
                alt={guest.name}
                fallbackLabel={guest.name}
                className="absolute inset-0 w-full h-full object-cover object-center opacity-28 blur-[2px] scale-110"
              />
              <div className="absolute inset-0 bg-[#1B120C]/35" />

              {/* Real-audio-reactive aura & rings around/over profile photo (only active when mic audio is active) */}
              <div className="relative z-10 flex items-center justify-center">
                {isAudioReactive && (
                  <>
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute rounded-full border-2 border-[#F6D365] transition-transform duration-75"
                      style={{
                        width: `${ringDiameterPx}px`,
                        height: `${ringDiameterPx}px`,
                        transform: `scale(${(1.06 + clampedLevel * 0.48).toFixed(3)})`,
                        opacity: Number((0.35 + clampedLevel * 0.65).toFixed(3)),
                        boxShadow: `0 0 ${Math.round(10 + clampedLevel * 20)}px rgba(246, 211, 101, ${Number(
                          (0.4 + clampedLevel * 0.55).toFixed(2)
                        )})`,
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute rounded-full border border-[#FFF0A8] transition-transform duration-75"
                      style={{
                        width: `${ringDiameterPx}px`,
                        height: `${ringDiameterPx}px`,
                        transform: `scale(${(1.02 + clampedLevel * 0.28).toFixed(3)})`,
                        opacity: Number((0.48 + clampedLevel * 0.52).toFixed(3)),
                      }}
                    />
                  </>
                )}

                {/* Circular profile photo with continuous audio-reactive glow & FFT bars over photo */}
                <div
                  className="relative rounded-full overflow-hidden border-2 transition-shadow duration-75"
                  style={{
                    width: `${avatarDiameterPx}px`,
                    height: `${avatarDiameterPx}px`,
                    borderColor: isAudioReactive ? '#F6D365' : 'rgba(255, 255, 255, 0.72)',
                    boxShadow: isAudioReactive
                      ? `0 0 ${Math.round(10 + clampedLevel * 16)}px rgba(246, 211, 101, 0.7)`
                      : '0 4px 12px rgba(0,0,0,0.42)',
                  }}
                >
                  <StudioAvatar
                    src={guest.avatar}
                    alt={guest.name}
                    fallbackLabel={guest.name}
                    className="w-full h-full object-cover object-center"
                  />

                  {isAudioReactive && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute inset-0 flex flex-col items-center justify-end pb-1"
                      style={{
                        background: `radial-gradient(circle at 50% 50%, rgba(246, 211, 101, ${(
                          clampedLevel * 0.3
                        ).toFixed(3)}) 0%, rgba(18, 11, 7, 0.42) 100%)`,
                      }}
                    >
                      <div className="flex items-end justify-center gap-[2px] h-3.5 px-1.5 py-0.5 rounded-full bg-[#120B07]/75 border border-[#F6D365]/65">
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
            </div>
          )}

          {/* Subtle minimal bottom-left guest name label */}
          {!showOwnControls && !isDisconnecting && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-2 pb-1.5 pt-4 bg-gradient-to-t from-black/50 via-black/15 to-transparent">
              <p className="text-[10px] font-semibold leading-tight text-white/95 truncate drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]">
                {guest.name}
              </p>
            </div>
          )}

          {/* Tap-to-reveal dark translucent overlay with 3 vertically stacked centered controls (auto-hides after 1s) */}
          {showOwnControls && (
            <div
              onPointerDown={stopBubble}
              onTouchStart={stopBubble}
              onClick={handleWindowTap}
              className="absolute inset-0 z-20 bg-[#120B07]/72 backdrop-blur-[1.5px] flex flex-col items-center justify-center gap-3.5"
            >
              {onToggleMic && (
                <button
                  type="button"
                  onPointerDown={stopBubble}
                  onTouchStart={stopBubble}
                  onClick={handleMicClick}
                  aria-label={cameraOn ? 'Turn Camera OFF (Audio Only)' : 'Turn Camera ON'}
                  title={cameraOn ? 'Turn Camera OFF (Show Profile)' : 'Turn Camera ON'}
                  className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer ${
                    !cameraOn
                      ? 'text-[#F6D365] bg-white/12 hover:bg-white/20'
                      : 'text-white hover:bg-white/15'
                  }`}
                >
                  <Mic className="w-5 h-5" />
                </button>
              )}

              {onFlipCamera && (
                <button
                  type="button"
                  onPointerDown={stopBubble}
                  onTouchStart={stopBubble}
                  onClick={handleFlipClick}
                  aria-label="Flip Guest Camera"
                  title="Switch Front / Rear Camera"
                  className="w-9 h-9 rounded-full text-white hover:bg-white/15 flex items-center justify-center transition cursor-pointer"
                >
                  <SwitchCamera className="w-5 h-5" />
                </button>
              )}

              {onDisconnect && (
                <button
                  type="button"
                  onPointerDown={stopBubble}
                  onTouchStart={stopBubble}
                  onClick={handleDisconnectClick}
                  aria-label="Disconnect Guest Live"
                  title="Disconnect Guest Live"
                  className="w-9 h-9 rounded-full text-[#FF4D4F] hover:bg-white/15 flex items-center justify-center transition cursor-pointer"
                >
                  <PhoneOff className="w-5 h-5" />
                </button>
              )}
            </div>
          )}

          {/* Disconnecting transition overlay */}
          {isDisconnecting && (
            <div className="absolute inset-0 z-30 bg-[#120B07]/78 backdrop-blur-[1.5px] flex items-center justify-center">
              <span className="text-[11.5px] font-bold tracking-wide text-white drop-shadow">
                Disconnecting
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
