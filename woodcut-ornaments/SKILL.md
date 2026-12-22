---
name: woodcut-ornaments
description: Draw anything in a two-ink woodcut style by writing it as math (an object, a building, an ornament, a star pattern, an icon, a scene from a photo), every outline an exact chain of straight lines and circular arcs computed in code, never generated. Draws six independent takes on one cutsheet (two of a building or place, modelled as solids under one sun), iterates on the person's pick, then exports SVG, inline SVG or Android VectorDrawable. Use when asked to draw, sketch, or make an icon, mark, fleuron, pattern or illustration in a woodcut, engraved or letterpress look, or when asked for woodchip (this skill's nickname).
---

# Woodcut ornaments

Drawing by writing math, as interpretation. Each picture is one idea, decided before a line is cut, then built as code from the subject's own construction, in its real measurements, as lines and circular arcs. Lines and arcs are exact under moving, turning, mirroring and scaling; every other curve (a conic, a spiral, a member seen through a camera, the edge of a swelling cut) is written as a function and fitted with tangent arcs to a tenth of a pixel. Shapes combine exactly (union, subtract, clip), so a cut, a strap or a shaded plane is again lines and arcs. Tone is line width. One drawing's code is the single source for every size and format.

Needs Node 18 or later and Playwright's Chromium. No packages to install. Copy the folder into the working directory and write each project in a folder of its own.

## The layers, and when to read each

Each module's opening comment says what it is for and lists its exports. Read that header; read a function's body only when you need how it works. Load a layer only when the task needs it.

