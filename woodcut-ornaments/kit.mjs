// Kit: the drawing's material. Every shape is a chain of straight lines and circular arcs.
//
//   v add sub mul dot cross len dist unit polar angleOf lerp leftOf rad deg TAU   vectors
//   L(p0, p1)  A(c, r, a0, da)   segments; segStart segEnd segPoint segHeading segLength revSeg
//   arcThrough arcFromTangent arcToTangent arcSag biarc   the arc that meets given ends and directions
//   circleCircle lineCircleT carriersMeet fractionAt cutSeg   crossings and pieces of segments
//   path circle polygon polyline revPath wound signedArea sample   paths ({segs, closed})
//   Turtle(p, heading).line(d).arc(r, turn).arcTo(q).to(q).path()   walking: tangent by construction
//   offset(path, d) strokeOutline(path, w) gouge(start, heading, arcs, h)   thickness, exactly
//   xf.move/scale/rot/flipX/flipY/compose/basis, ap, xfSeg, xfPath, xfAll, mirrorX   transforms
//   pathData nodeCount   output
//
// Angles and sides are those of the maths frame: a positive angle turns from +x towards +y and
// "left" is +90° from the direction of travel. Drawings use a y-down frame, so on screen a
// positive turn is clockwise and "left" of travel is on the traveller's right.
export const TAU = Math.PI * 2;
export const rad = d => (d * Math.PI) / 180;
export const deg = r => (r * 180) / Math.PI;

