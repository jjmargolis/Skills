// A place as a relief model: ground, contour lines, sea, lakes, roads, buildings and one route, in WebGL 2.
// Reads what build.py writes. World units are metres from the middle of the box: x east, y up, z south.
//
//   const place = await loadPlace('./capri/');
//   const map = createRelief(canvas, place, { rise: 1.5 });      null without WebGL 2: show a plain picture instead
//   map.setRoute([[lng, lat], ...]);  map.progress = .4;         the share of the route drawn so far, 0 to 1
//   map.draw({ at: [x, z], span: 3000, turn: .5, pitch: .7 });   one frame
//   map.project(x, z)                                            [css x, css y, seen] for a pin at that spot
//
// The camera: `at` is the point looked at, `span` the metres across the view there, `turn` radians clockwise from
// north, `pitch` radians down from level, `fov` radians (small is close to a drawing without perspective).

const COLORS = {
  sea: '#0F2A36', shoal: '#1E5262', lake: '#3E93B8', ink: '#121513', wall: '#F2EDDE', roof: '#C7734F', flat: '#C9C6BD', road: '#C9A35A', route: '#3CC9B7', edge: '#0D1113',
  ground: [[0, '#548068'], [.2, '#64926E'], [.5, '#86A072'], [.75, '#B0AA7C'], [1, '#D6CCAC']],   // share of the place's own height range to color
};
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const ease = v => { v = clamp(v, 0, 1); return v * v * (3 - 2 * v); };

export async function loadPlace(base) {
  const place = await (await fetch(base + 'place.json')).json(), img = new Image();
  img.src = base + 'ground.png'; await img.decode();
  const [w, h] = place.grid, canvas = new OffscreenCanvas(w, h), g = canvas.getContext('2d', { willReadFrequently: true });
  g.drawImage(img, 0, 0);
  const px = g.getImageData(0, 0, w, h).data;
  place.heights = Float32Array.from({ length: w * h }, (_, i) => (px[i * 4] * 256 + px[i * 4 + 1]) * place.unit);
  return place;
}

// ---- 4x4 matrices, column-major ----
const times = (a, b) => { const o = new Float32Array(16); for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) for (let k = 0; k < 4; k++) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };
const shift = (x, y, z) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1];
const tilt = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const spin = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };
const lens = (fov, aspect, near, far) => { const t = 1 / Math.tan(fov / 2); return [t / aspect, 0, 0, 0, 0, t, 0, 0, 0, 0, (far + near) / (near - far), -1, 0, 0, 2 * far * near / (near - far), 0]; };

