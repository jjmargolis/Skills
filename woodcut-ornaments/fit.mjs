// Fit: any curve as exact lines and arcs.
//
// kit.mjs is exact where the algebra closes: lines and circles stay lines and circles under
// moves, turns, mirrors and scaling. Everything else (a conic, a projected 3D member, a level
// set, a curve through a map, an edge whose width varies) is written as a function and handed
// to `fit`, which returns a tangent chain of lines and arcs within a stated tolerance. Choose
// the tolerance from the real size: a tenth of a pixel there is invisible.
//
//   fit(curve, tol, {breaks})  curve: t in [0,1] -> point. Open kit path, tangent at every join
//                              except at `breaks` (t values where the curve has a corner).
//   warp(path, map, tol)       a kit path through any map p -> p (perspective, a bend, a camera
//                              composed with a lift to 3D). Corners of the path stay corners.
//   band(path, w, tol)         closed outline of a path whose width w(s) varies with the
//                              fraction s of its length: a swelling stroke, a tapering cut.
//   curves.conic/ellipse/cubic/clothoid/through   named curves, each t -> point, ready for fit;
//                              `through(points)` is the smooth curve through measured points.
//   arcLength(path)            {total, at(s)}: the point and heading at fraction s of length.
//   fitError(curve, path)      the largest distance from the curve to the path, measured.
import {
  v, add, sub, mul, dot, dist, polar, angleOf, unit, leftOf, L, A, TAU,
  segPoint, segHeading, segLength, segStart, segEnd, path, biarc,
} from './kit.mjs';

const EPS = 1e-6;

/** Distance from q to a segment. */
export function segDistance(s, q) {
  if (s.k === 'L') {
    const d = sub(s.p1, s.p0), t = Math.max(0, Math.min(1, dot(sub(q, s.p0), d) / (dot(d, d) || 1)));
    return dist(q, add(s.p0, mul(d, t)));
  }
  let a = (angleOf(sub(q, s.c)) - s.a0) * Math.sign(s.da);
  a = ((a % TAU) + TAU) % TAU;
  if (a <= Math.abs(s.da)) return Math.abs(dist(q, s.c) - s.r);
  return Math.min(dist(q, segStart(s)), dist(q, segEnd(s)));
}
const chainDist = (segs, q) => Math.min(...segs.map(s => segDistance(s, q)));

/** Heading of a curve at t, by central differences (one-sided at the ends of [a, b]). */
function headingAt(f, t, a, b) {
  const h = 1e-6 * Math.max(1e-3, b - a);
  const t0 = Math.max(a, t - h), t1 = Math.min(b, t + h);
  const d = sub(f(t1), f(t0));
  return Math.hypot(d.x, d.y) > 1e-14 ? angleOf(d) : null;
}

/**
 * Fit the curve on [a, b] with biarcs: the two arcs that match the curve's points and
 * directions at both ends. Where the biarc strays more than tol from points sampled on the
 * curve, halve the interval. Biarcs match tangents, so the chain is tangent at every join.
 */
