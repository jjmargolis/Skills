// Cutsheet of the launcher icon, round by round: A to F, the bow for F, the rays for F2, then
// the scroll alone and centred on its neck.
//   node ../../woodcut-ornaments/cutsheet.mjs icon-sheet.mjs icon-cutsheet.png
import * as D from './icon.mjs';
import { stats } from '../../woodcut-ornaments/scene.mjs';
import { iconSvg } from '../../woodcut-ornaments/targets/android.mjs';

const NOTE = {
  A: 'Upright fiddle on a sun disc, bow crossed behind the neck. The rays go straight and flame by turns.',
  B: 'The poster’s own split: sunrise in violet above, paper below with a vine leaf and grapes each side.',
  C: 'Fiddle and bow crossed corner to corner, inked on paper, with a trio of rays above and beside.',
  D: 'The body fills the icon, the bow lies across the strings, twelve straight rays fan out behind.',
  E: 'Fiddle and bow inside two leafy branches, each ending in a bunch of grapes.',
  F: 'The scroll and pegs alone, the bow across the neck, a trio of rays either side.',
  F1: 'The frog end lies across the strings: button, frog with its eye, thumb leather and wire winding.',
  F2: 'The tip end lies across the strings: the head with its plate, the hair running into it.',
  F3: 'The frog end again, with the bow tucked behind the neck, so the neck and strings stay whole.',
  F2a: 'A ray every 15 degrees over the upper half.',
  F2b: 'A ray every 11 degrees.',
  F2c: 'A ray every 9 degrees.',
  F4: 'No bow. The sun is centred on the volute’s round and sits in the middle of the canvas.',
  F5: 'F4 with the neck’s axis on the canvas centre line; the scroll leans left of it.',
};
const shadow = svg => `<span style="display:inline-block;line-height:0;filter:drop-shadow(0 3px 7px rgba(42,27,63,.28))">${svg}</span>`;
const option = id => {
  const d = D['design' + id](), bg = stats(d.layers.background), fg = stats(d.layers.foreground);
  return {
    code: d.id, name: d.name, layers: d.layers,
    note: `${NOTE[id]} ${bg.paths + fg.paths} paths, ${bg.nodes + fg.nodes} points; reaches ${d.reach.toFixed(1)} of 33 dp.`,
    big: shadow(iconSvg(d.layers, { px: 300 })),
    small: [iconSvg(d.layers, { px: 84, mask: 'circle' }), iconSvg(d.layers, { px: 60 }), iconSvg(d.layers, { px: 44 })],
  };
};
const one = 'ABCDEF'.split('').map(option), two = ['F1', 'F2', 'F3'].map(option);
const three = ['F2a', 'F2b', 'F2c'].map(option), four = ['F4', 'F5'].map(option);
const shelf = (options, mask) => options.map(o => ({ code: o.code, big: iconSvg(o.layers, { px: 60, mask }) }));

export default {
  title: 'Woodshed app icon',
  sub: 'Fiddle and bow in the poster’s two inks. Every curve is a straight line or a circular arc.',
  groups: [
    { title: 'Round one: six attempts', cols: 3, options: one },
    { title: 'At launcher size', sub: 'Samsung mask on a dark wallpaper, Pixel mask on a light one.', cols: 6, ground: 'linear-gradient(135deg,#27405c,#6a4468)', options: shelf(one, 'squircle') },
    { cols: 6, ground: 'linear-gradient(135deg,#8a7a5c,#5f7480)', options: shelf(one, 'circle') },
    { title: 'Round two: F with the bow at the scroll’s scale', sub: 'A life-size bow is 745 mm, so only one end fits in view.', cols: 3, options: two },
    { title: 'Round three: F2 with a fuller sun', cols: 3, options: three },
    { title: 'Rounds four and five: the scroll alone', sub: 'F5 is the icon that shipped; woodshed-icon.mjs redraws it as plain filled shapes.', cols: 3, options: four },
  ],
};
