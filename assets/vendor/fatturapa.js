/* @poligold/fatturapa@0.2.0 · MIT · vendored from the npm registry by scripts/sync.mjs */
import { validatePartitaIva } from "./eu-identifiers.js";

// src/decimal.ts
/**
* Exact decimal arithmetic on top of `bigint`.
*
* Invoices are about money and rounding rules, so floating point is not acceptable:
* `0.1 + 0.2` must be `0.3`. Values are held as integers scaled by 10^12, which is far
* more precision than any FatturaPA amount (at most 8 decimals).
*/
const SCALE = 12;
const UNIT = 10n ** BigInt(SCALE);
const DECIMAL_TEXT = /^([+-]?)(\d*)(?:\.(\d*))?$/;
/**
* Parses a number or a decimal string. Returns `undefined` when the text is not a plain
* decimal number (exponents, separators and empty strings are rejected).
*/
function parseDec(value) {
	const text = typeof value === "number" ? numberToText(value) : value.trim();
	const match = DECIMAL_TEXT.exec(text);
	if (!match) return void 0;
	const [, sign = "", whole = "", fraction = ""] = match;
	if (whole === "" && fraction === "") return void 0;
	const scaled = BigInt(whole === "" ? "0" : whole) * UNIT + BigInt(fraction.slice(0, SCALE).padEnd(SCALE, "0"));
	return sign === "-" ? -scaled : scaled;
}
function numberToText(value) {
	if (!Number.isFinite(value)) return "NaN";
	const text = String(value);
	if (!/e/i.test(text)) return text;
	return value.toFixed(SCALE);
}
/** Multiplies two decimals, rounding half away from zero at 12 digits. */
function mul(a, b) {
	return divRound(a * b, UNIT);
}
/** Divides two decimals, rounding half away from zero at 12 digits. */
function div(a, b) {
	return divRound(a * UNIT, b);
}
function divRound(numerator, denominator) {
	const negative = numerator < 0n !== denominator < 0n;
	const n = numerator < 0n ? -numerator : numerator;
	const d = denominator < 0n ? -denominator : denominator;
	const quotient = (n * 2n + d) / (d * 2n);
	return negative ? -quotient : quotient;
}
/**
* Rounds to `places` decimals, half away from zero (the rule of the technical
* specifications: the digit 5 rounds up).
*/
function round(value, places) {
	const unit = 10n ** BigInt(SCALE - places);
	return divRound(value, unit) * unit;
}
/** Absolute value. */
function abs(value) {
	return value < 0n ? -value : value;
}
/**
* Formats with exactly `places` decimals, or with at least `min` and at most `max` when
* given a range (trailing zeros beyond `min` are removed).
*/
function format(value, min, max = min) {
	const rounded = round(value, max);
	const negative = rounded < 0n;
	const digits = (negative ? -rounded : rounded).toString().padStart(13, "0");
	const whole = digits.slice(0, digits.length - SCALE);
	let fraction = digits.slice(digits.length - SCALE, digits.length - SCALE + max);
	while (fraction.length > min && fraction.endsWith("0")) fraction = fraction.slice(0, -1);
	const text = fraction === "" ? whole : `${whole}.${fraction}`;
	return negative && /[1-9]/.test(text) ? `-${text}` : text;
}
const ZERO = 0n;
const ONE = UNIT;
const HUNDRED = 100n * UNIT;

// src/calc.ts
/** Parses an amount, treating a missing or malformed value as zero. */
function amount(value) {
	return value === void 0 ? ZERO : parseDec(value) ?? 0n;
}
/**
* The price of one unit after the discounts and surcharges, applied in order. Percentages
* work on the running price (they cascade), an amount is subtracted or added as is. If a
* block has both, the amount wins, as in the technical specifications.
*/
function unitPriceAfterAdjustments(unitPrice, adjustments = []) {
	let price = amount(unitPrice);
	for (const adjustment of adjustments) {
		const delta = adjustment.Importo !== void 0 ? amount(adjustment.Importo) : div(mul(price, amount(adjustment.Percentuale)), HUNDRED);
		price = adjustment.Tipo === "SC" ? price - delta : price + delta;
	}
	return price;
}
/**
* The `PrezzoTotale` of a line: (unit price after discounts) x quantity, as text with the
* decimals the schema allows (2 to 8).
*/
function lineTotal(line) {
	const quantity = line.Quantita === void 0 ? ONE : amount(line.Quantita);
	const price = unitPriceAfterAdjustments(line.PrezzoUnitario, line.ScontoMaggiorazione);
	return format(mul(price, quantity), 2, 8);
}
/** The VAT on a taxable amount, rounded to the cent (half rounds up). */
function vatAmount(taxable, rate) {
	return format(div(mul(amount(taxable), amount(rate)), HUNDRED), 2);
}
/**
* Builds the `DatiRiepilogo` blocks from the lines and the pension fund contributions:
* one block per VAT rate (and per nature, when the rate is zero).
*/
function summarize(lines, funds = []) {
	const groups = /* @__PURE__ */ new Map();
	const add = (rate, nature, taxable) => {
		const rateText = format(amount(rate), 2);
		const key = `${rateText}|${nature ?? ""}`;
		const group = groups.get(key) ?? {
			rate: rateText,
			nature,
			taxable: 0n
		};
		group.taxable += taxable;
		groups.set(key, group);
	};
	for (const line of lines) add(line.AliquotaIVA, line.Natura, amount(line.PrezzoTotale));
	for (const fund of funds) add(fund.AliquotaIVA, fund.Natura, amount(fund.ImportoContributoCassa));
	return [...groups.values()].map((group) => {
		const taxable = format(round(group.taxable, 2), 2);
		return {
			AliquotaIVA: group.rate,
			...group.nature === void 0 ? {} : { Natura: group.nature },
			ImponibileImporto: taxable,
			Imposta: vatAmount(taxable, group.rate)
		};
	});
}
/** The sum of taxable amounts and VAT of a summary: the amount the customer owes before stamp duty. */
function summaryTotal(summary) {
	let total = ZERO;
	for (const block of summary) total += amount(block.ImponibileImporto) + amount(block.Imposta);
	return format(round(total, 2), 2);
}
/**
* Fills in what can be calculated: line numbers, line totals, the VAT summary, the schema
* attribute and the document total. Anything you set yourself is left alone. Returns a new
* invoice and does not change the original.
*/
function completeInvoice(draft) {
	const bodies = draft.FatturaElettronicaBody.map((body) => {
		const lines = body.DatiBeniServizi.DettaglioLinee.map((line, index) => ({
			...line,
			NumeroLinea: line.NumeroLinea ?? index + 1,
			PrezzoTotale: line.PrezzoTotale ?? lineTotal(line)
		}));
		const summary = body.DatiBeniServizi.DatiRiepilogo ?? summarize(lines, body.DatiGenerali.DatiGeneraliDocumento.DatiCassaPrevidenziale ?? []);
		const document = body.DatiGenerali.DatiGeneraliDocumento;
		return {
			...body,
			DatiGenerali: {
				...body.DatiGenerali,
				DatiGeneraliDocumento: {
					...document,
					ImportoTotaleDocumento: document.ImportoTotaleDocumento ?? summaryTotal(summary)
				}
			},
			DatiBeniServizi: {
				DettaglioLinee: lines,
				DatiRiepilogo: summary
			}
		};
	});
	return {
		...draft,
		versione: draft.versione ?? draft.FatturaElettronicaHeader.DatiTrasmissione.FormatoTrasmissione,
		FatturaElettronicaBody: bodies
	};
}

// src/identifiers.ts
const ODD = {
	"0": 1,
	"1": 0,
	"2": 5,
	"3": 7,
	"4": 9,
	"5": 13,
	"6": 15,
	"7": 17,
	"8": 19,
	"9": 21,
	A: 1,
	B: 0,
	C: 5,
	D: 7,
	E: 9,
	F: 13,
	G: 15,
	H: 17,
	I: 19,
	J: 21,
	K: 2,
	L: 4,
	M: 18,
	N: 20,
	O: 11,
	P: 3,
	Q: 6,
	R: 8,
	S: 12,
	T: 14,
	U: 16,
	V: 10,
	W: 22,
	X: 25,
	Y: 24,
	Z: 23
};
/** Value of a character in an even position: digits count as themselves, A is 0, B is 1... */
function evenValue(char) {
	return /\d/.test(char) ? Number(char) : char.charCodeAt(0) - 65;
}
/**
* Checks the control character of a 16-character Italian codice fiscale. Letters that
* replace digits for homonyms (omocodia) are handled by the same table.
*/
function isValidPersonalCodiceFiscale(value) {
	if (!/^[A-Z0-9]{16}$/.test(value)) return false;
	let sum = 0;
	for (let index = 0; index < 15; index++) {
		const char = value.charAt(index);
		sum += index % 2 === 0 ? ODD[char] ?? 0 : evenValue(char);
	}
	return String.fromCharCode(65 + sum % 26) === value.charAt(15);
}
/**
* An Italian codice fiscale: 16 characters for a person, or 11 digits (a Partita IVA
* number) for a company.
*/
function isValidCodiceFiscale(value) {
	if (/^\d{11}$/.test(value)) return validatePartitaIva(value).valid;
	return isValidPersonalCodiceFiscale(value);
}
/** An Italian Partita IVA: 11 digits with a correct control digit. */
function isValidItalianVat(value) {
	return /^\d{11}$/.test(value) && validatePartitaIva(value).valid;
}

