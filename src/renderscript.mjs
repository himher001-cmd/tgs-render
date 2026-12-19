// Turns a Creatomate RenderScript document (the subset The Gospel Scene uses for still images) into one HTML page.
// Supported: shape (rectangles), text (fixed or auto-fitted size, inline [style]/[color]/[size]/[weight]/[family] markup,
// pill backgrounds, uppercase, letter spacing), image (cover/contain with alignment). Units follow Creatomate:
// letter_spacing is % of font size / 10, line_height and background padding are % of font size, anchors are % of the
// element's own size.

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const px = (v, ref) => {
  if (v == null || v === '') return null;
  if (typeof v === 'number') return v;
  const s = String(v).trim();
  if (s.endsWith('px')) return parseFloat(s);
  if (s.endsWith('%')) return ref != null ? (parseFloat(s) / 100) * ref : null;
  return parseFloat(s);
};
const pct = (v, dflt) => {
  if (v == null || v === '') return dflt;
  return parseFloat(String(v)) / 100;
};

// Creatomate inline markup to HTML spans. Tags nest; unknown tags are left as text.
export function markup(text) {
  const out = [];
  const re = /\[(\/)?(style|color|size|weight|family|opacity)(?:\s+([^\]]+))?\]/g;
  let last = 0, m;
  const stack = [];
  while ((m = re.exec(text))) {
    out.push(esc(text.slice(last, m.index)));
    last = re.lastIndex;
    const [, closing, tag, val] = m;
    if (closing) {
      const i = stack.lastIndexOf(tag);
      if (i >= 0) { stack.splice(i, 1); out.push('</span>'); }
      continue;
    }
    const v = String(val || '').trim();
    const css = tag === 'style' ? `font-style:${esc(v)}` : tag === 'color' ? `color:${esc(v)}` : tag === 'size' ? `font-size:${parseFloat(v) / 100}em`
      : tag === 'weight' ? `font-weight:${esc(v)}` : tag === 'family' ? `font-family:'${esc(v)}'` : `opacity:${parseFloat(v) / 100}`;
    stack.push(tag);
    out.push(`<span style="${css}">`);
  }
  out.push(esc(text.slice(last)));
  while (stack.pop()) out.push('</span>');
  return out.join('');
}

function frame(el, W, H) {
  const x = px(el.x, W) ?? W / 2, y = px(el.y, H) ?? H / 2;
  const w = px(el.width, W), h = px(el.height, H);
  const ax = pct(el.x_anchor, 0.5) * 100, ay = pct(el.y_anchor, 0.5) * 100;
  return { x, y, w, h, ax, ay };
}

function shape(el, W, H) {
  const f = frame(el, W, H);
  return `<div class="el" style="left:${f.x}px;top:${f.y}px;width:${f.w ?? 0}px;height:${f.h ?? 0}px;transform:translate(-${f.ax}%,-${f.ay}%);background:${esc(el.fill_color || 'transparent')}"></div>`;
}

function image(el, W, H, fit) {
  const f = frame(el, W, H);
  const xa = pct(el.x_alignment, 0.5) * 100, ya = pct(el.y_alignment, 0.5) * 100;
  const mode = (el.fit || fit || 'cover') === 'contain' ? 'contain' : (el.fit === 'fill' ? 'fill' : 'cover');
  return `<img class="el" src="${esc(el.source || '')}" style="left:${f.x}px;top:${f.y}px;width:${f.w ?? W}px;height:${f.h ?? H}px;transform:translate(-${f.ax}%,-${f.ay}%);object-fit:${mode};object-position:${xa}% ${ya}%">`;
}

