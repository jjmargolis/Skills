// Fields: lines that follow a flow, and marks scattered evenly.
//
// A direction field is a function p -> angle (radians, y down). Only the line through each
// point matters, not which way along it, so a field may flip by half a turn and the lines still
// run smooth. A spacing is a number or a function p -> distance, so lines and marks crowd where
// it is small: that is how a field carries tone.
//
//   streamline(field, seed, {step, maxLen, inside, near})   {pts, closed}: the line through seed,
//          traced both ways, or once round when it closes on itself
//   streamlines(field, region, {spacing, test, step, tol, seeds})   lines filling a region,
//          evenly spaced (Jobard and Lefer 1997): each new line starts one spacing beside an
//          old one and stops when it comes within test * spacing of another. Returns kit paths.
//   scatter(region, spacing, {seed, tries})   points at least spacing(p) apart filling a region
//          (Bridson 2007 Poisson-disc sampling): where leaves, stars, stones or rivets go.
//   rng(seed)   a repeatable random number source, so a drawing is the same every time it runs
//
// Fields worth having: `along(angle)` parallel, `around(c)` circles round c, `radial(c)`, and
// `gradientOf(f)` / `levelOf(f)`: across and along the level lines of any scalar field f, which
// is how lines follow a form (a face, a hill, a dome) given as a height or a shading.
import { v, add, sub, mul, dist, polar, angleOf, polyline } from './kit.mjs';
import { inside as insideRegion } from './region.mjs';
import { fit, curves } from './fit.mjs';

/** A repeatable random source in [0, 1) (mulberry32). */
export function rng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const spacingAt = (s, p) => (typeof s === 'function' ? s(p) : s);

export const along = angle => () => angle;
export const around = c => p => angleOf(sub(p, c)) + Math.PI / 2;
export const radial = c => p => angleOf(sub(p, c));
/** Direction of steepest change of a scalar field f (numerical gradient). */
export const gradientOf = (f, h = 1e-3) => p => angleOf(v(f(add(p, v(h, 0))) - f(sub(p, v(h, 0))), f(add(p, v(0, h))) - f(sub(p, v(0, h)))));
/** Direction along the level lines of f: contour hatching. */
export const levelOf = (f, h) => { const g = gradientOf(f, h); return p => g(p) + Math.PI / 2; };

/** A grid of points for "is anything within d of q" questions. */
function grid(cell) {
  const m = new Map(), key = (i, j) => `${i},${j}`;
  return {
    add(p, tag) { const k = key(Math.floor(p.x / cell), Math.floor(p.y / cell)); (m.get(k) ?? m.set(k, []).get(k)).push({ p, tag }); },
    near(q, d, skip) {
      const r = Math.ceil(d / cell), i0 = Math.floor(q.x / cell), j0 = Math.floor(q.y / cell);
      for (let i = i0 - r; i <= i0 + r; i++) for (let j = j0 - r; j <= j0 + r; j++)
        for (const e of m.get(key(i, j)) ?? []) if ((skip === undefined || e.tag !== skip) && dist(e.p, q) < d) return true;
      return false;
    },
  };
}

/**
 * Points along the field line through seed, traced both ways with second-order Runge-Kutta
 * steps. Each half stops after maxLen, outside `inside(p)`, where `near(p)` says another line
 * is too close, or where the field turns back on itself.
 */
export function streamline(field, seed, { step = 1, maxLen = 1e4, inside = () => true, near = () => false } = {}) {
  let closed = false;
  const half = sign => {
    const pts = [];
    let p = seed, d = polar(1, field(seed)), dir = mul(d, sign);
    for (let len = 0; len < maxLen; len += step) {
      const head = q => { const u = polar(1, field(q)); return u.x * dir.x + u.y * dir.y < 0 ? mul(u, -1) : u; };
      const k1 = head(p), mid = add(p, mul(k1, step / 2)), k2 = head(mid);
      if (k1.x * k2.x + k1.y * k2.y < 0.5) break; // the field turns faster than one step can follow
      const q = add(p, mul(k2, step));
      if (!inside(q) || near(q)) break;
      pts.push(q); dir = k2; p = q;
      if (len > 3 * step && dist(q, seed) < step) { closed = true; pts.push(seed); break; } // came round: a closed line
    }
    return pts;
  };
  const ahead = half(1);
  if (closed) return { pts: [seed, ...ahead], closed };
  return { pts: [...half(-1).reverse(), seed, ...ahead], closed };
}

/**
 * Evenly spaced field lines filling a region (a list of closed kit paths), as fitted kit paths.
 * spacing may vary with p; test (a fraction of spacing) is how close a line may come to another
 * before it stops. Lines shorter than minLen are dropped.
 */
