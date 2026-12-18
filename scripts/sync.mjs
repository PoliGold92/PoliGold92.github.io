// Builds data/projects.json from the npm registry (scope) and the GitHub API.
// Zero dependencies. Runs in CI on every release, on a schedule and on demand.
import { readFile, writeFile } from 'node:fs/promises';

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

const search = await json(
  `https://registry.npmjs.org/-/v1/search?text=scope:${cfg.npmScope}&size=100`,
);
const projects = [];
for (const { package: p } of search?.objects ?? []) {
  const repoUrl = (p.links?.repository ?? '').replace(/\.git$/, '');
  const m = /github\.com\/([^/]+)\/([^/]+)/.exec(repoUrl);
  const [owner, repo] = m ? [m[1], m[2]] : [];
  const [dl, repoInfo, release] = await Promise.all([
    json(`https://api.npmjs.org/downloads/point/last-month/${encodeURIComponent(p.name)}`),
    repo ? gh(`repos/${owner}/${repo}`) : null,
    repo ? gh(`repos/${owner}/${repo}/releases/latest`) : null,
  ]);
  let pages = null;
  if (repoInfo?.has_pages) pages = `https://${owner.toLowerCase()}.github.io/${repo}/`;
  projects.push({
    name: p.name,
    description: p.description ?? repoInfo?.description ?? '',
    version: p.version,
    keywords: (p.keywords ?? []).slice(0, 5),
    npm: p.links?.npm ?? `https://www.npmjs.com/package/${p.name}`,
    repo: repoUrl || null,
    pages,
    stars: repoInfo?.stargazers_count ?? 0,
    downloads: dl?.downloads ?? 0,
    release: release
      ? { tag: release.tag_name, url: release.html_url, date: release.published_at }
      : null,
    updated: p.date,
  });
}
projects.sort((a, b) => new Date(b.updated) - new Date(a.updated));
const out = { generatedAt: new Date().toISOString(), projects };
if (projects.length === 0) {
  console.log('No packages found: keeping the existing data/projects.json');
} else {
  await writeFile(new URL('../data/projects.json', import.meta.url), JSON.stringify(out, null, 2) + '\n');
  console.log(`Wrote ${projects.length} projects`);
}
