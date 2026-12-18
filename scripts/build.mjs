// Generates the bilingual multi-page static site into dist/ from templates/, pages/, data/.
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { frontMatter, markdown } from './markdown.mjs';

const read = (f) => readFile(f, 'utf8');
const cfg = JSON.parse(await read('site.config.json'));
const data = JSON.parse(await read('data/projects.json'));
const layout = await read('templates/layout.html');
const DICT = { en: JSON.parse(await read('data/i18n/en.json')), it: JSON.parse(await read('data/i18n/it.json')) };
const LANGS = ['en', 'it'];
const LOCALE = { en: 'en_GB', it: 'it_IT' };
const site = cfg.siteUrl;
const gcCode = (cfg.analytics?.goatcounter ?? '').trim();
const origin = site.replace(/\/$/, '');
const urlOfLang = (lang, path) => origin + (lang === 'it' ? '/it' : '') + path;
const v = Date.now().toString(36);
const year = new Date().getFullYear();
const today = new Date().toISOString().slice(0, 10);

const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ld = (obj) =>
  obj ? `<script type="application/ld+json">${JSON.stringify(obj).replaceAll('<', '\\u003c')}</script>` : '';
const slug = (name) => name.split('/').pop();
const fmtDate = (d, lang) =>
  new Date(d).toLocaleDateString(lang === 'it' ? 'it' : 'en', { year: 'numeric', month: 'short', day: 'numeric' });
const fmt = (n, lang) => new Intl.NumberFormat(lang, { notation: 'compact' }).format(n);
const ps = data.projects;
const labels = { github: 'GitHub', npm: 'npm', reddit: 'Reddit', linkedin: 'LinkedIn', email: 'Email' };
const frag = async (name, lang) => read(lang === 'it' ? `pages/it/${name}` : `pages/${name}`);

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

/** Page definitions are built per language; `path` has no language prefix. */
// ---- blog posts (Markdown with front matter, English only) ----
const posts = [];
for (const f of (await readdir('content/blog')).filter((x) => x.endsWith('.md'))) {
  const { meta, body } = frontMatter(await read(`content/blog/${f}`));
  const { html, toc } = markdown(body);
  const words = body.replace(/```[\s\S]*?```/g, ' ').split(/\s+/).filter(Boolean).length;
  posts.push({
    slug: f.replace(/\.md$/, ''), title: meta.title, date: meta.date, description: meta.description,
    tags: Array.isArray(meta.tags) ? meta.tags : [], html, toc, minutes: Math.max(1, Math.round(words / 200)),
  });
}
posts.sort((a, b) => new Date(b.date) - new Date(a.date));

const pages = [];
const add = (lang, path, o) => pages.push({ lang, path, ...o });

