// Image: a reference photo read as fields, so a drawing can follow it without tracing it.
//
// A photo is read once into a grid of tones, then every question about it is a function of a
// point in the drawing's frame: how dark it is there, which way its lines run there, where its
// masses are. Those functions plug straight into field.mjs and tone.mjs.
//
//   await readImage(file, box, {px})   the photo laid over the frame box [x, y, w, h], read
//                                      px wide; tone stretched 2nd to 98th percentile, 0 paper, 1 ink
//   img.tone(p, blur)                  the tone at p, seen blurred by `blur` frame units
//   img.direction({blur, spread, calm, firm})   p -> angle: the way the photo's lines and edges
//                                      run at p (structure tensor), with img.coherence(p) 0..1 for
//                                      how clearly they run one way there. Where coherence is under
//                                      `firm`, the angle leans to `calm` (an angle or p -> angle):
//                                      without it, flat areas and faces swirl into whorls
//   img.masses(level, {blur, tol, minArea})   the region where the tone, blurred, is over level:
//                                      the photo's darks as closed kit paths, fitted. Blur is
//                                      the simplifying: the larger it is, the fewer, rounder the shapes
//   img.by((r, g, b) => k)             the same questions of another channel, k 0..1 from colour
//                                      (each 0..1). A figure often parts from its ground by hue, not
//                                      value: skin against a dark blue room is (r - b) > 0.15
//
// Blur, spread and minArea are in frame units. Read the image at the size the drawing needs:
// a few hundred px is plenty for masses and directions.
import { readFileSync, writeFileSync, existsSync, mkdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { extname } from 'node:path';
import { createRequire } from 'node:module';
import { v, signedArea, revPath, sample } from './kit.mjs';
import { winding } from './region.mjs';
import { fit, curves } from './fit.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const mime = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' };

/** Separable box blur, three passes (close to a Gaussian of the same spread). */
function blurGrid(a, W, H, r) {
  r = Math.round(r);
  if (r < 1) return a;
  let src = Float32Array.from(a), tmp = new Float32Array(W * H);
  const pass = (from, to, horiz) => {
    const n = horiz ? W : H, m = horiz ? H : W;
    for (let j = 0; j < m; j++) {
      let s = 0;
      const at = i => from[horiz ? j * W + Math.min(n - 1, Math.max(0, i)) : Math.min(n - 1, Math.max(0, i)) * W + j];
      for (let i = -r; i <= r; i++) s += at(i);
      for (let i = 0; i < n; i++) {
        to[horiz ? j * W + i : i * W + j] = s / (2 * r + 1);
        s += at(i + r + 1) - at(i - r);
      }
    }
  };
  for (let k = 0; k < 3; k++) { pass(src, tmp, true); pass(tmp, src, false); }
  return src;
}

