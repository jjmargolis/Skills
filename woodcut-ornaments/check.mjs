// Checks written files against the geometry they were written from, the same way for every
// target. For each file:
//   1. Outlines. Every path in the file is read back by pathcheck.mjs (an independent parser
//      that rebuilds arcs by the SVG specification's own rules) and must lie within `tol` of
//      its exact outline (default: a tenth of a pixel when the drawing is `px` wide), each
//      shape turning the way it was drawn.
//   2. Pixels. The file, drawn the way its reader says the target draws it, is compared with
//      the exact geometry drawn as fine polygons, over mid grey. Curves and polygons
//      anti-alias a little differently, so the test is that no pixel flips: no difference
//      reaches half the smallest brightness gap between the drawing's colours.
//   3. Composition. Whatever the design itself must satisfy, as {name, ok, detail} checks.
//
//   node check.mjs <module.mjs> <export> <out-dir> [--px 864] [--tol units] [--see 360,64,40]
//
// Also writes preview.png: the drawing side by side at each width in --see, so a run looks at
// its picture at the size it will be used without a render script of its own.
//
// <export> names a drawing in <module.mjs>, or a function returning one: {items, w, h} or
// {items, box}, or an adaptive icon {layers: {background, foreground, monochrome}} (or the
// bare layers). It may
// carry `inks: {ink, paper}` (to write inline SVG too) and `checks: () => [{name, ok, detail}]`.
// Writes every file its target set allows into <out-dir>, checks each, exits 1 on any failure.
import { pathLists, svgItems, boxOf, coloursOf, drawingSvg } from './scene.mjs';
import { segPoint } from './kit.mjs';
import { strayOf } from './pathcheck.mjs';
import { pixelDiff, png, done } from './render.mjs';
import { svgFile, readSvgFile, inlineSvg, readInline } from './targets/svg.mjs';
import { vectorDrawable, vectorDrawableOf, readVectorDrawable, vectorDrawableToSvg, masked, ADAPTIVE } from './targets/android.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const GREY = '#808080';
const luma = c => { const n = parseInt(c.slice(1), 16); return (299 * (n >> 16) + 587 * ((n >> 8) & 255) + 114 * (n & 255)) / 1000; };
/**
 * Half the smallest brightness gap between two of the drawing's colours (with the grey ground
 * as a second colour when it has only one): a pixel that moves this far has gone over to the
 * other colour.
 */
