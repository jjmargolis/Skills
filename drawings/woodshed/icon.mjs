// Woodshed's launcher icon, every round of it: six attempts (A to F), three bow placements for
// F (F1 to F3), three ray densities for F2 (F2a to F2c), then the scroll alone (F4) and centred
// on its neck (F5). Each design returns {id, name, layers, reach}; reach is how far the figure
// gets from the canvas centre, to hold against the 33 dp safe radius. The finished icon, F5
// redrawn as plain filled shapes, is woodshed-icon.mjs.
import {
  v, add, sub, mul, unit, polar, len, dist, rad, deg, angleOf, leftOf, lerp, TAU, L, A, arcThrough, arcSag,
  path, circle, polygon, polyline, offset, strokeOutline, xf, xfPath, xfAll, wound, sample, revPath, ap, Turtle,
} from '../../woodcut-ornaments/kit.mjs';
import { fiddle } from './fiddle.mjs';
import { sunRays, leaf, grapes, tendril, palmate } from '../../woodcut-ornaments/parts.mjs';
import { bow, bowLife } from './bow.mjs';

// The poster's two inks.
export const TAN = '#D9BC8A', VIOLET = '#3A2358';

const C = v(54, 54);
export const reach = (paths, c = C) => Math.max(...paths.flatMap(p => sample(p)).map(p => dist(p, c)));
const scaleOf = M => Math.sqrt(Math.abs(M.a * M.d - M.b * M.c));
const ground = fill => ({ paths: [polygon([v(0, 0), v(108, 0), v(108, 108), v(0, 108)])], fill });

/** The part of the fingerboard that lies over the body, in the fiddle's frame. */
function boardOverBody(F) {
  const P = F.P, yTop = P.H - 4;
  const fbW = y => P.fbW1 + ((P.fbW0 - P.fbW1) * (F.nutY - y)) / (F.nutY - P.fbEnd);
  return path([
    L(v(-fbW(yTop) / 2, yTop), v(-P.fbW0 / 2, P.fbEnd)),
    arcSag(v(-P.fbW0 / 2, P.fbEnd), v(P.fbW0 / 2, P.fbEnd), -2.5),
    L(v(P.fbW0 / 2, P.fbEnd), v(fbW(yTop) / 2, yTop)),
    L(v(fbW(yTop) / 2, yTop), v(-fbW(yTop) / 2, yTop)),
  ], true);
}

/**
 * Fiddle parts placed on the canvas by M, as paint-ordered items. `paper` is the colour of the
 * wood, `ink` the colour of everything cut into it; swap them for an inked fiddle on paper.
 */
export function fiddleItems(F, M, { halo = 1.1, ink = VIOLET, paper = TAN, string = 0.2, purfle = 0.26, headless = false } = {}) {
  const T = ps => xfAll(M, ps), k = scaleOf(M), P = F.P;
  const solids = T(headless ? [F.body, F.longNeck] : [F.body, F.head, ...F.pegs]).map(p => wound(p));
  const yTop = P.H - 4, nutY = headless ? P.H + 400 : F.nutY;
  // the fingerboard is inked where it lies over the body and left as paper on the neck
  const fbBody = boardOverBody(F);
  const at = (s, y) => lerp(s.nut, s.bridge, (F.nutY - y) / (F.nutY - P.bridgeY));
  const onNeck = F.strings.map(s => polyline([at(s, nutY), at(s, yTop)]));
  const onBoard = F.strings.map(s => polyline([at(s, yTop), s.fbEnd]));
  const below = F.strings.map(s => polyline([s.fbEnd, s.bridge, s.tail]));
  const nut = polygon([v(-P.neckW1 / 2, F.nutY - 2), v(P.neckW1 / 2, F.nutY - 2), v(P.neckW1 / 2, F.nutY + 2.5), v(-P.neckW1 / 2, F.nutY + 2.5)]);
  const inked = [fbBody, F.tailpiece, F.bridge, ...F.fHoles];
  if (!headless) inked.push(nut, F.carve);
  const items = [
    { paths: solids, stroke: ink, sw: halo * 2, join: 'round' },
    { paths: solids, fill: paper },
  ];
  if (purfle) items.push({ paths: T([offset(wound(F.body, 1), P.purfleInset)]), stroke: ink, sw: purfle, join: 'miter' });
  // the neck is painted again so the inlay line stops at it
  if (purfle) items.push({ paths: [solids[1]], fill: paper });
  items.push(
    { paths: T(inked), fill: ink },
    { paths: T([...onNeck, ...below]), stroke: ink, sw: string, cap: 'butt' },
    { paths: T(onBoard), stroke: paper, sw: string, cap: 'butt' },
  );
  return { items, solids };
}