for (const lang of LANGS) {
  const T = DICT[lang];
  const P = lang === 'it' ? '/it' : '';
  const link = (p) => `${P}${p}`;
  const NAV = [
    ['home', '/'], ['libraries', '/libraries/'], ['principles', '/principles/'],
    ['releases', '/releases/'], ['career', '/career/'], ['about', '/about/'], ['contact', '/contact/'],
  ];
  const nav = (page) =>
    NAV.map(([k, h]) => `<a href="${link(h)}"${k === page ? ' aria-current="page"' : ''}>${T.nav[k]}</a>`).join('');
  const footnav = NAV.map(([k, h]) => `<li><a href="${link(h)}">${T.nav[k]}</a></li>`).join('');
  const footlibs = ps.map((p) => `<li><a href="${link(`/libraries/${slug(p.name)}/`)}">${esc(slug(p.name))}</a></li>`).join('');
  const footsocial = Object.entries(cfg.links)
    .filter(([, u]) => u)
    .map(([k, u]) => `<li><a href="${k === 'email' ? `mailto:${esc(u)}` : esc(u)}" rel="noopener noreferrer">${labels[k] ?? k}</a></li>`)
    .join('');

  const card = (p) => {
    const meta = p.stars > 0 || p.downloads > 0 ? `<span class="meta">★ ${fmt(p.stars, lang)} · ↓ ${fmt(p.downloads, lang)}</span>` : '';
    const links = [[link(`/libraries/${slug(p.name)}/`), T.libs.details], [p.pages, T.libs.docs], [p.npm, 'npm'], [p.repo, 'GitHub']]
      .filter(([h]) => h)
      .map(([h, t]) => `<a href="${esc(h)}"${h.startsWith('/') ? '' : ' target="_blank" rel="noopener noreferrer"'}>${t}</a>`)
      .join('');
    return `<article class="card tilt reveal"><div class="pkg-top"><span class="ver">v${esc(p.version)}</span>${meta}</div>
<h3 style="view-transition-name:lib-${slug(p.name)}"><a class="card-link" href="${link(`/libraries/${slug(p.name)}/`)}">${esc(p.name)}</a></h3><p>${esc(p.description)}</p>
<div class="tags">${p.keywords.map((k) => `<span>${esc(k)}</span>`).join('')}</div>
<div class="install"><code>npm i ${esc(p.name)}</code><button type="button" data-copy="npm i ${esc(p.name)}">Copy</button></div>
<div class="links">${links}</div></article>`;
  };

  const downloads = ps.reduce((a, p) => a + p.downloads, 0);
  const stars = ps.reduce((a, p) => a + p.stars, 0);
  const S = T.home.stats;
  const stats = [
    [ps.length, S.libraries],
    [ps.filter((p) => p.version).length, S.versions],
    ...(downloads > 0 ? [[downloads, S.downloads]] : []),
    ...(stars > 0 ? [[stars, S.stars]] : []),
    [0, S.deps],
  ];
  const statsHtml = `<ul class="stats reveal" aria-label="Key numbers">${stats.map(([n, l]) => `<li><b data-to="${n}">0</b><span>${l}</span></li>`).join('')}</ul>`;

  const releases = ps
    .map((p) => ({ name: p.name, tag: p.release?.tag ?? `v${p.version}`, url: p.release?.url ?? p.npm, date: p.release?.date ?? p.updated }))
    .sort((a, b) => new Date(b.date) - new Date(a.date));
  const timeline = `<ol class="timeline">${releases
    .map((r) => `<li class="reveal"><time datetime="${esc(r.date)}">${fmtDate(r.date, lang)}</time><br><a href="${esc(r.url)}" target="_blank" rel="noopener noreferrer">${esc(r.name)} ${esc(r.tag)}</a></li>`)
    .join('')}</ol>`;

  const head = (eyebrow, h1, sub = '', vt = '') =>
    `<div class="page-head"><p class="eyebrow reveal">${eyebrow}</p><h1 class="reveal"${vt ? ` style="view-transition-name:${vt}"` : ''}>${h1}</h1>${sub ? `<p class="lede reveal">${sub}</p>` : ''}</div>`;
  const sechead = (n, label, title, href = '', more = '') =>
    `<div class="sec-head reveal"><p class="eyebrow"><span>${n}</span> ${label}</p><h2>${title}</h2>${href ? `<a class="more" href="${href}">${more} →</a>` : ''}</div>`;
  const peek = (rows) => `<ul class="peek reveal">${rows.map(([a, b]) => `<li><strong>${a}</strong> ${b}</li>`).join('')}</ul>`;

  const H = T.home;
  const pillars = await frag('_pillars.html', lang);
  add(lang, '/', {
    page: 'home',
    title: H.title,
    description: H.desc,
    jsonld: ld({ '@context': 'https://schema.org', '@graph': [{ '@type': 'WebSite', name: 'PoliGold', url: site }, personLd, itemList] }),
    loader: `<div id="loader" role="status" aria-live="polite"><div class="ld-ring"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/></svg><span id="ld-n">0</span></div><p>${T.loader}</p></div>`,
    content: `
  <section class="hero" id="top">
    <p class="eyebrow reveal">${H.eyebrow}</p>
    <h1 class="reveal"><span data-split>${H.h1a}</span><br><em data-split>${H.h1b}</em></h1>
    <p class="lede reveal">${esc(H.tagline)}</p>
    <div class="cta reveal">
      <a class="btn primary" href="${link('/libraries/')}">${H.explore}</a>
      <a class="btn" href="${link('/libraries/eu-identifiers/')}#playground">${H.tryit}</a>
      <a class="btn" href="${link('/contact/')}">${H.touch}</a>
    </div>
    ${statsHtml}
    <a class="scroll" href="#featured" aria-label="${H.scroll}"><i></i></a>
  </section>
  <div class="marquee" aria-hidden="true"><div>${'<span>Angular</span><span>React</span><span>Vue</span><span>Svelte</span><span>Node</span><span>Deno</span><span>Bun</span><span>Edge</span>'.repeat(2)}</div></div>
  <section id="featured">
    ${sechead('01', T.nav.libraries, H.libsTitle, link('/libraries/'), H.libsMore)}
    <div class="grid">${ps.slice(0, 3).map(card).join('')}</div>
  </section>
  <section>
    ${sechead('02', T.nav.principles, H.prTitle, link('/principles/'), H.prMore)}
    ${peek(H.pr)}
  </section>
  <section>
    ${sechead('03', T.nav.career, H.caTitle, link('/career/'), H.caMore)}
    ${peek(H.ca)}
  </section>
  <section>
    ${sechead('04', T.nav.releases, H.reTitle, link('/releases/'), H.reMore)}
    ${peek(releases.slice(0, 1).map((x) => [fmtDate(x.date, lang), `<a href="${esc(x.url)}" target="_blank" rel="noopener noreferrer">${esc(x.name)} ${esc(x.tag)}</a>`]))}
  </section>
  <section class="cta-band reveal">
    <h2>${H.ctaTitle}</h2>
    <div class="cta"><a class="btn primary big" href="${link('/contact/')}">${H.touch}</a><a class="btn big" href="${link('/libraries/')}">${H.browse}</a></div>
  </section>`,
  });

  const L = T.libs;
  add(lang, '/libraries/', {
    page: 'libraries',
    title: L.title,
    description: L.desc,
    jsonld: ld({ '@context': 'https://schema.org', ...itemList }),
    content: `<section class="page">${head(L.eyebrow, L.h1, L.lede)}<div class="grid">${ps.map(card).join('')}</div></section>`,
  });

  const playgrounds = {
    'eu-identifiers': await read('pages/_playground.html'),
    fatturapa: await read('pages/_playground_invoice.html'),
    'a11y-statement': await read('pages/_playground_a11y.html'),
  };
  for (const p of ps) {
    const s = slug(p.name);
    const rows = [
      [L.version, `v${esc(p.version)}`],
      [L.lastRelease, p.release ? `<a href="${esc(p.release.url)}" target="_blank" rel="noopener noreferrer">${esc(p.release.tag)} · ${fmtDate(p.release.date, lang)}</a>` : fmtDate(p.updated, lang)],
      [L.deps, '0'],
      ...(p.downloads > 0 ? [[L.dl, fmt(p.downloads, lang)]] : []),
    ];
    const links = [[p.pages, L.docsPg], [p.npm, 'npm'], [p.repo, 'GitHub']]
      .filter(([h]) => h)
      .map(([h, t]) => `<a class="btn" href="${esc(h)}" target="_blank" rel="noopener noreferrer">${t}</a>`)
      .join('');
    add(lang, `/libraries/${s}/`, {
      page: 'libraries',
      title: `${p.name} — PoliGold`,
      description: p.description,
      jsonld: ld({ '@context': 'https://schema.org', '@type': 'SoftwareSourceCode', name: p.name, description: p.description, codeRepository: p.repo, programmingLanguage: 'TypeScript', url: p.npm, version: p.version }),
      content: `<section class="page"><p class="crumb"><a href="${link('/libraries/')}">${L.back}</a></p>${head(L.kind, esc(p.name), esc(p.description), `lib-${s}`)}
<div class="lib-grid reveal"><div class="card"><div class="install big"><code>npm i ${esc(p.name)}</code><button type="button" data-copy="npm i ${esc(p.name)}">Copy</button></div>
<div class="tags">${p.keywords.map((k) => `<span>${esc(k)}</span>`).join('')}</div><div class="cta">${links}</div></div>
<dl class="facts-list card">${rows.map(([k, val]) => `<div><dt>${k}</dt><dd>${val}</dd></div>`).join('')}</dl></div>
${playgrounds[s] ? `<div id="playground" class="pg-wrap">${sechead('▶', L.pgTitle, L.pgHead)}<p class="sub">${L.note[s]}${lang === 'it' ? ` ${L.enOnly}` : ''}</p>${playgrounds[s]}</div>` : ''}</section>`,
    });
  }

  const PR = T.principles;
  add(lang, '/principles/', { page: 'principles', title: PR.title, description: PR.desc, jsonld: '', content: `<section class="page">${head(PR.eyebrow, PR.h1, PR.lede)}${pillars}</section>` });
  const RE = T.releases;
  add(lang, '/releases/', { page: 'releases', title: RE.title, description: RE.desc, jsonld: '', content: `<section class="page">${head(RE.eyebrow, RE.h1, RE.lede)}${timeline}</section>` });
  add(lang, '/career/', { page: 'career', title: T.career.title, description: T.career.desc, jsonld: ld({ '@context': 'https://schema.org', ...personLd }), content: await frag('career.html', lang) });
  add(lang, '/about/', { page: 'about', title: T.about.title, description: T.about.desc, jsonld: ld({ '@context': 'https://schema.org', ...personLd }), content: await frag('about.html', lang) });

  const C = T.contact;
  const socials = Object.entries(cfg.links)
    .filter(([k, u]) => u && k !== 'email')
    .map(([k, u]) => `<a class="btn${k === 'github' ? ' primary' : ''}" href="${esc(u)}" target="_blank" rel="noopener noreferrer">${labels[k] ?? k}</a>`)
    .join('');
  add(lang, '/contact/', {
    page: 'contact',
    title: C.title,
    description: C.desc,
    jsonld: '',
    content: `<section class="page">${head(C.eyebrow, C.h1, C.lede)}
<div class="socials reveal">${socials}</div>
${cfg.links.email ? `<p class="reveal" style="margin-top:2rem"><a class="btn primary big" href="mailto:${esc(cfg.links.email)}">${C.mail}</a></p>` : ''}</section>`,
  });

  const PV = T.privacy;
  const priv = lang === 'it'
    ? {
        title: 'Privacy — PoliGold',
        desc: 'Cosa raccoglie (e cosa non raccoglie) questo sito.',
        h1: 'Privacy',
        lede: 'In breve: nessun cookie e nessun tracciamento pubblicitario.',
        body: `<h2>Cookie</h2><p>Il sito non usa cookie.</p>
<h2>Cosa viene salvato nel tuo browser</h2><p>Solo le tue preferenze, nel <code>localStorage</code>: il tema chiaro o scuro (<code>theme</code>) e l’eventuale pausa delle animazioni (<code>motion</code>). Restano sul tuo dispositivo e non vengono inviate a nessuno.</p>
<h2>Statistiche delle visite</h2>${gcCode ? `<p>Il sito usa <a href="https://www.goatcounter.com" rel="noopener noreferrer" target="_blank">GoatCounter</a>, un servizio di statistiche senza cookie. Secondo la sua documentazione conta le visite alle pagine con dati aggregati e anonimi, come il percorso della pagina, il sito di provenienza, il tipo di browser e sistema operativo, la dimensione dello schermo e il paese. Se il tuo browser invia il segnale Do Not Track, il sito non carica nulla.</p>` : `<p>Al momento il sito non usa alcuno strumento di statistica. Se in futuro ne verrà attivato uno, sarà senza cookie e questa pagina verrà aggiornata prima.</p>`}
<h2>Hosting</h2><p>Il sito è ospitato da GitHub Pages. Come per ogni hosting, il fornitore può registrare i dati tecnici delle richieste (ad esempio l’indirizzo IP) secondo la <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer" target="_blank">propria informativa</a>.</p>
<h2>Link esterni e condivisione</h2><p>I pulsanti per condividere sono semplici link: non caricano nulla di terzi finché non li apri. Il sito non incorpora font, script o immagini da altri domini.</p>
<h2>Contatti</h2><p>Per qualsiasi domanda sulla privacy scrivimi dalla pagina <a href="/it/contact/">Contatti</a>.</p>`,
      }
    : {
        title: 'Privacy — PoliGold',
        desc: 'What this site collects, and what it does not.',
        h1: 'Privacy',
        lede: 'In short: no cookies and no advertising trackers.',
        body: `<h2>Cookies</h2><p>This site does not use cookies.</p>
<h2>What is stored in your browser</h2><p>Only your preferences, in <code>localStorage</code>: the light or dark theme (<code>theme</code>) and whether you paused animations (<code>motion</code>). They stay on your device and are not sent to anyone.</p>
<h2>Visit statistics</h2>${gcCode ? `<p>The site uses <a href="https://www.goatcounter.com" rel="noopener noreferrer" target="_blank">GoatCounter</a>, a cookie-free analytics service. According to its documentation it counts page views with aggregate, anonymous data such as the page path, the referrer, the browser and operating system, the screen size and the country. If your browser sends the Do Not Track signal, the site loads nothing.</p>` : `<p>At the moment the site uses no analytics. If one is enabled in the future it will be cookie-free, and this page will be updated first.</p>`}
<h2>Hosting</h2><p>The site is hosted on GitHub Pages. As with any host, the provider may log technical request data such as the IP address, under <a href="https://docs.github.com/site-policy/privacy-policies/github-general-privacy-statement" rel="noopener noreferrer" target="_blank">its own privacy statement</a>.</p>
<h2>External links and sharing</h2><p>The share buttons are plain links: they load nothing from third parties until you open them. The site does not embed fonts, scripts or images from other domains.</p>
<h2>Contact</h2><p>For any privacy question write to me from the <a href="/contact/">Contact</a> page.</p>`,
      };
  add(lang, '/privacy/', {
    page: 'privacy', title: priv.title, description: priv.desc, jsonld: '',
    content: `<section class="page">${head(PV.link, priv.h1, priv.lede)}<div class="prose reveal" style="max-width:720px">${priv.body}</div></section>`,
  });
  const B = T.blog;
  const postCard = (post) => `<article class="card tilt reveal"><div class="pkg-top"><span class="ver">${post.minutes} ${B.min}</span><span class="meta">${fmtDate(post.date, lang)}</span></div>
<h3><a class="card-link" href="/blog/${post.slug}/">${esc(post.title)}</a></h3><p>${esc(post.description)}</p>
<div class="tags">${post.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div></article>`;
  add(lang, '/blog/', {
    page: 'blog',
    title: B.bt,
    description: B.bd,
    jsonld: ld({ '@context': 'https://schema.org', '@type': 'Blog', name: 'PoliGold', url: urlOfLang(lang, '/blog/'), blogPost: posts.map((x) => ({ '@type': 'BlogPosting', headline: x.title, datePublished: x.date, url: `${origin}/blog/${x.slug}/` })) }),
    extrahead: `<link rel="alternate" type="application/rss+xml" title="PoliGold" href="/blog/feed.xml">`,
    content: `<section class="page">${head(B.be, B.bh, `${B.bl}${B.note ? ` <em>${B.note}</em>` : ''}`)}<div class="grid">${posts.map(postCard).join('')}</div><p class="reveal" style="margin-top:2rem"><a class="more" href="/blog/feed.xml">${B.rss} →</a></p></section>`,
  });
  if (lang === 'en') {
    for (const post of posts) {
      const url = `${origin}/blog/${post.slug}/`;
      const related = posts.filter((x) => x.slug !== post.slug).sort((a, b) => b.tags.filter((t) => post.tags.includes(t)).length - a.tags.filter((t) => post.tags.includes(t)).length).slice(0, 2);
      add(lang, `/blog/${post.slug}/`, {
        page: 'blog',
        single: true,
        title: `${post.title} — PoliGold`,
        description: post.description,
        ogtype: 'article',
        langhref: '/it/blog/',
        jsonld: ld({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.title, description: post.description, datePublished: post.date, dateModified: post.date, author: { '@type': 'Person', name: 'PoliGold', url: site }, publisher: { '@type': 'Person', name: 'PoliGold' }, mainEntityOfPage: url, image: `${site}assets/og.png`, keywords: post.tags.join(', ') }),
        content: `<section class="page post"><p class="crumb"><a href="/blog/">${B.back}</a></p>
<div class="page-head"><p class="eyebrow reveal">${post.tags.map(esc).join(' · ')}</p><h1 class="reveal">${esc(post.title)}</h1>
<p class="lede reveal">${esc(post.description)}</p><p class="post-meta reveal">${B.by} PoliGold · <time datetime="${esc(post.date)}">${fmtDate(post.date, lang)}</time> · ${post.minutes} ${B.min}</p></div>
<div class="post-body">
<nav class="toc" aria-label="${B.toc}"><strong>${B.toc}</strong><ol>${post.toc.filter((x) => x.level === 2).map((x) => `<li><a href="#${x.id}">${esc(x.text)}</a></li>`).join('')}</ol></nav>
<div class="prose">${post.html}</div></div>
<div class="share share-bar reveal" id="share" data-url="${url}" data-title="${esc(post.title)}"><h2>${B.shareT}</h2>
<div class="cta"><button type="button" class="btn" id="copy-link">Copy link</button><a class="btn" id="sh-li" target="_blank" rel="noopener noreferrer" href="#share">LinkedIn</a><a class="btn" id="sh-rd" target="_blank" rel="noopener noreferrer" href="#share">Reddit</a><button type="button" class="btn" id="sh-native" hidden>Share…</button></div>
<p class="sub" id="share-msg" role="status" aria-live="polite"></p></div>
${related.length ? `<div class="related"><h2>${B.rel}</h2><div class="grid">${related.map(postCard).join('')}</div></div>` : ''}</section>`,
      });
    }
  }

  add(lang, '/404.html', {
    page: '404',
    title: T.nf.title,
    description: T.nf.text,
    jsonld: '',
    noindex: true,
    content: `<section class="page" style="min-height:70vh;display:grid;place-content:center;text-align:center"><h1>404</h1><p class="lede">${T.nf.text}</p><p><a class="btn primary" href="${link('/')}">${T.nf.home}</a></p></section>`,
  });
}

