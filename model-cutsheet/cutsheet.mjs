// A photo cutsheet: each model from two angles, with every reference photo of the real thing under it, uncropped.
//
//   node cutsheet.mjs sheet.json <out folder> [--name cutsheet]
//
// sheet.json: { title, models: [{ name, checked, guessed, cuts: [{ src, caption }, { src, caption }],
//                                 photos: [{ src, credit, licence }] }] }
// Paths are relative to sheet.json. Two models a page, 1080 x 1920 so that a page fills a phone. Writes <name>.pdf and
// one JPEG a page, <name>-1.jpg, <name>-2.jpg ... Needs Playwright.
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const PAGE = [1080, 1920], WIDTH = 1000, GAP = 8;
const esc = s => String(s).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('"', '&quot;');

function read(file) {
  let sheet;
  try { sheet = JSON.parse(readFileSync(file, 'utf8')); } catch (e) { throw new Error(`${file}: ${e.code === 'ENOENT' ? 'no such file' : e.message}`); }
  const wrong = [], path = src => resolve(dirname(file), src);
  if (!sheet.title) wrong.push('the sheet has no title');
  if (!Array.isArray(sheet.models) || !sheet.models.length) throw new Error([...wrong, 'the sheet needs a list of models'].join('\n       '));
  for (const m of sheet.models) {
    const who = m.name || 'a model with no name';
    m.photos ??= [];
    if (!m.name) wrong.push(who);
    if (m.cuts?.length !== 2) wrong.push(`${who}: give two cuts`);
    if (!m.guessed) wrong.push(`${who}: say what is guessed, or "nothing"`);
    if (m.photos.length && !m.checked) wrong.push(`${who}: say what was checked against the photos`);
    if (!m.photos.length && m.checked) wrong.push(`${who}: nothing can be checked against photos it does not have`);
    if (m.photos.length > 8) wrong.push(`${who}: keep the eight most useful photos`);
    for (const p of [...m.cuts ?? [], ...m.photos]) if (!p.src || !existsSync(path(p.src))) wrong.push(`${who}: no picture at ${p.src}`); else p.url = pathToFileURL(path(p.src)).href;
  }
  if (wrong.length) throw new Error(wrong.join('\n       '));
  return sheet;
}

function section(m) {
  const cuts = m.cuts.map(c => `<figure><img src="${c.url}"><figcaption>${esc(c.caption ?? '')}</figcaption></figure>`).join('');
  const credits = [...new Set(m.photos.map(p => [p.credit, p.licence || 'reference only'].filter(Boolean).join(', ')))].join('; ');
  const note = m.photos.length ? `<b>Checked:</b> ${esc(m.checked)}. <b>Guessed:</b> ${esc(m.guessed)}.` : `<b>Guessed:</b> ${esc(m.guessed)}.`;
  const photos = m.photos.length
    ? `<div class="collage">${m.photos.map(p => `<img src="${p.url}">`).join('')}</div><p class="credit">Photos: ${esc(credits)}</p>`
    : '<div class="none"><b>No photo yet</b> Not compared with the real thing</div>';
  return `<section class="${m.photos.length ? 'has' : ''}"><h2>${esc(m.name)}</h2><p>${note}</p><div class="cuts">${cuts}</div>${photos}</section>`;
}

const css = `
@page { size: ${PAGE[0]}px ${PAGE[1]}px; margin: 0 }
* { box-sizing: border-box; margin: 0 }
body { font-family: Arial, "Liberation Sans", sans-serif; color: #22262A; background: #F7F4ED; -webkit-print-color-adjust: exact }
.page { width: ${PAGE[0]}px; height: ${PAGE[1]}px; padding: 40px; display: flex; flex-direction: column; gap: 32px; break-after: page; overflow: hidden }
.page:last-child { break-after: auto }
header { display: flex; justify-content: space-between; gap: 40px; font-size: 26px; color: #5C6165; border-bottom: 4px solid #22262A; padding-bottom: 12px }
section { display: flex; flex-direction: column; gap: 12px; min-height: 0 }
section.has { flex: 1; max-height: 50% }
h2 { font-size: 38px; line-height: 1.1 } p { font-size: 26px; line-height: 1.3 }
.cuts { display: grid; grid-template-columns: 1fr 1fr; gap: ${GAP}px } figure img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: #EBE7DE }
figcaption, .credit { font-size: 22px; line-height: 1.3; color: #5C6165; margin-top: 4px } .credit { margin-top: 0 }
.collage { flex: 1; min-height: 0; display: flex; flex-wrap: wrap; gap: ${GAP}px; align-content: flex-start } .collage img { display: block }
.none { border: 3px dashed #A39C8C; padding: 20px; font-size: 26px; color: #5C6165; text-align: center } .none b { color: #22262A; margin-right: 12px }`;