// ---- shaders ----
const GROUND_V = `#version 300 es
in vec3 p; in vec3 n; in vec3 c; uniform mat4 m; uniform vec2 size; out vec3 vn, vc; out vec2 uv; out float up;
void main() { vn = n; vc = c; uv = p.xz / size + .5; up = p.y; gl_Position = m * vec4(p, 1.); }`;
const GROUND_F = `#version 300 es
precision highp float;
in vec3 vn, vc; in vec2 uv; in float up; out vec4 o;
uniform sampler2D mask; uniform vec3 sun, sea, shoal, lake, ink; uniform float rise, step1;
float lines(float v, float wide) { float w = fwidth(v); return (1. - smoothstep(0., wide, abs(fract(v - .5) - .5) / w)) * (1. - smoothstep(.16, .34, w)); }
void main() {
  vec4 k = texture(mask, uv);                                       // r: land above .5 with shoals below it, g: lake
  float d = max(dot(normalize(vn), sun), 0.), m = up / rise;
  vec3 land = vc * (.5 + .75 * d) + vec3(.03, .05, .08) * (1. - d);  // the shaded side stays light: the lines carry the contrast
  land = mix(land, ink, max(lines(m / step1, 1.1) * .30, lines(m / step1 / 5., 1.7) * .55) * step(1., m));   // every fifth contour is heavier
  vec3 water = mix(sea, shoal, smoothstep(.10, .14, k.r) * .5 + smoothstep(.34, .38, k.r) * .5);             // two hard steps of shallow water
  float on = smoothstep(.72, .80, k.r);
  vec3 c = mix(water, land, on);
  c = mix(c, ink, (1. - smoothstep(.5, 1.6, abs(k.r - .76) / max(fwidth(k.r), 1e-4))) * .85);                // the coast, one line at every distance
  o = vec4(mix(c, lake, smoothstep(.45, .55, k.g)), 1.);
}`;
const TOWN_V = `#version 300 es
in vec4 p; in vec3 n; in vec4 c; in vec2 e; uniform mat4 m; uniform vec3 sun; uniform float grow; out vec3 vc; out vec2 uv;
void main() {                                                        // p.w: height above the building's own ground
  vc = c.rgb * (.80 + .34 * max(dot(n, sun), 0.)); uv = e; gl_Position = m * vec4(p.x, p.y + p.w * grow, p.z, 1.);
}`;
const TOWN_F = `#version 300 es
precision highp float; in vec3 vc; in vec2 uv; uniform vec3 ink; out vec4 o;
void main() {                                                        // edges one pixel wide, gone where a face is only a few pixels
  vec2 w = max(fwidth(uv), vec2(1e-5)), d = min(uv, 1. - uv) / w, big = smoothstep(vec2(4.), vec2(12.), 1. / w);
  float line = max((1. - smoothstep(.4, 1.4, d.x)) * big.x, (1. - smoothstep(.4, 1.4, d.y)) * big.y);
  o = vec4(mix(vc, ink, line * .6), 1.);
}`;
const LINE_V = `#version 300 es
in vec3 p; in vec2 side; in float along; uniform mat4 m; uniform float wide, near; out float v;
void main() { v = along; gl_Position = m * vec4(p.x + side.x * wide, p.y, p.z + side.y * wide, 1.); gl_Position.z -= near * gl_Position.w; }`;
const LINE_F = `#version 300 es
precision highp float; in float v; uniform vec4 color; uniform float upto; out vec4 o; void main() { if (v > upto) discard; o = color; }`;

/** Cut a simple outline (counterclockwise as [x, z] pairs seen with z up the page) into triangles, ear by ear. */
function ears(r) {
  const ix = r.map((_, i) => i), out = [], turn = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (ix.length > 3) {
    let cut = ix.findIndex((_, i) => {
      const a = r[ix.at(i - 1)], b = r[ix[i]], c = r[ix[(i + 1) % ix.length]];
      return turn(a, b, c) > 0 && !ix.some(k => { const p = r[k]; return p !== a && p !== b && p !== c && turn(a, b, p) >= 0 && turn(b, c, p) >= 0 && turn(c, a, p) >= 0; });
    });
    if (cut < 0) cut = 0;                                            // a self-crossing outline: cut anyway, the roof is a little wrong
    out.push([ix.at(cut - 1), ix[cut], ix[(cut + 1) % ix.length]]); ix.splice(cut, 1);
  }
  return [...out, ix];
}

