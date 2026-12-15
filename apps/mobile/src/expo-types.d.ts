// Expo's ambient types (asset imports, process.env.EXPO_PUBLIC_*). `expo start` writes the
// same reference into the git-ignored expo-env.d.ts; this copy keeps `tsc` working in CI.
/// <reference types="expo/types" />

// Expo Router's jest typings must load before the Testing Library's, or `expect` loses the
// latter's matchers. tsconfig.json lists this file first for that reason.
/// <reference types="expo-router/testing-library" />

// Metro resolves an image import to a registered asset, which image components accept as a source.
declare module '*.png' {
  const source: number;
  export default source;
}

// A font import is an asset too, which `useFonts` accepts.
declare module '*.ttf' {
  const source: number;
  export default source;
}
