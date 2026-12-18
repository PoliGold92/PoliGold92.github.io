---
title: Why an accessibility statement should never say "fully compliant" from axe alone
date: 2026-12-18
description: Automatic accessibility tests cover only part of each criterion. How a11y-statement turns axe-core results into an EN 301 549 mapping and a status that never claims more than the evidence supports.
tags: [accessibility, axe-core, en-301-549, typescript]
---

Running [axe-core](https://github.com/dequelabs/axe-core) is the easy part of accessibility work. The harder part is writing the sentence that goes into your accessibility statement: are we compliant or not? A clean automatic run feels like a green light, but it is not one.

## What automatic tests can and cannot prove

An automatic scanner finds concrete violations: an image without alternative text, a contrast ratio that is too low, a form field without a label. A violation is a fact. But the absence of violations is not a fact about compliance. Most success criteria also depend on things a tool cannot judge, such as whether an alternative text is meaningful, whether the reading order makes sense, or whether a keyboard user can complete a task.

So the two directions are not symmetrical:

- A failure found by the scanner can be trusted.
- A pass from the scanner only means "nothing automatic was found".

A statement that claims full conformance from scanner output alone is claiming more than the evidence shows.

## What `@poligold/a11y-statement` does

The library takes axe-core results, links each finding to the web clauses of EN 301 549, and computes a status with these rules (they are in the [README](https://github.com/PoliGold92/a11y-statement)):

- `fully-compliant` only when every clause has a manual `pass` or `not-applicable` and nothing fails.
- Failing clauses give `partially-compliant`, or `non-compliant` when at least half of the clauses fail (the threshold, `nonCompliantRatio`, can be changed).
- Automatic results alone, with nothing failing, give `unverified`.
- A manual pass never overrides an axe violation.
- An exemption without a reason is ignored.

```ts
import { evaluate, mapToClauses, parseAxeResults } from '@poligold/a11y-statement';

const parsed = parseAxeResults(axeResults);
if (!parsed.ok) throw new Error(parsed.error.message);

const result = evaluate(mapToClauses(parsed.value), {
  manual: { '9.1.1.1': { result: 'pass', assessedOn: '2026-12-01' } },
});

result.status; // 'unverified' until every clause has been checked
```

In the source, the central decision is short: a clause is `fail` if axe says so or a manual check says so, and a manual `pass` is only used when axe did not fail it.

## Why this design

The point is that the library makes the honest answer the default. You cannot reach `fully-compliant` by running a scanner; you reach it by recording the manual checks, with a date, clause by clause. If you leave a failing clause unfixed, you declare it as an exemption and you must give a reason, which then appears in the statement.

A dedicated test suite checks this contract: automatic results alone can never produce `fully-compliant`.

## Limits

This is not legal advice. The library does not run a scanner, it only consumes the output of one. And the Italian text of the statement is a draft until it gets a legal and language review.

## Try it

Paste your own axe results into the [live playground](/libraries/a11y-statement/#playground) to see the clause mapping and the generated statement, or install it:

```bash
npm i @poligold/a11y-statement
```
