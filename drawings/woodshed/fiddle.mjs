// The fiddle, in its own frame: millimetres, y up, origin at the bottom centre of the body.
import {
  v, add, sub, mul, unit, polar, len, dist, rad, angleOf, leftOf, lerp, TAU,
  L, A, arcThrough, arcFromTangent, arcSag, circleCircle, lineCircleT, segEnd, segStart, segHeading,
  path, revPath, circle, polygon, Turtle, offset, strokeOutline, xf, xfPath, xfAll, revSeg, sample, gouge,
} from '../../woodcut-ornaments/kit.mjs';

/**
 * Body outline: nine arcs a side, tangent to one another except at the four corners. Each arc's centre
 * is found the way a compass finds it, from the circles it has to touch.
 */
export function bodyOutline(P) {
  const { H, Wl, Wu, waist, R1, r2, R3, Tl, al, du, Tu, R9, r10, R11 } = P;
  // Circle through tip T, tangent there to `heading` and curving to the right, that also
  // touches the circle (c, R) from outside: its radius follows from |T + r·n - c| = R + r.
  const flick = (T, heading, c, R) => {
    const n = polar(1, heading - Math.PI / 2), w = sub(T, c);
    const r = (w.x * w.x + w.y * w.y - R * R) / (2 * (R - (w.x * n.x + w.y * n.y)));
    return { c: add(T, mul(n, r)), r };
  };
  // Lower bout: bottom arc centred on the axis, a tighter arc out to the widest point,
  // a flatter arc up the flank, and a reverse arc that flicks out to the corner.
  const C1 = v(0, R1);
  const C2 = v(Wl - r2, R1 - Math.sqrt((R1 - r2) ** 2 - (Wl - r2) ** 2));
  const J12 = add(C1, mul(unit(sub(C2, C1)), R1));
  const J23 = v(Wl, C2.y);
  const C3 = v(Wl - R3, C2.y);
  const f4 = flick(Tl, al, C3, R3), C4 = f4.c;
  const J34 = add(C3, mul(unit(sub(C4, C3)), R3));
  // Waist: one arc through both corner tips whose innermost point is `waist` from the axis.
  // Its centre lies on the perpendicular bisector of the tips, at distance t along it.
  const m = lerp(Tl, Tu, 0.5), h = dist(Tl, Tu) / 2, d = unit(v(Tu.y - Tl.y, Tl.x - Tu.x));
  const a = m.x - waist, qa = 1 - d.x * d.x, qb = -2 * a * d.x, qc = h * h - a * a;
  const t = (-qb - Math.sqrt(qb * qb - 4 * qa * qc)) / (2 * qa);
  const C6 = add(m, mul(d, t)), R6 = dist(C6, Tl);
  // Upper bout, the same construction from the top down.
  const C11 = v(0, H - R11);
  const C10 = v(Wu - r10, H - R11 + Math.sqrt((R11 - r10) ** 2 - (Wu - r10) ** 2));
  const J1011 = add(C11, mul(unit(sub(C10, C11)), R11));
  const J910 = v(Wu, C10.y);
  const C9 = v(Wu - R9, C10.y);
  const f8 = flick(Tu, du, C9, R9), C8 = f8.c;
  const J89 = add(C9, mul(unit(sub(C8, C9)), R9));

  const right = [
    arcThrough(C1, v(0, 0), J12, 1), arcThrough(C2, J12, J23, 1), arcThrough(C3, J23, J34, 1),
    arcThrough(C4, J34, Tl, -1),
    arcThrough(C6, Tl, Tu, -1),
    arcThrough(C8, Tu, J89, -1),
    arcThrough(C9, J89, J910, 1), arcThrough(C10, J910, J1011, 1), arcThrough(C11, J1011, v(0, H), 1),
  ];
  for (const s of right) if (!(s.r > 0) || Math.abs(s.da) > Math.PI) throw new Error('body arc is degenerate');
  const left = right.map(s => revSeg(A(v(-s.c.x, s.c.y), s.r, Math.PI - s.a0, -s.da))).reverse();
  return { outline: path([...right, ...left], true), waistAt: v(C6.x - R6, C6.y), R6, r4: f4.r, r8: f8.r, widestLower: J23, widestUpper: J910 };
}

