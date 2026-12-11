# Drawing

## Seeing first

A drawing here is an interpretation, made by deciding. Measurement makes it true to the subject; the decisions make it a picture.

1. **One idea.** Write at the top of the drawing's code, in one sentence, what the picture is about: the one graceful curve under heavy iron, a dome seen through a net of branches. Everything serves it; what does not is cut.
2. **Masses before lines.** Design the picture first as two or three flat shapes of ink and paper, and look at it 40 px wide. If it does not read there, no detail will rescue it. Decide which ground is the uncut block: in a night, backlit or interior scene it is the ink, and light is cut out of it.
3. **Simplify by rank.** The big structure is exact, the middle structure simplified, the small becomes texture (a field of lines or marks) or nothing.
4. **Push what carries the idea.** Steepen the curve, deepen the dark behind a lit edge, thin what recedes. Accuracy is the floor, not the aim.
5. **Every line is a cut.** A gouge starts, swells and lifts: give lines a width that changes along them (`band`, `gouge`, `engrave`). A line of one width everywhere reads as a plotter, not a hand. Keep one set of tools per drawing.
6. **Texture is a field.** Foliage, water, cloud, skin and stone are not drawn mark by mark: they are lines following a flow, or marks scattered at a density (`field.mjs`), and the spacing is the tone.

**The voice**, when the brief does not set another: light cut from dark; geometry that shows (true arcs, exact symmetry, a construction legible to someone who looks closely); few lines, each with a reason, following the form; crisp edges, with softness made by spacing, never by blur.

## Drawing with the kit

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

Items paint in order. The first is the paper itself, `ground(box)` from `pen`, so every target shows it. `fill` and `line` lay ink; `cut`, and `line` in the paper colour, carve back into it, which is what gives the woodcut look. A clipped group is `{clip: [paths], items: [...]}`.

- **Walk it.** `new Turtle(p, heading).line(d).arc(r, turn).arcTo(q)` keeps every arc starting in the current heading, so the chain is tangent at every join by construction.
- **Join at a tangent.** `arcFromTangent(p, heading, q)` and `arcToTangent(p, q, heading)` give the one arc that leaves or arrives in a given direction; `biarc(p0, h0, p1, h1)` meets both a start and an end direction; `segHeading(seg, t)` reads the direction to hand on; `arcSag(p, q, sag)` is the arc for a known bulge.
- **Spirals** are arcs of a fixed turn with the radius shrunk each step (`tendril`).
- **Thickness is geometry.** `offset(path, d)` is the exact parallel curve, again lines and arcs; `strokeOutline` and `gouge` build bands and tapering cuts from it. Keep `|d|` under the path's clearance from itself: where a path comes back within `|d|` of itself, its parallel folds over, and `offset` does not remove the fold.
- **Any other curve is a function, fitted.** Write it as `t -> point` and call `fit(curve, tol)` (`fit.mjs`): the result is tangent arcs within `tol`. `curves` has the conic, ellipse, cubic and clothoid (the spiral whose curvature grows steadily, for joins with no jump in curvature); `warp(path, map, tol)` sends any path through any map (a perspective, a bend); `band(path, w, tol)` is a stroke whose width `w(s)` swells and tapers. Take `tol` as a tenth of a pixel at the real size.
- **Shapes combine exactly.** `union`, `subtract`, `intersect` and `clip` (`region.mjs`) cut lines and arcs only where they cross, so results are lines and arcs again. Subtract to carve (a window from a wall, a gap where one strap passes under another), clip to lay lines into a shape.
- **Patterns** come from `pattern.mjs`. An Islamic star pattern is a tiling and one contact angle: `strands(hankin(patch(TILINGS['4.8.8'], box, xf.scale(edge)), rad(67.5)))`, then `straps(ss, weave(ss), {w, ink, paper, box})` for woven straps, or `line` on the strands for plain lines. Angles near 60° to 75° give the classic stars; the tiling's big polygon sets the star's points (8, 12, 6). The same method runs on any convex tiles (`dual`, `penrose`); `hyperbolic(p, q)` gives Escher's Circle Limit ground in exact arcs; `truchet` gives Smith's quarter-circle weaves; `rosette` and `orbit` repeat any motif round a centre.
- **Flow and scatter.** `streamlines(field, region, {spacing})` fills a shape with evenly spaced lines that follow a direction field (`along`, `around`, `radial`, or `levelOf(f)` for contours of any height or shading f); `scatter(region, spacing)` places marks evenly at a density. Either spacing can be a function of position, which is how a field carries tone.
- **A subject in depth is modelled in 3D** (`space.mjs`): points and curves in real units, drawn through a camera, so every member lands where the model puts it.
- **Model in real units.** Build the subject from its real measurements, then place it with one transform (`xf.compose`, `xf.basis`).

## Weight

A drawing is read at its real size and shipped as a file, so its weight is part of the design. `stats(items).kb` gives the path data in KB; a full scene sits well under 200 KB.

- **Fill what is wide, stroke what is thin.** A filled band costs about ten times a stroked line; a twig, a hatch or a leaf mark is a stroke.
- **A texture mark is a few bytes**: one short stroke or one arc. A filled leaf repeated a thousand times reads as bubble wrap and weighs a megabyte.
- **Cut a busy mass out of one dark ground.** Undergrowth, water or a crowd is a single filled shape with motifs cut from it in paper; the ground costs one path and the cuts carry the detail.
- **Grow lines inside the shape they fill.** Run `streamlines` on the region itself, never on the frame and then clip: clipped lines cost the same and draw nothing.
- **Fit to the real size**: a tolerance of a tenth of a pixel there; finer only adds points.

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

A woodcut has two inks, so grey is made of lines: lines `spacing` apart and `t * spacing` wide read as tone `t` (0 paper, 1 ink). `tone.mjs` draws this. Lay the planes first (`shade(region, tone, {angle, spacing, ink, paper})`, back to front), then the members on top (`member(centre, w, from, to, {ink, paper})`: lines along the member, darkening across it, light on the side the light comes from). Curved members shade with lines that bend with them (`follow`).

- **Lines must read as lines at the real size**: grounds at least 3 px apart there, members at least 1.5 px. Finer, they print as a flat grey screen and the woodcut look goes.
- **Planes are told apart by direction.** Two neighbours of near tone take hatching at least 30° apart, or a cut line between them.
- **Lines run with the form**: along a plane's receding direction, along a member's length, around a curve.
- **One light.** Decide where it comes from and shade every plane and member from it.
- For a tone a single set of lines cannot hold, cross two sets at `crossed(tone)` each.

From a photo, the tones are measured, not guessed: see `REFERENCE.md`.
