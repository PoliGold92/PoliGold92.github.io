---
title: Publishing to npm with provenance, SBOM and Trusted Publishing
date: 2026-12-18
description: How the PoliGold libraries get from a merged pull request to npm with no stored token, a signed provenance attestation and an SBOM on every release.
tags: [npm, security, supply-chain, ci]
---

When you install a package, you trust that the code on npm is the code in the repository. For a long time nothing could prove it. A maintainer's laptop, a leaked token or a poisoned dependency could all put different code on the registry. This post describes what I do about it in the three libraries published as `@poligold/*`: `eu-identifiers`, `fatturapa` and `a11y-statement`. Everything below is read from the real workflow files in those repositories.

## No token to steal

The release workflow publishes with **npm Trusted Publishing**. Instead of an `NPM_TOKEN` stored as a secret, the job asks GitHub for a short-lived OpenID Connect identity and npm accepts it because the repository and the workflow file are registered as a trusted publisher on npmjs.com. There is nothing to leak, because there is nothing stored.

The comment in the workflow says it plainly:

```yaml
# Publishing uses npm Trusted Publishing (OIDC): no NPM_TOKEN secret exists.
permissions:
  contents: write
  pull-requests: write
  id-token: write
  attestations: write
```

`id-token: write` is what lets the job request the identity. `attestations: write` is for the provenance statements described below. The workflow-level default is `contents: read`, so a job only gets more when it asks for it.

Trusted Publishing needs a recent npm, so the job installs one before anything else:

```bash
npm install --global npm@^11.5.1
```

## Provenance: a signed link back to the commit

With `NPM_CONFIG_PROVENANCE: 'true'` set on the publish step, and `"provenance": true` in `publishConfig`, npm records where the package was built: which repository, which commit and which workflow. Anyone can check it. For the three libraries, the registry metadata of the latest version carries a SLSA provenance attestation (`https://slsa.dev/provenance/v1`), and the publishing user shows as GitHub Actions rather than a person.

The version and publish steps are handled by [Changesets](https://github.com/changesets/changesets). On every push to `main` the action either opens a "version packages" pull request or, when that pull request is merged, publishes:

```yaml
- id: changesets
  uses: changesets/action@e50f8bd80b69c52262e90644bd18cb39b6e23a8e # v2.2.0
  with:
    version-script: pnpm changeset version
    publish-script: pnpm changeset publish
    commit-message: 'chore: version packages'
    pr-title: 'chore: version packages'
  env:
    GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
    NPM_CONFIG_PROVENANCE: 'true'
```

Before it gets there, the job runs `pnpm install --frozen-lockfile` and `pnpm verify`. The lockfile cannot change during the release, and `verify` bundles the checks CI runs on pull requests: formatting, lint, type checking, tests with coverage, build, package checks and the documentation site build.

## An SBOM on every release

A software bill of materials lists what is inside a package. After a successful publish, the workflow generates a CycloneDX SBOM with Trivy, packs the tarball, and attests both:

```yaml
- name: Generate SBOM (CycloneDX)
  if: steps.changesets.outputs.published == 'true'
  uses: aquasecurity/trivy-action@a9c7b0f06e461e9d4b4d1711f154ee024b8d7ab8 # v0.36.0
  with:
    scan-type: fs
    format: cyclonedx
    output: sbom.cdx.json
- name: Pack tarball
  if: steps.changesets.outputs.published == 'true'
  run: pnpm pack --out release.tgz
```

The tarball gets a build-provenance attestation, then the SBOM is attested against the same tarball, and finally both files are attached to the GitHub Release created for the version. All of these steps run only when the Changesets step reports that something was published.

## Pinned actions

Every third-party action in these workflows is pinned to a full commit SHA, with the version in a trailing comment:

```yaml
- uses: actions/checkout@3d3c42e5aac5ba805825da76410c181273ba90b1 # v7.0.1
  with:
    persist-credentials: false
```

A tag can be moved; a commit hash cannot. `persist-credentials: false` keeps the checkout token out of the git config for the steps that follow.

## What runs around the release

Publishing is only one part. A separate Security workflow runs on the repository: CodeQL and Semgrep for static analysis, Trivy for dependencies, secrets and configuration (high and critical findings fail the build), and a dependency review. An OpenSSF Scorecard workflow runs weekly and on every push to `main`.

## Honest limits

- **Provenance is not an audit.** It proves where and how the package was built, not that the code is free of bugs.
- **The release job is gated.** The workflow only runs when the repository variable `RELEASE_ENABLED` is set to `true`, so a new repository cannot publish by accident.
- **You still need to verify.** In a project that depends on these libraries, `npm audit signatures` checks the registry signatures and provenance attestations of what you installed.

If you maintain a package, the shortest path is: remove the long-lived token, register the repository as a trusted publisher on npm, give the job `id-token: write`, and turn provenance on. The rest is hygiene.
