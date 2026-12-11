// E6 — The Kiss, after Munch's etching (1895), as a woodcut.
//
// ONE IDEA: the contours echo. Every body contour is a designed curve, and each is repeated as a
// family of exact parallels (tone.mjs `follow`) that thin with distance: inward as the modelling of
// the body the contour belongs to, outward into the window and the room as answering strokes. The
// sheet is organised by the lovers' outlines the way rings organise a pond.
//
// MASSES: (1) the room is the uncut block, opened only by thin white echoes of the couple;
//         (2) the window is cut out of it and carries the same echoes in ink, dense at the bodies
//         and thinning to the curtains; (3) two bodies, each its own paper shape with its own
//         contours: HE at left, from behind, shaded deep from his back (he is the darker one);
//         SHE at right, facing him, left almost clean; his arm crosses her, her hand lies on him;
//         (4) one fall of hair, solid ink, over both heads.
//
// Departures on purpose: the far street is reduced to five lit panes; the sill is a ledge and a
// lit face; his body is pushed darker than hers so the two read apart at 360 px.
import { v, polygon, path, L, A, revPath, unit, leftOf, sub, add, mul, segPoint, segStart, segEnd, dist } from '../../woodcut-ornaments/kit.mjs';
import { pen } from '../../woodcut-ornaments/scene.mjs';
import { fit, band, curves, segDistance } from '../../woodcut-ornaments/fit.mjs';
import { union, subtract, intersect, clip, meet } from '../../woodcut-ornaments/region.mjs';
import { engrave, follow } from '../../woodcut-ornaments/tone.mjs';

const W = 1000, H = 1222, TOL = 0.3;
const P = pts => pts.map(([x, y]) => v(x, y));
const open = (pts, tol = TOL) => fit(curves.through(P(pts)), tol, { pieces: pts.length });
const closedThrough = pts => fit(curves.through(P(pts), true), TOL, { pieces: pts.length, closed: true });
const poly = pts => polygon(P(pts));
const clamp = t => Math.min(1, Math.max(0, t));
const smooth = (a, b, x) => { const k = clamp((x - a) / (b - a)); return k * k * (3 - 2 * k); };
/** A closed region from exact contour paths joined by straight (hidden) runs through `via` points. */
const regionOf = (...parts) => {
  const segs = [];
  let at = null;
  for (const part of parts) {
    if (Array.isArray(part)) { const q = v(part[0], part[1]); if (at) segs.push(L(at, q)); at = q; continue; }
    const s0 = part.segs[0], start = s0.k === 'L' ? s0.p0 : v(s0.c.x + s0.r * Math.cos(s0.a0), s0.c.y + s0.r * Math.sin(s0.a0));
    if (at && Math.hypot(at.x - start.x, at.y - start.y) > 1e-9) segs.push(L(at, start));
    segs.push(...part.segs);
    const e = part.segs.at(-1);
    at = e.k === 'L' ? e.p1 : v(e.c.x + e.r * Math.cos(e.a0 + e.da), e.c.y + e.r * Math.sin(e.a0 + e.da));
  }
  const s0 = segs[0], start = s0.k === 'L' ? s0.p0 : v(s0.c.x + s0.r * Math.cos(s0.a0), s0.c.y + s0.r * Math.sin(s0.a0));
  if (Math.hypot(at.x - start.x, at.y - start.y) > 1e-9) segs.push(L(at, start));
  return path(segs, true);
};

// ---- the room ----------------------------------------------------------------------------------
const frame = [poly([[0, 0], [W, 0], [W, H], [0, H]])];
const glass = [poly([[225, 0], [716, 0], [858, 715], [55, 715]])];
const ledge = [poly([[55, 715], [858, 715], [878, 742], [46, 742]])];
const sillFace = [poly([[46, 742], [878, 742], [945, 832], [18, 832]])];
const mullion = [poly([[465, 0], [527, 0], [527, 128], [465, 128]])];
const panes = [[589, 138, 618, 189], [658, 160, 695, 240], [662, 313, 687, 364], [749, 320, 764, 393], [738, 473, 767, 553]];
const rect = ([x0, y0, x1, y1], m = 0) => poly([[x0 - m, y0 - m], [x1 + m, y0 - m], [x1 + m, y1 + m], [x0 - m, y1 + m]]);

