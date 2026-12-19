# tgs-render

Renders The Gospel Scene's Instagram images on GitHub Actions, in place of Creatomate.

- `src/renderscript.mjs` turns the RenderScript JSON our n8n workflows already build into an HTML page (same fonts, colours and layout units as Creatomate).
- `src/render.mjs` opens each page in headless Chromium and saves a 1080 x 1350 JPEG.
- `.github/workflows/render.yml` is started by n8n with the slides to render.

Test locally: `node test/make_job.mjs && node src/render.mjs test/awards_job.json test/out`
