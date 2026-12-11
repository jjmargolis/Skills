// E3: The Kiss, after Munch's etching (1895).
//
// ONE IDEA: two round bodies, each bound by its own barrel hoops. Every limb and trunk is a tube
// with an axis; short curved cuts wrap ACROSS it, starting heavy at its shadow edge and lifting
// to nothing on the lit side. His hoops all start from his back (left), hers from her side
// (right), so the direction of the hoops says whose flesh it is, and their bulge says how it turns.
//
// MASSES: (1) the uncut block is the dark room; (2) the window is ruled out of it; (3) the pair is
// paper, built back to front as she, he, his arm, her forearm, the hair, each layer with its own
// contour gouges so a nearer limb really covers a farther one.
import { v, polygon, xf, xfAll, path, arcSag, cutSeg } from '../../woodcut-ornaments/kit.mjs';
import { pen } from '../../woodcut-ornaments/scene.mjs';
import { fit, band, curves, arcLength } from '../../woodcut-ornaments/fit.mjs';
import { union, subtract, intersect } from '../../woodcut-ornaments/region.mjs';
import { shade, engrave, rule, flat, ramp } from '../../woodcut-ornaments/tone.mjs';

const W = 1000, H = 1222, TOL = 0.25;
const P = pts => pts.map(([x, y]) => v(x, y));
const closed = pts => fit(curves.through(P(pts), true), TOL, { pieces: pts.length, closed: true });
const open = pts => fit(curves.through(P(pts)), TOL, { pieces: pts.length });
const swell = (w0, w1) => s => Math.max(1.2, (w0 + (w1 - w0) * s) * Math.sin(Math.PI * s) ** 0.6);
const stroke = (pts, w0, w1) => band(open(pts), swell(w0, w1), TOL);
const clamp = t => Math.min(1, Math.max(0, t));
const bump = (s, c, r) => Math.max(0, 1 - ((s - c) / r) ** 2); // a hill of tone along an axis

// ---- the room ---------------------------------------------------------------------------------
const frame = [polygon(P([[0, 0], [W, 0], [W, H], [0, H]]))];
const glass = [polygon(P([[225, 0], [716, 0], [858, 715], [55, 715]]))];
const sill = [polygon(P([[47, 745], [870, 745], [898, 830], [30, 830]]))];
const mullion = [polygon(P([[465, 0], [527, 0], [527, 170], [465, 170]]))];
const house = [polygon(P([[527, 70], [730, 95], [858, 715], [527, 715]]))];
const lit = [[589, 138, 618, 189], [658, 160, 695, 240], [662, 313, 687, 364], [749, 320, 764, 393], [738, 473, 767, 553]]
  .map(([a, b, c, d]) => polygon(P([[a, b], [c, b], [c, d], [a, d]])));

// ---- contours, measured on the grid -----------------------------------------------------------
const BACK = [[354, 210], [328, 232], [314, 258], [306, 284], [272, 304], [238, 342], [213, 417], [207, 497], [220, 577], [240, 657], [250, 715], [246, 760], [254, 806], [282, 852], [333, 883], [373, 923], [420, 977], [460, 1017]];
const CALF = [[460, 1017], [470, 1080], [452, 1140], [428, 1215], [420, 1250]];
const FRONT = [[500, 750], [520, 820], [560, 900], [590, 1000], [582, 1050], [560, 1100], [545, 1160], [533, 1215], [530, 1250]];
const HERSIDE = [[600, 425], [638, 450], [655, 490], [650, 520], [627, 580], [609, 652], [640, 730], [664, 812], [664, 883], [647, 983], [627, 1083], [613, 1150], [600, 1215], [596, 1250]];
const ARM_OUT = [[392, 468], [430, 556], [460, 646], [470, 716], [500, 748]];
const ARM_IN = [[448, 446], [482, 520], [504, 596], [514, 664]];
const FORE_UNDER = [[500, 748], [570, 728], [622, 690], [656, 640]];
const FORE_OVER = [[514, 664], [565, 644], [604, 606], [628, 572]];
const BREAST = [[504, 596], [512, 560], [538, 522], [575, 470]];

