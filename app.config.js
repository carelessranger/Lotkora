// The dealer app. Its own name, bundle id, scheme and Supabase project: nothing shared with Lintel.
// Lotkora (lotkora.com). Icon still a placeholder.
const dev = process.env.APP_VARIANT === 'preview';

export default {
  name: dev ? 'Lotkora Dev' : 'Lotkora',
  slug: 'lotkora',
  scheme: dev ? 'lotkora-dev' : 'lotkora',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: dev ? 'com.craftedchaoslabs.lotkora.dev' : 'com.craftedchaoslabs.lotkora',
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: 'Lotkora uses the camera to scan VINs and photograph damage on cars in recon.',
      NSPhotoLibraryUsageDescription: 'Lotkora attaches photos of a car’s damage to its record.',
    },
  },
  android: { package: dev ? 'com.craftedchaoslabs.lotkora.dev' : 'com.craftedchaoslabs.lotkora', permissions: ['CAMERA'] },
  plugins: ['expo-router', 'expo-sqlite', ['expo-camera', { cameraPermission: 'Lotkora uses the camera to scan VINs and photograph damage.' }]],
  experiments: { typedRoutes: false },
  // The dealer app's own Supabase project (public URL; the anon key is public too and goes in .env or here).
  extra: { appEnv: dev ? 'preview' : 'production', supabaseUrl: 'https://grocscaostvlzktfwpcy.supabase.co' },
};
