#!/usr/bin/env python3
"""Check a dashboard's data and write it as one HTML page.

    python3 build.py stack.json -o dashboard.html [--theme my-theme.css]

The fields are described in SKILL.md. Every problem in the data is listed at once, and nothing is written until all are fixed.
"""
import argparse
import html
import json
import re
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).resolve().parent
COLORS = {f"c{i}" for i in range(1, 9)}
SHAPES = {"circle", "ring", "square", "tile", "diamond"}


def check(d, folder):
    """Return the list of problems in the data. Reads each panel's SVG file into the data."""
    bad = []
    for key in ("title", "layers", "kinds", "links", "nodes", "edges"):
        if key not in d:
            bad.append(f"missing field: {key}")
    if bad:
        return bad

    def ids(name, items):
        for i, n in Counter(x.get("id") for x in items).items():
            if i is None:
                bad.append(f"{name}: {n} without an id")
            elif n > 1:
                bad.append(f"{name}: id {i!r} used {n} times")
        return {x.get("id") for x in items}

    systems = d.get("systems", [])
    layer_ids, system_ids, node_ids = ids("layers", d["layers"]), ids("systems", systems), ids("nodes", d["nodes"])
    if not 2 <= len(d["layers"]) <= 6:
        bad.append(f"layers: {len(d['layers'])} given, the stack reads with 2 to 6")
    if not d["nodes"]:
        bad.append("nodes: none, so there is nothing to draw")
    for x in d["layers"] + systems:
        if not x.get("name"):
            bad.append(f"{x.get('id')!r} has no name")
    for name, table in (("kind", d["kinds"]), ("link", d["links"])):
        for k, look in table.items():
            if not look.get("name") or look.get("color") not in COLORS:
                bad.append(f"{name} {k!r}: needs a name and a color from c1 to c8")
            if name == "kind" and look.get("shape") not in SHAPES:
                bad.append(f"kind {k!r}: shape must be one of {', '.join(sorted(SHAPES))}")

    stages = d.get("stages", [])
    for s in systems:
        p = s.get("progress")
        if p is not None and (len(p) != len(stages) or any(v not in (0, 1, 2) for v in p)):
            bad.append(f"system {s.get('id')!r}: progress needs one 0, 1 or 2 for each of the {len(stages)} stages")
    if d.get("start") and d["start"] not in system_ids:
        bad.append(f"start: no system {d['start']!r}")

    plan = d.get("map")
    if plan:
        b = plan.get("bounds", [])
        if plan.get("layer") not in layer_ids:
            bad.append(f"map: no layer {plan.get('layer')!r}")
        if len(b) != 4 or b[0] >= b[2] or b[1] >= b[3]:
            bad.append("map: bounds must be [left, bottom, right, top]")
            plan = None
        for line in d["map"].get("lines", []):
            if len(line.get("points", [])) < 4 or len(line["points"]) % 2:
                bad.append("map: a line needs points as x, y, x, y, ...")
            for s in set(line.get("systems", [])) - system_ids:
                bad.append(f"map: a line names system {s!r}, which does not exist")
            if line.get("color", "c1") not in COLORS:
                bad.append(f"map: line color {line['color']!r} is not c1 to c8")

    for n in d["nodes"]:
        who = f"node {n.get('id')!r}"
        if not n.get("label"):
            bad.append(f"{who}: no label")
        if n.get("layer") not in layer_ids:
            bad.append(f"{who}: no layer {n.get('layer')!r}")
        if n.get("kind") not in d["kinds"]:
            bad.append(f"{who}: no kind {n.get('kind')!r}")
        for s in set(n.get("systems", [])) - system_ids:
            bad.append(f"{who}: no system {s!r}")
        if n.get("checked") and not d.get("checked"):
            bad.append(f"{who}: is marked checked, but the top-level text saying what checked means is missing")
        if "at" in n:
            if not plan or n.get("layer") != plan.get("layer"):
                bad.append(f"{who}: has a position, but its layer has no valid map")
            elif not (plan["bounds"][0] <= n["at"][0] <= plan["bounds"][2] and plan["bounds"][1] <= n["at"][1] <= plan["bounds"][3]):
                bad.append(f"{who}: position {n['at']} is outside the map")
        if "bars" in n:
            b = n["bars"]
            if not b.get("title") or not b.get("values") or len(b["values"]) != len(b.get("labels", [])) or min(b["values"]) < 0:
                bad.append(f"{who}: bars need a title, values of 0 or more, and one label for each value")

    for e in d["edges"]:
        if len(e) not in (3, 4):
            bad.append(f"edge {e}: write it as [from, to, link type] or [from, to, link type, how]")
            continue
        for end in e[:2]:
            if end not in node_ids:
                bad.append(f"edge {e[0]} -> {e[1]}: no node {end!r}")
        if e[2] not in d["links"]:
            bad.append(f"edge {e[0]} -> {e[1]}: no link type {e[2]!r}")
    for pair, n in Counter(tuple(e[:3]) for e in d["edges"]).items():
        if n > 1:
            bad.append(f"edge {pair[0]} -> {pair[1]}: listed {n} times")

    for p in d.get("panels", []):
        path = folder / p.get("svg", "")
        text = path.read_text(encoding="utf-8") if path.is_file() else ""
        found = re.search(r"<svg\b.*</svg>", text, re.S)
        if not p.get("title") or not found or "viewBox" not in found[0].split(">")[0]:
            bad.append(f"panel {p.get('title')!r}: needs a title and an SVG file with a viewBox, got {p.get('svg')!r}")
        else:
            p["svg"] = found[0]
    return bad


def main():
    a = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    a.add_argument("data", type=Path)
    a.add_argument("-o", "--out", type=Path, default=Path("dashboard.html"))
    a.add_argument("--theme", type=Path, default=HERE / "theme.css", help="replaces theme.css")
    args = a.parse_args()
    try:
        d = json.loads(args.data.read_text(encoding="utf-8"))
    except (OSError, ValueError) as err:
        sys.exit(f"{args.data}: {err}")
    bad = check(d, args.data.resolve().parent)
    if bad:
        sys.exit(f"{len(bad)} problem{"s" * (len(bad) > 1)} in {args.data}, nothing written:\n  " + "\n  ".join(bad))

    read = lambda name: (HERE / name).read_text(encoding="utf-8")
    fill = {
        "TITLE": html.escape(d["title"]),
        "SEARCH": html.escape(d.get("search") or d.get("intro") or d["title"]),
        "THEME_CSS": args.theme.read_text(encoding="utf-8"),
        "LAYOUT_CSS": read("layout.css"),
        "DATA": json.dumps(d, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c"),
        "EXPLORER_JS": read("explorer.js"),
        "PANELS_JS": read("panels.js"),
    }
    page = re.sub(r"\{\{(\w+)\}\}", lambda m: fill[m[1]], read("page.html"))
    args.out.write_text(page, encoding="utf-8")

    linked = {end for e in d["edges"] for end in e[:2]}
    used = {s for n in d["nodes"] for s in n.get("systems", [])}
    print(f"{args.out}: {len(d['nodes'])} parts, {len(d['edges'])} links, {len(d.get('systems', []))} systems, {len(page) / 1000:.0f} KB")
    for what, names in (("no link", [n["id"] for n in d["nodes"] if n["id"] not in linked]),
                        ("systems with no part", [s["id"] for s in d.get("systems", []) if s["id"] not in used])):
        if names:
            print(f"  {what}: {len(names)}: {', '.join(names[:12])}{' ...' if len(names) > 12 else ''}")


if __name__ == "__main__":
    main()