// src/sdi-controls.ts
const CENT = 10n ** 10n;
const EURO = 10n ** 12n;
const TD_NOT_SAME_PARTY = /* @__PURE__ */ new Set([
	"TD16",
	"TD17",
	"TD18",
	"TD19",
	"TD20",
	"TD29"
]);
const TD_NEEDS_BUYER_VAT = /* @__PURE__ */ new Set([
	"TD16",
	"TD17",
	"TD18",
	"TD19",
	"TD20",
	"TD22",
	"TD23",
	"TD28",
	"TD29"
]);
const TD_FOREIGN_SELLER = /* @__PURE__ */ new Set([
	"TD17",
	"TD18",
	"TD19",
	"TD28"
]);
/**
* The business rules of the SdI's "Elenco controlli" (version 2.1) that can be checked
* without a network: the ones on the content (004xx) and the format of tax identifiers
* (003xx). Run it on an invoice that already passed the schema check.
*
* Not covered, because they need the Agenzia delle Entrate databases: whether a tax code
* exists, the IPA registry, duplicates and the letter-of-intent list (00477).
*/
function checkSdiRules(invoice, options = {}) {
	const issues = [];
	const add = (code, path, message) => {
		issues.push({
			code,
			path,
			message
		});
	};
	const header = invoice.FatturaElettronicaHeader;
	checkTransmission(invoice, add);
	checkIdentifiers(invoice, add);
	const seller = header.CedentePrestatore.DatiAnagrafici.IdFiscaleIVA;
	const buyerData = header.CessionarioCommittente.DatiAnagrafici;
	const buyer = buyerData.IdFiscaleIVA;
	if (buyer === void 0 && buyerData.CodiceFiscale === void 0) add("00417", "FatturaElettronicaHeader.CessionarioCommittente.DatiAnagrafici", "IdFiscaleIVA and CodiceFiscale are both missing: at least one is required");
	if (seller.IdPaese !== "IT" && buyer !== void 0 && buyer.IdPaese !== "IT") add("00476", "FatturaElettronicaHeader.CessionarioCommittente.DatiAnagrafici.IdFiscaleIVA.IdPaese", "seller and buyer cannot both have a country other than IT");
	invoice.FatturaElettronicaBody.forEach((body, index) => {
		const path = `FatturaElettronicaBody[${String(index)}]`;
		checkDocumentType(body, seller, buyer, buyerData.CodiceFiscale, path, add);
		checkBody(body, path, options, add);
	});
	return issues;
}
function checkTransmission(invoice, add) {
	const transmission = invoice.FatturaElettronicaHeader.DatiTrasmissione;
	const path = "FatturaElettronicaHeader.DatiTrasmissione";
	const length = transmission.CodiceDestinatario.length;
	if (transmission.FormatoTrasmissione === "FPA12" ? length === 7 : length === 6) add("00427", `${path}.CodiceDestinatario`, transmission.FormatoTrasmissione === "FPA12" ? "a public-administration invoice (FPA12) needs a 6-character code" : "an invoice to a private party (FPR12) needs a 7-character code");
	if (invoice.versione !== transmission.FormatoTrasmissione) add("00428", `${path}.FormatoTrasmissione`, "does not match the versione attribute");
}
function checkId(id, codeVat, path, add, allowPersonal = false) {
	if (id?.IdPaese !== "IT") return;
	const value = id.IdCodice;
	if (!(isValidItalianVat(value) || allowPersonal && isValidCodiceFiscale(value))) add(codeVat, `${path}.IdCodice`, "not a valid Italian Partita IVA (check digit)");
}
function checkFiscalCode(value, code, path, add) {
	if (value !== void 0 && !isValidCodiceFiscale(value)) add(code, path, "not a valid codice fiscale (check character)");
}
function checkIdentifiers(invoice, add) {
	const header = invoice.FatturaElettronicaHeader;
	const base = "FatturaElettronicaHeader";
	checkId(header.DatiTrasmissione.IdTrasmittente, "00300", `${base}.DatiTrasmissione.IdTrasmittente`, add, true);
	const seller = header.CedentePrestatore.DatiAnagrafici;
	checkId(seller.IdFiscaleIVA, "00301", `${base}.CedentePrestatore.DatiAnagrafici.IdFiscaleIVA`, add);
	checkFiscalCode(seller.CodiceFiscale, "00302", `${base}.CedentePrestatore.DatiAnagrafici.CodiceFiscale`, add);
	const representative = header.RappresentanteFiscale?.DatiAnagrafici;
	if (representative) {
		checkId(representative.IdFiscaleIVA, "00303", `${base}.RappresentanteFiscale.DatiAnagrafici.IdFiscaleIVA`, add);
		checkFiscalCode(representative.CodiceFiscale, "00304", `${base}.RappresentanteFiscale.DatiAnagrafici.CodiceFiscale`, add);
	}
	const buyer = header.CessionarioCommittente.DatiAnagrafici;
	checkId(buyer.IdFiscaleIVA, "00305", `${base}.CessionarioCommittente.DatiAnagrafici.IdFiscaleIVA`, add);
	checkFiscalCode(buyer.CodiceFiscale, "00306", `${base}.CessionarioCommittente.DatiAnagrafici.CodiceFiscale`, add);
	const buyerRepresentative = header.CessionarioCommittente.RappresentanteFiscale;
	if (buyerRepresentative) checkId(buyerRepresentative.IdFiscaleIVA, "00303", `${base}.CessionarioCommittente.RappresentanteFiscale.IdFiscaleIVA`, add);
}
function sameId(a, b) {
	return a.IdPaese === b?.IdPaese && a.IdCodice === b.IdCodice;
}
function checkDocumentType(body, seller, buyer, buyerFiscalCode, path, add) {
	const type = body.DatiGenerali.DatiGeneraliDocumento.TipoDocumento;
	const where = `${path}.DatiGenerali.DatiGeneraliDocumento.TipoDocumento`;
	const sameParty = sameId(seller, buyer) || buyer === void 0 && buyerFiscalCode === seller.IdCodice;
	if (TD_NOT_SAME_PARTY.has(type) && sameParty) add("00471", where, `for ${type} the seller cannot be the same as the buyer`);
	if (type === "TD21" && !sameParty) add("00472", where, "for TD21 the seller must be the same as the buyer");
	if (TD_FOREIGN_SELLER.has(type) && seller.IdPaese === "IT") add("00473", where, `for ${type} the seller's IdPaese cannot be IT`);
	if (type === "TD29" && seller.IdPaese !== "IT") add("00473", where, "for TD29 the seller's IdPaese must be IT");
	if (TD_NEEDS_BUYER_VAT.has(type) && buyer === void 0) add("00475", where, `for ${type} the buyer's IdFiscaleIVA is required`);
	if (type === "TD21") body.DatiBeniServizi.DettaglioLinee.forEach((line, index) => {
		if (amount(line.AliquotaIVA) === 0n) add("00474", `${path}.DatiBeniServizi.DettaglioLinee[${String(index)}].AliquotaIVA`, "TD21 does not allow lines with a zero VAT rate");
	});
}
const NATURE_N6 = /^N6(\.\d)?$/;
const NATURE_GENERIC = /* @__PURE__ */ new Set([
	"N2",
	"N3",
	"N6"
]);
function checkBody(body, path, options, add) {
	const document = body.DatiGenerali.DatiGeneraliDocumento;
	const docPath = `${path}.DatiGenerali.DatiGeneraliDocumento`;
	const lines = body.DatiBeniServizi.DettaglioLinee;
	const summary = body.DatiBeniServizi.DatiRiepilogo;
	const funds = document.DatiCassaPrevidenziale ?? [];
	if (options.today !== void 0 && document.Data > options.today) add("00403", `${docPath}.Data`, "the invoice date is after today");
	if (!/\d/.test(document.Numero)) add("00425", `${docPath}.Numero`, "the number must contain at least one digit");
	if (document.TipoDocumento === "TD04") (body.DatiGenerali.DatiFattureCollegate ?? []).forEach((related, index) => {
		if (related.Data !== void 0 && document.Data < related.Data) add("00418", `${docPath}.Data`, `credit note dated before the linked invoice ${String(index + 1)}`);
	});
	checkAdjustments(document.ScontoMaggiorazione, `${docPath}.ScontoMaggiorazione`, "00437", add);
	lines.forEach((line, index) => {
		checkLine(line, `${path}.DatiBeniServizi.DettaglioLinee[${String(index)}]`, add);
	});
	if (lines.some((line) => line.Ritenuta === "SI") && !document.DatiRitenuta?.length) add("00411", `${docPath}.DatiRitenuta`, "DatiRitenuta is required when a line has Ritenuta = SI");
	funds.forEach((fund, index) => {
		checkFund(fund, `${docPath}.DatiCassaPrevidenziale[${String(index)}]`, add);
	});
	if (funds.some((fund) => fund.Ritenuta === "SI") && !document.DatiRitenuta?.length) add("00415", `${docPath}.DatiRitenuta`, "DatiRitenuta is required when a pension fund has Ritenuta = SI");
	checkSummary(summary, lines, funds, path, add);
}
function checkAdjustments(items, path, code, add) {
	items?.forEach((item, index) => {
		if (item.Percentuale === void 0 && item.Importo === void 0) add(code, `${path}[${String(index)}]`, "Percentuale or Importo is required with Tipo");
	});
}
function checkRateAndNature(rate, nature, path, add, codes) {
	if (rate === 0n && nature === void 0) add(codes.missing, `${path}.Natura`, "Natura is required when the VAT rate is zero");
	if (rate !== 0n && nature !== void 0) add(codes.present, `${path}.Natura`, "Natura must be left out when the VAT rate is not zero");
	if (rate !== 0n && rate < EURO) add("00424", `${path}.AliquotaIVA`, "the rate must be a percentage, for example 22.00 and not 0.22");
	if (nature !== void 0 && NATURE_GENERIC.has(nature)) add("00445", `${path}.Natura`, `the generic nature ${nature} is no longer allowed: use a sub-code such as ${nature}.1`);
}
function checkLine(line, path, add) {
	checkRateAndNature(amount(line.AliquotaIVA), line.Natura, path, add, {
		missing: "00400",
		present: "00401"
	});
	checkAdjustments(line.ScontoMaggiorazione, `${path}.ScontoMaggiorazione`, "00438", add);
	const quantity = line.Quantita === void 0 ? EURO : amount(line.Quantita);
	const expected = mul(unitPriceAfterAdjustments(line.PrezzoUnitario, line.ScontoMaggiorazione), quantity);
	if (abs(amount(line.PrezzoTotale) - expected) > CENT) add("00423", `${path}.PrezzoTotale`, `PrezzoTotale is ${String(line.PrezzoTotale)}, but unit price, discounts and quantity give ${format(expected, 2, 8)}`);
}
function checkFund(fund, path, add) {
	checkRateAndNature(amount(fund.AliquotaIVA), fund.Natura, path, add, {
		missing: "00413",
		present: "00414"
	});
}
function sum(values) {
	return values.reduce((total, value) => total + value, ZERO);
}
function checkSummary(summary, lines, funds, path, add) {
	const base = `${path}.DatiBeniServizi.DatiRiepilogo`;
	const rates = /* @__PURE__ */ new Set();
	for (const line of lines) rates.add(amount(line.AliquotaIVA));
	for (const fund of funds) rates.add(amount(fund.AliquotaIVA));
	if (summary.length < rates.size) add("00419", base, "there must be a DatiRiepilogo for every VAT rate used in the lines");
	const summaryRates = new Set(summary.map((block) => amount(block.AliquotaIVA)));
	const summaryNatures = new Set(summary.map((block) => block.Natura));
	lines.forEach((line, index) => {
		const where = `${path}.DatiBeniServizi.DettaglioLinee[${String(index)}]`;
		if (!summaryRates.has(amount(line.AliquotaIVA))) add("00443", `${where}.AliquotaIVA`, "no DatiRiepilogo has this VAT rate");
		if (line.Natura !== void 0 && !summaryNatures.has(line.Natura)) add("00444", `${where}.Natura`, "no DatiRiepilogo has this Natura");
	});
	funds.forEach((fund, index) => {
		const where = `${path}.DatiGenerali.DatiGeneraliDocumento.DatiCassaPrevidenziale[${String(index)}]`;
		if (!summaryRates.has(amount(fund.AliquotaIVA))) add("00443", `${where}.AliquotaIVA`, "no DatiRiepilogo has this VAT rate");
		if (fund.Natura !== void 0 && !summaryNatures.has(fund.Natura)) add("00444", `${where}.Natura`, "no DatiRiepilogo has this Natura");
	});
	summary.forEach((block, index) => {
		const where = `${base}[${String(index)}]`;
		const rate = amount(block.AliquotaIVA);
		if (rate !== 0n && rate < EURO) add("00424", `${where}.AliquotaIVA`, "the rate must be a percentage, for example 22.00 and not 0.22");
		if (block.EsigibilitaIVA === "S" && block.Natura !== void 0 && NATURE_N6.test(block.Natura)) add("00420", `${where}.Natura`, "a reverse-charge nature (N6) cannot be combined with split payment (S)");
		if (rate === 0n && block.Natura === void 0) add("00429", `${where}.Natura`, "Natura is required when the VAT rate is zero");
		if (rate !== 0n && block.Natura !== void 0) add("00430", `${where}.Natura`, "Natura must be left out when the VAT rate is not zero");
		if (block.Natura !== void 0 && NATURE_GENERIC.has(block.Natura)) add("00445", `${where}.Natura`, `the generic nature ${block.Natura} is no longer allowed`);
		const expectedTax = div(mul(amount(block.ImponibileImporto), rate), HUNDRED);
		if (abs(amount(block.Imposta) - expectedTax) > CENT) add("00421", `${where}.Imposta`, `Imposta is ${String(block.Imposta)}, but ${String(block.ImponibileImporto)} at ${String(block.AliquotaIVA)}% is ${vatAmount(block.ImponibileImporto, block.AliquotaIVA)}`);
	});
	for (const rate of /* @__PURE__ */ new Set([...rates, ...summaryRates])) {
		const reported = sum(summary.filter((block) => amount(block.AliquotaIVA) === rate).map((block) => amount(block.ImponibileImporto)));
		const rounding = sum(summary.filter((block) => amount(block.AliquotaIVA) === rate).map((block) => amount(block.Arrotondamento)));
		const calculated = sum(lines.filter((line) => amount(line.AliquotaIVA) === rate).map((line) => amount(line.PrezzoTotale))) + sum(funds.filter((fund) => amount(fund.AliquotaIVA) === rate).map((fund) => amount(fund.ImportoContributoCassa))) + rounding;
		if (abs(reported - calculated) > EURO) add("00422", base, `the taxable amounts at ${format(rate, 2)}% add up to ${format(reported, 2)}, but the lines give ${format(calculated, 2)}`);
	}
}

