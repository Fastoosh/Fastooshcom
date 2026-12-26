// Turns a guide's article text (simple markdown) into safe HTML.
// Used by the article page, the admin preview AND scripts/prerender.mjs, so
// visitors and search engines always get the same content. Plain JS because
// the prerender script runs in Node without a build step.
//
// Supported: ## and ### headings, paragraphs, - and 1. lists, | tables |,
// **bold**, `code`, [links](/page), ![alt](/image.webp "caption" 2560x1440),
// and a call-to-action box:
//   :::cta Box title
//   Text
//   [Button text](/tools/…)
//   :::
// Everything is escaped first: HTML typed in the text is shown, never run.

const esc = (s) => String(s ?? '')
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Only site paths, #anchors, https and mailto are allowed. */
const safeHref = (raw) => {
  const u = String(raw).trim();
  if (/^\/(?![/\\])/.test(u) || /^#/.test(u) || /^https:\/\//i.test(u) || /^mailto:/i.test(u)) return u;
  return null;
};
/** `label` and `href` are already escaped. An unsafe address leaves only the text. */
const link = (label, href, cls = '') => {
  if (!safeHref(href)) return label;
  const out = /^https:/i.test(href) ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a href="${href}"${cls ? ` class="${cls}"` : ''}${out}>${label}</a>`;
};

/** Bold, code and links inside one line. */
export function renderInline(text) {
  const codes = [];
  return esc(text)
    .replace(/\u0000/g, '')
    .replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`)
    .replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, label, href) => link(label, href))
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\u0000(\d+)\u0000/g, (_, n) => `<code>${codes[n]}</code>`);
}

/** The same text without any formatting marks (structured data, previews). */
export function markdownToText(text) {
  return String(text ?? '')
    .replace(/^:::.*$/gm, ' ')
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, ' ')
    .replace(/\[([^\]]+)\]\([^)\s]+\)/g, '$1')
    .replace(/^#{2,3}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\s+/g, ' ')
    .trim();
}

const IMAGE = /^!\[([^\]]*)\]\((\S+?)(?:\s+"([^"]*)")?(?:\s+(\d+)x(\d+))?\)$/;

/** Address of the first image, for link previews and structured data. */
export function firstImage(text) {
  for (const line of String(text ?? '').split(/\r?\n/)) {
    const m = line.trim().match(IMAGE);
    if (m && safeHref(m[2])) return m[2];
  }
  return '';
}

const anchor = (s) => markdownToText(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
  .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

const cells = (row) => row.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());

export function renderArticle(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').split('\n');
  const used = new Set();
  const out = [];
  let i = 0;
  const startsBlock = (l) => /^(#{2,3}\s|[-*]\s|\d+\.\s|\||:::)/.test(l) || IMAGE.test(l);

  while (i < lines.length) {
    const line = lines[i].trim();
    if (!line) { i++; continue; }

    const h = line.match(/^(#{2,3})\s+(.+)$/);
    if (h) {
      const level = h[1].length;
      const base = anchor(h[2]) || 'section';
      let id = base;
      for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
      used.add(id);
      out.push(`<h${level} id="${id}">${renderInline(h[2])}</h${level}>`);
      i++; continue;
    }

    const img = line.match(IMAGE);
    if (img) {
      const src = safeHref(img[2]);
      if (src) {
        const size = img[4] ? ` width="${img[4]}" height="${img[5]}"` : '';
        out.push(`<figure><img src="${esc(src)}" alt="${esc(img[1])}"${size} loading="lazy" decoding="async" />${img[3] ? `<figcaption>${renderInline(img[3])}</figcaption>` : ''}</figure>`);
      }
      i++; continue;
    }

    if (/^:::cta\b/.test(line)) {
      const title = line.replace(/^:::cta\s*/, '');
      const inner = [];
      i++;
      while (i < lines.length && lines[i].trim() !== ':::') inner.push(lines[i++].trim());
      i++;
      const body = inner.filter(Boolean).map((l) => {
        const b = l.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
        return b ? `<p>${link(esc(b[1]), esc(b[2]), 'article-button')}</p>` : `<p>${renderInline(l)}</p>`;
      }).join('');
      out.push(`<aside class="article-cta">${title ? `<p class="article-cta-title">${renderInline(title)}</p>` : ''}${body}</aside>`);
      continue;
    }

    if (line.startsWith('|')) {
      const rows = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) rows.push(lines[i++]);
      const isRule = (r) => cells(r).every((c) => /^:?-+:?$/.test(c));
      const head = rows[1] && isRule(rows[1]) ? cells(rows[0]) : null;
      const bodyRows = rows.slice(head ? 2 : 0).map(cells);
      out.push(`<div class="article-table"><table>${head ? `<thead><tr>${head.map((c) => `<th scope="col">${renderInline(c)}</th>`).join('')}</tr></thead>` : ''}<tbody>${bodyRows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }

    const marker = /^[-*]\s/.test(line) ? /^[-*]\s+/ : /^\d+\.\s/.test(line) ? /^\d+\.\s+/ : null;
    if (marker) {
      const items = [];
      while (i < lines.length && marker.test(lines[i].trim())) items.push(lines[i++].trim().replace(marker, ''));
      const tag = marker.source.startsWith('^\\d') ? 'ol' : 'ul';
      out.push(`<${tag}>${items.map((t) => `<li>${renderInline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }

    const para = [line];
    i++;
    while (i < lines.length && lines[i].trim() && !startsBlock(lines[i].trim())) para.push(lines[i++].trim());
    out.push(`<p>${renderInline(para.join(' '))}</p>`);
  }
  return out.join('\n');
}