const html = (sheet, pages) => `<!doctype html><meta charset="utf-8"><title>${esc(sheet.title)}</title><style>${css}</style>${pages.map((models, i) =>
  `<div class="page"><header><span>${esc(sheet.title)}</span><span>${i + 1} of ${pages.length}</span></header>${models.map(section).join('')}</div>`).join('')}`;

// Runs in the page. Breaks each collage into the rows that show the photos largest, every photo whole and in the order given.
function layOut({ width, gap }) {
  for (const box of document.querySelectorAll('.collage')) {
    const images = [...box.children], shape = images.map(i => i.naturalWidth / i.naturalHeight), height = box.clientHeight; let best;
    for (let breaks = 0; breaks < 2 ** (images.length - 1); breaks++) {
      const rows = [[0]];
      for (let i = 1; i < images.length; i++) breaks >> (i - 1) & 1 ? rows.push([i]) : rows.at(-1).push(i);
      const sums = rows.map(r => r.reduce((s, i) => s + shape[i], 0));
      // Every row is w wide; solve for the widest w whose rows still fit the height.
      const fixed = gap * (rows.length - 1) - rows.reduce((s, r, n) => s + gap * (r.length - 1) / sums[n], 0);
      const w = Math.min(width, (height - fixed) / sums.reduce((s, q) => s + 1 / q, 0)), tall = rows.map((r, n) => (w - gap * (r.length - 1)) / sums[n]);
      const area = tall.reduce((s, h, n) => s + h * h * sums[n], 0);
      if (tall.every(h => h > 0) && (!best || area > best.area)) best = { area, rows, tall };
    }
    if (!best) throw new Error('no room for the photos: use fewer, or shorten the note above them');
    box.style.flex = 'none';      // so the credit sits right under the photos
    box.replaceChildren(...best.rows.map((r, n) => {
      const row = document.createElement('div'); row.style.cssText = `display:flex;gap:${gap}px;width:100%`;
      for (const i of r) { images[i].style.height = `${best.tall[n]}px`; images[i].style.width = `${best.tall[n] * shape[i]}px`; row.append(images[i]); }
      return row;
    }));
  }
  const cut = [...document.querySelectorAll('.page')].findIndex(p => p.scrollHeight > p.clientHeight + 1);
  if (cut >= 0) throw new Error(`page ${cut + 1} is too full: shorten its notes`);
}

const args = process.argv.slice(2), at = args.indexOf('--name'), name = at < 0 ? 'cutsheet' : args.splice(at, 2)[1], [file, out] = args;
if (!out || !name) { console.error('usage: node cutsheet.mjs sheet.json <out folder> [--name cutsheet]'); process.exit(2); }
let browser;
try {
  const sheet = read(file), pages = Array.from({ length: Math.ceil(sheet.models.length / 2) }, (_, i) => sheet.models.slice(i * 2, i * 2 + 2)), { chromium } = createRequire(import.meta.url)('playwright');
  mkdirSync(out, { recursive: true });
  browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: PAGE[0], height: PAGE[1] } });
  await page.goto(pathToFileURL(resolve(file)).href);      // a file address, so the page may load the pictures beside it
  await page.setContent(html(sheet, pages), { waitUntil: 'load' });
  await page.evaluate(() => Promise.all([...document.images].map(i => i.decode().catch(() => { throw new Error(`cannot read ${decodeURI(i.src)}`); }))));
  await page.evaluate(layOut, { width: WIDTH, gap: GAP });
  await page.pdf({ path: join(out, `${name}.pdf`), width: `${PAGE[0]}px`, height: `${PAGE[1]}px`, printBackground: true });
  for (const [i, p] of (await page.$$('.page')).entries()) await p.screenshot({ path: join(out, `${name}-${i + 1}.jpg`), type: 'jpeg', quality: 88 });
  const missing = sheet.models.filter(m => !m.photos.length).length, unlicensed = sheet.models.flatMap(m => m.photos).filter(p => !p.licence).length;
  console.log(`${sheet.models.length} models on ${pages.length} pages; ${missing} without a photo`);
  if (unlicensed) console.log(`private: ${unlicensed} photos have no licence, so keep this sheet out of anything published`);
} catch (e) { console.error(`error: ${e.message.replace(/^page\.evaluate: Error: /, '').split('\n    at ')[0]}`); process.exitCode = 1; }
await browser?.close();
