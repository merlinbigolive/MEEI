import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { signInWithPopup } from 'firebase/auth';
import {
  ArrowRight,
  ExternalLink,
  Link2,
  Play,
  RotateCcw,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { INTRO_VIDEO_URL } from '../data/defaults';
import { auth, googleProvider, OpeningAdRecord, syncUserProfile } from '../firebase';
import { getCountryNameByCode } from '../data/countries';
import { loadOpeningAdBlobUrl } from '../utils/openingAdMedia';
import { isValidHttpsUrl, pickNextOpeningAdFromPool } from '../utils/pricing';

interface OpeningSplashLoginProps {
  onComplete: () => void;
  initialStage?: 'video' | 'login';
  approvedOpeningAds?: OpeningAdRecord[];
  onOpenAdPublisherProfile?: (ad: OpeningAdRecord) => void;
}

export const OpeningSplashLogin: React.FC<OpeningSplashLoginProps> = ({
  onComplete,
  initialStage = 'video',
  approvedOpeningAds = [],
  onOpenAdPublisherProfile,
}) => {
  const [stage, setStage] = useState<'video' | 'login'>(initialStage);
  const [muted, setMuted] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [skipSecondsLeft, setSkipSecondsLeft] = useState<number>(4);
  const [adMediaUrl, setAdMediaUrl] = useState<string>('');
  const [websitePreviewAd, setWebsitePreviewAd] = useState<OpeningAdRecord | null>(null);
  const [needsTapToPlay, setNeedsTapToPlay] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const hasPlayedAdvanceRef = useRef(false);
  const splashFallbackRef = useRef<number | null>(null);

  // Keep Android's native launch screen visible until the intro's first frame
  // is actually playing, preventing the WebView's unpainted white/blank frame.
  const hideNativeSplash = useCallback(() => {
    if (splashFallbackRef.current !== null) {
      window.clearTimeout(splashFallbackRef.current);
      splashFallbackRef.current = null;
    }
    // The HTML-level boot video covers the screen while React initializes.
    // Remove it only when the React video is ready, or when moving to login/fallback.
    const bootVideo = document.getElementById('meei-boot-intro');
    if (bootVideo) {
      try { (bootVideo as HTMLVideoElement).pause(); } catch {}
      bootVideo.remove();
    }
    if (Capacitor.isNativePlatform()) {
      SplashScreen.hide({ fadeOutDuration: 0 }).catch(() => {});
    }
  }, []);

  const adsKey = approvedOpeningAds.map((a) => `${a.adId}:${a.slotNumber || 1}`).join('|');
  const activeOpeningAd = useMemo(
    () => pickNextOpeningAdFromPool(approvedOpeningAds),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adsKey]
  );
  const hasActivePaidAd = Boolean(activeOpeningAd && adMediaUrl);

  const goToLoginStage = useCallback(() => {
    hideNativeSplash();
    setWebsitePreviewAd(null);
    setStage('login');
  }, [hideNativeSplash]);

  // Load Opening Ad media blob or data URL if approved ad exists
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (!activeOpeningAd) {
      setAdMediaUrl('');
      return;
    }

    loadOpeningAdBlobUrl(activeOpeningAd.mediaKey)
      .then((blobUrl) => {
        if (cancelled) {
          if (blobUrl) URL.revokeObjectURL(blobUrl);
          return;
        }
        if (blobUrl) {
          objectUrl = blobUrl;
          setAdMediaUrl(blobUrl);
        } else {
          setAdMediaUrl(activeOpeningAd.previewDataUrl || '');
        }
      })
      .catch(() => {
        if (!cancelled) {
          setAdMediaUrl(activeOpeningAd.previewDataUrl || '');
        }
      });

    return () => {
      cancelled = true;
      if (objectUrl) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [activeOpeningAd?.adId, activeOpeningAd?.mediaKey, activeOpeningAd?.previewDataUrl]);

  // 4-Second Skip Countdown strictly for Paid Opening Ad
  useEffect(() => {
    if (stage !== 'video' || !hasActivePaidAd || websitePreviewAd) return;
    setSkipSecondsLeft(4);
    const interval = window.setInterval(() => {
      setSkipSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, hasActivePaidAd, activeOpeningAd?.adId, websitePreviewAd]);

  // Helper to force APK / Android WebView / iOS / Web autoplay reliably
  const attemptVideoPlayback = useCallback((el: HTMLVideoElement | null, isMuted: boolean) => {
    if (!el) return;
    try {
      // Resume at the same point as the lightweight HTML boot video so the
      // handoff from pre-React playback to the app video does not restart.
      const bootVideo = document.getElementById('meei-boot-intro') as HTMLVideoElement | null;
      if (bootVideo && el.readyState >= 1 && bootVideo.currentTime > 0.15) {
        try {
          if (Math.abs(el.currentTime - bootVideo.currentTime) > 0.4) {
            el.currentTime = bootVideo.currentTime;
          }
        } catch {}
      }
      // Android WebView & iOS require DOM properties + attributes set explicitly before play()
      el.defaultMuted = isMuted;
      el.muted = isMuted;
      el.playsInline = true;
      el.setAttribute('playsinline', 'true');
      el.setAttribute('webkit-playsinline', 'true');
      el.setAttribute('autoplay', 'true');
      if (isMuted) {
        el.setAttribute('muted', '');
      } else {
        el.removeAttribute('muted');
      }

      const playPromise = el.play();
      if (playPromise && typeof playPromise.then === 'function') {
        playPromise
          .then(() => {
            setNeedsTapToPlay(false);
          })
          .catch(() => {
            // If unmuted autoplay was blocked by WebView, immediately retry muted
            if (!isMuted) {
              el.defaultMuted = true;
              el.muted = true;
              el.setAttribute('muted', '');
              setMuted(true);
              el.play().catch(() => { setNeedsTapToPlay(true); hideNativeSplash(); });
            } else {
              setNeedsTapToPlay(true);
              hideNativeSplash();
            }
          });
      }
    } catch {
      setNeedsTapToPlay(true);
      hideNativeSplash();
    }
  }, [hideNativeSplash]);

  const attachIntroVideoRef = useCallback(
    (node: HTMLVideoElement | null) => {
      videoRef.current = node;
      if (node) {
        node.defaultMuted = true;
        node.muted = muted;
        node.playsInline = true;
        node.setAttribute('playsinline', 'true');
        node.setAttribute('webkit-playsinline', 'true');
        node.setAttribute('muted', '');
      }
    },
    [muted]
  );

  // Resolve local MP4 source for both HTTP/HTTPS and file:// Android WebView
  const resolvedIntroUrl = useMemo(() => {
    if (typeof window !== 'undefined' && window.location.protocol === 'file:') {
      return `.${INTRO_VIDEO_URL}`;
    }
    return INTRO_VIDEO_URL;
  }, []);

  // Main splash playback lifecycle + Android APK stall/blocker watchdog
  useEffect(() => {
    if (stage !== 'video' || websitePreviewAd) {
      hideNativeSplash();
      return;
    }
    hasPlayedAdvanceRef.current = false;
    setNeedsTapToPlay(false);

    if (hasActivePaidAd && activeOpeningAd?.mediaKind === 'photo') {
      setVideoReady(true);
      const autoTimer = window.setTimeout(() => {
        goToLoginStage();
      }, 9000);
      const photoFallback = window.setTimeout(hideNativeSplash, 6000);
      return () => {
        window.clearTimeout(autoTimer);
        window.clearTimeout(photoFallback);
      };
    }

    const el = videoRef.current;
    if (!el) return;

    try {
      if (el.readyState === 0) {
        el.load();
      }
      if (el.currentTime > 0 && el.ended) {
        el.currentTime = 0;
      }
    } catch {
      // ignore reset errors before metadata loads
    }

    attemptVideoPlayback(el, muted);

    const retryPlayback = () => {
      if (stage === 'video' && !websitePreviewAd) {
        attemptVideoPlayback(videoRef.current, muted);
      }
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        retryPlayback();
      }
    };

    window.addEventListener('focus', retryPlayback);
    document.addEventListener('visibilitychange', handleVisibility);

    // Retry quickly in case APK WebView finishes mounting after paint
    const retry1 = window.setTimeout(retryPlayback, 180);
    const retry2 = window.setTimeout(retryPlayback, 700);

    // Android WebView recovery: retry playback, but never skip the intro
    // merely because a device takes longer to prepare the first video frame.
    const stallWatchdog = window.setTimeout(() => {
      const currentEl = videoRef.current;
      if (!currentEl || hasPlayedAdvanceRef.current) return;
      attemptVideoPlayback(currentEl, true);
    }, 2500);

    // If Android blocks autoplay or media decoding stalls, reveal the explicit
    // tap-to-play fallback instead of leaving the native launch screen forever.
    splashFallbackRef.current = window.setTimeout(() => {
      hideNativeSplash();
      setNeedsTapToPlay(true);
    }, 6500);

    return () => {
      window.removeEventListener('focus', retryPlayback);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.clearTimeout(retry1);
      window.clearTimeout(retry2);
      window.clearTimeout(stallWatchdog);
      if (splashFallbackRef.current !== null) {
        window.clearTimeout(splashFallbackRef.current);
        splashFallbackRef.current = null;
      }
    };
  }, [
    stage,
    hasActivePaidAd,
    activeOpeningAd?.adId,
    activeOpeningAd?.mediaKind,
    adMediaUrl,
    websitePreviewAd,
    attemptVideoPlayback,
    goToLoginStage,
    muted,
    hideNativeSplash,
  ]);

  // Keep DOM muted state synchronized when user toggles Sound button
  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
    el.defaultMuted = muted;
    if (muted) {
      el.setAttribute('muted', '');
    } else {
      el.removeAttribute('muted');
    }
  }, [muted]);

  const handleTapActiveAd = () => {
    if (!activeOpeningAd) return;
    if (
      activeOpeningAd.destinationType === 'website' &&
      isValidHttpsUrl(activeOpeningAd.targetWebsiteUrl || '')
    ) {
      videoRef.current?.pause();
      setWebsitePreviewAd(activeOpeningAd);
      return;
    }
    if (onOpenAdPublisherProfile) {
      onOpenAdPublisherProfile(activeOpeningAd);
      return;
    }
    onComplete();
  };

  const handleContinueWithGmail = async () => {
    setSigningIn(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      if (result.user) {
        await syncUserProfile({
          uid: result.user.uid,
          displayName: result.user.displayName,
          email: result.user.email,
          photoURL: result.user.photoURL,
        });
      }
      onComplete();
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Unable to sign in with Gmail.';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was canceled. Tap Continue With Gmail to try again.');
      } else {
        setAuthError(message);
      }
    } finally {
      setSigningIn(false);
    }
  };

  if (stage === 'video') {
    // Paid Opening Ad View (keeps 4-second Skip Ad countdown strictly for paid ads)
    if (hasActivePaidAd && activeOpeningAd) {
      const isPhotoOpeningAd = activeOpeningAd.mediaKind === 'photo';
      const canSkip = skipSecondsLeft === 0;
      const isWebsiteDest =
        activeOpeningAd.destinationType === 'website' &&
        isValidHttpsUrl(activeOpeningAd.targetWebsiteUrl || '');

      return (
        <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center overflow-hidden">
          <div
            role="button"
            tabIndex={0}
            aria-label={isWebsiteDest ? 'Visit sponsor website' : 'Open sponsor profile'}
            onClick={handleTapActiveAd}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleTapActiveAd();
            }}
            className="w-full h-full cursor-pointer"
          >
            {isPhotoOpeningAd ? (
              <img
                src={adMediaUrl}
                alt={activeOpeningAd.title || 'MEEi Opening Ad'}
                onLoad={hideNativeSplash}
                onError={() => { hideNativeSplash(); setAdMediaUrl(''); }}
                className="w-full h-full object-cover"
              />
            ) : (
              <video
                key={adMediaUrl}
                ref={attachIntroVideoRef}
                src={adMediaUrl}
                autoPlay
                muted={muted}
                playsInline
                preload="auto"
                onLoadedData={(e) => {
                  setVideoReady(true);
                  const video = e.currentTarget;
                  // Hide the Android launch screen only after the first video frame is decoded.
                  if (typeof video.requestVideoFrameCallback === 'function') {
                    video.requestVideoFrameCallback(() => hideNativeSplash());
                  } else {
                    window.setTimeout(hideNativeSplash, 80);
                  }
                  attemptVideoPlayback(videoRef.current, muted);
                }}
                onCanPlay={() => {
                  setVideoReady(true);
                  attemptVideoPlayback(videoRef.current, muted);
                }}
                onPlaying={hideNativeSplash}
                onTimeUpdate={(e) => {
                  if (e.currentTarget.currentTime > 0.1) {
                    hasPlayedAdvanceRef.current = true;
                  }
                }}
                onEnded={goToLoginStage}
                onError={() => {
                  setAdMediaUrl('');
                }}
                className="w-full h-full object-cover"
              />
            )}
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/45 pointer-events-none" />

          {/* Top Sponsored & 4-Second Skip Bar (Paid Opening Ad only) */}
          <div className="absolute top-6 inset-x-5 pt-safe flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={handleTapActiveAd}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-[#f5d680]/45 text-white text-[11px] font-bold max-w-[68%] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f5d680] shrink-0" />
              <span className="truncate">
                Slot #{activeOpeningAd.slotNumber || 1} · {activeOpeningAd.title} (
                {activeOpeningAd.scopeType === 'global'
                  ? 'Global'
                  : activeOpeningAd.countries
                      .slice(0, 2)
                      .map((c) => getCountryNameByCode(c))
                      .join(', ')}
                )
              </span>
            </button>

            <button
              type="button"
              disabled={!canSkip}
              onClick={() => canSkip && goToLoginStage()}
              className={`min-h-[38px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg transition-all ${
                canSkip
                  ? 'bg-gradient-to-r from-[#f6d365] to-[#d49635] text-[#221107] hover:brightness-105 cursor-pointer'
                  : 'bg-black/65 backdrop-blur-md border border-white/25 text-white/80 cursor-not-allowed'
              }`}
            >
              <span>{canSkip ? 'Skip Ad' : `Skip in ${skipSecondsLeft}s`}</span>
              {canSkip && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          <div className="absolute bottom-8 inset-x-6 pb-safe flex items-center justify-between gap-3">
            {!isPhotoOpeningAd ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMuted((prev) => !prev);
                }}
                aria-label={muted ? 'Unmute opening ad video' : 'Mute opening ad video'}
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center gap-2 text-xs font-medium hover:bg-black/75 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Sound off' : 'Sound on'}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleTapActiveAd}
                className="px-3.5 py-2.5 rounded-full bg-black/65 backdrop-blur-md border border-[#f5d680]/45 text-[#fff0b8] text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {isWebsiteDest ? <Link2 className="w-3.5 h-3.5" /> : <UserCheck className="w-3.5 h-3.5" />}
                <span>{isWebsiteDest ? 'Tap to Visit Website' : 'Tap to View Profile'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleTapActiveAd}
              className="min-h-[44px] px-4 rounded-full bg-gradient-to-r from-[#f6d365] to-[#d49635] text-[#221107] font-extrabold text-xs inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              <span>{isWebsiteDest ? 'Visit Link' : 'Open Profile'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {websitePreviewAd && websitePreviewAd.targetWebsiteUrl && (
            <div
              className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5"
              onClick={() => setWebsitePreviewAd(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs rounded-3xl bg-[#171311] border border-[#E6B84C]/55 p-5 space-y-3.5 text-[#FBF6EF] shadow-2xl"
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                  Sponsored Website Link
                </div>
                <h3 className="text-sm font-extrabold">{websitePreviewAd.title}</h3>
                <p className="text-[11px] text-[#D8CFC4] break-all rounded-xl bg-[#100C0A] border border-white/10 p-2.5">
                  {websitePreviewAd.targetWebsiteUrl}
                </p>
                <div className="flex flex-col gap-2">
                  <a
                    href={websitePreviewAd.targetWebsiteUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full py-2.5 px-4 rounded-xl golden-shine-btn text-xs font-extrabold inline-flex items-center justify-center gap-1.5"
                  >
                    <ExternalLink className="w-4 h-4" />
                    <span>Open Sponsor Website</span>
                  </a>
                  <button
                    type="button"
                    onClick={goToLoginStage}
                    className="w-full py-2 rounded-xl bg-[#241E1A] border border-white/15 text-xs font-bold text-[#D8CFC4] cursor-pointer"
                  >
                    Continue to App
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      );
    }

    // Default: Original MEEi Intro Video (plays directly with zero pre-video splash/logo screen, then opens Login)
    return (
      <div className="fixed inset-0 z-[100] bg-black flex flex-col items-center justify-center overflow-hidden">
        <video
          key="meei-intro-video"
          ref={attachIntroVideoRef}
          autoPlay
          muted={muted}
          playsInline
          preload="auto"
          disablePictureInPicture
          onLoadedMetadata={() => attemptVideoPlayback(videoRef.current, muted)}
          onLoadedData={(e) => {
            setVideoReady(true);
            const video = e.currentTarget;
            // Keep the native launch screen until the first intro frame is actually decoded.
            if (typeof video.requestVideoFrameCallback === 'function') {
              video.requestVideoFrameCallback(() => hideNativeSplash());
            } else {
              window.setTimeout(hideNativeSplash, 80);
            }
            attemptVideoPlayback(videoRef.current, muted);
          }}
          onCanPlay={() => {
            setVideoReady(true);
            attemptVideoPlayback(videoRef.current, muted);
          }}
          onPlaying={() => {
            setVideoReady(true);
            setNeedsTapToPlay(false);
            hideNativeSplash();
          }}
          onTimeUpdate={(e) => {
            if (e.currentTarget.currentTime > 0.05) {
              hasPlayedAdvanceRef.current = true;
              setVideoReady(true);
            }
          }}
          onEnded={goToLoginStage}
          onError={() => {
            hideNativeSplash();
            goToLoginStage();
          }}
          className="relative z-10 w-full h-full object-cover bg-black"
        >
          <source src={resolvedIntroUrl} type="video/mp4" />
          <source src={`.${INTRO_VIDEO_URL}`} type="video/mp4" />
        </video>

        {/* Only shown if OS/WebView blocks muted autoplay completely */}
        {needsTapToPlay && (
          <button
            type="button"
            onClick={() => attemptVideoPlayback(videoRef.current, true)}
            className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-black/50 text-white gap-3 cursor-pointer"
          >
            <span className="w-16 h-16 rounded-full bg-white/95 text-stone-950 flex items-center justify-center shadow-2xl">
              <Play className="w-7 h-7 fill-current ml-0.5" />
            </span>
          </button>
        )}

        {videoReady && (
          <>
            <div className="absolute inset-0 z-10 bg-gradient-to-t from-black/65 via-transparent to-transparent pointer-events-none" />
            <div className="absolute bottom-8 inset-x-6 pb-safe z-30 flex items-center justify-between gap-4">
              <button
                type="button"
                onClick={() => setMuted((prev) => !prev)}
                aria-label={muted ? 'Unmute intro video' : 'Mute intro video'}
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center gap-2 text-xs font-medium hover:bg-black/75 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Sound off' : 'Sound on'}</span>
              </button>

              <button
                type="button"
                onClick={goToLoginStage}
                className="min-h-[44px] px-5 rounded-full bg-white text-stone-950 font-semibold text-xs inline-flex items-center gap-1.5 shadow-lg hover:bg-stone-100 transition-colors cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </>
        )}
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-white text-stone-950 flex flex-col items-center justify-between px-6 py-10 pt-safe pb-safe overflow-y-auto">
      <div className="w-full max-w-sm flex justify-end">
        <button
          type="button"
          onClick={() => setStage('video')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-xs font-medium text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{hasActivePaidAd ? 'Replay opening ad' : 'Replay intro'}</span>
        </button>
      </div>

      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto py-8">
        <h1 className="font-serif text-6xl sm:text-7xl font-bold tracking-tight text-stone-950 select-none">
          MEEi
        </h1>
        <p className="mt-3 text-sm sm:text-base font-semibold tracking-[0.22em] uppercase text-stone-500">
          Social Live Fun
        </p>

        <div className="w-full mt-12 space-y-3">
          <button
            type="button"
            onClick={handleContinueWithGmail}
            disabled={signingIn}
            className="w-full min-h-[54px] px-6 rounded-full bg-white border border-stone-300 shadow-sm hover:shadow-md hover:border-stone-400 active:scale-[0.99] transition-all flex items-center justify-center gap-3 text-sm font-semibold text-stone-900 disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#EA4335"
                d="M12 10.2v3.9h5.5c-.24 1.25-.96 2.31-2.04 3.02l3.3 2.56c1.92-1.77 3.03-4.38 3.03-7.48 0-.72-.06-1.41-.19-2.08H12z"
              />
              <path
                fill="#34A853"
                d="M12 22c2.75 0 5.06-.91 6.75-2.46l-3.3-2.56c-.91.61-2.08.98-3.45.98-2.65 0-4.9-1.79-5.7-4.2H2.89v2.64C4.57 19.74 8.01 22 12 22z"
              />
              <path
                fill="#4A90E2"
                d="M6.3 13.76c-.2-.61-.32-1.26-.32-1.93s.12-1.32.32-1.93V7.26H2.89A9.96 9.96 0 002 11.83c0 1.61.39 3.13 1.09 4.57l3.21-2.64z"
              />
              <path
                fill="#FBBC05"
                d="M12 5.7c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.05 2.66 14.75 1.8 12 1.8 8.01 1.8 4.57 4.06 2.89 7.26l3.41 2.64C7.1 7.49 9.35 5.7 12 5.7z"
              />
            </svg>
            <span>{signingIn ? 'Signing in...' : 'Continue With Gmail'}</span>
          </button>

          {authError && (
            <p className="text-xs text-rose-600 font-medium px-2" role="alert">
              {authError}
            </p>
          )}
        </div>
      </div>

      <div className="w-full max-w-sm text-center">
        <button
          type="button"
          onClick={onComplete}
          className="min-h-[44px] px-4 text-xs font-medium text-stone-500 hover:text-stone-900 underline underline-offset-4 transition-colors cursor-pointer"
        >
          Preview storefront without signing in
        </button>
      </div>
    </div>
  );
};
