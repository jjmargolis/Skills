---
name: relief-map
description: Build a 3D relief map of a real place for a web page from open data, with ground, contour lines, coast, lakes, roads and buildings, plus pins and a route that plays under a moving camera. Use when asked for a 3D, topographic, relief or isometric map of an island, town, valley or trail, or to put models of buildings on a map. For one building in detail, use landmark-models.
---

# Relief map

A real place as a small model you can look at from any side: true ground heights, a sharp coast, contour lines, and every mapped building raised from its outline. One script fetches the data, one module draws it in WebGL 2 with no library, and the page works offline from its own files.

Needs Python 3.10 or later, a browser with WebGL 2, and Node with Playwright's Chromium for test pictures. Copy the folder into the project.

| File | Use |
|---|---|
| `build.py` | Fetches heights, water, roads and buildings for a box and writes `place.json` and `ground.png` |
| `relief.js` | Draws them. Its opening comment lists every call and the camera's terms |
| `page.html` | A page with pins, a route that plays, drag and zoom, and the data credit |
| `film.mjs` | Takes pictures of the page at chosen moments |

## 1. Settle the picture

Decide from the request, and say what was assumed: the place and its edges, the few pins that matter, the route if there is one, and the screen it is for. An island fits with a little sea on each side. For a town, take in the hill or shore that explains where it stands.

## 2. Get the data

```bash
pip install numpy pillow requests pyarrow shapely fsspec aiohttp
python3 build.py --box 14.185 40.53 14.275 40.57 --out capri
```

The box is west, south, east, north. A small island takes well under a minute. Both sources are free and need no key: Overture Maps, which draws on OpenStreetMap, and the Terrain Tiles on AWS.

Read the numbers it prints:

- `heights_guessed` counts buildings with no mapped height or floor count, often most of them. Their size on the map is a rule of thumb. Tell the user the share.
- `buildings_kept` below `buildings_found` means that the smallest were dropped. Raise `--buildings`, or take a smaller box.
- `highest_m` should be close to the published height of the highest point.

**A city may publish better data.** Look for its open data portal: surveyed footprints, curb lines, spot heights, a laser survey, a 3D building model, tax lots with floors and year built. `build.py` does not read these, so convert each one to the map's coordinates yourself, and use one source for each layer.

Two sources often sit a small constant distance apart, up to a metre or two, because they use different datums. Match 50 or more buildings between them and take the median shift. If the shift is the same everywhere, apply it to one source and write it down. If it varies, the matching is wrong.

## 3. Set up the page

`page.html?place=capri` reads `capri/setup.json`:

```json
{
  "pins": [["Harbor", 14.2386, 40.5563], ["Upper town", 14.2137, 40.5553]],
  "route": [[14.2386, 40.5563], [14.2290, 40.5525], [14.2137, 40.5553]],
  "rise": 1.4,
  "contour": 50,
  "whole": { "turn": 0.45, "pitch": 0.8 },
  "close": { "span": 1800 },
  "seconds": 12,
  "models": ["clock-tower.js"]
}
```

- **Pins** come from the map data or an official source, and each is checked on the picture. A coordinate from memory or a listing can be a street away.
- **`rise`** stretches heights. 1 is true; 1.2 to 1.6 makes low hills readable. Mountains need none. Buildings and models stretch with the ground. Say on the page or to the user when it is not 1.
- **`contour`** is the step in metres; every fifth line is heavier. Aim for 8 to 15 lines from the bottom to the top.
- **`route`** is a list of points. Take it from a router or a recorded track: a straight line between two stops crosses walls and water.
- **`models`** are files from landmark-models in the place's folder, with its `modelkit.js` beside the page. Each stands at its own position and replaces the mapped buildings it clears.

Colors are the `colors` option of `createRelief`; the names are at the top of `relief.js`. Match them to the page around the map.

## 4. Move the camera calmly

- Keep one angle while something plays. Only the position and the distance change. A camera that also turns loses the viewer, because north moves.
- Come closer, follow, go back. One thing moves at a time.
- Work every picture out from the clock and nothing else, as `page.html` does. Any moment can then be drawn alone, tested and filmed.
- Play on request, and give a still picture to people who ask for reduced motion.
- A hill may hide the route. A house may not: the route marks its pixels, and buildings leave them alone.

## 5. Look at it

```bash
node film.mjs . capri shots 5
```

Serve the folder to open it by hand (`python3 -m http.server`); a page opened as a file cannot load its data. Look at every picture and check:

| Look for | Usual cause |
|---|---|
| Land under water, or a lake over the sea | An area of water with an unusual type: print the `subtype` and `class` of that row in `build.py` |
| A pin off its building, or in the sea | A wrong coordinate, or latitude and longitude swapped |
| Town and coast shifted against each other | The box changed, and only one of the two files was built again |
| Pins on top of each other | Drop the lesser one, or show it only from close by |
| Mud: many contours, no shape | `contour` too small, or `rise` too high |

Then try it on a real phone. Chromium in a container usually draws in software, so it proves the picture and says nothing about speed. If the phone stutters, build with `--grid 300` and fewer buildings first.

## 6. Deliver

Send a picture of the whole and one from close by, with the source of the data, the share of guessed heights, the stretch, and what was not tested, such as Safari or a phone. Keep the credit line visible on every page and picture: OpenStreetMap's licence requires it.
