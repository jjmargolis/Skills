// Draws packed meshes to a picture in headless Chromium. Used by model.mjs, cuts.mjs and icons.mjs.
//
//   aerial(mesh, aspect, { yaw, pitch, zoom, shift })        from above, flat (no perspective), as a tilted map shows it
//   street(mesh, aspect, { yaw, away, eye, tilt, zoom, shift }) from the ground, in perspective
//   render({ width, height, background, type, scale, tiles }) -> Buffer
//
// yaw: 0 looks at the front, 90 stands on the model's right (+x), 180 behind it. Angles are degrees, distances metres.
// Both cameras frame the model by themselves; zoom and shift ([right, up], as shares of the picture) adjust that.
import { createRequire } from 'node:module';

const RAD = Math.PI / 180, NEAR = .3, FILL = .92;

const corners = mesh => { const f = new Float32Array(mesh.buf), out = []; for (let i = 0; i < f.length; i += 5) out.push([f[i], f[i + 1], f[i + 2]]); return out; };
const dot = (row, v) => row[0] * v[0] + row[1] * v[1] + row[2] * v[2] + row[3];

// The camera's right, up and back axes, for a camera at yaw round the model and pitch above level.
function axes(yaw, pitch) {
  const c = Math.cos(yaw * RAD), s = Math.sin(yaw * RAD), q = Math.cos(pitch * RAD), e = Math.sin(pitch * RAD);
  return [[c, 0, -s], [-e * s, q, -e * c], [q * s, e, q * c]];
}

// Fits the model's outline into the picture and returns what a tile needs: a clip matrix and the camera's axes for the light.
function frame(points, basis, rows, w, z, aspect, zoom, [right, up]) {
  const lo = [1e9, 1e9], hi = [-1e9, -1e9];
  for (const p of points) {
    const depth = dot(w, p); if (depth < NEAR) continue;
    for (const i of [0, 1]) { const v = dot(rows[i], p) / depth; lo[i] = Math.min(lo[i], v); hi[i] = Math.max(hi[i], v); }
  }
  if (lo[0] > hi[0]) throw new Error('the camera sees nothing: move it further away');
  const size = Math.min(2 * FILL * aspect / (hi[0] - lo[0]), 2 * FILL / (hi[1] - lo[1])) * zoom, scale = [size / aspect, size];
  const clip = [0, 1].map(i => rows[i].map((v, e) => scale[i] * (v - (lo[i] + hi[i]) / 2 * w[e]) + 2 * [right, up][i] * w[e]));
  const m = [...clip, z, w];
  return { matrix: [0, 1, 2, 3].flatMap(col => m.map(row => row[col])), axes: [0, 1, 2].flatMap(col => basis.map(row => row[col])) };
}

export function aerial(mesh, aspect, { yaw = 20, pitch = 34, zoom = 1, shift = [0, 0] } = {}) {
  const points = corners(mesh), basis = axes(yaw, pitch), rows = basis.map(r => [...r, 0]);
  const far = 40 * Math.max(...points.map(p => Math.hypot(...p)));      // room for surroundings far wider than the model
  return frame(points, basis, rows, [0, 0, 0, 1], rows[2].map(v => -v / far), aspect, zoom, shift);
}

export function street(mesh, aspect, { yaw = 25, away, eye = 1.7, tilt = 0, zoom = 1, shift = [0, 0] } = {}) {
  const points = corners(mesh), reach = Math.max(...points.map(p => Math.hypot(p[0], p[2]))), tall = Math.max(...points.map(p => p[1]));
  const d = away ?? Math.max(reach * 1.9, tall * 1.4), basis = axes(yaw, -tilt), at = [Math.sin(yaw * RAD) * d, eye, Math.cos(yaw * RAD) * d];
  const rows = basis.map(r => [...r, -(r[0] * at[0] + r[1] * at[1] + r[2] * at[2])]), w = rows[2].map(v => -v), far = d * 20;
  const z = w.map((v, e) => (far + NEAR) / (far - NEAR) * v - (e === 3 ? 2 * far * NEAR / (far - NEAR) : 0));
  return frame(points, basis, rows, w, z, aspect, zoom, shift);
}

