---
title: How EU VAT check digits actually work
date: 2026-12-18
description: Why a regex cannot tell a real VAT number from a typo, and how two real check-digit schemes (the Italian Luhn rule and the German ISO 7064 rule) catch mistakes, worked out by hand.
tags: [vat, validation, typescript, algorithms]
---

A VAT number looks like an opaque string, but in many EU countries the last digit or two are not free. They are computed from the other digits, so that a typo in the rest almost always breaks the match. This post works two real examples by hand. Both come from the rules implemented in `@poligold/eu-identifiers`, and you can run them in the [playground](/libraries/eu-identifiers/#playground).

## Why a regex is not enough

A regex such as `^\d{11}$` for Italy only checks the shape: eleven digits. There are 100 billion such strings, and the Luhn check alone rejects nine out of ten of them, so most of what the regex accepts cannot be a real number. If a user mistypes one digit, a regex says "fine". The two schemes below both reject any number that differs from a valid one in a single digit, which is the most common typo.

That is the whole idea: add redundancy to the number, and verify it offline. What the check cannot do is tell you that the company exists. That needs the VIES service. A valid result means the number is well formed, not that it is registered.

## Italy: Luhn, plus a rule on the office code

An Italian Partita IVA has 11 digits: a 7-digit company number, a 3-digit code for the tax office, and one check digit. The library applies two rules:

1. The number must not start with `0000000`, and the office code (digits 8 to 10) must be one of the assigned ones: 1 to 100, 120, 121, 888 or 999.
2. The whole number must pass the Luhn check, the same one used for payment cards.

Luhn works from the right. Every second digit, starting from the second one from the right, is doubled, and if the result is above 9 you add its digits. Then you add everything. The total must be a multiple of 10.

Take `12345670017`:

| Digit (right to left) | 7 | 1 | 0 | 0 | 7 | 6 | 5 | 4 | 3 | 2 | 1 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Doubled? | no | yes | no | yes | no | yes | no | yes | no | yes | no |
| Value counted | 7 | 2 | 0 | 0 | 7 | 3 | 5 | 8 | 3 | 4 | 1 |

The sum is 7 + 2 + 0 + 0 + 7 + 3 + 5 + 8 + 3 + 4 + 1 = 40, a multiple of 10, so the number is valid. Change the last digit to 0 and the sum becomes 33, which is rejected with the reason `checksum`:

```ts
import { validateVat } from '@poligold/eu-identifiers';

validateVat('IT12345670017'); // { valid: true, country: 'IT', ... }
validateVat('IT12345670010'); // { valid: false, reason: 'checksum', country: 'IT' }
```

## Germany: ISO 7064 MOD 11,10

German VAT numbers have 9 digits, the last one being a check digit computed from the first eight with the ISO 7064 MOD 11,10 algorithm. It keeps a running "product" that starts at 10 and goes through the digits one at a time:

1. Add the digit to the product, take the result modulo 10, and if that is 0 use 10.
2. Double it and take the result modulo 11. That is the new product.
3. After the last digit, the check digit is `(11 - product) mod 10`.

For `13669597`, the first eight digits of `136695976`:

| Digit | Sum mod 10 (0 becomes 10) | New product |
|---|---|---|
| 1 | 1 | 2 |
| 3 | 5 | 10 |
| 6 | 6 | 1 |
| 6 | 7 | 3 |
| 9 | 2 | 4 |
| 5 | 9 | 7 |
| 9 | 6 | 1 |
| 7 | 8 | 5 |

The check digit is (11 - 5) mod 10 = 6, which matches the last digit of `136695976`. A single mistyped digit changes the product chain and the result no longer matches.

## Every country has its own rule

Italy and Germany are only two of the schemes. The library implements the check-digit rules of the 27 member states and Northern Ireland, and each country has its own weights, alphabets and exceptions. That is why a single universal regex does not exist, and why one wrong digit in one country is exactly the bug worth reporting.

When the number does not pass, `validateVat` tells you why, so a form can show the right message:

```ts
validateVat('IT1234'); // { valid: false, reason: 'format', country: 'IT' }
```

The possible reasons are `empty`, `unknown-country`, `format` and `checksum`.

## Try it

Paste a number into the [live playground](/libraries/eu-identifiers/#playground), or install the package:

```bash
npm i @poligold/eu-identifiers
```

It has no runtime dependencies and runs offline in the browser or in Node. Feedback on country rules is very welcome: open an issue on the [repository](https://github.com/PoliGold92/eu-identifiers).
