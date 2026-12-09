// Scene items -> Android VectorDrawable XML, and back to SVG to check what was written.
import { pathData } from './kit.mjs';

const xmlComment = lines => ['<!--', ...lines.map(l => `    ${l}`), '-->'].join('\n');

/**
 * A square VectorDrawable of `size` dp (108 is an adaptive-icon layer). Items are the same ones
 * the SVG writer takes. `about` is a list of lines for a leading comment: say what the file
 * draws and where it is regenerated.
 */
export function vectorDrawable(items, { size = 108, about = null } = {}) {
  const one = (it, pad) => {
    if (it.items) {
      return [
        `${pad}<group>`,
        `${pad}    <clip-path android:pathData="${pathData(it.clip)}" />`,
        ...it.items.map(x => one(x, pad + '    ')),
        `${pad}</group>`,
      ].join('\n');
    }
    const a = [];
    if (it.fill) a.push(`android:fillColor="${it.fill}"`);
    a.push(`android:pathData="${pathData(it.paths)}"`);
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
    `    android:width="${size}dp"`,
    `    android:height="${size}dp"`,
    `    android:viewportWidth="${size}"`,
    `    android:viewportHeight="${size}">`,
    ...items.map(it => one(it, '    ')),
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

/**
 * Read a VectorDrawable written above back into SVG markup (the inside of an <svg>), applying
 * Android's defaults (miter join, butt cap, nonzero fill) rather than the scene's. Rendering
 * this beside the direct SVG shows whether the XML says what the preview showed.
 */
let seq = 0;
export function vectorDrawableToSvg(xml, { tint = null } = {}) {
  const attrs = tag => Object.fromEntries([...tag.matchAll(/android:(\w+)="([^"]*)"/g)].map(m => [m[1], m[2]]));
  const col = c => (tint && c ? tint : c);
  let out = '';
  for (const m of xml.matchAll(/<(\/?)(vector|group|clip-path|path)\b([^>]*?)\/?>/g)) {
    const [, close, tag, rest] = m, a = attrs(rest);
    if (tag === 'vector') continue;
    if (tag === 'group') { out += close ? '</g>' : '<g>'; continue; }
    if (tag === 'clip-path') {
      const id = `vc${++seq}`;
      // the clip applies to the rest of its group: reopen the group with the clip attached
      out = out.replace(/<g>$/, `<clipPath id="${id}"><path d="${a.pathData}"/></clipPath><g clip-path="url(#${id})">`);
      continue;
    }
    const p = [`d="${a.pathData}"`, `fill="${col(a.fillColor) ?? 'none'}"`];
    if (a.fillType === 'evenOdd') p.push('fill-rule="evenodd"');
    if (a.strokeColor) p.push(`stroke="${col(a.strokeColor)}"`, `stroke-width="${a.strokeWidth}"`, `stroke-linejoin="${a.strokeLineJoin ?? 'miter'}"`, `stroke-linecap="${a.strokeLineCap ?? 'butt'}"`, 'stroke-miterlimit="4"');
    out += `<path ${p.join(' ')}/>`;
  }
  return out;
}
