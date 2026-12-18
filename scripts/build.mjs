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
await writeFile('dist/index.html', html);
await cp('404.html', 'dist/404.html');
await writeFile('dist/.nojekyll', '');
console.log('Built dist/');
