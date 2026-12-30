const path = require('node:path');
const { getDefaultConfig } = require('expo/metro-config');

const projectRoot = __dirname;
const sharedRoot = path.resolve(projectRoot, '../shared');
const config = getDefaultConfig(projectRoot);

// The game itself lives beside the app; Metro has to be told to look there.
config.watchFolders = [sharedRoot];
config.resolver.nodeModulesPaths = [path.resolve(projectRoot, 'node_modules')];
config.resolver.unstable_enableSymlinks = true;
// The 3D pages travel with the app as plain files.
config.resolver.assetExts = [...config.resolver.assetExts, 'html', 'bin'];

// Ads and store purchases exist only on phones; in the browser they are an empty box.
const PHONE_ONLY = ['react-native-google-mobile-ads', 'react-native-iap', 'react-native-webview'];
config.resolver.resolveRequest = (context, name, platform) =>
  platform === 'web' && PHONE_ONLY.includes(name) ? { type: 'empty' } : context.resolveRequest(context, name, platform);

module.exports = config;