export async function readImage(file, box, { px = 400 } = {}) {
  const [bx, by, bw, bh] = box, W = px, H = Math.round((px * bh) / bw);
  // the browser decode is the slow part (seconds), so each read is kept in the temp folder
  const st = statSync(file), dir = join(tmpdir(), 'woodcut-image');
  const cached = join(dir, createHash('sha1').update(`rgb ${file} ${st.mtimeMs} ${st.size} ${W} ${H}`).digest('hex') + '.f32');
  let rgb;
  if (existsSync(cached)) { const b = readFileSync(cached); rgb = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
  else rgb = Float32Array.from(await decode());
  async function decode() {
  const url = `data:${mime[extname(file).toLowerCase()] ?? 'image/jpeg'};base64,${readFileSync(file).toString('base64')}`;
  const browser = await chromium.launch(), page = await browser.newPage();
  const out = await page.evaluate(async ([url, W, H]) => {
    const img = new Image(); img.src = url; await img.decode(); // the browser applies the photo's EXIF turn
    const ctx = Object.assign(document.createElement('canvas'), { width: W, height: H }).getContext('2d');
    ctx.drawImage(img, 0, 0, W, H);
    const d = ctx.getImageData(0, 0, W, H).data, out = [];
    for (let i = 0; i < W * H; i++) out.push(d[4 * i] / 255, d[4 * i + 1] / 255, d[4 * i + 2] / 255);
    return out;
  }, [url, W, H]);
  await browser.close();
  mkdirSync(dir, { recursive: true });
  writeFileSync(cached, Buffer.from(Float32Array.from(out).buffer));
  return out;
  }
  const lum = Float32Array.from({ length: W * H }, (_, i) => 0.299 * rgb[3 * i] + 0.587 * rgb[3 * i + 1] + 0.114 * rgb[3 * i + 2]);
  const sorted = [...lum].sort((a, b) => a - b), lo = sorted[Math.floor(0.02 * lum.length)], hi = sorted[Math.floor(0.98 * lum.length)];
  const tone = Float32Array.from(lum, b => 1 - Math.min(1, Math.max(0, (b - lo) / (hi - lo || 1))));
  const img = fields(tone, W, H, box);
  // another channel of the same photo: key(r, g, b) -> 0..1, each 0..1, read as the tone is
  img.by = key => fields(Float32Array.from({ length: W * H }, (_, i) => key(rgb[3 * i], rgb[3 * i + 1], rgb[3 * i + 2])), W, H, box);
  return img;
}

/** The questions a drawing asks of one channel of a photo, `tone` a W x H grid laid over `box`. */
function fields(tone, W, H, box) {
  const [bx, by, bw] = box;
  const unit = bw / W; // frame units per image pixel
  const cache = new Map();
  const blurred = r => { const k = Math.round(r / unit); if (!cache.has(k)) cache.set(k, blurGrid(tone, W, H, k / 2)); return cache.get(k); };
  const sampler = g => p => {
    const x = Math.min(W - 1.001, Math.max(0, (p.x - bx) / unit - 0.5)), y = Math.min(H - 1.001, Math.max(0, (p.y - by) / unit - 0.5));
    const i = Math.floor(x), j = Math.floor(y), u = x - i, w = y - j, at = (a, b) => g[b * W + a];
    return (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - w) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * w;
  };
  const img = { W, H, unit, box, grid: tone };
  img.tone = (p, blur = 0) => sampler(blurred(blur))(p);

  img.direction = ({ blur = 2 * unit, spread = 12 * unit, calm = null, firm = 0.3 } = {}) => {
    const g = blurred(blur), jxx = new Float32Array(W * H), jxy = new Float32Array(W * H), jyy = new Float32Array(W * H);
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) {
      const i = y * W + x, gx = (g[i + 1] - g[i - 1]) / 2, gy = (g[i + W] - g[i - W]) / 2;
      jxx[i] = gx * gx; jxy[i] = gx * gy; jyy[i] = gy * gy;
    }
    const r = spread / unit / 2, sxx = sampler(blurGrid(jxx, W, H, r)), sxy = sampler(blurGrid(jxy, W, H, r)), syy = sampler(blurGrid(jyy, W, H, r));
    img.coherence = p => { const a = sxx(p), b = sxy(p), c = syy(p), d = Math.hypot(a - c, 2 * b); return a + c > 1e-12 ? d / (a + c) : 0; };
    // the tensor's main axis is across the edges; lines run square to it
    const raw = p => 0.5 * Math.atan2(2 * sxy(p), sxx(p) - syy(p)) + Math.PI / 2;
    if (calm === null) return raw;
    // where the photo's lines do not clearly run one way (coherence under `firm`), lean towards
    // the calm direction instead, blended on doubled angles so a line's two ends count as one
    const calmAt = typeof calm === 'function' ? calm : () => calm;
    return p => {
      const w = Math.min(1, img.coherence(p) / firm), a = 2 * raw(p), c = 2 * calmAt(p);
      return 0.5 * Math.atan2(w * Math.sin(a) + (1 - w) * Math.sin(c), w * Math.cos(a) + (1 - w) * Math.cos(c));
    };
  };

  img.masses = (level, { blur = 8 * unit, tol = unit / 4, minArea = 64 * unit * unit } = {}) => {
    const g = blurred(blur), G = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? 0 : g[y * W + x]);
    // marching squares on cell corners at pixel centres, padded with paper so every edge closes
    const P = (x, y) => v(bx + (x + 0.5) * unit, by + (y + 0.5) * unit);
    const cross = (x0, y0, x1, y1) => { const a = G(x0, y0), b = G(x1, y1), t = (level - a) / (b - a); const p = P(x0, y0), q = P(x1, y1); return v(p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t); };
    const next = new Map(), pts = new Map();
    const edge = (x0, y0, x1, y1) => { const k = `${x0},${y0},${x1},${y1}`; if (!pts.has(k)) pts.set(k, cross(x0, y0, x1, y1)); return k; };
    for (let y = -1; y < H; y++) for (let x = -1; x < W; x++) {
      const a = G(x, y) > level, b = G(x + 1, y) > level, c = G(x + 1, y + 1) > level, d = G(x, y + 1) > level;
      const T = edge(x, y, x + 1, y), R = edge(x + 1, y, x + 1, y + 1), B = edge(x, y + 1, x + 1, y + 1), Lf = edge(x, y, x, y + 1);
      const code = (a ? 8 : 0) | (b ? 4 : 0) | (c ? 2 : 0) | (d ? 1 : 0);
      if (code === 0 || code === 15) continue;
      const centre = (G(x, y) + G(x + 1, y) + G(x + 1, y + 1) + G(x, y + 1)) / 4 > level;
      // each link runs with the inside on its left (y down: clockwise round the dark on screen)
      const links = {
        1: [[Lf, B]], 2: [[B, R]], 3: [[Lf, R]], 4: [[R, T]], 6: [[B, T]], 7: [[Lf, T]], 8: [[T, Lf]], 9: [[T, B]],
        11: [[T, R]], 12: [[R, Lf]], 13: [[R, B]], 14: [[B, Lf]],
        5: centre ? [[Lf, T], [R, B]] : [[Lf, B], [R, T]], 10: centre ? [[T, R], [B, Lf]] : [[T, Lf], [B, R]],
      }[code];
      for (const [s, e] of links) next.set(s, e);
    }
    const loops = [], seen = new Set();
    for (const start of next.keys()) {
      if (seen.has(start)) continue;
      const loop = []; let k = start;
      while (k && !seen.has(k)) { seen.add(k); loop.push(pts.get(k)); k = next.get(k); }
      if (loop.length > 3) loops.push(loop);
    }
    // simplify each loop (Douglas-Peucker), fit a smooth closed curve through it, then wind by nesting
    const dp = (p, eps) => {
      if (p.length < 3) return p;
      let best = 0, at = 0; const a = p[0], b = p.at(-1), dx = b.x - a.x, dy = b.y - a.y, n = Math.hypot(dx, dy) || 1;
      for (let i = 1; i < p.length - 1; i++) { const d = Math.abs(dx * (p[i].y - a.y) - dy * (p[i].x - a.x)) / n; if (d > best) { best = d; at = i; } }
      return best > eps ? [...dp(p.slice(0, at + 1), eps).slice(0, -1), ...dp(p.slice(at), eps)] : [a, b];
    };
    const simplify = l => { // a closed loop is cut at its farthest point from its start, and each half simplified
      let far = 0; l.forEach((p, i) => { if (Math.hypot(p.x - l[0].x, p.y - l[0].y) > Math.hypot(l[far].x - l[0].x, l[far].y - l[0].y)) far = i; });
      return [...dp(l.slice(0, far + 1), unit / 2).slice(0, -1), ...dp([...l.slice(far), l[0]], unit / 2).slice(0, -1)];
    };
    const paths = loops.map(simplify).filter(l => l.length >= 3)
      .map(l => fit(curves.through(l, true), tol, { pieces: l.length, closed: true }))
      .filter(p => Math.abs(signedArea(p)) >= minArea);
    // a loop inside an even number of others bounds ink; inside an odd number, a hole
    return paths.map((p, i) => {
      const q = sample(p, 0.5)[0], depth = paths.filter((o, j) => j !== i && winding(q, [o]) !== 0).length;
      const want = depth % 2 ? -1 : 1;
      return Math.sign(signedArea(p)) === want ? p : revPath(p);
    });
  };
  return img;
}
