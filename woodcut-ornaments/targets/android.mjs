// Target: Android. VectorDrawable XML for any drawing, and the adaptive launcher icon built
// from three of them. Each writer has a reader beside it that applies Android's own defaults
// (miter join, butt cap, nonzero fill), so check.mjs sees what a phone will draw.
//
// An adaptive icon is {layers: {background, foreground, monochrome}}, item lists on the 108 dp
// canvas, y down. A launcher shows the middle 72 dp through its mask, and only the circle of
// radius 33 about the centre is safe from every mask.
import { pathData, TAU } from '../kit.mjs';
import { svgItems } from '../scene.mjs';

export const ADAPTIVE = { canvas: 108, viewport: [18, 18, 72, 72], centre: { x: 54, y: 54 }, safe: 33 };

const xmlComment = lines => ['<!--', ...lines.map(l => `    ${l}`), '-->'].join('\n');

/**
 * A square VectorDrawable of `size` dp on a viewport of `size` units (108 is an adaptive-icon
 * layer). Items are the same ones the SVG writer takes. `about` is a list of lines for a
 * leading comment: say what the file draws and where it is regenerated.
 */
export const vectorDrawable = (items, { size = 108, about = null, decimals = 2 } = {}) =>
  vdOf(items, { box: [0, 0, size, size], dp: [size, size], about, decimals });

/**
 * Any drawing as a VectorDrawable `dp` wide (a drawable for a screen, not a launcher icon).
 * Its box becomes the viewport; a box not at the origin is moved there by one group.
 */
export function vectorDrawableOf(f, { dp, about = null, decimals = 2 }) {
  const [x, y, w, h] = f.box ?? [-f.w / 2, -f.h / 2, f.w, f.h];
  return vdOf(f.items, { box: [x, y, w, h], dp: [dp, (dp * h) / w], about, decimals });
}

function vdOf(items, { box: [x, y, w, h], dp, about, decimals }) {
  const one = (it, pad) => {
    if (it.items) {
      return [
        `${pad}<group>`,
        `${pad}    <clip-path android:pathData="${pathData(it.clip, { decimals })}" />`,
        ...it.items.map(x => one(x, pad + '    ')),
        `${pad}</group>`,
      ].join('\n');
    }
    const a = [];
    if (it.fill) a.push(`android:fillColor="${it.fill}"`);
    a.push(`android:pathData="${pathData(it.paths, { decimals })}"`);
    if (it.rule) a.push(`android:fillType="${it.rule}"`);
    if (it.stroke) {
      // SVG and Android differ in their defaults, so the join and cap are always written
      a.push(`android:strokeColor="${it.stroke}"`, `android:strokeWidth="${it.sw}"`,
        `android:strokeLineJoin="${it.join ?? 'round'}"`, `android:strokeLineCap="${it.cap ?? 'round'}"`);
    }
    return `${pad}<path\n${a.map(x => `${pad}    ${x}`).join('\n')} />`;
  };
  return [
    '<?xml version="1.0" encoding="utf-8"?>',
    ...(about ? [xmlComment(about)] : []),
    '<vector xmlns:android="http://schemas.android.com/apk/res/android"',
    `    android:width="${+dp[0].toFixed(2)}dp"`,
    `    android:height="${+dp[1].toFixed(2)}dp"`,
    `    android:viewportWidth="${w}"`,
    `    android:viewportHeight="${h}">`,
    ...(x || y
      ? [`    <group android:translateX="${-x}" android:translateY="${-y}">`, ...items.map(it => one(it, '        ')), '    </group>']
      : items.map(it => one(it, '    '))),
    '</vector>',
    '',
  ].join('\n');
}

/** The adaptive icon that ties the three layers together (mipmap-anydpi-v26/ic_launcher.xml). */
export const adaptiveIcon = () => [
  '<?xml version="1.0" encoding="utf-8"?>',
  '<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">',
  '    <background android:drawable="@drawable/ic_launcher_background"/>',
  '    <foreground android:drawable="@drawable/ic_launcher_foreground"/>',
  '    <monochrome android:drawable="@drawable/ic_launcher_monochrome"/>',
  '</adaptive-icon>',
  '',
].join('\n');

