import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'ai.vantaaether.browser',
  appName: 'Vanta-Aether',
  webDir: 'dist',
  backgroundColor: '#040407',
  android: {
    backgroundColor: '#040407',
    allowMixedContent: false,
  },
  server: {
    androidScheme: 'https',
  },
};

export default config;
