// Draws a model from two camera angles, for judging it beside photos: one from above, one from the street.
//
//   node cuts.mjs <model.js> <out folder> [--above yaw=20,pitch=34] [--street yaw=25,away=40,eye=1.7,tilt=0]
//
// Set --street to where the best photo was taken. Both also take zoom, right and up (shares of the picture).
// Writes <id>-above.jpg and <id>-street.jpg, 1600 x 1200. Needs Playwright.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { meshOf } from './modelkit.js';
import { load } from './model.mjs';
import { aerial, close, render, street } from './render.mjs';

const args = process.argv.slice(2);
const camera = (name, keys) => {
  const i = args.indexOf(`--${name}`); if (i < 0) return {};
  const set = Object.fromEntries(args.splice(i, 2)[1]?.split(',').map(p => { const [key, value] = p.split('='); return [key, Number(value)]; }) ?? []);
  for (const [key, value] of Object.entries(set)) if (!keys.includes(key) || !Number.isFinite(value)) throw new Error(`--${name} takes numbers for ${keys.join(', ')}`);
  const { right = 0, up = 0, ...rest } = set;
  return { ...rest, shift: [right, up] };
};

try {
  const above = camera('above', ['yaw', 'pitch', 'zoom', 'right', 'up']), ground = camera('street', ['yaw', 'away', 'eye', 'tilt', 'zoom', 'right', 'up']);
  const [file, out] = args;
  if (!out) { console.error('usage: node cuts.mjs <model.js> <out folder> [--above yaw=20,pitch=34] [--street yaw=25,away=40,eye=1.7,tilt=0]'); process.exit(2); }
  const m = await load(file), width = 1600, height = 1200;
  if (typeof m?.draw !== 'function') throw new Error(`${file}: has no draw(k, close)`);
  const mesh = meshOf(m, true);
  mkdirSync(out, { recursive: true });
  for (const [name, view] of [['above', aerial(mesh, width / height, above)], ['street', street(mesh, width / height, ground)]]) {
    const to = join(out, `${m.id}-${name}.jpg`);
    writeFileSync(to, await render({ width, height, background: '#EBE7DE', type: 'image/jpeg', scale: 2, tiles: [{ x: 0, y: 0, width, height, view, meshes: [mesh] }] }));
    console.log(to);
  }
} catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
await close();
