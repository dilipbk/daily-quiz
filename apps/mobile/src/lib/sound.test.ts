import { beforeEach, describe, expect, it, jest } from '@jest/globals';

const mockModes: { resolve: () => void; reject: (error: Error) => void }[] = [];
const mockPlay = jest.fn();
jest.mock('expo-audio', () => ({
  setAudioModeAsync: () =>
    new Promise<void>((resolve, reject) => {
      mockModes.push({ resolve, reject });
    }),
  createAudioPlayer: () => ({ play: mockPlay, seekTo: () => Promise.resolve() }),
}));

const settle = () => new Promise((resolve) => setImmediate(resolve));
let sound: typeof import('./sound').sound;

beforeEach(() => {
  mockModes.length = 0;
  mockPlay.mockClear();
  jest.isolateModules(() => {
    ({ sound } = jest.requireActual<typeof import('./sound')>('./sound'));
  });
});

describe('sound (§12.7)', () => {
  it('plays the first sound only once the audio mode mixes it with other audio', async () => {
    sound.countdown();
    await settle();
    expect(mockModes).toHaveLength(1);
    expect(mockPlay).not.toHaveBeenCalled();
    mockModes[0]?.resolve();
    await settle();
    expect(mockPlay).toHaveBeenCalledTimes(1);
  });

  it('sets a failed audio mode again, and plays nothing until it holds', async () => {
    mockModes[0]?.reject(new Error('busy'));
    sound.tick();
    await settle();
    expect(mockModes).toHaveLength(2);
    expect(mockPlay).not.toHaveBeenCalled();
    mockModes[1]?.resolve();
    await settle();
    expect(mockPlay).toHaveBeenCalledTimes(1);
  });
});
