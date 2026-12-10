// Pattern: symmetry, tilings, and Islamic star patterns drawn as interlaced straps.
//
// A star pattern is a tiling plus one angle. Hankin's polygons-in-contact method (Hankin 1925;
// Kaplan 2005, Graphics Interface): from the midpoint of every tile edge two rays leave at the
// contact angle `theta` to the edge, and inside each tile the rays are paired up and stopped where
// they meet. The rays continue straight through each midpoint into the next tile, so the motif
// lines join into long strands, which are drawn as straps woven alternately over and under.
//
//   rosette(n, mirror)          the n-fold rotations (and mirrors) about the origin, as kit transforms
//   orbit(group, paths)         every path moved by every transform of the group
//   lattice(t1, t2, box)        the translations i·t1 + j·t2 whose cell can reach the box
//   TILINGS, patch(t, box, M)   the 7 regular and Archimedean tilings, unit edge; tiles covering a box
//   regular(n, c, a0, e)        a regular n-gon with edge e and first vertex at angle a0
//   hankin(tiles, theta, delta) the motif segments, rays paired greedily by shortest path (Kaplan §3)
//   strands(segs)               segments joined into polylines, straight through each crossing
//   weave(strands)              their crossings, each marked over or under, alternating along every strand
//   straps(strands, opts)       woodcut items: paper straps on ink, the over strap re-cut at each crossing
import { v, add, sub, mul, dot, cross, len, unit, polar, rad, leftOf, dist, xf, ap, xfAll, polyline, polygon } from './kit.mjs';

// ---- symmetry -----------------------------------------------------------------------------
export const rosette = (n, mirror = true) => Array.from({ length: n }, (_, k) => xf.rot((2 * Math.PI * k) / n))
  .flatMap(r => (mirror ? [r, xf.compose(xf.flipY(), r)] : [r]));
export const orbit = (group, paths) => group.flatMap(m => xfAll(m, paths));

/** Lattice translations whose cell (spanned by t1, t2 from the origin, grown by `reach`) can meet the box. */
export function lattice(t1, t2, [x, y, w, h], reach = 0) {
  const det = cross(t1, t2), out = [];
  const corners = [v(x, y), v(x + w, y), v(x, y + h), v(x + w, y + h)].map(p => v(cross(p, t2) / det, cross(t1, p) / det));
  const pad = reach / Math.min(Math.abs(det) / len(t1), Math.abs(det) / len(t2)) + 1;
  const [i0, i1] = [Math.min(...corners.map(c => c.x)) - pad, Math.max(...corners.map(c => c.x)) + pad];
  const [j0, j1] = [Math.min(...corners.map(c => c.y)) - pad, Math.max(...corners.map(c => c.y)) + pad];
  for (let i = Math.floor(i0); i <= Math.ceil(i1); i++) for (let j = Math.floor(j0); j <= Math.ceil(j1); j++) out.push(add(mul(t1, i), mul(t2, j)));
  return out;
}

// ---- tilings ------------------------------------------------------------------------------
/** Regular n-gon, edge e, centre c, first vertex at angle a0. */
export const regular = (n, c = v(0, 0), a0 = 0, e = 1) => Array.from({ length: n }, (_, k) => add(c, polar(e / (2 * Math.sin(Math.PI / n)), a0 + (2 * Math.PI * k) / n)));

