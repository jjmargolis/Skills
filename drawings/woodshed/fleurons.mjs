// Woodshed's fleurons: ornaments for the phone app's empty space, in the launcher icon's
// language. build(ink, paper) returns groups of candidates; each candidate is a function
// returning an ornament {items, w, h}.
//   C centrepieces, P from the poster, T tailpieces, R rules: the first sheet, six each.
//   V: later rounds, keyed by code (T4a-c, R5a-c, S1-3, E1-3, M1-6).
import { v, add, polar, rad, lerp, TAU, L, arcSag, arcThrough, path, circle, polygon, polyline, Turtle, xf, xfAll, wound, mirrorX, segHeading } from '../../woodcut-ornaments/kit.mjs';
import { sunRays, smallSun, leaf, sprig, grapes, tendril, palmate, rinceau, loops, swell, lozenge } from '../../woodcut-ornaments/parts.mjs';
import { pen, xfItems } from '../../woodcut-ornaments/scene.mjs';
import { fiddle } from './fiddle.mjs';
import { bow } from './bow.mjs';

const O = v(0, 0);
const both = ps => [...ps, ...mirrorX(ps)];
const open = segs => path(segs, false);

export function build(ink, paper) {
  const { fill, cut, line } = pen(ink, paper);
  const C = {}, T = {}, R = {};

  // ---- centrepieces, 100 x 100 ----------------------------------------------------------
  C.sun = () => ({ w: 100, h: 100, items: [
    fill(sunRays({ c: O, n: 16, r0: 17, rOut: 44, wavyLen: 22, wavy: 0.62, wave: 0.42, straight: 0.3 })),
    line([circle(O, 14.2)], 1.3), fill([circle(O, 10.2)]),
  ] });
  C.scroll = () => {
    const F = fiddle({ scrollTurns: 9, scrollQ: 0.8, carveW: 7.5, neckW1: 28, neckW0: 34, lean: rad(9) });
    const s = 0.4, M = xf.compose(xf.scale(s), xf.flipY(), xf.move(1, -36 + F.top * s));
    const X = ps => xfAll(M, ps), solids = X([F.head, ...F.pegs]).map(p => wound(p));
    const eye = v(-1.6, -18), yCut = 38;
    const strings = F.strings.map(st => polyline([st.nut, lerp(st.nut, st.bridge, 0.5)]));
    return { w: 100, h: 100, items: [
      fill(sunRays({ c: eye, n: 16, r0: 18, wavyLen: 11, wavy: 0.6, wave: 0.42, straight: 0.28, rOut: 31 }).filter((_, k) => (k >= 2 && k <= 6) || (k >= 10 && k <= 14))),
      { clip: [polygon([v(-50, -50), v(50, -50), v(50, yCut), v(-50, yCut)])], items: [fill(solids), cut(X([F.carve, F.slot])), line(X(strings), 0.45, paper)] },
      fill([swell(v(-26, yCut + 4), v(26, yCut + 4), 2)]),
    ] };
  };
  C.wreath = () => {
    const Rw = 33, a0 = rad(78), a1 = rad(-52);
    const stem = arcThrough(O, polar(Rw, a0), polar(Rw, a1), -1), blades = [], ribs = [], N = 8;
    for (let i = 0; i < N; i++) {
      const t = 0.1 + (0.8 * i) / (N - 1), a = a0 + (a1 - a0) * t, h = a - Math.PI / 2;
      const lf = leaf(polar(Rw, a), h + (i % 2 ? 1 : -1) * rad(38), 12 - 0.5 * i, 0.31);
      blades.push(lf.blade); ribs.push(lf.rib);
    }
    const g = grapes(add(polar(Rw, a1), v(-3, 3)), rad(100), 3, 2.5, 0.88);
    return { w: 100, h: 100, items: [
      line(both([open([stem])]), 1.1), fill(both([...blades, ...g])), line(both(ribs), 0.5, paper), cut(both(g.lights)),
      fill(smallSun(O, 6.5, 15, 8)), fill([circle(O, 4.2)]),
    ] };
  };
  C.grapes = () => {
    const top = v(0, -4), g = grapes(top, rad(90), 5, 4.6, 0.88);
    const lf = palmate(v(0, -16), rad(-90), 26, 5, rad(170), 0.3);
    return { w: 100, h: 100, items: [
      line([polyline([v(0, -17), v(0, -6)])], 1.4),
      line(both([tendril(v(2, -15), rad(-8), 15, 0.7, 7, rad(84))]), 1.1),
      fill([...lf, ...g]), line(lf.veins, 0.6, paper), cut(g.lights),
    ] };
  };
  C.fholes = () => {
    const F = fiddle(), P = F.P, s = 0.66, M = xf.compose(xf.move(0, -P.bridgeY + 2), xf.scale(s), xf.flipY());
    const X = ps => xfAll(M, ps);
    const strings = F.strings.map(st => polyline([lerp(st.bridge, st.nut, 0.14), st.bridge, lerp(st.bridge, st.tail, 0.42)]));
    return { w: 100, h: 100, items: [fill(X([...F.fHoles, F.bridge]).map(p => wound(p))), line(X(strings), 0.8), fill(smallSun(v(0, -34), 4.6, 11, 8)), fill([circle(v(0, -34), 2.8)]), fill([swell(v(-26, 40), v(26, 40), 2)])] };
  };
  C.bows = () => {
    const B = bow(96), place = flip => xf.compose(xf.move(-48, 0), xf.rot(rad(-32)), flip ? xf.flipX() : xf.id(), xf.move(0, 8));
    const one = (M, back) => [
      ...(back ? [] : [{ paths: xfAll(M, B.solids).map(p => wound(p)), stroke: paper, sw: 3.2, join: 'round' }]),
      fill(xfAll(M, B.solids).map(p => wound(p))), cut(xfAll(M, [B.eye])), line(xfAll(M, B.wraps), 0.5, paper),
    ];
    const sp = sprig(v(4, 38), v(30, 28), -3, { n: 3, len: 9 });
    return { w: 100, h: 100, items: [
      ...one(place(true), true), ...one(place(false), false),
      fill(smallSun(v(0, -30), 6, 14, 8)), fill([circle(v(0, -30), 3.8)]),
      line(both([sp.stem]), 0.9), fill(both(sp.blades)), line(both(sp.ribs), 0.4, paper),
    ] };
  };

  // ---- tailpieces, 200 x 44 -------------------------------------------------------------
  T.bow = () => {
    const B = bow(184), M = xf.compose(xf.move(-92, 0), xf.flipY(), xf.move(0, -4));
    return { w: 200, h: 44, items: [fill(xfAll(M, B.solids).map(p => wound(p))), cut(xfAll(M, [B.eye])), line(xfAll(M, B.wraps), 0.8, paper)] };
  };
  T.vine = () => {
    const sp = sprig(v(7, -6), v(88, -2), -5, { n: 6, len: 15, shrink: 0.84 });
    const g = grapes(v(0, -4), rad(90), 4, 3.4, 0.88);
    return { w: 200, h: 44, items: [line(both([sp.stem]), 1.1), fill(both(sp.blades)), line(both(sp.ribs), 0.5, paper), fill(g), cut(g.lights)] };
  };
  T.sunrise = () => {
    const c = v(0, 16);
    return { w: 200, h: 44, items: [
      fill(sunRays({ c, n: 20, r0: 13, rOut: 34, wavyLen: 17, wavy: 0.62, wave: 0.42, straight: 0.3 }).filter((_, k) => k <= 4 || k >= 16)),
      { clip: [polygon([v(-30, -30), v(30, -30), v(30, 16), v(-30, 16)])], items: [fill([circle(c, 10)])] },
      fill(both([swell(v(-2, 18), v(96, 18), 2.4)])), fill([polygon([v(-20, 16.9), v(20, 16.9), v(20, 19.1), v(-20, 19.1)])]),
    ] };
  };
  /** Rinceau: a wavy stem whose every bay holds a spiral, with a leaf and a bud at each node. */
  T.tendrils = () => {
    const bays = [21, 18.5, 16, 13.5, 11], strokes = [], blades = [], buds = [];
    let p = v(11, 2), up = true;
    bays.forEach((d, i) => {
      const q = v(p.x + d, 2), stem = arcSag(p, q, (up ? -1 : 1) * d * 0.27), h0 = segHeading(stem, 0), sgn = Math.sign(stem.da);
      strokes.push(open([stem]), tendril(p, h0 + sgn * rad(18), d * 0.36, 0.74, 9, sgn * rad(84)));
      if (i) blades.push(leaf(p, h0 - sgn * rad(100), d * 0.42, 0.34).blade);
      buds.push(circle(add(q, v(0, (up ? 1 : -1) * d * 0.2)), Math.max(0.8, d * 0.06)));
      p = q; up = !up;
    });
    strokes.push(tendril(p, rad(-40), 4.2, 0.74, 8, rad(84)));
    // a pair of small scrolls hugging the centre lozenge
    const hug = [tendril(v(11, 2), rad(200), 4.6, 0.72, 7, rad(-86))];
    return { w: 200, h: 44, items: [line(both([...strokes, ...hug]), 1.25), fill(both([...blades, ...buds.slice(0, 4)])),
      fill([lozenge(v(0, 2), 5.4, 7.4)]), cut([lozenge(v(0, 2), 2, 2.8)]), fill([circle(v(0, -9.5), 1.3), circle(v(0, 13.5), 1.3)])] };
  };
  T.leaves = () => {
    const blades = [], ribs = [], dots = [];
    let x = 10;
    for (let i = 0; i < 5; i++) {
      const len = 26 * 0.8 ** i, lf = leaf(v(x, 0), 0, len, 0.3);
      blades.push(lf.blade); ribs.push(lf.rib); x += len + 3.2; dots.push(circle(v(x - 1.6, 0), 1.1 - i * 0.12));
    }
    return { w: 200, h: 44, items: [fill(both([...blades, ...dots.slice(0, 4)])), line(both(ribs), 0.6, paper), fill(smallSun(O, 4.6, 11, 8)), fill([circle(O, 2.8)])] };
  };
  T.fholes = () => {
    const F = fiddle(), P = F.P, hole = [F.fHoles[0], F.fHoles[1], F.fHoles[2]];
    const M = xf.compose(xf.move(-P.fX, -P.bridgeY), xf.rot(rad(90) - P.fLean), xf.scale(0.56), xf.move(36, 0));
    return { w: 200, h: 44, items: [
      fill(both(xfAll(M, hole).map(p => wound(p)))), fill([lozenge(O, 6, 8)]), cut([lozenge(O, 2.2, 3)]),
      fill(both([swell(v(62, 0), v(97, 0), 2.2)])),
    ] };
  };

  // ---- rules, 120 x 14 ------------------------------------------------------------------
  const arms = (x0, x1 = 58, t = 1.5) => fill(both([swell(v(x0, 0), v(x1, 0), t)]));
  R.lozenge = () => ({ w: 120, h: 14, items: [arms(9), fill([lozenge(O, 4.4, 5.4)]), cut([lozenge(O, 1.5, 1.9)])] });
  R.grapes = () => ({ w: 120, h: 14, items: [arms(12), fill([circle(v(-5, 0), 2.2), circle(O, 2.2), circle(v(5, 0), 2.2)])] });
  R.leaves = () => {
    const lf = leaf(v(3.4, 0), 0, 15, 0.3);
    return { w: 120, h: 14, items: [arms(22), fill(both([lf.blade])), line(both([lf.rib]), 0.45, paper), fill([circle(O, 1.7)])] };
  };
  R.sun = () => ({ w: 120, h: 14, items: [arms(11), fill(smallSun(O, 3.3, 6.8, 8, 0.4)), fill([circle(O, 2.1)])] });
  /** A run of loops, thrown above and below the line by turns and shrinking outward, ending in a curl. */
  R.tendrils = () => {
    const t = new Turtle(v(6, 0), 0);
    [3.5, 3.1, 2.7, 2.3, 1.9].forEach((r, i) => { t.line(i ? r * 1.9 : 3); t.arc(r, (i % 2 ? 1 : -1) * TAU); });
    t.line(5);
    for (let k = 0; k < 7; k++) t.arc(2.3 * 0.74 ** k, rad(-86));
    return { w: 120, h: 18, items: [line(both([t.path(false)]), 0.95), fill([lozenge(O, 3, 4.2)]), cut([lozenge(O, 1.1, 1.5)]),
      fill([circle(v(0, -6.6), 0.9), circle(v(0, 6.6), 0.9)])] };
  };
  R.wave = () => {
    const amp = [0.5, 1.1, 1.9, 2.7, 3.3, 2.7, 1.9, 1.1, 0.5].flatMap(a => [a, -a]), n = amp.length, step = 112 / n;
    const segs = amp.map((a, i) => arcSag(v(-56 + i * step, 0), v(-56 + (i + 1) * step, 0), a * 1.25));
    return { w: 120, h: 14, items: [line([open(segs)], 1.2)] };
  };

  // ---- from the poster, 100 x 100 -------------------------------------------------------
  const P = {};
  const tri = (R, up, c = O) => polygon([0, 1, 2].map(k => add(c, polar(R, rad((up ? -90 : 90) + 120 * k)))));
  const miter = (ps, sw, c = ink) => ({ paths: ps, stroke: c, sw, join: 'miter' });
  const hexagram = (R, sw, c = O) => {
    const a = tri(R, true, c), b = tri(R, false, c), over = [0, 120, 240].map(d => add(c, polar(R / Math.sqrt(3), rad(d))));
    // both triangles in ink, then at each crossing a paper gap cut in the strand that passes under
    const at = d => add(c, polar(R / Math.sqrt(3), rad(d))), gap = sw * 0.62;
    const weave = (top, pts) => pts.flatMap(p => [{ clip: [circle(p, sw * 1.5)], items: [miter([top], sw + 2 * gap, paper)] }, { clip: [circle(p, sw * 2.1)], items: [miter([top], sw)] }]);
    return [miter([a, b], sw), ...weave(b, [60, 180, 300].map(at)), ...weave(a, [0, 120, 240].map(at))];
  };
  P.star = () => ({ w: 100, h: 100, items: hexagram(40, 5.2) });
  P.starSun = () => ({ w: 100, h: 100, items: [
    fill(sunRays({ c: O, n: 12, r0: 27, rOut: 47, wavyLen: 17, wavy: 0.6, wave: 0.42, straight: 0.3 })),
    line([circle(O, 24.5)], 1.2), ...hexagram(19, 2.6),
  ] });
  P.crown = () => {
    const dome = path([L(v(-25, 16), v(25, 16)), arcSag(v(25, 16), v(0, -20), 9), arcSag(v(0, -20), v(-25, 16), 9)], true);
    const win = x => path([arcSag(v(x - 6.5, 12), v(x * 0.45, -9), 3.5), arcSag(v(x * 0.45, -9), v(x + 6.5 - x * 0.3, 12), 2), L(v(x + 6.5 - x * 0.3, 12), v(x - 6.5, 12))], true);
    const band = polygon([v(-28, 16), v(28, 16), v(26, 29), v(-26, 29)]);
    return { w: 100, h: 100, items: [
      fill([dome, band, circle(v(0, -25), 5)]), cut([win(11), ...mirrorX([win(11)])]),
      line([polyline([v(-27, 18.5), v(27, 18.5)])], 0.9, paper),
      cut([-18, -9, 9, 18].map(x => circle(v(x, 24), 2)).concat([lozenge(v(0, 24), 3.2, 3.2)])),
      fill(both([polygon([v(22, 16), v(31, 16), v(29.5, 6)])])),
      fill(smallSun(v(0, -25), 6.5, 11, 8)),
      fill([swell(v(-30, 38), v(30, 38), 2)]),
    ] };
  };
  P.pomegranate = () => {
    const fruit = (c, r) => ({ body: circle(c, r), calyx: [-1, 0, 1].map(k => polygon([add(c, v(k * r * 0.36 - r * 0.2, r * 0.9)), add(c, v(k * r * 0.52, r * 1.5)), add(c, v(k * r * 0.36 + r * 0.2, r * 0.9))])),
      light: path([arcSag(add(c, polar(r * 0.62, rad(200))), add(c, polar(r * 0.62, rad(280))), r * 0.3), arcSag(add(c, polar(r * 0.62, rad(280))), add(c, polar(r * 0.62, rad(200))), -r * 0.1)], true) });
    const f = fruit(v(0, 6), 15), g = fruit(v(31, 22), 8.5);
    const sp = sprig(v(4, -10), v(38, -30), 5, { n: 4, len: 15, shrink: 0.86 });
    const st2 = open([arcSag(v(2, -8), v(31, 14), -9)]);
    return { w: 100, h: 100, items: [
      line([polyline([v(0, -22), v(0, -8)])], 1.5), line(both([sp.stem, st2]), 1.1),
      fill([f.body, ...f.calyx]), fill(both([...sp.blades, g.body, ...g.calyx])), line(both(sp.ribs), 0.5, paper), cut([f.light, ...both([g.light])]),
    ] };
  };
  P.wings = () => {
    const blades = [], ribs = [];
    for (let i = 0; i < 8; i++) { const lf = leaf(v(6 + i * 0.6, 6 - i * 2.2), rad(14 - i * 9.5), 43 - i * 3.6, 0.15); blades.push(lf.blade); ribs.push(lf.rib); }
    return { w: 100, h: 100, items: [fill(both(blades)), line(both(ribs), 0.45, paper), ...hexagram(11, 1.9, v(0, 22)), fill([swell(v(-34, 40), v(34, 40), 2)])] };
  };
  P.word = () => ({ w: 100, h: 100, ink, text: 'כּלי זמר', items: [
    line([polygon([v(-44, -21), v(44, -21), v(44, 21), v(-44, 21)])], 1.6), line([polygon([v(-41, -18), v(41, -18), v(41, 18), v(-41, 18)])], 0.6),
    fill(both([lozenge(v(0, -30), 3, 3.8)])), fill(both([swell(v(6, -30), v(40, -30), 1.6), swell(v(6, 30), v(40, 30), 1.6)])), fill([lozenge(v(0, 30), 3, 3.8)]),
  ] });

  // ---- second round: three takes each on T4 and R5 ----------------------------------------
  const V = {};
  const gem = (c, rx, ry) => [fill([lozenge(c, rx, ry)]), cut([lozenge(c, rx * 0.37, ry * 0.38)])];
  V.T4a = () => {
    const r = rinceau(v(13, 3), [20.5, 18, 15.5, 13, 10.5], { hugR: 4.4 });
    return { w: 200, h: 44, items: [line(both(r.strokes), 1.25), fill(both(r.blades)),
      ...gem(v(0, 2), 5.4, 7.4), fill([circle(v(0, -9.5), 1.3), circle(v(0, 13.5), 1.3)])] };
  };
  V.T4b = () => {
    const rs = [8.5, 7.2, 6, 4.9, 3.9, 3], path1 = loops(v(9, 0), rs, { gap: 1.55, lead: 4, tail: 6, curl: 3 });
    // a bud in the eye of every loop
    const eyes = []; let x = 9;
    rs.forEach((r, i) => { x += i ? r * 1.55 : 4; eyes.push(circle(v(x, (i % 2 ? 1 : -1) * r), r * 0.24)); });
    return { w: 200, h: 44, items: [line(both([path1]), 1.4), fill(both(eyes)), ...gem(O, 5.2, 7.2), fill([circle(v(0, -11), 1.3), circle(v(0, 11), 1.3)])] };
  };
  V.T4c = () => {
    // lyre: two great volutes back to back, each throwing a smaller scroll, then a long arm of loops
    const big = tendril(v(9, 12), rad(-90), 13, 0.76, 10, rad(84));
    const under = tendril(v(9, 12), rad(90), 3.6, 0.74, 7, rad(-86));
    const arm = open([arcSag(v(30, 9), v(52, 6), 2.5)]);
    const armLoops = loops(v(52, 6), [4.4, 3.5, 2.7, 2], { gap: 1.7, lead: 2, tail: 5, curl: 2.6 });
    const back = tendril(v(30, 9), rad(170), 5.2, 0.74, 8, rad(86));
    const lf = [leaf(v(31, 9), rad(-62), 10, 0.33).blade, leaf(v(52, 6), rad(100), 6.5, 0.34).blade];
    return { w: 200, h: 44, items: [line(both([big, under, arm, armLoops, back]), 1.4), fill(both(lf)), ...gem(v(0, -2), 4.6, 7),
      fill([circle(v(0, 13), 1.5), circle(v(0, -14.5), 1.2)])] };
  };
  V.R5a = () => ({ w: 120, h: 18, items: [line(both([loops(v(6, 0), [3.5, 3.1, 2.7, 2.3, 1.9])]), 0.95), ...gem(O, 3, 4.2), fill([circle(v(0, -6.6), 0.9), circle(v(0, 6.6), 0.9)])] });
  V.R5b = () => ({ w: 120, h: 18, items: [
    line(both([loops(v(6, 3.2), [3.9, 3.4, 2.9, 2.4, 1.9], { alt: false, gap: 1.75, lead: 3.5, tail: 4, curl: 2 })]), 0.95),
    fill(both([swell(v(7, 6.6), v(52, 6.6), 0.9)])), ...gem(v(0, 2), 3, 4.2),
  ] });
  V.R5c = () => {
    const r = rinceau(v(8.5, 1.2), [13.2, 11.7, 10.2, 8.7], { sagK: 0.3, rK: 0.37, endR: 2.8, hugR: 2.7 });
    return { w: 120, h: 18, items: [line(both(r.strokes), 0.9), fill(both(r.blades)), ...gem(v(0, 0.8), 3, 4.2),
      fill([circle(v(0, -5.9), 0.85), circle(v(0, 7.5), 0.85)])] };
  };
  // ---- small ones for the gaps inside bars and headers ---------------------------------------
  const dots = (c, ry, r) => fill([circle(v(c.x, c.y - ry), r), circle(v(c.x, c.y + ry), r)]);
  V.S1 = () => { // the vine cut down to two bays a side
    const r = rinceau(v(7, 1), [11.5, 9.5], { sagK: 0.3, rK: 0.37, endR: 2.6, hugR: 2.4 });
    return { w: 70, h: 16, items: [line(both(r.strokes), 0.95), fill(both(r.blades)), ...gem(v(0, 0.6), 2.7, 3.8), dots(v(0, 0.6), 6, 0.8)] };
  };
  V.S2 = () => { // one bay a side: a scroll either side of the lozenge
    const r = rinceau(v(6.5, 1), [12], { leaves: false, sagK: 0.3, rK: 0.38, endR: 3, hugR: 2.4 });
    return { w: 52, h: 16, items: [line(both(r.strokes), 0.95), ...gem(v(0, 0.6), 2.7, 3.8), dots(v(0, 0.6), 6, 0.8)] };
  };
  V.S3 = () => { // a leaf either side, its stalk curling away
    const lf = leaf(v(5.5, 0.6), 0, 10, 0.32), tip = v(15.5, 0.6);
    const stalk = open([arcSag(tip, v(22, -1.2), 1.1)]), h = segHeading(stalk.segs[0], 1);
    return { w: 60, h: 16, items: [fill(both([lf.blade])), line(both([lf.rib]), 0.45, paper),
      line(both([stalk, tendril(v(22, -1.2), h, 2.9, 0.74, 8, rad(84))]), 0.95), ...gem(v(0, 0.6), 2.7, 3.8), dots(v(0, 0.6), 6, 0.8)] };
  };
  // ---- right-aligned ends: drawn growing to the right from x = 0, then turned to trail left ----
  /** `items` reach from x = -cap to x = len; flip them so the cap sits at the right edge of a w-wide box. */
  const trailing = (items, len, cap, h = 16) => { const w = Math.ceil(len + cap + 1); return { w, h, items: xfItems(xf.compose(xf.flipX(), xf.move(w / 2 - cap - 0.5, 0)), items) }; };
  const cap = [...gem(v(0, 0.6), 2.7, 3.8), dots(v(0, 0.6), 6, 0.8)];
  // E: the Player's time row
  V.E1 = () => { // the vine, one side only, trailing from the lozenge
    const r = rinceau(v(7, 1), [12, 10.5, 9], { sagK: 0.3, rK: 0.37, endR: 2.6, hugR: 2.4 });
    return trailing([line(r.strokes, 0.95), fill(r.blades), ...cap], 44.5, 3.5);
  };
  V.E2 = () => { // a volute like the fiddle's scroll, the vine running out behind it
    const r = rinceau(v(7.5, 2), [12, 10, 8.5], { sagK: 0.3, rK: 0.36, endR: 2.4, hugR: 5.4, hugQ: 0.78, hugN: 10 });
    return trailing([line(r.strokes, 1.05), fill(r.blades)], 44, 2);
  };
  V.E3 = () => trailing([ // a little sun on a swelled rule that ends in a curl
    fill(smallSun(O, 2.7, 6.4, 8, 0.4)), fill([circle(O, 1.8)]), fill([swell(v(9.5, 0), v(36, 0), 1.3)]),
    line([tendril(v(36, 0), 0, 2.7, 0.74, 8, rad(-86))], 0.95), fill([leaf(v(18, -0.3), rad(-24), 8, 0.27).blade, leaf(v(26, 0.3), rad(24), 6.5, 0.27).blade]),
  ], 39.5, 7);
  // M: beside the Player's menu, smaller
  V.M1 = () => { const r = rinceau(v(6.5, 1), [11], { leaves: false, sagK: 0.3, rK: 0.38, endR: 2.8, hugR: 2.4 }); return trailing([line(r.strokes, 0.95), ...cap], 23.5, 3.5); };
  V.M2 = () => { // a leaf on a curling stalk
    const lf = leaf(v(5.5, 0.6), 0, 9.5, 0.32), tip = v(15, 0.6), stalk = open([arcSag(tip, v(20.5, -1.2), 1)]), h = segHeading(stalk.segs[0], 1);
    return trailing([fill([lf.blade]), line([lf.rib], 0.45, paper), line([stalk, tendril(v(20.5, -1.2), h, 2.7, 0.74, 8, rad(84))], 0.95), ...cap], 26.5, 3.5);
  };
  V.M3 = () => trailing([ // a fiddlehead: one volute on a tapering tail
    line([tendril(v(4.5, 4.2), Math.PI, 4.9, 0.77, 10, rad(86))], 1.05), fill([swell(v(4.5, 4.2), v(22, 4.2), 1.25), circle(v(11, 0.4), 0.85)]),
  ], 22.5, 1.5);
  // M, second round
  V.M4 = () => { // E2 in small: the volute and one bay of vine behind it
    const r = rinceau(v(7, 2), [9.5], { leaves: false, sagK: 0.3, rK: 0.36, endR: 2.4, hugR: 5, hugQ: 0.78, hugN: 10 });
    return trailing([line(r.strokes, 1.05)], 20.5, 2);
  };
  V.M5 = () => { // the lozenge and its dots between two small volutes, nothing trailing
    const c = v(9.5, 0.6), vol = tendril(v(4.2, 3.2), rad(-12), 3.4, 0.76, 9, rad(-86));
    return trailing([line([vol, ...xfAll(xf.compose(xf.move(-c.x, 0), xf.flipX(), xf.move(c.x, 0)), [vol])], 0.95),
      ...xfItems(xf.move(c.x, 0), cap)], 19.5, 0.5);
  };
  V.M6 = () => { // three leaves fanned from the lozenge
    const b = v(3.6, 0.6), fan = [[0, 13], [rad(-52), 8.4], [rad(52), 8.4]].map(([a, l]) => leaf(b, a, l, 0.2));
    return trailing([fill(fan.map(f => f.blade)), ...cap], 17.5, 3.5);
  };
  return { C, T, R, P, V };
}

