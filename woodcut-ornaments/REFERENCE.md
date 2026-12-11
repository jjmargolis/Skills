# Drawing from a photo

A drawing from a photo captures its essence: the light, the weight, the mood, and the one thing that makes the scene this scene. The photo is evidence to read, not a target to copy. Where the photographer stood, every rivet and every member's exact position matter only as far as they carry that essence.

## Read it

1. **Say the essence in one sentence**: a heavy iron ceiling over a lit street with one graceful arch; a black machine against a burning sky. This becomes the drawing's one idea (DRAWING.md, Seeing first).
2. **See the masses.** Squint: the photo reduced to two or three flat shapes of dark and light. That is the drawing's first design; draw it 40 px wide before anything else.
3. **Measure the values.** `node values.mjs photo.png` prints the photo as a grid of tones, 0 to 9: where the darks, middles and lights lie and where the light comes from. A night photo is mostly dark: drawing its structure as paper on black, or black on paper, loses the middle values, which is where it lives.
4. **Read the structure** that carries the idea: the main lines and where they go, the angle of view, what overlaps what. Simplify the rest by rank: exact, simplified, texture, or gone.

## Read it as fields

`image.mjs` reads the photo once and answers as functions of a point in the drawing's frame, ready for `field.mjs` and `tone.mjs`:

- `img.masses(level, {blur})`: the photo's darks over `level` as closed regions. The blur is the simplifying: at a blur of 2 to 4 % of the frame width, a photo becomes the few masses its picture is built on. Use it for the first design, then decide what to keep.
- `img.direction({blur, spread, calm, firm})`: the way the photo's lines run at each point (with `img.coherence(p)`, how clearly). Hand it to `streamlines` so cut lines follow the grain of a cloud, a nebula, a field of grass. Always give it a `calm` direction (horizontal for a sky or water, `around` a head, the axis of a limb): where the photo has no clear grain, as on skin and flat sky, the raw field swirls into whorls. A face reads better from lines that follow its form as you construct it than from the photo's grain.
- `img.tone(p, blur)`: the tone at a point, for line spacing or width.
- `img.by((r, g, b) => k)`: the same three questions of a colour channel. Trace a figure by what parts it from its ground: skin against a blue room is hue, not value. Its masses are the true outline, so contours are measured, never guessed; its direction runs along the limbs.
- One blurred mask is a dome whose level lines (`levelOf`) run parallel to the outline at every distance: hatching that wraps the form inside, echoes of it outside.

These are evidence, not the drawing. All three at full detail is a photo filter: choose where the photo's own grain is worth following and where a flat mass, a ruled ground or a constructed member says more.

## Draw it, then compare

1. **Name the planes** the light falls on differently (sky, a deck's underside, a lit wall) as `regions: {name: [paths]}` in the photo's frame. `node values.mjs photo.png panel.mjs draw` on a drawing with regions and no items prints each region's ground tone and its falloff, ready for `ramp`.
2. **Grounds, then members** (DRAWING.md, Tone and shading). The ground is a region's median, not its mean, because its highlights and darks are drawn next.
3. **Compare.** `values.mjs` on the finished drawing prints each region's drawn tone beside the photo's and the mean error. Under 0.10 means the masses read as the photo's do. Where the drawing departs on purpose (a pushed dark, a cut light), keep it and say so.

## When placement must be exact

For a subject whose geometry is the point (a bridge's arch, a building's facade, rails in perspective), model it in 3D in real units (`space.mjs`, `P3(x, y, z)`, y up), measure 8 or more of its points on the photo across more than one plane, and fit a camera: `fitCamera([[P3, photoPoint], ...], guess, {free})`. Read the residuals before drawing: a few units is measuring error; much larger means the model or the reading of the photo is wrong. Then draw the members through the camera (`segment3`, `curve3`, `face`). Silhouettes that are not worth modelling (a machine, a tree line, a figure) are a few measured points and `curves.through(points)`, fitted.

What is not part of the idea (cars, people, signs) may be left out. Nothing the photo does not hold is added as fact; what is added for the picture's sake (a pushed light, a simplified mass) is an interpretation, and the panel's note says so.
