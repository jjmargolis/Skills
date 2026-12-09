// What a launcher shows, drawn from the written XML alone:
//   node preview-woodshed-icon.mjs <android res dir> <png file>
// Full colour under the Samsung and Pixel masks, the themed layer tinted light and dark, and
// the same four at launcher size.
import { vectorDrawableToSvg, MASKS } from '../../woodcut-ornaments/targets/android.mjs';
import { png, done } from '../../woodcut-ornaments/render.mjs';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
const [res, out] = process.argv.slice(2);
const layer = (name, tint) => vectorDrawableToSvg(readFileSync(join(res, `drawable/ic_launcher_${name}.xml`), 'utf8'), { tint });
let seq = 0;
const masked = (inner, mask, size) => { const id = `pm${++seq}`; return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="18 18 72 72"><clipPath id="${id}">${MASKS[mask]}</clipPath><g clip-path="url(#${id})">${inner}</g></svg>`; };
const full = layer('background') + layer('foreground');
const themed = (bg, fg) => `<rect width="108" height="108" fill="${bg}"/>` + layer('monochrome', fg);
const views = [
  ['Full colour, Samsung mask', full, 'squircle'],
  ['Full colour, Pixel mask', full, 'circle'],
  ['Themed, light', themed('#dfe3d0', '#1b3a2b'), 'squircle'],
  ['Themed, dark', themed('#2b2a33', '#d8c7f0'), 'circle'],
];
const big = 300, W = views.length * (big + 28) + 28;
const cell = ([label, inner, mask]) => `<div style="display:inline-block;width:${big}px;margin:0 14px;vertical-align:top;text-align:center">
  <div style="line-height:0;filter:drop-shadow(0 3px 7px rgba(0,0,0,.35))">${masked(inner, mask, big)}</div>
  <div style="font:500 14px/1.3 Inter,sans-serif;color:#e9e6f0;margin:12px 0 14px">${label}</div>
  <div style="line-height:0">${[96, 60, 44].map(s => `<span style="display:inline-block;margin:0 7px;vertical-align:bottom">${masked(inner, mask, s)}</span>`).join('')}</div></div>`;
const html = `<!doctype html><html><body style="margin:0;width:${W}px;background:linear-gradient(135deg,#27405c,#6a4468)"><div id="s" style="padding:28px 14px 26px">${views.map(cell).join('')}</div></body></html>`;
const { width, height } = await png(html, out, { width: W, scale: 2, bg: '#27405c' });
await done();
console.log(out, width, 'x', height);
