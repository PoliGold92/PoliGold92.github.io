// Dependency-free Markdown to HTML. All input text is HTML-escaped; only the constructs below produce tags.
const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const slugify = (s) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

export function frontMatter(text) {
  const m = /^---\n([\s\S]*?)\n---\n?/.exec(text);
  if (!m) return { meta: {}, body: text };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const i = line.indexOf(':');
    if (i < 0) continue;
    const k = line.slice(0, i).trim();
    let val = line.slice(i + 1).trim();
    if (val.startsWith('[') && val.endsWith(']')) val = val.slice(1, -1).split(',').map((x) => x.trim()).filter(Boolean);
    else val = val.replace(/^["']|["']$/g, '');
    meta[k] = val;
  }
  return { meta, body: text.slice(m[0].length) };
}

const KEYWORDS = new Set('import export from const let var function return if else for while await async type interface extends implements new class readonly as of in typeof void null undefined true false throw try catch default'.split(' '));
const RULES = {
  ts: [['c', /\/\/[^\n]*|\/\*[\s\S]*?\*\//y], ['s', /'(?:\\.|[^'\\\n])*'|"(?:\\.|[^"\\\n])*"|`(?:\\.|[^`\\])*`/y], ['n', /\b\d+(?:\.\d+)?\b/y], ['w', /[A-Za-z_$][\w$]*/y]],
  json: [['s', /"(?:\\.|[^"\\\n])*"/y], ['n', /-?\b\d+(?:\.\d+)?\b/y], ['k', /\b(?:true|false|null)\b/y]],
  bash: [['c', /#[^\n]*/y], ['s', /'[^'\n]*'|"(?:\\.|[^"\\\n])*"/y]],
};
RULES.js = RULES.ts;
RULES.typescript = RULES.ts;
RULES.sh = RULES.bash;

function highlight(lang, code) {
  const rules = RULES[lang];
  if (!rules) return esc(code);
  let out = '';
  let i = 0;
  while (i < code.length) {
    let hit = null;
    for (const [cls, re] of rules) {
      re.lastIndex = i;
      const m = re.exec(code);
      if (m && m.index === i && m[0].length > 0) { hit = [cls, m[0]]; break; }
    }
    if (!hit) { out += esc(code[i]); i += 1; continue; }
    const [cls, text] = hit;
    i += text.length;
    if (cls === 'w') out += KEYWORDS.has(text) ? `<span class="tk">${esc(text)}</span>` : esc(text);
    else out += `<span class="t${cls}">${esc(text)}</span>`;
  }
  return out;
}

const safeUrl = (u) => /^(https?:\/\/|mailto:|\/|#)/.test(u);

function inline(raw) {
  const codes = [];
  let s = raw.replace(/`([^`\n]+)`/g, (_, c) => { codes.push(c); return `\u0000${codes.length - 1}\u0000`; });
  s = esc(s);
  s = s.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (m, text, url) => {
    const raw2 = url.replace(/&amp;/g, '&');
    if (!safeUrl(raw2)) return text;
    const ext = /^https?:/.test(raw2);
    return `<a href="${url}"${ext ? ' rel="noopener noreferrer" target="_blank"' : ''}>${text}</a>`;
  });
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,;:!?]|$)/g, '$1<em>$2</em>');
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[Number(i)])}</code>`);
}

export function markdown(src) {
  const lines = src.replace(/\r\n?/g, '\n').split('\n');
  const html = [];
  const toc = [];
  let i = 0;
  const para = [];
  const flush = () => { if (para.length) { html.push(`<p>${inline(para.join(' '))}</p>`); para.length = 0; } };
  while (i < lines.length) {
    const line = lines[i] ?? '';
    const fence = /^```(\w*)\s*$/.exec(line);
    if (fence) {
      flush();
      const buf = [];
      i += 1;
      while (i < lines.length && !/^```\s*$/.test(lines[i] ?? '')) { buf.push(lines[i]); i += 1; }
      i += 1;
      const lang = (fence[1] ?? '').toLowerCase();
      html.push(`<pre class="code"${lang ? ` data-lang="${esc(lang)}"` : ''} tabindex="0"><code>${highlight(lang, buf.join('\n'))}</code></pre>`);
      continue;
    }
    const h = /^(#{2,3})\s+(.+?)\s*$/.exec(line);
    if (h) {
      flush();
      const level = (h[1] ?? '').length;
      const text = h[2] ?? '';
      const id = slugify(text.replace(/`/g, ''));
      toc.push({ level, id, text: text.replace(/`/g, '') });
      html.push(`<h${level} id="${id}">${inline(text)}</h${level}>`);
      i += 1;
      continue;
    }
    if (/^---+\s*$/.test(line)) { flush(); html.push('<hr>'); i += 1; continue; }
    if (/^>\s?/.test(line)) {
      flush();
      const buf = [];
      while (i < lines.length && /^>\s?/.test(lines[i] ?? '')) { buf.push((lines[i] ?? '').replace(/^>\s?/, '')); i += 1; }
      html.push(`<blockquote>${inline(buf.join(' '))}</blockquote>`);
      continue;
    }
    if (/^\|.+\|\s*$/.test(line) && /^\|[\s:|-]+\|\s*$/.test(lines[i + 1] ?? '')) {
      flush();
      const cells = (l) => l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const head = cells(line);
      i += 2;
      const rows = [];
      while (i < lines.length && /^\|.+\|\s*$/.test(lines[i] ?? '')) { rows.push(cells(lines[i] ?? '')); i += 1; }
      html.push(`<div class="tbl"><table><thead><tr>${head.map((c) => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c) => `<td>${inline(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
      continue;
    }
    const li = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(line);
    if (li) {
      flush();
      const ordered = /\d/.test(li[2] ?? '');
      const items = [];
      while (i < lines.length) {
        const m = /^(\s*)([-*]|\d+\.)\s+(.*)$/.exec(lines[i] ?? '');
        if (m) { items.push(m[3] ?? ''); i += 1; }
        else if (/^\s{2,}\S/.test(lines[i] ?? '') && items.length) { items[items.length - 1] += ` ${(lines[i] ?? '').trim()}`; i += 1; }
        else break;
      }
      const tag = ordered ? 'ol' : 'ul';
      html.push(`<${tag}>${items.map((t) => `<li>${inline(t)}</li>`).join('')}</${tag}>`);
      continue;
    }
    if (line.trim() === '') { flush(); i += 1; continue; }
    para.push(line.trim());
    i += 1;
  }
  flush();
  return { html: html.join('\n'), toc };
}