const S3 = Math.sqrt(3);
// Each tiling: lattice vectors and its cell's tiles as [n, i, j, a0°], the centre at i·t1 + j·t2.
// Hexagonal lattices put t2 at 60° to t1; d is the distance between neighbouring big tiles.
const square = d => [v(d, 0), v(0, d)], hex = d => [v(d, 0), v(d / 2, (d * S3) / 2)];
const spec = {
  '4.4.4.4': [square(1), [[4, 0.5, 0.5, 45]]],
  '3.3.3.3.3.3': [hex(1), [[3, 1 / 3, 1 / 3, 90], [3, 2 / 3, 2 / 3, 30]]],
  '6.6.6': [hex(S3), [[6, 0, 0, 30]]],
  '4.8.8': [square(1 + Math.SQRT2), [[8, 0, 0, 22.5], [4, 0.5, 0.5, 0]]],
  '3.12.12': [hex(2 + S3), [[12, 0, 0, 15], [3, 1 / 3, 1 / 3, 30], [3, 2 / 3, 2 / 3, 90]]],
  '4.6.12': [hex(3 + S3), [[12, 0, 0, 15], [4, 0.5, 0, 45], [4, 0, 0.5, 15], [4, 0.5, 0.5, 75], [6, 1 / 3, 1 / 3, 0], [6, 2 / 3, 2 / 3, 0]]],
  '3.4.6.4': [hex(1 + S3), [[6, 0, 0, 30], [4, 0.5, 0, 45], [4, 0, 0.5, 15], [4, 0.5, 0.5, 75], [3, 1 / 3, 1 / 3, 90], [3, 2 / 3, 2 / 3, 30]]],
};
/** name -> {t1, t2, cell: [[points]]}, unit edge, named by vertex configuration. */
export const TILINGS = Object.fromEntries(Object.entries(spec).map(([name, [[t1, t2], tiles]]) => [name, {
  t1, t2, cell: tiles.map(([n, i, j, a0]) => regular(n, add(mul(t1, i), mul(t2, j)), rad(a0))),
}]));

/** Tiles of tiling t, moved by M (a kit transform: scale, rotate, place), that can reach the box. */
export function patch(t, box, M = xf.id()) {
  const [x, y, w, h] = box, k = Math.hypot(M.a, M.b), out = [];
  const reach = Math.max(...t.cell.flat().map(len));
  const inv = invert(M), corners = [v(x, y), v(x + w, y), v(x, y + h), v(x + w, y + h)].map(p => ap(inv, p));
  const xs = corners.map(p => p.x), ys = corners.map(p => p.y);
  const local = [Math.min(...xs), Math.min(...ys), Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)];
  for (const T of lattice(t.t1, t.t2, local, reach)) for (const tile of t.cell) {
    const pts = tile.map(p => ap(M, add(p, T)));
    if (pts.some(p => p.x > x - k && p.x < x + w + k && p.y > y - k && p.y < y + h + k)) out.push(pts);
  }
  return out;
}
const invert = m => { const d = m.a * m.d - m.b * m.c; const a = m.d / d, b = -m.b / d, c = -m.c / d, e = m.a / d; return { a, b, c, d: e, e: -(a * m.e + c * m.f), f: -(b * m.e + e * m.f) }; };

// ---- Hankin's polygons in contact ---------------------------------------------------------
/** Where lines o1 + s·d1 and o2 + t·d2 meet, as [s, t], or null when parallel. */
const meetLines = (o1, d1, o2, d2) => { const k = cross(d1, d2); if (Math.abs(k) < 1e-12) return null; const w = sub(o2, o1); return [cross(w, d2) / k, cross(w, d1) / k]; };
const inside = (pts, p) => { const s = Math.sign(cross(sub(pts[1], pts[0]), sub(pts[2], pts[1]))); return pts.every((a, i) => s * cross(sub(pts[(i + 1) % pts.length], a), sub(p, a)) > -1e-9); };

/**
 * The motif of each tile as line segments [p, q]. From each edge's midpoint two rays leave at
 * `theta` to the edge, into the tile, one leaning toward each end. With `delta` the two rays start
 * delta apart instead (Kaplan's two-point patterns): delta > 0 starts each ray on the far side of
 * the midpoint from the end it leans to, so the pair still crosses just inside the tile; delta < 0
 * starts it on the near side, so the pair opens apart. Kaplan 2005 leaves this choice unstated.
 * Within a tile, every pair of rays that meet costs the length of its two arms; pairs are taken
 * cheapest first while both rays are free (Kaplan §3), and a meeting point outside the tile is
 * refused (tiles are convex here).
 */
