// shortcut: placeholder tones for DS-03's sound tokens, until the UI designer supplies real ones.
// Writes 16-bit mono WAVs, each under 400 ms with a soft edge and the same peak (spec §12.7).
// Run: node scripts/make-sounds.mjs
import { Buffer } from 'node:buffer';
import { URL } from 'node:url';
import { writeFileSync } from 'node:fs';

const rate = 22_050;
const peak = 0.4;

/** Notes as [frequency in Hz, length in ms], played one after another. */
const sounds = {
  countdown: [[660, 120]],
  tick: [[1000, 45]],
  correct: [
    [660, 90],
    [990, 140],
  ],
  wrong: [
    [300, 90],
    [220, 140],
  ],
};

for (const [name, notes] of Object.entries(sounds)) {
  const samples = notes.flatMap(([hz, ms]) => {
    const count = Math.round((rate * ms) / 1000);
    const edge = Math.min(count / 4, rate * 0.008);
    return Array.from({ length: count }, (_, i) => {
      const envelope = Math.min(1, i / edge, (count - i) / edge);
      return Math.sin((2 * Math.PI * hz * i) / rate) * envelope * peak;
    });
  });
  const data = Buffer.alloc(44 + samples.length * 2);
  data.write('RIFF', 0);
  data.writeUInt32LE(36 + samples.length * 2, 4);
  data.write('WAVEfmt ', 8);
  data.writeUInt32LE(16, 16);
  data.writeUInt16LE(1, 20);
  data.writeUInt16LE(1, 22);
  data.writeUInt32LE(rate, 24);
  data.writeUInt32LE(rate * 2, 28);
  data.writeUInt16LE(2, 32);
  data.writeUInt16LE(16, 34);
  data.write('data', 36);
  data.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((sample, i) => data.writeInt16LE(Math.round(sample * 32_767), 44 + i * 2));
  writeFileSync(new URL(`../assets/sounds/${name}.wav`, import.meta.url), data);
}
