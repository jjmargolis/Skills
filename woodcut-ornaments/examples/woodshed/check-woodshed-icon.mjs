// Check the written files against the geometry they were written from:
//   node check-woodshed-icon.mjs <android res dir> <svg file>
// 1. Outlines: the path data in each file is read back by an independent parser and must lie
//    within 0.02 dp of the exact outlines (sampled every 0.01), each shape turning the way it was drawn (the slot
//    is a hole only because it turns against the scroll).
// 2. Pixels: each layer is drawn at 8 px per dp from the XML and from the exact outlines as
//    fine polygons, over mid grey. Curves and polygons anti-alias a little differently, so the test is that
//    no pixel flips: no difference reaches half the ink-to-paper contrast.
// 3. Composition: neck on the centre line, scroll and pegs inside the safe circle, neck and
//    straight rays running off the canvas, rays clear of the figure.
import { woodshedIcon, layers, CENTRE, SAFE } from './woodshed-icon.mjs';
import { vectorDrawableToSvg } from '../../vd.mjs';
import { sample, segLength, segPoint } from '../../kit.mjs';
import { strayOf } from '../../pathcheck.mjs';
import { pixelDiff, done } from '../../render.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [res, svgFile] = process.argv.slice(2), px = 864;
const icon = woodshedIcon(), L = layers(icon);
const svg = inner => `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="0 0 108 108">${inner}</svg>`;
const poly = items => items.map(it => `<path fill="${it.fill}" d="${it.paths.map(p => 'M' + sample(p, 0.002).map(q => `${q.x},${q.y}`).join('L') + 'Z').join('')}"/>`).join('');
const xmlOf = layer => vectorDrawableToSvg(readFileSync(join(res, `drawable/ic_launcher_${layer}.xml`), 'utf8'));
const pixels = [];
for (const layer of ['background', 'foreground', 'monochrome']) pixels.push([`${layer}: XML vs exact outlines`, await pixelDiff(svg(xmlOf(layer)), svg(poly(L[layer])), px, { bg: '#808080' })]);
// the SVG file as a browser draws it, against background + foreground from the XML
const doc = readFileSync(svgFile, 'utf8').replace(/width="\d+" height="\d+"/, `width="${px}" height="${px}"`);
const svgVsXml = await pixelDiff(doc, svg(xmlOf('background') + xmlOf('foreground')), px, { bg: '#808080' });
await done();
const fail = [];
// 1. outlines
const STEP = 0.01; // dp between samples along an outline
const dense = paths => paths.map(p => p.segs.flatMap(s => {
  const n = Math.max(1, Math.ceil(segLength(s) / STEP));
  return Array.from({ length: n }, (_, k) => segPoint(s, k / n));
}));
const written = file => [...readFileSync(file, 'utf8').matchAll(/(?:android:pathData|\bd)="([^"]*)"/g)].map(m => m[1]);
const expect = {
  'drawable/ic_launcher_background.xml': [icon.ground, icon.rays],
  'drawable/ic_launcher_foreground.xml': [icon.figure],
  'drawable/ic_launcher_monochrome.xml': [icon.rays, icon.figure],
};
const outlines = (label, ds, parts) => {
  if (ds.length !== parts.length) { fail.push(`${label}: ${ds.length} paths, ${parts.length} expected`); return; }
  ds.forEach((d, k) => {
    const r = strayOf(d, dense(parts[k]), STEP);
    console.log(`${label} path ${k + 1}: ${r.subpaths} shapes, ${d.length} chars, strays ${r.worst.toFixed(4)} dp${r.turns ? '' : ', A SHAPE TURNS THE WRONG WAY'}`);
    if (r.worst > 0.02 || !r.turns) fail.push(`${label} path ${k + 1} is off its outline`);
  });
};
for (const [file, parts] of Object.entries(expect)) outlines(file, written(join(res, file)), parts);
outlines('svg', written(svgFile), [icon.ground, icon.rays, icon.figure]);
// 2. pixels
const INK_TO_PAPER = 143; // grey levels between #3A2358 and #D9BC8A
const say = (label, d) => console.log(label.padEnd(36), d.differing ? `${d.differing} pixels differ, worst ${d.worstLuma} of ${INK_TO_PAPER} grey levels` : 'identical');
for (const [label, d] of pixels) say(label, d);
say('SVG file vs background + foreground', svgVsXml);
if (pixels.some(([, d]) => d.worstLuma >= INK_TO_PAPER / 2)) fail.push('a pixel flips between the XML and the exact outlines');
if (svgVsXml.differing) fail.push('the SVG file and the XML layers draw different pictures');
// 3. composition
const f = icon.facts;
if (Math.abs(f.neckAxis - CENTRE.x) > 1e-9) fail.push('the neck is off the centre line');
if (f.reach > SAFE) fail.push(`scroll or pegs reach ${f.reach.toFixed(2)}, outside the safe circle`);
const bottom = Math.max(...icon.figure.flatMap(p => sample(p)).map(p => p.y));
if (bottom < 108) fail.push('the neck stops short of the canvas edge');
const figPts = icon.figure.slice(0, 10).flatMap(p => sample(p, 0.01)); // scroll, slot and pegs
let clear = Infinity;
for (const r of icon.rays) {
  const pts = sample(r, 0.01), straight = r.segs.some(s => s.k === 'L');
  if (straight && !pts.some(p => p.x < 0 || p.x > 108 || p.y < 0)) fail.push('a straight ray stops inside the canvas');
  for (const p of pts) for (const q of figPts) clear = Math.min(clear, Math.hypot(p.x - q.x, p.y - q.y));
}
if (clear < 1) fail.push('a ray comes within 1 dp of the figure');
console.log(`neck axis x = ${f.neckAxis.toFixed(2)}; scroll and pegs reach ${f.reach.toFixed(2)} of ${SAFE}; neck runs to y = ${bottom.toFixed(2)}; rays clear the figure by ${clear.toFixed(2)} dp`);
console.log(fail.length ? 'FAILED: ' + fail.join('; ') : 'all checks passed');
process.exitCode = fail.length ? 1 : 0;