export function hankin(tiles, theta, delta = 0) {
  const segs = [];
  for (const pts of tiles) {
    const ccw = Math.sign(cross(sub(pts[1], pts[0]), sub(pts[2], pts[1]))), rays = [];
    pts.forEach((a, i) => {
      const b = pts[(i + 1) % pts.length], u = unit(sub(b, a)), n = mul(leftOf(u), ccw), m = mul(add(a, b), 0.5);
      const toB = add(mul(u, Math.cos(theta)), mul(n, Math.sin(theta))), toA = add(mul(u, -Math.cos(theta)), mul(n, Math.sin(theta)));
      rays.push({ o: add(m, mul(u, -delta / 2)), d: toB }, { o: add(m, mul(u, delta / 2)), d: toA });
    });
    const pairs = [];
    for (let i = 0; i < rays.length; i++) for (let j = i + 1; j < rays.length; j++) {
      if (i >> 1 === j >> 1) continue; // the two rays of one edge never pair
      const r = rays[i], q = rays[j], st = meetLines(r.o, r.d, q.o, q.d);
      if (st && st[0] > 1e-9 && st[1] > 1e-9) {
        const p = add(r.o, mul(r.d, st[0]));
        if (inside(pts, p)) pairs.push({ i, j, cost: st[0] + st[1], segs: [[r.o, p], [q.o, p]] });
      } else if (!st && dot(r.d, q.d) < -0.999999 && Math.abs(cross(r.d, sub(q.o, r.o))) < 1e-9 && dot(r.d, sub(q.o, r.o)) > 0)
        pairs.push({ i, j, cost: dist(r.o, q.o), segs: [[r.o, q.o]] });
    }
    pairs.sort((a, b) => a.cost - b.cost);
    const used = new Set();
    for (const p of pairs) if (!used.has(p.i) && !used.has(p.j)) { used.add(p.i).add(p.j); segs.push(...p.segs); }
  }
  return segs;
}

// ---- strands ------------------------------------------------------------------------------
const keyOf = p => `${Math.round(p.x * 1e6)},${Math.round(p.y * 1e6)}`;
/**
 * Segments joined end to end into strands {pts, closed}. Where two segment ends meet they join;
 * where four meet (a crossing at an edge midpoint) each joins the one most nearly straight ahead.
 */
export function strands(segs) {
  const ends = new Map(), next = new Map();
  segs.forEach(([p, q], i) => [[p, q, 0], [q, p, 1]].forEach(([at, away, e]) => {
    const k = keyOf(at); if (!ends.has(k)) ends.set(k, []);
    ends.get(k).push({ id: 2 * i + e, out: unit(sub(away, at)) });
  }));
  for (const list of ends.values()) {
    const free = [...list];
    while (free.length > 1) {
      let best = null;
      for (let a = 0; a < free.length; a++) for (let b = a + 1; b < free.length; b++) {
        const c = dot(free[a].out, free[b].out); if (!best || c < best.c) best = { a, b, c };
      }
      next.set(free[best.a].id, free[best.b].id); next.set(free[best.b].id, free[best.a].id);
      free.splice(best.b, 1); free.splice(best.a, 1);
    }
  }
  const pt = id => segs[id >> 1][id & 1], seen = new Set(), out = [];
  const walk = id => { const pts = [pt(id)]; let e = id; let closed = false;
    for (;;) { seen.add(e >> 1); const far = e ^ 1; pts.push(pt(far)); const n = next.get(far);
      if (n === undefined) break; if (n === id) { closed = true; pts.pop(); break; } if (seen.has(n >> 1)) break; e = n; }
    return { pts, closed }; };
  // open strands first, from their free ends, then the loops
  for (let i = 0; i < segs.length; i++) for (const e of [2 * i, 2 * i + 1]) if (!seen.has(i) && !next.has(e)) out.push(walk(e));
  for (let i = 0; i < segs.length; i++) if (!seen.has(i)) out.push(walk(2 * i));
  return out.map(s => ({ ...s, pts: dedupe(s.pts, s.closed) }));
}
// drop points that sit on a straight run, so a strand is its corners only
const dedupe = (pts, closed) => pts.filter((p, i) => {
  if (!closed && (i === 0 || i === pts.length - 1)) return true;
  const a = pts[(i - 1 + pts.length) % pts.length], b = pts[(i + 1) % pts.length];
  return Math.abs(cross(sub(p, a), sub(b, p))) > 1e-9 * dist(a, b) || dot(sub(p, a), sub(b, p)) < 0;
});

