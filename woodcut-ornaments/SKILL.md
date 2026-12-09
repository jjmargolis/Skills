---
name: woodcut-ornaments
description: Draw vector ornaments and app icons in a two-ink woodcut style (fleurons, rules, tailpieces, launcher icons) from code, built only of straight lines and circular arcs. Shows a cutsheet of coded options, iterates on the person's picks, then exports SVG, inline SVG or Android VectorDrawable. Use when asked for an icon, logo mark, fleuron, divider or decorative ornament in a woodcut, engraved or letterpress look.
---

# Woodcut ornaments

A geometry kit and a working loop for drawing ornaments by program. Every outline is a chain of straight lines and circular arcs, so a drawing is a few hundred points, scales to any size, and exports unchanged to SVG and to Android's VectorDrawable. The person steers by picking from a sheet of options; the code is the single source for every size and format.

Needs Node 18 or later and Playwright's Chromium for previews. No packages to install.

| File | What it holds |
|---|---|
| `kit.mjs` | Geometry: vectors, line and arc segments, tangent arcs, the `Turtle`, exact parallel curves (`offset`, `strokeOutline`), tapered `gouge` cuts, transforms, path data |
| `parts.mjs` | Motifs: `sunRays`, `smallSun`, `leaf`, `sprig`, `palmate`, `grapes`, `tendril`, `rinceau`, `loops`, `swell`, `lozenge` |
| `scene.mjs` | Paths to inked items (`pen`), items to SVG (`ornamentSvg`, `inlineSvg`, `iconSvg` with launcher masks), `stats` |
| `vd.mjs` | Items to VectorDrawable XML, and the XML back to SVG |
| `render.mjs` | PNG screenshots and a pixel comparison, through Chromium |
| `cutsheet.mjs` | Renders a sheet of coded options: `node cutsheet.mjs <sheet.mjs> <out.png>` |
| `check-vd.mjs` | Writes an icon's Android layers and proves them against the preview: `node check-vd.mjs <module.mjs> <export> <out-dir>` |
| `examples/woodshed/` | A complete project: a fiddle-and-bow launcher icon and a family of fleurons for a phone app |

Copy the folder into the working directory, write the project's own designs beside `examples/`, and import the kit from there.

## 1. Take the brief

Ask for, or settle from what was given:

- **A reference image** for the style, and its two colours: one ink, one paper. Sample them from the reference.
- **The subject**, and which of the reference's symbols are welcome. A source image carries meanings (religious, national, a slogan); ask which the person wants before drawing or dropping any.
- **Where each piece goes and how big it is there**, in real pixels or dp. For app ornaments, look at screenshots of the app first and list the empty spaces; an ornament goes in space that is neither content nor a control.

## 2. Draw the options

Write each option as a function that returns an ornament `{items, w, h}` (a box centred on the origin, y down) or an icon `{layers: {background, foreground, monochrome}}` on the 108 dp adaptive canvas.

```js
import { v, rad, mirrorX } from './kit.mjs';
import { rinceau, lozenge } from './parts.mjs';
import { pen } from './scene.mjs';

export function vine(ink, paper) {
  const { fill, cut, line } = pen(ink, paper);
  const r = rinceau(v(13, 3), [20.5, 18, 15.5, 13, 10.5], { hugR: 4.4 });   // right half
  const both = ps => [...ps, ...mirrorX(ps)];
  return { w: 200, h: 44, items: [line(both(r.strokes), 1.25), fill(both(r.blades)),
    fill([lozenge(v(0, 2), 5.4, 7.4)]), cut([lozenge(v(0, 2), 2, 2.8)])] };
}
```

Items paint in order. `fill` and `line` lay ink; `cut`, and `line` in the paper colour, carve back into it, which is what gives the woodcut look. A clipped group is `{clip: [paths], items: [...]}`.

How to draw with the kit:

- **Walk it.** `new Turtle(p, heading).line(d).arc(r, turn).arcTo(q)` keeps every arc starting in the current heading, so the chain is smooth by construction.
- **Join at a tangent.** `arcFromTangent(p, heading, q)` and `arcToTangent(p, q, heading)` give the one arc that leaves or arrives in a given direction; `segHeading(seg, t)` reads the direction to hand on. `arcSag(p, q, sag)` is the arc for a known bulge.
- **Spirals** are arcs of a fixed turn with the radius shrunk each step (`tendril`).
- **Thickness is geometry.** `offset(path, d)` is the exact parallel curve, again lines and arcs; `strokeOutline` and `gouge` build bands and tapering cuts from it.
- **Subject parts in real units.** Model a real object in millimetres from its real measurements, then place it with one transform (`xf.compose`, `xf.basis`). See `examples/woodshed/fiddle.mjs` and `bow.mjs`.

