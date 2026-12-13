// speech-rule-engine 4 ships no types for its main entry; these are the three calls render-math makes.
declare module 'speech-rule-engine' {
  const sre: {
    setupEngine(options: { locale: string; domain: string }): Promise<unknown>;
    engineReady(): Promise<unknown>;
    toSpeech(mathml: string): string;
  };
  export default sre;
}
