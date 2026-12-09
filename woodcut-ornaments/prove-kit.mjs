// Checks every geometric claim kit.mjs makes, on fixed cases and on seeded random ones, and
// prints the worst error found against its limit. PROOF.md says why each claim holds; this
// script measures that it does.
//
//   node prove-kit.mjs           exits 1 if any measurement passes its limit
import {
  v, add, sub, polar, dist, dot, angleOf, rad, TAU,
  L, A, segStart, segEnd, segPoint, segHeading, segLength, arcThrough, arcFromTangent, arcToTangent, arcSag,
  path, circle, polygon, Turtle, offset, strokeOutline, gouge, biarc, xf, ap, xfPath, pathData, signedArea, wound, revPath,
} from './kit.mjs';
import { strayOf, segDistance } from './pathcheck.mjs';

// a small seeded generator (mulberry32), so every run checks the same cases
const rng = (seed => () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; })(20261209);
const between = (a, b) => a + (b - a) * rng();
const N = 400; // random cases per claim

const turnDiff = (a, b) => { let d = a - b; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return Math.abs(d); };

const pathDistance = (p, q) => Math.min(...p.segs.map(s => segDistance(s, q)));
const points = (p, per = 24) => p.segs.flatMap(s => Array.from({ length: per }, (_, k) => segPoint(s, (k + 0.5) / per)));

/** Join gaps and heading jumps along a path: the largest of each. */
function joins(p) {
  let gap = 0, kink = 0;
  const n = p.closed ? p.segs.length : p.segs.length - 1;
  for (let i = 0; i < n; i++) {
    const s = p.segs[i], t = p.segs[(i + 1) % p.segs.length];
    gap = Math.max(gap, dist(segEnd(s), segStart(t)));
    kink = Math.max(kink, turnDiff(segHeading(s, 1), segHeading(t, 0)));
  }
  return { gap, kink };
}

/** A random smooth chain: a Turtle walk of lines and arcs, radii at least rMin. */
function randomChain(rMin = 2, steps = 6) {
  const t = new Turtle(v(between(-20, 20), between(-20, 20)), between(0, TAU));
  for (let i = 0; i < steps; i++) {
    if (rng() < 0.25) t.line(between(1, 12));
    else t.arc(between(rMin, rMin * 6), (rng() < 0.5 ? -1 : 1) * between(0.2, 2.2));
  }
  return t.path(false);
}

const results = [];
const record = (claim, worst, limit, unit = '') => results.push({ claim, worst, limit, unit, ok: worst <= limit });

// 1. Arc constructors land where they say, leaving or arriving in the heading they were given.
{
  let land = 0, head = 0, sag = 0;
  for (let i = 0; i < N; i++) {
    const p = v(between(-50, 50), between(-50, 50)), q = v(between(-50, 50), between(-50, 50)), h = between(0, TAU);
    if (dist(p, q) < 0.5) continue;
    const f = arcFromTangent(p, h, q), t = arcToTangent(p, q, h);
    land = Math.max(land, dist(segStart(f), p), dist(segEnd(f), q), dist(segStart(t), p), dist(segEnd(t), q));
    // a heading matters only up to the direction of travel: a line has no other choice
    if (f.k === 'A') head = Math.max(head, turnDiff(segHeading(f, 0), h));
    if (t.k === 'A') head = Math.max(head, turnDiff(segHeading(t, 1), h));
    const s = between(-0.6, 0.6) * dist(p, q), a = arcSag(p, q, s);
    const mid = segPoint(a, 0.5), chordMid = { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 };
    const left = { x: -(q.y - p.y) / dist(p, q), y: (q.x - p.x) / dist(p, q) };
    sag = Math.max(sag, Math.abs(dot(sub(mid, chordMid), left) - s), dist(segStart(a), p), dist(segEnd(a), q));
  }
  record('arcFromTangent / arcToTangent end on their points', land, 1e-9);
  record('arcFromTangent / arcToTangent keep the given heading', head, 1e-9, 'rad');
  record('arcSag bulges by exactly its sag', sag, 1e-9);
}

// 2. A Turtle walk is continuous and tangent at every join.
{
  let gap = 0, kink = 0;
  for (let i = 0; i < N; i++) { const j = joins(randomChain(between(0.5, 4), 10)); gap = Math.max(gap, j.gap); kink = Math.max(kink, j.kink); }
  record('Turtle: each segment starts where the last ended', gap, 1e-9);
  record('Turtle: each segment starts in the last one\'s heading', kink, 1e-9, 'rad');
}

