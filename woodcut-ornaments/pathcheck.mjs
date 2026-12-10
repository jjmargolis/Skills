// An independent reading of SVG / Android path data (M, L, A, Z, absolute), used to measure
// how far a written outline strays from the exact one. Arcs are rebuilt from their end points,
// radius and flags by the SVG specification's end-point-to-centre conversion (SVG 1.1,
// appendix F.6.5), which is also what Android's PathParser does, so a wrong flag or radius
// shows up as a distance. Nothing here imports the kit that wrote the data.

const TAU = Math.PI * 2;

/** Path data -> subpaths, each a list of segments: {k:'L', p0, p1} or {k:'A', c, r, a0, da}. */
export function parsePathData(d) {
  const toks = d.match(/[MLAZ]|-?\d*\.?\d+(?:e-?\d+)?/g) ?? [];
  const subs = [];
  let i = 0, cur = null, start = null, segs = null;
  const num = () => { const t = toks[i++]; if (t === undefined || /[MLAZ]/.test(t)) throw new Error('number expected in path data'); return +t; };
  while (i < toks.length) {
    const c = toks[i++];
    if (c === 'M') { cur = start = { x: num(), y: num() }; segs = []; subs.push(segs); }
    else if (c === 'L') { const q = { x: num(), y: num() }; segs.push({ k: 'L', p0: cur, p1: q }); cur = q; }
    else if (c === 'Z') { if (Math.hypot(cur.x - start.x, cur.y - start.y) > 0) segs.push({ k: 'L', p0: cur, p1: start }); cur = start; }
    else if (c === 'A') {
      let rx = num(), ry = num(); const rot = num(), fa = num(), fs = num(), q = { x: num(), y: num() };
      if (rx !== ry || rot !== 0) throw new Error('only circular arcs are expected');
      // F.6.2: an arc to its own start point is omitted, and one of radius zero is a line
      if (q.x === cur.x && q.y === cur.y) continue;
      if (rx === 0) { segs.push({ k: 'L', p0: cur, p1: q }); cur = q; continue; }
      const x1p = (cur.x - q.x) / 2, y1p = (cur.y - q.y) / 2;
      const lam = (x1p * x1p + y1p * y1p) / (rx * rx);
      if (lam > 1) rx = ry = rx * Math.sqrt(lam); // F.6.6: a radius too small for the chord is scaled up
      const sign = fa !== fs ? 1 : -1;
      const co = sign * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
      const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
      const cx = cxp + (cur.x + q.x) / 2, cy = cyp + (cur.y + q.y) / 2;
      const t1 = Math.atan2(y1p - cyp, x1p - cxp);
      let dt = Math.atan2(-y1p - cyp, -x1p - cxp) - t1;
      if (fs === 0 && dt > 0) dt -= TAU;
      if (fs === 1 && dt < 0) dt += TAU;
      segs.push({ k: 'A', c: { x: cx, y: cy }, r: rx, a0: t1, da: dt });
      cur = q;
    } else throw new Error(`unexpected "${c}" in path data`);
  }
  return subs;
}

const at = (s, t) => (s.k === 'L'
  ? { x: s.p0.x + (s.p1.x - s.p0.x) * t, y: s.p0.y + (s.p1.y - s.p0.y) * t }
  : { x: s.c.x + s.r * Math.cos(s.a0 + s.da * t), y: s.c.y + s.r * Math.sin(s.a0 + s.da * t) });
const length = s => (s.k === 'L' ? Math.hypot(s.p1.x - s.p0.x, s.p1.y - s.p0.y) : Math.abs(s.da) * s.r);

/** Points every `step` units along a list of segments (both kits' segments share this shape). */
export const sampleSegs = (segs, step) => segs.flatMap(s => {
  const n = Math.max(1, Math.ceil(length(s) / step));
  return Array.from({ length: n }, (_, k) => at(s, k / n));
});

/** Exact distance from q to a segment: to its carrier where the foot lands on it, else to an end. */
export function segDistance(s, q) {
  if (s.k === 'L') {
    const dx = s.p1.x - s.p0.x, dy = s.p1.y - s.p0.y, dd = dx * dx + dy * dy;
    const t = dd ? Math.max(0, Math.min(1, ((q.x - s.p0.x) * dx + (q.y - s.p0.y) * dy) / dd)) : 0;
    return Math.hypot(q.x - s.p0.x - dx * t, q.y - s.p0.y - dy * t);
  }
  let a = (Math.atan2(q.y - s.c.y, q.x - s.c.x) - s.a0) * Math.sign(s.da);
  a = ((a % TAU) + TAU) % TAU;
  if (a <= Math.abs(s.da)) return Math.abs(Math.hypot(q.x - s.c.x, q.y - s.c.y) - s.r);
  const e0 = at(s, 0), e1 = at(s, 1);
  return Math.min(Math.hypot(q.x - e0.x, q.y - e0.y), Math.hypot(q.x - e1.x, q.y - e1.y));
}