export function bowItems(B, M, { halo = 1.0, ink = VIOLET, paper = TAN, mark = 0.32 } = {}) {
  const T = ps => xfAll(M, ps);
  const solids = T(B.solids).map(p => wound(p));
  return {
    items: [
      { paths: solids, stroke: ink, sw: halo * 2, join: 'round' },
      { paths: solids, fill: paper },
      ...(B.eye ? [{ paths: T([B.eye]), fill: ink }] : []),
      { paths: T(B.wraps), stroke: ink, sw: mark, cap: 'butt' },
    ],
    solids,
  };
}

// ---- single-colour layer (themed icons) ------------------------------------------------------
// One opaque colour; the launcher tints it. What the two-tone drawing inks becomes a hole, and
// where one figure passes another the one behind is cut back by `gap`, the job the keyline
// does in colour. The renderer does the cutting: a clip path of the canvas minus an outline.
export const MONO = '#000000';
const CANVAS = polygon([v(0, 0), v(108, 0), v(108, 108), v(0, 108)]);
/** `items`, drawn everywhere except inside the closed outlines `holes` (canvas frame). */
export const clipOut = (holes, items) => holes.reduce((inner, h) => [{ clip: [wound(CANVAS, 1), wound(h, -1)], items: inner }], items);
/** Outline `gap` dp outside a closed path given in a local frame mapped to the canvas by M. */
const outside = (p, M, gap) => xfPath(M, offset(wound(p, 1), -gap / scaleOf(M)));

export function monoFiddle(F, M, { headless = false, gap = 1.0 } = {}) {
  const T = ps => xfAll(M, ps), P = F.P;
  // f-holes: the stems only. Their eyes overlap the stems, which an even-odd hole cannot
  // carry, and are under two pixels at launcher size.
  const stems = [F.fHoles[0], F.fHoles[3]];
  const body = { paths: T([F.body, boardOverBody(F), F.tailpiece, F.bridge, ...stems]), fill: MONO, rule: 'evenOdd' };
  const neck = polygon([v(-P.neckW0 / 2, P.H - 22), v(P.neckW0 / 2, P.H - 22), v(P.neckW1 / 2, F.nutY), v(-P.neckW1 / 2, F.nutY)]);
  if (headless) return { items: [body, { paths: T([F.longNeck]), fill: MONO }], guards: [outside(F.body, M, gap), outside(F.longNeck, M, gap)] };
  const head = clipOut(T([F.carve]), [{ paths: T([F.head, ...F.pegs]).map(p => wound(p)), fill: MONO }]);
  // guards: the outlines a figure behind this one is cut back to (body and neck; nothing passes the head)
  return { items: [body, ...head], guards: [outside(F.body, M, gap), outside(neck, M, gap)] };
}

export function monoBow(B, M, { gap = 1.0 } = {}) {
  const T = ps => xfAll(M, ps), [stick, head, frog, button, hair] = B.solids;
  return {
    items: [
      { paths: T([stick, head, button, hair]).map(p => wound(p)), fill: MONO },
      { paths: T([frog, B.eye]), fill: MONO, rule: 'evenOdd' },
    ],
    guards: B.solids.map(p => outside(p, M, gap)),
  };
}