function text(el, W, H, i) {
  const f = frame(el, W, H);
  const xa = pct(el.x_alignment, 0), ya = pct(el.y_alignment, 0);
  const fixed = el.font_size != null && el.font_size !== '' ? px(el.font_size, Math.min(W, H)) : null;
  const vmin = Math.min(W, H) / 100;
  const min = px(el.font_size_minimum, null) ?? vmin, max = px(el.font_size_maximum, null) ?? 100 * vmin;
  const lh = pct(el.line_height, 1.15);
  const ls = pct(el.letter_spacing, 0) / 10; // em
  const wrap = el.text_wrap !== false;
  const bg = el.background_color;
  const bx = pct(el.background_x_padding, 0.25), by = pct(el.background_y_padding, 0.25);
  const br = pct(el.background_border_radius, 0);
  const content = markup(String(el.text ?? ''));
  const base = [
    `font-family:'${esc(el.font_family || 'Instrument Sans')}'`, `font-weight:${esc(el.font_weight || '400')}`,
    `font-style:${esc(el.font_style || 'normal')}`, `color:${esc(el.fill_color || '#000')}`, `line-height:${lh}`,
    `letter-spacing:${ls}em`, `text-transform:${esc(el.text_transform || 'none')}`, `white-space:${wrap ? 'normal' : 'nowrap'}`,
    `text-align:${xa <= 0.25 ? 'left' : xa >= 0.75 ? 'right' : 'center'}`, 'overflow-wrap:normal',
  ];
  const bgCss = bg ? `background:${esc(bg)};padding:${by}em ${bx}em;border-radius:${br >= 1 ? '999px' : br * 100 + '%'};-webkit-box-decoration-break:clone;box-decoration-break:clone` : '';
  const inner = `<span class="t"${bgCss ? ` style="${bgCss}"` : ''}>${content}</span>`;
  const fitAttr = fixed == null ? ` data-fit="1" data-min="${min}" data-max="${max}"` : '';
  const size = fixed != null ? fixed : max;
  if (f.w == null) {
    // Hugs its content: one line, no box
    return `<div class="el tx" id="t${i}"${fitAttr} style="left:${f.x}px;top:${f.y}px;transform:translate(-${f.ax}%,-${f.ay}%);font-size:${size}px;${base.join(';')};white-space:nowrap">${inner}</div>`;
  }
  const just = ya <= 0.25 ? 'flex-start' : ya >= 0.75 ? 'flex-end' : 'center';
  return `<div class="el tx box" id="t${i}"${fitAttr} style="left:${f.x}px;top:${f.y}px;width:${f.w}px;${f.h != null ? `height:${f.h}px;` : ''}transform:translate(-${f.ax}%,-${f.ay}%);display:flex;flex-direction:column;justify-content:${just};font-size:${size}px;${base.join(';')}"><div class="in">${inner}</div></div>`;
}

export function toHtml(doc) {
  const W = doc.width || 1080, H = doc.height || 1350;
  const fonts = (doc.fonts || []).map((f) => `@font-face{font-family:'${esc(f.family)}';font-weight:${esc(f.weight || 400)};font-style:${esc(f.style || 'normal')};src:url('${esc(f.source)}');font-display:block}`).join('\n');
  const els = (doc.elements || []).map((el, i) => {
    if (el.visible === false) return '';
    if (el.type === 'shape') return shape(el, W, H);
    if (el.type === 'image') return image(el, W, H);
    if (el.type === 'text') return text(el, W, H, i);
    return '';
  }).join('\n');
  return `<!doctype html><html><head><meta charset="utf-8"><style>
${fonts}
html,body{margin:0;padding:0;background:${esc(doc.fill_color || '#000')}}
#c{position:relative;width:${W}px;height:${H}px;overflow:hidden;background:${esc(doc.fill_color || 'transparent')}}
.el{position:absolute;box-sizing:border-box;margin:0}
.tx{-webkit-font-smoothing:antialiased;text-rendering:geometricPrecision;font-kerning:normal}
.box .in{width:100%}
</style></head><body><div id="c">${els}</div>
<script>
// Auto-size: the largest size between min and max where the text fits the box (with ~10% headroom on height, like Creatomate)
window.fitAll = function () {
  for (const el of document.querySelectorAll('[data-fit]')) {
    const min = +el.dataset.min, max = +el.dataset.max;
    const box = el.classList.contains('box');
    const bw = el.clientWidth, bh = el.style.height ? parseFloat(el.style.height) : Infinity;
    const inner = box ? el.querySelector('.in') : el;
    const fits = (s) => {
      el.style.fontSize = s + 'px';
      if (!box) return true;
      const tooWide = inner.scrollWidth > bw + 1 || Array.from(inner.querySelectorAll('.t')).some((t) => t.getBoundingClientRect().width > bw + 1);
      return !tooWide && inner.scrollHeight <= bh * 0.9 + 0.5;
    };
    let lo = min, hi = max, best = min;
    if (fits(max)) best = max; else {
      for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (fits(mid)) { best = mid; lo = mid; } else hi = mid; }
    }
    el.style.fontSize = best + 'px';
  }
};
</script></body></html>`;
}
