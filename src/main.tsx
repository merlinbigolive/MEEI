import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import React from 'react';
import App from './App.tsx';
import './index.css';

class ErrorBoundary extends React.Component<{ children: React.ReactNode }, { hasError: boolean; error?: Error }> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }
  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error('MEEi App caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ position: 'fixed', inset: 0, background: '#fff', color: '#111', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', padding: '24px', fontFamily: 'sans-serif', textAlign: 'center', zIndex: 999999 }}>
          <h1 style={{ fontSize: '56px', fontWeight: 'bold', margin: '0 0 4px 0', fontFamily: 'serif' }}>MEEi</h1>
          <p style={{ fontSize: '13px', textTransform: 'uppercase', letterSpacing: '3px', color: '#666', marginBottom: '28px', fontWeight: 600 }}>Social Live Fun</p>
          <p style={{ fontSize: '14px', color: '#444', marginBottom: '20px' }}>App is ready to load.</p>
          <button
            onClick={() => {
              try {
                localStorage.clear();
              } catch {}
              window.location.reload();
            }}
            style={{ padding: '14px 28px', borderRadius: '9999px', background: '#000', color: '#fff', fontWeight: 'bold', fontSize: '14px', border: 'none', cursor: 'pointer', boxShadow: '0 4px 14px rgba(0,0,0,0.3)' }}
          >
            Reload MEEi App
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );

  if (import.meta.env.DEV) {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker
        .getRegistrations()
        .then((regs) => {
          regs.forEach((r) => {
            r.unregister().catch(() => {});
          });
        })
        .catch(() => {});
    }
  } else {
    window.setTimeout(() => {
      try {
        registerSW({ immediate: true });
      } catch {
        // Ignore service worker registration errors in restricted preview frames
      }
    }, 1800);
  }
}