// 3. offset(p, d) is the parallel curve. Locally: every point of it lies exactly |d| from some
//    segment of p (or from the corner it rounds), on the side asked for, and it never strays
//    farther. Globally: where p comes back within |d| of itself, the parallel of one part can
//    pass closer than |d| to another; offset does not remove those folds (PROOF.md, 3), so
//    they are counted, not failed.
{
  let far = 0, side = 0, smooth = 0, folds = 0, cases = 0, clearWorst = 0;
  const check = (p, d, gentle) => {
    cases++;
    const o = offset(p, d);
    let lo = Infinity;
    for (const q of points(o, 12)) {
      const m = pathDistance(p, q);
      far = Math.max(far, m - Math.abs(d)); lo = Math.min(lo, m);
    }
    if (lo < Math.abs(d) - 1e-9) { folds++; if (gentle) clearWorst = Math.max(clearWorst, Math.abs(d) - lo); }
    return o;
  };
  for (let i = 0; i < N; i++) {
    const p = randomChain(2, 6), d = (rng() < 0.5 ? -1 : 1) * between(0.1, 1.9);
    const o = check(p, d, false);
    const s0 = p.segs[0], n0 = polar(1, segHeading(s0, 0) + Math.PI / 2);
    side = Math.max(side, dist(segStart(o.segs[0]), add(segStart(s0), { x: n0.x * d, y: n0.y * d })));
    smooth = Math.max(smooth, joins(o).kink);
  }
  const randomFolds = folds;
  // shapes that cannot fold at these distances: convex lozenges grown and shrunk by less than
  // their inradius, and circles
  for (let i = 0; i < N / 4; i++) {
    const c = v(between(-10, 10), between(-10, 10)), rx = between(4, 12), ry = between(4, 12);
    const inr = (rx * ry) / Math.hypot(rx, ry);
    const shape = wound(polygon([v(c.x - rx, c.y), v(c.x, c.y - ry), v(c.x + rx, c.y), v(c.x, c.y + ry)]), 1);
    check(shape, between(0.1, 3), true); check(shape, -between(0.05, 0.9) * inr, true);
    const r = between(1, 20); check(circle(c, r), between(-0.9, 3) * r * (rng() < 0.5 ? 1 : 0.3), true);
  }
  record('offset: no point is farther than |d| from the original', far, 1e-9);
  record('offset: on shapes that cannot fold, no point is nearer than |d|', clearWorst, 1e-9);
  record('offset: the parallel lies on the side asked for', side, 1e-9);
  record('offset of a smooth chain is itself smooth', smooth, 1e-9, 'rad');
  console.log(`(offset: ${randomFolds} of ${N} random chains come back within |d| of themselves and fold, as PROOF.md section 3 allows)`);
}

// 4. strokeOutline(p, w) is the band of half-width w/2 with round ends: no point of its edge is
//    farther than w/2 from p, and on a chain that keeps clear of itself none is nearer.
{
  let far = 0, near = 0;
  for (let i = 0; i < N; i++) {
    // a gentle chain: total turn under a half turn, radii above the half-width, cannot fold
    const t = new Turtle(v(0, 0), between(0, TAU)), w = between(0.2, 3.6);
    let left = Math.PI * 0.9;
    for (let j = 0; j < 4; j++) {
      if (rng() < 0.3) { t.line(between(1, 10)); continue; }
      const turn = (rng() < 0.5 ? -1 : 1) * between(0.05, left / 2);
      left -= Math.abs(turn); t.arc(between(w, 6 * w + 4), turn);
    }
    const p = t.path(false);
    for (const q of points(strokeOutline(p, w), 12)) { const m = pathDistance(p, q); far = Math.max(far, m - w / 2); near = Math.max(near, w / 2 - m); }
  }
  record('strokeOutline: no edge point is farther than w/2 from the centre line', far, 1e-9);
  record('strokeOutline: on a chain that cannot fold, none is nearer', near, 1e-9);
}

