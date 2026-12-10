// fit: any smooth curve as exact kit geometry. A curve is a function t -> point for t in [0, 1];
// fit(curve, tol) returns an open kit path of arcs (lines where the curve is straight), joined
// tangent, that stays within `tol` of the curve everywhere it was sampled. Each piece is the
// biarc between the curve's own points and directions at its ends, halved until it fits, so
// tangency at every joint comes from the curve itself, never from a guess.
//
//   fit(t => v(t * 100, 30 * t * t), 0.05)                 // a parabola
//   fit(t => cam(rib(t)), 0.1)                              // a 3D curve as a camera sees it
//   fit(curve, tol, { breaks: [0.5] })                      // the curve has a corner at t = 0.5
import { v, sub, add, mul, dist, angleOf, segPoint, path, biarc } from './kit.mjs';

/** Distance from q to a line or arc segment. */
export function segDistance(s, q) {
  if (s.k === 'L') {
    const d = sub(s.p1, s.p0), n = d.x * d.x + d.y * d.y;
    const t = n ? Math.max(0, Math.min(1, ((q.x - s.p0.x) * d.x + (q.y - s.p0.y) * d.y) / n)) : 0;
    return dist(q, add(s.p0, mul(d, t)));
  }
  const turn = Math.abs(s.da), a = (angleOf(sub(q, s.c)) - s.a0) * Math.sign(s.da);
  const u = ((a % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  if (u <= turn) return Math.abs(dist(q, s.c) - s.r);
  return Math.min(dist(q, segPoint(s, 0)), dist(q, segPoint(s, 1)));
}

/**
 * The curve as tangent arcs within `tol`. `breaks` lists parameters where the curve has a
 * corner; the fit restarts there, so the corner is kept rather than rounded.
 */
export function fit(curve, tol, { breaks = [], samples = 16, depth = 14 } = {}) {
  const cuts = [0, ...breaks.filter(t => t > 0 && t < 1).sort((a, b) => a - b), 1];
  const segs = [];
  for (let k = 0; k < cuts.length - 1; k++) {
    const t0 = cuts[k], t1 = cuts[k + 1], e = (t1 - t0) * 1e-6;
    const head = t => angleOf(sub(curve(Math.min(t + e, t1)), curve(Math.max(t - e, t0))));
    const piece = (a, b, d) => {
      const arcs = biarc(curve(a), head(a), curve(b), head(b));
      let worst = 0;
      for (let i = 1; i < samples; i++) {
        const q = curve(a + ((b - a) * i) / samples);
        worst = Math.max(worst, Math.min(...arcs.map(s => segDistance(s, q))));
      }
      if (worst <= tol || d >= depth) segs.push(...arcs);
      else { const m = (a + b) / 2; piece(a, m, d + 1); piece(m, b, d + 1); }
    };
    piece(t0, t1, 0);
  }
  return path(segs, false);
}

/** The largest distance from the curve, sampled `n` times, to a path. */
export function fitError(curve, p, n = 400) {
  let worst = 0;
  for (let i = 0; i <= n; i++) worst = Math.max(worst, Math.min(...p.segs.map(s => segDistance(s, curve(i / n)))));
  return worst;
}