export function flipAt(colours) {
  const own = colours.filter(c => /^#[0-9a-f]{6}$/i.test(c));
  const ls = [...new Set((own.length > 1 ? own : [...own, GREY]).map(luma))].sort((a, b) => a - b);
  let gap = Infinity;
  for (let i = 1; i < ls.length; i++) gap = Math.min(gap, ls[i] - ls[i - 1]);
  return gap / 2;
}

/** The exact geometry as an <svg> of fine polygons, `px` wide: what the file should draw. */
export function exactSvg(items, box, px) {
  const [x, y, w, h] = box;
  // each arc in chords that stray at most a hundredth of a pixel: a step set by its radius, so a
  // small leaf takes a few dozen points and a sky-wide arc a few thousand
  const e = (0.01 * w) / px;
  const pts = p => p.segs.flatMap((s, i) => {
    const n = s.k === 'L' ? 1 : Math.max(2, Math.ceil(Math.abs(s.da) / Math.min(0.02, 2 * Math.sqrt((2 * e) / s.r))));
    return [...Array(n + (i === p.segs.length - 1 ? 1 : 0)).keys()].map(k => segPoint(s, k / n));
  });
  const d = paths => paths.map(p => 'M' + pts(p).map(q => `${q.x},${q.y}`).join('L') + (p.closed ? 'Z' : '')).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${(px * h) / w}" viewBox="${x} ${y} ${w} ${h}">${svgItems(items, { d })}</svg>`;
}

// The targets of one drawing often write the very same path data (SVG, inline SVG and
// VectorDrawable share a grammar), so each distinct outline is measured once per drawing.
const strays = new WeakMap();
function strayOnce(items, d, exact, step) {
  if (!strays.has(items)) strays.set(items, new Map());
  const seen = strays.get(items), key = `${step} ${d}`;
  if (!seen.has(key)) seen.set(key, strayOf(d, exact, step));
  return seen.get(key);
}

/**
 * Check one written file. `items` and `box` are the exact drawing it was written from; `read`
 * turns the file's text into the <svg> its target draws, `px` wide.
 */
export async function checkFile({ label, text, items, box, read, tol = null, px = 864, colours = coloursOf(items) }) {
  const lines = [], fail = [];
  tol ??= (0.1 * box[2]) / px; // a tenth of a pixel at the size the check draws
  // 1. outlines
  const written = [...text.matchAll(/(?:android:pathData|\bd)="([^"]*)"/g)].map(m => m[1]);
  const lists = pathLists(items);
  if (written.length !== lists.length) fail.push(`${label}: ${written.length} paths written, ${lists.length} expected`);
  else {
    let worst = 0, turns = true, chars = 0;
    written.forEach((d, k) => { const r = strayOnce(items, d, lists[k], tol / 4); worst = Math.max(worst, r.worst); turns &&= r.turns; chars += d.length; });
    lines.push(`${label}: ${written.length} paths, ${chars} chars of path data, outlines within ${worst.toFixed(4)} of exact (limit ${+tol.toPrecision(2)})${turns ? '' : ', A SHAPE TURNS THE WRONG WAY'}`);
    if (worst > tol) fail.push(`${label}: an outline strays ${worst.toFixed(4)}`);
    if (!turns) fail.push(`${label}: a shape turns the wrong way`);
  }
  // 2. pixels
  const [, , w, h] = box, limit = flipAt(colours);
  const d = await pixelDiff(read(text, px), exactSvg(items, box, px), px, { bg: GREY, height: (px * h) / w });
  lines.push(`${label}: ${d.differing ? `${d.differing} pixels differ by up to ${d.worstLuma} grey levels (worst at px ${d.at})` : 'every pixel identical'} at ${px} px (a flip is ${limit.toFixed(0)})`);
  if (d.worstLuma >= limit) fail.push(`${label}: a pixel flips`);
  return { lines, fail };
}

/** Run a drawing's own composition checks. */
export function checkComposition(checks = []) {
  const lines = [], fail = [];
  for (const c of checks) { lines.push(`${c.ok ? 'ok  ' : 'FAIL'} ${c.name}${c.detail ? `: ${c.detail}` : ''}`); if (!c.ok) fail.push(c.name); }
  return { lines, fail };
}

/** Write every target a drawing allows into `dir` and check each file. */
export async function writeAndCheck(f, name, dir, { px = 864, tol = null, about = [], see = [360, 64, 40] } = {}) {
  mkdirSync(dir, { recursive: true });
  const results = [];
  const put = (file, text) => { writeFileSync(join(dir, file), text); return text; };
  if (f.layers) {
    // an adaptive icon: three VectorDrawables, and the full-colour picture as one SVG
    const box = [0, 0, ADAPTIVE.canvas, ADAPTIVE.canvas];
    for (const [layer, items] of Object.entries(f.layers)) {
      if (!items.length) continue;
      const text = put(`ic_launcher_${layer}.xml`, vectorDrawable(items, { about }));
      results.push(await checkFile({ label: `ic_launcher_${layer}.xml`, text, items, box, read: readVectorDrawable, tol, px }));
    }
    const full = [...f.layers.background, ...f.layers.foreground];
    const text = put(`${name}.svg`, svgFile({ items: full, box }, { title: name, about }));
    results.push(await checkFile({ label: `${name}.svg`, text, items: full, box, read: readSvgFile, tol, px }));
    // what a launcher shows, from the written XML alone
    const of = (layer, tint) => (f.layers[layer].length ? vectorDrawableToSvg(vectorDrawable(f.layers[layer]), { tint }) : '');
    const row = [masked(of('background') + of('foreground'), { px: 360, mask: 'squircle' }), masked(of('background') + of('foreground'), { px: 360, mask: 'circle' })];
    if (f.layers.monochrome.length) row.push(masked(`<rect width="108" height="108" fill="#dfe3d0"/>` + of('monochrome', '#1b3a2b'), { px: 360 }), masked(`<rect width="108" height="108" fill="#2b2a33"/>` + of('monochrome', '#d8c7f0'), { px: 360, mask: 'circle' }));
    await png(`<!doctype html><html><body style="margin:0;background:#20242b;padding:12px;display:flex;gap:12px;width:${row.length * 372 - 12}px">${row.join('')}</body></html>`, join(dir, 'launcher.png'), { width: row.length * 372 + 12, height: 384 });
  } else {
    const box = boxOf(f), items = f.items;
    let text = put(`${name}.svg`, svgFile(f, { title: name, about }));
    results.push(await checkFile({ label: `${name}.svg`, text, items, box, read: readSvgFile, tol, px }));
    if (f.inks) {
      text = put(`${name}.inline.svg`, inlineSvg(f, { ...f.inks, id: name }));
      results.push(await checkFile({ label: `${name}.inline.svg`, text, items, box, read: (t, p) => readInline(t, p, f.inks), tol, px }));
    }
    text = put(`${name}.xml`, vectorDrawableOf(f, { dp: box[2], about }));
    results.push(await checkFile({ label: `${name}.xml`, text, items, box, read: readVectorDrawable, tol, px }));
    if (see.length) {
      const g = 16, w = see.reduce((a, b) => a + b + g, g), h = (Math.max(...see) * box[3]) / box[2] + 2 * g;
      await png(`<!doctype html><html><body style="margin:0;background:#9a968c;padding:${g}px;display:flex;gap:${g}px;align-items:flex-start;width:${w - 2 * g}px">${see.map(s => drawingSvg(f, s)).join('')}</body></html>`, join(dir, 'preview.png'), { width: w, height: Math.ceil(h) });
      results.push({ lines: [`preview.png: the drawing at ${see.join(', ')} px`], fail: [] });
    }
  }
  if (f.checks) results.push(checkComposition(f.checks()));
  return { lines: results.flatMap(r => r.lines), fail: results.flatMap(r => r.fail) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const args = process.argv.slice(2), raw = k => { const i = args.indexOf(`--${k}`); return i < 0 ? undefined : args.splice(i, 2)[1]; }, opt = k => { const r = raw(k); return r === undefined ? undefined : +r; };
  const px = opt('px') ?? 864, tol = opt('tol') ?? null, see = raw('see')?.split(',').filter(Boolean).map(Number);
  const [file, name, dir] = args;
  if (!dir) { console.error('usage: node check.mjs <module.mjs> <export> <out-dir> [--px 864] [--tol units] [--see 360,64,40]'); process.exit(2); }
  const x = (await import(pathToFileURL(resolve(file)).href))[name];
  if (x === undefined) { console.error(`${file} has no export "${name}"`); process.exit(2); }
  const got = typeof x === 'function' ? x() : x;
  const f = got.background && got.foreground ? { layers: got } : got; // bare layers are an icon
  const { lines, fail } = await writeAndCheck(f, name, dir, { px, tol, ...(see && { see }) });
  await done();
  for (const l of lines) console.log(l);
  console.log(fail.length ? `FAILED: ${fail.join('; ')}` : 'all checks passed');
  process.exitCode = fail.length ? 1 : 0;
}