// ---- the contours: designed curves through points measured on the plate -------------------------
// HIS back, travelling down: crown, nape, shoulder, the long back, its hollow, buttock, the back
// of the thigh to the knee pit, the calf
const backPts = [[395, 192], [350, 215], [320, 250], [300, 277], [240, 337], [213, 417], [207, 497], [220, 577], [240, 657], [250, 723], [253, 760], [262, 806], [287, 850], [333, 883], [373, 923], [420, 977], [460, 1017], [470, 1080], [452, 1140], [428, 1215], [420, 1250]];
const back = open(backPts);
// his hip, thigh front, knee and shin, travelling down (her belly and leg lie to its right)
const front = open([[500, 750], [520, 820], [560, 900], [590, 1000], [582, 1050], [560, 1100], [533, 1215], [526, 1250]]);
// his arm: the outer edge of the upper arm, round the elbow, and the under edge of the forearm
const armUnder = open([[392, 468], [430, 556], [460, 646], [473, 712], [500, 748], [570, 728], [622, 690], [656, 640]]);
// the upper arm's front edge down to the crook; the forearm's top edge out to her waist
const armInner = open([[440, 440], [480, 507], [503, 570], [508, 622], [500, 673]]);
const armTop = open([[500, 673], [550, 628], [600, 578], [648, 546]]);
// the crease of his flank, from the hollow of the back to the elbow
const flank = open([[318, 560], [350, 604], [400, 683], [452, 742], [490, 762]]);
// HER side, travelling down: under the hair, the waist, the hip, the leg
const side = open([[648, 500], [640, 540], [627, 580], [613, 657], [645, 737], [660, 817], [660, 883], [647, 983], [627, 1083], [600, 1215], [593, 1250]]);
const breast = open([[578, 468], [562, 492], [538, 524], [503, 574]]);
const shoulder = open([[590, 476], [598, 438], [622, 419], [644, 436], [652, 486]]);
// the fold under his buttock
const fold = open([[296, 866], [336, 874], [376, 860]]);
const hand = open([[430, 436], [400, 432], [364, 434], [328, 447]]);

// the regions each body owns (straight runs are hidden under what lies in front)
const hers = [regionOf(side, [500, 1250], [480, 760], [450, 600], [430, 440], [425, 300], [620, 300])];
const his = [regionOf(back, revPath(front), [470, 600], [440, 440], [430, 330])];
const arm = intersect([regionOf(armUnder, [648, 546], revPath(armTop), revPath(armInner), [440, 440])], union(his, hers));
const hairMass = closedThrough([[395, 190], [440, 160], [500, 150], [560, 180], [600, 230], [640, 300], [668, 370], [682, 440], [680, 510], [672, 560], [660, 522], [656, 476], [648, 430], [622, 406], [597, 422], [584, 462], [570, 498], [540, 520], [544, 470], [540, 420], [528, 376], [505, 338], [470, 320], [440, 318], [412, 300], [392, 262], [384, 222]]);
// the under edge of the hair over the two faces, travelling right: its echoes are their shadow
const brow = open([[392, 262], [412, 300], [440, 318], [470, 320], [505, 338], [528, 376], [540, 420]]);
const figure = union(union(his, hers), [hairMass]);

// the whole couple's outline, travelling up her side, over the hair and down his back: the guide
// of the outward echoes (outside is on the left of travel)
const outline = open([[592, 1340], [594, 1250], [600, 1215], [627, 1083], [647, 983], [660, 883], [660, 817], [645, 737], [616, 665], [622, 610], [655, 572], [678, 520], [682, 440], [668, 370], [640, 300], [600, 230], [560, 180], [500, 150], [440, 160], [395, 190], [350, 215], [320, 250], [300, 277], [240, 337], [213, 417], [207, 497], [220, 577], [240, 657], [250, 723], [253, 760], [262, 806], [287, 850], [333, 883], [373, 923], [420, 977], [460, 1017], [470, 1080], [452, 1140], [428, 1215], [420, 1250], [414, 1340]], 0.6);

// ---- echoes -----------------------------------------------------------------------------------
/**
 * The parallels of `guide` on one side (sgn +1 left of travel, -1 right) at d0, d0 + sp, ...,
 * n of them, as lines whose width is tone(d, p) * sp: the echo of a contour.
 */
const echo = (guide, sgn, d0, n, sp, tone, colour, opts = {}) => {
  const gs = [], ds = [];
  for (let i = 0; i < n; i++) { const d = d0 + i * sp; for (const g of opts.trim ? parallel(guide, sgn * d) : follow(guide, sgn * d, sgn * d, sp)) { gs.push(g); ds.push(d); } }
  return engrave(gs, (p, k) => tone(ds[k], p), { spacing: sp, colour, min: 1.1, levels: 10, step: sp * 1.5, ...opts });
};
/**
 * The exact parallel of a smooth chain at distance d (left of travel), trimmed where it folds:
 * every arc's parallel is its concentric arc, the chain of them is cut at its own crossings, and
 * only the pieces that really lie d from the guide are kept, so a hollow in the contour becomes a
 * crease in its echo. (kit `offset` leaves loops on a fitted chain past a hollow's radius.)
 */