let browser, page;

async function open() {
  if (page) return page;
  let chromium;
  try { ({ chromium } = createRequire(import.meta.url)('playwright')); }
  catch { throw new Error('drawing needs Playwright and its Chromium: npm install playwright && npx playwright install chromium'); }
  browser = await chromium.launch();
  page = await browser.newPage();
  await page.setContent('<!doctype html>');
  await page.evaluate(setUp);
  return page;
}

export async function close() { await browser?.close(); browser = page = undefined; }

// tiles: [{ x, y, width, height, view, meshes }]. scale draws each tile that many times larger and shrinks it, for small sizes.
export async function render({ width, height, background = null, type = 'image/png', scale = 1, shadow = false, tiles }) {
  const packed = tiles.map(t => ({ ...t, meshes: t.meshes.map(m => Buffer.from(m.buf).toString('base64')) }));
  const url = await (await open()).evaluate(job => paint(job), { width, height, background, type, scale, shadow, tiles: packed });
  return Buffer.from(url.split(',')[1], 'base64');
}

// Runs in the page.
function setUp() {
  const canvas = document.createElement('canvas'), gl = canvas.getContext('webgl', { antialias: true, preserveDrawingBuffer: true });
  const program = gl.createProgram();
  const shader = (type, source) => { const s = gl.createShader(type); gl.shaderSource(s, source); gl.compileShader(s); gl.attachShader(program, s); };
  shader(gl.VERTEX_SHADER, `attribute vec3 position, normal, color; uniform mat4 clip; uniform mat3 axes; varying vec3 n, c;
    void main() { n = axes * normal; c = color; gl_Position = clip * vec4(position, 1.); }`);
  // One light over the camera's left shoulder, so every view is lit alike.
  shader(gl.FRAGMENT_SHADER, `precision highp float; varying vec3 n, c;
    void main() { vec3 m = normalize(n); gl_FragColor = vec4(c * (.5 + .1 * m.y + .6 * max(dot(m, normalize(vec3(-.55, .62, .56))), 0.)), 1.); }`);
  gl.linkProgram(program); gl.useProgram(program); gl.enable(gl.DEPTH_TEST);

  window.paint = ({ width, height, background, type, scale, shadow, tiles }) => {
    const sheet = Object.assign(document.createElement('canvas'), { width, height }), g = sheet.getContext('2d');
    g.imageSmoothingQuality = 'high';
    if (background) { g.fillStyle = background; g.fillRect(0, 0, width, height); }
    if (shadow) { g.shadowColor = 'rgba(8,11,13,.9)'; g.shadowBlur = 3; }      // an edge, so a pale icon reads on a pale ground
    for (const t of tiles) {
      canvas.width = t.width * scale; canvas.height = t.height * scale;
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(gl.getUniformLocation(program, 'clip'), false, t.view.matrix);
      gl.uniformMatrix3fv(gl.getUniformLocation(program, 'axes'), false, t.view.axes);
      for (const mesh of t.meshes) {
        const bytes = Uint8Array.from(atob(mesh), c => c.charCodeAt(0)), buffer = gl.createBuffer();
        gl.bindBuffer(gl.ARRAY_BUFFER, buffer); gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.STATIC_DRAW);
        for (const [name, kind, scaled, at] of [['position', gl.FLOAT, false, 0], ['normal', gl.BYTE, true, 12], ['color', gl.UNSIGNED_BYTE, true, 16]]) {
          const slot = gl.getAttribLocation(program, name);
          gl.enableVertexAttribArray(slot); gl.vertexAttribPointer(slot, 3, kind, scaled, 20, at);
        }
        gl.drawArrays(gl.TRIANGLES, 0, bytes.length / 20); gl.deleteBuffer(buffer);
      }
      g.drawImage(canvas, t.x, t.y, t.width, t.height);
    }
    return sheet.toDataURL(type, .92);
  };
}