function fitPiece(f, a, b, tol, depth, out) {
  const p0 = f(a), p1 = f(b);
  for (const [p, t] of [[p0, a], [p1, b]]) if (!Number.isFinite(p?.x) || !Number.isFinite(p?.y)) throw new Error(`fit: the curve has no finite point at t = ${t}`);
  if (dist(p0, p1) < EPS * 1e-3) { // a closed curve comes home: fit its two halves
    if (b - a > 1e-6 && depth < 2) { fitPiece(f, a, (a + b) / 2, tol, depth + 1, out); fitPiece(f, (a + b) / 2, b, tol, depth + 1, out); }
    return;
  }
  let h0 = headingAt(f, a, a, b), h1 = headingAt(f, b, a, b);
  const chord = angleOf(sub(p1, p0));
  h0 ??= chord; h1 ??= chord;
  let segs = null;
  try { segs = biarc(p0, h0, p1, h1).filter(s => s.k === 'L' || (isFinite(s.r) && isFinite(s.da))); } catch { segs = null; }
  const ok = segs && segs.length === 2 && segs.every(s => segs && (s.k === 'L' || s.r < 1e9));
  if (ok) {
    let err = 0;
    for (let i = 1; i < 12; i++) err = Math.max(err, chainDist(segs, f(a + ((b - a) * i) / 12)));
    // a biarc can match the samples and still loop between them: its length must be near the curve's
    const curveLen = [...Array(12)].reduce((s, _, i) => s + dist(f(a + ((b - a) * i) / 12), f(a + ((b - a) * (i + 1)) / 12)), 0);
    const arcLen = segs.reduce((s, g) => s + segLength(g), 0);
    if (err <= tol && arcLen <= curveLen * 1.05 + tol) {
      // an arc that bulges less than a hundredth of tol is written as the line it is
      for (const s of segs) if (segLength(s) > 1e-12) out.push(s.k === 'A' && s.r * (1 - Math.cos(s.da / 2)) < tol / 100 ? L(segStart(s), segEnd(s)) : s);
      return;
    }
  }
  if (depth > 16) { out.push(L(p0, p1)); return; } // 2^16 pieces: a curve this wild is better cut at `breaks`
  const m = (a + b) / 2;
  fitPiece(f, a, m, tol, depth + 1, out);
  fitPiece(f, m, b, tol, depth + 1, out);
}

/**
 * Lines and arcs within `tol` of the curve t -> point, t in [0, 1]. The curve is first cut at
 * `breaks` (its corners) and into `pieces` equal spans, so a feature narrower than the first
 * samples is not missed; raise `pieces` for a curve that wiggles many times.
 */
export function fit(curve, tol = 0.05, { breaks = [], pieces = 2, closed = false } = {}) {
  const cuts = [...new Set([0, 1, ...breaks])].filter(t => t >= 0 && t <= 1).sort((x, y) => x - y);
  const segs = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    for (let k = 0; k < pieces; k++) {
      const a = cuts[i] + ((cuts[i + 1] - cuts[i]) * k) / pieces, b = cuts[i] + ((cuts[i + 1] - cuts[i]) * (k + 1)) / pieces;
      fitPiece(curve, a, b, tol, 0, segs);
    }
  }
  return path(segs, closed);
}

/** A kit path through any map p -> p. Each segment is fitted on its own, so corners stay corners. */
export function warp(p, map, tol = 0.05) {
  const segs = p.segs.flatMap(s => fit(t => map(segPoint(s, t)), tol, { pieces: s.k === 'L' ? 2 : 4 }).segs);
  return path(segs, p.closed);
}

/** Length along a path: total, and the point and heading at a fraction s of it. */
export function arcLength(p) {
  const lens = p.segs.map(segLength), total = lens.reduce((x, y) => x + y, 0);
  const at = s => {
    let d = Math.max(0, Math.min(1, s)) * total;
    for (let i = 0; i < p.segs.length; i++) {
      if (d <= lens[i] || i === p.segs.length - 1) {
        const t = lens[i] ? Math.min(1, d / lens[i]) : 0;
        return { p: segPoint(p.segs[i], t), h: segHeading(p.segs[i], t), i, t };
      }
      d -= lens[i];
    }
  };
  // joints, as fractions of length: the places a band's edge may turn a corner
  const joints = []; let acc = 0;
  for (const l of lens.slice(0, -1)) { acc += l; joints.push(acc / total); }
  return { total, at, joints };
}

/**
 * The closed outline of an open path whose width is w(s) at fraction s of its length. Each
 * edge is the curve p(s) ± n(s)·w(s)/2, fitted. Ends where the width is above zero get round
 * caps. Keep w's change gentle against the path's curvature, or an edge folds over.
 */
export function band(p, w, tol = 0.05) {
  const { at, joints } = arcLength(p);
  const edge = side => s => { const { p: q, h } = at(s); return add(q, mul(polar(1, h + Math.PI / 2), (side * w(s)) / 2)); };
  const left = fit(edge(1), tol, { breaks: joints, pieces: 1 }).segs;
  const right = fit(edge(-1), tol, { breaks: joints, pieces: 1 }).segs;
  const back = right.map(s => (s.k === 'L' ? L(s.p1, s.p0) : A(s.c, s.r, s.a0 + s.da, -s.da))).reverse();
  const cap = s => {
    const { p: q, h } = at(s), r = w(s) / 2;
    if (r < tol / 4) return []; // a cap thinner than the tolerance is a point
    return s === 1 ? [A(q, r, h + Math.PI / 2, -Math.PI)] : [A(q, r, h - Math.PI / 2, -Math.PI)];
  };
  return path([...left, ...cap(1), ...back, ...cap(0)], true);
}

