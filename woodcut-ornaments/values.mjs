// Values: how dark a reference is, plane by plane, and how dark a drawing reads there, as
// numbers. Tone is 0 for paper and 1 for solid ink. A photo's brightness is stretched so its
// 2nd percentile is full ink and its 98th is paper (a print has two inks, not a camera's
// range); a drawing's tone is the share of the paper its ink covers, seen blurred.
//
//   node values.mjs <photo> [--grid 20]                     the photo as a grid of tones, 0-9
//   node values.mjs <photo> <module.mjs> <export> [--png out.png]
//
// With a drawing, it reports per region and over the whole frame. A drawing names its planes
// as `regions: {name: [paths]}` in its own frame (laid over the whole photo, so draw in the
// photo's frame). For each region it prints the photo's mean tone and its light falloff (the
// least-squares plane t = mean + gx (x - cx) + gy (y - cy), given as the tones at the region's
// two ends along the falloff, ready for `ramp`), then the drawing's mean tone there and the
// difference. A drawing with regions and no items measures the photo before anything is drawn.
// --png writes the photo's tones and the drawing's, blurred to the grid, side by side.
import { readFileSync } from 'node:fs';
import { resolve, extname } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { pathData } from './kit.mjs';
import { boxOf, drawingSvg } from './scene.mjs';
import { png, done } from './render.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');

const luma = c => { const n = parseInt(c.slice(1), 16); return (299 * (n >> 16) + 587 * ((n >> 8) & 255) + 114 * (n & 255)) / 1000 / 255; };
const dataUrl = file => `data:${{ '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp' }[extname(file).toLowerCase()]};base64,${readFileSync(file).toString('base64')}`;

/**
 * Measure, in one browser page: the photo's tone grid, each region's tone and falloff in the
 * photo, and, given a drawing, its tone grid and each region's tone in it.
 * Returns {grid, regions: [{name, photo, fall, drawn}], drawnGrid}.
 */
export async function measure(photoFile, { f = null, n = 20, regions = {} } = {}) {
  const box = f ? boxOf(f) : [0, 0, 1, 1];
  const inks = f?.inks ? [luma(f.inks.ink), luma(f.inks.paper)] : null;
  const regionD = Object.entries(regions).map(([name, paths]) => [name, pathData(paths)]);
  const svg = f && f.items.length ? drawingSvg(f, 800) : null;
  const browser = await chromium.launch(), page = await browser.newPage();
  const out = await page.evaluate(async ([src, svg, n, box, inks, regionD]) => {
    const S = 800, H = Math.round((S * box[3]) / box[2]);
    const raster = async url => {
      const img = new Image(); img.src = url; await img.decode();
      const ctx = Object.assign(document.createElement('canvas'), { width: S, height: H }).getContext('2d');
      ctx.drawImage(img, 0, 0, S, H);
      const d = ctx.getImageData(0, 0, S, H).data, b = new Float32Array(S * H);
      for (let i = 0; i < S * H; i++) b[i] = (0.299 * d[4 * i] + 0.587 * d[4 * i + 1] + 0.114 * d[4 * i + 2]) / 255;
      return b;
    };
    const photo = await raster(src), sorted = Array.from(photo).sort((a, b) => a - b);
    const p02 = sorted[Math.floor(0.02 * sorted.length)], p98 = sorted[Math.floor(0.98 * sorted.length)];
    const pt = photo.map(b => 1 - Math.min(1, Math.max(0, (b - p02) / (p98 - p02))));
    const dt = svg ? (await raster(URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })))).map(b => Math.min(1, Math.max(0, (inks[1] - b) / (inks[1] - inks[0])))) : null;
    const rows = Math.round((n * H) / S), grid = t => Array.from({ length: rows }, (_, r) => Array.from({ length: n }, (_, c) => {
      let s = 0, k = 0;
      for (let y = Math.floor((r * H) / rows); y < Math.floor(((r + 1) * H) / rows); y++) for (let x = Math.floor((c * S) / n); x < Math.floor(((c + 1) * S) / n); x++) { s += t[y * S + x]; k++; }
      return s / k;
    }));
    const unit = box[2] / S, X = i => box[0] + ((i % S) + 0.5) * unit, Y = i => box[1] + (Math.floor(i / S) + 0.5) * unit;
    const regions = regionD.map(([name, d]) => {
      const ctx = Object.assign(document.createElement('canvas'), { width: S, height: H }).getContext('2d');
      ctx.setTransform(1 / unit, 0, 0, 1 / unit, -box[0] / unit, -box[1] / unit);
      ctx.fill(new Path2D(d));
      const m = ctx.getImageData(0, 0, S, H).data;
      let k = 0, sx = 0, sy = 0, st = 0, sd = 0;
      for (let i = 0; i < S * H; i++) if (m[4 * i + 3] > 127) { k++; sx += X(i); sy += Y(i); st += pt[i]; if (dt) sd += dt[i]; }
      if (!k) return { name, empty: true };
      const cx = sx / k, cy = sy / k, mean = st / k;
      // the ground: the median, and a least-squares plane through tones clamped to the middle
      // half, so the highlights and darks that will be drawn as members don't tilt it
      const ts = []; for (let i = 0; i < S * H; i++) if (m[4 * i + 3] > 127) ts.push(pt[i]);
      ts.sort((a, b) => a - b);
      const q1 = ts[Math.floor(0.25 * ts.length)], med = ts[Math.floor(0.5 * ts.length)], q3 = ts[Math.floor(0.75 * ts.length)];
      let xx = 0, xy = 0, yy = 0, xt = 0, yt = 0, lo = Infinity, hi = -Infinity;
      for (let i = 0; i < S * H; i++) if (m[4 * i + 3] > 127) { const x = X(i) - cx, y = Y(i) - cy, t = Math.min(q3, Math.max(q1, pt[i])) - med; xx += x * x; xy += x * y; yy += y * y; xt += x * t; yt += y * t; }
      const det = xx * yy - xy * xy, gx = det ? (yy * xt - xy * yt) / det : 0, gy = det ? (xx * yt - xy * xt) / det : 0, g = Math.hypot(gx, gy);
      const ux = g ? gx / g : 1, uy = g ? gy / g : 0;
      for (let i = 0; i < S * H; i++) if (m[4 * i + 3] > 127) { const s = (X(i) - cx) * ux + (Y(i) - cy) * uy; lo = Math.min(lo, s); hi = Math.max(hi, s); }
      const end = s => [+(cx + ux * s).toFixed(0), +(cy + uy * s).toFixed(0), +Math.min(1, Math.max(0, med + g * s)).toFixed(2)];
      return { name, photo: mean, ground: med, fall: [end(lo), end(hi)], drawn: dt ? sd / k : null };
    });
    return { grid: grid(pt), drawnGrid: dt ? grid(dt) : null, regions };
  }, [dataUrl(photoFile), svg, n, box, inks, regionD]);
  await browser.close();
  return out;
}

