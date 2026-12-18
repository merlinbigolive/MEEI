import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ConfirmationResult,
  RecaptchaVerifier,
  signInWithPhoneNumber,
  signInWithPopup,
} from 'firebase/auth';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  ExternalLink,
  Link2,
  Phone,
  RotateCcw,
  Sparkles,
  UserCheck,
  Volume2,
  VolumeX,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, googleProvider, OpeningAdRecord, syncUserProfile } from '../firebase';
import { getCountryNameByCode } from '../data/countries';
import { loadOpeningAdBlobUrl } from '../utils/openingAdMedia';
import { isValidHttpsUrl, pickNextOpeningAdFromPool } from '../utils/pricing';

interface CapacitorRuntimeBridge {
  isNativePlatform?: () => boolean;
  Plugins?: {
    SplashScreen?: {
      hide?: (options?: { fadeOutDuration?: number }) => Promise<void>;
    };
  };
}

declare global {
  interface Window {
    Capacitor?: CapacitorRuntimeBridge;
    recaptchaVerifier?: RecaptchaVerifier;
  }
}

interface OpeningSplashLoginProps {
  onComplete: () => void;
  initialStage?: 'splash' | 'video' | 'login';
  approvedOpeningAds?: OpeningAdRecord[];
  onOpenAdPublisherProfile?: (ad: OpeningAdRecord) => void;
}

const COUNTRY_CODES = [
  { code: '+91', label: 'IN +91' },
  { code: '+1', label: 'US +1' },
  { code: '+44', label: 'UK +44' },
  { code: '+971', label: 'AE +971' },
  { code: '+65', label: 'SG +65' },
  { code: '+60', label: 'MY +60' },
  { code: '+62', label: 'ID +62' },
  { code: '+63', label: 'PH +63' },
  { code: '+880', label: 'BD +880' },
  { code: '+92', label: 'PK +92' },
];

