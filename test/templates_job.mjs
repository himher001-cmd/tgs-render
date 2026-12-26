import fs from 'node:fs';
const local = (u) => u.replace('https://cdn.jsdelivr.net/npm/@fontsource', 'file:///home/claude/tgs-render/node_modules/@fontsource').replace(/@\d+\.\d+\.\d+/, '');
const names = ['type', 'photo', 'cover'];
const ids = { type: '2b82f7db', photo: 'b36df832', cover: 'c9c21578' };
const slides = names.map((n) => {
  const s = JSON.parse(fs.readFileSync(`/mnt/user-data/uploads/${ids[n]}-news-card-${n}.json`, 'utf8'));
  s.fonts = s.fonts.map((f) => ({ ...f, source: local(f.source) }));
  return { name: n, source: s };
});
fs.writeFileSync('test/templates_job.json', JSON.stringify({ jobId: 'test-templates', slides }));
for (const s of slides) console.log(s.name, s.source.elements.map((e) => e.type + ':' + (e.name || '') + (e.source ? '=' + String(e.source).slice(0, 60) : '')).join(' | '));
