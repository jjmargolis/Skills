// The model kit: a few shapes for building a place out of triangles, and the colour roles they are painted in.
// Runs unchanged in Node and in a browser.
//
// Units are metres at true size. x runs to the model's right, y up, z toward its front; the origin is on the ground.
// Exports: ROLES, kit() (the shapes), meshOf(model, close, colors) (a packed vertex buffer).

const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

// A model names a role and never a colour, so a new palette repaints every model.
export const ROLES = {
  stone: '#B79F78', stone2: '#8C7A5E', pinkstone: '#CBA699', redstone: '#7A3B33', chalk: '#E9E2D0', plaster: '#D8C3A0',
  brick: '#8E4A38', clay: '#A9674A', concrete: '#9A9C98', dark: '#2B2E33', black: '#16181A', white: '#F4F0E4',
  metal: '#AEB6BA', metal2: '#6F787D', gold: '#D9A441', bronze: '#7C6A45', copper: '#5E9C8B', copper2: '#9FC3B1',
  glass: '#7FA3B0', glass2: '#35525E', wood: '#7A5A38', wood2: '#A9814F', paving: '#6E6A62', paving2: '#8A8478',
  grass: '#6F8F55', leaf: '#4F8A4B', leaf2: '#3F6E45', blossom: '#8F7BC4', water: '#3E93B8',
  red: '#C0392B', orange: '#E2703A', yellow: '#F2C230', green: '#2D6B45', blue: '#1F4FA8', teal: '#1F7A8C', pink: '#D8417A',
  skin: '#A9714B', light: '#FFE9A8', flame: '#FF9A3D',
};

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = v => { const l = Math.hypot(...v); return v.map(q => q / l); };

// Twice the signed area of a [[x, z], ...] outline.
const area2 = ring => ring.reduce((sum, [x, z], i) => { const [u, w] = ring[(i + 1) % ring.length]; return sum + x * w - u * z; }, 0);

