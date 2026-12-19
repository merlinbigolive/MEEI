import React, { useCallback, useEffect, useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { RotateCcw } from 'lucide-react';
import { auth, facebookProvider, googleProvider, syncUserProfile } from '../firebase';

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
  }
}

interface OpeningSplashLoginProps {
  onComplete: () => void;
  initialStage?: 'splash' | 'login';
}

export const OpeningSplashLogin: React.FC<OpeningSplashLoginProps> = ({
  onComplete,
  initialStage = 'splash',
}) => {
  const [stage, setStage] = useState<'splash' | 'login'>(
    initialStage === 'login' ? 'login' : 'splash'
  );
  const [signingInGmail, setSigningInGmail] = useState(false);
  const [signingInFacebook, setSigningInFacebook] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const hideNativeSplash = useCallback(() => {
    try {
      const cap = typeof window !== 'undefined' ? window.Capacitor : undefined;
      if (cap?.isNativePlatform?.()) {
        cap.Plugins?.SplashScreen?.hide?.({ fadeOutDuration: 0 })?.catch?.(() => {});
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    hideNativeSplash();
  }, [hideNativeSplash]);

  const goToLogin = useCallback(() => {
    setStage('login');
  }, []);

  // Auto-advance splash quickly
  useEffect(() => {
    if (stage !== 'splash') return;
    const timer = window.setTimeout(() => {
      goToLogin();
    }, 650);
    return () => window.clearTimeout(timer);
  }, [stage, goToLogin]);

  const handleContinueWithGmail = async () => {
    setSigningInGmail(true);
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
        setAuthError('Sign-in was canceled. Tap Login With Gmail to try again.');
      } else if (message.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain (${host || 'preview'}) is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (message.includes('popup-blocked')) {
        setAuthError('Pop-up was blocked by browser. Allow pop-ups and tap Login With Gmail again.');
      } else {
        setAuthError(message);
      }
    } finally {
      setSigningInGmail(false);
    }
  };

  const handleContinueWithFacebook = async () => {
    setSigningInFacebook(true);
    setAuthError(null);
    try {
      const result = await signInWithPopup(auth, facebookProvider);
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
        error instanceof Error ? error.message : 'Unable to sign in with Facebook.';
      if (message.includes('popup-closed-by-user')) {
        setAuthError('Sign-in was canceled. Tap Login With Facebook to try again.');
      } else if (message.includes('unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : '';
        setAuthError(
          `Domain (${host || 'preview'}) is not authorized yet in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (message.includes('popup-blocked')) {
        setAuthError('Pop-up was blocked by browser. Allow pop-ups and tap Login With Facebook again.');
      } else {
        setAuthError(message);
      }
    } finally {
      setSigningInFacebook(false);
    }
  };

  if (stage === 'splash') {
    return (
      <div
        role="button"
        tabIndex={0}
        aria-label="Enter MEEi"
        onClick={goToLogin}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') goToLogin();
        }}
        className="fixed inset-0 z-[100] bg-white text-stone-950 flex flex-col items-center justify-center px-6 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)] select-none cursor-pointer overflow-hidden"
      >
        <div className="relative flex flex-col items-center justify-center">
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

  return (
    <div
      className="meei-login-enter fixed inset-0 z-50 bg-white text-stone-950 flex flex-col items-center justify-between px-5 sm:px-6 overflow-y-auto overscroll-contain"
      style={{
        paddingTop: 'max(1rem, env(safe-area-inset-top))',
        paddingBottom: 'max(1.25rem, calc(0.75rem + env(safe-area-inset-bottom)))',
      }}
    >
      <div className="w-full max-w-sm shrink-0 flex items-center justify-end min-h-[44px]">
        <button
          type="button"
          onClick={() => {
            setAuthError(null);
            setStage('splash');
          }}
          className="inline-flex items-center gap-1.5 min-h-[44px] px-3 rounded-full text-xs font-medium text-stone-500 hover:text-stone-950 hover:bg-stone-100 transition-colors cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          <span>Replay splash</span>
        </button>
      </div>

      <div className="w-full max-w-sm flex flex-col items-center text-center my-auto py-4 sm:py-6">
        <h1 className="font-serif text-6xl sm:text-7xl font-bold tracking-tight text-stone-950 select-none">
          MEEi
        </h1>
        <p className="mt-2.5 text-sm sm:text-base font-semibold tracking-[0.22em] uppercase text-stone-500">
          Social Live Fun
        </p>

        <div className="w-full mt-8 sm:mt-11 space-y-3.5">
          <button
            type="button"
            onClick={handleContinueWithGmail}
            disabled={signingInGmail || signingInFacebook}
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
            <span>{signingInGmail ? 'Signing in...' : 'Login With Gmail'}</span>
          </button>

          <button
            type="button"
            onClick={handleContinueWithFacebook}
            disabled={signingInGmail || signingInFacebook}
            className="w-full min-h-[54px] px-6 rounded-full bg-[#1877F2] text-white shadow-sm hover:bg-[#166fe5] active:scale-[0.99] transition-all flex items-center justify-center gap-3 text-sm font-semibold disabled:opacity-60 cursor-pointer"
          >
            <svg className="w-5 h-5 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
            </svg>
            <span>{signingInFacebook ? 'Signing in...' : 'Login With Facebook'}</span>
          </button>

          {authError && (
            <p className="text-xs text-rose-600 font-medium px-2 pt-2 leading-relaxed" role="alert">
              {authError}
            </p>
          )}
        </div>
      </div>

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
