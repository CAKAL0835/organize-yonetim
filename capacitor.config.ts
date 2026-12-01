import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.organizeticaret.yonetim',
  appName: 'Organize Yönetim',
  webDir: 'dist',
  backgroundColor: '#0a0c12',
  server: { androidScheme: 'https' },
  android: { adjustMarginsForEdgeToEdge: 'force', backgroundColor: '#0a0c12' }
};

export default config;
