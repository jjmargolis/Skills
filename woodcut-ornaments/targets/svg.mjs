// Target: the web and anything that reads SVG (print, design tools, docs).
//   svgFile    a standalone .svg file in the drawing's own colours
//   inlineSvg  markup for a web page that takes its colours from the page's CSS
// Each writer has a reader beside it that gives back what a browser will draw, for check.mjs.
import { svgItems, boxOf, coloursOf } from '../scene.mjs';

const comment = lines => ['<!--', ...lines.map(l => `    ${l}`), '-->'].join('\n  ');

/**
 * A drawing as one standalone SVG file, `px` wide, with a title and a leading comment
 * (`about`, a list of lines: say what it draws and where it is regenerated).
 */
export function svgFile(f, { title, about = [], px = null, decimals = 2 }) {
  const [x, y, w, h] = boxOf(f), W = px ?? w * 4;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${W}" height="${(W * h) / w}">`,
    `  <title>${title}</title>`,
    ...(about.length ? [`  ${comment(about)}`] : []),
    ...svgItems(f.items, { decimals }).split('\n').map(l => `  ${l}`),
    '</svg>',
    '',
  ].join('\n');
}
/** What a browser draws from an SVG file: the file itself, resized to `px` wide. */
export const readSvgFile = (text, px) => text.replace(/width="[\d.]+" height="[\d.]+"/, m => {
  const [w, h] = m.match(/[\d.]+/g).map(Number);
  return `width="${px}" height="${(px * h) / w}"`;
});

/**
 * A drawing as inline SVG that takes its colours from the page: ink becomes currentColor,
 * and whatever is cut back to the paper gets class "cut" (filled) or "cut-line" (stroked) for
 * the host stylesheet to paint in its background colour. Build the drawing with two colours
 * nothing else uses and pass the same two here. `id` names its clip paths, so it must be unique
 * on the page.
 */
export function inlineSvg(f, { ink, paper, id, decimals = 2 }) {
  const other = coloursOf(f.items).filter(c => c !== ink && c !== paper);
  if (other.length) throw new Error(`inlineSvg maps two colours; the drawing also uses ${other.join(', ')}`);
  let n = 0;
  const ids = new Map(), clipId = c => ids.get(c) ?? ids.set(c, `${id}-clip${++n > 1 ? n : ''}`).get(c);
  const body = svgItems(f.items, { decimals })
    .replaceAll(`fill="${ink}"`, 'fill="currentColor"').replaceAll(`stroke="${ink}"`, 'stroke="currentColor"')
    .replaceAll(`fill="${paper}"`, 'class="cut"').replaceAll(`fill="none" stroke="${paper}"`, 'class="cut-line"')
    .replaceAll('\n', '').replaceAll(/\bc\d+\b(?="|\))/g, clipId);
  if (body.includes(ink) || body.includes(paper)) throw new Error('a colour was left unmapped');
  const [x, y, w, h] = boxOf(f);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" aria-hidden="true">${body}</svg>`;
}
/** The stylesheet a page needs for inline SVG; the check draws it with exactly this. */
export const inlineCss = (ink, paper) => `svg{color:${ink}} .cut{fill:${paper}} .cut-line{fill:none;stroke:${paper}}`;
/** What a page with that stylesheet draws, `px` wide. */
export function readInline(text, px, { ink, paper }) {
  const [, , w, h] = text.match(/viewBox="([^"]+)"/)[1].split(/\s+/).map(Number);
  return text.replace('<svg ', `<svg width="${px}" height="${(px * h) / w}" `).replace(/>/, `><style>${inlineCss(ink, paper)}</style>`);
}
