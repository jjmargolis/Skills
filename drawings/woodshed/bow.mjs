// Violin bows. Frame: x runs from the button to the tip, hair on the -y side.
import {
  v, add, sub, polar, dist, rad, angleOf, L, A, arcSag, segEnd, segStart,
  path, circle, polygon, polyline, Turtle, revSeg,
} from '../../woodcut-ornaments/kit.mjs';

/** A bow of length `len`. Thicknesses are about twice life size so it survives at 48 dp. */
export function bow(len = 100, o = {}) {
  const k = len / 100;
  const P = { stick0: 2.5, stick1: 1.5, camber: 0.9, hairY: -5.2, hairW: 0.95, frogX0: 8.5, frogX1: 20, button: 6.5, ...o };
  const s = x => x * k;
  const xs0 = P.button, xs1 = 96.5;
  // stick: two shallow arcs that dip toward the hair mid-way (the camber) and taper to the tip
  const top0 = v(s(xs0), s(P.stick0 / 2)), top1 = v(s(xs1), s(P.stick1 / 2));
  const bot0 = v(s(xs0), s(-P.stick0 / 2)), bot1 = v(s(xs1), s(-P.stick1 / 2));
  const stick = path([
    arcSag(bot0, bot1, s(-P.camber)), L(bot1, top1), arcSag(top1, top0, s(P.camber * 0.8)), L(top0, bot0),
  ], true);
  // head: drops from the stick to the hair and runs forward to a point
  const hy = s(P.hairY - P.hairW / 2);
  const head = path([
    L(v(s(94), s(-P.stick1 / 2)), v(s(94.6), hy)),
    L(v(s(94.6), hy), v(s(98.2), hy)),
    arcSag(v(s(98.2), hy), v(s(100), s(1.3)), s(-0.9)),
    arcSag(v(s(100), s(1.3)), v(s(95.5), s(P.stick1 / 2)), s(0.5)),
    L(v(s(95.5), s(P.stick1 / 2)), v(s(94), s(-P.stick1 / 2))),
  ], true);
  // frog: block under the stick with a scooped front
  const fy = s(P.hairY - P.hairW / 2 - 0.25), fx0 = s(P.frogX0), fx1 = s(P.frogX1);
  const frog = path([
    L(v(fx0, s(-P.stick0 / 2 + 0.2)), v(fx0, fy + s(0.9))),
    A(v(fx0 + s(0.9), fy + s(0.9)), s(0.9), Math.PI, Math.PI / 2),
    L(v(fx0 + s(0.9), fy), v(fx1, fy)),
    L(v(fx1, fy), v(fx1, fy + s(1.5))),
    arcSag(v(fx1, fy + s(1.5)), v(fx1 - s(2.6), s(-P.stick0 / 2 + 0.2)), s(-0.7)),
    L(v(fx1 - s(2.6), s(-P.stick0 / 2 + 0.2)), v(fx0, s(-P.stick0 / 2 + 0.2))),
  ], true);
  const button = polygon([v(0, s(-1.55)), v(s(P.button - 0.9), s(-1.55)), v(s(P.button - 0.9), s(1.55)), v(0, s(1.55))]);
  const hair = polygon([
    v(fx1 - s(0.3), s(P.hairY - P.hairW / 2)), v(s(95), s(P.hairY - P.hairW / 2)),
    v(s(95), s(P.hairY + P.hairW / 2)), v(fx1 - s(0.3), s(P.hairY + P.hairW / 2)),
  ]);
  const eye = circle(v(s((P.frogX0 + P.frogX1) / 2 - 0.6), s((P.hairY - P.stick0 / 2) / 2 - 0.4)), s(1.05));
  // winding on the grip: short strokes across the stick ahead of the frog
  const wraps = [21.6, 23.4, 25.2, 27].map(x => polyline([v(s(x), s(-P.stick0 / 2)), v(s(x + 0.5), s(P.stick0 / 2))]));
  return { solids: [stick, head, frog, button, hair], eye, wraps, len };
}

