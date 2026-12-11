// E4: The Kiss, after Munch's etching (1895). LINE ALONE.
//
// ONE IDEA: two bodies told apart by nothing but their contours: each a long gouge that swells
// where a form turns away or lies over another and thins to a hair where it meets the light,
// and every overlap a T-junction, so the line itself says whose limb is in front.
//
// MASSES: (1) the uncut block is the dark room; (2) the window is cut out of it and ruled, so
// it sits a step darker than flesh; (3) the pair is one clean paper shape, and nothing is laid
// inside it but contour.
//
// READING (re-measured on the etching, and differing from the brief in one place): the long
// diagonal from the hand at (330,445) to the point at (500,675) is HER forearm; the sweep from
// her shoulder (635,480) back to that point is her upper arm; the V at (507,580) is the inside
// of her folded elbow. HIS arm is the big S under it: from behind his shoulder (300,560), under
// the elbow at (480,755), and round her waist to (625,665).
import { v, polygon, path, L } from '../../woodcut-ornaments/kit.mjs';
import { pen, stats } from '../../woodcut-ornaments/scene.mjs';
import { fit, band, curves } from '../../woodcut-ornaments/fit.mjs';
import { intersect, subtract } from '../../woodcut-ornaments/region.mjs';
import { shade, flat, ramp } from '../../woodcut-ornaments/tone.mjs';

const W = 1000, H = 1222, TOL = 0.25;
const P = pts => pts.map(([x, y]) => v(x, y));
const open = pts => fit(curves.through(P(pts)), TOL, { pieces: pts.length });
const closed = pts => fit(curves.through(P(pts), true), TOL, { pieces: pts.length, closed: true });
const rect = (a, b, c, d) => polygon(P([[a, b], [c, b], [c, d], [a, d]]));

// a gouge: the smooth curve through pts, its width given at each point (or spread evenly)
const smooth = t => t * t * (3 - 2 * t);
function gouge(pts, ws) {
  let at;
  if (ws.length === pts.length) {
    const d = [0];
    for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    at = d.map(x => x / d.at(-1));
  } else at = ws.map((_, i) => i / (ws.length - 1));
  const w = s => {
    let i = 0;
    while (i < at.length - 2 && s > at[i + 1]) i++;
    const t = Math.min(1, Math.max(0, (s - at[i]) / (at[i + 1] - at[i])));
    return Math.max(1.4, ws[i] + (ws[i + 1] - ws[i]) * smooth(t));
  };
  return band(open(pts), w, TOL);
}
// several open curves joined end to end into one closed outline; corners stay corners
function ring(...lists) {
  const segs = [];
  let last = null;
  for (const pts of lists) {
    const a = v(...pts[0]);
    if (last && Math.hypot(a.x - last.x, a.y - last.y) > 1e-6) segs.push(L(last, a));
    if (pts.length > 1) segs.push(...open(pts).segs);
    last = v(...pts.at(-1));
  }
  const a = v(...lists[0][0]);
  if (Math.hypot(a.x - last.x, a.y - last.y) > 1e-6) segs.push(L(last, a));
  return path(segs, true);
}

// ---- the room ---------------------------------------------------------------------------------
const frame = [rect(0, 0, W, H)];
const glass = [polygon(P([[225, 0], [716, 0], [858, 715], [55, 715]]))];
const sill = [polygon(P([[47, 747], [868, 747], [898, 830], [30, 830]]))];
const mullion = [rect(465, 0, 527, 170)];
const lit = [[589, 138, 618, 189], [658, 160, 695, 240], [662, 313, 687, 364], [749, 320, 764, 393], [738, 473, 767, 553]];