/** M for a fiddle `tall` dp from end to scroll, upright, its middle at (cx, cy). */
export function upright(F, tall, cx = 54, cy = 54) {
  return xf.compose(xf.scale(tall / F.top), xf.flipY(), xf.move(cx, cy + tall / 2));
}
/** Bow of length `len` along screen heading `ang`; the point `along` its length sits at `through`. */
export function placeBow(len, ang, through, along = 0.5, { flip = false, ...o } = {}) {
  const B = bow(len, o), u = polar(1, ang), n = polar(1, ang + (flip ? 1 : -1) * Math.PI / 2);
  // along = 'chord': centre the bow on the chord of the safe circle it lies on
  if (along === 'chord') along = 0.5 + (through.x - C.x) * u.x / len + (through.y - C.y) * u.y / len;
  return { B, M: xf.basis(u, n, sub(through, mul(u, len * along))) };
}

// ---- A: sun in splendour ---------------------------------------------------------------
export function designA(o = {}) {
  const { n = 16, r0 = 16, tall = 62 } = o;
  const F = fiddle(), M = upright(F, tall);
  const fid = fiddleItems(F, M);
  const cross = ap(M, v(0, F.P.H + 26)); // bow behind the neck just above the body
  const { B, M: Mb } = placeBow(62, rad(-45), cross, 0.655);
  const bw = bowItems(B, Mb);
  const background = [
    ground(VIOLET),
    // the two flames the bow lies across are left out: only their roots would show beside it
    { paths: sunRays({ c: C, n, r0, wavyLen: 13, wavy: 0.62, wave: 0.42, straight: 0.3 }).filter((_, k) => k !== 1 && k !== 11), fill: TAN },
    { paths: [circle(C, r0 - 0.2)], stroke: TAN, sw: 0.9 },
  ];
  const mf = monoFiddle(F, M), mb = monoBow(B, Mb);
  return { id: 'A', name: 'Sun in splendour', layers: { background, foreground: [...bw.items, ...fid.items], monochrome: [...clipOut(mf.guards, mb.items), ...mf.items] }, reach: reach([...fid.solids, ...bw.solids]) };
}

/** A leafy sprig: stem arc from a to b bulging by sag, leaves set alternately along it. */
function sprig(a, b, sag, { leaves = 4, len = 5.2, fat = 0.34, tilt = rad(48), first = 1, tipLeaf = true, from = 0.18, to = 0.9 } = {}) {
  const stem = arcSag(a, b, sag), blades = [], ribs = [];
  const pt = t => (stem.k === 'L' ? lerp(a, b, t) : add(stem.c, polar(stem.r, stem.a0 + stem.da * t)));
  const hd = t => (stem.k === 'L' ? angleOf(sub(b, a)) : stem.a0 + stem.da * t + (Math.sign(stem.da) * Math.PI) / 2);
  for (let i = 0; i < leaves; i++) {
    const t = from + ((to - from) * i) / Math.max(1, leaves - 1), side = (i % 2 ? -1 : 1) * first;
    const lf = leaf(pt(t), hd(t) + side * tilt, len * (1 - 0.12 * i), fat);
    blades.push(lf.blade); ribs.push(lf.rib);
  }
  if (tipLeaf) { const lf = leaf(b, hd(1), len * 0.9, fat); blades.push(lf.blade); ribs.push(lf.rib); }
  return { stem: path([stem], false), blades, ribs, pt, hd };
}
const mirrorAll = ps => xfAll(xf.compose(xf.move(-54, 0), xf.flipX(), xf.move(54, 0)), ps);
const both = ps => [...ps, ...mirrorAll(ps)];

