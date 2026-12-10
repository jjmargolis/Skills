# Drawing with the kit

A drawing is `{items, w, h}` (a box centred on the origin, y down) or `{items, box: [x, y, w, h]}` for any other frame. It may carry `inks: {ink, paper}` and `checks: () => [{name, ok, detail}]`, the composition rules it must meet.

```js
import { v, Turtle } from './kit.mjs';
import { pen } from './scene.mjs';

export function draw(ink = '#1d2a2a', paper = '#efe6d2') {
  const { line } = pen(ink, paper);
  // an arch: leave heading up and to the right, turn 120° (clockwise on screen, since y is down)
  const arch = new Turtle(v(-80, 30), -Math.PI / 3).arc(92, (2 * Math.PI) / 3).path(false);
  return { w: 200, h: 90, inks: { ink, paper }, items: [line([arch], 3)] };
}
```

Angles follow the maths frame in a y-down drawing, so a positive turn is clockwise on screen.

Items paint in order. `fill` and `line` lay ink; `cut`, and `line` in the paper colour, carve back into it, which is what gives the woodcut look. A clipped group is `{clip: [paths], items: [...]}`.

- **Walk it.** `new Turtle(p, heading).line(d).arc(r, turn).arcTo(q)` keeps every arc starting in the current heading, so the chain is tangent at every join by construction.
- **Join at a tangent.** `arcFromTangent(p, heading, q)` and `arcToTangent(p, q, heading)` give the one arc that leaves or arrives in a given direction; `biarc(p0, h0, p1, h1)` meets both a start and an end direction; `segHeading(seg, t)` reads the direction to hand on; `arcSag(p, q, sag)` is the arc for a known bulge.
- **Spirals** are arcs of a fixed turn with the radius shrunk each step (`tendril`).
- **Thickness is geometry.** `offset(path, d)` is the exact parallel curve, again lines and arcs; `strokeOutline` and `gouge` build bands and tapering cuts from it. Keep `|d|` under the path's clearance from itself: where a path comes back within `|d|` of itself, its parallel folds over, and `offset` does not remove the fold.
- **Patterns** come from `pattern.mjs`. An Islamic star pattern is a tiling and one contact angle: `strands(hankin(patch(TILINGS['4.8.8'], box, xf.scale(edge)), rad(67.5)))`, then `straps(ss, weave(ss), {w, ink, paper, box})` for woven straps, or `line` on the strands for plain lines. Angles near 60° to 75° give the classic stars; the tiling's big polygon sets the star's points (8, 12, 6). Clip the items to the frame. The same star method runs on any convex tiles: `dual` (Laves tilings), `penrose` (aperiodic). Tiles also fill as a chessboard: `hyperbolic(p, q)` with `hyperTile` gives Escher's Circle Limit ground in exact arcs; `truchet` gives Smith's quarter-circle weaves. `rosette` and `orbit` repeat any motif round a centre.
- **Any curve is `fit(curve, tol)`.** A parabola, an ellipse, a curve seen in perspective: write it as `t -> point` and fit it; the arcs meet tangent and stay within `tol`.
- **Match a photo with a camera, not by tracing.** Model the subject in 3D from its real dimensions (`space.mjs`, `P3(x, y, z)`, y up). Measure 8 or more of the model's points on the photo, spread over more than one plane, and fit a camera: `fitCamera([[P3, photoPoint], ...], guess, {free})`, where `guess` is where the photographer stood and looked and `free` holds any dimension the sources do not give. Then draw every member through the camera (`segment3`, `curve3`, `face`). Read the residuals first: they should be measuring error only (a few units). Residuals much larger mean the model or the reading of the photo is wrong (which member is which, which panel point, which way the camera faces); fix that before drawing anything, because no drawing can be right on top of it.
- **Model in real units.** Build the subject from its real measurements, then place it with one transform (`xf.compose`, `xf.basis`).

## Rules

1. **Every join is tangent.** A branch leaves its stem in the stem's own direction and then turns tighter; a scroll continues the arc it grows from. Build joins with the tangent constructors, never by placing two curves near each other.
2. **Real-world scale.** Parts shown together share one scale. If a whole object will not fit at that scale, show one end of it at true size instead of shrinking it.
3. **Every mark needs a reason.** A rivet, bud or dot belongs where the structure puts one (a joint, a panel point, the centre).
4. **Detail under two pixels at the real size is left out.** Prefer the design with fewer paths when two read the same at actual size.
5. **Centre on what the eye reads.** Centre a figure on its axis and a halo on the round it surrounds, measured from the geometry. A bounding box is the wrong centre for a leaning shape.
6. **Pieces in one place share one language.** Same line weight, same spiral ratio, same cut, so a small piece reads as a cutting of a large one.
7. **Decoration keeps clear of what is used.** In a UI an ornament is `pointer-events: none` and `aria-hidden="true"`, sits where nothing is tapped, and is hidden, never squeezed, when its room is smaller than its minimum.
8. **Launcher icons stay inside the safe zone**: the figure fits the 66 dp circle of the 108 dp canvas (`ADAPTIVE.safe`), the background fills the canvas, and the themed layer is one opaque colour.

## Tone and shading

A woodcut has two inks, so grey is made of lines: lines `spacing` apart and `t * spacing` wide read as tone `t` (0 paper, 1 ink). `tone.mjs` draws that exactly; `values.mjs` measures what tone each part of a reference has and what the drawing reads as there.

1. **Name the planes.** Before drawing, split the reference into the few planes the light falls on differently (sky, the underside of a deck, a lit wall, a tower's lit and shaded faces) and give the drawing `regions: {name: [paths]}`. Run `node values.mjs photo.png panel.mjs draw` on the empty drawing: it prints each region's ground tone and its falloff, two points and their tones, ready for `ramp`.
2. **Grounds first.** Lay each plane with `shade(region, ramp(...), {angle, spacing, ink, paper})`, back to front. The ground is the region's median, not its mean, because its highlights and darks are drawn next, as members.
3. **Members on top.** A chord, post or pipe is `member(centre, w, from, to, {ink, paper})`: a band whose lines run along it and darken across it, light on the side the light comes from. Curved members shade with lines that bend with them (`follow`); this is what makes steel read as round or flat.
4. **Check.** Run `values.mjs` on the finished drawing. It prints each region's drawn tone beside the photo's, a grid of where the drawing is too dark (+) or too light (-), and the mean error. Aim under 0.10.

Rules for tone:

- **Lines must read as lines at the real size**: grounds at least 3 px apart there, members at least 1.5 px. Finer, they print as a flat grey screen and the woodcut look goes.
- **Planes are told apart by direction.** Two neighbours of near tone take hatching at least 30° apart, or a cut line between them.
- **Lines run with the form**: along a plane's receding direction, along a member's length, around a curve.
- **Measure tone; don't guess it.** A night photo is mostly dark: drawing its structure as paper on black or black on paper loses the middle values, which is where it lives.
- For a tone a single set of lines cannot hold, cross two sets at `crossed(tone)` each.
