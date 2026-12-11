// E2 — The Kiss, after Munch's etching (1895), as a white-line cut.
//
// ONE IDEA: the lovers are part of the dark room; the window behind them cuts each body out of
// the dark by its edges alone, so every form is a paper line along its contour and a family of
// parallels thinning away from it into the uncut core.
//
// MASSES: (1) the uncut block: room, hair and the cores of both bodies, solid ink; (2) the
//         window, a pale ruled trapezoid that silhouettes head, hair and shoulders; (3) the rim
//         light: a heavy cut inside every contour, on the side of the form that owns it, with
//         parallels behind it. The owner of a contour is the form in front, so the families say
//         whose limb is whose: his arm lies over her waist, her hand over his shoulder, her knee
//         over his shin.
//
// Departures on purpose: flesh is pushed far darker than the etching's half tone (the idea);
// the glass is pushed lighter so the two heads and his back read as a silhouette; the street
// figures and the curtain folds are left out; the hidden second legs are left in the dark.
import { v, polygon, sub, dot, polar, offset } from '../../woodcut-ornaments/kit.mjs';
import { pen } from '../../woodcut-ornaments/scene.mjs';
import { fit, band, curves, arcLength } from '../../woodcut-ornaments/fit.mjs';
import { union, subtract, intersect } from '../../woodcut-ornaments/region.mjs';
import { shade, engrave, rule } from '../../woodcut-ornaments/tone.mjs';

const W = 1000, H = 1222, TOL = 0.25;
const P = pts => pts.map(([x, y]) => v(x, y));
const closedThrough = pts => fit(curves.through(P(pts), true), TOL, { pieces: pts.length, closed: true });
const openThrough = pts => fit(curves.through(P(pts)), TOL, { pieces: pts.length });
const clamp = t => Math.min(1, Math.max(0, t));
const smooth = t => { const k = clamp(t); return k * k * (3 - 2 * k); };
/** Piecewise-linear keys [[x, value], ...]: a designed profile along a contour. */
const keys = ks => x => {
  if (x <= ks[0][0]) return ks[0][1];
  for (let i = 1; i < ks.length; i++) if (x <= ks[i][0]) return ks[i - 1][1] + ((ks[i][1] - ks[i - 1][1]) * (x - ks[i - 1][0])) / (ks[i][0] - ks[i - 1][0]);
  return ks.at(-1)[1];
};
const frame = [polygon(P([[0, 0], [W, 0], [W, H], [0, H]]))];

// ---- the room ---------------------------------------------------------------------------------
const glass = [polygon(P([[225, 0], [716, 0], [858, 715], [55, 715]]))];
const sill = [polygon(P([[55, 715], [858, 715], [945, 830], [22, 830]]))];
const mullion = [polygon(P([[465, 0], [527, 0], [527, 170], [465, 170]]))];
const facade = intersect([polygon(P([[527, 0], [900, 0], [900, 610], [527, 560]]))], glass);
const lit = [[589, 138, 618, 189], [658, 160, 695, 240], [662, 313, 687, 364], [749, 320, 764, 393], [738, 473, 767, 553]];
const rect = ([x0, y0, x1, y1], g = 0) => polygon(P([[x0 - g, y0 - g], [x1 + g, y0 - g], [x1 + g, y1 + g], [x0 - g, y1 + g]]));

// ---- the contours, read off the etching (frame units) -------------------------------------------
const BACK = [[392, 188], [350, 215], [320, 250], [300, 277], [240, 337], [213, 417], [207, 497], [220, 577], [240, 657], [250, 723], [253, 760], [262, 806], [287, 850], [333, 883], [373, 923], [420, 977], [460, 1017], [470, 1080], [452, 1140], [428, 1215], [424, 1250]];
const HIS_FRONT = [[497, 668], [500, 750], [520, 820], [560, 900], [590, 1000]];           // hip, thigh, knee
const SHIN = [[590, 1000], [582, 1050], [560, 1100], [533, 1215], [528, 1250]];            // his shin, her knee over it
const HER_SIDE = [[640, 440], [650, 520], [627, 580], [613, 657], [645, 737], [660, 817], [660, 883], [647, 983], [627, 1083], [600, 1215], [596, 1250]];
const ARM_OUT = [[388, 462], [430, 556], [460, 646], [470, 716], [500, 748]];              // his upper arm, back edge
const ARM_IN = [[402, 440], [453, 497], [487, 550], [502, 590], [503, 663]];               // his upper arm, front edge
const FORE_UNDER = [[500, 748], [570, 728], [612, 692], [622, 650]];
const FORE_TOP = [[503, 663], [547, 643], [600, 588], [634, 556]];
const BREAST = [[594, 434], [560, 460], [524, 504], [504, 550], [502, 586]];
const HER_ARM = [[540, 372], [480, 396], [425, 422], [372, 440], [326, 447]];              // centre line, elbow to fingertips

