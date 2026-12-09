// Parts: the motifs ornaments are assembled from. Every one returns kit paths (lines and arcs),
// in a y-down frame, with no colour; scene.mjs turns paths into inked items.
import {
  v, add, sub, mul, polar, rad, lerp, leftOf, TAU,
  L, A, arcThrough, arcFromTangent, arcToTangent, arcSag, segEnd, segHeading,
  path, circle, polygon, polyline, Turtle, xf, xfPath, revSeg,
} from './kit.mjs';

const open = segs => path(segs, false);

/** Swelled rule: a sliver between two shallow arcs, thickest in the middle. */
export const swell = (a, b, t) => path([arcSag(a, b, t / 2), arcSag(b, a, t / 2)], true);
export const lozenge = (c, rx, ry) => polygon([v(c.x - rx, c.y), v(c.x, c.y - ry), v(c.x + rx, c.y), v(c.x, c.y + ry)]);

/**
 * Sun in splendour: n rays round a centre, straight and wavy by turns, ray 0 pointing up the
 * axis. Wavy rays on the left are mirror images of those on the right. Frame: y down.
 */
export function sunRays({ c, n = 20, r0, rOut = 80, straight = 0.26, wavyLen, wavy = 0.4, wave = 0.5, first = 'straight' }) {
  const out = [], step = TAU / n;
  for (let k = 0; k < n; k++) {
    const th = -Math.PI / 2 + k * step; // k = 0 points up
    const isStraight = (k % 2 === 0) === (first === 'straight');
    const M = xf.compose(xf.rot(th), xf.move(c.x, c.y));
    if (isStraight) {
      const h = (step * straight) / 2;
      out.push(xfPath(M, path([
        L(polar(r0, -h), polar(rOut, -h)), L(polar(rOut, -h), polar(rOut, h)),
        L(polar(rOut, h), polar(r0, h)), A(v(0, 0), r0, h, -2 * h),
      ])));
    } else {
      // S-shaped taper: both edges swing one way to mid-length, then back to the point
      const side = Math.sin(th + Math.PI / 2) >= 0 ? 1 : -1; // mirror the left half
      const b = r0 * Math.tan((step * wavy) / 2), r1 = r0 + wavyLen, rm = r0 + wavyLen * 0.5;
      const hm = -side * wave, n0 = polar(1, hm + Math.PI / 2), mid = v(rm, 0), tip = v(r1, side * b * 0.55);
      const pl = add(mid, mul(n0, b * 0.52)), pr = sub(mid, mul(n0, b * 0.52));
      out.push(xfPath(M, path([
        arcToTangent(v(r0, b), pl, hm), arcFromTangent(pl, hm, tip),
        revSeg(arcFromTangent(pr, hm, tip)), revSeg(arcToTangent(v(r0, -b), pr, hm)),
        arcThrough(v(0, 0), v(r0, -b), v(r0, b), 1),
      ])));
    }
  }
  return out;
}
/** A small sun of n straight rays only. */
export const smallSun = (c, r0, rOut, n = 8, straight = 0.34) => sunRays({ c, n: n * 2, r0, rOut, straight: straight * 2, wavyLen: 0 }).filter((_, k) => k % 2 === 0);

/** Leaf: a vesica, two equal arcs through base and tip. Returns the blade and its midrib. */
export function leaf(base, heading, length, fat = 0.36) {
  const tip = add(base, polar(length, heading));
  return { blade: path([arcSag(base, tip, length * fat), arcSag(tip, base, length * fat)], true), rib: polyline([lerp(base, tip, 0.12), lerp(base, tip, 0.8)]) };
}

/** Leaves set alternately along a stem arc from a to b, with one more at its tip. */
export function sprig(a, b, sag, { n = 5, len = 9, shrink = 0.8, fat = 0.33, tilt = rad(46), from = 0.14, to = 0.92, first = 1 } = {}) {
  const stem = arcSag(a, b, sag), blades = [], ribs = [];
  for (let i = 0; i < n; i++) {
    const t = from + ((to - from) * i) / (n - 1), p = add(stem.c, polar(stem.r, stem.a0 + stem.da * t));
    const h = stem.a0 + stem.da * t + (Math.sign(stem.da) * Math.PI) / 2;
    const lf = leaf(p, h + (i % 2 ? -first : first) * tilt, len * shrink ** i, fat);
    blades.push(lf.blade); ribs.push(lf.rib);
  }
  const tipH = stem.a0 + stem.da + (Math.sign(stem.da) * Math.PI) / 2;
  const tip = leaf(segEnd(stem), tipH, len * shrink ** n, fat);
  return { stem: open([stem]), blades: [...blades, tip.blade], ribs: [...ribs, tip.rib] };
}