export const OpeningSplashLogin: React.FC<OpeningSplashLoginProps> = ({
  onComplete,
  initialStage = 'splash',
  approvedOpeningAds = [],
  onOpenAdPublisherProfile,
}) => {
  const normalizedInitialStage: 'splash' | 'opening_media' | 'login' =
    initialStage === 'login' ? 'login' : 'splash';

  const [stage, setStage] = useState<'splash' | 'opening_media' | 'login'>(
    normalizedInitialStage
  );
  const [muted, setMuted] = useState(true);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [skipSecondsLeft, setSkipSecondsLeft] = useState<number>(4);
  const [adMediaUrl, setAdMediaUrl] = useState<string>('');
  const [websitePreviewAd, setWebsitePreviewAd] = useState<OpeningAdRecord | null>(null);

  // Real Firebase Phone Authentication state
  const [phoneMode, setPhoneMode] = useState(false);
  const [dialCode, setDialCode] = useState('+91');
  const [phoneDigits, setPhoneDigits] = useState('');
  const [otpCode, setOtpCode] = useState('');
  const [sendingOtp, setSendingOtp] = useState(false);
  const [verifyingOtp, setVerifyingOtp] = useState(false);
  const [confirmationResult, setConfirmationResult] = useState<ConfirmationResult | null>(null);
  const [phoneStatusNote, setPhoneStatusNote] = useState<string | null>(null);
  const [phoneConsoleHelp, setPhoneConsoleHelp] = useState<{
    reason: 'disabled' | 'billing' | 'domain';
    host: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const recaptchaContainerRef = useRef<HTMLDivElement | null>(null);
  const recaptchaVerifierRef = useRef<RecaptchaVerifier | null>(null);

  const hideNativeSplash = useCallback(() => {
    try {
      const cap = typeof window !== 'undefined' ? window.Capacitor : undefined;
      if (cap?.isNativePlatform?.()) {
        cap.Plugins?.SplashScreen?.hide?.({ fadeOutDuration: 0 })?.catch?.(() => {});
      }
    } catch {
      // Ignore bridge errors on web preview
    }
  }, []);

  useEffect(() => {
    hideNativeSplash();
  }, [hideNativeSplash]);

  // Only include active approved 9:16 opening ads/banners
  const activePool = useMemo(
    () => approvedOpeningAds.filter((a) => a.isActive !== false),
    [approvedOpeningAds]
  );
  const adsKey = activePool
    .map((a) => `${a.adId}:${a.slotNumber || 1}:${a.mediaUrl || ''}:${a.updatedAtMs}`)
    .join('|');
  const activeOpeningAd = useMemo(
    () => pickNextOpeningAdFromPool(activePool),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [adsKey]
  );

  // Resolve active 9:16 opening media: Cloud Storage URL first -> IndexedDB blob -> preview data URL
  useEffect(() => {
    let cancelled = false;
    let objectUrl: string | null = null;

    if (!activeOpeningAd) {
      setAdMediaUrl('');
      return;
    }

    if (activeOpeningAd.mediaUrl) {
      setAdMediaUrl(activeOpeningAd.mediaUrl);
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
  }, [
    activeOpeningAd?.adId,
    activeOpeningAd?.mediaUrl,
    activeOpeningAd?.mediaKey,
    activeOpeningAd?.previewDataUrl,
  ]);

  const hasActiveOpeningMedia = Boolean(activeOpeningAd && adMediaUrl);

  const advanceAfterSplash = useCallback(() => {
    setWebsitePreviewAd(null);
    if (hasActiveOpeningMedia) {
      setStage('opening_media');
    } else {
      setStage('login');
    }
  }, [hasActiveOpeningMedia]);

  const goToLoginStage = useCallback(() => {
    setWebsitePreviewAd(null);
    setStage('login');
  }, []);

  // White MEEi Splash Animation auto-advance (2.0s)
  useEffect(() => {
    if (stage !== 'splash') return;
    const timer = window.setTimeout(() => {
      advanceAfterSplash();
    }, 2050);
    return () => window.clearTimeout(timer);
  }, [stage, advanceAfterSplash]);

  // 4-Second Skip countdown for Admin / Sponsor 9:16 Opening Video / Poster
  useEffect(() => {
    if (stage !== 'opening_media' || !hasActiveOpeningMedia || websitePreviewAd) return;
    setSkipSecondsLeft(4);
    const interval = window.setInterval(() => {
      setSkipSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [stage, hasActiveOpeningMedia, activeOpeningAd?.adId, websitePreviewAd]);

  // Auto-advance after photo poster (7s) or safeguard if video fails
  useEffect(() => {
    if (stage !== 'opening_media' || websitePreviewAd) return;
    if (!hasActiveOpeningMedia) {
      goToLoginStage();
      return;
    }

    if (activeOpeningAd?.mediaKind === 'photo') {
      const autoTimer = window.setTimeout(() => {
        goToLoginStage();
      }, 7500);
      return () => window.clearTimeout(autoTimer);
    }

    const el = videoRef.current;
    if (el) {
      try {
        el.muted = muted;
        el.defaultMuted = muted;
        el.playsInline = true;
        el.play().catch(() => {
          el.muted = true;
          el.defaultMuted = true;
          setMuted(true);
          el.play().catch(() => {});
        });
      } catch {
        // Ignore playback error before gesture
      }
    }
  }, [
    stage,
    hasActiveOpeningMedia,
    activeOpeningAd?.mediaKind,
    activeOpeningAd?.adId,
    websitePreviewAd,
    muted,
    goToLoginStage,
  ]);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    el.muted = muted;
    el.defaultMuted = muted;
  }, [muted]);

  // Clean up invisible RecaptchaVerifier on unmount or when leaving phone login mode
  useEffect(() => {
    return () => {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // Ignore clear errors
        }
        recaptchaVerifierRef.current = null;
      }
    };
  }, []);

  const handleTapActiveOpeningMedia = () => {
    if (!activeOpeningAd) return;
    if (
      activeOpeningAd.destinationType === 'website' &&
      isValidHttpsUrl(activeOpeningAd.targetWebsiteUrl || '')
    ) {
      videoRef.current?.pause();
      setWebsitePreviewAd(activeOpeningAd);
      return;
    }
    if (onOpenAdPublisherProfile && activeOpeningAd.targetProfileUid) {
      onOpenAdPublisherProfile(activeOpeningAd);
      return;
    }
    goToLoginStage();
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
      } else if (message.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain (${host || 'preview'}) is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (message.includes('popup-blocked')) {
        setAuthError('Pop-up was blocked by browser. Allow pop-ups and tap Continue With Gmail again.');
      } else {
        setAuthError(message);
      }
    } finally {
      setSigningIn(false);
    }
  };

  const handleSendPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setPhoneStatusNote(null);
    setPhoneConsoleHelp(null);

    const cleanedDigits = phoneDigits.replace(/[^0-9]/g, '');
    if (cleanedDigits.length < 7 || cleanedDigits.length > 15) {
      setAuthError('Enter a valid phone number without spaces (7–15 digits).');
      return;
    }

    const fullPhone = `${dialCode}${cleanedDigits}`;
    setSendingOtp(true);
    try {
      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaVerifierRef.current = null;
      }

      if (!recaptchaContainerRef.current) {
        throw new Error('Verification container is not ready. Please try again.');
      }

      // Mount into a fresh child node so repeated OTP attempts never hit "reCAPTCHA has already been rendered"
      recaptchaContainerRef.current.innerHTML = '';
      const freshMount = document.createElement('div');
      recaptchaContainerRef.current.appendChild(freshMount);

      auth.useDeviceLanguage();
      const verifier = new RecaptchaVerifier(auth, freshMount, {
        size: 'invisible',
      });
      recaptchaVerifierRef.current = verifier;
      await verifier.render();

      const confirm = await signInWithPhoneNumber(auth, fullPhone, verifier);
      setConfirmationResult(confirm);
      setPhoneStatusNote(`6-digit OTP sent to ${fullPhone}`);
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      const msg = error instanceof Error ? error.message : String(error);
      const host = typeof window !== 'undefined' ? window.location.hostname : '';

      if (
        code === 'auth/operation-not-allowed' ||
        code === 'auth/configuration-not-found' ||
        msg.includes('operation-not-allowed') ||
        msg.includes('configuration-not-found')
      ) {
        setPhoneConsoleHelp({ reason: 'disabled', host });
        setAuthError(
          'Firebase Phone sign-in is disabled on this project. Enable Phone in Firebase Console (free Test Phone Numbers work without billing; live SMS requires Blaze).'
        );
      } else if (code === 'auth/billing-not-enabled' || msg.includes('billing-not-enabled')) {
        setPhoneConsoleHelp({ reason: 'billing', host });
        setAuthError(
          'Live SMS requires Blaze billing in Firebase Console. For free testing on Starter Tier, add your number under Phone numbers for testing in Firebase Console.'
        );
      } else if (
        code === 'auth/unauthorized-domain' ||
        code === 'auth/captcha-check-failed' ||
        code === 'auth/invalid-app-credential' ||
        msg.includes('unauthorized-domain') ||
        msg.includes('captcha-check-failed') ||
        msg.includes('invalid-app-credential')
      ) {
        setPhoneConsoleHelp({ reason: 'domain', host });
        setAuthError(
          `Add "${host || 'this domain'}" to Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (code === 'auth/too-many-requests' || msg.includes('too-many-requests')) {
        setAuthError('Too many SMS attempts. Please wait a bit before retrying.');
      } else if (code === 'auth/invalid-phone-number' || msg.includes('invalid-phone-number')) {
        setAuthError('Please check your country code and mobile number format.');
      } else {
        setAuthError(msg);
      }

      if (recaptchaVerifierRef.current) {
        try {
          recaptchaVerifierRef.current.clear();
        } catch {
          // ignore
        }
        recaptchaVerifierRef.current = null;
      }
      if (recaptchaContainerRef.current) {
        recaptchaContainerRef.current.innerHTML = '';
      }
    } finally {
      setSendingOtp(false);
    }
  };

  const handleVerifyPhoneOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmationResult) return;
    const code = otpCode.trim();
    if (code.length < 4) {
      setAuthError('Enter the 6-digit verification code sent to your phone.');
      return;
    }

    setAuthError(null);
    setVerifyingOtp(true);
    try {
      const cred = await confirmationResult.confirm(code);
      if (cred.user) {
        await syncUserProfile({
          uid: cred.user.uid,
          displayName: cred.user.displayName,
          email: cred.user.email,
          photoURL: cred.user.photoURL,
          phoneNumber: cred.user.phoneNumber,
        });
      }
      onComplete();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      if (msg.includes('invalid-verification-code')) {
        setAuthError('Incorrect OTP code. Please check the code and try again.');
      } else if (msg.includes('code-expired')) {
        setAuthError('OTP expired. Tap Resend OTP to get a fresh code.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setVerifyingOtp(false);
    }
  };

  // STAGE 1: WHITE ANIMATED MEEi SPLASH (NO INTRO VIDEO)
  if (stage === 'splash') {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Enter MEEi"
        onClick={advanceAfterSplash}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') advanceAfterSplash();
        }}
        className="fixed inset-0 z-[100] bg-white text-stone-950 flex flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] select-none cursor-pointer overflow-hidden"
      >
        <div className="relative flex flex-col items-center justify-center">
          {/* Warm champagne aura halo + crisp orbital ring on pure white canvas */}
          <div
            aria-hidden="true"
            className="meei-splash-halo absolute w-64 h-64 rounded-full pointer-events-none"
            style={{
              background:
                'radial-gradient(circle, rgba(212, 175, 55, 0.16) 0%, rgba(246, 211, 101, 0.06) 48%, rgba(255, 255, 255, 0) 72%)',
            }}
          />
          <div
            aria-hidden="true"
            className="meei-splash-orbit absolute w-48 h-48 rounded-full border border-amber-500/30 pointer-events-none"
            style={{
              borderTopColor: '#B47B1B',
              borderRightColor: 'rgba(180, 123, 27, 0.15)',
            }}
          />

          <h1 className="meei-splash-brand relative z-10 font-serif text-7xl sm:text-8xl font-bold tracking-tight text-stone-950">
            MEEi
          </h1>

          <div
            aria-hidden="true"
            className="meei-splash-line relative z-10 mt-3 h-[2px] w-20 rounded-full bg-gradient-to-r from-amber-700/20 via-amber-600 to-amber-700/20"
          />

          <p className="meei-splash-tagline relative z-10 mt-3 text-xs sm:text-sm font-semibold tracking-[0.26em] uppercase text-stone-500">
            Social Live Fun
          </p>
        </div>
      </div>
    );
  }

  // STAGE 2: ADMIN-CONTROLLED 9:16 OPENING VIDEO OR POSTER (ONLY IF SET & ACTIVE BY MAIN ADMIN)
  if (stage === 'opening_media' && hasActiveOpeningMedia && activeOpeningAd) {
    const isPhotoOpeningAd = activeOpeningAd.mediaKind === 'photo';
    const canSkip = skipSecondsLeft === 0;
    const isWebsiteDest =
      activeOpeningAd.destinationType === 'website' &&
      isValidHttpsUrl(activeOpeningAd.targetWebsiteUrl || '');

    return (
      <div className="fixed inset-0 z-[100] bg-stone-950 flex items-center justify-center overflow-hidden">
        {/* Centered 9:16 Portrait Stage (edge-to-edge on mobile, crisp 9:16 poster/video frame on wider screens) */}
        <div className="relative w-full h-full sm:h-[min(92dvh,820px)] sm:w-auto sm:aspect-[9/16] sm:rounded-[32px] overflow-hidden bg-black shadow-2xl sm:border sm:border-white/15">
          <div
            role="button"
            tabIndex={0}
            aria-label={isWebsiteDest ? 'Visit featured website' : 'Open featured link'}
            onClick={handleTapActiveOpeningMedia}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') handleTapActiveOpeningMedia();
            }}
            className="relative w-full h-full overflow-hidden cursor-pointer"
          >
            {isPhotoOpeningAd ? (
              <img
                src={adMediaUrl}
                alt={activeOpeningAd.title || 'MEEi Opening Poster'}
                onError={goToLoginStage}
                className="w-full h-full object-cover object-center block"
              />
            ) : (
              <video
                key={adMediaUrl}
                ref={videoRef}
                src={adMediaUrl}
                autoPlay
                muted={muted}
                playsInline
                preload="auto"
                disablePictureInPicture
                onEnded={goToLoginStage}
                onError={goToLoginStage}
                className="meei-splash-video w-full h-full object-cover object-center block"
              />
            )}
          </div>

          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-black/45 pointer-events-none" />

          {/* Top Info & Skip Control */}
          <div
            className="absolute inset-x-4 flex items-center justify-between gap-3"
            style={{ top: 'max(1.25rem, calc(0.75rem + env(safe-area-inset-top)))' }}
          >
            <button
              type="button"
              onClick={handleTapActiveOpeningMedia}
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/60 backdrop-blur-md border border-[#f5d680]/45 text-white text-[11px] font-bold max-w-[66%] cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#f5d680] shrink-0" />
              <span className="truncate">
                {activeOpeningAd.title} (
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
              className={`min-h-[40px] px-4 rounded-full text-xs font-extrabold inline-flex items-center gap-1.5 shadow-lg transition-all ${
                canSkip
                  ? 'bg-white text-stone-950 hover:bg-stone-100 cursor-pointer'
                  : 'bg-black/65 backdrop-blur-md border border-white/25 text-white/80 cursor-not-allowed'
              }`}
            >
              <span>{canSkip ? 'Skip' : `Skip in ${skipSecondsLeft}s`}</span>
              {canSkip && <ArrowRight className="w-3.5 h-3.5" />}
            </button>
          </div>

          {/* Bottom Action & Sound Bar */}
          <div
            className="absolute inset-x-4 flex items-center justify-between gap-3"
            style={{ bottom: 'max(1.5rem, calc(0.75rem + env(safe-area-inset-bottom)))' }}
          >
            {!isPhotoOpeningAd ? (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setMuted((prev) => !prev);
                }}
                aria-label={muted ? 'Unmute video' : 'Mute video'}
                className="min-w-[44px] min-h-[44px] px-3.5 rounded-full bg-black/55 backdrop-blur-md border border-white/20 text-white flex items-center justify-center gap-2 text-xs font-medium hover:bg-black/75 transition-colors cursor-pointer"
              >
                {muted ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
                <span>{muted ? 'Sound off' : 'Sound on'}</span>
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-semibold text-white/85">
                9:16 Opening Poster
              </span>
            )}

            <button
              type="button"
              onClick={handleTapActiveOpeningMedia}
              className="min-h-[44px] px-4 rounded-full bg-gradient-to-r from-[#f6d365] to-[#d49635] text-[#221107] font-extrabold text-xs inline-flex items-center gap-1.5 shadow-lg cursor-pointer"
            >
              {isWebsiteDest ? (
                <>
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Visit Link</span>
                </>
              ) : (
                <>
                  <UserCheck className="w-3.5 h-3.5" />
                  <span>Explore</span>
                </>
              )}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {websitePreviewAd && websitePreviewAd.targetWebsiteUrl && (
            <div
              className="absolute inset-0 z-30 bg-black/80 backdrop-blur-sm flex items-center justify-center p-5 pt-[calc(1.25rem+env(safe-area-inset-top))] pb-[calc(1.25rem+env(safe-area-inset-bottom))] overflow-y-auto"
              onClick={() => setWebsitePreviewAd(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full max-w-xs rounded-3xl bg-[#171311] border border-[#E6B84C]/55 p-5 space-y-3.5 text-[#FBF6EF] shadow-2xl"
              >
                <div className="text-[10px] font-extrabold uppercase tracking-wider text-[#FFF0B8]">
                  Featured Link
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
                    <span>Open Website</span>
                  </a>
                  <button
                    type="button"
                    onClick={goToLoginStage}
                    className="w-full py-2 rounded-xl bg-[#241E1A] border border-white/15 text-xs font-bold text-[#D8CFC4] cursor-pointer"
                  >
                    Continue to Login
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  // STAGE 3: SINGLE WHITE LOGIN PAGE
  return (
    <div
      className="meei-login-enter fixed inset-0 z-50 bg-white text-stone-950 flex flex-col items-center justify-between px-5 sm:px-6 overflow-y-auto overscroll-contain"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, calc(0.75rem + env(safe-area-inset-bottom)))',
      }}
    >
      {/* Top quiet utility bar */}
      <div className="w-full max-w-sm shrink-0 flex items-center justify-between min-h-[44px]">
        {phoneMode ? (
          <button
            type="button"
            onClick={() => {
              setPhoneMode(false);
              setConfirmationResult(null);
              setOtpCode('');
              setAuthError(null);
              setPhoneStatusNote(null);
              setPhoneConsoleHelp(null);
            }}
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-xs font-semibold text-stone-600 hover:text-stone-950 hover:bg-stone-100 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Back</span>
          </button>
        ) : (
          <span />
        )}

        <button
          type="button"
          onClick={() => {
            setAuthError(null);
            setStage('splash');
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-xs font-medium text-stone-500 hover:text-stone-950 hover:bg-stone-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>{hasActiveOpeningMedia ? 'Replay opening' : 'Replay splash'}</span>
        </button>
      </div>

      {/* Centered Single Login Identity + CTAs */}
      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto py-4 sm:py-6">
        <h1 className="font-serif text-6xl sm:text-7xl font-bold tracking-tight text-stone-950 select-none">
          MEEi
        </h1>
        <p className="mt-2.5 text-sm sm:text-base font-semibold tracking-[0.22em] uppercase text-stone-500">
          Social Live Fun
        </p>

        <div className="w-full mt-8 sm:mt-11 space-y-3">
          {!phoneMode ? (
            <>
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

              <button
                type="button"
                onClick={() => {
                  setAuthError(null);
                  setPhoneStatusNote(null);
                  setPhoneConsoleHelp(null);
                  setPhoneMode(true);
                }}
                disabled={signingIn}
                className="w-full min-h-[54px] px-6 rounded-full bg-stone-950 text-white shadow-sm hover:bg-stone-800 active:scale-[0.99] transition-all flex items-center justify-center gap-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
              >
                <Phone className="w-4 h-4 shrink-0" />
                <span>Login With Phone</span>
              </button>
            </>
          ) : (
            <div className="w-full text-left rounded-3xl border border-stone-200 bg-stone-50/70 p-4 space-y-3 shadow-sm">
              {!confirmationResult ? (
                <form onSubmit={handleSendPhoneOtp} className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                      Mobile Number
                    </label>
                    <div className="flex gap-2">
                      <select
                        value={dialCode}
                        onChange={(e) => setDialCode(e.target.value)}
                        aria-label="Country dial code"
                        className="min-h-[46px] px-2.5 rounded-2xl bg-white border border-stone-300 text-xs font-semibold text-stone-900 focus:outline-none focus:border-stone-900"
                      >
                        {COUNTRY_CODES.map((c) => (
                          <option key={c.code} value={c.code}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                      <input
                        type="tel"
                        inputMode="numeric"
                        value={phoneDigits}
                        onChange={(e) => setPhoneDigits(e.target.value)}
                        onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                        placeholder="9876543210"
                        className="flex-1 min-w-0 min-h-[46px] px-3.5 rounded-2xl bg-white border border-stone-300 text-sm font-medium text-stone-950 placeholder:text-stone-400 focus:outline-none focus:border-stone-900"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={sendingOtp}
                    className="w-full min-h-[48px] px-5 rounded-full bg-stone-950 text-white text-sm font-semibold hover:bg-stone-800 transition-colors disabled:opacity-60 cursor-pointer"
                  >
                    {sendingOtp ? 'Sending OTP...' : 'Send Verification OTP'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleVerifyPhoneOtp} className="space-y-3">
                  {phoneStatusNote && (
                    <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-2xl px-3 py-2">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>{phoneStatusNote}</span>
                    </div>
                  )}
                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-wider text-stone-500 mb-1.5">
                      Enter 6-Digit OTP
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      onFocus={(e) => e.currentTarget.scrollIntoView({ block: 'center', behavior: 'smooth' })}
                      placeholder="123456"
                      className="w-full min-h-[48px] px-4 rounded-2xl bg-white border border-stone-300 text-center font-mono text-lg tracking-[0.35em] font-bold text-stone-950 placeholder:text-stone-300 focus:outline-none focus:border-stone-900"
                    />
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setConfirmationResult(null);
                        setOtpCode('');
                        setPhoneStatusNote(null);
                      }}
                      className="min-h-[48px] px-4 rounded-full border border-stone-300 bg-white text-xs font-semibold text-stone-700 hover:bg-stone-100 cursor-pointer"
                    >
                      Change
                    </button>
                    <button
                      type="submit"
                      disabled={verifyingOtp}
                      className="flex-1 min-h-[48px] px-5 rounded-full bg-stone-950 text-white text-sm font-semibold hover:bg-stone-800 transition-colors disabled:opacity-60 cursor-pointer"
                    >
                      {verifyingOtp ? 'Verifying...' : 'Verify & Login'}
                    </button>
                  </div>
                </form>
              )}

              <button
                type="button"
                onClick={handleContinueWithGmail}
                disabled={signingIn}
                className="w-full pt-1 text-center text-xs font-semibold text-stone-600 hover:text-stone-950 underline underline-offset-4 cursor-pointer"
              >
                Or Continue With Gmail instead
              </button>
            </div>
          )}

          {/* Invisible Firebase Phone Auth reCAPTCHA mount point */}
          <div ref={recaptchaContainerRef} id="meei-phone-recaptcha" />

          {authError && (
            <p className="text-xs text-rose-600 font-medium px-2 leading-relaxed" role="alert">
              {authError}
            </p>
          )}

          {phoneMode && phoneConsoleHelp && (
            <div className="w-full text-left rounded-2xl border border-amber-200 bg-amber-50/80 p-3.5 space-y-2 text-[11px] text-stone-800">
              <p className="font-bold text-stone-950">
                Firebase Console Phone Setup ({firebaseConfig.projectId})
              </p>
              <ol className="list-decimal pl-4 space-y-1 text-stone-700 leading-relaxed">
                <li>
                  Open <span className="font-semibold">Authentication → Sign-in method</span> and
                  enable <span className="font-semibold">Phone</span>.
                </li>
                <li>
                  For free testing without billing, add a number under{' '}
                  <span className="font-semibold">Phone numbers for testing</span> (live SMS to any
                  number requires Blaze).
                </li>
                {phoneConsoleHelp.host && (
                  <li>
                    Under <span className="font-semibold">Settings → Authorized domains</span>, add{' '}
                    <code className="px-1 py-0.5 rounded bg-white border border-amber-200 text-[10px]">
                      {phoneConsoleHelp.host}
                    </code>
                    .
                  </li>
                )}
              </ol>
              <div className="flex flex-wrap gap-2 pt-1">
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/providers`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-stone-950 text-white text-[10.5px] font-semibold hover:bg-stone-800"
                >
                  <span>Enable Phone Provider</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
                <a
                  href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-white border border-stone-300 text-stone-900 text-[10.5px] font-semibold hover:bg-stone-100"
                >
                  <span>Authorized Domains</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Subtle footer action */}
      <div className="w-full max-w-sm shrink-0 text-center">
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