// ---- measured contours ------------------------------------------------------------------------
// his nape, shoulder, back, the hollow, buttock, and the underside of the thigh to the knee
const BACK = [[354, 302], [318, 318], [270, 338], [233, 372], [212, 430], [205, 500], [213, 575], [230, 648], [245, 712], [246, 770], [259, 818], [289, 853], [333, 884], [373, 923], [412, 968]];
const KNEEBACK = [[412, 968], [448, 1004], [474, 1036], [487, 1076], [475, 1126], [453, 1176], [437, 1240]];
const FARLEG = [[412, 968], [404, 1004], [388, 1042], [362, 1078], [341, 1118], [328, 1162], [318, 1240]];
// his hip, the front of his thigh, the knee, and on down as the edge between his shin and her leg
const FRONT = [[497, 752], [519, 820], [545, 880], [566, 940], [581, 1000], [590, 1040], [590, 1078], [571, 1128], [553, 1180], [540, 1240]];
// her side: ribs to the waist (where his forearm passes), then hip, thigh, leg
const RIBS = [[652, 528], [640, 560], [628, 596]];
const HIP = [[619, 668], [640, 725], [658, 800], [664, 883], [653, 983], [633, 1083], [615, 1150], [602, 1240]];
// his arm: behind the shoulder, under the elbow, along the forearm to her waist
const ARM = [[298, 556], [322, 598], [354, 650], [400, 705], [450, 742], [500, 755], [560, 742], [604, 704], [621, 668]];
const FOREARM = [[524, 690], [562, 672], [598, 640], [624, 602], [635, 634], [621, 668]];
// her arm, folded: forearm (outer edge, lying over his arm), the inside of the fold, the upper arm
const HERFORE = [[392, 453], [424, 476], [454, 532], [480, 600], [496, 652], [503, 680]];
const HERFOLD = [[440, 444], [462, 490], [488, 540], [505, 577], [512, 620]];
const HERBREAST = [[574, 468], [546, 514], [523, 554], [506, 579]];
const HERUPPER = [[636, 484], [614, 548], [586, 600], [550, 641], [516, 668], [503, 680]];
// one fall of hair over both heads and down her back, open round her shoulder
const HAIR = [[396, 264], [384, 226], [406, 180], [446, 150], [490, 141], [520, 152], [552, 150], [592, 190], [618, 246], [648, 302], [674, 370], [691, 440], [690, 512], [673, 566],
  [668, 512], [660, 466], [644, 430], [620, 414], [598, 426], [588, 462], [578, 496], [562, 512], [552, 482], [556, 424], [568, 368], [578, 326], [568, 294], [540, 276], [500, 272], [452, 286], [418, 282]];

// the pair as one shape of paper
const figure = [ring(BACK, FARLEG, [[318, 1240], [602, 1240]], HIP.slice().reverse(), [[619, 668], [634, 634], [628, 596], [652, 528]],
  [[652, 528], [656, 470], [630, 380], [580, 290], [500, 230], [420, 240], [372, 262], [354, 302]])];
const hair = [closed(HAIR)];

