// Write the finished Woodshed icon into an Android project and a docs folder:
//   node build-woodshed-icon.mjs <android res dir> <svg file>
// res/drawable/ic_launcher_{background,foreground,monochrome}.xml, the two adaptive icons in
// res/mipmap-anydpi-v26/, and the whole picture as one SVG.
import { woodshedIcon, layers, TAN, VIOLET } from './woodshed-icon.mjs';
import { vectorDrawable, adaptiveIcon } from '../../woodcut-ornaments/targets/android.mjs';
import { svgFile } from '../../woodcut-ornaments/targets/svg.mjs';
import { nodeCount } from '../../woodcut-ornaments/kit.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

const [res, svgOut] = process.argv.slice(2);
if (!res || !svgOut) throw new Error('usage: node build-woodshed-icon.mjs <android res dir> <svg file>');
const icon = woodshedIcon(), L = layers(icon);
const made = 'Generated with the woodcut-ornaments skill (jjmargolis/Skills); redraw it there.';
const files = {
  [join(res, 'drawable/ic_launcher_background.xml')]: vectorDrawable(L.background, { about: [
    'Launcher icon, background layer: tan paper and the half sun of rays behind the scroll.',
    made,
  ] }),
  [join(res, 'drawable/ic_launcher_foreground.xml')]: vectorDrawable(L.foreground, { about: [
    "Launcher icon, foreground layer: a fiddle's head in one path. The scroll with its spiral",
    'channel, the pegbox slot, four pegs and the neck, whose gaps are the nut and the strings.',
    made,
  ] }),
  [join(res, 'drawable/ic_launcher_monochrome.xml')]: vectorDrawable(L.monochrome, { about: [
    "Launcher icon, themed layer: the rays and the fiddle's head as one ink for the launcher to tint.",
    made,
  ] }),
  [join(res, 'mipmap-anydpi-v26/ic_launcher.xml')]: adaptiveIcon(),
  [join(res, 'mipmap-anydpi-v26/ic_launcher_round.xml')]: adaptiveIcon(),
  [svgOut]: svgFile({ items: [...L.background, ...L.foreground], box: [0, 0, 108, 108] }, {
    px: 432,
    title: 'Woodshed',
    about: [
      "The Woodshed launcher icon: a fiddle's head under a half sun, violet woodcut ink on tan paper.",
      "The canvas is Android's 108 dp adaptive-icon square; a launcher shows the middle 72 dp through its mask.",
      made,
    ],
  }),
};
for (const [file, text] of Object.entries(files)) {
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, text);
  const longest = Math.max(0, ...[...text.matchAll(/(?:pathData|\bd)="([^"]*)"/g)].map(m => m[1].length));
  console.log(file, `${text.length} bytes`, longest ? `longest path ${longest} chars` : '');
}
const f = icon.facts;
console.log(`palette ${TAN} ${VIOLET}; neck axis x = ${f.neckAxis.toFixed(2)}; sun (${f.sun.x.toFixed(2)}, ${f.sun.y.toFixed(2)}); round ${f.round.toFixed(2)}; paper band ${f.band.toFixed(2)}; nut y = ${f.nutY.toFixed(2)}; reach ${f.reach.toFixed(2)} of 33`);
console.log(`rays: ${icon.rays.length} shapes, ${nodeCount(icon.rays)} points; figure: ${icon.figure.length} shapes, ${nodeCount(icon.figure)} points`);