// ---- B: the poster's two halves ---------------------------------------------------------
export function designB() {
  const F = fiddle(), M = upright(F, 62);
  const fid = fiddleItems(F, M, { halo: 1.0 });
  const yh = 67, sun = v(54, yh), r0 = 17;
  const cross = ap(M, v(0, F.P.H + 26));
  const { B, M: Mb } = placeBow(62, rad(-45), cross, 0.655);
  const bw = bowItems(B, Mb, { halo: 0.9 });
  // vine on the paper half: a stem out from behind the lower bout, a leaf, a bunch of grapes
  const stem = arcSag(v(47.5, 83.5), v(25.5, 75.5), 2.6);
  const stemAt = t => add(stem.c, polar(stem.r, stem.a0 + stem.da * t));
  const leafL = palmate(v(25.8, 75.8), rad(-118), 6.6, 5, rad(170));
  const hang = stemAt(0.66), bunch = grapes(add(hang, v(0.1, 1.6)), rad(94), 3, 1.38, 0.88);
  const curl = tendril(stemAt(0.8), rad(-60), 2.1, 0.7, 5, rad(-85));
  const background = [
    ground(VIOLET),
    // flames behind the shoulders and the two lying along the horizon are left out
    { paths: sunRays({ c: sun, n: 20, r0, wavyLen: 12, wavy: 0.62, wave: 0.42, straight: 0.3 }).filter((_, k) => ![1, 19, 5, 15].includes(k)), fill: TAN },
    { paths: [circle(sun, r0 - 0.2)], stroke: TAN, sw: 0.9 },
    { paths: [polygon([v(0, yh), v(108, yh), v(108, 108), v(0, 108)])], fill: TAN },
    { paths: [polyline([v(0, yh + 1.6), v(108, yh + 1.6)])], stroke: VIOLET, sw: 0.5, cap: 'butt' },
    { paths: both([path([stem], false), curl]), stroke: VIOLET, sw: 0.6 },
    { paths: both([...leafL, ...bunch]), fill: VIOLET },
    { paths: both(bunch.lights), fill: TAN },
    { paths: both(leafL.veins), stroke: TAN, sw: 0.26 },
  ];
  const mf = monoFiddle(F, M), mb = monoBow(B, Mb);
  return { id: 'B', name: 'Poster halves', layers: { background, foreground: [...bw.items, ...fid.items], monochrome: [...clipOut(mf.guards, mb.items), ...mf.items] }, reach: reach([...fid.solids, ...bw.solids]) };
}

// ---- C: saltire — crossed, ink on paper ---------------------------------------------------
export function designC() {
  const F = fiddle();
  const tall = 63, s = tall / F.top, ang = rad(-45);
  // fiddle along the rising diagonal, scroll to the upper right, centred on the canvas
  const u = polar(1, ang), n = polar(1, ang + Math.PI / 2);
  const M = xf.basis(n, u, sub(C, mul(u, tall / 2)), s);
  const fid = fiddleItems(F, M, { ink: TAN, paper: VIOLET, halo: 1.0, string: 0.24, purfle: 0.3 });
  // bow on the other diagonal, across the strings between bridge and fingerboard
  const play = ap(M, v(0, (F.P.bridgeY + F.P.fbEnd) / 2 + 4));
  const { B, M: Mb } = placeBow(59, rad(-135), play, 'chord', { flip: true });
  const bw = bowItems(B, Mb, { ink: TAN, paper: VIOLET, halo: 0.9 });
  // a trio of rays in each quarter of the cross: flame, ray, flame
  // (only the rays that show whole: a full trio above and to the right, one ray left and below)
  const rays = sunRays({ c: C, n: 16, r0: 19, wavyLen: 11, wavy: 0.6, wave: 0.42, straight: 0.26 }).filter((_, k) => [0, 1, 3, 4, 5, 8, 12, 15].includes(k));
  const background = [ground(TAN), { paths: rays, fill: VIOLET }];
  const mf = monoFiddle(F, M), mb = monoBow(B, Mb);
  return { id: 'C', name: 'Saltire', layers: { background, foreground: [...fid.items, ...bw.items], monochrome: [...clipOut(mb.guards, mf.items), ...mb.items] }, reach: reach([...fid.solids, ...bw.solids]) };
}