/** The largest distance from points sampled on the curve to the path. */
export function fitError(curve, p, n = 400) {
  let worst = 0;
  for (let i = 0; i <= n; i++) worst = Math.max(worst, chainDist(p.segs, curve(i / n)));
  return worst;
}

/** Curves worth having by name: each is t -> point, ready for fit. */
export const curves = {
  /** Conic through p0 and p2 with control p1 and weight w (w < 1 ellipse, 1 parabola, > 1 hyperbola). */
  conic: (p0, p1, p2, w = 1) => t => {
    const a = (1 - t) ** 2, b = 2 * w * t * (1 - t), c = t * t, s = a + b + c;
    return v((a * p0.x + b * p1.x + c * p2.x) / s, (a * p0.y + b * p1.y + c * p2.y) / s);
  },
  /** Ellipse with centre c, radii rx, ry, turned by rot, from angle a0 through da. */
  ellipse: (c, rx, ry, rot = 0, a0 = 0, da = TAU) => t => {
    const a = a0 + da * t, x = rx * Math.cos(a), y = ry * Math.sin(a);
    return v(c.x + x * Math.cos(rot) - y * Math.sin(rot), c.y + x * Math.sin(rot) + y * Math.cos(rot));
  },
  /** Cubic Bézier. */
  cubic: (p0, p1, p2, p3) => t => {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return v(a * p0.x + b * p1.x + c * p2.x + d * p3.x, a * p0.y + b * p1.y + c * p2.y + d * p3.y);
  },
  /**
   * The smooth curve through measured points (centripetal Catmull-Rom: no loops or cusps
   * between close points). For an outline read off a reference: a silhouette, a wire, a ridge.
   */
  through: (pts, closed = false) => {
    // an open curve's ends are padded by reflection: a repeated end point would make a zero-length knot
    const P = closed ? [pts.at(-1), ...pts, pts[0], pts[1]] : [sub(mul(pts[0], 2), pts[1]), ...pts, sub(mul(pts.at(-1), 2), pts.at(-2))];
    const n = closed ? pts.length : pts.length - 1;
    return t => {
      const x = Math.min(n, Math.max(0, t * n)), i = Math.min(n - 1, Math.floor(x)), u = x - i;
      const [p0, p1, p2, p3] = [P[i], P[i + 1], P[i + 2], P[i + 3]];
      const k = (a, b) => Math.max(1e-9, Math.sqrt(dist(a, b)));
      const t1 = k(p0, p1), t2 = t1 + k(p1, p2), t3 = t2 + k(p2, p3), tt = t1 + (t2 - t1) * u;
      const m = (a, b, ta, tb) => (ta === tb ? a : add(mul(a, (tb - tt) / (tb - ta)), mul(b, (tt - ta) / (tb - ta))));
      const a1 = m(p0, p1, 0, t1), a2 = m(p1, p2, t1, t2), a3 = m(p2, p3, t2, t3);
      return m(m(a1, a2, 0, t2), m(a2, a3, t1, t3), t1, t2);
    };
  },
  /** Euler spiral (clothoid) of length len, curvature k0 at the start growing linearly to k1: the join with no jump in curvature. */
  clothoid: (p, heading, len, k0, k1) => t => {
    const th = u => heading + k0 * u + ((k1 - k0) * u * u) / (2 * len), n = 64, S = t * len;
    let x = 0, y = 0; // Simpson's rule
    for (let i = 0; i <= n; i++) { const u = (S * i) / n, w = i === 0 || i === n ? 1 : i % 2 ? 4 : 2; x += w * Math.cos(th(u)); y += w * Math.sin(th(u)); }
    return v(p.x + (x * S) / (3 * n), p.y + (y * S) / (3 * n));
  },
};