// src/generated/schema.ts
const ROOT_ELEMENT = "FatturaElettronica";
const ROOT_TYPE = "FatturaElettronicaType";
const SIMPLE_TYPES = {
	CodiceDestinatarioType: {
		base: "string",
		pattern: "[A-Z0-9]{6,7}"
	},
	CodiceType: {
		base: "string",
		minLength: 1,
		maxLength: 28
	},
	FormatoTrasmissioneType: {
		base: "string",
		length: 5,
		enum: [["FPA12"], ["FPR12"]]
	},
	CausalePagamentoType: {
		base: "string",
		enum: [
			["A"],
			["B"],
			["C"],
			["D"],
			["E"],
			["G"],
			["H"],
			["I"],
			["L"],
			["M"],
			["N"],
			["O"],
			["P"],
			["Q"],
			["R"],
			["S"],
			["T"],
			["U"],
			["V"],
			["W"],
			["X"],
			["Y"],
			["Z"],
			["L1"],
			["M1"],
			["M2"],
			["O1"],
			["V1"],
			["ZO"]
		]
	},
	TipoScontoMaggiorazioneType: {
		base: "string",
		length: 2,
		enum: [["SC"], ["MG"]]
	},
	Art73Type: {
		base: "string",
		length: 2,
		enum: [["SI"]]
	},
	TipoCassaType: {
		base: "string",
		length: 4,
		enum: [
			["TC01"],
			["TC02"],
			["TC03"],
			["TC04"],
			["TC05"],
			["TC06"],
			["TC07"],
			["TC08"],
			["TC09"],
			["TC10"],
			["TC11"],
			["TC12"],
			["TC13"],
			["TC14"],
			["TC15"],
			["TC16"],
			["TC17"],
			["TC18"],
			["TC19"],
			["TC20"],
			["TC21"],
			["TC22"]
		]
	},
	TipoDocumentoType: {
		base: "string",
		length: 4,
		enum: [
			["TD01"],
			["TD02"],
			["TD03"],
			["TD04"],
			["TD05"],
			["TD06"],
			["TD16"],
			["TD17"],
			["TD18"],
			["TD19"],
			["TD20"],
			["TD21"],
			["TD22"],
			["TD23"],
			["TD24"],
			["TD25"],
			["TD26"],
			["TD27"],
			["TD28"],
			["TD29"]
		]
	},
	TipoRitenutaType: {
		base: "string",
		length: 4,
		enum: [
			["RT01"],
			["RT02"],
			["RT03"],
			["RT04"],
			["RT05"],
			["RT06"]
		]
	},
	RiferimentoNumeroLineaType: {
		base: "integer",
		minInclusive: 1,
		maxInclusive: 9999
	},
	SoggettoEmittenteType: {
		base: "string",
		length: 2,
		enum: [["CC"], ["TZ"]]
	},
	RegimeFiscaleType: {
		base: "string",
		length: 4,
		enum: [
			["RF01"],
			["RF02"],
			["RF04"],
			["RF05"],
			["RF06"],
			["RF07"],
			["RF08"],
			["RF09"],
			["RF10"],
			["RF11"],
			["RF12"],
			["RF13"],
			["RF14"],
			["RF15"],
			["RF16"],
			["RF17"],
			["RF18"],
			["RF19"],
			["RF20"],
			["RF21", "1.2.4"]
		]
	},
	CondizioniPagamentoType: {
		base: "string",
		minLength: 4,
		maxLength: 4,
		enum: [
			["TP01"],
			["TP02"],
			["TP03"]
		]
	},
	ModalitaPagamentoType: {
		base: "string",
		length: 4,
		enum: [
			["MP01"],
			["MP02"],
			["MP03"],
			["MP04"],
			["MP05"],
			["MP06"],
			["MP07"],
			["MP08"],
			["MP09"],
			["MP10"],
			["MP11"],
			["MP12"],
			["MP13"],
			["MP14"],
			["MP15"],
			["MP16"],
			["MP17"],
			["MP18"],
			["MP19"],
			["MP20"],
			["MP21"],
			["MP22"],
			["MP23"]
		]
	},
	IBANType: {
		base: "string",
		pattern: "[a-zA-Z]{2}[0-9]{2}[a-zA-Z0-9]{11,30}"
	},
	BICType: {
		base: "string",
		pattern: "[A-Z]{6}[A-Z2-9][A-NP-Z0-9]([A-Z0-9]{3}){0,1}"
	},
	RitenutaType: {
		base: "string",
		length: 2,
		enum: [["SI"]]
	},
	EsigibilitaIVAType: {
		base: "string",
		minLength: 1,
		maxLength: 1,
		enum: [
			["D"],
			["I"],
			["S"]
		]
	},
	NaturaType: {
		base: "string",
		enum: [
			["N1"],
			["N2"],
			["N2.1"],
			["N2.2"],
			["N3"],
			["N3.1"],
			["N3.2"],
			["N3.3"],
			["N3.4"],
			["N3.5"],
			["N3.6"],
			["N4"],
			["N5"],
			["N6"],
			["N6.1"],
			["N6.2"],
			["N6.3"],
			["N6.4"],
			["N6.5"],
			["N6.6"],
			["N6.7"],
			["N6.8"],
			["N6.9"],
			["N7"]
		]
	},
	CodiceFiscaleType: {
		base: "string",
		pattern: "[A-Z0-9]{11,16}"
	},
	CodiceFiscalePFType: {
		base: "string",
		pattern: "[A-Z0-9]{16}"
	},
	CodEORIType: {
		base: "string",
		minLength: 13,
		maxLength: 17
	},
	SocioUnicoType: {
		base: "string",
		enum: [["SU"], ["SM"]]
	},
	StatoLiquidazioneType: {
		base: "string",
		enum: [["LS"], ["LN"]]
	},
	TipoCessionePrestazioneType: {
		base: "string",
		length: 2,
		enum: [
			["SC"],
			["PR"],
			["AB"],
			["AC"]
		]
	},
	TitoloType: {
		base: "normalizedString",
		whiteSpace: "collapse",
		pattern: "([\\x00-\\x7F]{2,10})"
	},
	String10Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,10})"
	},
	String15Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,15})"
	},
	String20Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,20})"
	},
	String35Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,35})"
	},
	String35LatinExtType: {
		base: "normalizedString",
		minLength: 1,
		maxLength: 35
	},
	String60Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,60})"
	},
	String80Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,80})"
	},
	String100Type: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,100})"
	},
	String60LatinType: {
		base: "normalizedString",
		pattern: "[\\x00-\\x7F\\x80-\\xFF]{1,60}"
	},
	String80LatinType: {
		base: "normalizedString",
		pattern: "[\\x00-\\x7F\\x80-\\xFF]{1,80}"
	},
	String100LatinType: {
		base: "normalizedString",
		pattern: "[\\x00-\\x7F\\x80-\\xFF]{1,100}"
	},
	String200LatinType: {
		base: "normalizedString",
		pattern: "[\\x00-\\x7F\\x80-\\xFF]{1,200}"
	},
	String1000LatinType: {
		base: "normalizedString",
		pattern: "[\\x00-\\x7F\\x80-\\xFF]{1,1000}"
	},
	ProvinciaType: {
		base: "string",
		pattern: "[A-Z]{2}"
	},
	NazioneType: {
		base: "string",
		pattern: "[A-Z]{2}"
	},
	DivisaType: {
		base: "string",
		pattern: "[A-Z]{3}"
	},
	TipoResaType: {
		base: "string",
		pattern: "[A-Z]{3}"
	},
	NumeroCivicoType: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{1,8})"
	},
	BolloVirtualeType: {
		base: "string",
		enum: [["SI"]]
	},
	TelFaxType: {
		base: "normalizedString",
		pattern: "([\\x00-\\x7F]{5,12})"
	},
	EmailType: {
		base: "token",
		maxLength: 256,
		pattern: "([!#-'*+/-9=?A-Z^-~-]+(\\.[!#-'*+/-9=?A-Z^-~-]+)*|\"(\\[\\]!#-[^-~ \\t]|(\\\\[\\t -~]))+\")@([!#-'*+/-9=?A-Z^-~-]+(\\.[!#-'*+/-9=?A-Z^-~-]+)*|\\[[\\t -Z^-~]*\\])"
	},
	EmailContattiType: {
		base: "string",
		minLength: 7,
		maxLength: 256,
		pattern: ".+@.+[.]+.+"
	},
	PesoType: {
		base: "decimal",
		pattern: "[0-9]{1,4}\\.[0-9]{1,2}",
		decimals: [1, 2]
	},
	Amount8DecimalType: {
		base: "decimal",
		pattern: "[\\-]?[0-9]{1,11}\\.[0-9]{2,8}",
		decimals: [2, 8]
	},
	Amount2DecimalType: {
		base: "decimal",
		pattern: "[\\-]?[0-9]{1,11}\\.[0-9]{2}",
		decimals: [2, 2]
	},
	RateType: {
		base: "decimal",
		maxInclusive: 100,
		pattern: "[0-9]{1,3}\\.[0-9]{2}",
		decimals: [2, 2]
	},
	RiferimentoFaseType: {
		base: "integer",
		minInclusive: 1,
		maxInclusive: 999
	},
	NumeroColliType: {
		base: "integer",
		minInclusive: 1,
		maxInclusive: 9999
	},
	NumeroLineaType: {
		base: "integer",
		minInclusive: 1,
		maxInclusive: 9999
	},
	CAPType: {
		base: "string",
		pattern: "[0-9][0-9][0-9][0-9][0-9]"
	},
	ABIType: {
		base: "string",
		pattern: "[0-9][0-9][0-9][0-9][0-9]"
	},
	CABType: {
		base: "string",
		pattern: "[0-9][0-9][0-9][0-9][0-9]"
	},
	GiorniTerminePagamentoType: {
		base: "integer",
		minInclusive: 0,
		maxInclusive: 999
	},
	QuantitaType: {
		base: "decimal",
		pattern: "[0-9]{1,12}\\.[0-9]{2,8}",
		decimals: [2, 8]
	},
	DataFatturaType: {
		base: "date",
		minInclusive: "1970-01-01"
	}
};
const COMPLEX_TYPES = {
	FatturaElettronicaType: {
		children: [[
			"FatturaElettronicaHeader",
			"FatturaElettronicaHeaderType",
			1,
			1
		], [
			"FatturaElettronicaBody",
			"FatturaElettronicaBodyType",
			1,
			-1
		]],
		attributes: [[
			"versione",
			"required",
			"FormatoTrasmissioneType"
		], [
			"SistemaEmittente",
			"optional",
			"String10Type"
		]]
	},
	FatturaElettronicaHeaderType: {
		children: [
			[
				"DatiTrasmissione",
				"DatiTrasmissioneType",
				1,
				1
			],
			[
				"CedentePrestatore",
				"CedentePrestatoreType",
				1,
				1
			],
			[
				"RappresentanteFiscale",
				"RappresentanteFiscaleType",
				0,
				1
			],
			[
				"CessionarioCommittente",
				"CessionarioCommittenteType",
				1,
				1
			],
			[
				"TerzoIntermediarioOSoggettoEmittente",
				"TerzoIntermediarioSoggettoEmittenteType",
				0,
				1
			],
			[
				"SoggettoEmittente",
				"SoggettoEmittenteType",
				0,
				1
			]
		],
		attributes: []
	},
	FatturaElettronicaBodyType: {
		children: [
			[
				"DatiGenerali",
				"DatiGeneraliType",
				1,
				1
			],
			[
				"DatiBeniServizi",
				"DatiBeniServiziType",
				1,
				1
			],
			[
				"DatiVeicoli",
				"DatiVeicoliType",
				0,
				1
			],
			[
				"DatiPagamento",
				"DatiPagamentoType",
				0,
				-1
			],
			[
				"Allegati",
				"AllegatiType",
				0,
				-1
			]
		],
		attributes: []
	},
	DatiTrasmissioneType: {
		children: [
			[
				"IdTrasmittente",
				"IdFiscaleType",
				1,
				1
			],
			[
				"ProgressivoInvio",
				"String10Type",
				1,
				1
			],
			[
				"FormatoTrasmissione",
				"FormatoTrasmissioneType",
				1,
				1
			],
			[
				"CodiceDestinatario",
				"CodiceDestinatarioType",
				1,
				1
			],
			[
				"ContattiTrasmittente",
				"ContattiTrasmittenteType",
				0,
				1
			],
			[
				"PECDestinatario",
				"EmailType",
				0,
				1
			]
		],
		attributes: []
	},
	IdFiscaleType: {
		children: [[
			"IdPaese",
			"NazioneType",
			1,
			1
		], [
			"IdCodice",
			"CodiceType",
			1,
			1
		]],
		attributes: []
	},
	ContattiTrasmittenteType: {
		children: [[
			"Telefono",
			"TelFaxType",
			0,
			1
		], [
			"Email",
			"EmailContattiType",
			0,
			1
		]],
		attributes: []
	},
	DatiGeneraliType: {
		children: [
			[
				"DatiGeneraliDocumento",
				"DatiGeneraliDocumentoType",
				1,
				1
			],
			[
				"DatiOrdineAcquisto",
				"DatiDocumentiCorrelatiType",
				0,
				-1
			],
			[
				"DatiContratto",
				"DatiDocumentiCorrelatiType",
				0,
				-1
			],
			[
				"DatiConvenzione",
				"DatiDocumentiCorrelatiType",
				0,
				-1
			],
			[
				"DatiRicezione",
				"DatiDocumentiCorrelatiType",
				0,
				-1
			],
			[
				"DatiFattureCollegate",
				"DatiDocumentiCorrelatiType",
				0,
				-1
			],
			[
				"DatiSAL",
				"DatiSALType",
				0,
				-1
			],
			[
				"DatiDDT",
				"DatiDDTType",
				0,
				-1
			],
			[
				"DatiTrasporto",
				"DatiTrasportoType",
				0,
				1
			],
			[
				"FatturaPrincipale",
				"FatturaPrincipaleType",
				0,
				1
			]
		],
		attributes: []
	},
	DatiGeneraliDocumentoType: {
		children: [
			[
				"TipoDocumento",
				"TipoDocumentoType",
				1,
				1
			],
			[
				"Divisa",
				"DivisaType",
				1,
				1
			],
			[
				"Data",
				"DataFatturaType",
				1,
				1
			],
			[
				"Numero",
				"String20Type",
				1,
				1
			],
			[
				"DatiRitenuta",
				"DatiRitenutaType",
				0,
				-1
			],
			[
				"DatiBollo",
				"DatiBolloType",
				0,
				1
			],
			[
				"DatiCassaPrevidenziale",
				"DatiCassaPrevidenzialeType",
				0,
				-1
			],
			[
				"ScontoMaggiorazione",
				"ScontoMaggiorazioneType",
				0,
				-1
			],
			[
				"ImportoTotaleDocumento",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"Arrotondamento",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"Causale",
				"String200LatinType",
				0,
				-1
			],
			[
				"Art73",
				"Art73Type",
				0,
				1
			]
		],
		attributes: []
	},
	DatiRitenutaType: {
		children: [
			[
				"TipoRitenuta",
				"TipoRitenutaType",
				1,
				1
			],
			[
				"ImportoRitenuta",
				"Amount2DecimalType",
				1,
				1
			],
			[
				"AliquotaRitenuta",
				"RateType",
				1,
				1
			],
			[
				"CausalePagamento",
				"CausalePagamentoType",
				1,
				1
			]
		],
		attributes: []
	},
	DatiBolloType: {
		children: [[
			"BolloVirtuale",
			"BolloVirtualeType",
			1,
			1
		], [
			"ImportoBollo",
			"Amount2DecimalType",
			0,
			1
		]],
		attributes: []
	},
	DatiCassaPrevidenzialeType: {
		children: [
			[
				"TipoCassa",
				"TipoCassaType",
				1,
				1
			],
			[
				"AlCassa",
				"RateType",
				1,
				1
			],
			[
				"ImportoContributoCassa",
				"Amount2DecimalType",
				1,
				1
			],
			[
				"ImponibileCassa",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"AliquotaIVA",
				"RateType",
				1,
				1
			],
			[
				"Ritenuta",
				"RitenutaType",
				0,
				1
			],
			[
				"Natura",
				"NaturaType",
				0,
				1
			],
			[
				"RiferimentoAmministrazione",
				"String20Type",
				0,
				1
			]
		],
		attributes: []
	},
	ScontoMaggiorazioneType: {
		children: [
			[
				"Tipo",
				"TipoScontoMaggiorazioneType",
				1,
				1
			],
			[
				"Percentuale",
				"RateType",
				0,
				1
			],
			[
				"Importo",
				"Amount8DecimalType",
				0,
				1
			]
		],
		attributes: []
	},
	DatiSALType: {
		children: [[
			"RiferimentoFase",
			"RiferimentoFaseType",
			1,
			1
		]],
		attributes: []
	},
	DatiDocumentiCorrelatiType: {
		children: [
			[
				"RiferimentoNumeroLinea",
				"RiferimentoNumeroLineaType",
				0,
				-1
			],
			[
				"IdDocumento",
				"String20Type",
				1,
				1
			],
			[
				"Data",
				"xs:date",
				0,
				1
			],
			[
				"NumItem",
				"String20Type",
				0,
				1
			],
			[
				"CodiceCommessaConvenzione",
				"String100LatinType",
				0,
				1
			],
			[
				"CodiceCUP",
				"String15Type",
				0,
				1
			],
			[
				"CodiceCIG",
				"String15Type",
				0,
				1
			]
		],
		attributes: []
	},
	DatiDDTType: {
		children: [
			[
				"NumeroDDT",
				"String20Type",
				1,
				1
			],
			[
				"DataDDT",
				"xs:date",
				1,
				1
			],
			[
				"RiferimentoNumeroLinea",
				"RiferimentoNumeroLineaType",
				0,
				-1
			]
		],
		attributes: []
	},
	DatiTrasportoType: {
		children: [
			[
				"DatiAnagraficiVettore",
				"DatiAnagraficiVettoreType",
				0,
				1
			],
			[
				"MezzoTrasporto",
				"String80LatinType",
				0,
				1
			],
			[
				"CausaleTrasporto",
				"String100LatinType",
				0,
				1
			],
			[
				"NumeroColli",
				"NumeroColliType",
				0,
				1
			],
			[
				"Descrizione",
				"String100LatinType",
				0,
				1
			],
			[
				"UnitaMisuraPeso",
				"String10Type",
				0,
				1
			],
			[
				"PesoLordo",
				"PesoType",
				0,
				1
			],
			[
				"PesoNetto",
				"PesoType",
				0,
				1
			],
			[
				"DataOraRitiro",
				"xs:dateTime",
				0,
				1
			],
			[
				"DataInizioTrasporto",
				"xs:date",
				0,
				1
			],
			[
				"TipoResa",
				"TipoResaType",
				0,
				1
			],
			[
				"IndirizzoResa",
				"IndirizzoType",
				0,
				1
			],
			[
				"DataOraConsegna",
				"xs:dateTime",
				0,
				1
			]
		],
		attributes: []
	},
	IndirizzoType: {
		children: [
			[
				"Indirizzo",
				"String60LatinType",
				1,
				1
			],
			[
				"NumeroCivico",
				"NumeroCivicoType",
				0,
				1
			],
			[
				"CAP",
				"CAPType",
				1,
				1
			],
			[
				"Comune",
				"String60LatinType",
				1,
				1
			],
			[
				"Provincia",
				"ProvinciaType",
				0,
				1
			],
			[
				"Nazione",
				"NazioneType",
				1,
				1
			]
		],
		attributes: []
	},
	FatturaPrincipaleType: {
		children: [[
			"NumeroFatturaPrincipale",
			"String20Type",
			1,
			1
		], [
			"DataFatturaPrincipale",
			"xs:date",
			1,
			1
		]],
		attributes: []
	},
	CedentePrestatoreType: {
		children: [
			[
				"DatiAnagrafici",
				"DatiAnagraficiCedenteType",
				1,
				1
			],
			[
				"Sede",
				"IndirizzoType",
				1,
				1
			],
			[
				"StabileOrganizzazione",
				"IndirizzoType",
				0,
				1
			],
			[
				"IscrizioneREA",
				"IscrizioneREAType",
				0,
				1
			],
			[
				"Contatti",
				"ContattiType",
				0,
				1
			],
			[
				"RiferimentoAmministrazione",
				"String20Type",
				0,
				1
			]
		],
		attributes: []
	},
	DatiAnagraficiCedenteType: {
		children: [
			[
				"IdFiscaleIVA",
				"IdFiscaleType",
				1,
				1
			],
			[
				"CodiceFiscale",
				"CodiceFiscaleType",
				0,
				1
			],
			[
				"Anagrafica",
				"AnagraficaType",
				1,
				1
			],
			[
				"AlboProfessionale",
				"String60LatinType",
				0,
				1
			],
			[
				"ProvinciaAlbo",
				"ProvinciaType",
				0,
				1
			],
			[
				"NumeroIscrizioneAlbo",
				"String60Type",
				0,
				1
			],
			[
				"DataIscrizioneAlbo",
				"xs:date",
				0,
				1
			],
			[
				"RegimeFiscale",
				"RegimeFiscaleType",
				1,
				1
			]
		],
		attributes: []
	},
	AnagraficaType: {
		children: [
			{ choice: [[[
				"Denominazione",
				"String80LatinType",
				1,
				1
			]], [[
				"Nome",
				"String60LatinType",
				1,
				1
			], [
				"Cognome",
				"String60LatinType",
				1,
				1
			]]] },
			[
				"Titolo",
				"TitoloType",
				0,
				1
			],
			[
				"CodEORI",
				"CodEORIType",
				0,
				1
			]
		],
		attributes: []
	},
	DatiAnagraficiVettoreType: {
		children: [
			[
				"IdFiscaleIVA",
				"IdFiscaleType",
				1,
				1
			],
			[
				"CodiceFiscale",
				"CodiceFiscaleType",
				0,
				1
			],
			[
				"Anagrafica",
				"AnagraficaType",
				1,
				1
			],
			[
				"NumeroLicenzaGuida",
				"String20Type",
				0,
				1
			]
		],
		attributes: []
	},
	IscrizioneREAType: {
		children: [
			[
				"Ufficio",
				"ProvinciaType",
				1,
				1
			],
			[
				"NumeroREA",
				"String20Type",
				1,
				1
			],
			[
				"CapitaleSociale",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"SocioUnico",
				"SocioUnicoType",
				0,
				1
			],
			[
				"StatoLiquidazione",
				"StatoLiquidazioneType",
				1,
				1
			]
		],
		attributes: []
	},
	ContattiType: {
		children: [
			[
				"Telefono",
				"TelFaxType",
				0,
				1
			],
			[
				"Fax",
				"TelFaxType",
				0,
				1
			],
			[
				"Email",
				"EmailContattiType",
				0,
				1
			]
		],
		attributes: []
	},
	RappresentanteFiscaleType: {
		children: [[
			"DatiAnagrafici",
			"DatiAnagraficiRappresentanteType",
			1,
			1
		]],
		attributes: []
	},
	DatiAnagraficiRappresentanteType: {
		children: [
			[
				"IdFiscaleIVA",
				"IdFiscaleType",
				1,
				1
			],
			[
				"CodiceFiscale",
				"CodiceFiscaleType",
				0,
				1
			],
			[
				"Anagrafica",
				"AnagraficaType",
				1,
				1
			]
		],
		attributes: []
	},
	CessionarioCommittenteType: {
		children: [
			[
				"DatiAnagrafici",
				"DatiAnagraficiCessionarioType",
				1,
				1
			],
			[
				"Sede",
				"IndirizzoType",
				1,
				1
			],
			[
				"StabileOrganizzazione",
				"IndirizzoType",
				0,
				1
			],
			[
				"RappresentanteFiscale",
				"RappresentanteFiscaleCessionarioType",
				0,
				1
			]
		],
		attributes: []
	},
	RappresentanteFiscaleCessionarioType: {
		children: [[
			"IdFiscaleIVA",
			"IdFiscaleType",
			1,
			1
		], { choice: [[[
			"Denominazione",
			"String80LatinType",
			1,
			1
		]], [[
			"Nome",
			"String60LatinType",
			1,
			1
		], [
			"Cognome",
			"String60LatinType",
			1,
			1
		]]] }],
		attributes: []
	},
	DatiAnagraficiCessionarioType: {
		children: [
			[
				"IdFiscaleIVA",
				"IdFiscaleType",
				0,
				1
			],
			[
				"CodiceFiscale",
				"CodiceFiscaleType",
				0,
				1
			],
			[
				"Anagrafica",
				"AnagraficaType",
				1,
				1
			]
		],
		attributes: []
	},
	DatiBeniServiziType: {
		children: [[
			"DettaglioLinee",
			"DettaglioLineeType",
			1,
			-1
		], [
			"DatiRiepilogo",
			"DatiRiepilogoType",
			1,
			-1
		]],
		attributes: []
	},
	DatiVeicoliType: {
		children: [[
			"Data",
			"xs:date",
			1,
			1
		], [
			"TotalePercorso",
			"String15Type",
			1,
			1
		]],
		attributes: []
	},
	DatiPagamentoType: {
		children: [[
			"CondizioniPagamento",
			"CondizioniPagamentoType",
			1,
			1
		], [
			"DettaglioPagamento",
			"DettaglioPagamentoType",
			1,
			-1
		]],
		attributes: []
	},
	DettaglioPagamentoType: {
		children: [
			[
				"Beneficiario",
				"String200LatinType",
				0,
				1
			],
			[
				"ModalitaPagamento",
				"ModalitaPagamentoType",
				1,
				1
			],
			[
				"DataRiferimentoTerminiPagamento",
				"xs:date",
				0,
				1
			],
			[
				"GiorniTerminiPagamento",
				"GiorniTerminePagamentoType",
				0,
				1
			],
			[
				"DataScadenzaPagamento",
				"xs:date",
				0,
				1
			],
			[
				"ImportoPagamento",
				"Amount2DecimalType",
				1,
				1
			],
			[
				"CodUfficioPostale",
				"String20Type",
				0,
				1
			],
			[
				"CognomeQuietanzante",
				"String60LatinType",
				0,
				1
			],
			[
				"NomeQuietanzante",
				"String60LatinType",
				0,
				1
			],
			[
				"CFQuietanzante",
				"CodiceFiscalePFType",
				0,
				1
			],
			[
				"TitoloQuietanzante",
				"TitoloType",
				0,
				1
			],
			[
				"IstitutoFinanziario",
				"String80LatinType",
				0,
				1
			],
			[
				"IBAN",
				"IBANType",
				0,
				1
			],
			[
				"ABI",
				"ABIType",
				0,
				1
			],
			[
				"CAB",
				"CABType",
				0,
				1
			],
			[
				"BIC",
				"BICType",
				0,
				1
			],
			[
				"ScontoPagamentoAnticipato",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"DataLimitePagamentoAnticipato",
				"xs:date",
				0,
				1
			],
			[
				"PenalitaPagamentiRitardati",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"DataDecorrenzaPenale",
				"xs:date",
				0,
				1
			],
			[
				"CodicePagamento",
				"String60Type",
				0,
				1
			]
		],
		attributes: []
	},
	TerzoIntermediarioSoggettoEmittenteType: {
		children: [[
			"DatiAnagrafici",
			"DatiAnagraficiTerzoIntermediarioType",
			1,
			1
		]],
		attributes: []
	},
	DatiAnagraficiTerzoIntermediarioType: {
		children: [
			[
				"IdFiscaleIVA",
				"IdFiscaleType",
				0,
				1
			],
			[
				"CodiceFiscale",
				"CodiceFiscaleType",
				0,
				1
			],
			[
				"Anagrafica",
				"AnagraficaType",
				1,
				1
			]
		],
		attributes: []
	},
	AllegatiType: {
		children: [
			[
				"NomeAttachment",
				"String60LatinType",
				1,
				1
			],
			[
				"AlgoritmoCompressione",
				"String10Type",
				0,
				1
			],
			[
				"FormatoAttachment",
				"String10Type",
				0,
				1
			],
			[
				"DescrizioneAttachment",
				"String100LatinType",
				0,
				1
			],
			[
				"Attachment",
				"xs:base64Binary",
				1,
				1
			]
		],
		attributes: []
	},
	DettaglioLineeType: {
		children: [
			[
				"NumeroLinea",
				"NumeroLineaType",
				1,
				1
			],
			[
				"TipoCessionePrestazione",
				"TipoCessionePrestazioneType",
				0,
				1
			],
			[
				"CodiceArticolo",
				"CodiceArticoloType",
				0,
				-1
			],
			[
				"Descrizione",
				"String1000LatinType",
				1,
				1
			],
			[
				"Quantita",
				"QuantitaType",
				0,
				1
			],
			[
				"UnitaMisura",
				"String10Type",
				0,
				1
			],
			[
				"DataInizioPeriodo",
				"xs:date",
				0,
				1
			],
			[
				"DataFinePeriodo",
				"xs:date",
				0,
				1
			],
			[
				"PrezzoUnitario",
				"Amount8DecimalType",
				1,
				1
			],
			[
				"ScontoMaggiorazione",
				"ScontoMaggiorazioneType",
				0,
				-1
			],
			[
				"PrezzoTotale",
				"Amount8DecimalType",
				1,
				1
			],
			[
				"AliquotaIVA",
				"RateType",
				1,
				1
			],
			[
				"Ritenuta",
				"RitenutaType",
				0,
				1
			],
			[
				"Natura",
				"NaturaType",
				0,
				1
			],
			[
				"RiferimentoAmministrazione",
				"String20Type",
				0,
				1
			],
			[
				"AltriDatiGestionali",
				"AltriDatiGestionaliType",
				0,
				-1
			]
		],
		attributes: []
	},
	CodiceArticoloType: {
		children: [[
			"CodiceTipo",
			"String35Type",
			1,
			1
		], [
			"CodiceValore",
			"String35LatinExtType",
			1,
			1
		]],
		attributes: []
	},
	AltriDatiGestionaliType: {
		children: [
			[
				"TipoDato",
				"String10Type",
				1,
				1
			],
			[
				"RiferimentoTesto",
				"String60LatinType",
				0,
				1
			],
			[
				"RiferimentoNumero",
				"Amount8DecimalType",
				0,
				1
			],
			[
				"RiferimentoData",
				"xs:date",
				0,
				1
			]
		],
		attributes: []
	},
	DatiRiepilogoType: {
		children: [
			[
				"AliquotaIVA",
				"RateType",
				1,
				1
			],
			[
				"Natura",
				"NaturaType",
				0,
				1
			],
			[
				"SpeseAccessorie",
				"Amount2DecimalType",
				0,
				1
			],
			[
				"Arrotondamento",
				"Amount8DecimalType",
				0,
				1
			],
			[
				"ImponibileImporto",
				"Amount2DecimalType",
				1,
				1
			],
			[
				"Imposta",
				"Amount2DecimalType",
				1,
				1
			],
			[
				"EsigibilitaIVA",
				"EsigibilitaIVAType",
				0,
				1
			],
			[
				"RiferimentoNormativo",
				"String100LatinType",
				0,
				1
			]
		],
		attributes: []
	}
};

