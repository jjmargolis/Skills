// Scene: kit paths become paint-ordered items, and items become SVG markup.
//
// An item is {paths, fill, stroke, sw, join, cap, rule}, or a clipped group {clip, items}.
// A drawing is {items, w, h}: a w x h box in a y-down frame centred on the origin, or
// {items, box: [x, y, w, h]} for any other frame (an icon canvas, a page).
// Nothing here knows about any one output; targets/ turns a drawing into files.
import { pathData, nodeCount, xfAll } from './kit.mjs';

/**
 * The three ways a two-tone woodcut uses its inks: `fill` and `line` lay ink on the paper,
 * `cut` (and `line` with the paper colour) carves back into the ink.
 */
export const pen = (ink, paper) => ({
  fill: paths => ({ paths, fill: ink }),
  cut: paths => ({ paths, fill: paper }),
  line: (paths, sw, colour = ink) => ({ paths, stroke: colour, sw }),
});

/** A drawing's box as [x, y, w, h]. */
export const boxOf = f => f.box ?? [-f.w / 2, -f.h / 2, f.w, f.h];

/** Items moved by the transform M, clips included. */
export const xfItems = (M, items) => items.map(it => (it.items ? { clip: xfAll(M, it.clip), items: xfItems(M, it.items) } : { ...it, paths: xfAll(M, it.paths) }));

/**
 * Every path list in the order a writer puts it on the page: a group's clip, then its items.
 * The SVG and VectorDrawable writers both follow this order, which is what lets a proof pair
 * each written path with the geometry it came from.
 */
export const pathLists = items => items.flatMap(it => (it.items ? [it.clip, ...pathLists(it.items)] : [it.paths]));

/** The colours a drawing paints with. */
export const coloursOf = items => [...new Set(items.flatMap(it => (it.items ? coloursOf(it.items) : [it.fill, it.stroke].filter(c => c && c !== 'none'))))];

/** True when every item is a plain filled path: no strokes, clips or fill rules. */
export const plainFills = items => items.every(it => !it.items && !it.stroke && !it.rule && it.fill);

let clipSeq = 0;
/** Items as SVG elements. `d` turns a path list into path data (pathData by default). */
export function svgItems(items, { decimals = 2, d = paths => pathData(paths, { decimals }) } = {}) {
  return items.map(it => {
    if (it.items) {
      const id = `c${++clipSeq}`;
      return `<clipPath id="${id}"><path d="${d(it.clip)}"/></clipPath><g clip-path="url(#${id})">${svgItems(it.items, { decimals, d })}</g>`;
    }
    const a = [`d="${d(it.paths)}"`, `fill="${it.fill ?? 'none'}"`];
    if (it.rule) a.push(`fill-rule="${it.rule.toLowerCase()}"`);
    if (it.stroke) a.push(`stroke="${it.stroke}"`, `stroke-width="${it.sw}"`, `stroke-linejoin="${it.join ?? 'round'}"`, `stroke-linecap="${it.cap ?? 'round'}"`);
    return `<path ${a.join(' ')}/>`;
  }).join('\n');
}

/** How heavy a drawing is: its path elements and the points on them. */
export const stats = items => items.reduce((acc, it) => {
  if (it.items) { const s = stats(it.items); acc.paths += s.paths + 1; acc.nodes += s.nodes + nodeCount(it.clip); }
  else { acc.paths += 1; acc.nodes += nodeCount(it.paths); }
  return acc;
}, { paths: 0, nodes: 0 });

/** A drawing as an <svg> element `px` wide, in the colours it was built with (for previews). */
export function drawingSvg(f, px, attrs = '') {
  const [x, y, w, h] = boxOf(f);
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attrs} width="${px}" height="${(px * h) / w}" viewBox="${x} ${y} ${w} ${h}">${svgItems(f.items)}</svg>`;
}
