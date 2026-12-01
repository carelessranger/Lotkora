// The dealer app. Its own name, bundle id, scheme and Supabase project: nothing shared with Lintel.
// Lotkora (lotkora.com). Brand: navy #111628, teal #2CC4B2 (shield logo, assets/).
import { existsSync, readFileSync } from 'node:fs';

const dev = process.env.APP_VARIANT === 'preview';
// The Expo (EAS) project id, written once by scripts/beta.sh into eas-project.json.
const easFile = new URL('./eas-project.json', import.meta.url);
const easProjectId = existsSync(easFile) ? JSON.parse(readFileSync(easFile, 'utf8')).projectId : undefined;

export default {
  name: dev ? 'Lotkora Dev' : 'Lotkora',
  slug: 'lotkora',
  scheme: dev ? 'lotkora-dev' : 'lotkora',
  version: '0.1.0',
  orientation: 'default',
  icon: './assets/icon.png',
  splash: { image: './assets/splash.png', resizeMode: 'contain', backgroundColor: '#111628' },
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: dev ? 'com.craftedchaoslabs.lotkora.dev' : 'com.craftedchaoslabs.lotkora',
    supportsTablet: true,
    config: { usesNonExemptEncryption: false }, // standard HTTPS only: skips Apple's export-compliance question
    infoPlist: {
      NSCameraUsageDescription: 'Lotkora uses the camera to scan VINs and photograph damage on cars in recon.',
      NSPhotoLibraryUsageDescription: 'Lotkora attaches photos of a car’s damage to its record.',
    },
  },
  android: { package: dev ? 'com.craftedchaoslabs.lotkora.dev' : 'com.craftedchaoslabs.lotkora', permissions: ['CAMERA'], adaptiveIcon: { foregroundImage: './assets/adaptive-icon.png', backgroundColor: '#111628' } },
  plugins: ['expo-router', 'expo-sqlite', ['expo-camera', { cameraPermission: 'Lotkora uses the camera to scan VINs and photograph damage.' }]],
  experiments: { typedRoutes: false },
  // The dealer app's own Supabase project (public URL; the anon key is public too and goes in .env or here).
  extra: { appEnv: dev ? 'preview' : 'production', supabaseUrl: 'https://grocscaostvlzktfwpcy.supabase.co', ...(easProjectId ? { eas: { projectId: easProjectId } } : {}) },
};
