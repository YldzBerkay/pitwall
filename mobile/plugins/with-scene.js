/**
 * iOS closes an app built with the iOS 27 SDK at launch unless it uses the scene-based life cycle.
 * Expo 57 already carries the class for it (`ExpoAppSceneDelegate`), its project template does not use it yet; SDK 58 does.
 * Remove this file, and its line in app.json, with the move to SDK 58.
 */
const { withAppDelegate, withInfoPlist } = require('expo/config-plugins');

const WINDOW = /#if os\(iOS\) \|\| os\(tvOS\)\n\s*window = UIWindow\(frame: UIScreen\.main\.bounds\)\n\s*factory\.startReactNative\([\s\S]*?\)\n#endif\n/;
const SCENE = `
// The window belongs to the scene: it is made here, and React Native starts in it.
class SceneDelegate: ExpoAppSceneDelegate {}
`;

/** The app delegate's source, with its window handed over to a scene delegate. Safe to run twice. */
function adopt(source) {
  if (source.includes('ExpoAppSceneDelegate')) return source;
  const next = source.replace('class AppDelegate: ExpoAppDelegate {', 'class AppDelegate: ExpoAppDelegate, ExpoReactNativeFactoryProvider {').replace(WINDOW, '');
  if (!next.includes('ExpoReactNativeFactoryProvider') || next.includes('UIScreen.main.bounds')) throw new Error('with-scene: AppDelegate.swift is not the one this plugin knows. Has Expo been upgraded? Then the plugin may no longer be needed.');
  return `${next.trimEnd()}\n${SCENE}`;
}

const MANIFEST = {
  UIApplicationSupportsMultipleScenes: false,
  UISceneConfigurations: { UIWindowSceneSessionRoleApplication: [{ UISceneConfigurationName: 'Default Configuration', UISceneDelegateClassName: '$(PRODUCT_MODULE_NAME).SceneDelegate' }] },
};

module.exports = (config) =>
  withInfoPlist(withAppDelegate(config, (c) => {
    c.modResults.contents = adopt(c.modResults.contents);
    return c;
  }), (c) => {
    c.modResults.UIApplicationSceneManifest = MANIFEST;
    return c;
  });
module.exports.adopt = adopt;
module.exports.MANIFEST = MANIFEST;
