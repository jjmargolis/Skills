# Why the drawings are exact

A drawing here is a list of paths, each a chain of straight lines and circular arcs, computed in
double precision. This file states what the kit guarantees about that geometry, what each written
file is held to, and why each guarantee holds. `prove-kit.mjs` measures sections 1 to 4 on fixed
and seeded random cases; `prove.mjs` checks section 5 on every file it writes. Section 7 says
what is not proved, and section 8 which statements are cited from memory.

Notation: a line is `L(p0, p1)`; an arc is `A(c, r, a0, da)`, the points `c + r(cos a, sin a)`
for `a` from `a0` to `a0 + da`. Angles are in the maths frame; drawings are y down, so a positive
turn is clockwise on screen.

## 1. Lines and arcs are closed under what the kit does to them

- **Similarities.** A rotation, uniform scale, reflection or translation maps a line to a line
  and a circle to a circle, scaling radii by √|det M|. A reflection (det < 0) reverses the
  sense of every arc, so `xfSeg` negates `da`. Measured: moved arcs pass within 1e-13 of the
  moved points.
- **Parallels.** The set of points at distance d to one side of a line is a parallel line; of
  an arc of radius r, the concentric arc of radius r − d·sign(da). So `offset` and
  `strokeOutline` return lines and arcs, not approximations.

No operation in the kit flattens a curve. Polygons appear only inside the proofs, as the
reference picture (section 5).

## 2. Constructors land exactly and join at tangents

- **`arcFromTangent(p, h, q)`.** The arc leaving p in direction t = (cos h, sin h) has its centre
  on the normal n = left(t): c = p + R n. It passes through q when |q − c| = |R|, which with
  d = q − p gives |d|² − 2R d·n = 0, so R = |d|² / (2 d·n). When d·n = 0, q is dead ahead
  and the answer is the line. `arcToTangent` is the same arc walked backward.
- **`arcSag(p, q, s)`.** With half-chord h, a circle through p and q whose arc bulges by s at
  its middle has R = (h² + s²) / (2s), by the intersecting-chords theorem.
- **`Turtle`.** Each arc is built with its centre square to the current heading at the current
  point, so it starts there in that heading; the walk then moves to its end and takes its end
  heading. Every join is continuous and tangent by construction (G1).
- **`biarc(p0, h0, p1, h1)`.** Two arcs that leave p0 along t0, arrive at p1 along t1, and are
  tangent where they meet. With equal tangent lengths k, the join is the midpoint of
  p0 + k t0 and p1 − k t1, and k solves |d − k(t0 + t1)| = 2k, d = p1 − p0:
  k = (−d·t + √((d·t)² + 2(1 − t0·t1)|d|²)) / (2(1 − t0·t1)), t = t0 + t1.
- **`gouge`.** Each edge is a Turtle walk from the far end back that lands, by `arcTo`, exactly
  h[i] off the centre line at every joint i, square to it. So the width is exact at every
  joint and each edge is a tangent chain; between joints the edge is a single arc. The edge is
  not held parallel to the centre line at the joints, and the width between joints is not
  specified beyond that.

Measured (`prove-kit.mjs`, 400 random cases each): ends within 7e-13, headings within 4e-15 rad,
sags within 6e-13, joins within 4e-14 rad, gouge widths within 2e-14.

## 3. Offsets are exact locally, and may fold globally

Every point `offset(p, d)` returns lies exactly |d| from p: on a segment's parallel it is |d|
from that segment (section 1); on a round join it is |d| from the corner; where two parallels are
cut back to their crossing, the crossing is on both. No point is farther than |d| from p.
Measured: 7e-15.