const parallel = (guide, d) => {
  const raw = [];
  for (const s of guide.segs) {
    if (s.k === 'L') { const m = mul(unit(leftOf(sub(s.p1, s.p0))), d); raw.push(L(add(s.p0, m), add(s.p1, m))); continue; }
    const r = s.r - Math.sign(s.da) * d;
    if (Math.abs(r) < 1e-6) continue;
    raw.push(r > 0 ? A(s.c, r, s.a0, s.da) : A(s.c, -r, s.a0 + Math.PI, s.da));
  }
  const cuts = raw.map(() => [0, 1]);
  for (let i = 0; i < raw.length; i++) for (let j = i + 1; j < raw.length; j++) for (const m of meet(raw[i], raw[j])) { cuts[i].push(m.ts); cuts[j].push(m.tt); }
  const far = q => { for (const s of guide.segs) if (segDistance(s, q) < Math.abs(d) - 0.02) return false; return true; };
  const runs = [];
  let run = [];
  raw.forEach((s, i) => {
    const c = [...new Set(cuts[i])].sort((x, y) => x - y);
    for (let k = 0; k + 1 < c.length; k++) {
      if (c[k + 1] - c[k] < 1e-9) continue;
      const piece = s.k === 'L' ? L(segPoint(s, c[k]), segPoint(s, c[k + 1])) : A(s.c, s.r, s.a0 + s.da * c[k], s.da * (c[k + 1] - c[k]));
      if (!far(segPoint(piece, 0.5))) continue;
      if (run.length && dist(segEnd(run.at(-1)), segStart(piece)) > 1e-6) { runs.push(run); run = []; }
      run.push(piece);
    }
  });
  if (run.length) runs.push(run);
  return runs.map(r => path(r, false));
};
const swell = (w0, w1, lift = 0.6) => s => Math.max(1, (w0 + (w1 - w0) * s) * Math.sin(Math.PI * s) ** lift);
const gouge = (p, w0, w1, lift) => band(p, swell(w0, w1, lift), TOL);

