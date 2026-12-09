// Rendering through Playwright's Chromium: SVG or HTML to PNG, and a pixel comparison.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
let browser;

/** Screenshot an <svg> or a whole HTML document. Omit `height` to fit the document's content. */
export async function png(svgOrHtml, file, { width, height, scale = 1, bg = 'transparent' } = {}) {
  browser ??= await chromium.launch();
  width = Math.round(width);
  const page = await browser.newPage({ viewport: { width, height: Math.round(height ?? 800) }, deviceScaleFactor: scale });
  const html = svgOrHtml.trimStart().startsWith('<svg')
    ? `<!doctype html><html><body style="margin:0;background:${bg}">${svgOrHtml}</body></html>` : svgOrHtml;
  await page.setContent(html);
  await page.evaluate(() => document.fonts.ready);
  height = Math.round(height ?? await page.evaluate(() => Math.ceil(document.documentElement.getBoundingClientRect().height)));
  await page.setViewportSize({ width, height });
  await page.screenshot({ path: file, omitBackground: bg === 'transparent', clip: { x: 0, y: 0, width, height } });
  await page.close();
  return { width, height };
}

/**
 * Rasterise two <svg> documents at px x px (or px wide and `height` high) and compare every
 * pixel, alpha included (or over the colour `bg`, when given). Returns {differing, worst,
 * worstLuma}: the count of unequal pixels, the largest difference in any channel, and the
 * largest difference in brightness, and `at`, the pixel where that is.
 */
export async function pixelDiff(svgA, svgB, px, { bg = null, height = px } = {}) {
  browser ??= await chromium.launch();
  const page = await browser.newPage();
  const result = await page.evaluate(async ([a, b, size, tall, ground]) => {
    const raster = async svg => {
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      await img.decode();
      const ctx = Object.assign(document.createElement('canvas'), { width: size, height: tall }).getContext('2d');
      if (ground) { ctx.fillStyle = ground; ctx.fillRect(0, 0, size, tall); }
      ctx.drawImage(img, 0, 0, size, tall);
      return ctx.getImageData(0, 0, size, tall).data;
    };
    const [da, db] = [await raster(a), await raster(b)];
    let differing = 0, worst = 0, worstLuma = 0, at = null;
    for (let i = 0; i < da.length; i += 4) {
      const r = Math.abs(da[i] - db[i]), g = Math.abs(da[i + 1] - db[i + 1]), bl = Math.abs(da[i + 2] - db[i + 2]), al = Math.abs(da[i + 3] - db[i + 3]);
      const d = Math.max(r, g, bl, al);
      if (d) { differing++; worst = Math.max(worst, d); const l = Math.floor((299 * r + 587 * g + 114 * bl) / 1000); if (l > worstLuma) { worstLuma = l; at = [(i / 4) % size, Math.floor(i / 4 / size)]; } }
    }
    return { differing, worst, worstLuma, at };
  }, [svgA, svgB, px, Math.round(height), bg]);
  await page.close();
  return result;
}

export async function done() { await browser?.close(); browser = undefined; }
