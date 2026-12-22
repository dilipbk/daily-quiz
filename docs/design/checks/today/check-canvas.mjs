// Holds the repository to the design canvas "Octoday home, from zero" (drawn from version
// 1797962159-60ac, and equal to 1797964825-5c08):
//   1. the 440 `today` colours of tokens.json against the table on the board Colours;
//   2. armGeo against the arm outlines drawn on Regular, Returning and Week;
//   3. those 16 pictures drawn again from today-art.ts, written to compare.html beside the boards.
//      Open it in a browser: its first line says how many pixels differ from the canvas.
// The canvas is private and its boards are too large to commit, so save those four boards first.
// Run: node check-canvas.mjs <folder with the .dc.html boards>   (exit code 1 on any difference)
/* global process */
import fs from 'node:fs';
import path from 'node:path';
import { runnerImport } from 'vite';

const load = async (file) => (await runnerImport(new URL(`../../../../${file}`, import.meta.url).pathname)).module;
const scene = 'apps/mobile/src/features/daily/scene';
const { themes } = await load('packages/design-tokens/src/index.ts');
const { armGeo, gripOf, heldSize } = await load(`${scene}/arm-geo.ts`);
const { artColor } = await load(`${scene}/art-color.ts`);
const { todayArt } = await load(`${scene}/today-art.ts`);

const folder = process.argv[2];
if (!folder) throw new Error('Give the folder that holds the saved boards');
const board = (name) => fs.readFileSync(path.join(folder, `${name}.dc.html`), 'utf8');
const tokens = JSON.parse(fs.readFileSync(new URL('../../tokens.json', import.meta.url), 'utf8'));
const subjects = Object.entries(tokens.category).map(([id, { label }]) => [label, id]);
const subjectOf = Object.fromEntries(subjects);
let failures = 0;
const fail = (line) => {
  failures += 1;
  console.log(`FAIL ${line}`);
};

// 1. Colours.
const cells = (row) =>
  [...row.matchAll(/<t[hd]\b.*?<\/t[hd]>/gs)].map(([cell]) =>
    cell.replace(/<[^>]+>/g, '').replace('&amp;', '&').trim(),
  );
let compared = 0;
board('Colours')
  .split('<h3')
  .slice(1)
  .forEach((section, index) => {
    const theme = tokens.$meta.themes[index];
    const [[, ...names], ...rows] = [...section.matchAll(/<tr.*?<\/tr>/gs)].map(([row]) => cells(row));
    for (const [label, ...values] of rows) {
      values.forEach((value, column) => {
        const name = names[column].replace('today.', `today.${subjectOf[label]}.`);
        compared += 1;
        const ours = tokens.semantic[theme][name];
        if (ours !== `{${value}}`) fail(`${theme} ${name}: canvas ${value}, tokens.json ${ours}`);
      });
    }
  });
console.log(`${compared} colours compared with Colours`);

// 2 and 3. Arms and pictures.
const attributes = { strokeWidth: 'stroke-width', fillOpacity: 'fill-opacity', strokeOpacity: 'stroke-opacity', strokeLinecap: 'stroke-linecap', strokeLinejoin: 'stroke-linejoin' };
const draw = (name, today) =>
  todayArt[name].paths
    .map((item) => {
      const list = Object.entries(item).map(([key, value]) =>
        `${attributes[key] ?? key}="${key === 'fill' || key === 'stroke' ? artColor(value, today) : value}"`);
      return `<path ${list.join(' ')}/>`;
    })
    .join('');
const FRAME = '<svg width="390" height="844" viewBox="0 0 390 844" xmlns="http://www.w3.org/2000/svg">';
const shape = (d, fill) => `<path d="${d}" fill="${fill}"/>`;
const PARTS = { arm: 'arm', armS: 'armShade', armU: 'armUnder', armD: 'suckers', mid: 'mid', midS: 'midShade', tip: 'tip', tipS: 'tipShade' };

