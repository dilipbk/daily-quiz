/** Where each arm holds its thing, in the picture's 390 by 844 units; arm 0 is the upper left one. */
export const restingHands = [
  [80, 356],
  [70, 436],
  [104, 504],
  [164, 536],
  [226, 536],
  [286, 504],
  [320, 436],
  [310, 356],
] as const;

/** The first arm raised: what it holds is next. */
export const raisedHands = [
  [64, 320],
  [68, 434],
  [104, 504],
  [164, 537],
  [226, 537],
  [286, 504],
  [320, 436],
  [310, 356],
] as const;

/** The size of a held thing: the next one is drawn larger. */
export const heldSize = { next: 1.16, other: 0.76 } as const;

/** The radius an arm curls around: a held thing of `size`, or nothing. */
export const gripOf = (size?: number) => (size === undefined ? 15 : 27 * size + 1);

const CURVE_STEPS = 16;
const CURL_STEPS = 14;

// Per arm of a side, from the top one down.
const SHOULDER_X = [68, 62, 42, 17] as const;
const SHOULDER_Y = [374, 388, 402, 408] as const;
const CURL_START = [1.75, 1.05, 0.8, 0.7] as const;
const CURL_TURN = [2.5, 2.75, 2.8, 2.8] as const;
const REACH = [44, 46, 40, 34] as const;
const BEND_X = [40, 32, 22, 14] as const;
const BEND_Y = [52, 34, 44, 50] as const;

type Row = 0 | 1 | 2 | 3;

/** A point along the arm: where it is, which way its outer side faces, and half its width there. */
interface Joint {
  x: number;
  y: number;
  nx: number;
  ny: number;
  w: number;
}

const at = ({ x, y, nx, ny, w }: Joint, offset: number) =>
  `${(x + nx * w * offset).toFixed(1)} ${(y + ny * w * offset).toFixed(1)}`;

/**
 * The outlines of one of Octo's arms: from the shoulder in a curve to `hand`, then curled around it.
 * `arm` lies behind the held thing with its shade, underside and suckers; `mid` closes the curl
 * behind the thing and `tip` lies over it. Moved from the canvas (`Main`), and tested against it.
 */
export function armGeo(arm: number, [hx, hy]: readonly [number, number], grip: number) {
  const left = arm < 4;
  const row = (left ? arm : 7 - arm) as Row;
  const side = left ? 1 : -1;
  const bx = 195 - side * SHOULDER_X[row];
  const by = SHOULDER_Y[row];
  const from = CURL_START[row];
  const to = from + CURL_TURN[row];
  const ex = hx + side * Math.cos(from) * grip;
  const ey = hy + Math.sin(from) * grip;
  const c1x = bx - side * BEND_X[row];
  const c1y = by + BEND_Y[row];
  const c2x = ex + side * Math.sin(from) * REACH[row];
  const c2y = ey - Math.cos(from) * REACH[row];

  const points: [number, number][] = [];
  for (let step = 0; step <= CURVE_STEPS; step++) {
    const t = step / CURVE_STEPS;
    const u = 1 - t;
    const bezier = (a: number, b: number, c: number, d: number) =>
      u * u * u * a + 3 * u * u * t * b + 3 * u * t * t * c + t * t * t * d;
    points.push([bezier(bx, c1x, c2x, ex), bezier(by, c1y, c2y, ey)]);
  }
  for (let step = 1; step <= CURL_STEPS; step++) {
    const angle = from + ((to - from) * step) / CURL_STEPS;
    const radius = grip * (1 - (0.1 * step) / CURL_STEPS);
    points.push([hx + side * Math.cos(angle) * radius, hy + Math.sin(angle) * radius]);
  }

  const last = points.length - 1;
  const point = (index: number) => points[Math.min(last, Math.max(0, index))] ?? [hx, hy];
  const between = (a: number, b: number) =>
    Math.hypot(point(b)[0] - point(a)[0], point(b)[1] - point(a)[1]);
  let walked = 0;
  const lengths = points.map((_, index) => (walked += index ? between(index - 1, index) : 0));
  const joints = points.map(([x, y], index): Joint => {
    const dx = point(index + 1)[0] - point(index - 1)[0];
    const dy = point(index + 1)[1] - point(index - 1)[1];
    const length = Math.hypot(dx, dy) || 1;
    // Thick at the shoulder, thin at the tip.
    const w = 18 - 13.6 * Math.pow((lengths[index] ?? 0) / walked, 0.72);
    return { x, y, nx: (-dy / length) * side, ny: (dx / length) * side, w };
  });

  /** The strip between two offsets from the middle line, from -1 (inner side) to 1 (outer side). */
  const band = (start: number, end: number, inner: number, outer: number) => {
    const strip = joints.slice(start, end + 1);
    const far = strip.map((joint, index) => {
      // Shade and underside grow in from the shoulder.
      const grown = outer - inner === 2 || start ? 1 : Math.min(1, index / 7);
      return at(joint, inner + (outer - inner) * grown);
    });
    return `M${strip.map((joint) => at(joint, inner)).join('L')}L${far.reverse().join('L')}Z`;
  };
  const disc = (x: number, y: number, r: number, sweep: '0' | '1') => {
    const [radius, across] = [r.toFixed(1), (2 * r).toFixed(1)];
    const arc = `a${radius} ${radius} 0 1 ${sweep}`;
    return `M${(x - r).toFixed(1)} ${y.toFixed(1)}${arc} ${across} 0${arc} -${across} 0Z`;
  };

  let suckers = '';
  let next = 0;
  joints.slice(0, CURVE_STEPS + 1).forEach(({ x, y, nx, ny, w }, index) => {
    const length = lengths[index] ?? 0;
    if (index < 6 || length < next) return;
    suckers += disc(x + nx * w * 0.56, y + ny * w * 0.56, w * 0.3, '0');
    next = length + w * 1.05;
  });
  const end = joints[last] ?? { x: hx, y: hy, w: 0 };

  return {
    arm: band(0, CURVE_STEPS + 1, -1, 1),
    armShade: band(0, CURVE_STEPS + 1, -1, -0.42),
    armUnder: band(0, CURVE_STEPS + 1, 1, 0.18),
    suckers,
    mid: band(CURVE_STEPS, last - 4, -1, 1),
    midShade: band(CURVE_STEPS, last - 4, -1, -0.42),
    tip: band(last - 5, last, -1, 1) + disc(end.x, end.y, end.w, left ? '1' : '0'),
    tipShade: band(last - 5, last, -1, -0.42),
  };
}
