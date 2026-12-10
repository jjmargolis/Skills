---
name: woodcut-ornaments
description: Draw anything in a two-ink woodcut style by writing it as math (an object, a building, an ornament, an icon), every outline an exact chain of straight lines and circular arcs computed in code, never generated. Draws six independent takes on one cutsheet, iterates on the person's pick, then exports SVG, inline SVG or Android VectorDrawable. Use when asked to draw, sketch, or make an icon, mark, fleuron or illustration in a woodcut, engraved or letterpress look.
---

# Woodcut ornaments

Drawing by writing math. A drawing here is code: points, lines, arcs, offsets and transforms, computed from the subject's own construction and measurements. Nothing is generated or traced; every outline is an exact chain of straight lines and circular arcs, so a drawing is a few hundred numbers that scale to any size and say exactly what they draw. Six independent runs of the same brief give six takes; the person picks one or edits one; the code is the single source for every size and format.

Needs Node 18 or later and Playwright's Chromium for previews. No packages to install.

| File | What it holds |
|---|---|
| `DRAWING.md` | How to draw with the kit, and the rules every drawing keeps. Read it before drawing |
| `kit.mjs` | Geometry: vectors, line and arc segments, tangent arcs, biarcs, the `Turtle`, exact parallel curves (`offset`, `strokeOutline`), tapered `gouge` cuts, transforms, path data |
| `tone.mjs` | Tone as line: `shade` a plane, `member` a band, from guides (`rule`, `follow`) and tone functions (`flat`, `ramp`, `glow`, `crossed`) |
| `values.mjs` | Measures a reference photo's tones, region by region, and how close a drawing's tones come to them |
| `fit.mjs` | `fit(curve, tol)`: any smooth curve `t -> point` as tangent arcs within `tol` |
| `space.mjs` | 3D models drawn as a photo sees them: `camera`, `fitCamera` (pose, lens and unknown dimensions from points measured on the photo), `segment3`, `curve3`, `face` |
| `parts.mjs` | Motifs: `sunRays`, `smallSun`, `leaf`, `sprig`, `palmate`, `grapes`, `tendril`, `rinceau`, `loops`, `swell`, `lozenge` |
| `pattern.mjs` | Symmetry and tessellations: `rosette`, `orbit`, `lattice`, the 7 Archimedean `TILINGS`, their `dual`s, `penrose` rhombs, `hyperbolic` {p,q} in the Poincaré disk, `truchet` arcs; star patterns on any of them by Hankin's method (`hankin`, `strands`, `weave`, `straps`). `node pattern.mjs` checks every tiling closes up |
| `scene.mjs` | Paths to inked items (`pen`), items to SVG markup, the drawing model, `stats` |
| `targets/svg.mjs` | `svgFile` (a standalone file) and `inlineSvg` (themed by the page's CSS), each with its reader |
| `targets/android.mjs` | `vectorDrawableOf` (any drawing), `vectorDrawable` and `adaptiveIcon` (launcher icons), launcher masks, each with its reader |
| `check.mjs` | Writes a drawing to every target and checks each file draws what the code says |
| `pathcheck.mjs` | An independent reader of written path data |
| `render.mjs` | PNG screenshots and pixel comparison, through Chromium |
| `cutsheet.mjs` | Renders a sheet of coded options: `node cutsheet.mjs <sheet.mjs> <out.png>` |

Copy the folder into the working directory, write each project's drawings in a folder of their own, and import the kit from there.

## 1. Take the brief, and say what happens next

The first message says, in one line: *"I'll draw six independent takes on this and show them on one sheet for you to pick from or edit. Say so if you want fewer or just one."* Then go ahead unless stopped.

Settle the brief from what was given, asking only for what is missing:

- **The subject**, from a photo or a description. Say what you take it to be in one line. Look up its real construction and measurements (spans, heights, counts, proportions) and cite them; mark anything from memory as such. A drawing built from the real numbers reads as the real thing.
- **The reference, read closely.** What the photo or source actually shows: the angle, the light (night, sodium lamps, backlight), what is in front and behind, what is cropped, the textures (rivets, rust, lattice), the details that make it this place and not another.
- **Its values.** For a photo, run `node values.mjs photo.png` and say in a line or two where the darks, middles and lights lie and where the light comes from. Every run draws to these values (DRAWING.md, Tone and shading).
- **The intent.** The mood (heavy, soaring, quiet, nocturnal), what the piece should make a viewer feel or notice, and its inspiration (a print tradition, an artist, a poster, the person's own reason for choosing the subject). Ask if it isn't given; it decides more than the geometry does.
- **The view**: elevation, plan, three-quarter, or the photo's own angle.
- **Two colours**, one ink and one paper, sampled from the reference or chosen with the person.
- **Where it goes and how big it is there**, in real units (px, dp, mm). This sets the smallest detail worth drawing.
- **Which symbols are welcome.** A source image carries meanings (religious, national, a slogan); ask before drawing or dropping any.

Write the settled brief to `brief.md` in the project folder. It is the one prompt all six runs get.

## 2. Six independent runs

Fork here: after the brief, before any geometric choice. Six runs of one brief give six different readings of the subject; forking later gives six tweaks of one idea.

Start six subagents in parallel (the Agent tool), each with the same instructions and none able to see the others:

> Read `brief.md`, `DRAWING.md`, `kit.mjs` and `scene.mjs`. Draw the subject from first principles: work out its construction and write it as geometry in real units, then place it with one transform. Read `tone.mjs` and `values.mjs` when drawing from a photo or when the brief asks for tone or shading. Read `parts.mjs` only if the brief's style calls for one of its motifs (`sunRays`, `smallSun`, `leaf`, `sprig`, `palmate`, `grapes`, `tendril`, `rinceau`, `loops`, `swell`, `lozenge`), and `pattern.mjs` only if it calls for a tiling, star pattern or repeat. Write `panel-N.mjs` exporting `draw(ink, paper)` that returns a drawing, with `inks` set. Run `node check.mjs panel-N.mjs draw out/N` and fix anything that fails. Reply with one line on what your take is, its `stats`, and, from a photo, its mean tone error from `values.mjs`.

Each run reads about 29 KB (brief, `DRAWING.md`, `kit.mjs`, `scene.mjs`) before it draws, so six runs cost about six times the tokens of one drawing; say so if the person asks. The brief carries the researched facts, so no run repeats the research. Where the session cannot start subagents, draw the six one after another, each finished before looking at the others, and tell the person they are not fully independent.

The panels take the codes of their round: `A1` to `A6`, then `B1` to `B6` if the person asks for a fresh six.

## 3. Show the cutsheet

Put the six panels on one sheet, each under its code. A sheet module default-exports `{title, sub, groups: [{title, sub, cols, ground, options: [{code, name, note, big, small}]}]}`. `big` is the panel drawn large (`drawingSvg(f, px)`); `small` is the same drawing at the exact size it will be used, because a design is chosen at the size it will be seen. Put `stats` in the note.

```bash
node cutsheet.mjs sheet.mjs sheet.png
```

Look at the PNG before sending it. Send the sheet with one line per panel and a recommendation, and ask for a pick by code, or an edit.

## 4. Iterate in small steps

The person answers with a code and comments ("A4, lighter deck, all else the same"), or edits a panel's code themselves. Read `DRAWING.md` before changing a drawing, then:

- Change only what was asked. What they praised is frozen.
- Offer three takes on the changed thing on a small sheet, under the code plus a letter (`A4a`, `A4b`, `A4c`).
- When all six are rejected, add the reason to `brief.md` and run six more as the next round.
- **A code is a name for good**: never renumber, never reuse a rejected code, and keep every panel in the code so any sheet can be rebuilt.

## 5. Export

```bash
node check.mjs drawing.mjs draw out/
```

writes every file the drawing allows and checks each one. It exits 1 on any failure; ship only what it passes.

| Target | Writer | Checked by reading back with |
|---|---|---|
| SVG file, for print, docs, design tools | `svgFile(f, {title, about})` | a browser's own SVG renderer |
| Inline SVG for a web page, themed by its CSS | `inlineSvg(f, {ink, paper, id})`: ink becomes `currentColor`, cut-backs get class `cut` / `cut-line` | the page's stylesheet, `inlineCss(ink, paper)` |
| Android drawable | `vectorDrawableOf(f, {dp})` | Android's defaults (miter join, butt cap, nonzero fill) |
| Android launcher icon | `{layers: {background, foreground, monochrome}}` on the 108 dp canvas, written by `vectorDrawable` and tied by `adaptiveIcon()` | as above, layer by layer, plus `launcher.png` |

Each file is checked three ways: every outline read back by an independent parser lies within a tenth of a pixel of the exact geometry and turns as drawn; the file as its target draws it matches the exact geometry with no pixel flipped to the other colour; and the drawing's own `checks` pass.

**Finish as plain fills** where a file must draw the same everywhere (launcher icons, themed layers): redraw the picked design so every item is a filled shape, strings and channels become gaps in the outline, an opening becomes a subpath wound the other way (a hole under the nonzero rule), and nothing is stroked, painted over or clipped.

The written files go wherever they are used; the drawing code stays here. Mark each output as written by code and say where it is rewritten (`about`).

## Worked project

A complete project, a phone app's launcher icon and its UI fleurons from first sheet to shipped files, is kept outside the skill so the skill stays light: `drawings/woodshed/` in jjmargolis/Skills.
