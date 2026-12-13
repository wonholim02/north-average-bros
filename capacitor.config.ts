import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'edu.gatech.northavebros',
  appName: 'North Ave Bros',
  webDir: 'dist',
  backgroundColor: '#00152e',
  ios: {
    contentInset: 'automatic',
    backgroundColor: '#00152e',
    allowsLinkPreview: false,
    scrollEnabled: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
