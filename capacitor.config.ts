import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.meei.app',
  appName: 'MEEI',
  webDir: 'dist',
  plugins: {
    SplashScreen: {
      launchAutoHide: true,
      launchShowDuration: 7000,
      backgroundColor: '#000000',
      showSpinner: false
    }
  }
};

export default config;
