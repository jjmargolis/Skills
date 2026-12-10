// Tone: grey drawn as exact lines, for shading a plane or a member to a measured value.
// Lines `spacing` apart and w wide cover w / spacing of the paper, so tone t (0 paper, 1 ink)
// is a line t * spacing wide, and a tone that changes along a line swells and thins it. This
// is the engraver's rule (Ostromoukhov, "Digital Facial Engraving", SIGGRAPH 1999: line width
// follows the image; white-line wood engraving after Bewick: tone by "white lines of varying
// thickness and closeness"). Measure the tones from a reference with values.mjs.
//
//   rule(box, angle, spacing)            straight guides over a box
//   follow(guide, from, to, spacing)     exact parallels of a path: lines that bend with a form
//   engrave(guides, tone, {spacing, colour})   guides as lines whose width is the tone
//   shade(region, tone, {angle, spacing, ink, paper})   a plane: paper, ruled lines, clipped
//   member(centre, w, from, to, {ink, paper})   a band shaded across its width, edge to edge
//   flat, ramp, glow, crossed            tone functions (p, guideIndex) -> 0..1
import { v, add, sub, mul, dot, polar, segPoint, segLength, L, A, path, offset, sample } from './kit.mjs';

/** A guide segment from fraction f0 to f1 of its length. */
const piece = (s, f0, f1) => (s.k === 'L' ? L(segPoint(s, f0), segPoint(s, f1)) : A(s.c, s.r, s.a0 + s.da * f0, s.da * (f1 - f0)));

/**
 * Straight guides at `angle` (radians, y down), `spacing` apart, covering the box [x, y, w, h].
 * `phase` (0..1) shifts the family by a fraction of the spacing.
 */
export function rule([x, y, w, h], angle, spacing, phase = 0) {
  const d = polar(1, angle), n = v(-d.y, d.x), c = v(x + w / 2, y + h / 2), half = Math.hypot(w, h) / 2;
  const out = [];
  for (let k = Math.ceil(-half / spacing - phase); k * spacing <= half; k++) {
    const o = add(c, mul(n, (k + phase) * spacing));
    out.push(path([L(add(o, mul(d, -half)), add(o, mul(d, half)))], false));
  }
  return out;
}

/**
 * Guides that follow a form: the exact parallels of `guide` at every `spacing` from `from` to
 * `to` (left of travel positive). Concentric arcs for a curve, so the lines bend with the
 * member they shade. A parallel that would fold over itself is left out.
 */
export function follow(guide, from, to, spacing) {
  const out = [];
  for (let d = from; d <= to + 1e-9; d += spacing) {
    try { out.push(Math.abs(d) < 1e-12 ? guide : offset(guide, d)); } catch { /* folds: skip */ }
  }
  return out;
}

/**
 * Lay `guides` as lines whose width is the tone: width = tone(p) * spacing, read every `step`
 * along each line and rounded to one of `levels` widths. Widths under `min` are left out (the
 * paper shows); the top level is drawn `spacing` wide plus a hair, so full tone closes into
 * solid. Returns items: one stroked item per width, in `colour` (pass the paper colour to cut
 * white lines out of a dark block, with tone then meaning how much paper shows).
 */
export function engrave(guides, tone, { spacing, colour, min = spacing / 8, levels = 8, step = spacing, cap = 'round' }) {
  const width = k => (k === levels ? spacing * 1.08 : (k * spacing) / levels);
  const level = (p, g) => {
    const t = Math.min(1, Math.max(0, tone(p, g)));
    // rounded with an offset that differs line to line (the golden-ratio sequence), so a slow
    // change of tone steps on different lines at different places instead of in one band
    const k = Math.min(levels, Math.floor(t * levels + ((g + 1) * 0.6180339887) % 1));
    return width(k) < min ? 0 : spacing - width(k) < min ? levels : k;
  };
  const runs = Array.from({ length: levels + 1 }, () => []);
  guides.forEach((g, gi) => {
    let run = [], at = 0;
    const flush = () => { if (at && run.length) runs[at].push(path(run, false)); run = []; };
    for (const s of g.segs) {
      const n = Math.max(1, Math.ceil(segLength(s) / step));
      for (let i = 0; i < n; i++) {
        const k = level(segPoint(s, (i + 0.5) / n), gi);
        if (k !== at) { flush(); at = k; }
        if (k) run.push(piece(s, i / n, (i + 1) / n));
      }
    }
    flush();
  });
  return runs.flatMap((paths, k) => (k && paths.length ? [{ paths: paths.map(merge), stroke: colour, sw: +width(k).toFixed(3), cap }] : []));
}

