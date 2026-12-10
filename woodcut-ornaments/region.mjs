// Regions: areas bounded by lines and arcs, combined exactly.
//
// A region is a list of closed kit paths, filled by the nonzero rule (the rule SVG and Android
// use by default). Combining regions only cuts segments where they cross, so the results are
// lines and arcs again, with no flattening: an arc stays an arc.
//
//   union(A, B)  intersect(A, B)  subtract(A, B)  xor(A, B)    each returns a region
//   combine(rule, ...regions)   any rule of inside-ness: (a, b, c) => a && !(b || c)
//   clip(paths, region, keep)   open or closed paths cut to the part inside (keep = 'in') or
//                               outside ('out') the region: hatching laid into a shape
//   winding(q, region)          the winding number at q; inside(q, region) is winding != 0
//   meet(s, t)                  where two segments cross: [{p, ts, tt}], fractions along each
//
// The results wind with the inside on the left of travel, so outer edges and holes come out
// opposite ways and any union of results still fills right under nonzero. Edges that lie
// exactly on top of each other are kept once.
import {
  v, add, sub, mul, dot, dist, polar, leftOf, L, A, TAU, path,
  segStart, segEnd, segPoint, segHeading, segLength, revSeg, carriersMeet, fractionAt, cutSeg,
} from './kit.mjs';

/** Where two segments cross, as points and the fraction along each (ends included). */
export function meet(s, t, eps = 1e-9) {
  const out = [];
  for (const p of carriersMeet(s, t)) {
    const ts = fractionAt(s, p), tt = fractionAt(t, p);
    if (ts >= -eps && ts <= 1 + eps && tt >= -eps && tt <= 1 + eps)
      out.push({ p, ts: Math.min(1, Math.max(0, ts)), tt: Math.min(1, Math.max(0, tt)) });
  }
  return out;
}

/** An arc cut at its highest and lowest points, so every piece runs one way in y. */
function yMonotone(s) {
  if (s.k === 'L') return [s];
  const cuts = [0, 1], lo = Math.min(s.a0, s.a0 + s.da), hi = Math.max(s.a0, s.a0 + s.da);
  for (let a = Math.ceil((lo - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; a < hi; a += Math.PI)
    if (a > lo) cuts.push((a - s.a0) / s.da);
  cuts.sort((x, y) => x - y);
  return cuts.slice(1).map((f, i) => cutSeg(s, cuts[i], f));
}

/**
 * Winding number of the region round q: crossings of a ray from q towards +x, signed. Each
 * piece's ends are taken from the path's own joins, so a ray through a join counts it once.
 */
export function winding(q, region) {
  let w = 0;
  for (const p of region) p.segs.forEach((s0, i) => {
    const next = p.segs[(i + 1) % p.segs.length], pieces = yMonotone(s0);
    pieces.forEach((s, k) => {
      const P = k === 0 ? segStart(s0) : segStart(s);
      const Q = k === pieces.length - 1 && p.closed && dist(segEnd(s0), segStart(next)) < 1e-9 ? segStart(next) : segEnd(s);
      const up = P.y <= q.y && q.y < Q.y, down = Q.y <= q.y && q.y < P.y;
      if (!up && !down) return;
      let x;
      if (s.k === 'L') x = P.x + ((q.y - P.y) * (Q.x - P.x)) / (Q.y - P.y);
      else {
        const side = Math.sign(segPoint(s, 0.5).x - s.c.x) || 1;
        x = s.c.x + side * Math.sqrt(Math.max(0, s.r * s.r - (q.y - s.c.y) ** 2));
      }
      if (x > q.x) w += up ? 1 : -1;
    });
  });
  return w;
}
export const inside = (q, region) => winding(q, region) !== 0;

/** True when two segments lie on the same line, or the same circle. */
function overlap(s, t) {
  if (s.k !== t.k) return false;
  if (s.k === 'A') return dist(s.c, t.c) < 1e-9 && Math.abs(s.r - t.r) < 1e-9;
  const d = sub(s.p1, s.p0), n = Math.hypot(d.x, d.y) || 1, off = q => Math.abs(d.x * (q.y - s.p0.y) - d.y * (q.x - s.p0.x)) / n;
  return off(t.p0) < 1e-9 && off(t.p1) < 1e-9;
}
/** Fraction along s of a point q that lies on it, strictly inside; null otherwise. */
function onSeg(s, q) {
  const f = fractionAt(s, q);
  return f > 1e-9 && f < 1 - 1e-9 && dist(segPoint(s, f), q) < 1e-7 ? f : null;
}

/** Every segment cut wherever any other segment crosses it. */
function split(segs) {
  const cuts = segs.map(() => [0, 1]);
  for (let i = 0; i < segs.length; i++)
    for (let j = i + 1; j < segs.length; j++)
      if (overlap(segs[i], segs[j])) {
        // edges on one line or circle: each is cut at the other's ends, so shared stretches match exactly
        for (const q of [segStart(segs[j]), segEnd(segs[j])]) { const f = onSeg(segs[i], q); if (f !== null) cuts[i].push(f); }
        for (const q of [segStart(segs[i]), segEnd(segs[i])]) { const f = onSeg(segs[j], q); if (f !== null) cuts[j].push(f); }
      } else for (const m of meet(segs[i], segs[j])) { cuts[i].push(m.ts); cuts[j].push(m.tt); }
  return segs.flatMap((s, i) => {
    const c = [...new Set(cuts[i])].sort((x, y) => x - y);
    return c.slice(1).map((f, k) => cutSeg(s, c[k], f)).filter(p => segLength(p) > 1e-9);
  });
}

const scaleOf = segs => {
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const s of segs) for (const p of [segStart(s), segEnd(s), segPoint(s, 0.5)]) {
    x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x); y1 = Math.max(y1, p.y);
  }
  return Math.hypot(x1 - x0, y1 - y0) || 1;
};

