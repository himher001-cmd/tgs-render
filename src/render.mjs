// Renders a job of RenderScript documents to JPEGs: node src/render.mjs job.json outDir
// job.json: { "jobId": "...", "slides": [ { "name": "TGS-...#1", "source": { RenderScript } } or { "name", "template_id", "modifications" }, ... ] }
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { toHtml } from './renderscript.mjs';
import { fillTemplate } from './templates.mjs';

const [, , jobPath, outDir = 'out'] = process.argv;
const job = JSON.parse(fs.readFileSync(jobPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });

const browser = await chromium.launch();
const results = [];
try {
  for (const [i, slide] of job.slides.entries()) {
    const doc = slide.source || fillTemplate(slide.template_id, slide.modifications);
    const W = doc.width || 1080, H = doc.height || 1350;
    const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
    // Loaded from a file so local fonts work in tests; remote fonts and images load the same way
    const htmlFile = path.resolve(outDir, `${String(i + 1).padStart(2, '0')}.html`);
    fs.writeFileSync(htmlFile, toHtml(doc));
    await page.goto('file://' + htmlFile, { waitUntil: 'networkidle', timeout: 60000 });
    await page.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(Array.from(document.images).map((im) => (im.complete ? 0 : new Promise((r) => { im.onload = im.onerror = r; }))));
      window.fitAll();
    });
    const broken = await page.evaluate(() => Array.from(document.images).filter((im) => !im.naturalWidth).map((im) => im.src));
    const file = path.join(outDir, `${String(i + 1).padStart(2, '0')}.jpg`);
    await page.locator('#c').screenshot({ path: file, type: 'jpeg', quality: 92 });
    await page.close();
    results.push({ name: slide.name || `#${i + 1}`, file, error: broken.length ? `Image did not load: ${broken[0].slice(0, 200)}` : '' });
  }
} finally {
  await browser.close();
}
fs.writeFileSync(path.join(outDir, 'results.json'), JSON.stringify({ jobId: job.jobId, results }, null, 2));
console.log(JSON.stringify(results));