// ---- weave --------------------------------------------------------------------------------
const edgesOf = s => s.pts.slice(0, s.closed ? undefined : -1).map((p, i) => [p, s.pts[(i + 1) % s.pts.length]]);
/**
 * Every crossing of the strands, {p, a: {s, at, h}, b: {s, at, h}, over: 'a' | 'b'}, where `at`
 * is the distance along strand s and h its heading there. Over and under alternate along every
 * strand: each crossing passing on a strand is a node, nodes next to each other on a strand must
 * differ and the two at one crossing must differ, and the graph is 2-coloured breadth first.
 * `conflicts` counts links where no alternation exists. It is zero when strands only cross; it is
 * not when a strand's corner lands exactly on another strand (4.8.8 two-point at exactly 45°), a
 * touch rather than a crossing. Nudge the angle a degree.
 */
export function weave(ss) {
  const xs = [], edges = ss.map(edgesOf), starts = edges.map(es => { let t = 0; return es.map(([p, q]) => { const t0 = t; t += dist(p, q); return t0; }); });
  for (let a = 0; a < ss.length; a++) for (let b = a; b < ss.length; b++) edges[a].forEach(([p, q], i) => edges[b].forEach(([r, s], j) => {
    if (a === b && j <= i) return;
    const d1 = sub(q, p), d2 = sub(s, r), st = meetLines(p, d1, r, d2);
    if (!st) return;
    const [u, w] = st, e = 1e-9;
    // strands are their corners only, so a crossing lies inside both segments
    if (!(u > e && u < 1 - e && w > e && w < 1 - e)) return;
    xs.push({ p: add(p, mul(d1, u)), a: { s: a, at: starts[a][i] + u * len(d1), h: unit(d1) }, b: { s: b, at: starts[b][j] + w * len(d2), h: unit(d2) } });
  }));
  // nodes: 2k for crossing k on its strand a, 2k+1 on strand b
  const adj = xs.flatMap(() => [[], []]), link = (m, n) => { adj[m].push(n); adj[n].push(m); };
  xs.forEach((_, k) => link(2 * k, 2 * k + 1));
  ss.forEach((s, i) => {
    const on = xs.flatMap((x, k) => [[x.a, 2 * k], [x.b, 2 * k + 1]]).filter(([e]) => e.s === i).sort((m, n) => m[0].at - n[0].at).map(([, n]) => n);
    on.forEach((n, k) => { if (k > 0) link(on[k - 1], n); });
    if (s.closed && on.length > 1) link(on[on.length - 1], on[0]);
  });
  const colour = new Array(adj.length).fill(-1); let conflicts = 0;
  for (let s = 0; s < adj.length; s++) if (colour[s] < 0) {
    colour[s] = 0; const queue = [s];
    while (queue.length) { const n = queue.shift(); for (const m of adj[n]) { if (colour[m] < 0) { colour[m] = 1 - colour[n]; queue.push(m); } else if (colour[m] === colour[n]) conflicts++; } }
  }
  xs.forEach((x, k) => { x.over = colour[2 * k] === 0 ? 'a' : 'b'; });
  xs.conflicts = conflicts / 2;
  return xs;
}

// ---- straps -------------------------------------------------------------------------------
/** The piece of a strand between distances t0 and t1 along it (a loop is unrolled), as points. */
function piece(s, t0, t1) {
  const ts = [0]; edgesOf(s).forEach(([p, q]) => ts.push(ts[ts.length - 1] + dist(p, q)));
  const total = ts[ts.length - 1], pts = s.closed ? [...s.pts, s.pts[0]] : s.pts;
  // corners with their distances, over three laps for a loop
  const laps = s.closed ? [-total, 0, total] : [0];
  const run = laps.flatMap(o => pts.map((p, i) => ({ p, t: ts[i] + o })));
  if (!s.closed) { t0 = Math.max(0, t0); t1 = Math.min(total, t1); }
  const at = t => { const k = run.findIndex((c, i) => i > 0 && c.t >= t - 1e-12 && run[i - 1].t <= t);
    const a = run[k - 1], b = run[k]; return b.t - a.t < 1e-12 ? b.p : add(a.p, mul(sub(b.p, a.p), (t - a.t) / (b.t - a.t))); };
  return [at(t0), ...run.filter(c => c.t > t0 + 1e-9 && c.t < t1 - 1e-9).map(c => c.p), at(t1)].filter((p, i, a) => i === 0 || dist(p, a[i - 1]) > 1e-9);
}