export function streamlines(field, region, { spacing = 8, test = 0.5, step, tol = 0.1, seeds, minLen } = {}) {
  const sMin = typeof spacing === 'function' ? null : spacing;
  step ??= (sMin ?? 4) / 4;
  minLen ??= 2 * (sMin ?? 4);
  const g = grid(sMin ?? 4), lines = [], queue = [];
  const inside = q => insideRegion(q, region);
  queue.push(...(seeds ?? []));
  // when the lines grown from neighbours run out, the next seed is the next grid point (one
  // spacing apart over the region's box) that is inside and clear of every line so far
  const grid0 = [];
  {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of region) for (const s of p.segs) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const q = s.k === 'L' ? add(s.p0, mul(sub(s.p1, s.p0), t)) : add(s.c, polar(s.r, s.a0 + s.da * t));
      x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
    }
    const g0 = sMin ?? Math.max(1, Math.min(x1 - x0, y1 - y0) / 40);
    for (let y = y0 + g0 / 2; y < y1; y += g0) for (let x = x0 + g0 / 2; x < x1; x += g0) grid0.push(v(x, y));
  }
  let gi = 0;
  let tag = 0;
  for (;;) {
    if (!queue.length) { while (gi < grid0.length && !inside(grid0[gi])) gi++; if (gi >= grid0.length) break; queue.push(grid0[gi++]); }
    const seed = queue.shift();
    if (!inside(seed) || g.near(seed, spacingAt(spacing, seed) * 0.99)) continue;
    const id = ++tag;
    const { pts, closed } = streamline(field, seed, { step, inside, near: q => g.near(q, spacingAt(spacing, q) * test, id) });
    let len = 0; for (let i = 1; i < pts.length; i++) len += dist(pts[i - 1], pts[i]);
    if (pts.length < 3 || len < minLen) continue;
    for (const p of pts) g.add(p, id);
    lines.push({ pts, closed });
    // new seeds one spacing to either side, every few steps along the line
    for (let i = 0; i < pts.length; i += 2) {
      const a = field(pts[i]) + Math.PI / 2, s = spacingAt(spacing, pts[i]);
      queue.push(add(pts[i], polar(s, a)), add(pts[i], polar(-s, a)));
    }
  }
  return lines.map(({ pts, closed }) => (pts.length > 3 ? fit(curves.through(closed ? pts.slice(0, -1) : pts, closed), tol, { pieces: Math.ceil(pts.length / 8), closed }) : polyline(pts)));
}

/** Points filling a region, no two closer than spacing(p) (Poisson-disc, Bridson 2007). */
export function scatter(region, spacing, { seed = 1, tries = 20, box } = {}) {
  const rand = rng(seed), out = [];
  const inside = q => insideRegion(q, region);
  if (!box) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const p of region) for (const s of p.segs) for (const t of [0, 0.25, 0.5, 0.75, 1]) {
      const q = s.k === 'L' ? add(s.p0, mul(sub(s.p1, s.p0), t)) : add(s.c, polar(s.r, s.a0 + s.da * t));
      x0 = Math.min(x0, q.x); y0 = Math.min(y0, q.y); x1 = Math.max(x1, q.x); y1 = Math.max(y1, q.y);
    }
    box = [x0, y0, x1 - x0, y1 - y0];
  }
  const [bx, by, bw, bh] = box;
  let first = null;
  for (let k = 0; k < 1000 && !first; k++) { const q = v(bx + rand() * bw, by + rand() * bh); if (inside(q)) first = q; }
  if (!first) return out;
  // grid cells as small as the smallest spacing, found by sampling the box
  let minS = spacingAt(spacing, first);
  if (typeof spacing === 'function') for (let k = 0; k < 400; k++) minS = Math.min(minS, spacing(v(bx + rand() * bw, by + rand() * bh)));
  minS = Math.max(minS, Math.max(bw, bh) / 2000);
  const g = grid(minS), active = [first];
  g.add(first); out.push(first);
  while (active.length) {
    const i = Math.floor(rand() * active.length), p = active[i], s = spacingAt(spacing, p);
    let placed = false;
    for (let k = 0; k < tries; k++) {
      const q = add(p, polar(s * (1 + rand()), rand() * 2 * Math.PI));
      if (q.x < bx || q.y < by || q.x > bx + bw || q.y > by + bh || !inside(q)) continue;
      if (g.near(q, Math.min(s, spacingAt(spacing, q)))) continue;
      g.add(q); out.push(q); active.push(q); placed = true; break;
    }
    if (!placed) active.splice(i, 1);
  }
  return out;
}
