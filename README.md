# PoliGold92.github.io

Personal showcase for Andrea Polidoro and the `@poligold/*` npm libraries. Plain HTML/CSS/JS with a WebGL 3D hero: no framework, no dependencies, no build step beyond a tiny Node script.

## How it stays up to date

`scripts/sync.mjs` discovers every package in the `@poligold` npm scope and enriches it with the GitHub repo, the latest release, stars, monthly downloads and the GitHub Pages URL, then writes `data/projects.json`. A new library or release shows up with no manual edit. The deploy workflow runs on push, every 6 hours, manually, and on a `library-released` dispatch.

### Instant updates from each library

Add this step at the end of each library's `release.yml` (after publish). It needs a fine-grained token `SHOWCASE_DISPATCH_TOKEN` with *Contents: write* on this repo only:

```yaml
      - name: Notify showcase
        run: >
          gh api repos/PoliGold92/PoliGold92.github.io/dispatches
          -f event_type=library-released
        env:
          GH_TOKEN: ${{ secrets.SHOWCASE_DISPATCH_TOKEN }}
```

## Setup

1. Create the public repo `PoliGold92/PoliGold92.github.io`, push this folder to `main`.
2. Settings → Pages → Source: **GitHub Actions**.
3. Fill `site.config.json` (`reddit`, `linkedin`, `email`). Empty links are hidden.

## Local preview

```sh
node scripts/sync.mjs && node scripts/build.mjs
cd dist && python3 -m http.server 8000
```
