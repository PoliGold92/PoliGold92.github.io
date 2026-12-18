// Copies the static site to dist/ and inlines data + config for zero-fetch first paint.
import { cp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';

await rm('dist', { recursive: true, force: true });
await mkdir('dist', { recursive: true });
for (const f of ['assets', 'data', 'site.config.json']) await cp(f, `dist/${f}`, { recursive: true });
const data = JSON.parse(await readFile('data/projects.json', 'utf8'));
const cfg = JSON.parse(await readFile('site.config.json', 'utf8'));
let html = await readFile('index.html', 'utf8');
const boot = JSON.stringify({ cfg, data }).replaceAll('<', '\\u003c');
html = html.replace('/*__BOOT__*/null', boot);
const itemList = {
  '@context': 'https://schema.org',
  '@type': 'ItemList',
  itemListElement: data.projects.map((p, i) => ({
    '@type': 'ListItem',
    position: i + 1,
    item: {
      '@type': 'SoftwareSourceCode',
      name: p.name,
      description: p.description,
      codeRepository: p.repo,
      programmingLanguage: 'TypeScript',
      url: p.npm,
    },
  })),
};
html = html.replace('<!--JSONLD-->', `<script type="application/ld+json">${JSON.stringify(itemList).replaceAll('<', '\\u003c')}</script>`);
const v = Date.now().toString(36);
html = html.replace('assets/style.css"', `assets/style.css?v=${v}"`).replace('assets/app.js"', `assets/app.js?v=${v}"`);
await writeFile('dist/index.html', html);
await cp('404.html', 'dist/404.html');
const site = cfg.siteUrl;
const today = new Date().toISOString().slice(0, 10);
await writeFile('dist/robots.txt', `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`);
await writeFile('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${site}</loc><lastmod>${today}</lastmod></url></urlset>\n`);
await writeFile('dist/.nojekyll', '');
console.log('Built dist/');
