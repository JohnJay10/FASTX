import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.fastx.racing',
  appName: 'FAST X',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
  },
  android: {
    backgroundColor: '#07090e',
    allowMixedContent: false,
  },
};

export default config;
