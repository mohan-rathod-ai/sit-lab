import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.classflow.student',
  appName: 'ClassFlow AI',
  webDir: 'out',
  server: {
    // For development: allow live reload over local network
    // Remove or comment out for production APK
    // androidScheme: 'https'
  },
  android: {
    buildOptions: {
      keystorePath: undefined,
      keystoreAlias: undefined,
    },
  },
};

export default config;