/**
 * Woodcut straps, as four items whatever the size of the pattern (five with a rule): the ink ground over `box`; every
 * strand as a paper band of width w; at each crossing an ink band w + 2·gap wide along the over
 * strand, which cuts the gap lines into the under strand; then every strand in paper again except
 * where it passes under, which mends any corner the ink bands overreached; and, when `rule` > 0, an
 * ink line of that width down the middle of every strap.
 */
export function straps(ss, xs, { w, gap = w / 4, rule = 0, ink, paper, box }) {
  const band = (paths, sw, colour) => ({ paths, stroke: colour, sw, join: 'miter', cap: 'butt' });
  const whole = ss.map(s => (s.closed ? polygon(s.pts) : polyline(s.pts)));
  const sides = x => { const o = x[x.over], u = x[x.over === 'a' ? 'b' : 'a'], sin = Math.abs(cross(o.h, u.h)), cot = Math.abs(dot(o.h, u.h)) / sin; return { o, u, sin, cot }; };
  const over = xs.map(x => { const { o, sin, cot } = sides(x), half = (w / 2) / sin + (w / 2 + gap) * cot;
    return polyline(piece(ss[o.s], o.at - half, o.at + half)); });
  // each strand less the stretch where it passes under: half a strap across the over strap, plus the slant
  const under = ss.map(() => []);
  xs.forEach(x => { const { u, sin, cot } = sides(x), half = (w / 2 + gap) / sin + (w / 2) * cot; under[u.s].push([u.at - half, u.at + half]); });
  const runs = ss.flatMap((s, i) => {
    const total = edgesOf(s).reduce((n, [p, q]) => n + dist(p, q), 0), gaps = under[i].sort((a, b) => a[0] - b[0]);
    if (!gaps.length) return [whole[i]];
    const spans = gaps.slice(1).map((g, k) => [gaps[k][1], g[0]]);
    if (s.closed) spans.push([gaps[gaps.length - 1][1], gaps[0][0] + total]);
    else spans.push([-Infinity, gaps[0][0]], [gaps[gaps.length - 1][1], Infinity]);
    return spans.filter(([a, b]) => b - a > 1e-6).map(([a, b]) => polyline(piece(s, a, b)));
  });
  const items = [];
  if (box) { const [x, y, bw, bh] = box; items.push({ paths: [polygon([v(x, y), v(x + bw, y), v(x + bw, y + bh), v(x, y + bh)])], fill: ink }); }
  items.push(band(whole, w, paper), band(over, w + 2 * gap, ink), band(runs, w, paper));
  if (rule) items.push(band(runs, rule, ink));
  return items;
}

// ---- self-check: node pattern.mjs ---------------------------------------------------------
// Every tiling closes up (its tiles fill the cell's area, and the corners round each inner vertex
// of a patch sum to a full turn), and its star pattern weaves with no conflict.
if (import.meta.url === `file://${process.argv[1]}`) {
  const area = pts => Math.abs(pts.reduce((a, p, i) => a + cross(p, pts[(i + 1) % pts.length]), 0)) / 2;
  let failed = 0;
  for (const [name, t] of Object.entries(TILINGS)) {
    const tiles = patch(t, [-6, -6, 12, 12]), turn = new Map();
    for (const pts of tiles) pts.forEach((p, i) => {
      const a = sub(pts[(i - 1 + pts.length) % pts.length], p), b = sub(pts[(i + 1) % pts.length], p), k = keyOf(p);
      turn.set(k, (turn.get(k) ?? 0) + Math.acos(dot(a, b) / (len(a) * len(b))));
    });
    const inner = [...turn].filter(([k]) => k.split(',').every(n => Math.abs(+n) < 3e6));
    const open = inner.filter(([, a]) => Math.abs(a - 2 * Math.PI) > 1e-9).length;
    const fill = Math.abs(cross(t.t1, t.t2)) - t.cell.reduce((a, p) => a + area(p), 0);
    const xs = weave(strands(hankin(tiles, rad(60))));
    const ok = Math.abs(fill) < 1e-9 && !open && !xs.conflicts;
    failed += !ok;
    console.log(`${ok ? 'ok  ' : 'FAIL'} ${name.padEnd(12)} ${inner.length} inner vertices, ${open} not closed; area gap ${fill.toExponential(1)}; ${xs.length} crossings, ${xs.conflicts} conflicts`);
  }
  process.exit(failed ? 1 : 0);
}