// ---- D: close-up ------------------------------------------------------------------------
export function designD() {
  const F = fiddle();
  const s = 57 / F.P.H; // the body alone fills the safe zone
  const M = xf.compose(xf.scale(s), xf.flipY(), xf.move(54, 85.5));
  const fid = fiddleItems(F, M, { headless: true, halo: 1.3, string: 0.32, purfle: 0.42 });
  const over = ap(M, v(0, F.P.fbEnd + 50)); // bow across the fingerboard, clear of the f-holes
  const { B, M: Mb } = placeBow(61, rad(-32), over, 'chord', { stick0: 2.2, stick1: 1.4, hairW: 0.9, hairY: -4.4 });
  const bw = bowItems(B, Mb, { halo: 1.0 });
  const background = [
    ground(VIOLET),
    { paths: sunRays({ c: v(54, 50), n: 24, r0: 6, wavyLen: 0, straight: 0.5 }).filter((_, i) => i % 2 === 0), fill: TAN },
  ];
  const mf = monoFiddle(F, M, { headless: true }), mb = monoBow(B, Mb);
  return { id: 'D', name: 'Close-up', layers: { background, foreground: [...fid.items, ...bw.items], monochrome: [...clipOut(mb.guards, mf.items), ...mb.items] }, reach: reach([fid.solids[0], ...bw.solids]) };
}

// ---- E: wreath --------------------------------------------------------------------------
export function designE() {
  const F = fiddle(), M = upright(F, 62);
  const fid = fiddleItems(F, M);
  const cross = ap(M, v(0, F.P.H + 26));
  const { B, M: Mb } = placeBow(62, rad(-45), cross, 0.655);
  const bw = bowItems(B, Mb);
  // right-hand branch (mirrored for the left): up from under the fiddle round to one o'clock,
  // leaves set alternately along it and a bunch of grapes hanging from its tip
  const R = 27.6, a0 = rad(80), a1 = rad(-40); // screen angles, y down: 90° is straight down
  const stem = arcThrough(C, add(C, polar(R, a0)), add(C, polar(R, a1)), -1);
  const blades = [], ribs = [], N = 7;
  for (let i = 0; i < N; i++) {
    const t = 0.16 + (0.72 * i) / (N - 1), a = a0 + (a1 - a0) * t, p = add(C, polar(R, a)), h = a - Math.PI / 2;
    const lf = leaf(p, h + (i % 2 ? 1 : -1) * rad(36), 6.8 - 0.22 * i, 0.31);
    blades.push(lf.blade); ribs.push(lf.rib);
  }
  const tip = add(C, polar(R, a1)), g = grapes(add(tip, v(-1.6, 1.7)), rad(100), 3, 1.32, 0.88);
  const background = [
    ground(VIOLET),
    { paths: both([path([stem], false)]), stroke: TAN, sw: 0.7 },
    { paths: both([...blades, ...g]), fill: TAN },
    { paths: both(ribs), stroke: VIOLET, sw: 0.3 },
    { paths: both(g.lights), fill: VIOLET },
  ];
  const mf = monoFiddle(F, M), mb = monoBow(B, Mb);
  return { id: 'E', name: 'Wreath', layers: { background, foreground: [...bw.items, ...fid.items], monochrome: [...clipOut(mf.guards, mb.items), ...mf.items] }, reach: reach([...fid.solids, ...bw.solids]) };
}

