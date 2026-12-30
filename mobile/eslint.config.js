// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'ios/*', 'src/scene/assets.ts'],
  },
  {
    rules: {
      // Reanimated's shared values are written on purpose, and a form that starts
      // from the server's answer has to be filled when that answer arrives.
      'react-hooks/immutability': 'off',
      'react-hooks/set-state-in-effect': 'off',
    },
  },
]);
