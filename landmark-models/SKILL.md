---
name: landmark-models
description: Build real places as small 3D models in code (a landmark, a shopfront, a room, a food stall) in true metres, from mapped outlines and photos, with a record of what is sourced and what is guessed; then check, preview and fit them into a 3D map, split a whole city between modellers, and draw app icons from the models. Use when asked to model a building or landmark in 3D, add 3D models or model icons to a map or app, or plan a set of them.
---

# Landmark models

One model is one small JavaScript file that draws a real place out of triangles, at true size, standing at its real position. It runs in Node and in the browser with no packages, repaints when the palette changes, and has a far version and a close version so a map stays fast.

Needs Node 18 or later, and Playwright's Chromium for pictures. Copy this folder into the project and write the models in a folder of their own.

| File | Use |
|---|---|
| `modelkit.js` | The shapes and colour roles. Read it before the first model |
| `model.mjs` | Checks a model and draws it from four sides |
| `cuts.mjs` | Two large views for comparing with photos |
| `icons.mjs` | A sheet of small icons drawn from the models |
| `render.mjs` | The cameras and the drawing behind those three |
| `examples/clock-tower.js` | An invented building to copy, with its surroundings in `clock-tower.near.json` |
| [CITY.md](CITY.md) | More than about ten models, several modellers, or fitting models into a map |

Use relief-map for the ground, streets and ordinary buildings under the models, and model-cutsheet to judge models beside photos.

## 1. Find out what the place is

Work from the most reliable source for each question, and write down which one you used:

| Question | Source, best first |
|---|---|
| Outline and position | OpenStreetMap or Overture Maps building outlines |
| Height | A published figure; the mapped height or floor count; proportions measured on a photo that shows something of known size; satellite height data |
| Counts and materials | Photos opened and looked at; architectural descriptions; a heritage listing |
| Which way the front faces | The outline, plus what stands behind the building in a photo |

Known traps:

- Satellite heights average a courtyard in with its roofs, so a building with a court reads low.
- A map pin can fall between two outlines. Match height, corner shape and neighbours to a photo before choosing, and record the choice.
- Sources disagree on heights and floors. Name the figure used and the one rejected.
- Thumbnails settle shape, colour and arrangement. Measure from full-size pictures.
- A photo with no stated licence is for looking only: compare against it, keep it out of the repo and the app, and trace nothing from it. A pattern traced from a licensed photo needs that photo's credit wherever the model is shown.

## 2. Keep the record

`SOURCES.md` beside the models has one row a model:

| Model | Read | Guessed |
|---|---|---|
| `clock-tower` | Outline (OpenStreetMap). Tower 32 m: [town history](https://example.org/tower). Arches, clock faces, copper cap: [photo](https://example.org/photo), CC BY 4.0 | Hall height, the back wall, window count on the east side |

**Read** means that you opened the page and it says so. Everything else is **Guessed**, including what you remember. For more than ten models, also keep `evidence.json` with one word for each id: `photos`, `one-photo`, `described` or `guessed`. A script can count it, so the guessed share is always known. State at the top how many models were compared with a photo. When a whole front is invented to suit its street, say so in those words. Tell the user the biggest guesses with each delivery.

## 3. Write the model

```js
export default {
  id: 'clock-tower',             // the file name, without .js
  place: 'market-hall',          // the app's id for this place, or null for scenery
  name: 'Market hall and clock tower',
  at: [0, 0],                    // longitude, latitude of the model's origin
  turn: 30,                      // which way the front faces: 0 south, 90 east, 180 north, 270 west
  reach: 17,                     // metres from the origin to the farthest corner
  level: 'street',               // 'street' for a building, 'close' for a room or an object
  clears: [[-16, 7], [10, 7], [10, -9], [-16, -9]],   // mapped buildings this replaces: metres round the origin, or a ring
  icon: { yaw: 30, pitch: 20, draw: k => tower(k) },  // optional: the part that makes the best small icon
  draw(k, close) { /* ... */ },
};
```

- **Units** are metres at true size. The map does any stretching.
- **Axes:** x to the model's right, y up, z toward its front. The origin is on the ground.
- **Outlines:** trace the real one with `k.prism(ring, y, h, role)`, and dress its sides with `k.wall(ring, i, width => ...)`, which puts x along the wall and z out of it.
- **Corners** run counterclockwise seen from outside.
- **Colour:** name a role such as `'brick'`. A missing colour becomes a new role in `modelkit.js`, added once for every model.
- **People** (`k.person`) give scale. Leave signs blank, logos off, and nobody recognizable, so a published map uses nobody's trademark or likeness.

| Level | `draw(k, false)`, seen from afar | `draw(k, true)`, seen close |
|---|---|---|
| `street` | up to 2,500 triangles; 300 to 1,000 is usual | up to 12,000 |
| `close` | not used | up to 9,000 |

Spend triangles in this order: the silhouette, then the one feature people know the place by, then rhythm (bays, arches, floors), then doors and people. Draw both versions with the same functions and skip the small parts when `close` is false, so they agree.

A row of similar buildings shares one helper file that dresses any outline in a period style from its width and height. A file without a default export is a shared piece, and the tools pass over it.

## 4. Check, look, fix

```bash
node model.mjs clock-tower.js --near clock-tower.near.json --png out/clock-tower.png
```

The check covers the file's fields, triangle counts, size against `reach`, and stray geometry. The picture shows the model from above, from the street, from behind, and its far version among its real neighbours. `--near` is `{ at: [lng, lat], buildings: [{ foot, top, ring: [[east, south], ...] }] }` in metres round `at`, cut from the same outlines the map uses.

Look at every picture. Ask: would someone who knows the place name it from the far version? Does it sit in its plot, clear only its own building, and stand right against its neighbours? Then compare it with photos using model-cutsheet, and fix what that shows without asking.

## 5. Icons

```bash
node icons.mjs models icons.webp
```

This draws one 96 px icon for every `place` on a transparent sheet, with `icons.json` giving each one's position. A whole building turns to mush at that size, so name its best part in `icon`: the tower, the dome, the dish. For a place whose building says little, make a file with `iconFor: ['place-id']` that draws one telling object, such as a coffee pot for a café. Look at the sheet at real size on a pale and a dark ground. Run it again after any change to a model, a role or the palette.

## 6. Deliver

Send the picture or cutsheet with the count of models, the share compared with photos, and the weakest guesses. A finished model passes the check, has been looked at from all four sides, and has its row in `SOURCES.md`.
