// Cutsheet of the fleurons: the first sheet (four groups of six) and the later rounds.
//   node ../../woodcut-ornaments/cutsheet.mjs fleurons-sheet.mjs fleurons-cutsheet.png
import { build, NAMES } from './fleurons.mjs';
import { drawingSvg } from '../../woodcut-ornaments/scene.mjs';

const INK = '#2A241C', PAPER = '#EAE2D0';
const S = build(INK, PAPER);
// P6 is lettering, the one piece set in type instead of drawn from lines and arcs.
const draw = (f, px) => drawingSvg(f, px).replace('</svg>', f.text
  ? `<text x="0" y="8.5" text-anchor="middle" direction="rtl" font-family="'Frank Ruhl Libre',serif" font-weight="900" font-size="25" fill="${f.ink}">${f.text}</text></svg>` : '</svg>');
const first = (g, big, small) => Object.keys(S[g]).map((k, i) => ({ code: `${g}${i + 1}`, name: NAMES[g][k], big: draw(S[g][k](), big), small: [draw(S[g][k](), small)] }));
// later rounds: `scale` is CSS pixels per unit at the size used in the app
const later = (codes, mag, scale) => codes.map(k => { const f = S.V[k](); return { code: k, name: NAMES.V[k], big: draw(f, f.w * mag), small: [draw(f, f.w * scale)] }; });

export default {
  title: 'Woodshed fleurons',
  sub: 'Pick one per group by its code (for example C2, T1, R4), or mix.',
  groups: [
    { title: 'Centrepieces', sub: 'Fill the big void on empty screens: first launch, no songs picked, no search match.', cols: 3, options: first('C', 230, 150) },
    { title: 'From the poster', sub: 'Same job as the centrepieces, drawn from the poster’s own vocabulary.', cols: 3, options: first('P', 230, 150) },
    { title: 'Tailpieces', sub: 'Close the song list, in the empty space under the last row.', cols: 2, options: first('T', 480, 230) },
    { title: 'Rules', sub: 'Small dividers: under a dialog title and in the empty loops sheet.', cols: 2, options: first('R', 480, 150) },
    { title: 'Round two: three takes each on T4 and R5', cols: 3, options: [...later(['T4a', 'T4b', 'T4c'], 1.7, 1.4), ...later(['R5a', 'R5b', 'R5c'], 2.8, 1.42)] },
    { title: 'S: the gaps inside bars and headers', sub: 'Hidden when the gap is under 90 px.', cols: 3, options: later(['S1', 'S2', 'S3'], 5, 19 / 16) },
    { title: 'E: right end of the Player’s time row', sub: 'Shown only while that row has room. 24 px tall.', cols: 3, options: later(['E1', 'E2', 'E3'], 6, 1.5) },
    { title: 'M: beside the Player’s menu', sub: 'Gives way to a long song title. 18 px tall.', cols: 3, options: later(['M1', 'M2', 'M3', 'M4', 'M5', 'M6'], 6, 1.15) },
  ],
};
