# Brief: the 125th Street arch

The one brief every panel of the bridge cutsheet is drawn from. Each panel is an independent run of this brief: same facts, same inks, same frame; every other decision (composition, how much of the lattice to show, how to build the parabola from arcs, line weights, what to cut back) is the panel's own and is stated in its notes.

## Subject

The steel arch that carries the IRT Broadway Line (the 1 train) over West 125th Street in Manhattan, part of the Manhattan Valley Viaduct. William Barclay Parsons, engineer; built 1900 to 1904. Reference: Jacob's night photo from under the viaduct at Broadway and 125th Street (`/mnt/user-data/uploads/d7d257de-31046.jpg` in the session that wrote this brief).

Draw it as a **side elevation**: the arch seen square-on, its span running left to right across the picture, 125th Street as the ground line under it. The photo is a perspective from below; the elevation is what can be built exactly from the published dimensions, and the photo supplies the character (riveted lattice, the paired chords, the spandrel posts, the arched knee braces of the approach towers).

Welcome: the arch rib, its lattice web, the spandrel posts, the deck girder and track level, the hinges at the skewbacks, the masonry piers, one approach tower at each end with its curved knee braces, the street line. Left out unless a panel has a reason: signs, traffic lights, cars, people, the safety netting, the Columbia building behind. The photo carries no symbols that need a decision.

## Facts (read, with sources)

| Fact | Value | Source |
|---|---|---|
| Arch form | three-ribbed, double-hinged (two-hinge) parabolic braced arch | NYC LPC designation report LP-1094, 1981, s-media.nyc.gov/agencies/lpc/lp/1094.pdf |
| Span | 168.5 ft; 172 ft between skewbacks | Wikipedia "IRT Broadway Line Viaduct" (citing LPC and NRHP nomination) |
| Height | "the maximum height above 125th Street is 54 feet" | LPC LP-1094 |
| Rib | lattice girder; chords 6 ft apart (centre to centre), H-section | Wikipedia, same article |
| Panels | each rib in 14 equal panels; a vertical post rises from each panel joint to the floor system; six spandrel posts per half rib | LPC LP-1094; Wikipedia |
| Ribs | three, at 24.5 ft centres (not visible in elevation; one rib is drawn) | Wikipedia |
| Approach | steel towers spanned by plate girders; sections 46 to 72 ft long | LPC LP-1094; Wikipedia |
| Viaduct length | 2,174 ft including the arch | LPC LP-1094 |

## Assumptions (not published; each panel uses these unless it states otherwise)

- The hinges (skewbacks) sit at street level, y = 0, at x = -86 ft and +86 ft (172 ft between them).
- The 54 ft is the top of the structure at the crown: the top of the deck girder over the crown is at 54 ft. Deck girder depth, track level and rail height are the panel's choice, stated in its notes.
- "Parabolic" refers to the rib's centre line. The rib centre line at the crown is therefore 54 ft minus the deck girder depth minus half the chord spacing (3 ft); the panel states the rise it used.
- Panel joints are at equal horizontal spacing (172 / 14 ≈ 12.29 ft). The LPC says "equal sections"; equal along the arc is the other reading, and the panel states which it used.
- Approach towers: the nearest tower stands one approach section beyond each skewback (the panel picks 46 to 72 ft and states it).

## Inks

Two colours, sampled from the photo: ink **#211E1D** (the riveted steel against the night, measured #242021 on the rib), paper **#E4DCC0** (sodium-lamp light, measured #D9D8BB). Build with exactly these two; nothing else.

## Frame and size

- Units are **feet**, y down, origin at street level under the crown (so the crown is at y = -54). Use a `box: [x, y, w, h]` drawing; aspect between 2.5:1 and 3.5:1.
- Shown on the cutsheet at about 1040 px wide, and at **360 px wide**, the width of a phone screen header, which is its use size. Detail under two pixels at 360 px wide (about 1 ft at a 300 ft frame) is left out at that size or reads as texture; say which.
- Export through `prove.mjs` (SVG file, inline SVG, VectorDrawable); every proof must pass.

## The kit's constraint, and the one number every panel reports

The kit draws only lines and circular arcs. A parabola is not a circle, so the rib is an arc chain (biarcs, or one arc per panel through the joints, or another construction). Every panel reports the **largest distance, in feet, between its rib centre line and the true parabola** y = -R (1 - (x/86)^2), measured by sampling, and a composition check in `checks()` that fails if that distance exceeds 0.05 ft (about half an inch). Joints in the chain must be tangent (skill rule 1); the panel reports the largest heading change at any joint.
