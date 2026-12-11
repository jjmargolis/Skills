// The cutsheet: every option on one page, each under a code that stays its name for good, drawn
// large and again at the size it will really be used.
//
//   node cutsheet.mjs <sheet.mjs> <out.png>
//
// <sheet.mjs> default-exports
//   { title, sub, groups: [{ title, sub, cols, ground, options: [{ code, name, note, big, small }] }] }
// where `big` is an <svg> string and `small` a list of them (scene.mjs: drawingSvg; targets/android.mjs: iconSvg).
// `ground` is a CSS background for the group's cells, when the options need to be judged on
// something other than paper (a wallpaper, a dark bar).
import { png, done } from './render.mjs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const INK = '#2A241C', MUTED = '#6B5F4C', PAGE = '#F4EFE6', PAPER = '#EAE2D0', LINE = '#A6926C';
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;');

export function cutsheetHtml({ title, sub = '', groups }) {
  const cell = (o, g) => `
    <div class="cell" style="${g.ground ? `background:${g.ground};border-color:transparent;color:#fff` : ''}">
      <div><span class="code">${esc(o.code)}</span> <span class="name">${esc(o.name ?? '')}</span></div>
      <div class="art">${o.big}</div>
      ${o.small?.length ? `<div class="small">actual size ${o.small.join(' ')}</div>` : ''}
      ${o.note ? `<div class="note">${esc(o.note)}</div>` : ''}
    </div>`;
  const group = g => `
    ${g.title ? `<h2>${esc(g.title)}</h2>` : ''}${g.sub ? `<div class="sub">${esc(g.sub)}</div>` : ''}
    <div class="grid" style="grid-template-columns:repeat(${g.cols ?? 3},1fr)">${g.options.map(o => cell(o, g)).join('')}</div>`;
  return `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:${PAGE};color:${INK};font:15px/1.4 Inter,'Liberation Sans',sans-serif;padding:36px 40px}
h1{font:700 34px Caladea,'Liberation Serif',serif;margin:0 0 4px}h2{font:700 24px Caladea,'Liberation Serif',serif;margin:34px 0 2px}
.sub{color:${MUTED};margin-bottom:14px}.grid{display:grid;gap:14px}
.cell{background:${PAPER};border:1px solid ${LINE};padding:10px 12px 14px;min-width:0}
.code{font:700 22px Caladea,'Liberation Serif',serif}.name{font-weight:600}
.art{display:flex;justify-content:center;align-items:center;line-height:0;padding:12px 0}.art svg{max-width:100%;height:auto}
.small{display:flex;align-items:center;gap:10px;font-size:12px;opacity:.75;line-height:0;white-space:nowrap}
.note{font-size:13px;margin-top:8px;opacity:.85}
</style></head><body><h1>${esc(title)}</h1><div class="sub">${esc(sub)}</div>${groups.map(group).join('')}</body></html>`;
}

/** Render a sheet to a PNG at 2x; the height follows the content. */
export async function cutsheet(sheet, file, { width = 1180 } = {}) {
  return png(cutsheetHtml(sheet), file, { width, scale: 2, bg: PAGE });
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [file, out] = process.argv.slice(2);
  if (!out) { console.error('usage: node cutsheet.mjs <sheet.mjs> <out.png>'); process.exit(2); }
  const sheet = (await import(pathToFileURL(resolve(file)).href)).default;
  const { width, height } = await cutsheet(sheet, out);
  await done();
  console.log(out, `${width} x ${height}`, sheet.groups.map(g => g.options.map(o => o.code).join(' ')).join(' | '));
}
