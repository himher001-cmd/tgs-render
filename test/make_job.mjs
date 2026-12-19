import fs from 'node:fs';
const code = fs.readFileSync('/home/claude/tgs/specials/build.js', 'utf8');
const out = new Function(code)();
const local = (u) => u.replace('https://cdn.jsdelivr.net/npm/@fontsource', 'file:///home/claude/tgs-render/node_modules/@fontsource').replace('@5.3.0', '');
const slides = out.map((o) => { const s = o.json.body.source; s.fonts = s.fonts.map((f) => ({ ...f, source: local(f.source) })); return { name: o.json.body.metadata, source: s }; });
fs.writeFileSync('test/awards_job.json', JSON.stringify({ jobId: 'test-awards', slides }));
console.log(slides.length, slides[0].source.fonts[0].source);
