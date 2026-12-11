import React, { useEffect, useRef, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { RotateCcw } from 'lucide-react';
import { SplashScreen } from '@capacitor/splash-screen';
import { auth, googleProvider, OpeningAdRecord, syncUserProfile } from '../firebase';

interface OpeningSplashLoginProps {
  onComplete: () => void;
  initialStage?: 'video' | 'login';
  approvedOpeningAds?: OpeningAdRecord[];
  onOpenAdPublisherProfile?: (ad: OpeningAdRecord) => void;
}

const LOCAL_INTRO_VIDEO_SRC = '/intro.mp4';

export const OpeningSplashLogin: React.FC<OpeningSplashLoginProps> = ({
  onComplete,
  initialStage = 'video',
}) => {
  const [stage, setStage] = useState<'video' | 'login'>(initialStage);
  const [signingIn, setSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    setStage(initialStage);
  }, [initialStage]);

  useEffect(() => {
    const splash = document.getElementById('mee-intro-splash');
    const videoEl = document.getElementById('mee-intro-video') as HTMLVideoElement | null;
    if (!splash || !videoEl) return;

    if (stage !== 'video') {
      splash.style.display = 'none';
      return;
    }

    splash.style.display = 'flex';
    videoRef.current = videoEl;
    // Start muted so Android WebView can begin autoplay without waiting for audio permission.
    videoEl.muted = true;
    videoEl.volume = 1;

    const hideNativeSplash = () => {
      void SplashScreen.hide().catch(() => {});
    };
    const handlePlaying = () => {
      videoEl.muted = false;
      hideNativeSplash();
    };
    const handleEnded = () => {
      splash.style.display = 'none';
      setStage('login');
    };
    const handleError = () => {
      hideNativeSplash();
      splash.style.display = 'none';
      setStage('login');
    };

    videoEl.addEventListener('playing', handlePlaying);
    videoEl.addEventListener('ended', handleEnded);
    videoEl.addEventListener('error', handleError);

    // Static HTML starts loading and playing the video before React mounts.
    if (!videoEl.paused && !videoEl.ended) {
      videoEl.muted = false;
      hideNativeSplash();
    } else {
      void videoEl.play().then(() => {
        videoEl.muted = false;
        hideNativeSplash();
      }).catch(() => {});
    }

    return () => {
      videoEl.removeEventListener('playing', handlePlaying);
      videoEl.removeEventListener('ended', handleEnded);
      videoEl.removeEventListener('error', handleError);
    };
  }, [stage]);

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
    // The video is rendered in index.html so it can start before React loads.
    return null;
  }

  return (
    <div className="fixed inset-0 z-50 w-screen h-dvh bg-white text-stone-950 flex flex-col items-center justify-between px-6 py-10 pt-safe pb-safe overflow-y-auto">
      <div className="w-full max-w-sm flex justify-end">
        <button
          type="button"
          onClick={() => setStage('video')}
          className="inline-flex items-center gap-1.5 min-h-[40px] px-3 rounded-full text-xs font-medium text-stone-500 hover:text-stone-900 hover:bg-stone-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Replay intro</span>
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
        