export const STRAD = {
  H: 356, Wl: 104, Wu: 84, waist: 56,
  R1: 209, r2: 71, R3: 81,
  Tl: v(90, 140), al: rad(55), du: rad(125), Tu: v(79, 228),
  R9: 75, r10: 60, R11: 111,
};

/** A plumper body than a Stradivari pattern, so the silhouette holds at 48 dp. */
export const PLUMP = {
  ...STRAD,
  Wl: 114, Wu: 93, waist: 60,
  R1: 235, r2: 77, R3: 84,
  Tl: v(98, 140), al: rad(50), du: rad(130), Tu: v(88, 228),
  R9: 76, r10: 65, R11: 122,
  // neck and head
  neckLen: 90, neckW0: 40, neckW1: 31, pegboxLen: 50, lean: rad(10),
  scrollR: 33, scrollQ: 0.78, scrollTurns: 7, carveW: 5.6,
  // fittings
  fbEnd: 214, fbW0: 46, fbW1: 24, bridgeY: 161, tailTop: 104,
  // f-holes: arc length above and below the notch, total turn of each half, stem width, eyes
  purfleInset: 7,
  fX: 44, fLean: rad(7), fUp: 13.5, fDown: 16.5, fTurn: rad(122), fW: 8, eyeUp: 5.2, eyeDown: 7,
};

/**
 * f-hole centreline, a steepened Euler spiral: three equal-length arcs each way from the
 * notch whose turn angles run 1 : 7 : 19, the gaps between consecutive cubes, so the heading
 * has turned k³ units after k arcs. (An Euler spiral proper is 1 : 3 : 5, heading ∝ k²; the
 * cubic keeps the stem straighter and the hook tighter.) Returns the right-hand hole.
 */
export function fHole(P) {
  const c = v(P.fX, P.bridgeY), up = Math.PI / 2 + P.fLean; // the top leans toward the axis
  const half = (len, dir) => {
    const t = new Turtle(c, dir > 0 ? up : up + Math.PI);
    for (const k of [1, 7, 19]) t.arc(len / ((k / 27) * P.fTurn), (k / 27) * P.fTurn);
    return t;
  };
  const top = half(P.fUp, 1), bottom = half(P.fDown, -1);
  const stem = path([...bottom.segs.map(revSeg).reverse(), ...top.segs], false);
  // eyes sit inside the curl, flush with the outer edge of the stem
  const eye = (t, r) => circle(add(t.p, polar(r - P.fW / 2, t.h + Math.PI / 2)), r);
  return { stem, outline: strokeOutline(stem, P.fW), eyes: [eye(top, P.eyeUp), eye(bottom, P.eyeDown)] };
}

/**
 * The head's construction lines: the back of the pegbox, the volute of quarter arcs whose
 * radii shrink by q, the throat where the volute comes back to the pegbox, and the channel
 * gouged between the turns.
 */
