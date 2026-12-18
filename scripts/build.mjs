// Generates the multi-page static site into dist/ from templates/, pages/ and data/projects.json.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

const read = (f) => readFile(f, 'utf8');
const cfg = JSON.parse(await read('site.config.json'));
const data = JSON.parse(await read('data/projects.json'));
const layout = await read('templates/layout.html');
const site = cfg.siteUrl;
const v = Date.now().toString(36);
const year = new Date().getFullYear();
const today = new Date().toISOString().slice(0, 10);

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ld = (obj) =>
  `<script type="application/ld+json">${JSON.stringify(obj).replaceAll('<', '\\u003c')}</script>`;
const slug = (name) => name.split('/').pop();
const fmtDate = (d) => new Date(d).toLocaleDateString('en', { year: 'numeric', month: 'short', day: 'numeric' });
const fmt = (n) => new Intl.NumberFormat('en', { notation: 'compact' }).format(n);
const ps = data.projects;

const NAV = [
  ['home', '/', 'Home'],
  ['libraries', '/libraries/', 'Libraries'],
  ['principles', '/principles/', 'Principles'],
  ['releases', '/releases/', 'Releases'],
  ['career', '/career/', 'Career'],
  ['about', '/about/', 'About'],
  ['contact', '/contact/', 'Contact'],
];
const nav = (page) =>
  NAV.map(([k, h, l]) => `<a href="${h}"${k === page ? ' aria-current="page"' : ''}>${l}</a>`).join('');
const footnav = NAV.map(([, h, l]) => `<li><a href="${h}">${l}</a></li>`).join('');
const footlibs = ps.map((p) => `<li><a href="/libraries/${slug(p.name)}/">${esc(slug(p.name))}</a></li>`).join('');
const labels = { github: 'GitHub', npm: 'npm', reddit: 'Reddit', linkedin: 'LinkedIn', email: 'Email' };
const footsocial = Object.entries(cfg.links)
  .filter(([, u]) => u)
  .map(([k, u]) => `<li><a href="${k === 'email' ? `mailto:${esc(u)}` : esc(u)}" rel="noopener noreferrer">${labels[k] ?? k}</a></li>`)
  .join('');

const card = (p) => {
  const meta = p.stars > 0 || p.downloads > 0 ? `<span class="meta">★ ${fmt(p.stars)} · ↓ ${fmt(p.downloads)}</span>` : '';
  const links = [
    [`/libraries/${slug(p.name)}/`, 'Details'],
    [p.pages, 'Docs'],
    [p.npm, 'npm'],
    [p.repo, 'GitHub'],
  ]
    .filter(([h]) => h)
    .map(([h, t]) => `<a href="${esc(h)}"${h.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${t}</a>`)
    .join('');
  return `<article class="card tilt reveal"><div class="pkg-top"><span class="ver">v${esc(p.version)}</span>${meta}</div>
<h3><a class="card-link" href="/libraries/${slug(p.name)}/">${esc(p.name)}</a></h3><p>${esc(p.description)}</p>
<div class="tags">${p.keywords.map((k) => `<span>${esc(k)}</span>`).join('')}</div>
<div class="install"><code>npm i ${esc(p.name)}</code><button type="button" data-copy="npm i ${esc(p.name)}">Copy</button></div>
<div class="links">${links}</div></article>`;
};

const downloads = ps.reduce((a, p) => a + p.downloads, 0);
const stars = ps.reduce((a, p) => a + p.stars, 0);
const stats = [
  [ps.length, 'libraries'],
  [ps.filter((p) => p.version).length, 'versions published'],
  ...(downloads > 0 ? [[downloads, 'downloads / month']] : []),
  ...(stars > 0 ? [[stars, 'GitHub stars']] : []),
  [0, 'runtime dependencies'],
];
const statsHtml = `<ul class="stats reveal" aria-label="Key numbers">${stats
  .map(([n, l]) => `<li><b data-to="${n}">0</b><span>${l}</span></li>`)
  .join('')}</ul>`;

