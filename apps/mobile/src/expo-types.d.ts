// Expo's ambient types (asset imports, process.env.EXPO_PUBLIC_*). `expo start` writes the
// same reference into the git-ignored expo-env.d.ts; this copy keeps `tsc` working in CI.
/// <reference types="expo/types" />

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

// A sound import is an asset too, which `createAudioPlayer` accepts.
declare module '*.wav' {
  const source: number;
  export default source;
}
