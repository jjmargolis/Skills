// block.mjs: a place as faces and balls in metres, one camera, one sun, cut as a two-ink woodcut.
// Axes: x right, y up, z away from the viewer. Every shaded surface is ruled with lines that lie ON the
// surface, so they converge with it; a line swells where the point under it is in shade (a ray is cast
// from that point to the sun) and tapers out in full light. Draw back to front.
//
//   const B = block({ eye, look, f, sun })      camera (f in px on a 1024 x 683 frame) and sun direction
//   B.quad / B.box / B.gable                     corner lists for faces; B.solid(faces) registers shade casters
//   B.face(pts, { rule, gap, lit, shade })       a plane ruled along `rule` every `gap` metres
//   B.stone, B.tiles, B.opening, B.water, B.grit  surfaces;  B.crown, B.shrub, B.conifer, B.palm  planting
//   B.hill, B.sky                                 the distance;  B.done() returns the drawing
//   B.gray()                                      the registered solids in plain gray, as an SVG: look at it before cutting
//
// Drawing a face does not register it: B.solid and B.ball say what casts shade and what B.gray shows.
// The frame is 1024 x 683. props.mjs has furniture, rails and lettering for the same scenes.
import { v, polygon, polyline, circle, path, wound, rad, dist } from './kit.mjs';
import { pen } from './scene.mjs';
import { rng, scatter } from './field.mjs';
import { leaf, marks } from './parts.mjs';

export const W = 1024, H = 683, INK = '#4a1518', PAPER = '#f0e5cf';
const add = (a, b, k = 1) => a.map((x, i) => x + k * b[i]), sub = (a, b) => a.map((x, i) => x - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => a.map(x => x / Math.hypot(...a)), mix = (a, b, t) => a.map((x, i) => x + (b[i] - x) * t);
export const V3 = { add, sub, dot, cross, unit, mix };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));

/** Drop points that lie within tol of the chord (Douglas-Peucker). */
function thin(p, tol = 0.18) {
  if (p.length < 3) return p;
  const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1;
  const todo = [[0, p.length - 1]];
  while (todo.length) {
    const [i, j] = todo.pop(), a = p[i], b = p[j], L = Math.hypot(b.x - a.x, b.y - a.y) || 1; let m = tol, k = -1;
    for (let q = i + 1; q < j; q++) { const d = Math.abs((b.x - a.x) * (p[q].y - a.y) - (b.y - a.y) * (p[q].x - a.x)) / L; if (d > m) { m = d; k = q; } }
    if (k > 0) { keep[k] = 1; todo.push([i, k], [k, j]); }
  }
  return p.filter((_, i) => keep[i]);
}
/** One graver stroke: points with half-widths, as closed outlines; the line lifts wherever it is thinner than `min`. */
export function stroke(pts, widths, { taper = 3, min = 0.55 } = {}) {
  const w = widths.map((_, i) => { let s = 0, n = 0; for (let k = -taper; k <= taper; k++) { const q = widths[i + k]; if (q !== undefined) { s += q; n++; } } return s / n; });
  const out = []; let run = [];
  const flush = () => {
    if (run.length > 2) {
      const L = [], R = [];
      run.forEach((i, k) => {
        const a = pts[run[Math.max(0, k - 1)]], b = pts[run[Math.min(run.length - 1, k + 1)]], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, h = w[i] / 2, nx = -(b.y - a.y) / l * h, ny = (b.x - a.x) / l * h;
        L.push(v(pts[i].x + nx, pts[i].y + ny)); R.push(v(pts[i].x - nx, pts[i].y - ny));
      });
      const p = [...thin(L), ...thin(R).reverse()]; if (p.length > 2) out.push(polygon(p));
    }
    run = [];
  };
  w.forEach((x, i) => (x >= min ? run.push(i) : flush())); flush();
  return out;
}