/**
 * Grapes: circles in triangular packing, rows of n, n-1, ... 1, hanging along `heading`.
 * Each gets a crescent highlight (a lune between two arcs) on its upper left.
 */
export function grapes(top, heading, rows, r, squeeze = 0.9) {
  const out = [], lights = [], along = polar(1, heading), across = leftOf(along);
  for (let i = 0; i < rows; i++) {
    const count = rows - i;
    for (let j = 0; j < count; j++) {
      const p = add(top, add(mul(along, i * r * Math.sqrt(3) * squeeze), mul(across, (j - (count - 1) / 2) * 2 * r)));
      out.push(circle(p, r * 0.95));
      const a = add(p, polar(r * 0.58, rad(200))), b = add(p, polar(r * 0.58, rad(280)));
      lights.push(path([arcSag(a, b, r * 0.3), arcSag(b, a, -r * 0.1)], true));
    }
  }
  out.lights = lights;
  return out;
}

/** Tendril: an arc spiral, each arc a fixed turn with its radius shrunk by q. */
export function tendril(start, heading, r, q, arcs, turn = Math.PI / 2) {
  const t = new Turtle(start, heading);
  for (let k = 0; k < arcs; k++) t.arc(r * q ** k, turn);
  return t.path(false);
}

/** Vine leaf: lobes fanned from one point, each lobe a vesica with a vein down its middle. */
export function palmate(base, heading, length, lobes = 5, spread = rad(150), fat = 0.3) {
  const out = [], veins = [];
  for (let i = 0; i < lobes; i++) {
    const a = heading + spread * (i / (lobes - 1) - 0.5), scale = 1 - 0.38 * Math.abs(i / (lobes - 1) - 0.5) * 2;
    out.push(leaf(base, a, length * scale, fat).blade);
    veins.push(polyline([add(base, polar(length * scale * 0.22, a)), add(base, polar(length * scale * 0.72, a))]));
  }
  out.veins = veins;
  return out;
}

/**
 * Rinceau: a wavy stem from p0 with a spiral in every bay, a leaf at each joint and a bud
 * between bays. Every branch leaves tangent to the stem: a bay's spiral shares the stem's start
 * point and heading and simply turns tighter, the inner scroll (`hugR`) runs the first arc
 * backward through an inflection, and the outer scroll carries the last arc on.
 * `bays` are the bay widths, left to right. Returns open strokes, leaf blades and bud circles.
 */
export function rinceau(p0, bays, { leaves = true, sagK = 0.27, rK = 0.36, endR = 4.2, hugR = 3, hugQ = 0.72, hugN = 7 } = {}) {
  const strokes = [], blades = [], buds = [];
  let p = p0, up = true, hEnd = 0, sEnd = 1;
  bays.forEach((d, i) => {
    const q = v(p.x + d, p.y), stem = arcSag(p, q, (up ? -1 : 1) * d * sagK), h0 = segHeading(stem, 0), sgn = Math.sign(stem.da);
    strokes.push(open([stem]), tendril(p, h0, d * rK, 0.74, 9, sgn * rad(84)));
    if (!i && hugR) strokes.push(tendril(p, h0 + Math.PI, hugR, hugQ, hugN, sgn * rad(86)));
    if (i && leaves) blades.push(leaf(p, h0 - sgn * rad(100), d * 0.42, 0.34).blade);
    if (i < bays.length - 1) buds.push(circle(add(q, v(0, (up ? 1 : -1) * d * 0.2)), Math.max(0.6, d * 0.06)));
    p = q; up = !up; hEnd = segHeading(stem, 1); sEnd = -sgn;
  });
  strokes.push(tendril(p, hEnd, endR, 0.74, 8, sEnd * rad(84)));
  return { strokes, blades, buds };
}

/** A line that throws a full loop every so often, radii from `rs`, then ends in a curl. */
export function loops(p0, rs, { alt = true, gap = 1.9, lead = 3, tail = 5, curl = 2.3 } = {}) {
  const t = new Turtle(p0, 0);
  rs.forEach((r, i) => { t.line(i ? r * gap : lead); t.arc(r, (alt && i % 2 ? 1 : -1) * TAU); });
  t.line(tail);
  for (let k = 0; k < 7; k++) t.arc(curl * 0.74 ** k, rad(-86));
  return t.path(false);
}
