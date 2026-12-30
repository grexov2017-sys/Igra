import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = { appId: 'com.blacktide.ops', appName: 'Black Tide: Extraction', webDir: 'dist', server: { androidScheme: 'https' }, android: { allowMixedContent: false } };
export default config;