// ---- write ----
await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of ['assets', 'data', 'site.config.json']) await cp(f, `dist/${f}`, { recursive: true });
const other = (lang) => (lang === 'en' ? 'it' : 'en');
const prefix = (lang) => (lang === 'it' ? '/it' : '');
const urlOf = (lang, path) => origin + prefix(lang) + path;
const hasTwin = (path) => path !== '/404.html';

const render = (o) => {
  const T = DICT[o.lang];
  const twin = hasTwin(o.path) && !o.single;
  const alternates = twin
    ? LANGS.map((l) => `<link rel="alternate" hreflang="${l}" href="${urlOf(l, o.path)}">`).join('\n') + `\n<link rel="alternate" hreflang="x-default" href="${urlOf('en', o.path)}">`
    : '';
  const vars = {
    lang: o.lang, locale: LOCALE[o.lang], title: esc(o.title), description: esc(o.description), url: urlOf(o.lang, o.path), site, v, year,
    page: o.page, ogtype: o.ogtype ?? 'website', extrahead: o.extrahead ?? '', jsonld: o.jsonld ?? '', loader: o.loader ?? '', robots: o.noindex ? '<meta name="robots" content="noindex">\n' : '', alternates,
    nav: '', content: o.content, skip: T.skip, menu: T.menu, themeToLight: T.themeToLight, themeToDark: T.themeToDark,
    home: `${prefix(o.lang) || ''}/`, otherlang: other(o.lang), otherlang_up: other(o.lang).toUpperCase(),
    langhref: o.langhref ?? (twin ? prefix(other(o.lang)) + o.path : `${prefix(other(o.lang))}/`), langlabel: other(o.lang) === 'it' ? 'Italiano' : 'English',
    foot_tag: T.foot.tag, foot_explore: T.foot.explore, foot_libs: T.foot.libs, foot_elsewhere: T.foot.elsewhere, foot_built: T.foot.built, foot_source: T.foot.source,
    foot_extra: ` · ${T.privacy[gcCode ? 'on' : 'off']} · <a href="${prefix(o.lang)}/privacy/">${T.privacy.link}</a>`,
    analytics: gcCode ? `<script defer src="/assets/analytics.js?v=${v}" data-code="${esc(gcCode)}"></script>` : '',
  };
  const P = prefix(o.lang);
  const NAVK = [['home', '/'], ['libraries', '/libraries/'], ['principles', '/principles/'], ['releases', '/releases/'], ['blog', '/blog/'], ['career', '/career/'], ['about', '/about/'], ['contact', '/contact/']];
  vars.nav = NAVK.map(([k, h]) => `<a href="${P}${h}"${k === o.page ? ' aria-current="page"' : ''}>${T.nav[k]}</a>`).join('');
  vars.footnav = NAVK.map(([k, h]) => `<li><a href="${P}${h}">${T.nav[k]}</a></li>`).join('');
  vars.footlibs = ps.map((p) => `<li><a href="${P}/libraries/${slug(p.name)}/">${esc(slug(p.name))}</a></li>`).join('');
  vars.footsocial = Object.entries(cfg.links)
    .filter(([, u]) => u)
    .map(([k, u]) => `<li><a href="${k === 'email' ? `mailto:${esc(u)}` : esc(u)}" rel="noopener noreferrer">${labels[k] ?? k}</a></li>`)
    .join('');
  return layout.replace(/\{\{(\w+)\}\}/g, (_, k) => vars[k] ?? '');
};

