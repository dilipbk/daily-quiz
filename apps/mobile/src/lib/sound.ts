import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

import correct from '../../assets/sounds/correct.wav';
import countdown from '../../assets/sounds/countdown.wav';
import tick from '../../assets/sounds/tick.wav';
import wrong from '../../assets/sounds/wrong.wav';

// shortcut: placeholder tone, replace with the UI designer's sound. Sound stays on until Settings can turn it off.
const sources = { countdown, tick, correct, wrong };

export type SoundName = keyof typeof sources;

const players = new Map<SoundName, AudioPlayer>();
// Under the player's music, never in place of it; the iOS silent switch silences it (§12.7).
const setMode = () =>
  setAudioModeAsync({ interruptionMode: 'mixWithOthers', playsInSilentMode: false }).then(
    () => true,
    () => false,
  );
let mode = setMode();

function play(name: SoundName) {
  // A sound waits for the mode, so it never stops other audio; a failed mode is set again.
  mode = mode.then((set) => set || setMode());
  void mode.then((set) => {
    if (!set) return;
    try {
      let player = players.get(name);
      if (!player) {
        player = createAudioPlayer(sources[name]);
        players.set(name, player);
      }
      void player.seekTo(0).catch(() => undefined);
      player.play();
    } catch {
      // A device that can't play a sound loses nothing: each one is paired with a visible change (A11Y-13).
    }
  });
}

/** DS-03's sound tokens that the session plays. */
export const sound = {
  countdown: () => {
    play('countdown');
  },
  tick: () => {
    play('tick');
  },
  correct: () => {
    play('correct');
  },
  wrong: () => {
    play('wrong');
  },
};
