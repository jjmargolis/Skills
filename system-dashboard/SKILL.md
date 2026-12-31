---
name: system-dashboard
description: Build an interactive page showing how a project's parts connect, as sheets stacked in 3D (sources, settings, jobs, screens, places); picking one system lights everything linked to it. Use when asked for a system dashboard, a 3D stack or explorer of a project, or what feeds what. For a static diagram use architecture-diagram.
---

# System dashboard

One HTML page that explains a project by its links. Each layer of the project is a sheet in space, each part a mark on its sheet, and each link a line between them. The left column lists the systems, the middle holds the stack, and the right column shows the numbers behind whatever is picked. The page works from a file, offline, on a phone or a computer.

`build.py` checks the data and writes the page. `theme.css` holds the look, `layout.css` the structure, `explorer.js` the stack and `panels.js` the optional second page. All the content is in one JSON file.

## Steps

1. **Choose the layers.** Two to six, listed bottom to top, so that links mostly rise from cause to result. Examples: sources, settings, jobs, places; or tables, services, endpoints, screens. A layer is a kind of thing. A system is a subject, such as billing, that runs through several layers.
2. **Collect the parts and links from the project's own files.** Write a short script that reads them and emits the JSON, so that the page can be rebuilt when the project changes. Record a link only where a file, an import, a citation or a query shows it, and put that evidence in the link's fourth field. Give a value typed in two places its own link type, drawn dashed: it breaks silently when one side changes. Where you assigned a part to a system by judgement, say so in `note`.
3. **Build.** `python3 build.py stack.json -o dashboard.html`. It lists every fault in the data and writes nothing until all are fixed. Fix a broken link at its source, or leave it out and tell the user; never add a part to satisfy it. It also names parts with no link and systems with no part. Each is a gap in the project or in the reading of it, so find out which.
4. **Check.** Open the page at 1366 px and at phone width. Pick a system and then a part, press each view button, and look at the screenshots: lit names readable, no console errors. Trace two links back to the files by hand.
5. **Deliver.** Give the user the page, the counts, and what the links show: the most used part, parts with no link, values typed twice.

## Data

```json
{
  "title": "Bike share", "subtitle": "how it fits together",
  "intro": "Sources give the numbers. Jobs read them.",
  "note": "One number is typed into a job by hand.",
  "checked": "checked against the ride log",
  "start": "vans",
  "layers": [
    {"id": "src", "name": "Sources", "says": "what the numbers rest on"},
    {"id": "num", "name": "Numbers", "says": "every setting"},
    {"id": "job", "name": "Jobs", "says": "what runs"}
  ],
  "kinds": {
    "record": {"name": "record", "shape": "circle", "color": "c1"},
    "read": {"name": "read", "shape": "tile", "color": "c2"},
    "code": {"name": "run by code", "shape": "square", "color": "c5"}
  },
  "links": {
    "cites": {"name": "cites", "color": "c1"},
    "typed": {"name": "typed in twice", "color": "c4", "dash": true}
  },
  "stages": ["Researched", "Running"],
  "systems": [{"id": "vans", "name": "Vans", "group": "On the street", "summary": "Two vans move bikes.", "progress": [2, 1]}],
  "nodes": [
    {"id": "log", "layer": "src", "kind": "record", "label": "Ride log"},
    {"id": "shift", "layer": "num", "kind": "read", "label": "Vans on shift", "value": 2, "unit": "vans", "systems": ["vans"], "checked": true},
    {"id": "route", "layer": "job", "kind": "code", "label": "Plan van routes", "systems": ["vans"]}
  ],
  "edges": [["log", "shift", "cites"], ["shift", "route", "typed", "also in route.py, line 12"]]
}
```

An edge runs from cause to result: `[from, to, link type, how]`, with `how` optional. Shapes are circle, ring, square, tile and diamond. Colors are the theme's slots, c1 to c8.

| Optional field | Effect |
|---|---|
| node `value`, `unit` | Shown in place of the label, which moves beside it |
| node `detail`, `notes: [{title, text}]` | Text in the right column; systems take `notes` too |
| node `bars: {title, labels, values, unit}` | A small bar chart |
| node `checked: true` | A box around the mark; top-level `checked` says what it means |
| `stages` and system `progress` | How far each system has got: 0 not started, 1 part done, 2 done |
| `start` | The system picked when the page opens |
| `search` | One or two sentences describing the page, for artifact search |
| `map` | Turns one layer into a map or floor plan |
| `panels: [{title, svg}]` | A second page of SVG drawings that expand and zoom |

**Map:** `{"layer": "town", "bounds": [left, bottom, right, top], "lines": [{"points": [x, y, x, y], "color": "c5", "width": 2, "systems": ["vans"]}], "labels": [["Harbour", x, y]]}`. Any units; y grows upward. A node on that layer takes its place from `"at": [x, y]`. A line that names a system lights with it.

**Panels:** `svg` is a file beside the JSON, with a `viewBox`. Color it with `var(--ink)`, `var(--dim)` and `var(--c1)` to `var(--c8)`, so it follows the theme. Use panels for what links cannot show: a flow in order, budgets to scale, limits.

## What lights

- **A system** lights its own parts and whatever they link to directly.
- **A part** lights its whole chain: everything it rests on, and everything that rests on it.

## Restyle

Copy `theme.css`, change its values and pass it with `--theme`. The names must stay. The data and the scripts need no edits.

Requires Python 3.9+; no packages.
