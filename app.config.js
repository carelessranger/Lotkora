// The dealer app. Its own name, bundle id, scheme and Supabase project: nothing shared with Lintel.
// Name and icon are placeholders until the brand is picked.
const dev = process.env.APP_VARIANT === 'preview';

export default {
  name: dev ? 'Recon Dev' : 'Recon',
  slug: 'dealer-recon',
  scheme: dev ? 'recon-dev' : 'recon',
  version: '0.1.0',
  orientation: 'default',
  userInterfaceStyle: 'automatic',
  ios: {
    bundleIdentifier: dev ? 'com.craftedchaoslabs.recon.dev' : 'com.craftedchaoslabs.recon',
    supportsTablet: true,
    infoPlist: {
      NSCameraUsageDescription: 'Recon uses the camera to scan VINs and photograph damage on cars in recon.',
      NSPhotoLibraryUsageDescription: 'Recon attaches photos of a car’s damage to its record.',
    },
  },
  android: { package: dev ? 'com.craftedchaoslabs.recon.dev' : 'com.craftedchaoslabs.recon', permissions: ['CAMERA'] },
  plugins: ['expo-router', 'expo-sqlite', ['expo-camera', { cameraPermission: 'Recon uses the camera to scan VINs and photograph damage.' }]],
  experiments: { typedRoutes: false },
  // The dealer app's own Supabase project (public URL; the anon key is public too and goes in .env or here).
  extra: { appEnv: dev ? 'preview' : 'production', supabaseUrl: 'https://grocscaostvlzktfwpcy.supabase.co' },
};