What `offset` does not do is remove **folds**: where p comes back within |d| of itself (a
spiral's turns, a narrow waist), the parallel of one part passes closer than |d| to another part.
`offset` trims only between neighbouring segments. 22 of 400 random chains fold at the distances
tried; on shapes that cannot fold (convex shapes shrunk by less than their inradius, circles,
chains with less than a half turn and radii above |d|), no point comes nearer than |d|
(measured: 0). Keep |d| under the path's clearance from itself, or check the result.

## 4. Writing path data costs a bounded, stated amount

`pathData(paths, {decimals: k})` rounds every number to k places, so each number moves by at most
ε = ½·10⁻ᵏ and each point by at most √2 ε. Arcs are written in pieces of at most a quarter turn
(θ ≤ π/2). To first order, a reader that rebuilds each arc from its rounded ends and radius draws
a curve within

    √2 ε / cos(θ/2)  +  ε (1 / cos(θ/2) − 1)  ≤  2ε + (√2 − 1)ε  ≈  2.41 ε

of the exact one. The first term: holding r, moving the ends by δp, δq moves the centre so that
any point of the arc, whose radial direction e lies between the radii to the ends, moves off its
circle by |e·δc| ≤ max(|δp|, |δq|) / cos(θ/2). The second: holding the ends, the sagitta
s = r − √(r² − a²) changes with r at rate |1 − 1/cos(θ/2)| ≤ √2 − 1. Near a half turn
cos(θ/2) → 0 and the centre swings far for a small rounding, which is why arcs are split; the
earlier split at three radians measured 1.51e-2 at two decimals, over this bound.

The large-arc flag of a quarter-turn piece is always 0, and the sweep flag is the sign of `da`,
so rounding cannot flip an arc to the other side. Measured at 2 decimals: 7.6e-3 against the
limit 2.5 ε = 1.25e-2; at 6 decimals: 8.6e-7 against 1.25e-6; every shape turns as drawn.

## 5. Every written file is proved against the geometry

`prove.mjs` holds every file to three checks.

1. **Outlines.** `pathcheck.mjs` parses the file's path data without importing the kit,
   rebuilding each arc by the SVG specification's end-point-to-centre conversion (SVG 1.1,
   F.6.5, with the radius correction of F.6.6). Every written path must lie within `tol` of its
   exact outline in both directions (default: a tenth of a pixel at the proof's size), and every
   shape must turn the same way as drawn, measured by its exact signed area (polygon of its ends
   plus each arc's cap r²(da − sin da)/2). The turning matters: a hole is a hole only because it
   turns against its outline.
2. **Pixels.** The file is drawn the way its target draws it: an SVG file as a browser draws it;
   inline SVG with the page stylesheet it needs (`inlineCss`); a VectorDrawable read back with
   Android's defaults (miter join, butt cap, nonzero fill) applied, so a join, cap or fill rule
   the writer forgot to state shows up. The exact geometry is drawn beside it as polygons with
   arcs sampled every 0.002 rad. Over mid grey, no pixel may differ by half the smallest
   brightness gap between the drawing's colours: anti-aliasing may differ, but no pixel may go
   over to the other colour.
3. **Composition.** The drawing's own `checks`: a launcher icon inside the safe circle, a neck on
   the centre line, rays clear of the figure, whatever the design depends on.

## 6. What a passing proof means

The file draws the drawing: same outlines to a tenth of a pixel, same picture to within
anti-aliasing, same holes, and the composition rules met. It does not say the drawing is good.

## 7. Not proved

- **Curvature continuity.** Joins are tangent (G1), not curvature-continuous (G2). Levien and
  Séquin (2009) find curvature jumps "quite visible" on large curves; at icon sizes they fall
  under a pixel. The kit has no Euler-spiral segments.
- **Folds** in offsets (section 3) are not removed.
- **Android on a device.** The VectorDrawable proof renders the XML in Chromium with Android's
  defaults applied; it is not a render on a phone. A renderer difference beyond those defaults
  would not be caught.
- **Section 4's bound is first order.** Second-order terms are of size ε²/r and are covered by
  the margin between 2.41 ε and the 2.5 ε the measurement allows.

## 8. Sources

Read for this file: W3C, *SVG 1.1 (Second Edition), Appendix F: Implementation Requirements*,
sections F.6.5 and F.6.6 (https://www.w3.org/TR/SVG11/implnote.html); R. Levien and C. Séquin,
*Interpolating Splines: Which is the fairest of them all?*, CAD&A 2009
(https://levien.com/phd/LevienSequinCAD09_014.pdf).

From memory, not checked here: that Android's `PathParser` converts arcs by the same
end-point-to-centre method; the intersecting-chords theorem and the biarc tangent-length
equation are standard results, derived above rather than cited.