export function kit() {
  const positions = [], normals = [], roles = [];
  let point = v => v, direction = v => v;      // the current frame, set by place and lean

  // Draws fn inside a frame: turn is a rotation, move is applied after it.
  const within = (turn, move, fn) => {
    const p0 = point, d0 = direction;
    point = v => p0(move(turn(v)));
    direction = v => d0(turn(v));
    fn();
    point = p0; direction = d0;
  };

  // One triangle, corners counterclockwise as seen from outside. Optional corner normals shade it as part of a curve.
  const tri = (a, b, c, role, na, nb, nc) => {
    if (!(role in ROLES)) throw new Error(`Unknown colour role "${role}"`);
    const [A, B, C] = [a, b, c].map(v => point(v));
    const n = cross(sub(B, A), sub(C, A));
    if (Math.hypot(...n) < 1e-9) return;
    const flat = unit(n);
    positions.push(...A, ...B, ...C);
    for (const own of [na, nb, nc]) normals.push(...(own ? direction(own) : flat));
    roles.push(role);
  };
  const quad = (a, b, c, d, role) => { tri(a, b, c, role); tri(a, c, d, role); };

  const k = {
    mesh: () => ({ positions, normals, roles }),
    tri, quad,

    // Everything drawn in fn is scaled, turned by deg about the y axis (90 swings the front to +x) and moved to (x, y, z).
    place(x, y, z, deg, fn, scale = 1) {
      const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
      within(v => [v[0] * c + v[2] * s, v[1], v[2] * c - v[0] * s], v => [v[0] * scale + x, v[1] * scale + y, v[2] * scale + z], fn);
    },

    // Tips what fn draws about the x axis.
    lean(deg, fn) {
      const c = Math.cos(deg * RAD), s = Math.sin(deg * RAD);
      within(v => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c], v => v, fn);
    },

    // Works on one wall of an outline: edge i runs from corner i to the next. In fn, x runs along the wall from its middle,
    // z points out of it, and the wall's width is passed in.
    wall(ring, i, fn) {
      const [ax, az] = ring[i], [bx, bz] = ring[(i + 1) % ring.length], out = area2(ring) > 0 ? 1 : -1;
      const dx = bx - ax, dz = bz - az;
      k.place((ax + bx) / 2, 0, (az + bz) / 2, Math.atan2(dz * out, -dx * out) / RAD, () => fn(Math.hypot(dx, dz)));
    },

    // A box standing on y, centred on x and z. taper scales its top.
    box(x, y, z, w, h, d, role, taper = 1) {
      const corners = (yy, t) => [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([sx, sz]) => [x + sx * w / 2 * t, yy, z + sz * d / 2 * t]);
      const lo = corners(y, 1), hi = corners(y + h, taper);
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(lo[i], lo[j], hi[j], hi[i], role); }
      quad(...hi, role);
      quad(...lo.slice().reverse(), role);
    },

    // Any simple outline [[x, z], ...] raised from y by h: walls and a lid. taper shrinks the lid toward the middle.
    prism(ring, y, h, role, { top = role, taper = 1 } = {}) {
      const r = area2(ring) > 0 ? ring : ring.slice().reverse(), n = r.length;
      const cx = r.reduce((s, q) => s + q[0], 0) / n, cz = r.reduce((s, q) => s + q[1], 0) / n;
      const lo = r.map(([x, z]) => [x, y, z]), hi = r.map(([x, z]) => [cx + (x - cx) * taper, y + h, cz + (z - cz) * taper]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; quad(lo[j], lo[i], hi[i], hi[j], role); }

      // The lid: cut off one ear at a time.
      const side = (a, b, c) => (hi[b][0] - hi[a][0]) * (hi[c][2] - hi[a][2]) - (hi[b][2] - hi[a][2]) * (hi[c][0] - hi[a][0]);
      const left = hi.map((_, i) => i);
      const isEar = i => {
        const L = left.length, a = left[(i + L - 1) % L], b = left[i], c = left[(i + 1) % L];
        if (L === 3) return true;
        return side(a, b, c) > 0 && !left.some(e => e !== a && e !== b && e !== c && side(a, b, e) >= 0 && side(b, c, e) >= 0 && side(c, a, e) >= 0);
      };
      while (left.length > 2) {
        const i = left.findIndex((_, q) => isEar(q));
        if (i < 0) throw new Error('prism: the outline crosses itself or repeats a corner');
        const L = left.length;
        tri(hi[left[(i + L - 1) % L]], hi[left[(i + 1) % L]], hi[left[i]], top);
        left.splice(i, 1);
      }
    },

    // A profile [[radius, height, role?], ...] spun round the y axis. A list of roles alternates round it.
    // smooth shades it as one surface; sx and sz squash it into an oval.
    spin(x, y, z, profile, role, { sides = 20, smooth = true, sx = 1, sz = 1 } = {}) {
      for (let i = 0; i < profile.length - 1; i++) {
        const [r0, y0, own] = profile[i], [r1, y1] = profile[i + 1], paint = [own || role].flat();
        const rise = y1 - y0, inset = r0 - r1, l = Math.hypot(rise, inset) || 1;
        const at = (r, yy, t) => [x + Math.cos(t) * r * sx, y + yy, z + Math.sin(t) * r * sz];
        const normal = t => smooth ? [Math.cos(t) * rise / l, inset / l, Math.sin(t) * rise / l] : undefined;
        for (let s = 0; s < sides; s++) {
          const a = s / sides * TAU, b = (s + 1) / sides * TAU, tint = paint[s % paint.length];
          if (r1 > 1e-6) tri(at(r0, y0, a), at(r1, y1, a), at(r1, y1, b), tint, normal(a), normal(a), normal(b));
          if (r0 > 1e-6) tri(at(r0, y0, a), at(r1, y1, b), at(r0, y0, b), tint, normal(a), normal(b), normal(b));
        }
      }
    },

    // A dome r wide and h high. ribs names a second role that alternates round it.
    dome(x, y, z, r, h, role, { sides = 16, steps = 5, ribs } = {}) {
      const profile = Array.from({ length: steps + 1 }, (_, i) => [Math.cos(i / steps * TAU / 4) * r, Math.sin(i / steps * TAU / 4) * h]);
      k.spin(x, y, z, profile, ribs ? [role, ribs] : role, { sides });
    },

    // A ball centred on (x, y, z). sy stretches its height.
    ball(x, y, z, r, role, { sy = 1, ...o } = {}) {
      k.spin(x, y, z, Array.from({ length: 9 }, (_, i) => [Math.sin(i / 8 * Math.PI) * r, -Math.cos(i / 8 * Math.PI) * r * sy]), role, o);
    },

    // An upright cylinder standing on y.
    rod(x, y, z, r, h, role, o) { k.spin(x, y, z, [[0, 0], [r, 0], [r, h], [0, h]], role, { sides: 10, smooth: false, ...o }); },

    // A six-sided bar from a to b.
    bar(a, b, r, role) {
      const along = unit(sub(b, a)), u = unit(cross(along, Math.abs(along[1]) > .9 ? [1, 0, 0] : [0, 1, 0])), v = cross(along, u);
      const at = (o, i) => o.map((q, e) => q + r * (u[e] * Math.cos(i / 6 * TAU) + v[e] * Math.sin(i / 6 * TAU)));
      for (let i = 0; i < 6; i++) quad(at(a, i), at(a, i + 1), at(b, i + 1), at(b, i), role);
    },

    // Flat openings on a wall that faces +z at depth z: one every `every` metres across w, each ow wide and oh high, arched or square.
    openings(x, y, z, w, every, ow, oh, role = 'dark', arch = true) {
      const n = Math.floor(w / every), e = z + .05;
      for (let i = 0; i < n; i++) {
        const c = x + (i - (n - 1) / 2) * every, l = c - ow / 2, r = c + ow / 2;
        quad([l, y, e], [r, y, e], [r, y + oh, e], [l, y + oh, e], role);
        const rim = q => [c + Math.cos(q / 6 * Math.PI) * ow / 2, y + oh + Math.sin(q / 6 * Math.PI) * ow / 2, e];
        if (arch) for (let q = 0; q < 6; q++) tri([c, y + oh, e], rim(q), rim(q + 1), role);
      }
    },

    // Someone standing there, for scale: as simple as a chess pawn.
    person(x, z, shirt, deg = 0, tall = 1.68) {
      k.place(x, 0, z, deg, () => {
        for (const s of [-1, 1]) k.box(s * .1, 0, 0, .15, .8, .17, 'dark');
        k.spin(0, .78, 0, [[.19, 0], [.23, .35], [.2, .58], [.07, .66]], shirt, { sides: 10, sz: .7 });
        k.ball(0, 1.56, 0, .115, 'skin', { sides: 10, sy: 1.15 });
      }, tall / 1.68);
    },

    // A leafy plant about size metres tall: seven blades leaning outward.
    plant(x, y, z, size, role = 'leaf') {
      for (let i = 0; i < 7; i++) k.place(x, y, z, i / 7 * 360, () => {
        const tip = [0, 1.1 * size * (.8 + i * 37 % 5 / 10), .55 * size], l = [-.09 * size, 0, 0], r = [.09 * size, 0, 0];
        tri(l, r, tip, role);
        tri(r, l, tip, role);
      });
    },

    // A tree h metres tall: a trunk and two rough balls of leaves.
    tree(x, z, h, role = 'leaf2') {
      k.rod(x, 0, z, .13, h * .5, 'wood', { sides: 7 });
      k.ball(x, h * .68, z, h * .3, role, { sides: 9, smooth: false });
      k.ball(x + h * .16, h * .56, z + h * .1, h * .2, role, { sides: 8, smooth: false });
    },
  };
  return k;
}

// Runs a model's draw and packs it for a GPU, 20 bytes a corner: position as three floats, then normal (signed) and
// colour (unsigned) as three bytes each, every group padded to four.
export function meshOf(model, close, colors = ROLES) {
  const k = kit();
  model.draw(k, close);
  const { positions, normals, roles } = k.mesh(), count = positions.length / 3;
  const buf = new ArrayBuffer(count * 20), view = new DataView(buf), rgb = {};
  for (let i = 0; i < count; i++) {
    const role = roles[Math.floor(i / 3)], paint = rgb[role] ??= [1, 3, 5].map(s => parseInt((colors[role] ?? ROLES[role]).slice(s, s + 2), 16));
    for (let e = 0; e < 3; e++) {
      view.setFloat32(i * 20 + e * 4, positions[i * 3 + e], true);
      view.setInt8(i * 20 + 12 + e, Math.round(normals[i * 3 + e] * 127));
      view.setUint8(i * 20 + 16 + e, paint[e]);
    }
  }
  return { buf, count };
}
