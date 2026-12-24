// Stills of a relief map page, by moving its clock: the whole place, then moments through the route.
//   node film.mjs <folder with page.html> <place> <out-dir> [frames, default 5]
// Needs Playwright's Chromium. It may draw in software, so it proves the picture; time the speed on a real phone.
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { extname, join, normalize, resolve } from 'node:path';
const { chromium } = createRequire(import.meta.url)('playwright');
const [, , root, place, out, count = '5'] = process.argv;
if (!out) { console.error('usage: node film.mjs <folder with page.html> <place> <out-dir> [frames]'); process.exit(2); }
for (const [file, say] of [['page.html', 'copy the skill folder there'], [`${place}/place.json`, 'run build.py first']])
  if (!existsSync(join(root, file))) { console.error(`error: no ${join(root, file)}: ${say}`); process.exit(1); }
mkdirSync(out, { recursive: true });

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.png': 'image/png' };
const server = createServer((req, res) => {
  const file = join(resolve(root), normalize(new URL(req.url, 'http://x').pathname));
  try { const body = readFileSync(file); res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' }).end(body); } catch { res.writeHead(404).end(); }
}).listen(0, '127.0.0.1');
await new Promise(done => server.on('listening', done));

const browser = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });
const page = await browser.newPage({ viewport: { width: 412, height: 915 }, deviceScaleFactor: 2 }), errors = [];
page.on('pageerror', e => errors.push(e.message));
await page.goto(`http://127.0.0.1:${server.address().port}/page.html?place=${encodeURIComponent(place)}&still`);
await page.waitForSelector('body[data-ready]', { timeout: 60000 }).catch(() => errors.push('the page never became ready'));
if (!errors.length) {
  await page.screenshot({ path: join(out, '0-whole.png') });
  console.log(await page.evaluate(() => window.facts));
  if (await page.locator('#play').isVisible()) {
    await page.click('#play');
    const { seconds = 12 } = await page.evaluate(p => fetch(`./${p}/setup.json`).then(r => r.json()), place), n = Number(count), each = (seconds + 4) * 1000 / (n + 1);
    for (let i = 1; i <= n; i++) { await page.evaluate(ms => window.step(ms), Math.round(each)); await page.screenshot({ path: join(out, `${i}-route.png`) }); }
  }
}
await browser.close(); server.close();
if (errors.length) { console.error(errors.join('\n')); process.exit(1); }
