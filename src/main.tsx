import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

function mountApp() {
  const rootEl = document.getElementById('root');
  if (!rootEl) return;
  createRoot(rootEl).render(<App />);
  window.setTimeout(() => {
    try {
      registerSW({ immediate: true });
    } catch {
      // Ignore service worker registration errors in restricted preview frames
    }
  }, 1800);
}

const splash = (
  window as unknown as {
    __meeiEarlySplash?: { active?: boolean; ended?: boolean; videoPlaying?: boolean };
  }
).__meeiEarlySplash;

if (!splash || !splash.active || splash.ended || splash.videoPlaying) {
  mountApp();
} else {
  let started = false;
  const startOnce = () => {
    if (started) return;
    started = true;
    window.removeEventListener('meei-early-video-playing', startOnce);
    window.removeEventListener('meei-early-splash-ended', startOnce);
    mountApp();
  };
  window.addEventListener('meei-early-video-playing', startOnce, { once: true });
  window.addEventListener('meei-early-splash-ended', startOnce, { once: true });
  // Ensure React always mounts promptly even if video playback is blocked
  window.setTimeout(startOnce, 900);
}