export function block({ eye, look, f = 900, sun = [0.6, 0.8, -0.5], cx = W / 2, cy = H / 2, level = true, ink = INK, paper = PAPER }) {
  // level: keep the camera upright and shift the picture instead of tilting it, so plumb lines stay plumb
  if (level) { const d = Math.hypot(look[0] - eye[0], look[2] - eye[2]); cy += f * (look[1] - eye[1]) / d; look = [look[0], eye[1], look[2]]; }
  const { ground, fill, cut, line } = pen(ink, paper), items = [ground([0, 0, W, H])], S = unit(sun);
  const fw = unit(sub(look, eye)), rt = unit(cross([0, 1, 0], fw)), up = cross(fw, rt), NEAR = 0.15;
  const cam = p => { const d = sub(p, eye); return [dot(d, rt), dot(d, up), dot(d, fw)]; }, scr = c => v(cx + f * c[0] / c[2], cy - f * c[1] / c[2]);
  const at = (...p) => scr(cam(p.length === 3 ? p : p[0])), depth = p => cam(p)[2];
  const put = (...x) => items.push(...x.flat().filter(Boolean));
  const near = pts => { const c = pts.map(cam), o = []; c.forEach((a, i) => { const b = c[(i + 1) % c.length]; if (a[2] > NEAR) o.push(a); if ((a[2] > NEAR) !== (b[2] > NEAR)) o.push(mix(a, b, (NEAR - a[2]) / (b[2] - a[2]))); }); return o; };
  const shape = pts => { const c = near(pts); return c.length > 2 ? polygon(c.map(scr)) : null; };
  const seg = (a, b) => { let p = cam(a), q = cam(b); if (p[2] < NEAR && q[2] < NEAR) return null; if (p[2] < NEAR) p = mix(p, q, (NEAR - p[2]) / (q[2] - p[2])); if (q[2] < NEAR) q = mix(q, p, (NEAR - q[2]) / (p[2] - q[2])); return [scr(p), scr(q)]; };
  const pline = (...p) => { const s = []; for (let i = 0; i + 1 < p.length; i++) { const q = seg(p[i], p[i + 1]); if (q) s.push(polyline(q)); } return s; };

  // ---- shade ----
  const casters = [], balls = [];
  const solid = (...faces) => { faces.forEach(pts => { const n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))), k = n.map(Math.abs), ax = k.indexOf(Math.max(...k)); casters.push({ n, d: dot(n, pts[0]), a: (ax + 1) % 3, b: (ax + 2) % 3, pts }); }); };
  const ball = (c, r) => balls.push([c, r]);
  const shaded = p => {
    for (const { n, d, a, b, pts } of casters) {
      const k = dot(n, S); if (Math.abs(k) < 1e-6) continue; const t = (d - dot(n, p)) / k; if (t < 0.02) continue;
      const x = p[a] + S[a] * t, y = p[b] + S[b] * t; let on = false;
      for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const A = pts[i], B = pts[j]; if ((A[b] > y) !== (B[b] > y) && x < (B[a] - A[a]) * (y - A[b]) / (B[b] - A[b]) + A[a]) on = !on; }
      if (on) return true;
    }
    for (const [c, r] of balls) { const q = sub(c, p), t = dot(q, S); if (t > 0 && dot(q, q) - t * t < r * r) return true; }
    return false;
  };

  /** The model before any cutting: every solid and ball as the eye sees it, pale in sun and dark in shade, one square per k px. */
  const gray = (k = 4) => {
    let s = '';
    for (let y = 0; y < H; y += k) for (let x = 0; x < W; x += k) {
      const d = unit(add(add(fw, rt, (x + k / 2 - cx) / f), up, (cy - y - k / 2) / f)); let t0 = Infinity, n0 = null;
      for (const { n, d: e, a, b, pts } of casters) {
        const m = dot(n, d); if (Math.abs(m) < 1e-9) continue; const t = (e - dot(n, eye)) / m; if (t < NEAR || t >= t0) continue;
        const u = eye[a] + d[a] * t, w = eye[b] + d[b] * t; let on = false;
        for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const A = pts[i], B = pts[j]; if ((A[b] > w) !== (B[b] > w) && u < (B[a] - A[a]) * (w - A[b]) / (B[b] - A[b]) + A[a]) on = !on; }
        if (on) { t0 = t; n0 = m > 0 ? n.map(q => -q) : n; }
      }
      for (const [c, r] of balls) { const q = sub(c, eye), m = dot(q, d), g = r * r - dot(q, q) + m * m, t = m - Math.sqrt(Math.max(g, 0)); if (g > 0 && t > NEAR && t < t0) { t0 = t; n0 = unit(sub(add(eye, d, t), c)); } }
      const lit = n0 ? Math.max(0, dot(n0, S)) : 1, g = !n0 ? 255 : Math.round(lit && !shaded(add(add(eye, d, t0), n0, 1e-3)) ? 60 + 180 * lit : 50);
      s += `<path fill="rgb(${g},${g},${g})" d="M${x} ${y}h${k + 0.3}v${k + 0.3}h${-k - 0.3}z"/>`;
    }
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${s}</svg>`;
  };

  // ---- a ruled plane ----
  /** Lines from `a` to `b` moved by `step` (a vector) n times, ruled on the surface; tone gives the share of ink. */
  const ruled = (a, b, step, n, tone, { colour = ink, min = 0.55, max = 0.92, skip = 3.1, from = 0, samples = 5 } = {}) => {
    const out = [];
    for (let k = from; k <= n; k++) {
      const p = add(a, step, k), q = add(b, step, k), s = seg(p, q); if (!s) continue;
      const L = Math.hypot(s[1].x - s[0].x, s[1].y - s[0].y); if (L < 2) continue;
      const m = Math.max(3, Math.min(320, Math.round(L / samples))), pts = [], wd = [];
      for (let i = 0; i <= m; i++) {
        // step evenly in the picture: perspective-correct parameter
        const u = i / m, z0 = cam(p)[2], z1 = cam(q)[2], t = z0 > NEAR && z1 > NEAR ? u * z0 / (z1 + u * (z0 - z1)) : u, P = mix(p, q, t), c = cam(P); if (c[2] < NEAR) continue;
        const x = scr(c); if (x.x < -20 || x.x > W + 20 || x.y < -20 || x.y > H + 20) { pts.push(x); wd.push(0); continue; }
        const x2 = scr(cam(add(P, step))), dir = v(s[1].x - s[0].x, s[1].y - s[0].y), pitch = Math.abs((x2.x - x.x) * dir.y - (x2.y - x.y) * dir.x) / L;
        const lod = pitch < skip ? 2 ** Math.ceil(Math.log2(skip / Math.max(pitch, 0.02))) : 1;     // where lines crowd, every 2nd, 4th, ...
        pts.push(x); wd.push(Math.floor(k) % lod ? 0 : (t => (t > 0 ? Math.max(0.85, Math.min(max, t) * pitch * lod) : 0))(tone(P, k)));
      }
      if (pts.length > 2) out.push(...stroke(pts, wd, { min }));
    }
    return out.length ? [{ ...fill(out), ...(colour === ink ? {} : cut(out)) }] : [];
  };
  const light = (n, lit, shade) => (n && dot(n, S) <= 0 ? () => shade : P => (shaded(P) ? shade : lit));
  /** Lay a face: paper (or ink), then lines along `rule` every `gap` m. rule 'u' runs pts[0]->pts[1], 'v' runs pts[1]->pts[2]. */
  const face = (pts, { rule = 'u', gap = 0.12, lit = 0.12, shade = 0.55, edge = 1.6, dark = false, lines = [], tone, over = 0 } = {}) => {
    const sh = shape(pts); if (!sh) return;
    let n = unit(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]))); if (dot(n, sub(eye, pts[0])) < 0) n = n.map(x => -x);
    const U = sub(pts[1], pts[0]), Vv = sub(pts[2], pts[1]), eu = unit(U), ev = unit(sub(Vv, eu.map(x => x * dot(Vv, eu))));
    const uv = pts.map(p => [dot(sub(p, pts[0]), eu), dot(sub(p, pts[0]), ev)]), u0 = Math.min(...uv.map(p => p[0])), u1 = Math.max(...uv.map(p => p[0])), v0 = Math.min(...uv.map(p => p[1])), v1 = Math.max(...uv.map(p => p[1]));
    const P = (a, b) => add(add(pts[0], eu, a), ev, b), T = tone ?? light(n, lit, shade), it = [];
    if (dark) { const L = light(n, 1 - lit, 1 - shade); it.push(...(rule === 'u' ? ruled(P(u0, v0), P(u1, v0), ev.map(x => x * gap), (v1 - v0) / gap, tone ?? L, { colour: paper, from: 0.5 }) : ruled(P(u0, v0), P(u0, v1), eu.map(x => x * gap), (u1 - u0) / gap, tone ?? L, { colour: paper, from: 0.5 }))); }
    else it.push(...(rule === 'u' ? ruled(P(u0, v0), P(u1, v0), ev.map(x => x * gap), (v1 - v0) / gap, T) : ruled(P(u0, v0), P(u0, v1), eu.map(x => x * gap), (u1 - u0) / gap, T)));
    put(dark ? fill([sh]) : cut([sh]), { clip: [sh], items: [...it, ...lines] }, edge ? line([sh], edge) : null);
    return { P, u0, u1, v0, v1, n, sh, tone: T };
  };
  /** Squared stone: courses of uneven blocks, each dark with a few light cuts, joints left as paper. */
  const stone = (pts, { course = 0.3, seed = 1, lit = 0.45, shade = 0.82, edge = 1.6, long = 1.9, joint = 0.028 } = {}) => {
    const fr = face(pts, { lit: 0, shade: 0, edge: 0 }); if (!fr) return; const r = rng(seed), { P, u0, u1, v0, v1, n } = fr, blocks = [], it = [], T = light(n, lit, shade);
    for (let y = v0; y < v1 - 0.02;) {
      const h = course * (0.8 + 0.4 * r()), y1 = Math.min(v1, y + h);
      for (let x = u0 - course * r(); x < u1;) {
        const w = course * (0.9 + long * r()), x1 = x + w, j = joint / 2, k = 0.02 * (r() - 0.5), q = [P(x + j, y + j), P(x1 - j, y + j + k), P(x1 - j, y1 - j), P(x + j, y1 - j + k)], s = shape(q);
        if (s) { const c = P((x + x1) / 2, (y + y1) / 2), t = clamp(T(c) + 0.5 * (r() - 0.5)); 
          if (t > 0.86) blocks.push(s); else { const m = clamp(Math.round((y1 - y) / 0.055), 2, 9); it.push({ clip: [s], items: ruled(P(x, y), P(x1, y), sub(P(x, y1), P(x, y)).map(z => z / m), m, () => t, { samples: 9 }) }); it.push(line([s], 0.8)); } }
        x = x1;
      }
      y = y1;
    }
    put({ clip: [fr.sh], items: [fill(blocks), ...it] }, edge ? line([fr.sh], edge) : null);
  };
  /** A tiled slope: pts eave-left, eave-right, ridge-right, ridge-left. White cuts run down the slope; the eave is scalloped. */
  const tiles = (pts, { gap = 0.24, lit = 0.42, shade = 0.16, eave = 0.09, laps = 0.5 } = {}) => {
    const sh = shape(pts); if (!sh) return; const [a, b, c, d] = pts, n0 = unit(cross(sub(b, a), sub(d, a))), n = dot(n0, sub(eye, a)) < 0 ? n0.map(x => -x) : n0, L = Math.hypot(...sub(b, a)), eu = unit(sub(b, a)), m = Math.round(L / gap), it = [];
    const T = light(n, lit, shade), e2 = unit(sub(sub(d, a), eu.map(x => x * dot(sub(d, a), eu)))), run = Math.hypot(...sub(d, a).map((x, i) => x - eu[i] * dot(sub(d, a), eu)));
    it.push(...ruled(a, add(a, e2, run), eu.map(x => x * gap), m, T, { colour: paper, from: 0.5, samples: 6 }));
    const lap = []; for (let y = laps; y < run; y += laps) lap.push(...pline(add(a, e2, y), add(b, e2, y)));
    put(fill([sh]), { clip: [sh], items: [...it, line(lap, 0.9)] }, line([sh], 1.8));
    const caps = []; for (let i = 0; i <= m; i++) { const p = mix(a, b, i / m), r = f * eave / Math.max(0.3, depth(p)); if (r > 0.9 && (r > 1.4 || i % 2 === 0)) caps.push(circle(at(p), r)); }
    const th = p => add(p, [0, eave * 1.3, 0]), rim = shape([a, b, th(b), th(a)]); put(fill(caps), rim ? fill([rim]) : null);
  };
  /** A window or door on a wall frame. fr = {o, eu, ev, n}; x, y centre-left foot; opts for frame, panes, shutters. */
  const opening = (O, eu, ev, x, y, w, h, { frame = 0.12, bars = [2, 3], shutter = 0, slats = 0.1, glass = 'ink', door = 0, sill = 0, arch = false, darkFrame = true, open = 1 } = {}) => {
    const P = (a, b, o = 0) => add(add(add(O, eu, a), ev, b), unit(cross(ev, eu)), o), Q = (a, b, c, d) => [P(a, b), P(c, b), P(c, d), P(a, d)];
    const curve = (a, b, c, d) => { const n = 10, r = (c - a) / 2, m = (a + c) / 2, out = [P(a, b), P(c, b)]; for (let i = 0; i <= n; i++) out.push(P(m + r * Math.cos(Math.PI * i / n), d - r + r * Math.sin(Math.PI * i / n))); return out; }, box = arch ? curve : Q;
    if (shutter) for (const s of [-1, 1]) { const a = s < 0 ? x - frame - shutter : x + w + frame, q = shape(Q(a, y, a + shutter, y + h)); if (!q) continue; const sl = []; for (let t = y + 0.1; t < y + h - 0.05; t += slats) sl.push(...pline(P(a + 0.06, t), P(a + shutter - 0.06, t))); put(fill([q]), line(sl, clamp(f * slats * 0.42 / depth(P(a, y)), 0.7, 3), paper), line([q], 1.2)); }
    const fr = shape(box(x - frame, y - (sill ? frame * 1.2 : door ? 0 : frame), x + w + frame, y + h + frame)), g = shape(box(x, y, x + w, y + h)); if (!fr || !g) return;
    if (darkFrame) put(fill([fr]), line([fr], 2.2, paper), fill([fr])); else put(cut([fr]), line([fr], 1.4));
    put(darkFrame ? line([g], 1, paper) : null, fill([g]));
    const px = f / depth(P(x, y)), lights = [], [nx, ny] = bars, j = Math.max(0.022, 0.7 / px), y0 = y + door;
    for (let i = 0; i < nx; i++) for (let k = 0; k < ny; k++) { const a = x + w * i / nx + j, c = x + w * (i + 1) / nx - j, b = y0 + (h - door) * k / ny + j, d = y0 + (h - door) * (k + 1) / ny - j; const s = shape(Q(a, b, c, d)); if (s) lights.push(s); }
    if (glass === 'paper') put({ clip: [g], items: [cut(lights)] });
    else { const bar = []; for (let i = 1; i < nx; i++) bar.push(...pline(P(x + w * i / nx, y0), P(x + w * i / nx, y + h))); for (let k = door ? 0 : 1; k < ny; k++) bar.push(...pline(P(x, y0 + (h - door) * k / ny), P(x + w, y0 + (h - door) * k / ny))); put({ clip: [g], items: [line(bar, clamp(px * 0.05, 0.8, 3.4), paper)] }); }
  };
  const water = (pts, { lights = [], edge = 2, seed = 3, n = 60, spread = 1, dark = true } = {}) => {
    const sh = shape(pts); if (!sh) return; const r = rng(seed), xs = pts.map(p => p[0]), zs = pts.map(p => p[2]), y = pts[0][1], slips = [];
    for (let i = 0; i < n; i++) { const t = r(), D = p => Math.max(0.6, p - eye[2]), z = eye[2] + 1 / (1 / D(Math.min(...zs)) * (1 - t) + 1 / D(Math.max(...zs)) * t), dz = D(z), mid = eye[0] + (z - eye[2]) * fw[0] / Math.max(0.2, fw[2]), xa = Math.max(Math.min(...xs), mid - dz * 0.95), xb = Math.min(Math.max(...xs), mid + dz * 0.95), x = xa + r() * (xb - xa); if (xb < xa) continue; if (lights.length && !lights.some(l => l(x, z))) continue; const c0 = at(x, y, z), lp = f * spread * (0.25 + 0.6 * r()) * Math.max(1, dz / 14) / Math.max(0.5, depth([x, y, z])), s = [v(c0.x - lp, c0.y), v(c0.x + lp, c0.y)]; if (depth([x, y, z]) < 0.3) continue; const h = clamp(f * 0.03 / Math.max(0.5, depth([x, y, z])) * (0.5 + r()), 1, 7), m = []; for (let k = 0; k <= 8; k++) m.push(v(s[0].x + (s[1].x - s[0].x) * k / 8, s[0].y + (s[1].y - s[0].y) * k / 8 + Math.sin(k / 8 * 6.28 + r()) * h * 0.25)); slips.push(...stroke(m, m.map((_, k) => h * Math.sin(Math.PI * k / 8)), { taper: 0, min: 0.3 })); }
    put(dark ? fill([sh]) : cut([sh]), { clip: [sh], items: [dark ? cut(slips) : fill(slips)] }, edge ? line([sh], edge) : null);
  };
  /** Loose texture on a level: small ticks, only where the sun falls (or everywhere). */
  const grit = (pts, { gap = 0.3, size = 0.06, bend = 0.15, seed = 5, dir = 0, w = 1.4, everywhere = false, colour = ink, jitter = 25 } = {}) => {
    const sh = shape(pts); if (!sh) return; const r = rng(seed), y = pts[0][1], xs = pts.map(p => p[0]), zs = pts.map(p => p[2]), z0 = Math.max(Math.min(...zs), eye[2] + 1), z1 = Math.max(...zs), out = [];
    for (let z = z0; z < z1; z += gap * Math.max(1, (z - eye[2]) / 9)) for (let x = Math.min(...xs) + gap * r(); x < Math.max(...xs); x += gap * (0.6 + 0.8 * r()) * Math.max(1, (z - eye[2]) / 9)) { const p = [x, y, z + gap * (r() - 0.5)]; if (!everywhere && shaded(p)) continue; const q = at(p); if (q.x > 0 && q.x < W && q.y < H && q.y > 0) out.push({ q, s: clamp(f * size / depth(p), 2, 14) }); }
    const by = [2.6, 4, 6, 9, 14]; put({ clip: [sh], items: by.map((m, i) => { const s = out.filter(o => o.s <= m && (i === 0 || o.s > by[i - 1])).map(o => o.q); return s.length ? line(marks(s, { size: m, bend, dir, jitter: rad(jitter), seed }), Math.min(w * (0.7 + i * 0.25), 3), colour) : null; }).filter(Boolean) });
  };

  // ---- planting ----
  const s2 = v(dot(S, rt), -dot(S, up)), sl = Math.hypot(s2.x, s2.y) || 1, SUN2 = v(s2.x / sl, s2.y / sl);
  /** A crown of balls [x, y, z, r] in metres: ink mass, leaf cuts gathered on the sunny side of each ball. */
  const crown = (bs, { seed = 1, size = 9, cuts = 1, fringe = 1, up: tilt = 0 } = {}) => {
    const c = bs.map(([x, y, z, r]) => ({ c: at(x, y, z), r: f * r / depth([x, y, z]), z: depth([x, y, z]), p: [x, y, z], R: r })).filter(b => b.z > 1).sort((a, b) => b.z - a.z);
    put(fill(c.map(b => circle(b.c, b.r))));
    c.forEach((b, i) => {
      const seen = p => p.x > -8 && p.x < W + 8 && p.y > -8 && p.y < H + 8 && !c.slice(i + 1).some(q => dist(p, q.c) < q.r - size * 0.4), turn = p => Math.atan2(p.y - b.c.y, p.x - b.c.x) + Math.PI / 2;
      if (fringe) put(line(marks(scatter([wound(circle(b.c, b.r + size * 0.6)), wound(circle(b.c, b.r - size * 0.35), -1)], size * 0.75, { seed: seed + i }).filter(seen), { size: size * 1.15, bend: 0.35, dir: turn, jitter: rad(75), seed: seed + i }), size * 0.42));
      const L = p => { const x = (p.x - b.c.x) / b.r, y = (p.y - b.c.y) / b.r; return clamp(0.42 + 0.72 * (x * SUN2.x + y * SUN2.y) + tilt) * cuts; };
      const pts = scatter([circle(b.c, b.r * 0.97)], p => size * (0.95 + 1.5 * Math.max(0, 0.75 - L(p))), { seed: seed + 50 + i }).filter(p => L(p) > 0.2 && seen(p));
      for (const [lo, hi, k] of [[0.2, 0.5, 0.17], [0.5, 0.8, 0.26], [0.8, 9, 0.36]]) { const s = pts.filter(p => L(p) >= lo && L(p) < hi); if (s.length) put(line(marks(s, { size: size * 0.95, bend: 0.26, dir: turn, jitter: rad(24), seed: seed + 90 + i }), Math.max(0.9, size * k), paper)); }
    });
  };
  /** A round bush of big leaves. */
  const shrub = (x, y, z, r, { seed = 1, squash = 0.9, leafy = 0.38 } = {}) => {
    const c = at(x, y + r * squash * 0.8, z), rx = f * r / depth([x, y, z]), ry = rx * squash, big = Math.max(5, rx * leafy), rand = rng(seed), el = k => { const p = []; for (let i = 0; i < 28; i++) p.push(v(c.x + rx * k * Math.cos(i / 28 * 6.2832), c.y + ry * k * Math.sin(i / 28 * 6.2832))); return polygon(p); };
    put(fill([el(0.84)]));
    for (const p of scatter([el(0.88)], big * 0.5, { seed }).sort((a, b) => a.y - b.y)) {
      const h = Math.atan2((p.y - c.y) / ry - 0.6, (p.x - c.x) / rx) + (rand() - 0.5), n = big * (0.8 + 0.4 * rand()), b = leaf(p, h, n, 0.3); if (p.y + n * Math.sin(h) > c.y + ry * 0.98) continue;
      const s = (p.x - c.x) / rx * SUN2.x + (p.y - c.y) / ry * SUN2.y + (rand() - 0.5) * 0.9, k = Math.min(1.9, 0.8 + rx / 95);
      put(s > -0.12 ? [cut([b.blade]), line([b.blade], k), line([b.rib], k)] : [fill([b.blade]), line([b.blade], k * 0.85, paper)]);
    }
  };
  /** A tall conifer: tiers of drooping boughs either side of the trunk. */
  const conifer = (x, y, z, h, { w = 0.2, tiers = 19, seed = 1, open = 0.02, bare = 0.12, light: lt = true } = {}) => {
    const r = rng(seed), b = at(x, y, z), px = f / depth([x, y, z]), H0 = h * px, it = [], cu = []; it.push(...stroke([b, v(b.x, b.y - H0 / 2), v(b.x, b.y - H0)], [px * h * 0.028, px * h * 0.018, 0.6], { taper: 0, min: 0.2 }));
    for (let i = 0; i < tiers; i++) { const t = bare + (1 - bare) * i / tiers, half = w * H0 * (1 - t) ** 0.8 * (0.8 + 0.4 * r()) + 2, yy = b.y - H0 * t, th = H0 / tiers * (1 - open) * (1.2 - 0.5 * t);
      for (const s of [-1, 1]) { const q = [], k = half * (0.7 + 0.55 * r()); for (let j = 0; j <= 7; j++) { const e = j / 7; q.push(v(b.x + s * k * e, yy - th * 0.9 * (1 - e) + th * 0.9 * e * e)); } it.push(...stroke(q, q.map((_, j) => th * (1.15 - 0.9 * (j / 7) ** 1.6) * (j === 7 ? 0.4 : 1)), { taper: 0, min: 0.2 })); if (lt && s * SUN2.x > 0 && th > 5) cu.push(...stroke(q.slice(1, 7).map(p => v(p.x, p.y - th * 0.18)), [0.4, 1.3, 1.8, 1.8, 1.2, 0.5].map(a => a * Math.min(1.4, th / 9)), { taper: 0, min: 0.2 })); } }
    put(fill(it), cu.length ? cut(cu) : null);
  };
  /** A palm: ringed trunk and arching fronds with cut leaflets. */
  const palm = (x, y, z, h, { spread = 2.4, n = 15, seed = 1, lean = 0, thick = 0.4 } = {}) => {
    const r = rng(seed), px = f / depth([x, y, z]), b = at(x, y, z), top = v(b.x + lean * px, b.y - h * px), it = [], cu = [], tr = [0, 0.33, 0.66, 1].map(t => v(b.x + lean * px * t * t, b.y - h * px * t)); put(fill(stroke(tr, tr.map(() => thick * px), { taper: 0 })));
    for (let i = 0; i < n; i++) { const a = rad(-205 + 230 * i / (n - 1) + 12 * (r() - 0.5)), L = spread * px * (0.8 + 0.35 * r()), q = [], g = L * 0.62; for (let j = 0; j <= 10; j++) { const e = j / 10; q.push(v(top.x + Math.cos(a) * L * e, top.y + Math.sin(a) * L * e * 0.85 + g * e * e)); } it.push(...stroke(q, q.map((_, j) => L * 0.03 * (1.2 - j / 10) + 0.6), { taper: 0, min: 0.2 }));
      for (let j = 1; j < 10; j += L > 60 ? 0.5 : 1) { const k = Math.floor(j), p = v(q[k].x + (q[Math.min(10, k + 1)].x - q[k].x) * (j - k), q[k].y + (q[Math.min(10, k + 1)].y - q[k].y) * (j - k)), l = L * 0.24 * Math.sin(Math.PI * (0.15 + 0.8 * j / 10)); for (const s of [-1, 1]) { const d = Math.atan2(q[Math.min(10, k + 1)].y - q[k].y, q[Math.min(10, k + 1)].x - q[k].x) + s * 0.75, e = v(p.x + Math.cos(d) * l, p.y + Math.sin(d) * l + l * 0.3); it.push(...stroke([p, v((p.x + e.x) / 2, (p.y + e.y) / 2 - l * 0.04), e], [L * 0.03 + 0.5, L * 0.028 + 0.5, 0.4], { taper: 0, min: 0.2 })); } } }
    put(line(it, 1.6, paper), fill(it), cu.length ? cut(cu) : null);
  };
  /** A far ridge from picture heights [[x, y], ...]: outline, then slope lines that swell on the shaded flanks. */
  const hill = (ridge, base, { gap = 7, tone = 0.45, seed = 2, lean = 1.2, outline = 2.4, trees = 0, dark = false } = {}) => {
    const top = []; for (let i = 0; i + 1 < ridge.length; i++) { const [a, b] = [ridge[Math.max(0, i - 1)], ridge[i]], [c, d] = [ridge[i + 1], ridge[Math.min(ridge.length - 1, i + 2)]]; for (let k = 0; k < 8; k++) { const t = k / 8, h = (p, q, r, s) => 0.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - s) * t * t + (3 * q - p - 3 * r + s) * t ** 3); top.push(v(h(a[0], b[0], c[0], d[0]), h(a[1], b[1], c[1], d[1]))); } } top.push(v(...ridge.at(-1)));
    const sh = polygon([...top, v(top.at(-1).x, base), v(top[0].x, base)]), Y = x => { let i = top.findIndex(p => p.x > x); if (i < 1) i = i === 0 ? 1 : top.length - 1; const a = top[i - 1], b = top[i]; return a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x || 1); }, r = rng(seed), out = [], ym = top.reduce((s, p) => s + p.y, 0) / top.length;
    for (let k = 1; k * gap < 400; k++) { const q = [], w = []; for (let x = top[0].x; x <= top.at(-1).x; x += 7) { const fl = Math.min(0.8, k * 0.035), y = Y(x) * (1 - fl) + ym * fl + k * gap; if (y > base) { q.push(v(x, y)); w.push(0); continue; } const sl = (Y(x + 22) - Y(x - 22)) / 44, g = Math.sin(x / 31 + k * 0.33 + seed) * 0.5 + Math.sin(x / 13 - k * 0.21) * 0.25; q.push(v(x, y)); w.push(gap * clamp(tone + lean * sl * Math.sign(SUN2.x) + 0.3 * g, 0.14, 0.7)); } out.push(...stroke(q, w, { taper: 2 })); }
    put(dark ? fill([sh]) : cut([sh]), { clip: [sh], items: [dark ? cut(out) : fill(out)] }, fill(stroke(top, top.map(() => outline), { taper: 0 })));
    if (trees) put(line(marks(top.filter((p, i) => i % 2 === 0 && r() < trees).map(p => v(p.x, p.y - 2)), { size: 8, bend: 0.4, dir: 0, seed }), 3));
  };
  /** Sky ruled with level lines that part around clouds given as ellipses [x, y, rx, ry]. */
  const sky = (clouds = [], { gap = 9, tone = 0.4, bottom = 330, fade = 0.75, angle = 0 } = {}) => {
    const out = [], puffs = clouds.flatMap(([a, b, p, q], i) => [[-0.62, 0.5, 0.36], [-0.3, 0.05, 0.42], [0.08, -0.25, 0.5], [0.45, 0.12, 0.4], [0.72, 0.55, 0.28]].map(([u, w, r]) => [a + (i % 2 ? -u : u) * p, b + w * q, r * p, r * q * 1.35, b + q * 0.7])), inC = (x, y) => puffs.reduce((m, [a, b, p, q, base]) => Math.max(m, Math.min(1 - Math.hypot((x - a) / p, (y - b) / q), (base - y) / 40)), -1);
    for (let y = gap * 0.6, k = 0; y < bottom; y += gap, k++) { const q = [], w = []; for (let x = -10; x <= W + 10; x += 8) { const yy = y + angle * (x - W / 2) + 1.6 * Math.sin(x / 90 + k), c = inC(x, yy); q.push(v(x, yy)); w.push(c > 0.02 ? 0 : gap * tone * (1 - fade * y / bottom) * clamp(-c * 4 + 0.12, 0, 1) * (0.85 + 0.15 * Math.sin(x / 50 + k * 1.7))); } out.push(...stroke(q, w, { taper: 2, min: 0.7 })); }
    put(fill(out));
  };

  // ---- shapes ----
  const quad = (a, b, c, d) => [a, b, c, d];
  /** Six faces of an upright box turned by `turn` about its corner o: {front, right, back, left, top}. */
  const box = (o, w, h, d, turn = 0) => { const X = [Math.cos(turn), 0, Math.sin(turn)], Z = [-Math.sin(turn), 0, Math.cos(turn)], p = (a, b, c) => add(add(add(o, X, a), Z, c), [0, 1, 0], b); return { front: [p(0, 0, 0), p(w, 0, 0), p(w, h, 0), p(0, h, 0)], right: [p(w, 0, 0), p(w, 0, d), p(w, h, d), p(w, h, 0)], back: [p(w, 0, d), p(0, 0, d), p(0, h, d), p(w, h, d)], left: [p(0, 0, d), p(0, 0, 0), p(0, h, 0), p(0, h, d)], top: [p(0, h, 0), p(w, h, 0), p(w, h, d), p(0, h, d)], p, X, Z }; };
  const done = (checks = []) => ({ box: [0, 0, W, H], inks: { ink, paper }, items: [{ clip: [polygon([v(0, 0), v(W, 0), v(W, H), v(0, H)])], items }], checks: () => checks });
  return { at, depth, seg, pline, shape, put, fill, cut, line, solid, ball, shaded, gray, ruled, light, face, stone, tiles, opening, water, grit, crown, shrub, conifer, palm, hill, sky, quad, box, done, S, SUN2, rt, v, poly: polygon, ink, paper, f, eye };
}