// ---- F: fiddlehead — the scroll in close-up ------------------------------------------------
/** The scroll, pegs and neck with their crown of rays; the bow is added by each variant. */
function fiddlehead(rays = {}, dy = 0, dx = 0) {
  const F = fiddle({ scrollTurns: 9, scrollQ: 0.8, carveW: 7.5, neckW1: 28, neckW0: 34, lean: rad(9) });
  const P = F.P, s = 0.41;
  const M = xf.compose(xf.scale(s), xf.flipY(), xf.move(55.2 + dx, 21.2 + dy + F.top * s));
  const T = ps => xfAll(M, ps);
  const solids = T([F.head, ...F.pegs]).map(p => wound(p));
  const eye = ap(M, v(-6.5, F.throat.y + 22));
  const strings = F.strings.map(st => polyline([st.nut, lerp(st.nut, st.bridge, 0.5)]));
  const nut = polygon([v(-P.neckW1 / 2, F.nutY - 2), v(P.neckW1 / 2, F.nutY - 2), v(P.neckW1 / 2, F.nutY + 2), v(-P.neckW1 / 2, F.nutY + 2)]);
  // Rays round the scroll's eye. `keep(side, elev)` chooses them: side is 'L' or 'R' of the
  // eye, elev the ray's angle above the horizontal in degrees (negative: pointing down).
  const R = { n: 16, r0: 17.5, wavyLen: 11, wavy: 0.6, wave: 0.42, straight: 0.28, keep: (side, elev) => Math.abs(elev) < 30, ...rays };
  const { keep, ...shape } = R;
  const background = [
    ground(TAN),
    {
      paths: sunRays({ c: add(eye, R.nudge ?? v(0, 0)), ...(({ nudge, ...r }) => r)(shape) }).filter((_, k) => {
        const th = -90 + (k * 360) / R.n, up = -Math.sin(rad(th)), across = Math.cos(rad(th));
        return keep(across >= 0 ? 'R' : 'L', (Math.atan2(up, Math.abs(across)) * 180) / Math.PI);
      }),
      fill: VIOLET,
    },
  ];
  const head = [
    { paths: solids, stroke: TAN, sw: 2.2, join: 'round' },
    { paths: solids, fill: VIOLET },
    { paths: T([F.carve, F.slot, nut]), fill: TAN },
    { paths: T(strings), stroke: TAN, sw: 0.32, cap: 'butt' },
  ];
  return { F, M, s, background, head, solids, eye, nutAt: ap(M, v(0, F.nutY)) };
}

export function designF() {
  const f = fiddlehead();
  const { B, M: Mb } = placeBow(57, rad(-45), v(55.2, 72.5), 'chord');
  const bw = bowItems(B, Mb, { ink: TAN, paper: VIOLET, halo: 1.0 });
  return { id: 'F', name: 'Fiddlehead', layers: { background: f.background, foreground: [...f.head, ...bw.items], monochrome: [] }, reach: reach([...bw.solids, ...f.solids.slice(1)]) };
}

/**
 * A life-size bow beside the fiddlehead, one end in view. `k` is the bow's scale against the
 * head's (1 = the same millimetre); `anchor` is a point in the bow's frame and `at` where it
 * lands on the canvas; `ang` is the heading of button-to-tip; `hair` = 1 puts the hair to the
 * right of that heading, -1 to the left. The rest goes to bowLife (`end`, `cut`, `winding`, ...).
 */
