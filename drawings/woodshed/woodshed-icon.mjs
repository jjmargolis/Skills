// The Woodshed launcher icon (attempt F5): a fiddle's head in splendour.
//
// A scroll, four pegs and the neck with its strings, under a half sun of rays. Violet woodcut
// ink on tan paper, after an early-twentieth-century poster. Every outline is straight lines
// and circular arcs, and every layer is plain filled shapes: nothing is stroked, painted over
// or clipped, so the Android vector drawables are anti-aliased on every version and the same
// ink serves as the themed (single-colour) icon.
//
// Canvas: Android's adaptive icon, 108 x 108 dp, y down. A launcher shows the middle 72 dp
// through its mask, and only the circle of radius 33 about the centre is safe from every mask.
import { v, add, rad, polygon, xf, xfAll, ap, wound, sample, dist } from '../../woodcut-ornaments/kit.mjs';
import { fiddle } from './fiddle.mjs';
import { sunRays } from '../../woodcut-ornaments/parts.mjs';

export const TAN = '#D9BC8A', VIOLET = '#3A2358';
export const CANVAS = 108, CENTRE = v(54, 54), SAFE = 33;

export const ICON = {
  // the head, in millimetres (see fiddle.mjs for what each one drives)
  head: { scrollTurns: 9, scrollQ: 0.8, scrollR: 33, carveW: 7.5, neckW1: 28, neckW0: 34, pegboxLen: 50, lean: rad(9) },
  scale: 0.41,     // dp per millimetre
  nut: 4,          // mm of paper between scroll and neck
  string: 0.32,    // dp, the width of a string
  neck: 90,        // mm of neck drawn below the nut: it runs off the bottom of the canvas
  sunY: 52,        // dp: the sun's centre sits this far down, a touch above the middle
  // the sun: a ray every 360/n degrees over the upper half, straight wedges and flames by turns
  rays: { n: 32, r0: 17, rOut: 80, straight: 0.4, wavy: 0.85, wavyLen: 10, wave: 0.42 },
};

/**
 * The icon as three layers of filled paths:
 *   ground  the paper, the whole canvas
 *   rays    the half sun
 *   figure  scroll, pegs and neck in one path (the pegbox slot is wound the other way, so it
 *           is a hole under the nonzero rule; the spiral channel, the nut and the strings are
 *           gaps in the outline itself)
 * Android: background = ground + rays, foreground = figure, monochrome = rays + figure.
 */
export function woodshedIcon(I = ICON) {
  const F = fiddle(I.head), s = I.scale;
  const ink = F.ink({ nutGap: I.nut, stringW: I.string / s, neckDrawn: I.neck });
  // The volute's round: its rightmost, top and leftmost points lie on one circle, and the sun
  // is centred on that circle, so the band of paper between scroll and rays is even.
  const { start, R, q } = ink.volute;
  const round = { c: v(start.x - (R * (1 + q)) / 2, start.y + (R * (1 - q)) / 2), r: Math.hypot((R * (1 + q)) / 2, (R * (1 - q)) / 2) };
  // Placement: the neck's axis runs down the canvas centre line, so the scroll, which leans to
  // the left of its neck, sits a little left of centre with its sun.
  const M = xf.compose(xf.scale(s), xf.flipY(), xf.move(CENTRE.x, I.sunY + round.c.y * s));
  const T = ps => xfAll(M, ps);
  const sun = ap(M, round.c);

  const { n, ...shape } = I.rays;
  const half = n / 4; // rays from straight up to level, each side
  const rays = sunRays({ c: sun, n, ...shape }).filter((_, k) => k <= half || k >= n - half);

  const solid = T([ink.scroll, ...F.pegs, ...ink.neck]).map(p => wound(p, 1));
  const hole = T([ink.slot]).map(p => wound(p, -1));
  const figure = [solid[0], ...hole, ...solid.slice(1)];

  // what a mask must never cut: the scroll and the pegs
  const reach = Math.max(...[solid[0], ...solid.slice(1, 1 + F.pegs.length)].flatMap(p => sample(p)).map(p => dist(p, CENTRE)));
  return {
    ground: [polygon([v(0, 0), v(CANVAS, 0), v(CANVAS, CANVAS), v(0, CANVAS)])],
    rays, figure,
    facts: { sun, round: round.r * s, band: I.rays.r0 - round.r * s, neckAxis: ap(M, v(0, F.nutY)).x, nutY: ap(M, v(0, F.nutY)).y, reach, M },
  };
}

/** The three Android layers and the full-colour picture, as paint-ordered items {paths, fill}. */
export function layers(icon = woodshedIcon()) {
  return {
    background: [{ paths: icon.ground, fill: TAN }, { paths: icon.rays, fill: VIOLET }],
    foreground: [{ paths: icon.figure, fill: VIOLET }],
    monochrome: [{ paths: icon.rays, fill: VIOLET }, { paths: icon.figure, fill: VIOLET }],
  };
}
