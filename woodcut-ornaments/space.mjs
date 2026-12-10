// space: a subject modelled in 3D, in real units, drawn as a photo sees it.
//
// Build the subject from its real dimensions as 3D points and curves (P3 = {x, y, z}, y up).
// Measure a few of those points on the photo, fit a camera to them, and draw everything through
// the camera: structure then lands where the model puts it, every panel, post and member
// consistent, instead of being traced one member at a time.
//
//   camera(params)                -> cam: P3 -> 2D point (y down), with cam.params and cam.at
//   fitCamera(pairs, guess, opts)  -> {cam, residuals, worst, rms, free}: least squares on the
//                                    pinhole (position, aim, lens, distortion) and any unknown
//                                    model dimensions, from [[P3 or (free => P3), photo point]]
//   segment3(cam, P, Q, tol)       -> a straight member's image as a kit path
//   curve3(cam, f, tol)            -> any 3D curve t -> P3 as a kit path (via fit.mjs)
//   face(cam, corners, tol)        -> a flat face's image {path, normal, facing, depth}
import { v } from './kit.mjs';
import { fit } from './fit.mjs';

export const P3 = (x, y, z) => ({ x, y, z });
const sub3 = (a, b) => P3(a.x - b.x, a.y - b.y, a.z - b.z);
const dot3 = (a, b) => a.x * b.x + a.y * b.y + a.z * b.z;
const cross3 = (a, b) => P3(a.y * b.z - a.z * b.y, a.z * b.x - a.x * b.z, a.x * b.y - a.y * b.x);
const unit3 = a => { const n = Math.hypot(a.x, a.y, a.z); return P3(a.x / n, a.y / n, a.z / n); };
export const lerp3 = (a, b, t) => P3(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, a.z + (b.z - a.z) * t);

/**
 * A pinhole camera with one term of radial lens distortion. Params: `at` (position), `yaw`
 * (turn about the vertical, 0 looking along +z, positive toward +x), `pitch` (up positive),
 * `roll`, `f` (focal length in drawing units: the distance at which one unit sideways shows as
 * one unit), `c` (the image centre, a 2D point), `k1` (radial distortion; negative is barrel,
 * as in phone wide-angles).
 */
export function camera({ at, yaw, pitch, roll = 0, f, c, k1 = 0 }) {
  const fwd = P3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const r0 = unit3(cross3(fwd, P3(0, 1, 0))), d0 = cross3(fwd, r0);
  const right = P3(r0.x * Math.cos(roll) + d0.x * Math.sin(roll), r0.y * Math.cos(roll) + d0.y * Math.sin(roll), r0.z * Math.cos(roll) + d0.z * Math.sin(roll));
  const down = cross3(fwd, right);
  const cam = p => {
    const q = sub3(p, at), z = dot3(q, fwd);
    const x = dot3(q, right) / z, y = dot3(q, down) / z, s = 1 + k1 * (x * x + y * y);
    return v(c.x + f * x * s, c.y + f * y * s);
  };
  cam.params = { at, yaw, pitch, roll, f, c, k1 };
  cam.at = at;
  cam.depth = p => dot3(sub3(p, at), fwd);
  return cam;
}

/** Aim a camera from where it stands at a point it looks at: yaw and pitch for camera(). */
export function aim(at, look) {
  const d = unit3(sub3(look, at));
  return { yaw: Math.atan2(d.x, d.z), pitch: Math.asin(d.y) };
}

function solve(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  const x = Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let j = r + 1; j < n; j++) s -= M[r][j] * x[j]; x[r] = s / M[r][r]; }
  return x;
}