// src/lexical.ts
/** Characters that cannot appear in an XML 1.0 document, even escaped. */
const INVALID_XML_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/;
const DATE = /^(\d{4})-(\d{2})-(\d{2})(Z|[+-]\d{2}:\d{2})?$/;
const DATE_TIME = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(\.\d+)?(Z|[+-]\d{2}:\d{2})?$/;
const BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
/** The schema definition of a named simple type, or of a built-in `xs:` type. */
function simpleDef(type) {
	if (type.startsWith("xs:")) return { base: type.slice(3) };
	return SIMPLE_TYPES[type];
}
/**
* Removes the zeros at the end of a plain decimal, and the point if nothing is left after
* it. Text in exponent form is returned as is, because its zeros are part of the exponent.
*/
function stripTrailingZeros(text) {
	if (!text.includes(".") || /e/i.test(text)) return text;
	let end = text.length;
	while (end > 0 && text.charAt(end - 1) === "0") end -= 1;
	if (text.charAt(end - 1) === ".") end -= 1;
	return text.slice(0, end);
}
/**
* Turns a JavaScript value into the text that will appear in the XML, or `undefined` when
* the value cannot be a scalar. A number gets the decimals the schema requires, so `10`
* becomes `10.00` for an amount and `22` becomes `22.00` for a rate. A string is kept as is.
*/
function toLexical(type, value) {
	let text;
	if (typeof value === "string") text = value;
	else if (typeof value === "number") {
		if (!Number.isFinite(value)) return void 0;
		text = Number.isInteger(value) ? value.toFixed(0) : String(value);
		if (/e/i.test(text)) text = stripTrailingZeros(value.toFixed(12));
	} else return void 0;
	const def = simpleDef(type);
	if (typeof value === "number" && def?.decimals && /^-?\d+(\.\d+)?$/.test(text)) {
		const [whole = "", fraction = ""] = text.split(".");
		const missing = def.decimals[0] - fraction.length;
		if (missing > 0) text = `${whole}.${fraction}${"0".repeat(missing)}`;
	}
	return text;
}
function normalize(def, text) {
	if (def.base === "token") return text.replace(/[\t\n\r]/g, " ").replace(/ +/g, " ").trim();
	if (def.base === "normalizedString") return text.replace(/[\t\n\r]/g, " ");
	if (def.base === "string") return text;
	return text.replace(/[\t\n\r]/g, " ").replace(/ +/g, " ").trim();
}
function isRealDate(year, month, day) {
	const date = new Date(Date.UTC(year, month - 1, day));
	return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}