const releases = ps
  .map((p) => ({ name: p.name, tag: p.release?.tag ?? `v${p.version}`, url: p.release?.url ?? p.npm, date: p.release?.date ?? p.updated }))
  .sort((a, b) => new Date(b.date) - new Date(a.date));
const timeline = `<ol class="timeline">${releases
  .map((r) => `<li class="reveal"><time datetime="${esc(r.date)}">${fmtDate(r.date)}</time><br><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)} ${esc(r.tag)}</a></li>`)
  .join('')}</ol>`;

const head = (eyebrow, h1, sub = '') =>
  `<div class="page-head"><p class="eyebrow reveal">${eyebrow}</p><h1 class="reveal">${h1}</h1>${sub ? `<p class="lede reveal">${sub}</p>` : ''}</div>`;
const sechead = (n, label, title, href = '', more = '') =>
  `<div class="sec-head reveal"><p class="eyebrow"><span>${n}</span> ${label}</p><h2>${title}</h2>${href ? `<a class="more" href="${href}">${more} →</a>` : ''}</div>`;

const personLd = {
  '@type': 'Person',
  name: 'Andrea Polidoro',
  alternateName: 'PoliGold',
  url: site,
  jobTitle: 'Frontend Technical Leader',
  sameAs: [cfg.links.github, cfg.links.npm, cfg.links.linkedin].filter(Boolean),
};
const itemList = {
  '@type': 'ItemList',
  itemListElement: ps.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: { '@type': 'SoftwareSourceCode', name: p.name, description: p.description, codeRepository: p.repo, programmingLanguage: 'TypeScript', url: p.npm },
  })),
};

const pages = [];
const add = (path, o) => pages.push({ path, ...o });

// ---- home ----
const pillars = await read('pages/_pillars.html');
add('/', {
  page: 'home',
  title: 'PoliGold — Small libraries, sharp tools',
  description: 'Tiny, typed, framework-agnostic TypeScript libraries for Angular, React, Vue and plain JS. Open source on npm.',
  jsonld: ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'PoliGold', url: site }, personLd, itemList] }),
  loader: `<div id="loader" role="status" aria-live="polite"><div class="ld-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/></svg><span id="ld-n">0</span></div><p>Booting the showcase…</p></div>`,
  content: `
  <section class="hero" id="top">
    <p class="eyebrow reveal">Open source · TypeScript · npm</p>
    <h1 class="reveal"><span data-split>Libraries that disappear</span><br><em data-split>into your stack.</em></h1>
    <p class="lede reveal">${esc(cfg.tagline)}</p>
    <div class="cta reveal">
      <a class="btn primary" href="/libraries/">Explore libraries</a>
      <a class="btn" href="/libraries/eu-identifiers/#playground">Try it live</a>
      <a class="btn" href="/contact/">Get in touch</a>
    </div>
    ${statsHtml}
    <a class="scroll" href="#featured" aria-label="Scroll to libraries"><i></i></a>
  </section>
  <div class="marquee" aria-hidden="true"><div>${'<span>Angular</span><span>React</span><span>Vue</span><span>Svelte</span><span>Node</span><span>Deno</span><span>Bun</span><span>Edge</span>'.repeat(2)}</div></div>
  <section id="featured">
    ${sechead('01', 'Libraries', 'Latest libraries', '/libraries/', 'All libraries')}
    <div class="grid">${ps.slice(0, 3).map(card).join('')}</div>
  </section>
  <section>
    ${sechead('02', 'Principles', 'Built the same way, every time', '/principles/', 'All principles')}
    <ul class="peek reveal">
      <li><strong>Zero deps</strong> Nothing to audit, nothing to break: tree-shakeable ESM and CJS.</li>
      <li><strong>Strict TS</strong> Strict compiler, <code>unknown</code> over <code>any</code>, TSDoc on every export.</li>
      <li><strong>Secure</strong> Provenance, signed commits, SBOM, CodeQL, Semgrep and Trivy.</li>
    </ul>
  </section>
  <section>
    ${sechead('03', 'Career', 'Seven years of enterprise front ends', '/career/', 'Full career')}
    <ul class="peek reveal">
      <li><strong>2024 – today</strong> Technical Leader Frontend · Extra Red Engineering Group</li>
      <li><strong>2022 – 2024</strong> Angular, React and Java developer · Extra Red</li>
      <li><strong>2018 – 2023</strong> Full-stack developer · Extra Cube</li>
    </ul>
  </section>
  <section>
    ${sechead('04', 'Releases', 'Latest release', '/releases/', 'All releases')}
    <ul class="peek reveal">${releases.slice(0, 1).map((x) => `<li><strong>${fmtDate(x.date)}</strong> <a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)} ${esc(x.tag)}</a></li>`).join('')}</ul>
  </section>
  <section class="cta-band reveal">
    <h2>Need a library, or a front-end lead?</h2>
    <div class="cta"><a class="btn primary big" href="/contact/">Get in touch</a><a class="btn big" href="/libraries/">Browse libraries</a></div>
  </section>`,
});