function headLines(P) {
  const yN = P.H + P.neckLen, x0 = P.neckW0 / 2, x1 = P.neckW1 / 2, y0 = P.H - 22;
  // right edge: neck, then the back of the pegbox leaning out, then the volute
  const t = new Turtle(v(x1, yN), Math.PI / 2 - P.lean);
  t.arc(P.pegboxLen / P.lean, P.lean); // straightens to vertical where the volute starts
  const spiralFrom = t.segs.length;
  for (let k = 0; k < P.scrollTurns; k++) t.arc(P.scrollR * P.scrollQ ** k, Math.PI / 2);
  // throat: where the volute comes back round to the left edge of the pegbox
  const xL = -x1;
  let throat = null, ti = -1, tt = 0;
  for (let i = spiralFrom + 2; i < t.segs.length && !throat; i++) {
    const s = t.segs[i];
    for (const u of lineCircleT(v(xL, 0), v(0, 1), s.c, s.r)) {
      const p = v(xL, u);
      let a = angleOf(sub(p, s.c)) - s.a0;
      while (a < 0) a += TAU;
      const f = a / s.da; // the volute's arcs all turn left, so da > 0
      if (f >= 0 && f <= 1 && !throat) { throat = p; ti = i; tt = f; }
    }
  }
  if (!throat) throw new Error('the volute never returns to the pegbox');
  const sThroat = t.segs[ti];
  // the channel cut between the turns: the same volute carried on inward from the throat
  // (it starts a little outside the throat so its mouth opens cleanly onto the background)
  const lead = (P.carveW * 0.9) / sThroat.r, aStart = sThroat.a0 + sThroat.da * tt - lead;
  const rest = [{ r: sThroat.r, turn: sThroat.da * (1 - tt) + lead }, ...t.segs.slice(ti + 1).map(s => ({ r: s.r, turn: s.da }))];
  const n = rest.length, hw = P.carveW / 2;
  const widths = rest.map((_, i) => (i === 0 ? hw : hw * (1 - (i - 1) / (n - 1)))).concat(0);
  const mouth = add(sThroat.c, polar(sThroat.r, aStart));
  const channel = gouge(mouth, aStart + Math.PI / 2, rest, widths);
  const slotW = P.neckW1 * 0.36, slot = path([
    L(v(-slotW / 2, yN + 5), v(-slotW / 2 * 0.8, throat.y - 7)),
    arcSag(v(-slotW / 2 * 0.8, throat.y - 7), v(slotW / 2 * 0.8, throat.y - 7), -slotW * 0.4),
    L(v(slotW / 2 * 0.8, throat.y - 7), v(slotW / 2, yN + 5)), L(v(slotW / 2, yN + 5), v(-slotW / 2, yN + 5)),
  ], true);
  return { yN, x0, x1, y0, segs: t.segs, spiralFrom, throat, ti, tt, sThroat, aStart, mouth, hw, channel, slot };
}

/** Neck, pegbox and scroll as a filled silhouette, with the channel and the slot to paint over it. */
export function head(P) {
  const { yN, x0, x1, y0, segs, throat, ti, tt, sThroat, channel, slot } = headLines(P);
  const outer = [...segs.slice(0, ti), A(sThroat.c, sThroat.r, sThroat.a0, sThroat.da * tt)];
  const silhouette = path([
    L(v(-x0, y0), v(-x1, yN)), L(v(-x1, yN), throat),
    ...outer.map(revSeg).reverse(),
    L(v(x1, yN), v(x0, y0)), L(v(x0, y0), v(-x0, y0)),
  ], true);
  const top = Math.max(...sample(silhouette).map(p => p.y));
  return { silhouette, carve: channel.outline, slot, nutY: yN, top, throat };
}

/**
 * The same head as ink with real openings, so it needs nothing painted over it and no clip:
 *  - `scroll`: pegbox and volute in one outline. The channel is an inlet of that outline: up
 *    the pegbox's left wall to where the channel's outer edge crosses it, in along that edge
 *    to the channel's point, back out along its inner edge, across the mouth to the volute's
 *    rim, and home round the rim and down the pegbox's back.
 *  - `slot`: the pegbox opening, a hole (wind it against `scroll`).
 *  - `neck`: five strips, the paper between them being the four strings.
 * The nut is the gap of `nutGap` between scroll and neck. `stringW` is the width of a string
 * gap and `neckDrawn` how far below the nut the neck is drawn.
 */
