// Check the written files against the geometry they were written from:
//   node check-woodshed-icon.mjs <android res dir> <svg file>
// 1. Outlines and 2. pixels: prove.mjs, for every file (the slot is a hole only because it
//    turns against the scroll, which the outline check holds it to).
// 3. Composition: neck on the centre line, scroll and pegs inside the safe circle, neck and
//    straight rays running off the canvas, rays clear of the figure.
import { woodshedIcon, layers, CENTRE, SAFE } from './woodshed-icon.mjs';
import { readVectorDrawable } from '../../woodcut-ornaments/targets/android.mjs';
import { readSvgFile } from '../../woodcut-ornaments/targets/svg.mjs';
import { sample } from '../../woodcut-ornaments/kit.mjs';
import { proveFile } from '../../woodcut-ornaments/prove.mjs';
import { done } from '../../woodcut-ornaments/render.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [res, svgFile] = process.argv.slice(2);
const icon = woodshedIcon(), L = layers(icon), box = [0, 0, 108, 108];
const fail = [];
// 1 and 2: outlines and pixels, for every written file
for (const layer of ['background', 'foreground', 'monochrome']) {
  const file = `drawable/ic_launcher_${layer}.xml`;
  const r = await proveFile({ label: file, text: readFileSync(join(res, file), 'utf8'), items: L[layer], box, read: readVectorDrawable });
  r.lines.forEach(l => console.log(l)); fail.push(...r.fail);
}
{
  const r = await proveFile({ label: 'svg', text: readFileSync(svgFile, 'utf8'), items: [...L.background, ...L.foreground], box, read: readSvgFile });
  r.lines.forEach(l => console.log(l)); fail.push(...r.fail);
}
await done();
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