export function shoelace(segs) {
  // exact signed area of a closed chain of lines and arcs: the polygon of its ends plus each arc's cap
  let a = 0;
  for (const s of segs) {
    const p = at(s, 0), q = at(s, 1);
    a += (p.x * q.y - q.x * p.y) / 2;
    if (s.k === 'A') a += (s.r * s.r * (s.da - Math.sin(s.da))) / 2;
  }
  return a;
}

/** A segment's bounding box [x0, y0, x1, y1]: an arc's ends plus each compass point it passes. */
function boxOf(s) {
  const pts = [at(s, 0), at(s, 1)];
  if (s.k === 'A') {
    for (let k = -8; k <= 8; k++) {
      const a = (k * Math.PI) / 2, t = (a - s.a0) / s.da;
      if (t > 0 && t < 1) pts.push(at(s, t));
    }
  }
  const xs = pts.map(p => p.x), ys = pts.map(p => p.y);
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

/**
 * Nearest-segment distance over a uniform grid of segment boxes. The search widens ring by ring
 * round the query's cell and stops once no unvisited cell can hold anything nearer, so it
 * returns exactly the minimum over all segments, in close to constant time per query.
 */
function nearestIndex(segs) {
  const boxes = segs.map(boxOf);
  if (!boxes.flat().every(Number.isFinite)) throw new Error('pathcheck: a segment has a point that is not a number');
  const x0 = Math.min(...boxes.map(b => b[0])), y0 = Math.min(...boxes.map(b => b[1]));
  const w = Math.max(...boxes.map(b => b[2])) - x0, h = Math.max(...boxes.map(b => b[3])) - y0;
  const n = Math.max(1, Math.ceil(4 * Math.sqrt(segs.length))); // about 4 cells per segment along a curve
  const cell = Math.max(w, h, 1e-9) / n;
  const grid = new Map(), key = (i, j) => i * 1e6 + j;
  const ci = x => Math.floor((x - x0) / cell), cj = y => Math.floor((y - y0) / cell);
  boxes.forEach((b, k) => {
    for (let i = ci(b[0]); i <= ci(b[2]); i++) for (let j = cj(b[1]); j <= cj(b[3]); j++) {
      const c = grid.get(key(i, j)); if (c) c.push(k); else grid.set(key(i, j), [k]);
    }
  });
  const seen = new Uint32Array(segs.length);
  let stamp = 0;
  const ni = ci(x0 + w), nj = cj(y0 + h);
  return q => {
    if (!Number.isFinite(q.x) || !Number.isFinite(q.y)) throw new Error('pathcheck: a written path has a point that is not a number');
    stamp++;
    const qi = ci(q.x), qj = cj(q.y);
    let m = Infinity;
    for (let r = 0; ; r++) {
      // rings 0 to r - 1 are done, and any point in ring r or beyond is at least (r - 1) cells from q
      if (m <= (r - 1) * cell || r > Math.max(Math.abs(qi), Math.abs(qj), Math.abs(ni - qi), Math.abs(nj - qj))) return m;
      for (let i = qi - r; i <= qi + r; i++) for (let j = qj - r; j <= qj + r; j++) {
        if (Math.max(Math.abs(i - qi), Math.abs(j - qj)) !== r) continue;
        const c = grid.get(key(i, j));
        if (c) for (const k of c) if (seen[k] !== stamp) { seen[k] = stamp; m = Math.min(m, segDistance(segs[k], q)); }
      }
    }
  };
}

/**
 * Compare written path data with the exact outlines (kit paths, same order as the subpaths).
 * Returns the largest distance from either outline to the other, measured from points every
 * `step` along one to the exact segments of the other, and whether each subpath turns the same
 * way as its original.
 */
export function strayOf(d, exact, step = 0.01) {
  const subs = parsePathData(d);
  if (subs.length !== exact.length) throw new Error(`${subs.length} subpaths written, ${exact.length} expected`);
  let worst = 0, turns = true;
  const far = (from, to) => { const near = nearestIndex(to); let w = 0; for (const q of sampleSegs(from, step)) w = Math.max(w, near(q)); return w; };
  subs.forEach((s, k) => {
    const e = exact[k].segs;
    worst = Math.max(worst, far(s, e), far(e, s));
    // which way a shape turns is a property of closed outlines; an open stroke's area depends on the origin
    if (exact[k].closed && Math.sign(shoelace(s)) !== Math.sign(shoelace(e))) turns = false;
  });
  return { worst, turns, subpaths: subs.length };
}