export const NAMES = {
  C: { sun: 'Sun in splendour', scroll: 'Scroll', wreath: 'Wreath', grapes: 'Grapes and leaf', fholes: 'F-holes', bows: 'Crossed bows' },
  T: { bow: 'The bow', vine: 'Vine', sunrise: 'Sunrise', tendrils: 'Tendrils', leaves: 'Leaf chain', fholes: 'F-holes' },
  P: { star: 'Magen David', starSun: 'Star in splendour', crown: 'Keter (crown)', pomegranate: 'Pomegranates', wings: 'Wings', word: 'Kley zemer' },
  R: { lozenge: 'Lozenge', grapes: 'Three grapes', leaves: 'Leaf pair', sun: 'Little sun', tendrils: 'Curls', wave: 'String' },
  V: {
    T4a: 'Rinceau', T4b: 'Loop the loop', T4c: 'Lyre', R5a: 'Curls', R5b: 'Loops on a rule', R5c: 'Small rinceau',
    S1: 'Sprig: the vine cut to two bays a side', S2: 'Scrolls: one scroll a side, no leaves', S3: 'Leaf and curl',
    E1: 'Trailing vine', E2: 'Volute, vine behind it', E3: 'Sun and rule',
    M1: 'One scroll off the lozenge', M2: 'Leaf on a curling stalk', M3: 'Fiddlehead', M4: 'Small volute', M5: 'Lozenge between two volutes', M6: 'Leaf fan',
  },
};
