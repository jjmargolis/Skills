// Scene: kit paths become paint-ordered items, and items become SVG.
// An item is {paths, fill, stroke, sw, join, cap, rule} or a clipped group {clip, items}.
// An ornament is {items, w, h}: a w x h box in a y-down frame centred on the origin.
// An icon is {background, foreground, monochrome}: item lists on the 108 dp adaptive canvas.
import { pathData, nodeCount, xfAll, TAU } from './kit.mjs';

/**
 * The three ways a two-tone woodcut uses its inks: `fill` and `line` lay ink on the paper,
 * `cut` (and `line` with the paper colour) carves back into the ink.
 */
export const pen = (ink, paper) => ({
  fill: paths => ({ paths, fill: ink }),
  cut: paths => ({ paths, fill: paper }),
  line: (paths, sw, colour = ink) => ({ paths, stroke: colour, sw }),
});

/** Items moved by the transform M, clips included. */
export const xfItems = (M, items) => items.map(it => (it.items ? { clip: xfAll(M, it.clip), items: xfItems(M, it.items) } : { ...it, paths: xfAll(M, it.paths) }));

let clipSeq = 0;
export function svgItems(items) {
  return items.map(it => {
    if (it.items) {
      const id = `c${++clipSeq}`;
      return `<clipPath id="${id}"><path d="${pathData(it.clip)}"/></clipPath><g clip-path="url(#${id})">${svgItems(it.items)}</g>`;
    }
    const a = [`d="${pathData(it.paths)}"`, `fill="${it.fill ?? 'none'}"`];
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

/**
 * A finished drawing of plain fills as one standalone SVG file on a square canvas, with a
 * title and a leading comment (`about`, a list of lines).
 */
export function svgDocument(items, { title, about, size = 108 }) {
  for (const it of items) if (it.stroke || it.items || it.rule || !it.fill) throw new Error('svgDocument takes plain filled paths only');
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="${size * 4}" height="${size * 4}">`,
    `  <title>${title}</title>`,
    `  ${['<!--', ...about.map(l => `    ${l}`), '-->'].join('\n  ')}`,
    ...items.map(it => `  <path fill="${it.fill}" d="${pathData(it.paths)}"/>`),
    '</svg>',
    '',
  ].join('\n');
}

// ---- ornaments --------------------------------------------------------------------------
/** An ornament as an <svg> `px` wide, in the colours it was built with. */
export function ornamentSvg(f, px, attrs = '') {
  return `<svg xmlns="http://www.w3.org/2000/svg" ${attrs} width="${px}" height="${(px * f.h) / f.w}" viewBox="${-f.w / 2} ${-f.h / 2} ${f.w} ${f.h}">${svgItems(f.items)}</svg>`;
}

/**
 * An ornament as inline SVG that takes its colours from the page: ink becomes currentColor,
 * and whatever is cut back to the paper gets class "cut" (filled) or "cut-line" (stroked) for
 * the host stylesheet to paint in its background colour. Build the ornament with the two
 * colours passed here. `id` names its clip paths, so it must be unique on the page.
 */
export function inlineSvg(f, { ink, paper, id }) {
  let n = 0;
  const ids = new Map(), clipId = c => ids.get(c) ?? ids.set(c, `${id}-clip${++n > 1 ? n : ''}`).get(c);
  const body = svgItems(f.items)
    .replaceAll(`fill="${ink}"`, 'fill="currentColor"').replaceAll(`stroke="${ink}"`, 'stroke="currentColor"')
    .replaceAll(`fill="${paper}"`, 'class="cut"').replaceAll(`fill="none" stroke="${paper}"`, 'class="cut-line"')
    .replaceAll('\n', '').replaceAll(/\bc\d+\b(?="|\))/g, clipId);
  if (body.includes(ink) || body.includes(paper)) throw new Error('a colour was left unmapped');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${-f.w / 2} ${-f.h / 2} ${f.w} ${f.h}" aria-hidden="true">${body}</svg>`;
}

// ---- launcher icons ---------------------------------------------------------------------
/** Launcher masks over the 108 dp canvas (the visible viewport is the middle 72 dp). */
export const MASKS = {
  circle: `<circle cx="54" cy="54" r="36"/>`,
  squircle: (() => { // superellipse, close to Samsung One UI's shape
    const n = 5, pts = [];
    for (let i = 0; i < 120; i++) { const t = (i / 120) * TAU, c = Math.cos(t), s = Math.sin(t); pts.push(`${(54 + 36 * Math.sign(c) * Math.abs(c) ** (2 / n)).toFixed(2)},${(54 + 36 * Math.sign(s) * Math.abs(s) ** (2 / n)).toFixed(2)}`); }
    return `<polygon points="${pts.join(' ')}"/>`;
  })(),
  full: `<rect x="0" y="0" width="108" height="108"/>`,
};
let maskSeq = 0;
/**
 * One icon as an <svg> of `px` pixels, cropped to the 72 dp viewport and masked. `guides`
 * draws the 66 dp safe circle and the viewport; `mono` = {bg, fg} shows the themed layer tinted.
 */
export function iconSvg(layers, { px = 256, mask = 'squircle', guides = false, mono = null } = {}) {
  const id = `m${++maskSeq}`;
  const body = mono
    ? `<rect width="108" height="108" fill="${mono.bg}"/><g>${svgItems(layers.monochrome).replaceAll(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${mono.fg}"`).replaceAll(/stroke="#[0-9A-Fa-f]{6}"/g, `stroke="${mono.fg}"`)}</g>`
    : `${svgItems(layers.background)}\n${svgItems(layers.foreground)}`;
  const view = mask === 'full' ? '0 0 108 108' : '18 18 72 72';
  const g = guides ? `<circle cx="54" cy="54" r="33" fill="none" stroke="#0f0" stroke-width="0.3"/><rect x="18" y="18" width="72" height="72" fill="none" stroke="#f0f" stroke-width="0.3"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${view}"><clipPath id="${id}">${MASKS[mask]}</clipPath><g clip-path="url(#${id})">${body}</g>${g}</svg>`;
}