// ---- the bodies, back to front ----------------------------------------------------------------
const hers = closed([...HERSIDE, [520, 1250], [540, 1100], [540, 950], [500, 800], [470, 700], [465, 600], [470, 500], [490, 400], [540, 370]]);
const his = closed([...BACK, ...CALF.slice(1), ...FRONT.slice().reverse(), [492, 660], [478, 560], [468, 470], [462, 380], [450, 300], [425, 235], [395, 200]]);
const upper = closed([...ARM_OUT, [522, 722], ...ARM_IN.slice().reverse(), [420, 432]]);
const fore = closed([[492, 704], ...FORE_UNDER, [652, 600], ...FORE_OVER.slice().reverse()]);
const herArm = band(open([[520, 414], [470, 428], [410, 441], [338, 447]]), s => 46 - 26 * s ** 1.5, TOL);
const hair = closed([[395, 190], [440, 160], [500, 150], [560, 180], [600, 230], [640, 300], [680, 417], [672, 555], [654, 492], [634, 440],
  [600, 418], [566, 404], [538, 414], [512, 440], [476, 442], [446, 404], [430, 350], [424, 312], [402, 292], [384, 250]]);
const fig = intersect(union(union([his], [hers]), [hair]), frame);
const armR = intersect(union([upper], [fore]), fig);

// ---- hoops: cuts that wrap across a tube ------------------------------------------------------
// axis: [x, y, half-width]. Each hoop is an arc from the shadow edge (side +1: left of travel)
// across the tube, bulging `sag` of its chord downstream, cut off at `reach` and tapering to a point.
function hoops(axis, { gap = 15, side = 1, sag = () => 0.12, reach = () => 0.7, w = () => 5, from = 0, to = 1 }) {
  const ax = open(axis.map(([x, y]) => [x, y])), { total, at } = arcLength(ax);
  const cum = [0]; for (let i = 1; i < axis.length; i++) cum.push(cum[i - 1] + Math.hypot(axis[i][0] - axis[i - 1][0], axis[i][1] - axis[i - 1][1]));
  const half = s => { const d = s * cum.at(-1); let i = 1; while (i < cum.length - 1 && cum[i] < d) i++; const f = clamp((d - cum[i - 1]) / (cum[i] - cum[i - 1])); return axis[i - 1][2] + (axis[i][2] - axis[i - 1][2]) * f; };
  const out = [];
  let k = 0;
  for (let d = gap / 2; d < total; d += gap, k++) {
    const s = d / total; if (s < from || s > to) continue;
    const { p, h } = at(s), n = v(Math.cos(h + Math.PI / 2) * side, Math.sin(h + Math.PI / 2) * side), hw = half(s);
    const a = v(p.x + n.x * hw, p.y + n.y * hw), b = v(p.x - n.x * hw, p.y - n.y * hw);
    const wk = w(s) * (k % 2 ? 0.82 : 1), rk = clamp(reach(s) * (k % 3 === 1 ? 0.78 : 1));
    if (wk < 1.3 || rk < 0.08) continue;
    const seg = cutSeg(arcSag(a, b, sag(s) * 2 * hw * side), 0, rk);
    out.push(band(path([seg], false), u => Math.max(0.5, wk * (1 - u) ** 1.25), TOL));
  }
  return out;
}

