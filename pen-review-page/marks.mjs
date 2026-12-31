// Show the user's saved marks: shoots each marked sheet with its ink and prints every typed comment.
//   node marks.mjs PAGE_DIR MARKS_FILE OUT_DIR
// MARKS_FILE is the db_list output for collection "marks" (one {id, data} per line, or an array). Documents that
// aren't pen records (a layout's own, such as lines-*) are skipped. The page loads marks from localStorage when it
// has no database, so the records are seeded there and each sheet is shot at the window width it was marked at.
import { createRequire } from 'node:module';
import fs from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');   // playwright is installed as a CommonJS package
const [dir, file, out] = process.argv.slice(2);
const txt = fs.readFileSync(file, 'utf8').trim();
const docs = txt.startsWith('[') ? JSON.parse(txt) : txt.split('\n').filter(l => l.startsWith('{')).map(l => JSON.parse(l));
const recs = docs.map(d => ({ id: d.id, ...(d.data || d) })).filter(r => r.screen && Array.isArray(r.strokes));
const key = r => r.v === 2 ? `marks-${r.id}` : `marks-${r.ver}-${r.screen}`;
fs.mkdirSync(out, { recursive: true });
const b = await chromium.launch();
for (const r of recs) {
  const p = await b.newPage({ viewport: { width: r.vw || 412, height: 900 }, deviceScaleFactor: 2 });
  await p.addInitScript(rs => { for (const [k, x] of rs) localStorage.setItem(k, JSON.stringify(x)); }, recs.map(x => [key(x), x]));
  await p.goto(`file://${dir}/index.html`); await p.waitForTimeout(600);
  const sheet = (await p.$$('[data-ink]'))[r.screen - 1];
  if (!sheet) { console.log(`${r.id}: the page has no sheet ${r.screen}`); await p.close(); continue; }
  await sheet.scrollIntoViewIfNeeded(); await p.waitForTimeout(200);
  await sheet.screenshot({ path: `${out}/sheet-${r.screen}.png` });
  for (const x of r.notes || []) { const q = typeof x === 'string' ? JSON.parse(x) : x; console.log(`sheet ${r.screen} (${r.title || r.id}) comment: ${q.t}`); }
  await p.close();
}
await b.close(); console.log(recs.length, 'marked sheets ->', out);
