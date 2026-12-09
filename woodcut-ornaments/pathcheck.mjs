// An independent reading of SVG / Android path data (M, L, A, Z, absolute), used to measure
// how far a written outline strays from the exact one. Arcs are rebuilt from their end points,
// radius and flags by the SVG specification's end-point-to-centre conversion (F.6.5), which
// is also what Android's PathParser does, so a wrong flag or radius shows up as a distance.

/** Path data -> subpaths, each a list of points sampled every `step` units along it. */
export function samplePathData(d, step = 0.01) {
  const toks = d.match(/[MLAZ]|-?\d*\.?\d+(?:e-?\d+)?/g);
  const subs = [];
  let i = 0, cur = null, start = null, pts = null;
  const num = () => { const t = toks[i++]; if (t === undefined || /[MLAZ]/.test(t)) throw new Error('number expected in path data'); return +t; };
  const lineTo = q => {
    const n = Math.max(1, Math.ceil(Math.hypot(q.x - cur.x, q.y - cur.y) / step));
    for (let k = 1; k <= n; k++) pts.push({ x: cur.x + ((q.x - cur.x) * k) / n, y: cur.y + ((q.y - cur.y) * k) / n });
    cur = q;
  };
  while (i < toks.length) {
    const c = toks[i++];
    if (c === 'M') { cur = start = { x: num(), y: num() }; pts = [cur]; subs.push(pts); }
    else if (c === 'L') lineTo({ x: num(), y: num() });
    else if (c === 'Z') { lineTo(start); }
    else if (c === 'A') {
      let rx = num(), ry = num(); const rot = num(), fa = num(), fs = num(), q = { x: num(), y: num() };
      if (rx !== ry || rot !== 0) throw new Error('only circular arcs are expected');
      const x1p = (cur.x - q.x) / 2, y1p = (cur.y - q.y) / 2;
      const lam = (x1p * x1p + y1p * y1p) / (rx * rx);
      if (lam > 1) rx = ry = rx * Math.sqrt(lam);
      const sign = fa !== fs ? 1 : -1;
      const co = sign * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * y1p * y1p - ry * ry * x1p * x1p) / (rx * rx * y1p * y1p + ry * ry * x1p * x1p)));
      const cxp = (co * rx * y1p) / ry, cyp = (-co * ry * x1p) / rx;
      const cx = cxp + (cur.x + q.x) / 2, cy = cyp + (cur.y + q.y) / 2;
      const t1 = Math.atan2(y1p - cyp, x1p - cxp);
      let dt = Math.atan2(-y1p - cyp, -x1p - cxp) - t1;
      if (fs === 0 && dt > 0) dt -= 2 * Math.PI;
      if (fs === 1 && dt < 0) dt += 2 * Math.PI;
      const n = Math.max(2, Math.ceil((Math.abs(dt) * rx) / step));
      for (let k = 1; k <= n; k++) pts.push({ x: cx + rx * Math.cos(t1 + (dt * k) / n), y: cy + rx * Math.sin(t1 + (dt * k) / n) });
      cur = q;
    } else throw new Error(`unexpected "${c}" in path data`);
  }
  return subs;
}

const area = pts => pts.reduce((a, p, k) => a + p.x * pts[(k + 1) % pts.length].y - p.y * pts[(k + 1) % pts.length].x, 0) / 2;

/**
 * Compare written path data with the exact outlines (lists of sampled points, same order).
 * Returns the largest distance from either outline to the other and whether each subpath
 * turns the same way as its original.
 */
export function strayOf(d, exact, step = 0.01) {
  const subs = samplePathData(d, step);
  if (subs.length !== exact.length) throw new Error(`${subs.length} subpaths written, ${exact.length} expected`);
  let worst = 0, turns = true;
  const far = (as, bs) => { let w = 0; for (const a of as) { let m = Infinity; for (const b of bs) { const dd = (a.x - b.x) ** 2 + (a.y - b.y) ** 2; if (dd < m) m = dd; } if (m > w) w = m; } return Math.sqrt(w); };
  subs.forEach((s, k) => {
    worst = Math.max(worst, far(s, exact[k]), far(exact[k], s));
    if (Math.sign(area(s)) !== Math.sign(area(exact[k]))) turns = false;
  });
  return { worst, turns, subpaths: subs.length };
}