export function draw(ink = '#13161C', paper = '#EDD9C6') {
  const { fill, cut } = pen(ink, paper), items = [fill(frame)];
  const wrap = (clip, bands) => ({ clip, items: [fill(bands)] });
  const gouges = list => fill(list.map(([pts, w0, w1]) => stroke(pts, w0, w1)));

  // the window: ruled glass, the house across the street ruled the other way, lit panes cut clean
  items.push(shade(glass, ramp(v(0, 0), 0.5, v(0, 715), 0.3), { angle: Math.PI / 2, spacing: 12, ink, paper, min: 2 }));
  items.push(shade(intersect(house, glass), flat(0.45), { angle: 0.1, spacing: 11, ink, paper, min: 2 }), cut(lit), fill(mullion));
  items.push(shade(sill, flat(0.55), { angle: 0.02, spacing: 10, ink, paper, min: 1.6 }));
  items.push({ clip: [polygon(P([[0, 830], [W, 830], [W, H], [0, H]]))], items: engrave(rule([0, 830, W, H - 830], 0, 24, 0.5), flat(0.09), { spacing: 24, colour: paper, min: 1.8 }) });

  // the pair's dark edge against the window
  items.push(fill(xfAll(xf.move(-7, 2), fig)), fill(xfAll(xf.move(5, -2), fig)));

  // 1. SHE: trunk, hip and standing leg; hoops start at her right side
  const herClip = intersect([hers], fig);
  items.push(cut(herClip));
  const HERLEG = [[580, 700, 88], [592, 780, 80], [602, 860, 66], [600, 960, 56], [588, 1060, 46], [570, 1150, 40], [556, 1240, 38]];
  items.push(wrap(herClip, [
    // ribs and waist: the hoops tip up under the breast and reach furthest at the pinch of the waist
    ...hoops([[585, 455, 75], [572, 540, 70], [560, 620, 62], [575, 690, 75]], { side: -1, gap: 14, sag: s => -0.22 + 0.2 * s, reach: s => 0.34 + 0.34 * bump(s, 0.72, 0.4), w: s => 3.5 + 3 * bump(s, 0.72, 0.4) }),
    // hip and standing leg: round at the hip, long and quiet down the shin
    ...hoops(HERLEG, { side: -1, gap: 15, sag: s => 0.26 - 0.06 * s, reach: s => 0.36 + 0.3 * bump(s, 0.22, 0.25) + 0.16 * s, w: s => 3.6 + 2.6 * bump(s, 0.22, 0.25) + 1.5 * s }),
    // the dark between them: her thigh going in behind his
    ...hoops(HERLEG, { side: 1, gap: 15, from: 0.06, sag: s => 0.26 - 0.06 * s, reach: s => 0.2 + 0.2 * bump(s, 0.3, 0.3), w: s => 7 * bump(s, 0.3, 0.4) + 3 }),
  ]));
  // the hollow of the V between his arm and her breast: hammock cuts slung from one to the other
  const hollow = intersect([polygon(P([[440, 400], [448, 446], [482, 520], [504, 600], [512, 560], [538, 522], [575, 470], [590, 400]]))], herClip);
  items.push(wrap(hollow, hoops([[516, 400, 80], [512, 470, 62], [506, 540, 34], [504, 600, 12]], { side: 1, gap: 12, sag: () => 0.2, reach: () => 1, w: s => 5 + 4 * s })));
  items.push(gouges([[HERSIDE, 7, 10], [BREAST, 11, 5]]));

  // 2. HE: back, hollow of the loins, buttock, thigh down to the knee, calf going back
  const hisClip = intersect([his], fig);
  items.push(cut(hisClip));
  items.push(wrap(hisClip, [
    // shoulders: hoops bulge up over the bowed back, dying out toward the lit shoulder
    ...hoops([[340, 318, 95], [326, 390, 120], [320, 460, 125], [326, 530, 125]], { side: 1, gap: 15, sag: s => -0.26 + 0.14 * s, reach: s => 0.3 + 0.22 * bump(s, 0.5, 0.6), w: s => 3.6 + 1.6 * s }),
    // the hollow of the loins: close, heavy, reaching far in
    ...hoops([[330, 545, 125], [346, 620, 122], [360, 690, 122]], { side: 1, gap: 13, sag: s => -0.08 + 0.2 * s, reach: s => 0.4 + 0.34 * bump(s, 0.55, 0.6), w: s => 4.5 + 3.2 * bump(s, 0.6, 0.6) }),
    // the buttock: a ball, its hoops strongly bowed
    ...hoops([[366, 706, 122], [372, 760, 128], [386, 815, 132]], { side: 1, gap: 14, sag: s => 0.2 + 0.12 * s, reach: s => 0.36 + 0.1 * s, w: s => 4 + 2.5 * s }),
    // thigh, running down to the knee
    ...hoops([[392, 822, 130], [436, 888, 96], [486, 948, 74], [524, 1000, 64]], { side: 1, gap: 15, from: 0.04, sag: () => 0.28, reach: s => 0.5 + 0.3 * s, w: s => 5.5 + 2 * s }),
    // calf, sinking into the room's dark
    ...hoops([[524, 1022, 64], [512, 1100, 56], [492, 1170, 52], [476, 1245, 52]], { side: 1, gap: 14, sag: () => 0.26, reach: s => 0.85 + 0.15 * s, w: s => 7 + 2.5 * s }),
  ]));
  items.push(gouges([
    [BACK, 17, 11], [CALF, 10, 9], [FRONT, 16, 11],
    [[[306, 284], [336, 312], [380, 334], [430, 340]], 9, 3],     // under the bowed head: neck and jaw
    [[[254, 806], [306, 826], [356, 806]], 10, 3],                 // under the buttock
    [[[393, 250], [366, 256], [358, 286], [382, 302]], 7, 4],     // his ear
    [[[372, 268], [368, 284]], 4, 3],
    [[[584, 1000], [556, 1012], [536, 1040]], 7, 3],              // the knee
  ]));

  // 3. HIS ARM: hanging to the elbow, then round her waist
  items.push(cut(armR));
  items.push(wrap(armR, [
    ...hoops([[420, 450, 36], [452, 540, 34], [478, 630, 33], [496, 716, 33]], { side: 1, gap: 14, sag: s => 0.2 + 0.1 * s, reach: s => 0.9 - 0.25 * bump(s, 0.1, 0.5), w: s => 4.6 + 1.5 * s }),
    ...hoops([[506, 716, 36], [560, 690, 36], [606, 652, 34], [646, 606, 30]], { side: 1, gap: 14, from: 0.12, sag: () => -0.2, reach: () => 0.7, w: () => 5.5 }),
  ]));
  items.push(gouges([[ARM_OUT, 12, 10], [ARM_IN, 9, 7], [FORE_UNDER, 13, 6], [FORE_OVER, 8, 4]]));

  // 4. HER FOREARM over his shoulder, the hand flat on his back
  const herArmClip = intersect([herArm], fig);
  items.push(fill(xfAll(xf.move(1, 6), herArmClip)), cut(herArmClip));
  items.push(wrap(herArmClip, hoops([[520, 414, 24], [470, 428, 22], [410, 441, 18], [338, 447, 15]], { side: -1, gap: 14, to: 0.8, sag: () => 0.2, reach: () => 0.65, w: () => 4.5 })));
  items.push(gouges([
    [[[500, 394], [450, 410], [400, 422], [345, 432]], 8, 4],
    [[[372, 440], [345, 438]], 3, 2], [[[370, 449], [343, 448]], 3, 2],   // fingers
  ]));

  // 5. THE HAIR: one black fall over both faces and down her back
  items.push(fill([hair]));
  items.push(cut([
    stroke([[420, 230], [460, 190], [520, 178], [575, 210], [620, 290], [652, 400], [660, 500]], 6, 3),
    stroke([[440, 262], [490, 228], [545, 240], [590, 300], [625, 390]], 5, 2),
    stroke([[470, 170], [540, 168], [596, 250], [640, 340]], 5, 2),
    stroke([[408, 196], [452, 222], [474, 280], [468, 340], [448, 388]], 7, 3),   // the round of his skull, his hair against hers
  ]));
  items.push(fill([stroke([[640, 470], [664, 540], [668, 610], [656, 660]], 9, 3), stroke([[672, 500], [690, 560], [688, 612]], 6, 2)]));
  return { box: [0, 0, W, H], inks: { ink, paper }, items };
}