## 3. Show a cutsheet

Put three to six options per question on one sheet, each under a code: a letter for the group and a number for the option (`C2`, `T4`). A refinement of an option adds a suffix (`T4a`, `F2`). **A code is a name for good**: never renumber, and never reuse the code of a rejected option.

A sheet module default-exports `{title, sub, groups: [{title, sub, cols, ground, options: [{code, name, note, big, small}]}]}`. `big` is the option drawn large; `small` is the same drawing at the exact size it will be used, because a design is chosen at the size it will be seen. For icons, show both launcher masks (`squircle`, `circle`) and set `ground` to a wallpaper. Put `stats` and, for icons, the reach against the 33 dp safe radius in the note.

```bash
node cutsheet.mjs my-sheet.mjs sheet.png
```

Look at the PNG before sending it. Send the sheet with one line per option and a recommendation, and ask for a pick by code.

## 4. Iterate in small steps

The person answers with a code and comments ("F2, more rays, all else the same"). Then:

- Change only what was asked. What they praised is frozen.
- Offer three takes on the changed thing, on a small sheet, under new codes.
- When every option in a group is rejected, read the reason and draw three new ones; do not resubmit variations of what was refused.
- Keep every option in the code, picked or not, so any sheet can be rebuilt.

## 5. Export

- **SVG file:** `ornamentSvg(f, px)` or `iconSvg(layers, {px, mask})`.
- **Inline SVG for a web UI:** `inlineSvg(f, {ink, paper, id})`. Ink becomes `currentColor`; cut-backs get class `cut` or `cut-line` for the stylesheet to paint in the page colour, so one drawing follows any theme. Build the ornament with two colours nothing else uses and pass the same two here.
- **Android launcher icon:** `node check-vd.mjs my-icon.mjs myDesign out/` writes `ic_launcher_background.xml`, `ic_launcher_foreground.xml` and `ic_launcher_monochrome.xml`, reads each back, renders it under Android's defaults and compares it with the preview pixel for pixel. It exits 1 on any difference. Ship only files that report `identical to the preview`.

The app receives the generated files only. The generator stays out of the app's repository; mark each output as generated and say where it is regenerated.

## Rules

1. **Every join is tangent.** A branch leaves its stem in the stem's own direction and then turns tighter; a scroll continues the arc it grows from. A kink at a joint is the first thing an eye finds. Build joins with the tangent constructors, never by placing two curves near each other.
2. **Real-world scale.** Parts shown together share one scale. If a whole object will not fit at that scale, show one end of it at true size instead of shrinking it.
3. **Keep clear of touch targets.** An ornament is decoration: `pointer-events: none`, `aria-hidden="true"`, and placed where nothing is tapped.
4. **Hide it below its minimum size.** Give each ornament a fixed size and a minimum room; when the room is smaller, remove it. Never squeeze or scale it down to fit. In CSS, a container query on the slot does this.
5. **Ornaments in one place share one language.** Reuse the same leaf, the same spiral ratio, the same line weight across a family, so a small piece reads as a cutting of a large one.
6. **Every mark needs a reason.** A dot or bud belongs where the structure puts one (the centre, a joint). Avoid a lone blob on a thin wavy tail.
7. **Few points.** Prefer the design with fewer paths when two read the same at actual size; detail under two pixels at the real size is left out.
8. **Icons stay inside the safe zone.** The figure fits the 66 dp circle of the 108 dp canvas; the background fills the canvas. The themed layer is one opaque colour: what the two-tone drawing inks becomes a hole, and a figure passing behind another is cut back by a gap.

## The worked example

`examples/woodshed/` is the project this skill was drawn from, kept runnable:

```bash
cd examples/woodshed
node ../../cutsheet.mjs icon-sheet.mjs icon-cutsheet.png           # icon: A to F, then F1 to F3
node ../../cutsheet.mjs fleurons-sheet.mjs fleurons-cutsheet.png   # fleurons: all rounds
node ../../check-vd.mjs icon.mjs designA out/A                     # Android layers, checked
node emit-fleurons.mjs fleurons.js                                 # the app's inline-SVG module
```

`fleurons.mjs` shows a family built from shared parts across six rounds of picks; `icon.mjs` shows the two-tone and single-colour layers and the safe-zone check; `emit-fleurons.mjs` shows the hand-off to an app. The icon source is the state after round two (bow placements F1 to F3).