for (const o of pages) {
  if (o.path === '/404.html') {
    await mkdir(`dist${prefix(o.lang)}`, { recursive: true });
    await writeFile(`dist${prefix(o.lang)}/404.html`, render(o));
    continue;
  }
  const dir = `dist${prefix(o.lang)}${o.path}`;
  await mkdir(dir, { recursive: true });
  await writeFile(`${dir}index.html`, render(o));
}
await writeFile('dist/.nojekyll', '');
const x = (t) => String(t).replace(/[<>&"']/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;', "'": '&apos;' })[c]);
await mkdir('dist/blog', { recursive: true });
await writeFile(
  'dist/blog/feed.xml',
  `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>PoliGold</title><link>${origin}/blog/</link><description>${x(DICT.en.blog.bd)}</description><language>en</language><atom:link href="${origin}/blog/feed.xml" rel="self" type="application/rss+xml"/>${posts
    .map((p) => `<item><title>${x(p.title)}</title><link>${origin}/blog/${p.slug}/</link><guid isPermaLink="true">${origin}/blog/${p.slug}/</guid><pubDate>${new Date(p.date).toUTCString()}</pubDate><description>${x(p.description)}</description>${p.tags.map((t) => `<category>${x(t)}</category>`).join('')}</item>`)
    .join('')}</channel></rss>\n`,
);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
const sm = pages
  .filter((o) => o.path !== '/404.html')
  .map(
    (o) =>
      o.single
        ? `<url><loc>${urlOf(o.lang, o.path)}</loc><lastmod>${posts.find((x) => o.path.includes(x.slug))?.date ?? today}</lastmod></url>`
        : `<url><loc>${urlOf(o.lang, o.path)}</loc><lastmod>${today}</lastmod>${LANGS.map((l) => `<xhtml:link rel="alternate" hreflang="${l}" href="${urlOf(l, o.path)}"/>`).join('')}<xhtml:link rel="alternate" hreflang="x-default" href="${urlOf('en', o.path)}"/></url>`,
  )
  .join('');
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${sm}</urlset>\n`);
console.log(`Built ${pages.length} pages in dist/`);
