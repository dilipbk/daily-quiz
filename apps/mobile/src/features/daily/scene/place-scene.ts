// In the picture's 390 by 844 units.
const width = 390;
/** The crest of the wave at the goal's side, with nothing earned. */
const crest = 310;
/** The lowest edge of what Octo holds. */
const heldEnd = 558;

/** The goal's two lines, and the 4 points between them and the wave. */
const goalHeight = 44;
/** Between the text boxes: 8 points or more between the letters (DS-14 §3). */
const underWords = 2;
const aboveSeats = 8;

/** How far the sea rises before the goal is met; less on a small phone (`seaRiseOf`). */
const fullRise = 70;
const smallRise = 34;

/**
 * Where the picture goes between the words and the seabed objects (ADR 0137): at its own size when
 * it fits, otherwise smaller and lower. Everything is in the screen's points; `lowRise` is
 * `seaRiseOf`'s small phone. At the largest text the page scrolls, and this is not used.
 */
export function placeScene(screen: {
  width: number;
  height: number;
  /** The end of the last line under the headline. */
  wordsBottom: number;
  seatsTop: number;
}) {
  const end = screen.seatsTop - aboveSeats;
  const start = screen.wordsBottom + underWords + goalHeight;
  const fit = (rise: number) => (end - start) / (heldEnd - (crest - rise));
  // The boards draw the low sea at 360 by 640 and the full one at 390 by 844, wrapped words included.
  const lowRise = fit(fullRise) < 0.75;
  const rise = lowRise ? smallRise : fullRise;
  const scale = Math.min(1, fit(rise));
  const highest = start - (crest - rise) * scale;
  const lowest = end - heldEnd * scale;
  return {
    scale,
    left: (screen.width - width * scale) / 2,
    // With room to spare, a taller screen's extra height goes half above the picture.
    top: Math.min(lowest, Math.max(highest, (screen.height - 844) / 2)),
    lowRise,
  };
}
