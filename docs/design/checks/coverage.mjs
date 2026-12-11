// PM finding 4 and L10N-08: script coverage, read from the font files themselves.
// Reads each font's cmap, GSUB feature list and name table. No dependencies.
// Run: node coverage.mjs <font.ttf> [<font.ttf> ...]   (output saved as coverage.txt)
// The files are the ones Google Fonts serves; they are not kept in the repository.
/* global process */
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';

const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const chars = (s) => [...s].map((c) => c.codePointAt(0));
const SETS = {
  'Basic Latin': range(0x20, 0x7e),
  'Latin-1 letters': [...range(0xc0, 0xd6), ...range(0xd8, 0xf6), ...range(0xf8, 0xff)],
  'Latin Extended-A': range(0x100, 0x17f),
  Vietnamese: chars('ĂăĐđƠơƯưẠạẢảẤấẦầẨẩẪẫẬậẮắẰằẲẳẴẵẶặẸẹẺẻẼẽẾếỀềỂểỄễỆệỈỉỊịỌọỎỏỐốỒồỔổỖỗỘộỚớỜờỞởỠỡỢợỤụỦủỨứỪừỬửỮữỰựỲỳỴỵỶỷỸỹ'),
  'Greek letters': [...range(0x391, 0x3a1), ...range(0x3a3, 0x3a9), ...range(0x3b1, 0x3c9)],
  'Cyrillic (Russian)': [...range(0x410, 0x44f), 0x401, 0x451],
  Devanagari: [...range(0x904, 0x939), ...range(0x93e, 0x94d), ...range(0x966, 0x96f)],
  Arabic: [...range(0x621, 0x63a), ...range(0x641, 0x64a), ...range(0x660, 0x669)],
  'CJK (sample of 20)': chars('的一是不了人我在有他这中大来上国个到说们'),
  'Kana (sample)': chars('あいうえおアイウエオ'),
  'Hangul (sample)': chars('가나다라마바사아자차'),
  // Symbols that English-language Science and Math questions need.
  'Science and math symbols': chars('°×÷±−√∞≈≠≤≥πμµΔΩΣαβγθλ²³½¼¾′″‰→←↑↓'),
  'Subscript and superscript digits': [...range(0x2080, 0x2089), 0x2070, ...range(0x2074, 0x2079)],
  'Currency and punctuation': chars('€£¥₹¢…–—‘’“”•·'),
};

const parse = (file) => {
  const buf = fs.readFileSync(file);
  const numTables = buf.readUInt16BE(4);
  const tables = {};
  for (let i = 0; i < numTables; i += 1) {
    const o = 12 + i * 16;
    tables[buf.toString('latin1', o, o + 4)] = { offset: buf.readUInt32BE(o + 8), length: buf.readUInt32BE(o + 12) };
  }
  const cps = new Set();
  const cmap = tables.cmap.offset;
  const n = buf.readUInt16BE(cmap + 2);
  for (let i = 0; i < n; i += 1) {
    const sub = cmap + buf.readUInt32BE(cmap + 4 + i * 8 + 4);
    const format = buf.readUInt16BE(sub);
    if (format === 4) {
      const segX2 = buf.readUInt16BE(sub + 6);
      const ends = sub + 14;
      const starts = ends + segX2 + 2;
      const deltas = starts + segX2;
      const offsets = deltas + segX2;
      for (let s = 0; s < segX2; s += 2) {
        const end = buf.readUInt16BE(ends + s);
        const start = buf.readUInt16BE(starts + s);
        const delta = buf.readInt16BE(deltas + s);
        const ro = buf.readUInt16BE(offsets + s);
        for (let c = start; c <= end && c !== 0xffff; c += 1) {
          let gid;
          if (ro === 0) gid = (c + delta) & 0xffff;
          else {
            const g = buf.readUInt16BE(offsets + s + ro + (c - start) * 2);
            gid = g === 0 ? 0 : (g + delta) & 0xffff;
          }
          if (gid !== 0) cps.add(c);
        }
      }
    } else if (format === 12) {
      const groups = buf.readUInt32BE(sub + 12);
      for (let g = 0; g < groups; g += 1) {
        const o = sub + 16 + g * 12;
        const start = buf.readUInt32BE(o);
        const end = buf.readUInt32BE(o + 4);
        for (let c = start; c <= end; c += 1) cps.add(c);
      }
    }
  }
  const features = new Set();
  if (tables.GSUB) {
    const g = tables.GSUB.offset;
    const fl = g + buf.readUInt16BE(g + 6);
    const count = buf.readUInt16BE(fl);
    for (let i = 0; i < count; i += 1) features.add(buf.toString('latin1', fl + 2 + i * 6, fl + 6 + i * 6));
  }
  const names = {};
  const nm = tables.name.offset;
  const nc = buf.readUInt16BE(nm + 2);
  const so = nm + buf.readUInt16BE(nm + 4);
  for (let i = 0; i < nc; i += 1) {
    const o = nm + 6 + i * 12;
    const platform = buf.readUInt16BE(o);
    const id = buf.readUInt16BE(o + 6);
    if (platform === 3 && [1, 5].includes(id) && !names[id]) {
      const raw = buf.subarray(so + buf.readUInt16BE(o + 10), so + buf.readUInt16BE(o + 10) + buf.readUInt16BE(o + 8));
      names[id] = Buffer.from(raw).swap16().toString('utf16le');
    }
  }
  return { cps, features, names, sha: crypto.createHash('sha256').update(buf).digest('hex').slice(0, 16), variable: Boolean(tables.fvar) };
};

const lines = [];
const fonts = process.argv.slice(2).map((f) => ({ file: path.basename(f), ...parse(f) }));
for (const f of fonts) {
  lines.push(`== ${f.names[1] ?? f.file} (${f.file}, ${f.names[5] ?? 'no version'}, sha256 ${f.sha}..., ${f.cps.size} code points${f.variable ? ', variable' : ''})`);
  lines.push(`   tabular figures (tnum): ${f.features.has('tnum') ? 'yes' : 'NO'}; fractions (frac): ${f.features.has('frac') ? 'yes' : 'no'}; superscripts (sups): ${f.features.has('sups') ? 'yes' : 'no'}; subscripts (subs or sinf): ${f.features.has('subs') || f.features.has('sinf') ? 'yes' : 'no'}`);
  for (const [name, set] of Object.entries(SETS)) {
    const missing = set.filter((c) => !f.cps.has(c));
    const status = missing.length === 0 ? 'all ' : missing.length === set.length ? 'none' : 'part';
    const sample = missing.length && missing.length < set.length ? `  missing: ${missing.slice(0, 24).map((c) => String.fromCodePoint(c)).join(' ')}${missing.length > 24 ? ' ...' : ''}` : '';
    lines.push(`   ${status}  ${name.padEnd(34)} ${set.length - missing.length}/${set.length}${sample}`);
  }
}
process.stdout.write(`${lines.join('\n')}\n`);
