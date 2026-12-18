// Builds data/projects.json from the npm registry (scope) and the GitHub API.
// Zero dependencies. Runs in CI on every release, on a schedule and on demand.
import { mkdir, readFile, writeFile } from 'node:fs/promises';

const cfg = JSON.parse(await readFile(new URL('../site.config.json', import.meta.url), 'utf8'));
const gh = (path) =>
  fetch(`https://api.github.com/${path}`, {
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'portfolio-sync',
      ...(process.env.GITHUB_TOKEN ? { authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
    },
  }).then((r) => (r.ok ? r.json() : null));
const json = (url) => fetch(url).then((r) => (r.ok ? r.json() : null));

const scope = `@${cfg.npmScope}/`;
const names = new Set();

// Source 1: npm search (can lag behind for brand-new packages).
const search = await json(
  `https://registry.npmjs.org/-/v1/search?text=scope:${cfg.npmScope}&size=100`,
);
for (const { package: p } of search?.objects ?? []) names.add(p.name);

// Source 2: public, non-fork repos of the owner whose package.json is in our scope.
const repos = (await gh(`users/${cfg.owner}/repos?per_page=100&type=owner`)) ?? [];
for (const r of repos.filter((x) => !x.fork && !x.archived)) {
  const file = await gh(`repos/${cfg.owner}/${r.name}/contents/package.json`);
  if (!file?.content) continue;
  try {
    const pkg = JSON.parse(Buffer.from(file.content, 'base64').toString('utf8'));
    if (typeof pkg.name === 'string' && pkg.name.startsWith(scope) && pkg.private !== true) {
      names.add(pkg.name);
    }
  } catch {
    console.warn(`Skipping ${r.name}: invalid package.json`);
  }
}

const projects = [];
for (const name of names) {
  const packument = await json(`https://registry.npmjs.org/${name.replace('/', '%2f')}`);
  const version = packument?.['dist-tags']?.latest;
  if (!version) continue; // not published yet
  const meta = packument.versions?.[version] ?? {};
  const repoUrl = (meta.repository?.url ?? packument.repository?.url ?? '')
    .replace(/^git\+/, '')
    .replace(/\.git$/, '');
  const m = /github\.com\/([^/]+)\/([^/]+)/.exec(repoUrl);
  const [owner, repo] = m ? [m[1], m[2]] : [];
  const [dl, repoInfo, release] = await Promise.all([
    json(`https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(name)}`),
    repo ? gh(`repos/${owner}/${repo}`) : null,
    repo ? gh(`repos/${owner}/${repo}/releases/latest`) : null,
  ]);
  let pages = null;
  if (repoInfo?.has_pages) pages = `https://${owner.toLowerCase()}.github.io/${repo}/`;
  projects.push({
    name,
    description: meta.description ?? packument.description ?? repoInfo?.description ?? '',
    version,
    keywords: (meta.keywords ?? packument.keywords ?? []).slice(0, 5),
    npm: `https://www.npmjs.com/package/${name}`,
    repo: repoUrl || null,
    pages,
    stars: repoInfo?.stargazers_count ?? 0,
    downloads: dl?.downloads ?? 0,
    release: release
      ? { tag: release.tag_name, url: release.html_url, date: release.published_at }
      : null,
    updated: packument.time?.[version] ?? new Date().toISOString(),
  });
}
// Vendor the playground libraries from the registry so the site runs the published builds.
await mkdir(new URL('../assets/vendor/', import.meta.url), { recursive: true });
for (const short of ['eu-identifiers', 'fatturapa', 'a11y-statement']) {
  const pkg = projects.find((p) => p.name === `${scope}${short}`);
  if (!pkg?.version) continue;
  const src = await fetch(`https://cdn.jsdelivr.net/npm/${pkg.name}@${pkg.version}/dist/index.js`).then((r) =>
    r.ok ? r.text() : '',
  );
  if (!src.includes('export')) continue;
  const local = src.replaceAll(`"${scope}eu-identifiers"`, '"./eu-identifiers.js"');
  const header = `/* ${pkg.name}@${pkg.version} · MIT · vendored from the npm registry by scripts/sync.mjs */\n`;
  await writeFile(new URL(`../assets/vendor/${short}.js`, import.meta.url), header + local);
}
projects.sort((a, b) => new Date(b.updated) - new Date(a.updated));
const out = { generatedAt: new Date().toISOString(), projects };
if (projects.length === 0) {
  console.log('No packages found: keeping the existing data/projects.json');
} else {
  await writeFile(new URL('../data/projects.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log(`Wrote ${projects.length} projects`);
}