/**
 * A violin bow at life size, in millimetres: x runs from the button to the tip, the handle
 * lies along y = 0 and the hair on the -y side. A close-up has room for one end only, so
 * `end` picks it: 'frog' builds button, frog and winding and stops stick and hair at x = `cut`;
 * 'tip' starts them at `cut` and builds the head; 'whole' builds everything.
 * `heavy` thickens stick and hair for small sizes.
 */
export function bowLife(o = {}) {
  const P = { stick0: 8.6, stick1: 5.4, gap0: 20.5, gap1: 18.5, hairW: 2.4, heavy: 1, end: 'whole', cut: 400, winding: true, ...o };
  const t0 = P.stick0 * P.heavy, t1 = P.stick1 * P.heavy, hw = (P.hairW * P.heavy) / 2;
  const xa = 17, x0 = 60, xb = 724; // button | handle | camber | head
  const frogEnd = P.end !== 'tip', tipEnd = P.end !== 'frog';
  // Centre line: straight through the frog, then two tangent arcs, a short one dipping toward
  // the hair and a long one rising to the head, so the stick runs closest to the hair a
  // little past half way (the camber).
  const dip = rad(2.4), R1 = 2400;
  const mid = new Turtle(v(x0, 0), 0).arc(R1, -dip);
  const joint = mid.p;
  mid.arcTo(v(xb, 0));
  const rise = mid.h, [a1, a2] = mid.segs;
  const tAt = x => t0 + ((t1 - t0) * (x - xa)) / (xb - xa);
  const yMid = x => (x <= x0 ? 0 : x <= joint.x ? a1.c.y + Math.sqrt(a1.r ** 2 - (x - a1.c.x) ** 2) : a2.c.y - Math.sqrt(a2.r ** 2 - (x - a2.c.x) ** 2));
  // Each edge is its own line and two tangent arcs through the offset points, which gives the
  // taper. The long arc is so flat that a share of its sweep is the same share of its length.
  const edge = side => new Turtle(v(xa, (side * t0) / 2), 0)
    .to(v(x0, (side * tAt(x0)) / 2))
    .arcTo(add(joint, polar(tAt(joint.x) / 2, -dip + (side * Math.PI) / 2)))
    .arcTo(v(xb, (side * t1) / 2)).segs;
  const share = (s, f0, f1) => A(s.c, s.r, s.a0 + s.da * f0, s.da * (f1 - f0));
  const fCut = (P.cut - joint.x) / (xb - joint.x);
  const trim = ([handle, short, long]) => (P.end === 'frog' ? [handle, short, share(long, 0, fCut)] : P.end === 'tip' ? [share(long, fCut, 1)] : [handle, short, long]);
  const top = trim(edge(1)), bot = trim(edge(-1));
  const stick = path([...top, L(segEnd(top.at(-1)), segEnd(bot.at(-1))), ...bot.map(revSeg).reverse(), L(segStart(bot[0]), segStart(top[0]))], true);
  // button: the adjuster, a little thicker than the stick, with two rings
  const bh = t0 / 2 + 0.7, button = polygon([v(0, -bh), v(xa - 0.9, -bh), v(xa - 0.9, bh), v(0, bh)]);
  // frog: heel rounded at the back, flat below, the ferrule a foot at the front, and the
  // throat scooped out above it up to the thumb projection under the stick
  const yT = -t0 / 2 + 0.7, yB = -(P.gap0 + hw + 1.3), xF = 63, r = 3.2, yFer = yB + 7, xFer = xF - 7.5, xNose = xF - 4, yN = -t0 / 2 - 1.2;
  const frog = path([
    L(v(xa + 0.6, yT), v(xa + 0.6, yB + r)),
    A(v(xa + 0.6 + r, yB + r), r, Math.PI, Math.PI / 2),
    L(v(xa + 0.6 + r, yB), v(xF, yB)),
    L(v(xF, yB), v(xF, yFer)),
    L(v(xF, yFer), v(xFer, yFer)),
    A(v(xFer, (yFer + yN) / 2), (yN - yFer) / 2, -Math.PI / 2, -Math.PI), // the throat: a half circle, tangent to both
    L(v(xFer, yN), v(xNose, yN)),
    L(v(xNose, yN), v(xNose, yT)),
    L(v(xNose, yT), v(xa + 0.6, yT)),
  ], true);
  const eye = circle(v(xa + 17, (yT + yB) / 2 - 0.6), 3.3);
  // head: the ridge turns over from the stick, runs straight down the face and sweeps out to
  // the point; the plate runs back under it; the throat rises to the stick through a fillet
  const yP = -(P.gap1 + hw + 1.2), face = rad(60);
  const ridge = new Turtle(sub(v(xb, t1 / 2), polar(1, rise)), rise).arc(8, -(face + rise));
  ridge.line((ridge.p.y - 20 * (Math.cos(rad(30)) - Math.cos(face)) - (yP + 0.4)) / Math.sin(face)).arc(20, rad(30));
  const beak = ridge.p;
  const und = sub(v(xb, -t1 / 2), polar(7.5, rise)); // where the throat leaves the stick's underside
  const cT = add(und, polar(7, rise - Math.PI / 2));
  const back = sub(v(xb, t1 / 2), polar(7.5, rise));
  const heel = v(xb + 1, yP), aT = angleOf(sub(heel, cT)) + Math.acos(7 / dist(heel, cT)); // tangent from the plate's heel
  const head = path([
    ...ridge.segs,
    L(beak, heel),
    L(heel, add(cT, polar(7, aT))),
    A(cT, 7, aT, Math.PI / 2 + rise - aT),
    L(und, back),
    L(back, segStart(ridge.segs[0])),
  ], true);
  // hair: a straight ribbon from the ferrule to the plate
  const hx0 = xF - 5, hx1 = xb + 8, hy = x => -(P.gap0 + ((P.gap1 - P.gap0) * (x - hx0)) / (hx1 - hx0));
  const ha = P.end === 'tip' ? P.cut : hx0, hb = P.end === 'frog' ? P.cut : hx1;
  const hair = polygon([v(ha, hy(ha) - hw), v(hb, hy(hb) - hw), v(hb, hy(hb) + hw), v(ha, hy(ha) + hw)]);
  // marks cut into the ink: the wire winding past the thumb leather, the ferrule's edge,
  // the button's rings, the seam where the frog meets the stick, the tip plate
  const across = (x, lean = 0) => polyline([v(x, yMid(x) - tAt(x) / 2), v(x + lean, yMid(x + lean) + tAt(x + lean) / 2)]);
  const wraps = [];
  if (frogEnd) {
    if (P.winding) wraps.push(...[90, 98, 106, 114, 122, 130].map(x => across(x, 2.4)), across(85));
    wraps.push(polyline([v(xFer, yB), v(xFer, yFer)]));
    wraps.push(polyline([v(4, -bh), v(4, bh)]), polyline([v(xa - 4.6, -bh), v(xa - 4.6, bh)]));
    wraps.push(polyline([v(xa + 0.6, -t0 / 2), v(xNose, -t0 / 2)]));
  }
  if (tipEnd) wraps.push(polyline([v(xb + 2.4, yP + 2.1), v(beak.x - 5, yP + 2.3)]));
  return {
    solids: [stick, ...(tipEnd ? [head] : []), ...(frogEnd ? [frog, button] : []), hair],
    ends: [...(tipEnd ? [head] : []), ...(frogEnd ? [frog, button] : [])], // what must stay in view
    eye: frogEnd ? eye : null, wraps, len: beak.x, cutAt: P.end === 'whole' ? null : v(P.cut, yMid(P.cut)), rise,
  };
}