export function createRelief(canvas, place, { colors = {}, sun = [-.6, .62, -.5], rise = 1, contour = 50, tall = 1, models = [] } = {}) {
  const gl = canvas.getContext('webgl2', { antialias: true, stencil: true }); if (!gl) return null;
  const C = { ...COLORS, ...colors }, [W, D] = place.size, [w, h] = place.grid, dx = W / (w - 1), dz = D / (h - 1), S = sun.map(v => v / Math.hypot(...sun));

  // ---- the mask: land and lakes from their outlines, so a shore stays sharp however coarse the heights are ----
  const MW = Math.min(4096, gl.getParameter(gl.MAX_TEXTURE_SIZE)), MH = Math.round(MW * D / W), sheet = new OffscreenCanvas(MW, MH), g = sheet.getContext('2d', { willReadFrequently: true });
  const shape = rings => { const p = new Path2D(); for (const r of rings) { for (let i = 0; i < r.length; i += 2) i ? p.lineTo(r[i], r[i + 1]) : p.moveTo(r[i], r[i + 1]); p.closePath(); } return p; };
  g.fillStyle = '#000'; g.fillRect(0, 0, MW, MH); g.setTransform(MW / W, 0, 0, MH / D, MW / 2, MH / 2); g.lineJoin = 'round';
  const land = place.land.map(shape), lakes = place.lakes.map(shape);
  for (const [color, wide] of [['#400000', .06], ['#800000', .026]]) { g.strokeStyle = color; g.lineWidth = Math.min(W, D) * wide; for (const p of land) g.stroke(p); }
  g.fillStyle = '#F00'; for (const p of land) g.fill(p, 'evenodd');
  g.fillStyle = '#FF0'; for (const p of lakes) g.fill(p, 'evenodd');
  const md = g.getImageData(0, 0, MW, MH).data, maskAt = (x, z, k) => md[(clamp(Math.round((z / D + .5) * MH), 0, MH - 1) * MW + clamp(Math.round((x / W + .5) * MW), 0, MW - 1)) * 4 + k];

  // ---- the ground ----
  const X = i => -W / 2 + i * dx, Z = j => -D / 2 + j * dz, H = new Float32Array(w * h);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    let on = 0; for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) on += maskAt(X(i) + a * dx / 3, Z(j) + b * dz / 3, 0) > 200;
    H[j * w + i] = place.heights[j * w + i] * rise * ease(on / 25);  // the share of land round the point: a cliff falls to the sea evenly, not in teeth
  }
  for (let n = 0; n < 3; n++) {                                      // a lake lies flat: its cells sink to the lowest height beside them
    const was = H.slice();
    for (let j = 1; j < h - 1; j++) for (let i = 1; i < w - 1; i++) if (maskAt(X(i), Z(j), 1) > 100) for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) H[j * w + i] = Math.min(H[j * w + i], was[(j + b) * w + i + a]);
  }
  const at = (i, j) => H[clamp(j, 0, h - 1) * w + clamp(i, 0, w - 1)], top = H.reduce((a, b) => Math.max(a, b), 1);
  const heightAt = (x, z) => { const u = (x + W / 2) / dx, v = (z + D / 2) / dz, i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j; return (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) + (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b; };
  const ramp = C.ground.map(([t, c]) => [t, rgb(c)]), tint = t => { const i = Math.max(1, ramp.findIndex(r => r[0] >= t)), [a, ca] = ramp[i - 1], [b, cb] = ramp[i]; return mix(ca, cb, clamp((t - a) / (b - a), 0, 1)); };
  const pos = new Float32Array(w * h * 3), nor = new Float32Array(w * h * 3), col = new Float32Array(w * h * 3), idx = new Uint32Array((w - 1) * (h - 1) * 6);
  for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, nx = (at(i - 1, j) - at(i + 1, j)) / (2 * dx), nz = (at(i, j - 1) - at(i, j + 1)) / (2 * dz), l = Math.hypot(nx, 1, nz);
    pos.set([X(i), H[k], Z(j)], k * 3); nor.set([nx / l, 1 / l, nz / l], k * 3);
    // ridges are pressed darker, as a draughtsman would: where the ground bends down sharply on both sides
    const bend = (at(i - 1, j) + at(i + 1, j) + at(i, j - 1) + at(i, j + 1) - 4 * H[k]) / dx; col.set(mix(tint(H[k] / top), rgb(C.ink), clamp(-bend - .5, 0, 1) * .4), k * 3);
    if (i < w - 1 && j < h - 1) { idx.set([k, k + w, k + 1, k + 1, k + w, k + w + 1], q); q += 6; }
  }

  // ---- buildings and landmarks: walls and roofs, flat or sloping in from the eaves ----
  const town = { p: [], n: [], c: [], e: [] }, wall = rgb(C.wall), roof = rgb(C.roof), flat = rgb(C.flat);
  // corners [x, z, metres above y0], counterclockwise from outside
  const face = (pts, y0, color, edges = true) => {
    const [a, b, c] = pts, u = [b[0] - a[0], (b[2] - a[2]) * rise, b[1] - a[1]], v = [c[0] - a[0], (c[2] - a[2]) * rise, c[1] - a[1]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    const uv = !edges ? pts.map(() => [.5, .5]) : pts.length === 4 ? [[0, 0], [1, 0], [1, 1], [0, 1]] : [[0, 0], [1, 0], [.5, 1]];
    for (const i of pts.length === 4 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { const q = pts[i]; town.p.push(q[0], y0, q[1], q[2] * rise * tall); town.n.push(n[0] / l, n[1] / l, n[2] / l); town.c.push(...color, 1); town.e.push(...uv[i]); }
  };
  const area = r => r.reduce((s, a, i) => { const b = r[(i + 1) % r.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;
  const inward = (r, t) => r.map((b, i) => { const a = r.at(i - 1), c = r[(i + 1) % r.length], l1 = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, l2 = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1, n1 = [(a[1] - b[1]) / l1, (b[0] - a[0]) / l1], n2 = [(b[1] - c[1]) / l2, (c[0] - b[0]) / l2], k = Math.max(.4, 1 + n1[0] * n2[0] + n1[1] * n2[1]); return [b[0] + (n1[0] + n2[0]) / k * t, b[1] + (n1[1] + n2[1]) / k * t]; });
  function raise(ring, eaves, { slope = 0, foot = 0, base }) {
    const r = area(ring) > 0 ? ring : ring.slice().reverse(), n = r.length, cap = slope ? roof : flat;
    for (let i = 0; i < n; i++) { const a = r[i], b = r[(i + 1) % n]; face([[...b, -foot], [...a, -foot], [...a, eaves], [...b, eaves]], base, wall); }
    let up = r, high = eaves;
    if (slope) {
      let t = Math.sqrt(area(r)) * .3; const fits = q => area(q) > 0 && q.every((p, i) => { const c = q[(i + 1) % n], a = r[i], b = r[(i + 1) % n]; return (c[0] - p[0]) * (b[0] - a[0]) + (c[1] - p[1]) * (b[1] - a[1]) > 0; });
      while (t > .4 && !fits(inward(r, t))) t *= .7;
      if (t > .4) { up = inward(r, t); high = eaves + t * slope; for (let i = 0; i < n; i++) { const j = (i + 1) % n; face([[...r[j], eaves], [...r[i], eaves], [...up[i], high], [...up[j], high]], base, cap); } }
    }
    for (const t of ears(up)) face(t.map(i => [...up[i], high]).reverse(), base, cap, false);
  }
  // models from landmark-models: { model, mesh: meshOf(model, false) }. Each replaces the mapped buildings its `clears` names.
  const placed = models.map(({ model, mesh: packed }) => { const [ox, oz] = metres(...model.at), a = (model.turn ?? 0) * Math.PI / 180; return { model, packed, ox, oz, c: Math.cos(a), s: Math.sin(a) }; });
  const inside = (ring, x, z) => ring.reduce((odd, [x1, z1], i) => { const [x2, z2] = ring[(i + 1) % ring.length]; return (z1 > z) !== (z2 > z) && x < (x2 - x1) * (z - z1) / (z2 - z1) + x1 ? !odd : odd; }, false);
  const cleared = (x, z) => placed.some(({ model: { clears = 0 }, ox, oz, c, s }) => { const e = x - ox, d = z - oz, u = e * c - d * s, v = e * s + d * c; return Array.isArray(clears) ? inside(clears, u, v) : Math.hypot(u, v) < clears; });
  for (const [dm, , level, ...c] of place.buildings) {
    const ring = []; for (let i = 0; i < c.length; i += 2) ring.push([c[i] / 10, c[i + 1] / 10]);
    const mid = ring.reduce((s, p) => [s[0] + p[0] / ring.length, s[1] + p[1] / ring.length], [0, 0]); if (cleared(...mid)) continue;
    const under = ring.map(p => heightAt(...p)), base = under.reduce((a, b) => a + b) / under.length;     // it stands on the mean of the ground, and its walls reach the lowest corner
    raise(ring, dm / 10, { base, foot: (base - Math.min(...under)) / rise + 1, slope: level ? 0 : .6 });
  }
  for (const { packed: { buf, count }, ox, oz, c, s } of placed) {
    const v = new DataView(buf), base = heightAt(ox, oz), turned = (x, z) => [x * c + z * s, z * c - x * s];
    for (let i = 0; i < count; i++) {                                // 20 bytes a corner: position, normal, color
      const f = e => v.getFloat32(i * 20 + e * 4, true), n = e => v.getInt8(i * 20 + 12 + e) / 127, [x, z] = turned(f(0), f(2)), [nx, nz] = turned(n(0), n(2));
      town.p.push(ox + x, base, oz + z, f(1) * rise * tall); town.n.push(nx, n(1), nz); town.c.push(...[0, 1, 2].map(e => v.getUint8(i * 20 + 16 + e) / 255), 1); town.e.push(.5, .5);
    }
  }

  // ---- lines laid on the ground: a point every half cell, so they follow the hills instead of cutting through them ----
  function ribbon(lines, lift) {
    const p = [], side = [], along = []; let run = 0;
    for (const line of lines) {
      const pts = [line[0]]; for (let i = 1; i < line.length; i++) { const a = line[i - 1], b = line[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (dx * .5)); for (let k = 1; k <= n; k++) pts.push(mix(a, b, k / n)); }
      let was = null; pts.forEach((q, i) => {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = [(a[1] - b[1]) / l / 2, (b[0] - a[0]) / l / 2]; if (i) run += Math.hypot(q[0] - a[0], q[1] - a[1]);
        const now = { p: [q[0], heightAt(...q) + lift, q[1]], s, run };
        if (was) for (const [v, k] of [[was, 1], [was, -1], [now, 1], [was, -1], [now, -1], [now, 1]]) { p.push(...v.p); side.push(v.s[0] * k, v.s[1] * k); along.push(v.run); }
        was = now;
      });
    }
    return { ...mesh(line, { p: [p, 3], side: [side, 2], along: [along, 1] }), length: run };
  }

  // ---- programs and buffers ----
  const program = (vs, fs) => { const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(p, s); } gl.linkProgram(p); return p; };
  const mesh = (prog, parts, index) => {
    const vao = gl.createVertexArray(), made = []; let n = 0; gl.bindVertexArray(vao);
    const fill = (kind, data) => { const b = gl.createBuffer(); made.push(b); gl.bindBuffer(kind, b); gl.bufferData(kind, data, gl.STATIC_DRAW); };
    for (const [name, [data, size]] of Object.entries(parts)) { const a = gl.getAttribLocation(prog, name); fill(gl.ARRAY_BUFFER, data instanceof Float32Array ? data : new Float32Array(data)); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, size, gl.FLOAT, false, 0, 0); n = data.length / size; }
    if (index) fill(gl.ELEMENT_ARRAY_BUFFER, index); gl.bindVertexArray(null);
    return { n: index ? index.length : n, draw() { gl.bindVertexArray(vao); index ? gl.drawElements(gl.TRIANGLES, index.length, gl.UNSIGNED_INT, 0) : gl.drawArrays(gl.TRIANGLES, 0, n); }, free() { made.forEach(b => gl.deleteBuffer(b)); gl.deleteVertexArray(vao); } };
  };
  const ground = program(GROUND_V, GROUND_F), houses = program(TOWN_V, TOWN_F), line = program(LINE_V, LINE_F);
  const groundMesh = mesh(ground, { p: [pos, 3], n: [nor, 3], c: [col, 3] }, idx), townMesh = mesh(houses, { p: [town.p, 4], n: [town.n, 3], c: [town.c, 4], e: [town.e, 2] });
  const roads = [0, 1, 2].map(k => ribbon(place.roads.filter(r => r[0] === k).map(([, ...c]) => { const o = []; for (let i = 0; i < c.length; i += 2) o.push([c[i], c[i + 1]]); return o; }), 1));
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sheet); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const s of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, s, gl.CLAMP_TO_EDGE);
  const set = (p, all) => { gl.useProgram(p); for (const [k, v] of Object.entries(all)) { const u = gl.getUniformLocation(p, k); v.length === 16 ? gl.uniformMatrix4fv(u, false, v) : v.length ? gl['uniform' + v.length + 'fv'](u, v) : gl.uniform1f(u, v); } };

  function metres(lng, lat) { return [(lng - place.origin[0]) * place.metres[0], (place.origin[1] - lat) * place.metres[1]]; }
  let mvp = null, route = null;
  const map = {
    progress: 1, heightAt, metres, size: place.size, triangles: (groundMesh.n + townMesh.n) / 3,
    /** The route as [[lng, lat], ...], or null for none. */
    setRoute(points) { route?.free(); route = points && ribbon([points.map(p => metres(...p))], 3); },
    draw({ at: [x, z], span, turn = .5, pitch = .75, fov = .2 }) {
      const cw = canvas.clientWidth, ch = canvas.clientHeight, dpr = Math.min(devicePixelRatio, 2); if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) { canvas.width = Math.round(cw * dpr); canvas.height = Math.round(ch * dpr); }
      const aspect = cw / ch, far = span / 2 / aspect / Math.tan(fov / 2), unit = span / cw, reach = Math.hypot(W, D);   // unit: metres to a css px at the point looked at
      mvp = times(lens(fov, aspect, Math.max(far * .02, far - reach), far + reach), times(shift(0, 0, -far), times(tilt(pitch), times(spin(turn), shift(-x, -heightAt(x, z), -z)))));
      gl.viewport(0, 0, canvas.width, canvas.height); gl.clearColor(...rgb(place.sea ? C.sea : C.edge), 1); gl.clearStencil(0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT | gl.STENCIL_BUFFER_BIT);
      gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      set(ground, { m: mvp, size: [W, D], sun: S, sea: rgb(C.sea), shoal: rgb(C.shoal), lake: rgb(C.lake), ink: rgb(C.ink), rise, step1: contour }); groundMesh.draw();
      roads.forEach((r, k) => { const show = [1, ease((40 - unit) / 20), ease((9 - unit) / 4)][k]; if (!show || !r.n) return; gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); set(line, { m: mvp, wide: [2, 1.4, 1][k] * unit, near: 3e-4, upto: 1e12, color: [...rgb(C.road), show * [1, .8, .55][k]] }); r.draw(); gl.disable(gl.BLEND); });
      // The route marks its pixels, and buildings leave those alone: a hill can hide the route, a house never does.
      if (route) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.ALWAYS, 1, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.REPLACE); for (const [px, color, near] of [[7, C.edge, 6e-4], [4, C.route, 9e-4]]) { set(line, { m: mvp, wide: px * unit, near, upto: map.progress * route.length, color: [...rgb(color), 1] }); route.draw(); } gl.disable(gl.STENCIL_TEST); }
      const grow = ease((16 - unit) / 9);                            // houses rise out of the ground as the camera comes closer
      if (grow) { gl.enable(gl.STENCIL_TEST); gl.stencilFunc(gl.EQUAL, 0, 1); gl.stencilOp(gl.KEEP, gl.KEEP, gl.KEEP); set(houses, { m: mvp, sun: S, ink: rgb(C.ink), grow }); townMesh.draw(); gl.disable(gl.STENCIL_TEST); }
    },
    project(x, z, y = heightAt(x, z)) { const a = mvp, W_ = a[3] * x + a[7] * y + a[11] * z + a[15], X_ = (a[0] * x + a[4] * y + a[8] * z + a[12]) / W_, Y_ = (a[1] * x + a[5] * y + a[9] * z + a[13]) / W_; return [(X_ + 1) / 2 * canvas.clientWidth, (1 - Y_) / 2 * canvas.clientHeight, W_ > 0 && Math.abs(X_) < 1 && Math.abs(Y_) < 1]; },
    destroy() { gl.getExtension('WEBGL_lose_context')?.loseContext(); },
  };
  return map;
}
