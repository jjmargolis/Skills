# Buildings and places

A building drawn as outlines looks flat and its geometry drifts, however careful the lines. So a building, a street, a garden or a room is modelled first as solid masses in metres, lit by one sun, and the light decides what is ink. `block.mjs` holds the model, the camera, the sun and the cuts; `props.mjs` adds furniture, rails, boats and lettering.

## Order of work

Cut nothing before step 3 looks right.

1. **Solids.** Walls and roof planes are flat faces, a tree's crown is three to eight overlapping balls, posts are thin boxes, the ground is one face. Take sizes from the real building and mark the ones assumed. A door is about 2.1 m high, which sets the scale when nothing else does. Leave out what the idea does not need.
2. **One sun.** It is a design choice: turn it until one big face is bright, the next is dark, and the cast shadow leads to the idea.
3. **The gray model.** Render `B.gray()` and look at it, full size and 40 px wide. Judge proportions, masses and light here, where a change costs one number. With a reference photo, set the two side by side and compare the angles, the masses and where the shade falls. Show it to the user when the place is one they know.
4. **Cut.** Rule each surface along its own direction: boards up a wall, tiles down a roof, courses along stone. Neighbouring faces take different directions. Openings go on after their wall, from one repeated size.
5. **Two tries, then choose.** Two cuts that differ in a real decision: another viewpoint, another hour, more sky or more ground. Compare them at the size they will be used, pick the one that still reads there, and give the reason in one line. In a set of drawings, carry on with the pick; the user can overrule it later.

## The model

x runs right, y up, z away from the viewer. The frame is 1024 x 683.

```js
// barn.mjs, in a project folder inside the copied skill. One idea: a plain barn split by the sun.
import { block } from '../block.mjs';
const GROUND = [[-60, 0, -30], [60, 0, -30], [60, 0, 80], [-60, 0, 80]], TREE = [[13, 5, 6, 2.6], [15, 4.4, 7, 2.2], [12, 4, 5, 1.9]];
const GABLE = [[0, 4, 0], [8, 4, 0], [4, 7.4, 0]];
// roof slopes: eave left, eave right, ridge right, ridge left, as seen from outside
const ROOF = { left: [[-.4, 3.7, 13.4], [-.4, 3.7, -.4], [4, 7.4, -.4], [4, 7.4, 13.4]], right: [[8.4, 3.7, -.4], [8.4, 3.7, 13.4], [4, 7.4, 13.4], [4, 7.4, -.4]] };

function scene(view) {                                   // steps 1 and 2: everything that stands in the light
  const B = block({ f: 900, ink: '#1d2a2a', paper: '#efe6d2', ...view }), walls = B.box([0, 0, 0], 8, 4, 13);
  B.solid(GROUND, walls.front, walls.left, walls.right, ROOF.left, ROOF.right, GABLE);
  for (const [x, y, z, r] of TREE) B.ball([x, y, z], r);
  return { B, walls };
}
function cut({ B, walls }, side) {                       // step 4: back to front
  B.sky([[300, 120, 180, 60]], { bottom: 380 });
  B.face(GROUND, { gap: .3, lit: .14, shade: .75, edge: 0 });
  B.crown(TREE, { size: 8 });
  B.face(walls[side], { rule: 'u', gap: .25, lit: .2, shade: .85 });
  for (const f of [walls.front, GABLE]) B.face(f, { rule: 'v', gap: .3, lit: .1, shade: .8 });
  B.opening([0, 0, -.02], [1, 0, 0], [0, 1, 0], 2.8, 0, 2.4, 2.9, { bars: [2, 1] });
  B.tiles(ROOF[side]);
  return B.done();
}
const A = { eye: [17, 1.7, -17], look: [6, 3, 4], sun: [-.5, .75, -.7] };      // the sun vector points towards the sun
const Z = { eye: [-9, 1.7, -15], look: [5, 3, 4], sun: [.9, .7, -.45] };
export const gray = () => scene(A).B.gray();             // step 3: write this SVG to a file and look at it
export const drawA = () => cut(scene(A), 'right'), drawB = () => cut(scene(Z), 'left');
```

`node check.mjs barn/barn.mjs drawA out/a` writes and checks a try like any other drawing.

- **Register and draw are two calls.** `B.solid` and `B.ball` say what casts shade and what the gray model shows; `B.face`, `B.tiles`, `B.crown` lay the ink. Anything drawn but not registered casts no shadow.
- **Painting order is depth.** Nothing hides what is behind it on its own: draw from the far hills to the near rail.
- **`lit` and `shade`** are the share of ink in sun and in shade. Keep them at least 0.4 apart, or the sun stops showing.
- **`gap`** is in metres on the surface. Lines closer than about 3 px thin out by themselves with distance.
- **The camera stays level** and the picture shifts instead, so upright lines stay upright. A viewer's eye is 1.6 m up.
- **Path data** for a full scene runs from 50 to 350 KB. Stone and foliage carry most of it: raise their `course` and `size` first.

## Someone else's photo

A photo is evidence about the building: its proportions, openings, roof and setting. Read those, then move the camera to a viewpoint of your own, which costs nothing once the solids exist, and choose your own sun and crop. A drawing that keeps a photo's framing and light can need its owner's permission; say so when the user asks for that. Keep the photo out of the drawing's folder and files.

List what each drawing rests on: which photos or plans, what is measured, what is assumed. When you can't find what a place looks like, draw its street or setting and caption it as that.