// 5. biarc and gouge: the biarc leaves and arrives as asked and is tangent at its join; the
//    gouge's edges sit exactly h[i] off the centre line at every joint, square to it, are
//    tangent chains, and close into one outline.
{
  let land = 0, head = 0, kink = 0, width = 0, gap = 0;
  for (let i = 0; i < N; i++) {
    const p0 = v(between(-20, 20), between(-20, 20)), p1 = v(between(-20, 20), between(-20, 20)), h0 = between(0, TAU), h1 = h0 + between(-1.5, 1.5);
    if (dist(p0, p1) < 0.5) continue;
    const b = biarc(p0, h0, p1, h1), heads = [segHeading(b[0], 0), segHeading(b[1], 1)];
    land = Math.max(land, dist(segStart(b[0]), p0), dist(segEnd(b[1]), p1), dist(segEnd(b[0]), segStart(b[1])));
    // a line's heading is its direction of travel, which may legitimately be reversed only if
    // the biarc degenerates; arcs must match exactly
    if (b[0].k === 'A') head = Math.max(head, turnDiff(heads[0], h0));
    if (b[1].k === 'A') head = Math.max(head, turnDiff(heads[1], h1));
    kink = Math.max(kink, turnDiff(segHeading(b[0], 1), segHeading(b[1], 0)));
  }
  record('biarc: ends on its points and its halves meet', land, 1e-9);
  record('biarc: leaves and arrives in the headings given', head, 1e-9, 'rad');
  record('biarc: the halves are tangent where they meet', kink, 1e-9, 'rad');
  let ekink = 0;
  for (let i = 0; i < N; i++) {
    const arcs = Array.from({ length: 1 + Math.floor(rng() * 4) }, () => ({ r: between(4, 20), turn: (rng() < 0.5 ? -1 : 1) * between(0.1, 1.6) }));
    const h = Array.from({ length: arcs.length + 1 }, (_, k) => (k === arcs.length ? 0 : between(0.2, 1.5)));
    const start = v(between(-5, 5), between(-5, 5)), heading = between(0, TAU);
    const g = gouge(start, heading, arcs, h);
    const mid = new Turtle(start, heading); for (const a of arcs) mid.arc(a.r, a.turn);
    // each edge is walked from the far end back: its k-th join from the end is joint n-k
    for (const [side, e] of [[1, g.left], [-1, g.right]]) {
      ekink = Math.max(ekink, joins(path(e, false)).kink);
      for (let j = 0; j <= arcs.length; j++) {
        const J = j < arcs.length ? segStart(mid.segs[j]) : segEnd(mid.segs.at(-1));
        const H = j < arcs.length ? segHeading(mid.segs[j], 0) : segHeading(mid.segs.at(-1), 1);
        const want = add(J, polar(side * h[j], H - Math.PI / 2));
        // the edge passes through `want`: measure its distance from the edge
        width = Math.max(width, Math.min(...e.map(s => segDistance(s, want))));
      }
    }
    gap = Math.max(gap, joins(g.outline).gap);
  }
  record('gouge: each edge sits exactly h[i] off the centre line at every joint', width, 1e-9);
  record('gouge: each edge is a tangent chain', ekink, 1e-9, 'rad');
  record('gouge: the outline closes', gap, 1e-9);
}

// 6. Transforms: an arc moved by a similarity is the arc of the moved points.
{
  let worst = 0;
  for (let i = 0; i < N; i++) {
    const p = randomChain(1, 4);
    const M = xf.compose(xf.rot(between(0, TAU)), xf.scale(between(0.2, 5)), rng() < 0.5 ? xf.flipX() : xf.id(), xf.move(between(-30, 30), between(-30, 30)));
    const m = xfPath(M, p);
    p.segs.forEach((s, k) => { for (let j = 0; j <= 8; j++) worst = Math.max(worst, dist(ap(M, segPoint(s, j / 8)), segPoint(m.segs[k], j / 8))); });
  }
  record('xfPath: the moved arc passes through the moved points', worst, 1e-9);
}

// 7. Path data: written at k decimals and read back by the SVG specification's own arc
//    conversion, every outline stays within the bound of PROOF.md section 4, (2 + √2 − 1) ε
//    to first order with ε = 0.5·10^-k the rounding of one number (2.5 ε allowed), and every
//    shape turns as drawn.
{
  for (const decimals of [2, 6]) {
    let worst = 0, turns = true;
    const limit = 2.5 * 0.5 * 10 ** -decimals;
    for (let i = 0; i < N; i++) {
      const p = rng() < 0.3
        ? circle(v(between(-40, 40), between(-40, 40)), between(0.5, 40))
        : (() => { const c = randomChain(1, 6), o = offset(c, 0.6); return path([...c.segs, L(segEnd(c.segs.at(-1)), segEnd(o.segs.at(-1))), ...revPath(o).segs, L(segStart(o.segs[0]), segStart(c.segs[0]))], true); })();
      const r = strayOf(pathData([p], { decimals }), [p], 0.05);
      worst = Math.max(worst, r.worst); turns &&= r.turns;
    }
    record(`pathData at ${decimals} decimals: read back within rounding of the exact outline`, worst, limit);
    record(`pathData at ${decimals} decimals: every shape turns as drawn`, turns ? 0 : 1, 0);
  }
}

// 8. Winding: wound() makes the signed area the sign asked for.
{
  let bad = 0;
  for (let i = 0; i < N; i++) {
    const c = randomChain(1, 5), o = offset(c, 0.8);
    const p = path([...c.segs, L(segEnd(c.segs.at(-1)), segEnd(o.segs.at(-1))), ...revPath(o).segs, L(segStart(o.segs[0]), segStart(c.segs[0]))], true);
    for (const s of [1, -1]) if (Math.sign(signedArea(wound(p, s))) !== s) bad++;
  }
  record('wound: the shape turns the way asked', bad, 0, 'cases');
}

let failed = 0;
for (const r of results) {
  const w = r.worst === 0 ? '0' : r.worst.toExponential(2);
  console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.claim.padEnd(78)} worst ${w}${r.unit ? ' ' + r.unit : ''} (limit ${+r.limit.toPrecision(3)})`);
  if (!r.ok) failed++;
}
console.log(failed ? `${failed} of ${results.length} claims failed` : `all ${results.length} claims hold`);
process.exitCode = failed ? 1 : 0;
