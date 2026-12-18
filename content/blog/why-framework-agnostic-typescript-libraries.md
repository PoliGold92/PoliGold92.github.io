---
title: Why I build framework-agnostic TypeScript libraries
date: 2026-12-18
description: The rules behind the PoliGold libraries: strict TypeScript, no runtime dependencies, no side effects, named exports only and a 90% coverage gate, and what each one buys you.
tags: [typescript, libraries, design, quality]
---

At work I build front ends in Angular and React. The same business rules keep coming back in each project: check a VAT number, validate an invoice, turn accessibility test results into a statement. Each time they end up inside a framework component, and each time they are hard to reuse. The PoliGold libraries are those rules, extracted into plain TypeScript that does not know which framework calls it.

This post lists the rules I follow, with the places where you can check them. The examples come from `@poligold/eu-identifiers`, which validates EU VAT numbers, Italian Partita IVA and EORI numbers.

## Plain functions, no framework

The library code does not import Angular, React, Vue or Svelte, and not Node's `node:*` modules either. A function takes data and returns data. That is why the playgrounds on this site can run the exact package from npm in your browser, and why the same call works in a server, a form validator, a hook or a computed value.

```ts
import { validateVat } from '@poligold/eu-identifiers';

validateVat('IT 12345670017');
// { valid: true, country: 'IT', number: '12345670017', vat: 'IT12345670017', formatted: 'IT 12345670017' }

validateVat('DE136695977');
// { valid: false, reason: 'checksum', country: 'DE' }
```

The result is a discriminated union: when `valid` is `false` you get a `reason` (`empty`, `unknown-country`, `format` or `checksum`), so a form can show the right message instead of a generic error.

## Strict TypeScript, all the way

The compiler configuration turns on more than `strict`:

```json
{
  "strict": true,
  "noUncheckedIndexedAccess": true,
  "exactOptionalPropertyTypes": true,
  "isolatedDeclarations": true,
  "verbatimModuleSyntax": true,
  "noPropertyAccessFromIndexSignature": true,
  "useUnknownInCatchVariables": true
}
```

On top of it, ESLint runs the `strictTypeChecked` and `stylisticTypeChecked` presets of typescript-eslint, with rules such as `explicit-module-boundary-types` and `consistent-type-imports`. The target is ES2022 and `types` is empty, so a stray Node type cannot slip into code that must run in a browser.

## No runtime dependencies

`eu-identifiers` has none. `a11y-statement` has none. `fatturapa` has exactly one, and it is `eu-identifiers`, for the Partita IVA check digit. Every dependency is code someone has to audit and a way for something to break, so the bar for adding one is high.

## No side effects

The package declares `"sideEffects": false`. Importing it does nothing: no global state, no work at load time. A bundler can drop everything you do not call. Builds ship both ESM and CommonJS with type definitions, and `publint` and `attw` check in CI that the package exports resolve correctly for each consumer.

## Named exports only

The entry point re-exports named symbols and nothing else. There is no default export, so renaming on import is explicit, autocomplete lists the real names, and tree shaking has less to guess.

```ts
export { validateEori } from './eori.js';
export { validatePartitaIva } from './italy.js';
export { isValidVat, isVatCountry, validateVat, VAT_COUNTRIES } from './vat.js';
```

## Tests as a gate

Vitest runs next to the code, and the coverage configuration fails the build under 90% for lines, functions, branches and statements:

```ts
thresholds: { lines: 90, functions: 90, branches: 90, statements: 90 }
```

Coverage is a floor, not a goal. The VAT rules are checked against test fixtures, because a check-digit algorithm that is almost right is worse than none.

## A single command

`pnpm verify` runs the whole gate in one go: format check, lint, type check, tests with coverage, build, package checks and the documentation site build. CI runs the same steps, so "it passes on my machine" and "it passes in the pipeline" mean the same thing.

## What this costs

- **More work up front.** Writing a library without a framework means writing the glue for each framework yourself, as examples rather than as code.
- **Less convenience.** There is no ready-made Angular directive in the package. A validator that is a few lines in your framework is a fair trade for a library that lasts across frameworks.
- **Honest scope.** A valid result from `eu-identifiers` means the format and check digits are correct. It does not mean the company is registered: only the European Commission's VIES service can tell you that.

If you build libraries for your own team, try the exercise: take one rule from a component, move it to a function with no imports, and write its tests. The result is usually smaller than you expect.