function redraw(name, svg, { theme, face }) {
  const label = /aria-label="([^"]*)"/.exec(svg)[1].replaceAll('&amp;', '&');
  const named = subjects.filter(([text]) => label.includes(text));
  named.sort(([a], [b]) => label.indexOf(a) - label.indexOf(b));
  const held = named.map(([, id]) => id);
  if (held.length === 7) held.push('science-2');
  const today = themes[theme].today[held[0] ?? 'science'];
  const arms = [];
  for (let arm = 0; arm < 8; arm += 1) {
    const [, x, y] = new RegExp(`data-hand="${arm}" transform="translate\\((\\d+) (\\d+)\\)`).exec(svg);
    const thing = held[arm] ? `held-${held[arm]}` : arm === 0 ? 'seabed-daily5' : undefined;
    const size = thing && (arm === 0 ? heldSize.next : heldSize.other);
    const geo = armGeo(arm, [Number(x), Number(y)], gripOf(size));
    for (const [key, part] of Object.entries(PARTS)) {
      const d = new RegExp(`data-g="${key}${arm}" d="([^"]*)"`).exec(svg)[1];
      if (d !== geo[part]) fail(`${name}: arm ${arm}, ${part}`);
    }
    const back = [0, 2, 5, 7].includes(arm);
    const [skin, shade, under, dot] = back
      ? [today.octoBack, today.octoBackShade, today.octoBackUnder, today.octoBackShade]
      : [today.octo, today.octoMid, today.octoUnder, today.octoDot];
    arms.push({
      behind: shape(geo.arm, skin) + shape(geo.armShade, shade) + shape(geo.armUnder, under) + shape(geo.suckers, dot),
      front:
        shape(geo.mid, skin) + shape(geo.midShade, shade) +
        (thing ? `<g transform="translate(${x} ${y}) scale(${size})">${draw(thing, today)}</g>` : '') +
        shape(geo.tip, skin) + shape(geo.tipShade, shade),
    });
  }
  const layer = (part) => draw(`scene-${part}`, today);
  return `${FRAME}${
    layer('sun') + layer('wave') + layer('sea') + layer('rays')
  }<g transform="translate(195 420) scale(0.94) translate(-195 -420)">${
    [0, 7, 2, 5, 1, 6, 3, 4].map((arm) => arms[arm].behind).join('') + draw('octo-body', today) + draw('octo-eyes', today)
  }<g transform="translate(0 ${face === 'wake' ? 5 : 0})">${draw('octo-pupils', today)}</g>${
    draw(`octo-face-${face}`, today) + arms.map((arm) => arm.front).join('')
  }</g>${layer('seabed')}</svg>`;
}

const pictures = (name) => [...board(name).matchAll(/<svg[^>]*role="img".*?<\/svg>/gs)].map(([svg]) => svg);
// A browser smooths the edge of a circle and of the same circle as a path differently, so the
// canvas's circles become paths too, as they are in our files.
const roundsToPaths = (svg) =>
  svg.replace(/<(?:circle|ellipse)([^>]*)>/g, (_, text) => {
    const get = (name) => Number(new RegExp(` ${name}="([^"]*)"`).exec(text)?.[1] ?? NaN);
    const [cx, cy, r] = [get('cx'), get('cy'), get('r')];
    const [rx, ry] = [r || get('rx'), r || get('ry')];
    const arc = `a${rx} ${ry} 0 1 0`;
    const rest = text.replace(/ (cx|cy|r|rx|ry)="[^"]*"/g, '');
    return `<path d="M${cx - rx} ${cy}${arc} ${2 * rx} 0${arc} ${-2 * rx} 0Z"${rest}>`;
  }).replace(/<\/(?:circle|ellipse)>/g, '</path>');

const pairs = [
  ['Regular', { theme: 'light', face: 'keen' }],
  ['Returning', { theme: 'light', face: 'wake' }],
  ['Week', { theme: 'light', face: 'keen' }],
].flatMap(([name, options]) =>
  pictures(name).map((svg, index) => {
    const theme = index < 7 ? options.theme : 'dark';
    const canvas = roundsToPaths(svg.replace(/^<svg[^>]*>/, FRAME));
    return { name: `${name} ${index + 1}`, canvas, ours: redraw(name, svg, { ...options, theme }) };
  }),
);
console.log(`${pairs.length} pictures: ${pairs.length * 64} arm outlines compared`);

const page = `<!doctype html><meta charset="utf-8"><p id="result">Comparing</p><div id="all"></div><script>
const pairs = ${JSON.stringify(pairs).replaceAll('</', '<\\/')};
const paint = async (svg) => {
  const image = new Image();
  image.src = 'data:image/svg+xml,' + encodeURIComponent(svg);
  await image.decode();
  const canvas = Object.assign(document.createElement('canvas'), { width: 390, height: 844 });
  const context = canvas.getContext('2d');
  context.fillStyle = 'white';
  context.fillRect(0, 0, 390, 844);
  context.drawImage(image, 0, 0);
  return canvas;
};
(async () => {
  const results = [];
  for (const { name, canvas, ours } of pairs) {
    const both = [await paint(canvas), await paint(ours)];
    const [a, b] = both.map((c) => c.getContext('2d').getImageData(0, 0, 390, 844).data);
    let pixels = 0;
    for (let i = 0; i < a.length; i += 4) {
      if ([0, 1, 2].some((part) => Math.abs(a[i + part] - b[i + part]) > 8)) pixels += 1;
    }
    results.push(name + ': ' + pixels);
    both.forEach((c) => all.append(c));
  }
  result.textContent = 'Pixels that differ, of 329160 (canvas left, ours right). ' + results.join('; ');
})();
</script>`;
fs.writeFileSync(path.join(folder, 'compare.html'), page);
console.log(`${failures} failure(s); compare.html written`);
process.exit(failures ? 1 : 0);