function lifeBow(f, { k = 0.85, ang, anchor, at, hair = 1, halo = 1.0, mark = 0.42, ...shape }) {
  const B = bowLife(shape), s = f.s * k;
  const u = polar(1, ang), n = polar(1, ang - (hair * Math.PI) / 2); // +y, the stick's side
  const M = xf.basis(u, n, sub(at, add(mul(u, anchor.x * s), mul(n, anchor.y * s))), s);
  const cut = ap(M, B.cutAt);
  if (cut.x > 0 && cut.x < 108 && cut.y > 0 && cut.y < 108) throw new Error(`the bow is cut inside the canvas at ${cut.x.toFixed(1)}, ${cut.y.toFixed(1)}`);
  return { B, M, ends: xfAll(M, B.ends), ...bowItems(B, M, { ink: TAN, paper: VIOLET, halo, mark }) };
}
/** One bow placement beside the fiddlehead: lifeBow's options, plus `behind` the neck or in front. */
export function designFx({ id = 'Fx', name = '', behind = false, rays, ...place }) {
  const f = fiddlehead(rays), bw = lifeBow(f, place);
  return {
    id, name,
    layers: { background: f.background, foreground: behind ? [...bw.items, ...f.head] : [...f.head, ...bw.items], monochrome: [] },
    // the figure that has to stay inside the safe circle: the head, and the end of the bow in view
    reach: reach([...f.solids.slice(1), ...bw.ends]),
  };
}
// F1: the frog end, in front of the neck. The frog sits to the right under the pegs and the
// stick and hair run down across the strings and off the lower left.
export const designF1 = (o = {}) => designFx({ id: 'F1', name: 'Frog', end: 'frog', cut: 330, hairW: 3, ang: rad(145), anchor: v(17, 0), at: v(80, 54), hair: -1, ...o });
// F2: the tip end, in front of the neck, on the line of the first attempt.
export const designF2 = (o = {}) => designFx({ id: 'F2', name: 'Tip', end: 'tip', cut: 470, k: 1, heavy: 1.12, ang: rad(-35), anchor: v(724, 0), at: v(71.4, 58.2), hair: 1, ...o });
// F3: the frog end again, the bow tucked behind the neck. The winding would only peep out
// from behind the neck, so it is left off.
export const designF3 = (o = {}) => designFx({ id: 'F3', name: 'Tucked behind', end: 'frog', cut: 330, winding: false, hairW: 3, ang: rad(145), anchor: v(17, 0), at: v(80, 54), hair: -1, behind: true, ...o });

// F2 with a fuller sun: n rays round the scroll's eye, the whole upper half and one ray below
// the horizontal on each side. Flames are cut fatter and shorter as the rays get closer.
const crown = (n, straight, wavy, wavyLen) => ({ n, straight, wavy, wavyLen, keep: (side, elev) => elev > (-1.1 * 360) / n });
export const designF2a = (o = {}) => designF2({ id: 'F2a', name: 'Bold', rays: crown(24, 0.36, 0.8, 11), ...o });
export const designF2b = (o = {}) => designF2({ id: 'F2b', name: 'Full', rays: crown(32, 0.4, 0.85, 10), ...o });
export const designF2c = (o = {}) => designF2({ id: 'F2c', name: 'Dense', rays: crown(40, 0.42, 0.9, 9), ...o });

// F4: the scroll alone in its sun. F2b's ray spacing, no bow, the head moved down and right
// so the sun's centre lands on (54, 52), the middle of the canvas and a touch above. The
// rays keep to the upper half, ending in a level ray each side, and are centred on the
// volute's round, not its eye, so the band of paper between scroll and rays is even: the
// round's centre is 2.17 left of the eye and 2.21 below it.
const SUN = { n: 32, straight: 0.4, wavy: 0.85, wavyLen: 10, r0: 17, nudge: v(-2.17, 2.21), keep: (side, elev) => elev > -1 };
export function designF4({ id = 'F4', name = 'Scroll in splendour', dy = 18.64, dx = 3.63, rays = SUN } = {}) {
  const f = fiddlehead(rays, dy, dx);
  // what has to stay inside the safe circle: the pegs, and the head down to the nut
  const above = sample(f.solids[0]).filter(p => p.y <= f.nutAt.y + 1e-6).map(p => dist(p, C));
  return {
    id, name, eye: f.eye, nutAt: f.nutAt,
    layers: { background: f.background, foreground: f.head, monochrome: [] },
    reach: Math.max(reach(f.solids.slice(1)), ...above),
  };
}

// F5: F4 centred on the neck. The neck's axis runs down the canvas centre line (x = 54), so
// the scroll and its sun sit 4.83 to the left of it: the volute's round is that far off the
// neck's axis, because the head leans that way.
export const designF5 = (o = {}) => designF4({ id: 'F5', name: 'Centred on the neck', dx: -1.2, ...o });

export const ALL = [designA, designB, designC, designD, designE, designF];
