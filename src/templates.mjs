// Fills a news-card template (copied from Creatomate, saved under templates/<template_id>.json) with
// Creatomate-style modifications: "Name" sets an element's text (or an image's source), "Name.prop" sets a property,
// and an empty value ({} or "") removes the element.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'templates');

export function fillTemplate(templateId, mods) {
  if (!/^[0-9a-f-]{36}$/.test(String(templateId))) throw new Error('Bad template id ' + templateId);
  const doc = JSON.parse(fs.readFileSync(path.join(DIR, templateId + '.json'), 'utf8'));
  doc.output_format = 'jpg';
  const byName = {};
  doc.elements.forEach((e) => { if (e.name) byName[e.name] = e; });
  const drop = new Set();
  for (const [key, value] of Object.entries(mods || {})) {
    const dot = key.indexOf('.');
    const name = dot < 0 ? key : key.slice(0, dot);
    const el = byName[name];
    if (!el) continue;
    const empty = value == null || value === '' || (typeof value === 'object' && !Object.keys(value).length);
    if (dot < 0) {
      if (empty) { drop.add(name); continue; }
      if (el.type === 'image' || el.type === 'video') el.source = String(value); else el.text = String(value);
    } else {
      el[key.slice(dot + 1)] = value;
    }
  }
  doc.elements = doc.elements.filter((e) => !drop.has(e.name));
  return doc;
}
