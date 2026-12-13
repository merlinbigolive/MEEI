import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import './index.css';

function mountApp() {
  import('./App.tsx').then(({ default: App }) => {
    createRoot(document.getElementById('root')!).render(<App />);
    window.setTimeout(() => {
      registerSW({ immediate: true });
    }, 1800);
  });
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