export function headInk(P, { nutGap = 4, stringW = 0.78, neckDrawn = 90 } = {}) {
  const { yN, x0, x1, y0, segs, spiralFrom, throat, ti, tt, sThroat, channel, slot } = headLines(P);
  const g = nutGap / 2, c = sThroat.c, r = sThroat.r;
  // The channel's outer edge leaves the mouth outside the pegbox and crosses its left wall
  // at W, below the throat. Its two edges are tangent chains of their own (see `gouge`), and
  // the mouth's cap runs through the centreline's start, which lies on the volute's rim.
  const outerEdge = channel.left.map(revSeg).reverse(), innerEdge = channel.right; // mouth -> point, point -> mouth
  // W: the first crossing of the pegbox wall along the outer edge, walking in from the mouth
  let W = null, wi = -1, wSeg = null;
  for (let i = 0; i < outerEdge.length && !W; i++) {
    const s = outerEdge[i];
    if (s.k !== 'A') continue;
    const hits = lineCircleT(v(-x1, 0), v(0, 1), s.c, s.r).map(u => {
      let a = (angleOf(sub(v(-x1, u), s.c)) - s.a0) * Math.sign(s.da);
      while (a < 0) a += TAU;
      return { u, a };
    }).filter(h => h.a > 0 && h.a < Math.abs(s.da)).sort((p, q) => p.a - q.a);
    if (hits.length) { W = v(-x1, hits[0].u); wi = i; wSeg = A(s.c, s.r, s.a0 + Math.sign(s.da) * hits[0].a, s.da - Math.sign(s.da) * hits[0].a); }
  }
  if (!W) throw new Error('the channel misses the pegbox wall');
  const first = outerEdge[0];
  if (!(W.y < throat.y && W.y > yN + g)) throw new Error('the channel mouth is off the pegbox wall');
  // The mouth's cap runs from the inner edge's end out across the volute's rim; S is where it
  // crosses the rim, and the rim is kept from there back.
  const CI = segEnd(innerEdge[innerEdge.length - 1]), CO = segStart(first);
  const rimAll = [...segs.slice(spiralFrom, ti), A(c, r, sThroat.a0, sThroat.da * tt)]; // volute start -> throat
  let S = null, si = -1, sf = 0;
  for (let i = rimAll.length - 1; i >= 0 && !S; i--) {
    const arc = rimAll[i];
    for (const u of lineCircleT(CI, sub(CO, CI), arc.c, arc.r)) {
      const q = lerp(CI, CO, u);
      let a = angleOf(sub(q, arc.c)) - arc.a0;
      while (a < -1e-12) a += TAU;
      if (u > 0 && u < 1 && a <= arc.da + 1e-12 && !S) { S = q; si = i; sf = a / arc.da; }
    }
  }
  if (!S) throw new Error('the mouth cap misses the rim');
  // the back of the pegbox, cut level with the top of the nut
  const back = segs[0], uB = (yN + g - back.c.y) / back.r;
  const aB = Math.asin(uB), BR = add(back.c, polar(back.r, aB));
  if (Math.abs(BR.y - (yN + g)) > 1e-6 || !(aB > back.a0 && aB < back.a0 + back.da)) throw new Error('the nut does not cut the back of the pegbox');
  const rim = [...rimAll.slice(0, si), A(rimAll[si].c, rimAll[si].r, rimAll[si].a0, rimAll[si].da * sf)]; // the volute's rim as far as the mouth
  const scroll = path([
    L(v(-x1, yN + g), W),
    wSeg, ...outerEdge.slice(wi + 1),
    ...innerEdge,
    L(CI, S),
    ...rim.map(revSeg).reverse(),
    A(back.c, back.r, back.a0 + back.da, aB - (back.a0 + back.da)),
    L(BR, v(-x1, yN + g)),
  ], true);
  // Neck: its edges flare from x1 at the nut to x0 at the body. A string runs straight from
  // the nut to the bridge; its gap is the band of width stringW about that line.
  const yT = yN - g, yB = yN - neckDrawn, yBridge = P.bridgeY;
  const edgeAt = (side, y) => side * (x1 + ((x0 - x1) * (yN - y)) / (yN - y0));
  const stringAt = (i, off, y) => {
    const xn = (i - 1.5) * 5.2, xb = (i - 1.5) * 10.5, slope = (xb - xn) / (yBridge - yN);
    // the line offset sideways by `off`, measured square to the string
    return xn + slope * (y - yN) + off * Math.hypot(1, slope);
  };
  const lines = [y => edgeAt(-1, y)];
  for (let i = 0; i < 4; i++) lines.push(y => stringAt(i, -stringW / 2, y), y => stringAt(i, stringW / 2, y));
  lines.push(y => edgeAt(1, y));
  const neck = [];
  for (let k = 0; k < lines.length; k += 2) {
    const l = lines[k], rr = lines[k + 1];
    neck.push(polygon([v(l(yT), yT), v(l(yB), yB), v(rr(yB), yB), v(rr(yT), yT)]));
  }
  return { scroll, slot, neck, nutY: yN, throat, W, mouth: S, volute: { start: segEnd(back), R: P.scrollR, q: P.scrollQ } };
}

