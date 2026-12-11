// E7 — The Kiss, after Munch's etching (1895), as a woodcut built from anatomy.
//
// ONE IDEA: two mannequins of tapered limbs, locked: his long bent body at left, hers straight
//           at right, and each arm drawn as a limb that crosses the other person's body.
//
// MASSES: (1) the uncut block is the dark room; (2) the window is cut out of it and ruled to a
//         half tone, so (3) the two bodies, clean paper, are the lightest thing in the picture;
//         (4) one fall of ink hair joins the heads. The bodies are four layers in depth: her
//         body, his body, his arm round her waist, her arm over his shoulder.
//
// CONSTRUCTION: every body part is a `band` along a designed centre line, given as stations
//         [x, y, width] read off the etching. Parts are joined per person with `union`. Each
//         part is then modelled along its own axis: cuts that run a fixed distance inside its
//         edge, heavy on the side turned from the window, so the lines converge as the limb tapers.
import { v, add, dist, polar, polygon, xf, xfAll } from '../../woodcut-ornaments/kit.mjs';
import { pen } from '../../woodcut-ornaments/scene.mjs';
import { fit, band, curves, arcLength } from '../../woodcut-ornaments/fit.mjs';
import { union, intersect, subtract } from '../../woodcut-ornaments/region.mjs';
import { shade, engrave, rule, flat } from '../../woodcut-ornaments/tone.mjs';

const W = 1000, H = 1222, TOL = 0.25, CUT = 0.5;
const P = pts => pts.map(([x, y]) => v(x, y));
const clamp = t => Math.min(1, Math.max(0, t));
const openThrough = pts => fit(curves.through(P(pts)), TOL, { pieces: pts.length - 1 });
const closedThrough = pts => fit(curves.through(P(pts), true), TOL, { pieces: pts.length, closed: true });