/** Levenberg-Marquardt on a residual function x[] -> r[], with a numeric Jacobian. */
export function leastSquares(residual, x0, { iterations = 200, lambda = 1e-3 } = {}) {
  let x = [...x0], r = residual(x), cost = r.reduce((s, e) => s + e * e, 0);
  for (let it = 0; it < iterations; it++) {
    const J = x.map((xi, j) => {
      const h = 1e-6 * Math.max(1, Math.abs(xi)), xp = [...x]; xp[j] += h;
      return residual(xp).map((e, i) => (e - r[i]) / h);
    });
    const n = x.length, JtJ = [...Array(n)].map((_, i) => [...Array(n)].map((_, j) => J[i].reduce((s, a, k) => s + a * J[j][k], 0)));
    const Jtr = J.map(col => col.reduce((s, a, k) => s + a * r[k], 0));
    let improved = false;
    for (let tries = 0; tries < 10 && !improved; tries++) {
      const A = JtJ.map((row, i) => row.map((a, j) => (i === j ? a * (1 + lambda) + 1e-12 : a)));
      const dx = solve(A, Jtr.map(g => -g)), xn = x.map((xi, i) => xi + dx[i]);
      const rn = residual(xn), cn = rn.reduce((s, e) => s + e * e, 0);
      if (cn < cost) { improved = cost - cn > 1e-12 * cost; x = xn; r = rn; cost = cn; lambda /= 3; if (!improved) return x; improved = true; }
      else lambda *= 4;
    }
    if (!improved) break;
  }
  return x;
}

/**
 * Fit a camera to measured pairs [[model, photoPoint], ...]. A model point is a P3, or a
 * function of `free` (named unknown dimensions, solved with the camera) returning a P3. `guess`
 * holds camera() params; `fix` lists params to hold (default: c, the image centre). Needs a
 * rough guess (where the photographer stood, what they looked at, roughly the lens) and more
 * pairs than unknowns; read the residuals, which should be measuring error only.
 */
export function fitCamera(pairs, guess, { free = {}, fix = ['c'] } = {}) {
  const keys = ['ax', 'ay', 'az', 'yaw', 'pitch', 'roll', 'f', 'k1'].filter(k => !fix.includes(k) && !(k[0] === 'a' && k.length === 2 && fix.includes('at')));
  const freeKeys = Object.keys(free);
  const unpack = x => {
    const g = { ...guess, at: { ...guess.at }, roll: guess.roll ?? 0, k1: guess.k1 ?? 0 }, fr = { ...free };
    keys.forEach((k, i) => { if (k[0] === 'a' && k.length === 2) g.at[k[1]] = x[i]; else g[k] = x[i]; });
    freeKeys.forEach((k, i) => { fr[k] = x[keys.length + i]; });
    g.at = P3(g.at.x, g.at.y, g.at.z);
    return { cam: camera(g), fr };
  };
  const x0 = [...keys.map(k => (k[0] === 'a' && k.length === 2 ? guess.at[k[1]] : guess[k] ?? 0)), ...freeKeys.map(k => free[k])];
  const residual = x => { const { cam, fr } = unpack(x); return pairs.flatMap(([m, q]) => { const p = cam(typeof m === 'function' ? m(fr) : m); return [p.x - q.x, p.y - q.y]; }); };
  const { cam, fr } = unpack(leastSquares(residual, x0));
  const residuals = pairs.map(([m, q]) => { const p = cam(typeof m === 'function' ? m(fr) : m); return Math.hypot(p.x - q.x, p.y - q.y); });
  return { cam, free: fr, residuals, worst: Math.max(...residuals), rms: Math.sqrt(residuals.reduce((s, e) => s + e * e, 0) / residuals.length) };
}

/** A straight member from P to Q as the camera sees it (a line, or a gentle arc under lens distortion). */
export const segment3 = (cam, P, Q, tol) => fit(t => cam(lerp3(P, Q, t)), tol);

/** Any 3D curve t -> P3, t in [0, 1], as the camera sees it. */
export const curve3 = (cam, f, tol, opts) => fit(t => cam(f(t)), tol, opts);

/**
 * A flat face (corners in order) as the camera sees it: its outline, its unit normal (by the
 * right-hand rule on the corner order), whether it faces the camera, and its mean depth, for
 * painting far faces first and shading by the normal.
 */
export function face(cam, corners, tol) {
  const segs = corners.flatMap((p, i) => segment3(cam, p, corners[(i + 1) % corners.length], tol).segs);
  const normal = unit3(cross3(sub3(corners[1], corners[0]), sub3(corners[2], corners[0])));
  return {
    path: { segs, closed: true },
    normal,
    facing: dot3(normal, sub3(cam.at, corners[0])) > 0,
    depth: corners.reduce((s, p) => s + cam.depth(p), 0) / corners.length,
  };
}
