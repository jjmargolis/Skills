#!/usr/bin/env python3
"""Reproduce the measurements in PROOF.tex, section "Numerical verification",
and the rendered-text table.

    python verify.py chart.csv [chart.csv ...]

Geometry: lays the chart out again with voronoi_treemap.py and checks every
polygon with Shapely, which shares no code with the program. Areas are
fractions of the disc.

Ink: draws the chart to SVG and to PDF and records where matplotlib puts the
baseline of each label line inside the disc. The ink box of a line is the
exact outline extent of its glyphs (TextPath) at that position, so no
rasterisation enters the measurement.
"""
import io
import itertools
import sys
from pathlib import Path

import matplotlib
matplotlib.use("Agg")
import numpy as np
from matplotlib.backends.backend_pdf import RendererPdf
from matplotlib.backends.backend_svg import RendererSVG
from matplotlib.text import Text
from matplotlib.textpath import TextPath
from shapely.geometry import Point, Polygon, box

sys.path.insert(0, str(Path(__file__).parent))
import voronoi_treemap as vt


def build(csv):
    """Run the program and keep the laid-out tree and the figure it draws."""
    got, layout, close = {}, vt.layout, vt.plt.close
    def keep_root(node, rng):
        got.setdefault("root", node)
        layout(node, rng)
    vt.layout = keep_root
    vt.plt.close = lambda fig=None: got.setdefault("fig", fig)
    try:
        vt.main(csv, formats=())
    finally:
        vt.layout, vt.plt.close = layout, close
    return got["root"], got["fig"]


def convex(p):
    e = np.roll(p, -1, 0) - p
    cross = e[:, 0] * np.roll(e, -1, 0)[:, 1] - e[:, 1] * np.roll(e, -1, 0)[:, 0]
    tol = 1e-9 * np.abs(cross).max()
    return (cross >= -tol).all() or (cross <= tol).all()


def geometry(root):
    nodes = []
    def walk(n):
        nodes.append(n)
        for c in n.children:
            walk(c)
    walk(root)
    P = {id(n): Polygon(n.poly) for n in nodes}
    disc = P[id(root)].area
    delta = lambda n: P[id(n)].area / (disc * n.value / root.value) - 1
    inner, leaves = [n for n in nodes if n.children], root.leaves()
    return {
        "leaves": len(leaves),
        "largest number of children": max(len(n.children) for n in inner),
        "largest sibling value ratio": max(max(c.value for c in n.children) / min(c.value for c in n.children)
                                           for n in inner),
        "non-convex cells": sum(not convex(n.poly) for n in nodes),
        "largest part of a child outside its parent": max(P[id(c)].difference(P[id(n)]).area / disc
                                                          for n in inner for c in n.children),
        "largest overlap of two siblings": max([P[id(a)].intersection(P[id(b)]).area / disc for n in inner
                                                for a, b in itertools.combinations(n.children, 2)] or [0.0]),
        "largest |sum children - parent|": max(abs(sum(P[id(c)].area for c in n.children) - P[id(n)].area) / disc
                                               for n in inner),
        "largest leaf error": max(abs(delta(l)) for l in leaves),
        "largest internal-node error": max(abs(delta(n)) for n in inner),
    }


def ink(root, fig, fmt):
    """Label lines inside the disc, how many have ink outside their cell, and
    the least distance from any line's ink box to its cell's boundary (pt)."""
    ax, leaves = fig.axes[0], root.leaves()
    centre = ax.patches[0].get_xy()[0] - leaves[0].poly[0]  # first patch is the first leaf
    cells, disc = [Polygon(l.poly + centre) for l in leaves], Polygon(root.poly + centre)
    renderer = RendererSVG if fmt == "svg" else RendererPdf
    calls, current = [], [None]
    text_draw, draw_text = Text.draw, renderer.draw_text
    def tracked_draw(self, r):
        current[0] = self
        text_draw(self, r)
    def record(self, gc, x, y, s, prop, angle, ismath=False, mtext=None):
        calls.append((current[0], x, y, s, prop.copy()))
        return draw_text(self, gc, x, y, s, prop, angle, ismath, mtext)
    Text.draw, renderer.draw_text = tracked_draw, record
    try:
        fig.savefig(io.BytesIO(), format=fmt)
    finally:
        Text.draw, renderer.draw_text = text_draw, draw_text
    height = fig.get_figheight() * 72
    lines, outside, clearance = 0, 0, np.inf
    for text, x, y, s, prop in calls:
        anchor = Point(text.get_position())
        if not disc.contains(anchor):
            continue
        cell = next(c for c in cells if c.contains(anchor))
        e = TextPath((0, 0), s, size=prop.get_size_in_points(), prop=prop).get_extents()
        y = y if fmt == "pdf" else height - y  # SVG measures y from the top
        r = box(x + e.x0, y + e.y0, x + e.x1, y + e.y1)
        lines += 1
        if cell.contains(r):
            clearance = min(clearance, cell.exterior.distance(r))
        else:
            outside += 1
    return lines, outside, clearance


if __name__ == "__main__":
    for csv in sys.argv[1:]:
        root, fig = build(csv)
        print(csv)
        for k, v in geometry(root).items():
            print(f"  {k:44s} {v:.2g}" if isinstance(v, float) else f"  {k:44s} {v}")
        for fmt in ("svg", "pdf"):
            print(f"  ink, {fmt}: %d label lines, %d with ink outside the cell, least clearance %.2f pt"
                  % ink(root, fig, fmt))
        vt.plt.close(fig)