/** Pieces joined end to start into paths; closed when they come home. */
function chain(pieces, tol, closedOnly) {
  const used = new Array(pieces.length).fill(false), out = [];
  for (let i = 0; i < pieces.length; i++) {
    if (used[i]) continue;
    used[i] = true;
    const segs = [pieces[i]], home = segStart(pieces[i]);
    for (;;) {
      const end = segEnd(segs.at(-1));
      if (segs.length > 1 && dist(end, home) < tol) break;
      let best = -1, bd = tol;
      for (let j = 0; j < pieces.length; j++) if (!used[j]) { const d = dist(segStart(pieces[j]), end); if (d < bd) { bd = d; best = j; } }
      if (best < 0) break;
      used[best] = true; segs.push(pieces[best]);
    }
    const closed = dist(segEnd(segs.at(-1)), home) < tol;
    if (closed || !closedOnly) out.push(path(merge(segs), closed));
  }
  return out;
}

/** Neighbouring pieces that lie on one line or one circle become one segment again. */
function merge(segs) {
  const out = [];
  for (const s of segs) {
    const p = out.at(-1);
    if (p && p.k === 'L' && s.k === 'L' && Math.abs((p.p1.x - p.p0.x) * (s.p1.y - s.p0.y) - (p.p1.y - p.p0.y) * (s.p1.x - s.p0.x)) < 1e-9 * segLength(p) * segLength(s) && dot(sub(p.p1, p.p0), sub(s.p1, s.p0)) > 0) out[out.length - 1] = L(p.p0, s.p1);
    else if (p && p.k === 'A' && s.k === 'A' && dist(p.c, s.c) < 1e-9 && Math.abs(p.r - s.r) < 1e-9 && Math.sign(p.da) === Math.sign(s.da) && Math.abs(p.da + s.da) < TAU) out[out.length - 1] = A(p.c, p.r, p.a0, p.da + s.da);
    else out.push(s);
  }
  return out;
}

/**
 * The region where rule(in1, in2, ...) holds, `in_k` being whether a point is inside the k-th
 * region. Every edge of every region is cut where edges cross; a piece is kept where the rule
 * differs on its two sides, and turned so the kept side is on its left.
 */
export function combine(rule, ...regions) {
  const tagged = regions.flatMap(r => r.flatMap(p => p.segs));
  const scale = scaleOf(tagged), e = 1e-7 * scale;
  // slivers shorter than the join tolerance only confuse the chaining; the gap they leave is within it
  const pieces = split(tagged).filter(s => segLength(s) > 10 * e);
  const at = q => rule(...regions.map(r => winding(q, r) !== 0));
  const kept = [];
  for (const s of pieces) {
    const m = segPoint(s, 0.5), n = leftOf(polar(1, segHeading(s, 0.5)));
    const l = at(add(m, mul(n, e))), r = at(sub(m, mul(n, e)));
    if (l === r) continue;
    const k = l ? s : revSeg(s);
    if (kept.some(o => o.k === k.k && dist(segStart(o), segStart(k)) < 100 * e && dist(segEnd(o), segEnd(k)) < 100 * e && dist(segPoint(o, 0.5), segPoint(k, 0.5)) < 100 * e)) continue;
    kept.push(k);
  }
  return chain(kept, 100 * e, false);
}
export const union = (a, b) => combine((x, y) => x || y, a, b);
export const intersect = (a, b) => combine((x, y) => x && y, a, b);
export const subtract = (a, b) => combine((x, y) => x && !y, a, b);
export const xor = (a, b) => combine((x, y) => x !== y, a, b);

/** Paths cut to the part inside the region (keep = 'in') or outside it ('out'); open paths come back. */
export function clip(paths, region, keep = 'in') {
  const edges = region.flatMap(p => p.segs), want = keep === 'in';
  return paths.flatMap(p => {
    const runs = [];
    let run = [];
    for (const s of p.segs) {
      const cuts = [0, 1];
      for (const t of edges) for (const m of meet(s, t)) cuts.push(m.ts);
      const c = [...new Set(cuts)].sort((x, y) => x - y);
      for (let k = 0; k + 1 < c.length; k++) {
        if (c[k + 1] - c[k] < 1e-12) continue;
        const piece = cutSeg(s, c[k], c[k + 1]);
        if (inside(segPoint(piece, 0.5), region) === want) run.push(piece);
        else if (run.length) { runs.push(run); run = []; }
      }
    }
    if (run.length) runs.push(run);
    // a closed path that never left the region comes back closed; one cut open may rejoin at its start
    if (p.closed && runs.length === 1 && runs[0].length === p.segs.length) return [path(runs[0], true)];
    if (p.closed && runs.length > 1 && dist(segEnd(runs.at(-1).at(-1)), segStart(runs[0][0])) < 1e-9) runs[0] = [...runs.pop(), ...runs[0]];
    return runs.map(r => path(merge(r), false));
  });
}