/** Four pegs, two a side: a shaft and a round head. */
export function pegs(P) {
  const yN = P.H + P.neckLen, x1 = P.neckW1 / 2, out = [];
  const peg = (side, y) => {
    const xa = side * (x1 - 2), xb = side * (x1 + 9), w = 2.6, r = 6.4;
    out.push(polygon([v(xa, y - w), v(xb, y - w), v(xb, y + w), v(xa, y + w)]), circle(v(side * (x1 + 9 + r - 1), y), r));
  };
  peg(-1, yN + 9); peg(-1, yN + 27); peg(1, yN + 18); peg(1, yN + 36);
  return out;
}

export function fittings(P) {
  const yN = P.H + P.neckLen;
  const fingerboard = path([
    L(v(-P.fbW1 / 2, yN), v(-P.fbW0 / 2, P.fbEnd)),
    arcSag(v(-P.fbW0 / 2, P.fbEnd), v(P.fbW0 / 2, P.fbEnd), -2.5),
    L(v(P.fbW0 / 2, P.fbEnd), v(P.fbW1 / 2, yN)), L(v(P.fbW1 / 2, yN), v(-P.fbW1 / 2, yN)),
  ], true);
  const bw = 48, bh = 5;
  const bridge = polygon([v(-bw / 2, P.bridgeY - bh / 2), v(bw / 2, P.bridgeY - bh / 2), v(bw / 2 - 2, P.bridgeY + bh / 2), v(-bw / 2 + 2, P.bridgeY + bh / 2)]);
  const tw = 23, bwid = 9, yb = 16;
  const tailpiece = path([
    arcSag(v(-tw, P.tailTop), v(tw, P.tailTop), 4),
    L(v(tw, P.tailTop), v(bwid, yb)),
    arcSag(v(bwid, yb), v(-bwid, yb), 7),
    L(v(-bwid, yb), v(-tw, P.tailTop)),
  ], true);
  // strings: nut -> bridge -> tailpiece, fanning out to the bridge
  const xs = (spread, i) => (i - 1.5) * spread;
  const strings = [0, 1, 2, 3].map(i => ({
    nut: v(xs(5.2, i), yN), fbEnd: null, bridge: v(xs(10.5, i), P.bridgeY), tail: v(xs(8, i), P.tailTop),
  }));
  for (const s of strings) s.fbEnd = lerp(s.nut, s.bridge, (yN - P.fbEnd) / (yN - P.bridgeY));
  return { fingerboard, bridge, tailpiece, strings };
}

export function fiddle(over = {}) {
  const P = { ...PLUMP, ...over };
  const body = bodyOutline(P), h = head(P), f = fHole(P), fit = fittings(P);
  const mirror = p => xfPath(xf.flipX(), p);
  return {
    P, body: body.outline, waistAt: body.waistAt,
    head: h.silhouette, carve: h.carve, slot: h.slot, nutY: h.nutY, top: h.top, throat: h.throat,
    ink: o => headInk(P, o),
    longNeck: polygon([v(-P.neckW0 / 2, P.H - 22), v(P.neckW0 / 2, P.H - 22), v(P.neckW0 / 2 - 6, P.H + 400), v(-P.neckW0 / 2 + 6, P.H + 400)]),
    pegs: pegs(P),
    fHoles: [f.outline, ...f.eyes, mirror(f.outline), ...f.eyes.map(mirror)],
    ...fit,
  };
}
