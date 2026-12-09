---
name: woodcut-ornaments
description: Draw anything in a two-ink woodcut style by writing its geometry as code (an object, a building, an ornament, an icon), built only of straight lines and circular arcs. Draws six independent takes on one cutsheet, iterates on the person's pick, then exports SVG, inline SVG or Android VectorDrawable, each file proved against the exact geometry. Use when asked to draw, sketch, or make an icon, mark, fleuron or illustration in a woodcut, engraved or letterpress look.
---

# Woodcut ornaments

Drawing by writing math. Every outline is a chain of straight lines and circular arcs, computed from the subject's own construction and measurements, so a drawing is a few hundred numbers that scale to any size. Six independent runs of the same brief give six takes; the person picks one or edits one; the code is the single source for every size and format, and every written file is proved against the geometry it came from.

Needs Node 18 or later and Playwright's Chromium for previews and proofs. No packages to install.

| File | What it holds |
|---|---|
| `kit.mjs` | Geometry: vectors, line and arc segments, tangent arcs, biarcs, the `Turtle`, exact parallel curves (`offset`, `strokeOutline`), tapered `gouge` cuts, transforms, path data |
| `parts.mjs` | Motifs: `sunRays`, `smallSun`, `leaf`, `sprig`, `palmate`, `grapes`, `tendril`, `rinceau`, `loops`, `swell`, `lozenge` |
| `scene.mjs` | Paths to inked items (`pen`), items to SVG markup, the drawing model, `stats` |
| `targets/svg.mjs` | `svgFile` (a standalone file) and `inlineSvg` (themed by the page's CSS), each with its reader |
| `targets/android.mjs` | `vectorDrawableOf` (any drawing), `vectorDrawable` and `adaptiveIcon` (launcher icons), launcher masks, each with its reader |
| `prove.mjs` | Writes a drawing to every target and proves each file: outlines, pixels, composition |
| `prove-kit.mjs` | Measures every geometric claim the kit makes, on fixed and seeded random cases |
| `PROOF.md` | Why each claim holds, what each proof shows, and what is not proved |
| `pathcheck.mjs` | An independent reader of written path data |
| `render.mjs` | PNG screenshots and pixel comparison, through Chromium |
| `cutsheet.mjs` | Renders a sheet of coded options: `node cutsheet.mjs <sheet.mjs> <out.png>` |

Copy the folder into the working directory, write each project's drawings in a folder of their own, and import the kit from there. Run `node prove-kit.mjs` once after copying; it must print `all 23 claims hold`.

## 1. Take the brief, and say what happens next

The first message says, in one line: *"I'll draw six independent takes on this and show them on one sheet for you to pick from or edit. Say so if you want fewer or just one."* Then go ahead unless stopped.

Settle the brief from what was given, asking only for what is missing:

- **The subject**, from a photo or a description. Say what you take it to be in one line. Look up its real construction and measurements (spans, heights, counts, proportions) and cite them; mark anything from memory as such. A drawing built from the real numbers reads as the real thing.
- **The reference, read closely.** What the photo or source actually shows: the angle, the light (night, sodium lamps, backlight), what is in front and behind, what is cropped, the textures (rivets, rust, lattice), the details that make it this place and not another.
- **The intent.** The mood (heavy, soaring, quiet, nocturnal), what the piece should make a viewer feel or notice, and its inspiration (a print tradition, an artist, a poster, the person's own reason for choosing the subject). Ask if it isn't given; it decides more than the geometry does.
- **The view**: elevation, plan, three-quarter, or the photo's own angle.
- **Two colours**, one ink and one paper, sampled from the reference or chosen with the person.
- **Where it goes and how big it is there**, in real units (px, dp, mm). This sets the smallest detail worth drawing.
- **Which symbols are welcome.** A source image carries meanings (religious, national, a slogan); ask before drawing or dropping any.

Write the settled brief to `brief.md` in the project folder. It is the one prompt all six runs get.

## 2. Six independent runs

Fork here: after the brief, before any geometric choice. Six runs of one brief give six different readings of the subject; forking later gives six tweaks of one idea.

Start six subagents in parallel (the Agent tool), each with the same instructions and none able to see the others:

> Read `brief.md` and the kit (`SKILL.md` sections 3 and 6, `kit.mjs`, `parts.mjs`, `scene.mjs`). Draw the subject from first principles: work out its construction and write it as geometry in real units, then place it with one transform. Use a part from `parts.mjs` only where the brief's style calls for that motif. Write `panel-N.mjs` exporting `draw(ink, paper)` that returns a drawing, with `inks` set. Run `node prove.mjs panel-N.mjs draw out/N` and fix anything that fails. Reply with one line on what your take is and its `stats`.

Six subagents cost about six times the tokens of one drawing; say so if the person asks. Where the session cannot start subagents, draw the six one after another, each finished before looking at the others, and tell the person they are not fully independent.

The panels take the codes of their round: `A1` to `A6`, then `B1` to `B6` if the person asks for a fresh six.

## 3. Draw with the kit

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
- **Thickness is geometry.** `offset(path, d)` is the exact parallel curve, again lines and arcs; `strokeOutline` and `gouge` build bands and tapering cuts from it. Keep `|d|` under the path's clearance from itself (`PROOF.md` section 3).
- **Model in real units.** Build the subject from its real measurements, then place it with one transform (`xf.compose`, `xf.basis`).

## 4. Show the cutsheet

Put the six panels on one sheet, each under its code. A sheet module default-exports `{title, sub, groups: [{title, sub, cols, ground, options: [{code, name, note, big, small}]}]}`. `big` is the panel drawn large (`drawingSvg(f, px)`); `small` is the same drawing at the exact size it will be used, because a design is chosen at the size it will be seen. Put `stats` in the note.

```bash
node cutsheet.mjs sheet.mjs sheet.png
```

Look at the PNG before sending it. Send the sheet with one line per panel and a recommendation, and ask for a pick by code, or an edit.

## 5. Iterate in small steps

The person answers with a code and comments ("A4, lighter deck, all else the same"), or edits a panel's code themselves. Then:

- Change only what was asked. What they praised is frozen.
- Offer three takes on the changed thing on a small sheet, under the code plus a letter (`A4a`, `A4b`, `A4c`).
- When all six are rejected, add the reason to `brief.md` and run six more as the next round.
- **A code is a name for good**: never renumber, never reuse a rejected code, and keep every panel in the code so any sheet can be rebuilt.

## 6. Export and prove

```bash
node prove.mjs drawing.mjs draw out/
```

writes every file the drawing allows and proves each one. It exits 1 on any failure; ship only what it passes.

| Target | Writer | Proved by reading back with |
|---|---|---|
| SVG file, for print, docs, design tools | `svgFile(f, {title, about})` | a browser's own SVG renderer |
| Inline SVG for a web page, themed by its CSS | `inlineSvg(f, {ink, paper, id})`: ink becomes `currentColor`, cut-backs get class `cut` / `cut-line` | the page's stylesheet, `inlineCss(ink, paper)` |
| Android drawable | `vectorDrawableOf(f, {dp})` | Android's defaults (miter join, butt cap, nonzero fill) |
| Android launcher icon | `{layers: {background, foreground, monochrome}}` on the 108 dp canvas, written by `vectorDrawable` and tied by `adaptiveIcon()` | as above, layer by layer, plus `launcher.png` |

Each file is proved three ways (`PROOF.md` section 5): every outline read back by an independent parser lies within a tenth of a pixel of the exact geometry and turns as drawn; the file as its target draws it matches the exact geometry with no pixel flipped to the other colour; and the drawing's own `checks` pass.

**Finish as plain fills** where a file must draw the same everywhere (launcher icons, themed layers): redraw the picked design so every item is a filled shape, strings and channels become gaps in the outline, an opening becomes a subpath wound the other way (a hole under the nonzero rule), and nothing is stroked, painted over or clipped.

The generated files go to wherever they are used; the generator stays here. Mark each output as generated and say where it is regenerated (`about`).

## Rules

1. **Every join is tangent.** A branch leaves its stem in the stem's own direction and then turns tighter; a scroll continues the arc it grows from. Build joins with the tangent constructors, never by placing two curves near each other.
2. **Real-world scale.** Parts shown together share one scale. If a whole object will not fit at that scale, show one end of it at true size instead of shrinking it.
3. **Every mark needs a reason.** A rivet, bud or dot belongs where the structure puts one (a joint, a panel point, the centre).
4. **Detail under two pixels at the real size is left out.** Prefer the design with fewer paths when two read the same at actual size.
5. **Centre on what the eye reads.** Centre a figure on its axis and a halo on the round it surrounds, measured from the geometry. A bounding box is the wrong centre for a leaning shape.
6. **Pieces in one place share one language.** Same line weight, same spiral ratio, same cut, so a small piece reads as a cutting of a large one.
7. **Decoration keeps clear of what is used.** In a UI an ornament is `pointer-events: none` and `aria-hidden="true"`, sits where nothing is tapped, and is hidden, never squeezed, when its room is smaller than its minimum.
8. **Launcher icons stay inside the safe zone**: the figure fits the 66 dp circle of the 108 dp canvas (`ADAPTIVE.safe`), the background fills the canvas, and the themed layer is one opaque colour.

## Worked project

A complete project, a phone app's launcher icon and its UI fleurons from first sheet to shipped files, is kept outside the skill so the skill stays light: `drawings/woodshed/` in jjmargolis/Skills.