export function draw(ink = '#13161C', paper = '#EDD9C6') {
  const { fill, cut } = pen(ink, paper), items = [fill(frame)];
  const fig = intersect(figure, frame);

  // the window: glass ruled upright, the lit windows across the street cut clean, the sill ruled along
  items.push(shade(glass, flat(0.26), { angle: Math.PI / 2, spacing: 13, ink, paper, min: 2 }));
  items.push(fill(lit.map(([a, b, c, d]) => rect(a - 6, b - 6, c + 6, d + 6))), cut(lit.map(r => rect(...r))), fill(mullion));
  items.push(shade(sill, flat(0.55), { angle: 0, spacing: 12, ink, paper, min: 2 }));

  // the pair, clean paper
  items.push(cut(fig));

  // hair: one black mass, opened by three cuts that run with its fall
  items.push(fill(hair));
  items.push(cut([
    gouge([[523, 160], [540, 196], [552, 240], [550, 284]], [2, 8, 8, 6]),                       // where his head ends and hers begins
    gouge([[404, 252], [418, 208], [452, 176], [498, 166]], [1.5, 4, 4, 1.5]),                     // his crown
    gouge([[428, 270], [444, 228], [478, 200], [520, 198]], [1.5, 4, 4, 1.5]),
    gouge([[572, 176], [606, 234], [638, 312], [662, 410], [678, 510]], [1.5, 5, 6, 5, 1.5]),      // her fall
    gouge([[580, 232], [608, 294], [630, 370], [642, 420]], [1.5, 4, 4, 1.5]),
    gouge([[584, 318], [580, 380], [570, 440], [566, 492]], [1.5, 4, 4, 1.5]),
  ]));
  // loose strands: off the back of his head, and down past her waist
  items.push(fill([
    gouge([[396, 212], [356, 216], [324, 234], [300, 260]], [6, 5, 3, 1.5]),
    gouge([[673, 560], [682, 604], [674, 646]], [6, 4, 1.5]),
  ]));

  // ---- contours, back to front ---------------------------------------------------------------
  const HIS = [
    [BACK, [2, 3, 4, 7, 12, 18, 22, 22, 14, 18, 22, 20, 15, 12, 9]],     // heavy down the back, a hair at the shoulder
    [KNEEBACK, [9, 11, 13, 14, 11, 8, 6]],                                // back of the knee, calf
    [[[287, 852], [316, 850], [344, 836], [362, 814]], [16, 9, 4, 1.5]],   // the fold under the buttock
    [ARM, [2, 9, 15, 17, 15, 20, 15, 9, 4]],                            // his arm: one S, heaviest under the elbow
    [FOREARM, [2, 5, 7, 6, 6, 4]],
    [[[390, 248], [364, 236], [343, 256], [344, 286], [362, 304], [382, 294]], [4, 7, 9, 9, 7, 2]], // his ear
    [[[372, 262], [362, 274], [372, 284]], [2, 4, 1.5]],
    [[[382, 306], [400, 336], [432, 354], [468, 358], [494, 346]], [2, 5, 7, 5, 1.5]],     // his jaw, bowed into her neck
  ];
  const HERS = [
    [RIBS, [2, 4, 6]],
    [HIP, [2, 8, 7, 5, 5, 6, 6, 6]],
    [[[506, 318], [526, 328], [548, 320]], [1.5, 4, 1.5]],                 // her closed eye
    [[[607, 992], [615, 1030], [609, 1066]], [1.5, 4, 1.5]],               // her knee
    [[[566, 746], [553, 792], [546, 846]], [2, 4, 2]],                     // her belly, behind his hip
    [HERUPPER, [2, 3, 5, 9, 11, 7]],
    [HERBREAST, [1.5, 3, 6, 8]],
    [HERFOLD, [3, 6, 9, 11, 2]],
    [HERFORE, [5, 12, 16, 14, 10, 7]],                                    // her forearm lies over his arm: the heaviest of hers
    [[[395, 441], [362, 436], [336, 439], [322, 447]], [5, 5, 4, 3]],      // her hand on his back
    [[[396, 456], [364, 455], [340, 458], [322, 447]], [7, 6, 5, 3]],
    [[[352, 446], [336, 448]], [2, 2]],
  ];
  // the shadow under his jaw, on her wrist: two claws, as in the plate
  const SHADOW = [
    [[[404, 380], [438, 370], [468, 384], [486, 416], [493, 450]], [2, 11, 18, 11, 2]],
    [[[406, 402], [416, 426], [434, 448]], [2, 8, 2]],
  ];
  // the edge they share from his hip to the floor: heavy in the fork, a hair at the knee
  const SHARED = [[FRONT, [8, 22, 14, 8, 5, 9, 10, 6, 5, 5]]];
  for (const set of [HIS, SHARED, HERS, SHADOW]) items.push(fill(set.map(([pts, ws]) => gouge(pts, ws))));

  return { box: [0, 0, W, H], inks: { ink, paper }, items };
}

if (process.argv[1] && process.argv[1].endsWith('panel.mjs')) console.log(stats(draw().items));