const digits = g => g.map(row => row.map(t => Math.min(9, Math.floor(t * 10))).join(' ')).join('\n');
const signed = g => g.map(row => row.map(d => { const k = Math.round(d * 10); return k === 0 ? ' .' : (k > 0 ? '+' : '-') + Math.min(9, Math.abs(k)); }).join(' ')).join('\n');
const greys = (g, px) => {
  const c = px / g[0].length;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${c * g.length}">${g.flatMap((row, r) => row.map((t, k) => { const l = Math.round(255 * (1 - t)); return `<rect x="${k * c}" y="${r * c}" width="${c + 0.5}" height="${c + 0.5}" fill="rgb(${l},${l},${l})"/>`; })).join('')}</svg>`;
};

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), opt = k => { const i = args.indexOf(`--${k}`); return i < 0 ? undefined : args.splice(i, 2)[1]; };
  const n = +(opt('grid') ?? 20), out = opt('png');
  const [photo, file, name] = args;
  if (!photo) { console.error('usage: node values.mjs <photo> [<module.mjs> <export>] [--grid 20] [--png out.png]'); process.exit(2); }
  let f = null;
  if (file) { const x = (await import(pathToFileURL(resolve(file)).href))[name]; f = typeof x === 'function' ? x() : x; }
  const m = await measure(photo, { f, n, regions: f?.regions ?? {} });
  if (!f || !f.items.length) console.log(`photo tones, ${n} per side, 0 paper to 9 ink:\n${digits(m.grid)}`);
  if (m.regions.length) {
    console.log(`\n${'region'.padEnd(16)} photo  ground  ground falloff (x y tone -> x y tone)  ${m.drawnGrid ? 'drawn  diff' : ''}`);
    for (const r of m.regions) {
      if (r.empty) { console.log(`${r.name.padEnd(16)} (empty)`); continue; }
      const fall = `${r.fall[0].join(' ')} -> ${r.fall[1].join(' ')}`.padEnd(36);
      console.log(`${r.name.padEnd(16)} ${r.photo.toFixed(2)}   ${r.ground.toFixed(2)}    ${fall}${r.drawn == null ? '' : ` ${r.drawn.toFixed(2)}   ${(r.drawn - r.photo >= 0 ? '+' : '') + (r.drawn - r.photo).toFixed(2)}`}`);
    }
  }
  if (m.drawnGrid) {
    const diff = m.drawnGrid.map((row, r) => row.map((t, c) => t - m.grid[r][c])), flat = diff.flat();
    const mae = flat.reduce((s, d) => s + Math.abs(d), 0) / flat.length;
    console.log(`\ndrawing minus photo, ${n} per side (+ too dark, - too light, . within 0.05):\n${signed(diff)}`);
    console.log(`\nmean tone error ${mae.toFixed(3)}; cells off by more than 0.25: ${flat.filter(d => Math.abs(d) > 0.25).length} of ${flat.length}`);
  }
  if (out) await png(`<div style="display:flex;gap:8px">${greys(m.grid, 400)}${m.drawnGrid ? greys(m.drawnGrid, 400) : ''}</div>`, out, { width: m.drawnGrid ? 808 : 400, height: 400, bg: '#fff' });
  await done();
}
