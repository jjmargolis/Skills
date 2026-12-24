# A whole city of models

How to split many landmarks between modellers working at once, and fit the results into one map.

## Before anyone models

1. **List the places** in one file: id, name, position, level. Every id has one owner.
2. **Fix the shared kit.** One person owns `modelkit.js`, the limits and the light. Modellers work from a copy and ask the owner for a new colour role; the owner adds it and tells everyone its name.
3. **Cut the surroundings** of every place from the map's own outlines, one `<id>.near.json` each, about 130 m round (more for a large site).
4. **Finish one model of each level** end to end, in the map. It is the example that everyone copies.

## Splitting the work

Split by neighbourhood, five to twenty-five places each: neighbours share outlines, materials and street styles. Give rooms, dishes and other `close` scenes to one modeller, because they share furniture. Settle in writing:

- which side of each boundary a landmark on the edge belongs to;
- ids for a place with both a building and a scene, such as `corner-cafe-street` and `corner-cafe`;
- one folder a neighbourhood, with its own `SOURCES.md`, that only its modeller edits.

Subagents or separate sessions can each take a neighbourhood when the user agrees to the cost. Each one gets the skill, the list of ids it owns, its surroundings files and its folder. Without them, take the neighbourhoods one after another.

Hand over in small batches: three finished models are worth more than ten half done.

## Fitting a model

A model point `(x, y, z)` in metres lands at:

```
east  = x cos(turn) + z sin(turn)
south = z cos(turn) - x sin(turn)
lng   = at.lng + east  / (111320 cos(at.lat))
lat   = at.lat - south / 111320
```

with `y` metres above the ground at `at`. `meshOf(model, close)` packs the triangles for the GPU: 20 bytes a corner, with position as three floats, then normal and colour as three bytes each padded to four.

- Remove each mapped building whose middle falls inside `clears`.
- Draw the far version from a few kilometres and the close version from a few hundred metres. Bring `close` scenes in at the last step, in place of the building that hides them.
- On a slope, build a long site along the measured fall of the ground, and stand a single building on its lowest corner.

One person fits everything. For each batch: copy the files, run the check on all of them, look at each model **in the map** from the usual angle, and build the icons again. Look for:

| Fault | Fix |
|---|---|
| Two models of one place on the same spot | Keep the better one on the map; the other becomes an icon with `iconFor` |
| Trees or paths of the model over the map's own | Widen `clears`, or drop them from the model |
| A neighbour's wall through the model | Tighten the outline, or clear that neighbour if it is part of the place |
| Right alone, wrong beside its neighbours | Recheck the height against its source |
| The front faces the wrong street | Recheck `turn` against a photo |

Then measure the whole set, because a fault of a few metres hides in a picture:

- each outline against its mapped outline, and each height against its source;
- each pair of neighbours, for walls that pass through each other;
- the check itself: shift one model on purpose and confirm that it is caught.

List the misses, worst first. Someone who built none of the models should do this, since a builder repeats their own misreading. If the measurement cannot run, say so in the delivery.

Make each fix in the modeller's own folder and tell them, so the next copy keeps it. When a model changes after hand-over, its modeller names the files and says whether `at`, `turn`, `reach` or `clears` moved.

## Credits

Show the map data's credit on the map, and the credit of any photo that a pattern was traced from. Keep every `SOURCES.md` with the models.
