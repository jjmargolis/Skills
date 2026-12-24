// Checks a model file and draws it from four sides.
//
//   node model.mjs <id>.js [more.js ...] [--png out.png] [--near surroundings.json]
//
// --png takes one model and draws: from above, the front from the street, the back from above, and the far version.
// --near stands the real buildings round it as grey blocks in the last picture, and reports what `clears` removes.
// The check needs nothing installed; drawing needs Playwright. Exits 1 if a model needs fixing.
import { existsSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { basename, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { meshOf } from './modelkit.js';
import { aerial, close as closeBrowser, render, street } from './render.mjs';

export const LIMITS = { street: { far: 2500, close: 12000 }, close: { close: 9000 }, bytes: 24000 };
const METRES = 111320;      // a degree of latitude

// Errors name the file, because the ones Node gives for a syntax slip or bad JSON do not.
const named = (file, e) => new Error(`${file}: ${e.code === 'ENOENT' || e.code === 'ERR_MODULE_NOT_FOUND' && !existsSync(file) ? 'no such file' : e.message}`);
export const load = async file => { try { return (await import(pathToFileURL(resolve(file)).href)).default; } catch (e) { throw named(file, e); } };

function readNear(file) {
  let near;
  try { near = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw named(file, e); }
  if (!Array.isArray(near.at) || !Array.isArray(near.buildings)) throw new Error(`${file}: needs at: [longitude, latitude] and a list of buildings`);
  return near;
}

function bounds(mesh) {
  const f = new Float32Array(mesh.buf), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
  for (let i = 0; i < f.length; i += 5) for (let e = 0; e < 3; e++) { lo[e] = Math.min(lo[e], f[i + e]); hi[e] = Math.max(hi[e], f[i + e]); }
  return { lo, hi };
}

export async function check(file) {
  const m = await load(file), wrong = [], sizes = [], need = (ok, say) => { if (!ok) wrong.push(say); };
  if (typeof m?.draw !== 'function') return { m, wrong: ['has no draw(k, close)'], sizes };
  need(/^[a-z0-9-]+$/.test(m.id ?? '') && basename(file) === `${m.id}.js`, 'id must be lowercase words joined by hyphens, and match the file name');
  need(Array.isArray(m.at) && Math.abs(m.at[0]) <= 180 && Math.abs(m.at[1]) <= 90, 'at must be [longitude, latitude]');
  need(Number.isFinite(m.turn), 'turn must be a number of degrees');
  need(m.reach > 0, 'reach must be metres from the origin to the farthest corner');
  need(m.level !== 'street' || typeof m.clears === 'number' || Array.isArray(m.clears), 'a street model must say what it clears');
  need(statSync(file).size <= LIMITS.bytes, `the file is over ${LIMITS.bytes} bytes`);
  if (!(m.level in LIMITS) || m.level === 'bytes') return { m, wrong: [...wrong, "level must be 'street' or 'close'"], sizes };

  for (const near of m.level === 'street' ? [false, true] : [true]) {
    const name = near ? 'close' : 'far', most = LIMITS[m.level][name], mesh = meshOf(m, near), triangles = mesh.count / 3;
    if (!triangles) { wrong.push(`the ${name} version draws nothing`); continue; }
    if (new Float32Array(mesh.buf).some((v, i) => i % 5 < 3 && !Number.isFinite(v))) { wrong.push(`the ${name} version has corners that are not numbers`); continue; }
    const { lo, hi } = bounds(mesh);
    need(triangles <= most, `the ${name} version has ${triangles} triangles; the limit is ${most}`);
    need(lo[1] > -8, `the ${name} version reaches ${lo[1].toFixed(1)} m below the ground`);
    need(Math.max(-lo[0], hi[0], -lo[2], hi[2]) <= m.reach * 1.1 + 1, `the ${name} version is wider than its reach of ${m.reach} m`);
    sizes.push(`${name.padEnd(5)} ${triangles} triangles, ${(hi[0] - lo[0]).toFixed(1)} x ${(hi[2] - lo[2]).toFixed(1)} m, ${hi[1].toFixed(1)} m high`);
  }
  return { m, wrong, sizes };
}

const inside = (ring, [x, z]) => ring.reduce((hit, [ax, az], i) => {
  const [bx, bz] = ring.at(i - 1);
  return az > z !== bz > z && x < (bx - ax) * (z - az) / (bz - az) + ax ? !hit : hit;
}, false);

// The buildings round a model, moved into its own frame and split into those it clears and those left standing.
export function surroundings(m, near) {
  const east = (m.at[0] - near.at[0]) * METRES * Math.cos(m.at[1] * Math.PI / 180), south = (near.at[1] - m.at[1]) * METRES;
  const c = Math.cos(m.turn * Math.PI / 180), s = Math.sin(m.turn * Math.PI / 180), cleared = [], standing = [];
  for (const b of near.buildings) {
    const ring = b.ring.map(([x, z]) => [(x - east) * c - (z - south) * s, (z - south) * c + (x - east) * s]);
    const middle = [0, 1].map(e => ring.reduce((sum, q) => sum + q[e], 0) / ring.length);
    (Array.isArray(m.clears) ? inside(m.clears, middle) : Math.hypot(...middle) < (m.clears ?? 0)) ? cleared.push({ ...b, ring }) : standing.push({ ...b, ring });
  }
  return { cleared, standing };
}

async function preview(m, png, standing) {
  const full = meshOf(m, true), far = m.level === 'street' ? meshOf(m, false) : full, width = 640, height = 480, aspect = width / height;
  const around = standing?.length ? [meshOf({ draw: k => standing.forEach(b => k.prism(b.ring, b.foot, b.top - b.foot, 'concrete')) }, true)] : [];
  const tiles = [
    { view: aerial(full, aspect), meshes: [full] },
    { view: street(full, aspect, { yaw: 0 }), meshes: [full] },
    { view: aerial(full, aspect, { yaw: 200 }), meshes: [full] },
    { view: aerial(far, aspect, { zoom: around.length ? .5 : 1 }), meshes: [far, ...around] },
  ].map((t, i) => ({ ...t, x: i % 2 * width, y: Math.floor(i / 2) * height, width, height }));
  writeFileSync(png, await render({ width: width * 2, height: height * 2, background: '#EBE7DE', scale: 2, tiles }));
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const files = process.argv.slice(2), option = name => { const i = files.indexOf(name); return i < 0 ? null : files.splice(i, 2)[1]; };
  const png = option('--png'), nearFile = option('--near');
  if (!files.length || png === undefined || nearFile === undefined || ((png || nearFile) && files.length > 1)) { console.error('usage: node model.mjs <model.js> [more.js ...] | <model.js> [--png out.png] [--near surroundings.json]'); process.exit(2); }
  try {
    const near = nearFile && readNear(nearFile);
    for (const file of files) {
      const { m, wrong, sizes } = await check(file).catch(e => ({ wrong: [e.message], sizes: [] }));      // one broken file leaves the rest checked
      console.log([`${wrong.length ? 'FIX' : 'ok '} ${file}`, ...sizes.map(s => `    ${s}`), ...wrong.map(w => `    ! ${w}`)].join('\n'));
      if (wrong.length) { process.exitCode = 1; continue; }
      const around = near && surroundings(m, near);
      if (around) console.log(`    mapped buildings: clears ${around.cleared.length}${around.cleared.length ? `, up to ${Math.max(...around.cleared.map(b => b.top))} m high` : ''}; keeps ${around.standing.length}`);
      if (png) { await preview(m, png, around?.standing); console.log(`    drew ${png}`); }
    }
  } catch (e) { console.error(`error: ${e.message}`); process.exitCode = 1; }
  await closeBrowser();
}
