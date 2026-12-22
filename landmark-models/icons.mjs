// Draws one small icon for every place that has a model, all on one sheet.
//
//   node icons.mjs <models folder> <sheet.webp> [--size 96]
//
// Writes the sheet (transparent) and, beside it, a .json: { size, across, places: { <place id>: n } }, where n counts left to
// right, then down. A model may name the part that makes the best icon, icon: { yaw, pitch, draw(k) }; otherwise the whole
// close version is drawn. Needs Playwright.
import { readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { meshOf } from './modelkit.js';
import { load } from './model.mjs';
import { aerial, close, render } from './render.mjs';

const ACROSS = 10, args = process.argv.slice(2), i = args.indexOf('--size'), size = i < 0 ? 96 : Number(args.splice(i, 2)[1]), [folder, out] = args;
if (!out || !(size > 0)) { console.error('usage: node icons.mjs <models folder> <sheet.webp> [--size 96]'); process.exit(2); }

// Of several models of one place: first the one made only as an icon, then one that names its best part, then the close-up scene.
const rank = m => m.iconFor ? 3 : m.icon ? 2 : m.level === 'close' ? 1 : 0;

try {
  const chosen = new Map();
  for (const file of readdirSync(folder, { recursive: true }).filter(f => f.endsWith('.js')).sort()) {
    const m = await load(join(folder, file));
    if (typeof m?.draw !== 'function') continue;      // a shared piece
    for (const place of m.iconFor ?? [m.place].filter(Boolean)) if (!chosen.has(place) || rank(m) > rank(chosen.get(place))) chosen.set(place, m);
  }
  const drawn = [...new Set(chosen.values())];
  if (!drawn.length) throw new Error(`no model in ${folder} names a place`);
  const tiles = drawn.map((m, n) => {
    const { draw = m.draw, yaw, pitch = 30 } = m.icon ?? {}, mesh = meshOf({ ...m, draw }, true);
    return { x: n % ACROSS * size, y: Math.floor(n / ACROSS) * size, width: size, height: size, view: aerial(mesh, 1, { yaw, pitch }), meshes: [mesh] };
  });
  const sheet = await render({ width: size * ACROSS, height: size * Math.ceil(drawn.length / ACROSS), type: 'image/webp', scale: 4, shadow: true, tiles });
  writeFileSync(out, sheet);
  const places = Object.fromEntries([...chosen].map(([place, m]) => [place, drawn.indexOf(m)]).sort());
  writeFileSync(out.slice(0, -extname(out).length) + '.json', JSON.stringify({ size, across: ACROSS, places }) + '\n');
  console.log(`${chosen.size} places, ${drawn.length} icons, ${Math.round(sheet.length / 1024)} KB`);
} catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
await close();