const hisBody = intersect([closedThrough([...BACK, [528, 1250], ...SHIN.slice(0, -1).reverse(), ...HIS_FRONT.slice(1, -1).reverse(), [500, 750], [503, 663], [502, 590], [487, 550], [453, 497], [420, 440], [425, 380], [415, 300], [405, 230]])], frame);
const herBody = intersect([closedThrough([...HER_SIDE, [528, 1250], ...SHIN.slice(0, -1).reverse(), ...HIS_FRONT.slice(0, -1).reverse(), [502, 590], [538, 522], [575, 470], [600, 430]])], frame);
const upperArm = closedThrough([...ARM_OUT, [522, 722], [503, 663], [502, 590], [487, 550], [453, 497], [402, 440], [384, 446]]);
const foreArm = intersect([closedThrough([[470, 716], ...FORE_UNDER, [634, 556], [600, 588], [547, 643], [503, 663], [476, 684]])], [closedThrough([...HER_SIDE, [400, 1250], [400, 440]])]);
const hisArm = union([upperArm], foreArm);
const herArmW = s => 46 - 24 * smooth((s - 0.55) / 0.45);
const herArm = [band(openThrough(HER_ARM), herArmW, TOL)];
const hair = [closedThrough([[388, 196], [440, 160], [500, 150], [560, 180], [600, 230], [640, 300], [680, 417], [676, 500], [656, 492], [640, 430], [606, 420], [578, 462], [556, 430], [540, 380], [500, 345], [446, 332], [406, 308], [384, 250]])];
const faces = [closedThrough([[392, 200], [520, 200], [620, 300], [640, 440], [575, 480], [502, 590], [440, 500], [392, 440], [330, 440], [300, 300]])];
const figure = intersect(union(union(union(union(hisBody, herBody), union(hisArm, herArm)), hair), faces), frame);

// ---- the cut: a contour's rim and the parallels behind it ---------------------------------------
/**
 * The rim light of one contour. `pts` is the contour, `toward` a point on the side of the form
 * that owns it. A heavy swelling cut runs `gap` inside the contour (the ink left between is the
 * keyline), and `n` parallels follow it `sp` apart, each thinner than the last; `depth(p, s)`
 * (0..1) says how far the light wraps in at that place, `weight(p, s)` how strong it is.
 */
function rim(pts, toward, within, { n = 7, sp = 10, gap = 5, w = 11, top = 0.78, gamma = 1.1, depth = () => 1, weight = () => 1, ends = [0.1, 0.1], paper }) {
  const guide = openThrough(pts), al = arcLength(guide);
  const mid = al.at(0.5), side = dot(polar(1, mid.h + Math.PI / 2), sub(v(...toward), mid.p)) > 0 ? 1 : -1;
  const samples = Array.from({ length: 121 }, (_, i) => al.at(i / 120).p);
  const sOf = p => { let b = 0, bd = Infinity; samples.forEach((q, i) => { const d = (q.x - p.x) ** 2 + (q.y - p.y) ** 2; if (d < bd) { bd = d; b = i; } }); return b / 120; };
  const taper = s => smooth(s / ends[0]) * smooth((1 - s) / ends[1]);
  const guides = [], ks = [];
  for (let k = 0; k <= n; k++) { try { guides.push(offset(guide, side * (gap + w / 2 + (k ? w / 2 - sp / 2 + k * sp : 0)))); ks.push(k); } catch { /* folds */ } }
  const tone = (p, gi) => {
    const s = sOf(p), k = ks[gi], e = taper(s) * weight(p, s);
    if (k === 0) return e;                                   // the rim itself: w wide at full weight
    return top * e * Math.max(0, 1 - (k - 0.5) / (n * Math.max(0.05, depth(p, s)))) ** gamma;
  };
  // the rim is engraved at spacing w (so full tone is w wide); the family at spacing sp
  return { clip: within, items: [
    ...engrave(guides.slice(0, 1), tone, { spacing: w, colour: paper, min: 1.6, levels: 10, step: 6 }),
    ...engrave(guides.slice(1), (p, gi) => tone(p, gi + 1), { spacing: sp, colour: paper, min: 1.5, step: 7 }),
  ] };
}
const swell = (w0, w1) => s => Math.max(1, (w0 + (w1 - w0) * s) * Math.sin(Math.PI * s) ** 0.6);
const stroke = (pts, w0, w1 = w0) => band(openThrough(pts), swell(w0, w1), TOL);