let seq = 0;
/**
 * Read a VectorDrawable written above back into SVG markup (the inside of an <svg>), applying
 * Android's defaults (miter join, butt cap, nonzero fill) rather than the scene's. Rendering
 * this beside the direct SVG shows whether the XML says what the preview showed.
 */
export function vectorDrawableToSvg(xml, { tint = null } = {}) {
  const attrs = tag => Object.fromEntries([...tag.matchAll(/android:(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  const col = c => (tint && c ? tint : c);
  const open = []; // per open group: how many <g> it has opened
  let out = '';
  for (const m of xml.matchAll(/<(\/?)(vector|group|clip-path|path)\b([^>]*?)\/?>/g)) {
    const [, close, tag, rest] = m, a = attrs(rest);
    if (tag === 'vector') continue;
    if (tag === 'group') {
      if (close) { out += '</g>'.repeat(open.pop()); continue; }
      const t = a.translateX || a.translateY ? ` transform="translate(${a.translateX ?? 0} ${a.translateY ?? 0})"` : '';
      out += `<g${t}>`; open.push(1);
      continue;
    }
    if (tag === 'clip-path') {
      // the clip applies to the rest of its group, in the group's own frame
      const id = `vc${++seq}`;
      out += `<clipPath id="${id}"><path d="${a.pathData}"/></clipPath><g clip-path="url(#${id})">`;
      open[open.length - 1]++;
      continue;
    }
    const p = [`d="${a.pathData}"`, `fill="${col(a.fillColor) ?? 'none'}"`];
    if (a.fillType === 'evenOdd') p.push('fill-rule="evenodd"');
    if (a.strokeColor) p.push(`stroke="${col(a.strokeColor)}"`, `stroke-width="${a.strokeWidth}"`, `stroke-linejoin="${a.strokeLineJoin ?? 'miter'}"`, `stroke-linecap="${a.strokeLineCap ?? 'butt'}"`, 'stroke-miterlimit="4"');
    out += `<path ${p.join(' ')}/>`;
  }
  return out;
}

/** What a phone draws from a VectorDrawable file, as an <svg> `px` wide. */
export function readVectorDrawable(xml, px, opts) {
  const v = Object.fromEntries([...xml.match(/<vector\b[^>]*>/)[0].matchAll(/android:(\w+)="([^"]*)"/g)].map(m => [m[1], +m[2]]));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${(px * v.viewportHeight) / v.viewportWidth}" viewBox="0 0 ${v.viewportWidth} ${v.viewportHeight}">${vectorDrawableToSvg(xml, opts)}</svg>`;
}

// ---- launcher previews ------------------------------------------------------------------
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
/** Markup on the 108 canvas, as a launcher shows it: cropped to the viewport and masked. */
export function masked(inner, { px = 256, mask = 'squircle', guides = false } = {}) {
  const id = `m${++maskSeq}`, view = mask === 'full' ? '0 0 108 108' : '18 18 72 72';
  const g = guides ? `<circle cx="54" cy="54" r="33" fill="none" stroke="#0f0" stroke-width="0.3"/><rect x="18" y="18" width="72" height="72" fill="none" stroke="#f0f" stroke-width="0.3"/>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" viewBox="${view}"><clipPath id="${id}">${MASKS[mask]}</clipPath><g clip-path="url(#${id})">${inner}</g>${g}</svg>`;
}
/**
 * One icon as a launcher shows it, from its layers. `guides` draws the 66 dp safe circle and
 * the viewport; `mono` = {bg, fg} shows the themed layer tinted.
 */
export function iconSvg(layers, { px = 256, mask = 'squircle', guides = false, mono = null } = {}) {
  const body = mono
    ? `<rect width="108" height="108" fill="${mono.bg}"/><g>${svgItems(layers.monochrome).replaceAll(/fill="#[0-9A-Fa-f]{6}"/g, `fill="${mono.fg}"`).replaceAll(/stroke="#[0-9A-Fa-f]{6}"/g, `stroke="${mono.fg}"`)}</g>`
    : `${svgItems(layers.background)}\n${svgItems(layers.foreground)}`;
  return masked(body, { px, mask, guides });
}