export function draw(ink = '#13161C', paper = '#EDD9C6') {
  const { fill, cut } = pen(ink, paper);
  const items = [];
  const near = (x, y, r) => p => clamp(1.3 - Math.hypot(p.x - x, p.y - y) / r);

  // 1. the uncut block, opened by white echoes of the couple that thin as they leave it
  items.push(fill(frame));
  const rings = [], ringD = [];
  for (let d = 24; d <= 560; d += 12) for (const p of clip(parallel(outline, d), frame)) { rings.push(p); ringD.push(d); }
  const lay = (region, tone, colour) => {
    const ps = [], ds = [];
    rings.forEach((r, i) => { for (const p of clip([r], region)) { ps.push(p); ds.push(ringD[i]); } });
    const by = new Map();
    ps.forEach((p, k) => { const w = Math.round(tone(ds[k]) * 12 * 5) / 5; if (w >= 0.6) by.set(w, [...(by.get(w) ?? []), p]); });
    return [...by].map(([sw, paths]) => ({ paths, stroke: colour, sw, cap: 'butt' }));
  };
  const paneFrames = panes.map(r => rect(r, 6));
  const dark = union(subtract(subtract(frame, glass), union(sillFace, ledge)), mullion);
  items.push(...lay(dark, d => 0.24 * Math.exp(-d / 120) + 0.04, paper));

  // 2. the window, cut out of the block: the same echoes in ink, dense at the bodies
  const lit = subtract(subtract(glass, mullion), paneFrames);
  items.push(cut(lit), ...lay(lit, d => 0.58 * Math.exp(-d / 130) + 0.1, ink), cut(panes.map(r => rect(r))));
  // the sill: a dark ledge, and its lit face carrying the echoes heavier
  items.push(cut(sillFace), ...lay(sillFace, d => 0.62 - 0.2 * Math.exp(-d / 120), ink));

  // 3. HER body, facing him: paper, with short echoes of her own contours
  items.push(cut(hers));
  items.push({ clip: hers, items: [
    ...echo(side, 1, 7, 6, 8, (d, p) => 0.5 * (1 - d / 56) ** 1.3 * (p.y < 660 ? 0.6 : smooth(730, 800, p.y)) * (d > 36 ? 1 - smooth(960, 1040, p.y) : 1), ink),
    ...echo(breast, 1, 7, 5, 8, (d, p) => 0.42 * (1 - d / 48), ink),
    ...echo(shoulder, 1, 7, 2, 8, (d, p) => 0.3 * (1 - d / 30), ink),
    // the shade his hip and his forearm throw on her belly and thigh
    ...echo(front, -1, 8, 7, 8, (d, p) => 0.7 * (1 - d / 64) ** 1.2 * (1 - 0.6 * smooth(900, 1010, p.y)) * (d > 36 ? 1 - smooth(940, 1010, p.y) : 1), ink),
    ...echo(armUnder, 1, 8, 5, 8, (d, p) => 0.55 * (1 - d / 50) * smooth(520, 560, p.x), ink),
    ...echo(brow, 1, 5, 13, 8, (d, p) => 0.7 * (1 - d / 112) ** 0.8 * smooth(392, 426, p.x), ink, { trim: true }),
  ] });

  // 4. HIS body, from behind: deep echoes of the back, thinning inward
  items.push(cut(his));
  items.push({ clip: his, items: [
    ...echo(back, -1, 7, 16, 8, (d, p) => (0.66 * clamp(1 - d / (135 - 85 * smooth(960, 1040, p.y))) ** 1.4) * Math.max(0.55 + 0.45 * smooth(430, 640, p.y), 1 - smooth(250, 290, p.y)), ink),
    ...echo(flank, 1, 7, 5, 8, (d, p) => 0.5 * (1 - d / 48), ink),
    ...echo(front, 1, 7, 6, 8, (d, p) => (0.5 + 0.2 * smooth(1000, 1080, p.y)) * (1 - d / 56) * smooth(780, 900, p.y), ink),
    ...echo(armUnder, 1, 7, 4, 8, (d, p) => 0.5 * (1 - d / 40) * (1 - smooth(470, 500, p.x)) * smooth(470, 540, p.y), ink),
    ...echo(brow, 1, 5, 13, 8, (d, p) => 0.7 * (1 - d / 112) ** 0.8 * smooth(392, 426, p.x), ink, { trim: true }),
  ] });

  // 5. his arm, across her: its own shape, turned by echoes of both edges
  items.push(cut(arm));
  items.push({ clip: arm, items: [
    ...echo(armUnder, -1, 7, 4, 8, (d, p) => 0.6 * (1 - d / 40) * smooth(470, 560, p.y), ink),
    ...echo(armTop, 1, 7, 2, 8, (d, p) => 0.3 * (1 - d / 26), ink),
    ...echo(armInner, 1, 7, 2, 8, (d, p) => 0.3 * (1 - d / 26) * smooth(450, 520, p.y), ink),
  ] });

  // his ear, cleared out of the hair of his head
  items.push(cut([closedThrough([[374, 246], [352, 250], [339, 272], [346, 298], [364, 302], [376, 280]])]));

  // 6. her hand on his back
  items.push(cut([band(hand, s => 30 * (1 - 0.55 * s), TOL)]));

  // 7. the contours: swelling gouges, heaviest on his back, away from the light
  items.push(fill([
    gouge(back, 20, 12, 0.35),
    gouge(side, 10, 9, 0.4),
    gouge(front, 10, 8, 0.5),
    gouge(armUnder, 13, 8, 0.5),
    gouge(armInner, 9, 12, 0.5),
    gouge(armTop, 10, 4, 0.5),
    gouge(flank, 4, 9, 0.6),
    gouge(fold, 5, 2, 0.7),
    gouge(breast, 3, 8, 0.6),
    gouge(shoulder, 5, 5, 0.6),
    gouge(open([[432, 424], [400, 420], [366, 422], [326, 442]]), 5, 4, 0.6),
    gouge(open([[326, 449], [364, 449], [400, 448], [428, 452]]), 5, 6, 0.6),
    gouge(open([[344, 440], [372, 436], [398, 438]]), 2.5, 2.5, 0.6),
    // his ear
    gouge(open([[374, 246], [352, 250], [339, 272], [346, 298], [364, 302], [372, 288]]), 6, 4, 0.5),
    gouge(open([[362, 264], [352, 276], [358, 290]]), 3, 3, 0.6),
  ]));

  // 8. the hair: one dark fall over both heads, opened by echoes of its own outline
  const strand = (pts, w) => band(open(pts), s => Math.max(0.8, w * (1 - s) ** 0.7), TOL);
  items.push(fill([hairMass]));
  for (const [pts, w] of [
    [[[432, 308], [424, 362], [432, 410], [448, 446]], 18],
    [[[470, 312], [482, 362], [487, 408], [478, 444]], 22],
    [[[664, 480], [676, 540], [668, 604]], 22],
  ]) items.push(fill([strand(pts, w)]));
  const hairTop = open([[384, 250], [395, 190], [440, 160], [500, 150], [560, 180], [600, 230], [640, 300], [668, 370], [682, 440], [680, 510], [672, 558]]);
  items.push({ clip: [hairMass], items: echo(hairTop, -1, 12, 5, 12, (d, p) => 0.3 * (1 - d / 80), paper) });

  return { box: [0, 0, W, H], inks: { ink, paper }, items };
}