/**
 * A plane in tone: the region cut back to paper, then ruled with ink lines whose width is the
 * tone, all clipped to the region. `guides` defaults to straight lines at `angle` over it.
 * Returns one clipped group.
 */
export function shade(region, tone, { angle = 0, spacing, ink, paper, guides = null, ...opts }) {
  guides ??= rule(boundsOf(region), angle, spacing);
  return { clip: region, items: [{ paths: region, fill: paper }, ...engrave(guides, tone, { spacing, colour: ink, ...opts })] };
}

/**
 * A member (a chord, a post, a pipe) as a band `w` wide along its centre line, shaded across
 * its width: tone `from` on the left edge of travel to `to` on the right, so light falls on one
 * side and the form turns away from it. Lines run along the member, `spacing` apart (default:
 * a fifth of the width, at least 2.5).
 */
export function member(centre, w, from, to, { ink, paper, spacing = Math.max(2.5, w / 5), ...opts }) {
  const n = Math.max(2, Math.round(w / spacing)), s = w / n;
  const g = follow(centre, -w / 2 + s / 2, w / 2 - s / 2 + 1e-9, s).reverse(); // left edge first
  return [{ paths: [centre], stroke: paper, sw: w, cap: 'butt' }, ...engrave(g, (p, k) => from + ((to - from) * k) / (g.length - 1), { spacing: s, colour: ink, min: s / 6, ...opts })];
}

/** Join consecutive pieces of one straight line or one arc back into a single segment. */
function merge(p) {
  const out = [];
  for (const s of p.segs) {
    const last = out[out.length - 1];
    if (last && last.k === 'L' && s.k === 'L' && Math.abs(cross2(sub(last.p1, last.p0), sub(s.p1, s.p0))) < 1e-9 && dot(sub(last.p1, last.p0), sub(s.p1, s.p0)) > 0) out[out.length - 1] = L(last.p0, s.p1);
    else if (last && last.k === 'A' && s.k === 'A' && last.c === s.c && last.r === s.r && Math.sign(last.da) === Math.sign(s.da)) out[out.length - 1] = A(last.c, last.r, last.a0, last.da + s.da);
    else out.push(s);
  }
  return path(out, false);
}
const cross2 = (a, b) => a.x * b.y - a.y * b.x;

// ---- tone functions: what the lines read ----------------------------------------------------

/** One tone everywhere. */
export const flat = t => () => t;

/** A tone that runs linearly from t0 at p0 to t1 at p1 (light falling off along a member). */
export const ramp = (p0, t0, p1, t1) => {
  const d = sub(p1, p0), dd = dot(d, d);
  return p => t0 + (t1 - t0) * Math.min(1, Math.max(0, dot(sub(p, p0), d) / dd));
};

/** A tone t1 at the centre c fading to t0 at radius r and beyond (a lamp, a glow). */
export const glow = (c, r, t1, t0) => p => { const k = Math.min(1, Math.hypot(p.x - c.x, p.y - c.y) / r); return t1 + (t0 - t1) * k * k * (3 - 2 * k); };

/**
 * The tone each of two crossing layers needs for the pair to read as tone T, where crossed
 * layers cover 1 - (1 - a)(1 - b): a = b = 1 - sqrt(1 - T).
 */
export const crossed = tone => (p, g) => 1 - Math.sqrt(1 - Math.min(1, Math.max(0, tone(p, g))));

/** The box [x, y, w, h] a set of paths covers: rule guides over it, then clip to the paths. */
export const boundsOf = paths => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const p of paths) for (const q of sample(p, 0.05)) { x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y); }
  return [x0, y0, x1 - x0, y1 - y0];
};
