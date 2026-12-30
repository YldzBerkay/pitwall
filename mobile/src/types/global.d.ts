// react-native-iap's source refers to the bare `global`; React Native provides it at runtime.
declare const global: typeof globalThis;
declare module '*.html' { const id: number; export default id; }
declare module '*.webp' { const id: number; export default id; }