export const v = (x, y) => ({ x, y });
export const add = (a, b) => v(a.x + b.x, a.y + b.y);
export const sub = (a, b) => v(a.x - b.x, a.y - b.y);
export const mul = (a, k) => v(a.x * k, a.y * k);
export const dot = (a, b) => a.x * b.x + a.y * b.y;
export const cross = (a, b) => a.x * b.y - a.y * b.x;
export const len = a => Math.hypot(a.x, a.y);
export const dist = (a, b) => len(sub(a, b));
export const unit = a => mul(a, 1 / len(a));
export const polar = (r, a) => v(r * Math.cos(a), r * Math.sin(a));
export const angleOf = a => Math.atan2(a.y, a.x);
export const lerp = (a, b, t) => v(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const leftOf = a => v(-a.y, a.x); // rotate +90°

// ---- segments ---------------------------------------------------------------------------
// Line: {k:'L', p0, p1}.  Arc: {k:'A', c, r, a0, da} with p(a) = c + r(cos a, sin a), da signed.
export const L = (p0, p1) => ({ k: 'L', p0, p1 });
export const A = (c, r, a0, da) => ({ k: 'A', c, r, a0, da });
export const segStart = s => (s.k === 'L' ? s.p0 : add(s.c, polar(s.r, s.a0)));
export const segEnd = s => (s.k === 'L' ? s.p1 : add(s.c, polar(s.r, s.a0 + s.da)));
export const segPoint = (s, t) =>
  s.k === 'L' ? lerp(s.p0, s.p1, t) : add(s.c, polar(s.r, s.a0 + s.da * t));
export const segHeading = (s, t) =>
  s.k === 'L' ? angleOf(sub(s.p1, s.p0)) : s.a0 + s.da * t + (Math.sign(s.da) * Math.PI) / 2;
export const segLength = s => (s.k === 'L' ? dist(s.p0, s.p1) : Math.abs(s.da) * s.r);
export const revSeg = s => (s.k === 'L' ? L(s.p1, s.p0) : A(s.c, s.r, s.a0 + s.da, -s.da));

/** Arc around centre c from p0 to p1, going counter-clockwise (dir > 0) or clockwise. */
export function arcThrough(c, p0, p1, dir) {
  const a0 = angleOf(sub(p0, c));
  let da = angleOf(sub(p1, c)) - a0;
  if (dir > 0) while (da <= 1e-12) da += TAU;
  else while (da >= -1e-12) da -= TAU;
  return A(c, dist(p0, c), a0, da);
}

/** The arc that leaves p in direction `heading` and reaches q (or a line if q is dead ahead). */
export function arcFromTangent(p, heading, q) {
  const t = polar(1, heading), d = sub(q, p);
  // the arc turns through twice the angle between the heading and the chord, so its sweep is
  // known directly and a nearly straight arc can never wrap round to a full turn
  const half = Math.atan2(cross(t, d), dot(t, d));
  if (Math.abs(half) < 1e-9) return L(p, q);
  const R = len(d) / (2 * Math.sin(half)); // signed: centre is on the left when R > 0
  const c = add(p, mul(leftOf(t), R));
  return A(c, Math.abs(R), angleOf(sub(p, c)), 2 * half);
}
/** The arc that arrives at q in direction `heading`, having started at p. */
export const arcToTangent = (p, q, heading) => revSeg(arcFromTangent(q, heading + Math.PI, p));

/** Arc from p to q whose midpoint sits `sag` to the left of the chord (negative: right). */
export function arcSag(p, q, sag) {
  if (Math.abs(sag) < 1e-9) return L(p, q);
  const h = dist(p, q) / 2;
  const R = (h * h + sag * sag) / (2 * sag); // signed
  const m = lerp(p, q, 0.5), n = unit(leftOf(sub(q, p)));
  const c = add(m, mul(n, sag - R));
  return arcThrough(c, p, q, sag > 0 ? -1 : 1);
}

export function circleCircle(c1, r1, c2, r2) {
  const d = dist(c1, c2);
  if (d === 0 || d > r1 + r2 + 1e-9 || d < Math.abs(r1 - r2) - 1e-9) return [];
  const a = (r1 * r1 - r2 * r2 + d * d) / (2 * d);
  const h = Math.sqrt(Math.max(0, r1 * r1 - a * a));
  const m = add(c1, mul(sub(c2, c1), a / d));
  const n = mul(leftOf(sub(c2, c1)), h / d);
  return [add(m, n), sub(m, n)];
}
/** Points where the line p + t·d meets the circle (c, r), as t values in increasing order. */
export function lineCircleT(p, d, c, r) {
  const f = sub(p, c), a = dot(d, d), b = 2 * dot(f, d), cc = dot(f, f) - r * r;
  const disc = b * b - 4 * a * cc;
  if (disc < 0) return [];
  const s = Math.sqrt(disc);
  return [(-b - s) / (2 * a), (-b + s) / (2 * a)];
}

// ---- paths ------------------------------------------------------------------------------
// Path: {segs, closed}.
export const path = (segs, closed = true) => ({ segs, closed });
export const revPath = p => path(p.segs.map(revSeg).reverse(), p.closed);
export const circle = (c, r) => path([A(c, r, 0, Math.PI), A(c, r, Math.PI, Math.PI)], true);
export const polygon = pts => path(pts.map((p, i) => L(p, pts[(i + 1) % pts.length])), true);
export const polyline = pts => path(pts.slice(1).map((p, i) => L(pts[i], p)), false);

/** Turtle: walk forward in straight lines and arcs; each arc starts in the current heading. */
export class Turtle {
  constructor(p, heading) { this.p = p; this.h = heading; this.segs = []; }
  line(d) { const q = add(this.p, polar(d, this.h)); this.segs.push(L(this.p, q)); this.p = q; return this; }
  to(q) { this.h = angleOf(sub(q, this.p)); this.segs.push(L(this.p, q)); this.p = q; return this; }
  /** Arc of radius r turning by `turn` radians (positive: to the left, clockwise on screen). */
  arc(r, turn) {
    const c = add(this.p, polar(r, this.h + (Math.sign(turn) * Math.PI) / 2));
    const a0 = angleOf(sub(this.p, c));
    this.segs.push(A(c, r, a0, turn));
    this.p = add(c, polar(r, a0 + turn)); this.h += turn; return this;
  }
  /** Arc that keeps the current heading and lands on q. */
  arcTo(q) { const s = arcFromTangent(this.p, this.h, q); this.segs.push(s); this.h = segHeading(s, 1); this.p = q; return this; }
  turn(a) { this.h += a; return this; }
  path(closed = true) { return path(this.segs, closed); }
}

/** Sample a path into points (for area, bounds and reach checks). */
export function sample(p, step = 0.02) {
  const pts = [];
  for (const s of p.segs) {
    const n = s.k === 'L' ? 1 : Math.max(2, Math.ceil(Math.abs(s.da) / step));
    for (let i = 0; i < n; i++) pts.push(segPoint(s, i / n));
  }
  pts.push(segEnd(p.segs[p.segs.length - 1]));
  return pts;
}
export function signedArea(p) {
  const pts = sample(p);
  let a = 0;
  for (let i = 0; i < pts.length; i++) a += cross(pts[i], pts[(i + 1) % pts.length]);
  return a / 2;
}
/** Wind every closed path the same way, so overlapping subpaths union under nonzero fill. */
export const wound = (p, sign = 1) => (Math.sign(signedArea(p)) === sign ? p : revPath(p));

/** Candidate crossing points of two segments' carrier lines/circles. */
export function carriersMeet(s, t) {
  if (s.k === 'A' && t.k === 'A') return circleCircle(s.c, s.r, t.c, t.r);
  if (s.k === 'L' && t.k === 'L') {
    const d1 = sub(s.p1, s.p0), d2 = sub(t.p1, t.p0), den = cross(d1, d2);
    return Math.abs(den) < 1e-12 ? [] : [add(s.p0, mul(d1, cross(sub(t.p0, s.p0), d2) / den))];
  }
  const [l, a] = s.k === 'L' ? [s, t] : [t, s], d = sub(l.p1, l.p0);
  return lineCircleT(l.p0, d, a.c, a.r).map(u => add(l.p0, mul(d, u)));
}
/** Position of q along a segment, as a fraction of its length (outside 0..1: beyond an end). */
export function fractionAt(s, q) {
  if (s.k === 'L') { const d = sub(s.p1, s.p0); return dot(sub(q, s.p0), d) / dot(d, d); }
  const sign = Math.sign(s.da);
  let a = (angleOf(sub(q, s.c)) - s.a0) * sign; // angle travelled in the arc's own direction
  while (a < -Math.PI + Math.abs(s.da) / 2) a += TAU;
  while (a > Math.PI + Math.abs(s.da) / 2) a -= TAU;
  return a / Math.abs(s.da);
}
export const cutSeg = (s, f0, f1) => (s.k === 'L' ? L(lerp(s.p0, s.p1, f0), lerp(s.p0, s.p1, f1)) : A(s.c, s.r, s.a0 + s.da * f0, s.da * (f1 - f0)));

/**
 * Parallel curve at distance d to the left of travel (negative: right). The parallel of an
 * arc is a concentric arc, so the result is again lines and arcs. A corner that opens on the
 * offset side gets a round join; where the parallels overlap they are cut back to their
 * crossing, and a segment that is swallowed whole is dropped.
 */
export function offset(p, d) {
  const n = p.segs.length;
  const off = p.segs.map(s => {
    if (s.k === 'L') { const m = mul(unit(leftOf(sub(s.p1, s.p0))), d); return L(add(s.p0, m), add(s.p1, m)); }
    const r = s.r - Math.sign(s.da) * d;
    return r > 1e-9 ? A(s.c, r, s.a0, s.da) : null;
  });
  const alive = off.map(s => s !== null);
  for (let guard = 0; guard < 4 * n; guard++) {
    const from = new Array(n).fill(0), to = new Array(n).fill(1), joins = new Array(n).fill(null);
    const idx = [...off.keys()].filter(i => alive[i]);
    let dropped = false;
    for (let k = 0; k < idx.length && !dropped; k++) {
      if (!p.closed && k === idx.length - 1) break;
      const i = idx[k], j = idx[(k + 1) % idx.length], adjacent = j === (i + 1) % n;
      let turn = segHeading(p.segs[j], 0) - segHeading(p.segs[i], 1);
      while (turn > Math.PI) turn -= TAU;
      while (turn < -Math.PI) turn += TAU;
      if (adjacent && Math.abs(turn) < 1e-6) continue;
      const corner = segEnd(p.segs[i]);
      if (adjacent && Math.sign(turn) !== Math.sign(d)) {
        joins[i] = A(corner, Math.abs(d), segHeading(p.segs[i], 1) + (Math.sign(d) * Math.PI) / 2, turn);
        continue;
      }
      const hits = carriersMeet(off[i], off[j]).map(q => ({ q, fi: fractionAt(off[i], q), fj: fractionAt(off[j], q) }))
        .sort((a, b) => dist(a.q, corner) - dist(b.q, corner));
      // across a dropped segment the neighbours may also grow along their carriers to meet
      const grow = adjacent ? 0 : 3 * Math.abs(d), gi = grow / segLength(off[i]), gj = grow / segLength(off[j]);
      const ok = hits.find(h => h.fi >= -1e-9 && h.fi <= 1 + gi + 1e-9 && h.fj >= -gj - 1e-9 && h.fj <= 1 + 1e-9);
      if (ok) { to[i] = ok.fi; from[j] = ok.fj; continue; }
      const h = hits[0];
      const drop = h && h.fj > 1 ? j : h && h.fi < 0 ? i : segLength(off[i]) < segLength(off[j]) ? i : j;
      alive[drop] = false; dropped = true;
    }
    if (dropped) continue;
    const gone = idx.find(i => to[i] - from[i] <= 1e-9);
    if (gone !== undefined) { alive[gone] = false; continue; }
    const out = [];
    for (const i of idx) { out.push(cutSeg(off[i], from[i], to[i])); if (joins[i]) out.push(joins[i]); }
    return path(out, p.closed);
  }
  throw new Error('offset did not settle');
}

/** Outline of an open tangent-continuous chain stroked to width w with round ends. */
export function strokeOutline(p, w) {
  const l = offset(p, w / 2).segs, r = offset(p, -w / 2).segs.map(revSeg).reverse();
  const end = segEnd(p.segs[p.segs.length - 1]), start = segStart(p.segs[0]);
  const hEnd = segHeading(p.segs[p.segs.length - 1], 1), hStart = segHeading(p.segs[0], 0);
  return path([
    ...l,
    A(end, w / 2, hEnd + Math.PI / 2, -Math.PI),
    ...r,
    A(start, w / 2, hStart - Math.PI / 2, -Math.PI),
  ], true);
}

// ---- transforms -------------------------------------------------------------------------
// Similarity (optionally mirrored): p -> (a·x + c·y + e, b·x + d·y + f).
export const xf = {
  id: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  move: (x, y) => ({ a: 1, b: 0, c: 0, d: 1, e: x, f: y }),
  scale: s => ({ a: s, b: 0, c: 0, d: s, e: 0, f: 0 }),
  rot: t => ({ a: Math.cos(t), b: Math.sin(t), c: -Math.sin(t), d: Math.cos(t), e: 0, f: 0 }),
  flipX: () => ({ a: -1, b: 0, c: 0, d: 1, e: 0, f: 0 }),
  flipY: () => ({ a: 1, b: 0, c: 0, d: -1, e: 0, f: 0 }),
  /** compose(m1, m2, ...) applies m1 first. */
  compose: (...ms) => ms.reduce((m, n) => ({
    a: n.a * m.a + n.c * m.b, b: n.b * m.a + n.d * m.b,
    c: n.a * m.c + n.c * m.d, d: n.b * m.c + n.d * m.d,
    e: n.a * m.e + n.c * m.f + n.e, f: n.b * m.e + n.d * m.f + n.f,
  })),
};
export const ap = (m, p) => v(m.a * p.x + m.c * p.y + m.e, m.b * p.x + m.d * p.y + m.f);
export function xfSeg(m, s) {
  if (s.k === 'L') return L(ap(m, s.p0), ap(m, s.p1));
  const det = m.a * m.d - m.b * m.c, c = ap(m, s.c);
  const a0 = angleOf(sub(ap(m, segStart(s)), c));
  return A(c, s.r * Math.sqrt(Math.abs(det)), a0, s.da * Math.sign(det));
}
export const xfPath = (m, p) => path(p.segs.map(s => xfSeg(m, s)), p.closed);
export const xfAll = (m, ps) => ps.map(p => xfPath(m, p));
export const mirrorX = ps => xfAll(xf.flipX(), ps);

// ---- output -----------------------------------------------------------------------------
const fmtTo = decimals => n => { const k = 10 ** decimals, s = (Math.round(n * k) / k).toFixed(decimals).replace(/\.?0+$/, ''); return s === '-0' ? '0' : s; };
/**
 * SVG / Android path data (same grammar) in a y-down frame: sweep flag 1 = positive angle.
 * Coordinates are written to `decimals` places.
 */
export function pathData(paths, { decimals = 2 } = {}) {
  const fmt = fmtTo(decimals);
  let d = '';
  for (const p of paths) {
    if (!p.segs.length) continue;
    const s0 = segStart(p.segs[0]);
    d += `M${fmt(s0.x)},${fmt(s0.y)}`;
    p.segs.forEach((s, i) => {
      if (s.k === 'L') {
        // Z draws a closing line home, so one written out as well would only repeat it
        const home = p.closed && i === p.segs.length - 1 && dist(s.p1, s0) < 1e-9;
        if (!home) d += `L${fmt(s.p1.x)},${fmt(s.p1.y)}`;
        return;
      }
      // written in pieces of at most a quarter turn: rounding the end points and radius then
      // moves no point of the arc by more than about 2.5 units of the last decimal; near a
      // half turn the centre would swing far for a small rounding
      const parts = Math.ceil(Math.abs(s.da) / (Math.PI / 2) - 1e-9);
      for (let i = 0; i < parts; i++) {
        const da = s.da / parts, b = add(s.c, polar(s.r, s.a0 + da * i)), e = add(s.c, polar(s.r, s.a0 + da * (i + 1)));
        // an arc whose ends round to one point would be omitted (SVG 1.1 F.6.2), and one whose
        // radius rounds to nothing is, at this precision, a line: both are written as a line, so a
        // stroke that is only that arc still shows its round cap as a dot
        const point = fmt(b.x) === fmt(e.x) && fmt(b.y) === fmt(e.y);
        d += point || +fmt(s.r) === 0 ? `L${fmt(e.x)},${fmt(e.y)}` : `A${fmt(s.r)},${fmt(s.r)} 0 ${Math.abs(da) > Math.PI ? 1 : 0},${da > 0 ? 1 : 0} ${fmt(e.x)},${fmt(e.y)}`;
      }
    });
    if (p.closed) d += 'Z';
  }
  return d;
}
export const nodeCount = paths => paths.reduce((n, p) => n + p.segs.length + 1, 0);

/** Map a local frame onto the canvas: local +x runs along u, local +y along n, origin at o. */
xf.basis = (u, n, o, s = 1) => ({ a: u.x * s, b: u.y * s, c: n.x * s, d: n.y * s, e: o.x, f: o.y });

/**
 * Biarc: the two arcs, joined tangent, that leave p0 in heading h0 and arrive at p1 in heading
 * h1 (the equal-tangent-length biarc). When a single arc already does this, both halves lie on
 * it. Lines stand in for arcs of infinite radius.
 */
export function biarc(p0, h0, p1, h1) {
  const t0 = polar(1, h0), t1 = polar(1, h1), d = sub(p1, p0), t = add(t0, t1);
  const c = 1 - dot(t0, t1), vt = dot(d, t);
  const k = c < 1e-12 ? dot(d, d) / (4 * dot(d, t0)) : (-vt + Math.sqrt(vt * vt + 2 * c * dot(d, d))) / (2 * c);
  const j = lerp(add(p0, mul(t0, k)), sub(p1, mul(t1, k)), 0.5);
  return [arcFromTangent(p0, h0, j), arcToTangent(j, p1, h1)];
}

/**
 * A gouge cut: the band round a chain of arcs whose half-width is h[i] at the i-th joint of
 * the chain (h[0] at the start, h[n] at the end; 0 for a point). Each edge is walked from the
 * far end back, leaving the end parallel to the centre line, and every piece is the one arc
 * that carries on tangent from the last piece and lands exactly h[i] off the centre line,
 * square to it, at the next joint (Turtle.arcTo). So the width is exact at every joint and each
 * edge is a tangent chain of single arcs, with no inflection between joints.
 * `arcs` is [{r, turn}] walked from `start` in direction `heading`.
 * Returns the closed outline, the centre line's end and heading, and the two edges on their
 * own, each walked from the far end back to the start: `left` lies on the left of that
 * backward walk (the outside of a chain that turns left), `right` on its right.
 */
export function gouge(start, heading, arcs, h) {
  const mid = new Turtle(start, heading);
  for (const a of arcs) mid.arc(a.r, a.turn);
  const n = arcs.length;
  const joint = i => (i < n ? segStart(mid.segs[i]) : segEnd(mid.segs[n - 1]));
  const along = i => (i < n ? segHeading(mid.segs[i], 0) : segHeading(mid.segs[n - 1], 1));
  // side +1 is the left of the backward walk, the right of the forward one
  const at = (side, i) => add(joint(i), polar(side * h[i], along(i) - Math.PI / 2));
  const edge = side => {
    const t = new Turtle(at(side, n), along(n) + Math.PI);
    for (let i = n - 1; i >= 0; i--) t.arcTo(at(side, i));
    return t.segs;
  };
  const l = edge(1), r = edge(-1);
  const lEnd = segEnd(l.at(-1)), rEnd = segEnd(r.at(-1)), lStart = segStart(l[0]), rStart = segStart(r[0]);
  const outline = [...l, L(lEnd, rEnd), ...r.map(revSeg).reverse()];
  if (dist(rStart, lStart) > 1e-12) outline.push(L(rStart, lStart));
  return { outline: path(outline, true), end: mid.p, endHeading: mid.h, left: l, right: r };
}