/**
* Checks a lexical value against a simple type, the way an XSD validator would. Returns a
* message describing the first violation, or `undefined` when the value is valid.
*/
function checkSimple(type, rawText, version) {
	const def = simpleDef(type);
	if (!def) return `unknown type ${type}`;
	if (INVALID_XML_CHARS.test(rawText)) return "contains characters that XML cannot represent";
	const text = normalize(def, rawText);
	switch (def.base) {
		case "date": {
			const m = DATE.exec(text);
			if (!m || !isRealDate(Number(m[1]), Number(m[2]), Number(m[3]))) return "not a valid date (expected YYYY-MM-DD)";
			if (typeof def.minInclusive === "string" && text.slice(0, 10) < def.minInclusive) return `date must not be earlier than ${def.minInclusive}`;
			return;
		}
		case "dateTime": {
			const m = DATE_TIME.exec(text);
			if (!m || !isRealDate(Number(m[1]), Number(m[2]), Number(m[3])) || Number(m[4]) > 23 || Number(m[5]) > 59 || Number(m[6]) > 59) return "not a valid date and time (expected YYYY-MM-DDThh:mm:ss)";
			return;
		}
		case "base64Binary": {
			const compact = text.replace(/\s+/g, "");
			return BASE64.test(compact) && compact.length % 4 === 0 ? void 0 : "not valid base64";
		}
		case "integer": {
			if (!/^[+-]?\d+$/.test(text)) return "not an integer";
			const n = Number(text);
			if (typeof def.minInclusive === "number" && n < def.minInclusive) return `must be at least ${String(def.minInclusive)}`;
			if (typeof def.maxInclusive === "number" && n > def.maxInclusive) return `must be at most ${String(def.maxInclusive)}`;
			return;
		}
		case "decimal":
			if (def.pattern && !new RegExp(`^(?:${def.pattern})$`).test(text)) return def.decimals ? `must have ${decimalsLabel(def.decimals)} decimals, a '.' separator and no more than the digits allowed` : "does not match the required format";
			if (!/^[+-]?\d+(\.\d+)?$/.test(text)) return "not a decimal number";
			if (typeof def.maxInclusive === "number" && Number(text) > def.maxInclusive) return `must be at most ${String(def.maxInclusive)}`;
			return;
		default: return checkString(def, text, version);
	}
}
function decimalsLabel([min, max]) {
	return min === max ? String(min) : `${String(min)} to ${String(max)}`;
}
function checkString(def, text, version) {
	const length = [...text].length;
	if (def.length !== void 0 && length !== def.length) return `must be exactly ${String(def.length)} characters long`;
	if (def.minLength !== void 0 && length < def.minLength) return `must be at least ${String(def.minLength)} characters long`;
	if (def.maxLength !== void 0 && length > def.maxLength) return `must be at most ${String(def.maxLength)} characters long`;
	if (def.pattern && !new RegExp(`^(?:${def.pattern})$`).test(text)) return "does not match the required format";
	if (def.enum) {
		const entry = def.enum.find((candidate) => candidate[0] === text);
		if (!entry) return `must be one of ${def.enum.map((candidate) => candidate[0]).join(", ")}`;
		if (entry[1] !== void 0 && version < entry[1]) return `${text} exists only from schema version ${entry[1]}`;
	}
}