/** Smooth interpolation of ys over xs (cubic Hermite, tangents by central differences). */
function interp(xs, ys) {
  const n = xs.length;
  const m = ys.map((_, i) => (i === 0 ? (ys[1] - ys[0]) / (xs[1] - xs[0]) : i === n - 1 ? (ys[n - 1] - ys[n - 2]) / (xs[n - 1] - xs[n - 2]) : (ys[i + 1] - ys[i - 1]) / (xs[i + 1] - xs[i - 1])));
  return x => {
    x = Math.min(xs[n - 1], Math.max(xs[0], x));
    let i = 0; while (i < n - 2 && x > xs[i + 1]) i++;
    const h = xs[i + 1] - xs[i], t = (x - xs[i]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h * m[i + 1];
  };
}

/** A Bezier curve of any degree through its control points: a centre line with no jumps in curvature. */
const bez = ctrl => t => {
  let q = ctrl;
  while (q.length > 1) q = q.slice(1).map((p, i) => v(q[i].x + (p.x - q[i].x) * t, q[i].y + (p.y - q[i].y) * t));
  return q[0];
};

/**
 * A body part: a band along a designed centre line (the Bezier with controls `axis`) whose
 * width follows `ws`, a list of [s, width] at fractions s of its length.
 * `guide(d, s0, s1)` is the line |d| inside its edge (d > 0: the side on the left of the screen
 * for a part that runs downwards; d < 0: the other side), from fraction s0 to s1 of its length.
 * With inout = -1 the line runs |d| outside the edge: the shade this part throws on what is behind it.
 */
function part(axis, ws) {
  const centre = fit(bez(P(axis)), TOL, { pieces: 3 });
  const w = interp(ws.map(e => e[0]), ws.map(e => e[1]));
  const al = arcLength(centre);
  const guide = (d, s0, s1, inout = 1) => fit(t => {
    const s = s0 + (s1 - s0) * t, { p, h } = al.at(s);
    return add(p, polar(Math.sign(d) * Math.max(0, w(s) / 2 - Math.abs(d) * inout), h + Math.PI / 2));
  }, CUT, { pieces: 4 });
  return { centre, w, shape: band(centre, w, TOL), guide };
}

// a gouge swells from its start and lifts at its end
const swell = (w0, w1 = w0) => s => Math.max(0.9, (w0 + (w1 - w0) * s) * Math.sin(Math.PI * s) ** 0.6);
const stroke = (pts, w0, w1 = w0) => band(openThrough(pts), swell(w0, w1), CUT);

/** A family of cuts inside one edge of a part: each further in is thinner and shorter. */
function cuts(pt, side, s0, s1, n, { d0 = 9, gap = 10, w0 = 5.6, thin = 0.8, shrink = 0.07, lead = 0.5, out = false } = {}) {
  const res = [];
  for (let k = 0; k < n; k++) {
    const a = s0 + shrink * k * (s1 - s0) * lead * 2, b = s1 - shrink * k * (s1 - s0) * (1 - lead) * 2;
    res.push(band(pt.guide(side * (d0 + gap * k), a, b, out ? -1 : 1), swell(w0 * thin ** k), CUT));
  }
  return res;
}

// ---- HIM: seen from behind-left, bowed forward, legs bent --------------------------------------
export const his = {
  head: part([[404, 206], [450, 298]], [[0, 92], [0.5, 136], [1, 104]]),
  // neck and torso are one band: it leaves the skull down-left, then turns down the long back
  torso: part([[395, 262], [300, 330], [365, 520], [372, 715]], [[0, 118], [0.12, 134], [0.23, 212], [0.36, 274], [0.53, 290], [0.7, 274], [0.86, 244], [1, 232]]),
  pelvis: part([[370, 722], [394, 818]], [[0, 226], [0.5, 248], [1, 226]]),
  thigh: part([[393, 800], [455, 895], [525, 1008]], [[0, 232], [0.25, 197], [0.5, 182], [0.78, 158], [1, 130]]),
  calf: part([[525, 1010], [530, 1110], [472, 1262]], [[0, 128], [0.26, 106], [0.52, 100], [0.82, 104], [1, 100]]),
  upper: part([[424, 440], [455, 560], [491, 722]], [[0, 116], [0.2, 96], [0.45, 74], [0.78, 58], [1, 62]]),
  fore: part([[491, 722], [672, 600]], [[0, 68], [0.27, 74], [0.55, 66], [0.82, 56], [1, 50]]),
};
// ---- HER: facing him, straighter, waist pinched and hip out to the right -----------------------
export const her = {
  head: part([[548, 250], [538, 345]], [[0, 110], [0.5, 120], [1, 92]]),
  neck: part([[545, 350], [575, 412]], [[0, 66], [1, 72]]),
  torso: part([[598, 452], [600, 520], [545, 600], [562, 702]], [[0, 98], [0.28, 116], [0.52, 128], [0.82, 114], [1, 130]]),
  pelvis: part([[566, 722], [580, 860]], [[0, 150], [0.5, 172], [1, 166]]),
  thigh: part([[580, 860], [600, 950], [600, 1020]], [[0, 166], [0.56, 118], [1, 84]]),
  shin: part([[600, 1020], [596, 1120], [558, 1262]], [[0, 84], [0.29, 72], [0.58, 70], [0.8, 68], [1, 66]]),
  upper: part([[602, 458], [524, 354]], [[0, 86], [0.5, 74], [1, 66]]),
  fore: part([[524, 350], [440, 412], [322, 452]], [[0, 54], [0.3, 50], [0.6, 42], [0.74, 38], [0.86, 44], [0.95, 36], [1, 20]]),
};
const join = ps => ps.map(p => [p.shape]).reduce((a, b) => union(a, b));
const frame = [polygon(P([[0, 0], [W, 0], [W, H], [0, H]]))];
const herBody = intersect(join([her.head, her.neck, her.torso, her.pelvis, her.thigh, her.shin, her.upper]), frame);
const hisBody = intersect(join([his.head, his.torso, his.pelvis, his.thigh, his.calf]), frame);
// his arm goes round her waist: it ends where her body does, the hand out of sight behind her
const hisArm = intersect(join([his.upper, his.fore]), union(herBody, hisBody));
const herArm = [her.fore.shape];

const hair = closedThrough([
  [350, 236], [354, 192], [386, 158], [440, 146], [500, 148], [560, 176], [602, 230], [640, 300], [668, 360],
  [684, 425], [684, 495], [672, 556], [654, 498], [640, 430], [618, 372], [584, 334], [540, 314],
  [490, 300], [446, 282], [410, 258], [380, 242],
]);

// ---- the room ----------------------------------------------------------------------------------
const glass = [polygon(P([[225, 0], [716, 0], [858, 715], [55, 715]]))];
const facade = [polygon(P([[545, 0], [716, 0], [826, 555], [545, 555]]))];
const mullion = [polygon(P([[465, 0], [527, 0], [527, 170], [465, 170]]))];
const sillTop = [polygon(P([[55, 715], [858, 715], [872, 742], [42, 742]]))];
const sillFace = [polygon(P([[42, 742], [872, 742], [925, 830], [0, 830], [0, 800]]))];
const floor = [polygon(P([[0, 830], [W, 830], [W, H], [0, H]]))];
const rect = (x0, y0, x1, y1) => polygon(P([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]));
const litWindows = [rect(589, 138, 618, 189), rect(658, 160, 695, 240), rect(662, 313, 687, 364), rect(749, 320, 764, 393), rect(738, 473, 767, 553)];
const litFrames = litWindows.map(r => { const [a, , c] = r.segs.map(s => s.p0); return rect(a.x - 6, a.y - 6, c.x + 6, c.y + 6); });

export function draw(ink = '#13161C', paper = '#EDD9C6') {
  const { fill, cut, line } = pen(ink, paper);
  const items = [];

  // 1. the uncut block, and the window cut out of it and ruled to a half tone
  items.push(fill(frame));
  const xl = y => 225 - (170 * y) / 715, xr = y => 716 + (142 * y) / 715;
  const glassTone = p => 0.4 + 0.22 * clamp(1 - (p.x - xl(p.y)) / 150) + 0.14 * clamp(1 - (xr(p.y) - p.x) / 110) - 0.1 * clamp(p.y / 715);
  items.push(shade(glass, glassTone, { angle: Math.PI / 2, spacing: 12, ink, paper, min: 2 }));
  items.push(shade(intersect(facade, glass), flat(0.3), { angle: 0, spacing: 12, ink, paper, min: 2 }), fill(litFrames), cut(litWindows));
  items.push(fill(mullion));
  items.push(cut(sillTop));
  items.push(shade(sillFace, flat(0.62), { angle: 0, spacing: 11, ink, paper, min: 2 }));
  items.push({ clip: floor, items: engrave(rule([0, 830, W, H - 830], 0, 24, 0.5), flat(0.1), { spacing: 24, colour: paper, min: 1.8 }) });

  // a layer of the picture: its contour (an even line, thickened on the side away from the
  // window), then its body in paper; whatever is painted later lies in front of it
  const layer = (region, dx = -8, dy = 4) => items.push(line(region, 7), fill(xfAll(xf.move(dx, dy), region)), cut(region));
  const mark = paths => items.push(fill(paths));
  const within = (region, paths) => items.push({ clip: region, items: [fill(paths)] });

  // 2. HER body, the back layer: lines down her back (right), a few on the side that meets him
  layer(herBody, 7, 4);
  mark([
    ...cuts(her.torso, -1, 0.3, 0.98, 5, { w0: 5.2 }),
    ...cuts(her.pelvis, -1, 0.02, 0.95, 5, { w0: 5.4 }),
    ...cuts(her.thigh, -1, 0.1, 0.98, 4, { w0: 5 }),
    ...cuts(her.shin, -1, 0.04, 0.8, 3, { w0: 4.6 }),
    ...cuts(her.shin, 1, 0.1, 0.8, 2, { w0: 4 }),
    ...cuts(her.upper, -1, 0.05, 0.6, 3, { w0: 4.6, gap: 9 }),
  ]);
  // the shade his body throws on her: beside his arm (the V at her breast), under his forearm,
  // and the dark between his hip and thigh and her belly
  within(herBody, [
    ...cuts(his.upper, -1, 0.1, 0.8, 5, { out: true, d0: 7, w0: 8, thin: 0.84, shrink: 0.1, lead: 0.8 }),
    ...cuts(his.fore, 1, 0, 0.72, 3, { out: true, d0: 7, w0: 6, thin: 0.72, shrink: 0.12, lead: 0.1 }),
    ...cuts(his.thigh, -1, 0, 0.98, 6, { out: true, d0: 7, w0: 8.6, thin: 0.9, shrink: 0.05, lead: 0.1 }),
    ...cuts(his.calf, -1, 0, 0.4, 2, { out: true, d0: 7, w0: 5, shrink: 0.05, lead: 0.1 }),
    stroke([[580, 472], [560, 500], [536, 532]], 6, 3),
  ]);

  // 3. HIS body: the long back, the hollow above the buttock, the thigh down to the bent knee
  layer(hisBody);
  mark([
    ...cuts(his.torso, 1, 0.1, 0.97, 8, { lead: 0.9, thin: 0.86, shrink: 0.055 }),
    ...cuts(his.torso, -1, 0.02, 0.2, 2, { w0: 4 }),
    // both families run full length into the hollow of the back, the darkest turn of his body
    ...cuts(his.pelvis, 1, 0.12, 0.98, 6, { lead: 0.08, thin: 0.84, shrink: 0.06 }),
    ...cuts(his.thigh, 1, 0.3, 0.97, 6, { lead: 0.2 }),
    ...cuts(his.thigh, -1, 0.42, 0.9, 3, { w0: 4.4 }),
    ...cuts(his.calf, 1, 0.06, 0.82, 4, { w0: 5 }),
    ...cuts(his.calf, -1, 0.02, 0.8, 2, { w0: 4 }),
  ]);
  within(hisBody, [
    // the shade her arm throws on his back
    ...cuts(her.fore, -1, 0.3, 0.97, 3, { out: true, d0: 6, w0: 6, thin: 0.75, shrink: 0.08, lead: 0.3 }),
    // the fold under the buttock; the pit of the knee
    // the crease of the hip, where the near thigh comes forward from the trunk
    stroke([[338, 706], [392, 712], [448, 728], [498, 752]], 3, 9),
    stroke([[372, 724], [420, 734], [468, 754]], 2, 5),
    stroke([[452, 1012], [482, 1030], [508, 1028]], 7, 2.5),
    // shoulder blade under her hand; the knee
    stroke([[304, 368], [284, 430], [288, 502], [314, 566]], 9, 4),
    stroke([[320, 388], [302, 440], [306, 500], [322, 540]], 5, 2.4),
    stroke([[334, 410], [320, 450], [322, 496]], 3, 2),
    // the shade his own arm throws on his flank
    ...cuts(his.upper, 1, 0.2, 0.95, 3, { out: true, d0: 7, w0: 5.4, thin: 0.72, shrink: 0.12, lead: 0.2 }),
    stroke([[548, 962], [570, 990], [566, 1024], [540, 1040]], 6, 3),
    // the ear, low behind the jaw
    stroke([[394, 254], [374, 256], [363, 276], [372, 298], [390, 298]], 6, 4),
    stroke([[385, 268], [377, 278], [385, 288]], 3, 3),
  ]);

  // 4. HIS arm, in front of her: upper arm hanging to the elbow, forearm round her waist
  layer(hisArm);
  mark([
    ...cuts(his.upper, 1, 0.12, 0.96, 3, { gap: 9, w0: 5 }),
    ...cuts(his.upper, -1, 0.3, 0.9, 1, { w0: 3.6 }),
    ...cuts(his.fore, 1, 0.08, 0.7, 3, { gap: 9, w0: 5 }),
    ...cuts(his.fore, -1, 0.12, 0.62, 1, { w0: 3.6 }),
  ]);

  // 5. HER arm over his shoulder, hand flat on his back
  layer(herArm, -5, 6);
  mark([
    ...cuts(her.fore, -1, 0.04, 0.6, 3, { gap: 9, w0: 4.6 }),
    ...cuts(her.fore, 1, 0.1, 0.55, 1, { w0: 3.4 }),
    stroke([[328, 446], [348, 441], [370, 436]], 3, 2),
    stroke([[332, 455], [352, 451], [372, 447]], 3, 2),
  ]);

  // 6. one fall of hair over both heads and down her back
  items.push(fill([hair]));
  items.push(cut([
    // the parting between his head and hers
    stroke([[462, 150], [486, 196], [492, 250], [476, 292]], 6, 4),
    // his hair, combed round the skull
    stroke([[364, 228], [372, 192], [404, 172], [440, 176], [464, 210]], 5, 2.4),
    stroke([[382, 236], [392, 208], [418, 194], [444, 208], [456, 240]], 4.4, 2.2),
    stroke([[404, 246], [416, 224], [436, 232], [444, 262]], 3.6, 2),
    // her hair, falling over her face and down her back
    stroke([[500, 166], [556, 190], [602, 250], [634, 330], [656, 420], [664, 500]], 7, 3),
    stroke([[508, 196], [556, 222], [600, 286], [628, 366], [646, 450]], 6, 3),
    stroke([[510, 230], [552, 252], [588, 300], [612, 356]], 5, 2.4),
    stroke([[536, 160], [588, 196], [628, 264], [658, 350], [674, 440]], 5, 2.4),
    stroke([[506, 268], [540, 280], [570, 304]], 4, 2),
  ]));

  items.push(fill([
    stroke([[640, 440], [662, 510], [668, 570], [660, 610]], 7, 2),
    stroke([[600, 344], [626, 400], [640, 470], [640, 530]], 6, 2),
    
  ]));

  return { box: [0, 0, W, H], inks: { ink, paper }, items };
}

export const debug = [['#00e5ff', hisBody], ['#ff3', hisArm], ['#f0f', herBody], ['#0f0', herArm], ['#f80', [hair]]];