| Layer | Read | When |
|---|---|---|
| **Method** | `DRAWING.md`, `kit.mjs`, `scene.mjs` | Every drawing. Lines, arcs, the `Turtle`, tangent joins, offsets, transforms; the drawing model and the rules |
| **Curves** | `fit.mjs` | A curve that is not a line or a circle: parabola, ellipse, conic, clothoid, Bézier, any curve through a map, a stroke whose width varies (`band`) |
| **Shapes** | `region.mjs` | Shapes that overlap, cut or interlace: `union`, `subtract`, `intersect`, `clip` (lines laid into a shape) |
| **Fields** | `field.mjs` | Texture and form: lines that follow a flow or a form's contours (water, hair, a face, a nebula), marks scattered at a density (foliage, stars, stones) |
| **Tone** | `tone.mjs` | Grey, shading, light: planes and members shaded with lines whose width is the tone |
| **Space** | `space.mjs` | A subject whose geometry is the point: model it in 3D in real units and draw it through a camera |
| **Places** | `PLACES.md`, `block.mjs`, `props.mjs` | A building, street, garden or room: solids in metres under one sun, looked at in gray, then cut |
| **Pattern** | `pattern.mjs` | Symmetry and tessellation: rosettes, lattices, Archimedean and Laves tilings, Penrose, hyperbolic {p,q}, Truchet; Islamic star patterns and their weave |
| **Motifs** | `parts.mjs` | Ornament: `sunRays`, `leaf`, `sprig`, `palmate`, `grapes`, `tendril`, `rinceau`, `loops`, `swell`, `lozenge`. Growth: `tree` (forks by Leonardo's rule), `marks` (foliage and grass), `frond` (fern) |
| **Reference** | `REFERENCE.md`, `image.mjs`, `values.mjs` | Drawing from a photo: read its essence and masses, measure its values, compare the drawing's; fit a camera only where placement is the point |
| **Output** | `check.mjs`, `targets/`, `cutsheet.mjs` | Showing the sheet and exporting files (this file says how) |

The brief names the layers a drawing needs (section 1), so each run loads those and no others.

## 1. Take the brief, and say what happens next

The first message says, in one line: *"I'll draw six independent takes on this and show them on one sheet for you to pick from or edit. Say so if you want fewer or just one."* Then go ahead unless stopped. A building or place, or a set of several drawings, gets two takes of each: say that instead, and follow `PLACES.md` in place of section 2.

Settle the brief from what was given, asking only for what is missing:

- **The subject**, from a photo or a description. Say what you take it to be in one line. Look up its real construction and measurements (spans, heights, counts, proportions) and cite them; mark anything from memory as such.
- **The reference, read closely**: the angle, the light, what is in front and behind, what is cropped, the textures, the details that make it this one. From a photo, also its values (`node values.mjs photo.png`): where the darks, middles and lights lie and where the light comes from.
- **The intent**: the mood, what a viewer should notice, and the inspiration (a print tradition, an artist, the person's own reason). Ask if it isn't given; it decides more than the geometry does.
- **The view**: elevation, plan, three-quarter, or the photo's own angle.
- **Two colours**, one ink and one paper, sampled from the reference or chosen with the person.
- **Where it goes and how big it is there**, in real units (px, dp, mm). This sets the smallest detail worth drawing and the fitting tolerance.
- **Which symbols are welcome.** Ask before drawing or dropping any religious, national or political sign the source carries.
- **Layers**: the rows of the table above this drawing needs, beyond Method. Nearly every woodcut needs Curves (`band`, for lines that swell and lift) and Tone.

Write the settled brief to `brief.md` in the project folder. It is the one prompt all six runs get.

## 2. Six independent runs

Fork after the brief, before any geometric choice: six runs of one brief give six readings of the subject; forking later gives six tweaks of one idea. Start six subagents in parallel (the Agent tool), each with the same instructions and none able to see the others:

> Read `brief.md`, `DRAWING.md`, the headers of `kit.mjs` and `scene.mjs`, and the header of each module the brief's Layers line names (and `REFERENCE.md` if it names Reference). Make your own reading: write the one idea and the masses at the top of your file, then draw the subject from its construction, in real units, placed with one transform. Write `panel-N.mjs` exporting `draw(ink, paper)` that returns a drawing with `inks` set. Run `node check.mjs panel-N.mjs draw out/N`, fix anything that fails, and look at `out/N/preview.png` (the drawing at 360, 64 and 40 px; set other widths with `--see`). Reply with one line on your idea and its `stats`, and, where the drawing names `regions`, its mean tone error from `values.mjs`.

The brief carries the research, so no run repeats it. Where subagents are not available, draw the six one after another, each finished before looking at the others, and say they are not fully independent.

Panels take the codes of their round: `A1` to `A6`, then `B1` to `B6` for a fresh six.

## 3. Show the cutsheet

A sheet module default-exports `{title, sub, groups: [{title, sub, cols, ground, options: [{code, name, note, big, small}]}]}`. `big` is the panel drawn large (`drawingSvg(f, px)`); `small` is the same drawing at the size it will be used, because a design is chosen at the size it will be seen. Put `stats` in the note.

```bash
node cutsheet.mjs sheet.mjs sheet.png
```

Look at the PNG before sending it. Send the sheet with one line per panel and a recommendation, and ask for a pick by code, or an edit.

## 4. Iterate in small steps

The person answers with a code and comments ("A4, lighter deck, all else the same"), or edits a panel's code. Change only what was asked; what they praised is frozen. Offer three takes on the changed thing on a small sheet (`A4a`, `A4b`, `A4c`). When all six are rejected, add the reason to `brief.md` and run the next round. A code is a name for good: never renumber or reuse one, and keep every panel so any sheet can be rebuilt.

## 5. Export

```bash
node check.mjs drawing.mjs draw out/
```

writes every file the drawing allows and checks each one, plus `preview.png` at the widths in `--see`; it exits 1 on any failure, and only what it passes ships.

| Target | Writer | Checked against |
|---|---|---|
| SVG file | `svgFile(f, {title, about})` | a browser's SVG renderer |
| Inline SVG, themed by the page's CSS | `inlineSvg(f, {ink, paper, id})`: ink becomes `currentColor`, cut-backs get class `cut` / `cut-line` | the page's stylesheet, `inlineCss(ink, paper)` |
| Android drawable | `vectorDrawableOf(f, {dp})` | Android's defaults (miter join, butt cap, nonzero fill) |
| Android launcher icon | `{layers: {background, foreground, monochrome}}` on the 108 dp canvas, `vectorDrawable` and `adaptiveIcon()` | as above, layer by layer, plus `launcher.png` |

Each file is checked three ways: every outline, read back by an independent parser, lies within a tenth of a pixel of the exact geometry; the file as its target draws it matches the exact geometry with no pixel flipped to the other colour; and the drawing's own `checks` pass.

Where a file must draw the same everywhere (launcher icons, themed layers), finish as **plain fills**: every item a filled shape, built with `region.mjs` (strings and channels subtracted, openings as holes), nothing stroked, painted over or clipped.

The written files go wherever they are used; the drawing code stays in the project. Mark each output as written by code and say where it is rewritten (`about`).