// src/xml.ts
/** The XML namespace of the FatturaPA schema. */
const FATTURAPA_NAMESPACE = "http://ivaservizi.agenziaentrate.gov.it/docs/xsd/fatture/v1.2";
const SCHEMA_LOCATION = "http://www.fatturapa.gov.it/export/fatturazione/sdi/fatturapa/v1.2/Schema_del_file_xml_FatturaPA_versione_1.2.xsd";
const ESCAPES = {
	"&": "&amp;",
	"<": "&lt;",
	">": "&gt;",
	"\"": "&quot;",
	"'": "&apos;"
};
function escapeXml(text) {
	return text.replace(/[&<>"']/g, (char) => ESCAPES[char] ?? char);
}
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isChoice$2(child) {
	return "choice" in child;
}
/**
* Converts an invoice object into the FatturaPA XML.
*
* Elements are written in the order the schema requires, whatever the order of the keys.
* This function does not validate: use `generateXml` to check the invoice first.
*/
function toXml(invoice, options = {}) {
	const indent = options.indent ?? 2;
	const out = [];
	const newline = indent > 0 ? "\n" : "";
	const pad = (depth) => " ".repeat(indent * depth);
	const element = (type, name, value, depth) => {
		if (type in COMPLEX_TYPES) {
			const record = isRecord$1(value) ? value : {};
			const open = out.length;
			children(type, record, depth + 1);
			if (out.length === open) out.push(`${pad(depth)}<${name}></${name}>${newline}`);
			else {
				out.splice(open, 0, `${pad(depth)}<${name}>${newline}`);
				out.push(`${pad(depth)}</${name}>${newline}`);
			}
			return;
		}
		const text = toLexical(type, value) ?? "";
		out.push(`${pad(depth)}<${name}>${escapeXml(text)}</${name}>${newline}`);
	};
	const listed = (el, record, depth) => {
		const [name, type] = el;
		const value = record[name];
		if (value === void 0) return;
		for (const item of Array.isArray(value) ? value : [value]) element(type, name, item, depth);
	};
	const children = (type, record, depth) => {
		const def = COMPLEX_TYPES[type];
		if (!def) return;
		for (const child of def.children) {
			if (!isChoice$2(child)) {
				listed(child, record, depth);
				continue;
			}
			const option = child.choice.find((candidate) => candidate.some(([name]) => record[name] !== void 0)) ?? [];
			for (const el of option) listed(el, record, depth);
		}
	};
	const root = isRecord$1(invoice) ? invoice : {};
	const header = isRecord$1(root["FatturaElettronicaHeader"]) ? root["FatturaElettronicaHeader"] : {};
	const transmission = isRecord$1(header["DatiTrasmissione"]) ? header["DatiTrasmissione"] : {};
	const declared = root["versione"] ?? transmission["FormatoTrasmissione"];
	const versione = typeof declared === "string" ? declared : "";
	const emitter = root["SistemaEmittente"];
	const attributes = [
		`versione="${escapeXml(versione)}"`,
		...typeof emitter === "string" ? [`SistemaEmittente="${escapeXml(emitter)}"`] : [],
		"xmlns:ds=\"http://www.w3.org/2000/09/xmldsig#\"",
		`xmlns:p="${FATTURAPA_NAMESPACE}"`,
		"xmlns:xsi=\"http://www.w3.org/2001/XMLSchema-instance\"",
		`xsi:schemaLocation="${FATTURAPA_NAMESPACE} ${SCHEMA_LOCATION}"`
	];
	if (options.declaration !== false) out.push(`<?xml version="1.0" encoding="UTF-8"?>${newline}`);
	out.push(`<p:${ROOT_ELEMENT} ${attributes.join(" ")}>${newline}`);
	children(ROOT_TYPE, root, 1);
	out.push(`</p:${ROOT_ELEMENT}>${newline}`);
	return out.join("");
}

// src/validate-schema.ts
const MAX_ISSUES = 50;
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function isChoice$1(child) {
	return "choice" in child;
}
/**
* Validates an invoice object against the official XSD, offline.
*
* The result is the same as validating the generated XML with the Agenzia delle Entrate
* schema, which is what the SdI does first. Like the SdI, it stops reporting after 50
* problems.
*/
function validateSchema(invoice, version) {
	const issues = [];
	const add = (path, message) => {
		if (issues.length < MAX_ISSUES) issues.push({
			code: "00200",
			path,
			message
		});
	};
	const walk = (typeName, value, path) => {
		const def = COMPLEX_TYPES[typeName];
		if (!def) return;
		if (!isRecord(value)) {
			add(path, "expected an object");
			return;
		}
		checkComplex(def, value, path);
	};
	const checkElement = (element, parent, path) => {
		const [name, type, min, max] = element;
		const here = path === "" ? name : `${path}.${name}`;
		const raw = parent[name];
		if (raw === void 0) {
			if (min > 0) add(here, "is required");
			return;
		}
		const items = Array.isArray(raw) ? raw : [raw];
		if (max !== 1 && !Array.isArray(raw)) {
			add(here, "must be a list");
			return;
		}
		if (items.length < min) add(here, `needs at least ${String(min)} occurrence(s)`);
		if (max !== -1 && items.length > max) add(here, `allows at most ${String(max)} occurrence(s)`);
		items.forEach((item, index) => {
			const itemPath = max === 1 ? here : `${here}[${String(index)}]`;
			if (type in COMPLEX_TYPES) {
				walk(type, item, itemPath);
				return;
			}
			const lexical = toLexical(type, item);
			if (lexical === void 0) {
				add(itemPath, "expected a text or number value");
				return;
			}
			const problem = checkSimple(type, lexical, version);
			if (problem) add(itemPath, problem);
		});
	};
	const checkComplex = (def, value, path) => {
		const known = new Set(def.attributes.map(([name]) => name));
		for (const [name, use, type] of def.attributes) {
			const attr = value[name];
			const here = path === "" ? name : `${path}.${name}`;
			if (attr === void 0) {
				if (use === "required") add(here, "is required");
			} else if (typeof attr !== "string") add(here, "expected a text value");
			else {
				const problem = checkSimple(type, attr, version);
				if (problem) add(here, problem);
			}
		}
		for (const child of def.children) if (isChoice$1(child)) {
			const present = child.choice.map((option) => option.filter(([name]) => value[name] !== void 0));
			const complete = child.choice.filter((option, index) => option.length === present[index]?.length);
			const used = present.filter((option) => option.length > 0).length;
			const labels = child.choice.map((option) => option.map(([name]) => name).join(" + "));
			for (const option of child.choice) for (const [name] of option) known.add(name);
			if (used !== 1 || complete.length !== 1) add(path, `exactly one of these must be given: ${labels.join(" or ")}`);
			else for (const element of complete[0] ?? []) checkElement(element, value, path);
		} else {
			known.add(child[0]);
			checkElement(child, value, path);
		}
		for (const key of Object.keys(value)) if (!known.has(key)) add(path === "" ? key : `${path}.${key}`, "is not part of the schema");
	};
	walk(ROOT_TYPE, invoice, "");
	return issues;
}

// src/parse-xml.ts
var XmlSyntaxError = class extends Error {};
const NAME_START = /[A-Za-z_:\u00C0-\uFFFF]/;
const NAME_CHAR = /[\w:.\-\u00B7\u00C0-\uFFFF]/;
const WHITESPACE = /[ \t\r\n]/;
const PREDEFINED = {
	lt: "<",
	gt: ">",
	amp: "&",
	quot: "\"",
	apos: "'"
};
function isChoice(child) {
	return "choice" in child;
}
function isXmlChar(code) {
	return code === 9 || code === 10 || code === 13 || code >= 32 && code <= 55295 || code >= 57344 && code <= 65533 || code >= 65536 && code <= 1114111;
}
/** Removes a namespace prefix: `p:Numero` becomes `Numero`. */
function localName(name) {
	const colon = name.indexOf(":");
	return colon === -1 ? name : name.slice(colon + 1);
}
function decodeEntities(text) {
	if (!text.includes("&")) return text;
	return text.replaceAll(/&(#x[0-9A-Fa-f]+|#[0-9]+|[A-Za-z][A-Za-z0-9]*);/g, (match, body) => {
		if (body.startsWith("#")) {
			const code = body.startsWith("#x") ? Number.parseInt(body.slice(2), 16) : Number.parseInt(body.slice(1), 10);
			if (!isXmlChar(code)) throw new XmlSyntaxError(`invalid character reference ${match}`);
			return String.fromCodePoint(code);
		}
		const replacement = PREDEFINED[body];
		if (replacement === void 0) throw new XmlSyntaxError(`unknown entity ${match}`);
		return replacement;
	});
}
/** Reads the XML into a tree of elements. Throws {@link XmlSyntaxError} when it is not well formed. */
function readTree(source, maxDepth) {
	const text = source.startsWith("﻿") ? source.slice(1) : source;
	const stack = [];
	let root;
	let pos = 0;
	const fail = (message) => {
		const before = text.slice(0, pos);
		const line = before.split("\n").length;
		const column = pos - before.lastIndexOf("\n");
		throw new XmlSyntaxError(`${message} (line ${String(line)}, column ${String(column)})`);
	};
	const skipSpace = () => {
		while (pos < text.length && WHITESPACE.test(text.charAt(pos))) pos += 1;
	};
	const skipPast = (end, what) => {
		const at = text.indexOf(end, pos);
		if (at === -1) return fail(`unterminated ${what}`);
		const body = text.slice(pos, at);
		pos = at + end.length;
		return body;
	};
	const readName = () => {
		const start = pos;
		if (!NAME_START.test(text.charAt(pos))) return fail("expected a name");
		while (pos < text.length && NAME_CHAR.test(text.charAt(pos))) pos += 1;
		return text.slice(start, pos);
	};
	const readAttributes = () => {
		const attributes = {};
		for (;;) {
			const hadSpace = WHITESPACE.test(text.charAt(pos));
			skipSpace();
			const next = text.charAt(pos);
			if (next === ">" || next === "/" || pos >= text.length) return attributes;
			if (!hadSpace) fail("expected a space between attributes");
			const name = readName();
			skipSpace();
			if (text.charAt(pos) !== "=") fail(`attribute ${name} has no value`);
			pos += 1;
			skipSpace();
			const quote = text.charAt(pos);
			if (quote !== "\"" && quote !== "'") fail(`the value of ${name} must be quoted`);
			pos += 1;
			const raw = skipPast(quote, `value of ${name}`);
			if (raw.includes("<")) fail(`the value of ${name} contains '<'`);
			if (name in attributes) fail(`attribute ${name} is repeated`);
			attributes[name] = decodeEntities(raw.replaceAll(/[\t\n\r]/g, " "));
		}
	};
	const addText = (value) => {
		const top = stack[stack.length - 1];
		if (top) top.text += value;
		else if (value.trim() !== "") fail("text outside the root element");
	};
	while (pos < text.length) if (text.charAt(pos) !== "<") {
		const end = text.indexOf("<", pos);
		const stop = end === -1 ? text.length : end;
		const chunk = text.slice(pos, stop);
		if (chunk.includes("]]>")) fail("']]>' is not allowed in text");
		addText(decodeEntities(chunk));
		pos = stop;
	} else if (text.startsWith("<!--", pos)) {
		pos += 4;
		skipPast("-->", "comment");
	} else if (text.startsWith("<![CDATA[", pos)) {
		pos += 9;
		if (stack.length === 0) fail("CDATA outside the root element");
		addText(skipPast("]]>", "CDATA section"));
	} else if (text.startsWith("<?", pos)) {
		pos += 2;
		skipPast("?>", "processing instruction");
	} else if (text.startsWith("<!", pos)) fail("DOCTYPE and entity declarations are not accepted");
	else if (text.startsWith("</", pos)) {
		pos += 2;
		const name = readName();
		skipSpace();
		if (text.charAt(pos) !== ">") fail("expected >");
		pos += 1;
		const open = stack.pop();
		if (open?.name !== name) fail(`</${name}> does not close ${open ? open.name : "anything"}`);
	} else {
		pos += 1;
		const name = readName();
		const attributes = readAttributes();
		const selfClosing = text.charAt(pos) === "/";
		if (selfClosing) pos += 1;
		if (text.charAt(pos) !== ">") fail("expected >");
		pos += 1;
		const node = {
			name,
			attributes,
			children: [],
			text: ""
		};
		const parent = stack[stack.length - 1];
		if (parent) parent.children.push(node);
		else if (root) fail("more than one root element");
		else root = node;
		if (!selfClosing) {
			stack.push(node);
			if (stack.length > maxDepth) fail(`more than ${String(maxDepth)} levels of elements`);
		}
	}
	if (stack.length > 0) fail(`${stack[stack.length - 1]?.name ?? "element"} is not closed`);
	return root ?? fail("no root element");
}
/**
* Reads a FatturaPA XML invoice into the typed object the rest of the library uses.
*
* It is the inverse of {@link toXml}: the result can be given to `validateInvoice`,
* `summarize` or `toXml`. Any namespace prefix is accepted (`p:`, `ns3:` or none), as are
* comments, CDATA and character references. Elements are matched to the official schema,
* so a repeatable element is always a list. Values stay as the text found in the file, so
* nothing is rounded or reformatted. The file is **not validated**: call `validateInvoice`
* on the result.
*
* It refuses a file with a DOCTYPE (no external entities are ever read), with more than
* `maxDepth` nested levels, or whose root is not `FatturaElettronica`. A signed `.p7m` file
* must be unwrapped first. Elements the schema does not know, and the `ds:Signature` block,
* are left out; unknown ones are reported in `warnings`.
*
* @example
* ```ts
* const read = parseXml(xmlText);
* if (read.ok) {
*   const result = validateInvoice(read.invoice);
*   console.log(read.invoice.FatturaElettronicaBody[0]?.DatiGenerali, result.valid);
* }
* ```
*/
function parseXml(xml, options = {}) {
	let tree;
	try {
		tree = readTree(xml, options.maxDepth ?? 64);
	} catch (error) {
		if (!(error instanceof XmlSyntaxError)) throw error;
		return {
			ok: false,
			errors: [{
				code: "XML",
				path: "",
				message: error.message
			}]
		};
	}
	if (localName(tree.name) !== "FatturaElettronica") return {
		ok: false,
		errors: [{
			code: "XML",
			path: "",
			message: `the root element must be ${ROOT_ELEMENT}`
		}]
	};
	const warnings = [];
	const warn = (path, message) => {
		warnings.push({
			code: "XML",
			path,
			message
		});
	};
	const known = (typeName) => {
		const map = /* @__PURE__ */ new Map();
		for (const child of COMPLEX_TYPES[typeName]?.children ?? []) if (isChoice(child)) for (const option of child.choice) for (const el of option) map.set(el[0], el);
		else map.set(child[0], child);
		return map;
	};
	const convert = (typeName, node, path) => {
		const out = {};
		const elements = known(typeName);
		if (node.text.trim() !== "") warn(path, "text between elements was ignored");
		const counts = /* @__PURE__ */ new Map();
		for (const child of node.children) {
			const name = localName(child.name);
			const here = path === "" ? name : `${path}.${name}`;
			const def = elements.get(name);
			if (!def) {
				if (name !== "Signature") warn(here, "is not part of the schema and was ignored");
				continue;
			}
			const [, type, , max] = def;
			const seen = counts.get(name) ?? 0;
			counts.set(name, seen + 1);
			const itemPath = max === 1 ? here : `${here}[${String(seen)}]`;
			if (max === 1 && seen > 0) {
				warn(here, "appears more than once; only the first was kept");
				continue;
			}
			let value;
			if (type in COMPLEX_TYPES) value = convert(type, child, itemPath);
			else {
				if (child.children.length > 0) warn(itemPath, "has elements inside a plain value; they were ignored");
				value = child.text;
			}
			if (max === 1) out[name] = value;
			else {
				const list = out[name];
				if (Array.isArray(list)) list.push(value);
				else out[name] = [value];
			}
		}
		for (const [name] of COMPLEX_TYPES[typeName]?.attributes ?? []) {
			const attribute = Object.hasOwn(node.attributes, name) ? node.attributes[name] : void 0;
			if (attribute !== void 0) out[name] = attribute;
		}
		return out;
	};
	return {
		ok: true,
		invoice: convert(ROOT_TYPE, tree, ""),
		warnings
	};
}

// src/index.ts
/**
* Checks an invoice the way the SdI would, without sending it.
*
* First the structure and every value against the official schema (code `00200`). Only if
* that passes, the business rules on the content (codes `00300` to `00476`). This is the
* same order the SdI uses, which stops at the first failing stage.
*/
function validateInvoice(invoice, options = {}) {
	const version = options.schemaVersion ?? "1.2.3";
	const schemaIssues = validateSchema(invoice, version);
	if (schemaIssues.length > 0) return {
		valid: false,
		errors: schemaIssues
	};
	const errors = checkSdiRules(invoice, options);
	return errors.length > 0 ? {
		valid: false,
		errors
	} : {
		valid: true,
		errors: []
	};
}
/**
* Validates an invoice and, if it is valid, returns the XML ready to send to the SdI.
* An invalid invoice returns the list of problems and no XML.
*/
function generateXml(invoice, options = {}) {
	const result = validateInvoice(invoice, options);
	if (!result.valid) return result;
	return {
		valid: true,
		xml: toXml(invoice, options),
		errors: []
	};
}
/**
* The file name the SdI expects: country code and fiscal code of the sender, an underscore
* and a progressive of up to 5 letters or digits, as in `IT01234567890_00001.xml`.
*/
function fileName(idPaese, idCodice, progressivo) {
	if (!/^[A-Za-z0-9]{1,5}$/.test(progressivo)) throw new RangeError("The progressive must be 1 to 5 letters or digits.");
	return `${idPaese}${idCodice}_${progressivo}.xml`;
}

export { FATTURAPA_NAMESPACE, amount, checkSdiRules, completeInvoice, fileName, generateXml, isValidCodiceFiscale, isValidItalianVat, lineTotal, parseXml, summarize, summaryTotal, toXml, unitPriceAfterAdjustments, validateInvoice, validateSchema, vatAmount };
//# sourceMappingURL=index.js.map