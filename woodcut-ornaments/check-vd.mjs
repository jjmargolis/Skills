// Write an icon's Android layers as VectorDrawable XML, then prove each file draws what the
// preview drew: the XML is read back, rendered under Android's defaults, and compared with the
// scene pixel for pixel.
//
//   node check-vd.mjs <module.mjs> <export> <out-dir>
//
// <export> is an icon {layers: {background, foreground, monochrome}} or a function returning
// one. Writes ic_launcher_<layer>.xml for every layer that has items, and from-xml.png, the
// launcher's view rebuilt from the XML alone. Exits 1 if any layer differs.
import { svgItems, MASKS } from './scene.mjs';
import { vectorDrawable, vectorDrawableToSvg } from './vd.mjs';
import { png, pixelDiff, done } from './render.mjs';
import { writeFileSync, mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PX = 864; // 8 px per dp
const svg = inner => `<svg xmlns="http://www.w3.org/2000/svg" width="${PX}" height="${PX}" viewBox="0 0 108 108">${inner}</svg>`;

export async function checkVectorDrawables(layers, dir) {
  mkdirSync(dir, { recursive: true });
  const back = {};
  let ok = true;
  for (const [layer, items] of Object.entries(layers)) {
    if (!items.length) { console.log(layer.padEnd(11), 'empty, not written'); continue; }
    const file = `${dir}/ic_launcher_${layer}.xml`, xml = vectorDrawable(items);
    writeFileSync(file, xml);
    back[layer] = readFileSync(file, 'utf8');
    const d = await pixelDiff(svg(svgItems(items)), svg(vectorDrawableToSvg(back[layer])), PX);
    const paths = (xml.match(/<path/g) ?? []).length, clips = (xml.match(/<clip-path/g) ?? []).length;
    console.log(layer.padEnd(11), `${xml.length} bytes, ${paths} paths, ${clips} clip paths:`,
      d.differing ? `DIFFERS in ${d.differing} pixels, worst channel delta ${d.worst}` : 'identical to the preview');
    if (d.differing) ok = false;
  }
  // the launcher's view, built from the XML alone
  const of = (layer, tint) => (back[layer] ? vectorDrawableToSvg(back[layer], { tint }) : '');
  const masked = (inner, mask, i) => `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="360" viewBox="18 18 72 72"><clipPath id="mk${i}">${MASKS[mask]}</clipPath><g clip-path="url(#mk${i})">${inner}</g></svg>`;
  const row = [masked(of('background') + of('foreground'), 'squircle', 0), masked(of('background') + of('foreground'), 'circle', 1)];
  if (back.monochrome) row.push(
    masked(`<rect width="108" height="108" fill="#dfe3d0"/>` + of('monochrome', '#1b3a2b'), 'squircle', 2),
    masked(`<rect width="108" height="108" fill="#2b2a33"/>` + of('monochrome', '#d8c7f0'), 'circle', 3));
  const width = row.length * 372 + 12;
  await png(`<!doctype html><html><body style="margin:0;background:#20242b;padding:12px;width:${width - 24}px;display:flex;gap:12px">${row.join('')}</body></html>`, `${dir}/from-xml.png`, { width, height: 384 });
  return ok;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [file, name, dir] = process.argv.slice(2);
  if (!dir) { console.error('usage: node check-vd.mjs <module.mjs> <export> <out-dir>'); process.exit(2); }
  const x = (await import(pathToFileURL(resolve(file)).href))[name];
  if (!x) { console.error(`${file} has no export "${name}"`); process.exit(2); }
  const ok = await checkVectorDrawables((typeof x === 'function' ? x() : x).layers, dir);
  await done();
  process.exit(ok ? 0 : 1);
}
