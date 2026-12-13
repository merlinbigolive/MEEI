import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.meei.app',
  appName: 'MEEI',
  webDir: 'dist',
  backgroundColor: '#000000',
  server: {
    androidScheme: 'https',
    hostname: 'ais-pre-74cprwleyf6o63ziwifk7k-975044198666.asia-northeast1.run.app',
  },
  android: {
    backgroundColor: '#000000'
  },
  plugins: {
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 0,
      backgroundColor: '#000000',
      showSpinner: false
    }
  }
};

export default config;