// ---- libraries ----
add('/libraries/', {
  page: 'libraries',
  title: 'Libraries — PoliGold',
  description: 'Open source TypeScript libraries by PoliGold: framework-agnostic, typed, zero runtime dependencies.',
  jsonld: ld({ '@context': 'https://schema.org', ...itemList }),
  content: `<section class="page">${head('Libraries', 'Libraries', 'Every package is typed, tree-shakeable and has zero runtime dependencies.')}<div class="grid">${ps.map(card).join('')}</div></section>`,
});

// ---- one page per library ----
const playground = await read('pages/_playground.html');
const playgroundFor = {
  '@poligold/eu-identifiers': { html: playground, note: 'This runs the published package in your browser. Nothing you type leaves this page.' },
  '@poligold/fatturapa': { html: await read('pages/_playground_invoice.html'), note: 'Describe an invoice as JSON: the published package completes the totals, checks it against the official schema and the SdI rules, and gives you the XML.' },
  '@poligold/a11y-statement': { html: await read('pages/_playground_a11y.html'), note: 'Paste axe-core results: the published package maps them to EN 301 549 and writes the accessibility statement.' },
};
for (const p of ps) {
  const s = slug(p.name);
  const rows = [
    ['Version', `v${esc(p.version)}`],
    ['Last release', p.release ? `<a href="${esc(p.release.url)}" target="_blank" rel="noopener noreferrer">${esc(p.release.tag)} · ${fmtDate(p.release.date)}</a>` : fmtDate(p.updated)],
    ['Runtime dependencies', '0'],
    ...(p.downloads > 0 ? [['Downloads / month', fmt(p.downloads)]] : []),
  ];
  const links = [[p.pages, 'Docs & playground'], [p.npm, 'npm'], [p.repo, 'GitHub']]
    .filter(([h]) => h)
    .map(([h, t]) => `<a class="btn" href="${esc(h)}" target="_blank" rel="noopener noreferrer">${t}</a>`)
    .join('');
  add(`/libraries/${s}/`, {
    page: 'libraries',
    title: `${p.name} — PoliGold`,
    description: p.description,
    jsonld: ld({ '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: p.name, description: p.description, codeRepository: p.repo, programmingLanguage: 'TypeScript', url: p.npm, version: p.version }),
    content: `<section class="page"><p class="crumb"><a href="/libraries/">← Libraries</a></p>${head('Library', esc(p.name), esc(p.description))}
<div class="lib-grid reveal"><div class="card"><div class="install big"><code>npm i ${esc(p.name)}</code><button type="button" data-copy="npm i ${esc(p.name)}">Copy</button></div>
<div class="tags">${p.keywords.map((k) => `<span>${esc(k)}</span>`).join('')}</div><div class="cta">${links}</div></div>
<dl class="facts-list card">${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl></div>
${playgroundFor[p.name] ? `<div id="playground" class="pg-wrap">${sechead('▶', 'Playground', 'Try it live')}<p class="sub">${playgroundFor[p.name].note}</p>${playgroundFor[p.name].html}</div>` : ''}</section>`,
  });
}

// ---- principles and releases ----
add('/principles/', {
  page: 'principles',
  title: 'Principles — PoliGold',
  description: 'How every PoliGold library is built: zero runtime dependencies, strict TypeScript, supply-chain security, tests and accessibility.',
  jsonld: '',
  content: `<section class="page">${head('Principles', 'Built the same way, every time', 'The standards applied to every library, from the first commit.')}${pillars}</section>`,
});
add('/releases/', {
  page: 'releases',
  title: 'Releases — PoliGold',
  description: 'The latest release of every PoliGold library, with links to the notes and to npm.',
  jsonld: '',
  content: `<section class="page">${head('Releases', 'Latest releases', 'The most recent version of each library.')}${timeline}</section>`,
});

// ---- static pages ----
add('/career/', {
  page: 'career',
  title: 'Career — PoliGold',
  description: 'Seven years of enterprise web development: Technical Leader Frontend, Angular, React, Quarkus and Spring.',
  jsonld: ld({ '@context': 'https://schema.org', ...personLd }),
  content: await read('pages/career.html'),
});
add('/about/', {
  page: 'about',
  title: 'About — PoliGold',
  description: 'Frontend technical leader and fullstack developer publishing tiny, typed, dependency-free libraries.',
  jsonld: ld({ '@context': 'https://schema.org', ...personLd }),
  content: await read('pages/about.html'),
});
const socials = Object.entries(cfg.links)
  .filter(([k, u]) => u && k !== 'email')
  .map(([k, u]) => `<a class="btn${k === 'github' ? ' primary' : ''}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${labels[k] ?? k}</a>`)
  .join('');
add('/contact/', {
  page: 'contact',
  title: 'Contact — PoliGold',
  description: 'Found a bug, want a library, or just want to say hi? Get in touch.',
  jsonld: '',
  content: `<section class="page">${head('Contact', 'Let’s talk', 'Found a bug, want a library, or just want to say hi?')}
<div class="socials reveal">${socials}</div>
${cfg.links.email ? `<p class="reveal" style="margin-top:2rem"><a class="btn primary big" href="mailto:${esc(cfg.links.email)}">Write me an email</a></p>` : ''}</section>`,
});

// ---- write ----
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of ['assets', 'data', 'site.config.json']) await cp(f, `dist/${f}`, { recursive: true });
const render = (o, extra = {}) => {
  const vars = {
    title: esc(o.title), description: esc(o.description), url: site.replace(/\/$/, '') + o.path, site, v, year,
    page: o.page, jsonld: o.jsonld ?? '', loader: o.loader ?? '', robots: '', nav: nav(o.page), content: o.content,
    footnav, footlibs, footsocial, ...extra,
  };
  return layout.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
};
for (const o of pages) {
  const dir = `dist${o.path}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}index.html`, render(o));
}
await writeFile(
  'dist/404.html',
  render({ path: '/404.html', page: '404', title: 'Not found — PoliGold', description: 'Page not found.', content: `<section class="page" style="min-height:70vh;display:grid;place-content:center;text-align:center"><h1>404</h1><p class="lede">This page drifted out of orbit.</p><p><a class="btn primary" href="/">Back home</a></p></section>` }, { robots: '<meta name="robots" content="noindex">\n' }),
);
await writeFile('dist/.nojekyll', '');
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
await writeFile(
  'dist/sitemap.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages
    .map((o) => `<url><loc>${site.replace(/\/$/, '')}${o.path}</loc><lastmod>${today}</lastmod></url>`)
    .join('')}</urlset>\n`,
);
console.log(`Built ${pages.length + 1} pages in dist/`);