export function draw(ink = '#13161C', paper = '#EDD9C6') {
  const { fill, cut, line } = pen(ink, paper);
  const items = [];
  const R = (pts, toward, within, o = {}) => rim(pts, toward, within, { paper, ...o });

  // 1. the uncut block
  items.push(fill(frame));

  // 2. the window: ruled down, brightest round the couple; the house across the street ruled across
  const halo = p => 0.2 * clamp(Math.hypot(p.x - 450, p.y - 420) / 420) ** 1.5;
  items.push(shade(glass, p => 0.16 + halo(p), { angle: Math.PI / 2, spacing: 12, ink, paper, min: 1.6 }));
  items.push(shade(facade, p => 0.34 + halo(p), { angle: 0, spacing: 12, ink, paper, min: 1.6 }));
  items.push(fill(lit.map(r => rect(r, 6))), cut(lit.map(r => rect(r))));
  items.push(fill(mullion));
  // the sill: a dark ledge ruled along its length
  items.push({ clip: sill, items: engrave(rule([0, 715, W, 115], 0, 13, 0.5), p => 0.34 - 0.2 * clamp((p.y - 715) / 115), { spacing: 13, colour: paper, min: 1.6 }) });
  // the room under it: a few long thin cuts, so the dark is a ground and not a hole
  items.push({ clip: [polygon(P([[0, 842], [W, 842], [W, H], [0, H]]))], items: [line(rule([0, 842, W, H - 842], 0, 42, 0.5), 1.8, paper)] });

  // 3. the two bodies and the hair: one dark mass against the window
  items.push(fill(figure));

  // 4. HER, behind: side from shoulder to the floor, breast against his arm, knee over his shin
  const herOnly = subtract(subtract(herBody, hisArm), hair);
  items.push(R(HER_SIDE, [560, 800], herOnly, { n: 11, w: 12, depth: p => keys([[440, 0.5], [520, 0.7], [600, 0.45], [657, 0.3], [740, 0.75], [850, 1], [980, 0.8], [1090, 0.6], [1222, 0.5]])(p.y), ends: [0.04, 0.01] }));
  items.push(R(BREAST, [600, 560], herOnly, { n: 6, w: 9, depth: () => 0.9, ends: [0.25, 0.08] }));
  // her shoulder, round under the hair
  items.push(R([[590, 436], [612, 412], [638, 410], [654, 440], [656, 490]], [620, 470], herOnly, { n: 2, w: 8, gap: 4, top: 0.6, ends: [0.2, 0.3] }));
  items.push(R(SHIN, [620, 1100], herOnly, { n: 4, w: 9, top: 0.7, depth: () => 1, ends: [0.3, 0.01] }));

  // 5. HIM, in front: the long back, buttock, thigh, knee and calf as one swelling contour
  const hisOnly = subtract(subtract(subtract(hisBody, hisArm), herArm), hair);
  const backDepth = keys([[215, 0.3], [277, 0.5], [340, 1], [450, 1], [570, 0.75], [690, 0.3], [740, 0.45], [810, 1], [880, 0.95], [960, 0.6], [1017, 0.4], [1090, 0.75], [1222, 0.5]]);
  const backWeight = keys([[215, 0.5], [300, 0.8], [340, 1], [500, 0.9], [690, 0.55], [800, 1], [1017, 0.7], [1100, 1], [1222, 0.8]]);
  items.push(R(BACK, [400, 600], hisOnly, { n: 14, w: 13, depth: p => backDepth(p.y), weight: p => backWeight(p.y), ends: [0.05, 0.01] }));
  // the front of his hip and thigh, lying over her
  items.push(R(HIS_FRONT, [440, 880], hisOnly, { n: 7, w: 10, depth: p => keys([[668, 0.3], [760, 0.6], [880, 1], [1000, 0.6]])(p.y), ends: [0.2, 0.3] }));
  items.push(R(SHIN, [480, 1100], hisOnly, { n: 2, w: 6, top: 0.5, ends: [0.3, 0.01] }));

  // 6. his arm over her waist: both edges lit, the core dark, so it reads as a round limb
  items.push(fill(hisArm));
  const armOnly = subtract(hisArm, herArm);
  items.push(R(ARM_OUT, [470, 600], armOnly, { n: 3, w: 10, gap: 4, top: 0.75, ends: [0.12, 0.1] }));
  items.push(R(ARM_IN, [440, 600], armOnly, { n: 1, w: 7, gap: 4, top: 0.6, ends: [0.15, 0.2] }));
  items.push(R(FORE_UNDER, [560, 680], armOnly, { n: 3, w: 9, gap: 4, top: 0.7, ends: [0.15, 0.15] }));
  items.push(R(FORE_TOP, [560, 690], armOnly, { n: 2, w: 8, gap: 4, top: 0.6, ends: [0.2, 0.15] }));

  // 7. her arm over his shoulder, the hand flat on his back: lit along its top edge
  items.push(fill(herArm));
  const herArmOnly = subtract(herArm, hair);
  items.push(R([[322, 440], [366, 422], [420, 402], [476, 376], [536, 350]], [425, 440], herArmOnly, { n: 2, w: 7, gap: 4, top: 0.6, ends: [0.25, 0.2] }));
  items.push(cut([stroke([[326, 452], [352, 449], [384, 440]], 4, 3), stroke([[334, 461], [362, 459], [396, 449], [430, 436]], 4, 3), stroke([[330, 443], [352, 438], [376, 430]], 3.5, 2.5)]));
  // his neck and cheek under the edge of the hair
  items.push(R([[392, 296], [420, 322], [460, 338], [505, 350], [542, 388]], [440, 420], subtract(subtract(faces, hair), herArm), { n: 3, w: 8, gap: 5, top: 0.6, ends: [0.15, 0.25] }));
  // his back's inner forms: the shoulder blade, the top of the hip
  items.push(R([[262, 536], [310, 556], [352, 580], [384, 612]], [330, 500], hisOnly, { n: 3, w: 7, gap: 0, top: 0.5, ends: [0.3, 0.3] }));
  items.push(R([[266, 730], [320, 736], [384, 722], [440, 694]], [340, 800], hisOnly, { n: 2, w: 5, gap: 0, top: 0.4, ends: [0.35, 0.35] }));

  // 8. the one fall of hair over both faces: solid, with a few strands cut along its fall
  items.push(fill(hair));
  const strand = (k, w) => { const u = k / 6; return stroke([[404 + 22 * u, 196 + 100 * u], [452 + 16 * u, 170 + 76 * u], [512 + 4 * u, 164 + 72 * u], [566 - 10 * u, 196 + 66 * u], [606 - 16 * u, 262 + 50 * u], [640 - 22 * u, 350 + 30 * u], [660 - 24 * u, 440 + 4 * u]], w, w * 0.6); };
  items.push(cut([0.5, 1.5, 2.5, 3.5, 4.5, 5.4].map((k, i) => strand(k, i % 2 ? 3.5 : 5))));
  // loose locks down her back, and his ear
  items.push(fill([stroke([[664, 440], [676, 500], [672, 556]], 14, 5), stroke([[648, 470], [652, 520], [640, 566]], 9, 3)]));
  items.push(cut([stroke([[386, 258], [360, 250], [344, 274], [354, 304], [380, 312]], 9, 6), stroke([[378, 276], [366, 282], [372, 296]], 4, 3)]));

  return { box: [0, 0, W, H], inks: { ink, paper }, items };
}
