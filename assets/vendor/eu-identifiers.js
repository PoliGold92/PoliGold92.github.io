/* @poligold/eu-identifiers@0.1.1 · MIT · vendored from the npm registry by scripts/sync.mjs */
// src/checksum.ts
/** Numeric value of the digit at `index`, or `NaN` when it is not a digit. */
function digitAt(value, index) {
	return value.charCodeAt(index) - 48;
}
/** Sum of each digit multiplied by the weight in the same position. */
function weightedSum(value, weights) {
	let sum = 0;
	for (const [index, weight] of weights.entries()) sum += digitAt(value, index) * weight;
	return sum;
}
/** Sum of the decimal digits of a non-negative integer. */
function digitSum(value) {
	let sum = 0;
	for (let rest = value; rest > 0; rest = Math.floor(rest / 10)) sum += rest % 10;
	return sum;
}
/** Luhn check over a string of digits. */
function luhn(value) {
	let sum = 0;
	let double = false;
	for (let index = value.length - 1; index >= 0; index--) {
		const digit = digitAt(value, index);
		if (Number.isNaN(digit)) return false;
		sum += double ? digitSum(digit * 2) : digit;
		double = !double;
	}
	return sum % 10 === 0;
}
/** ISO 7064 MOD 11,10: returns the check digit to append to `value`. */
function iso7064Mod1110(value) {
	let product = 10;
	for (let index = 0; index < value.length; index++) {
		let sum = (digitAt(value, index) + product) % 10;
		if (sum === 0) sum = 10;
		product = sum * 2 % 11;
	}
	return (11 - product) % 10;
}
/** Remainder of a long digit string divided by `divisor`, without overflowing. */
function modLong(digits, divisor) {
	let rest = 0;
	for (let index = 0; index < digits.length; index++) rest = (rest * 10 + digitAt(digits, index)) % divisor;
	return rest;
}
/** Whether `year`, `month`, `day` form a real calendar date. */
function isRealDate(year, month, day) {
	const date = new Date(Date.UTC(year, month - 1, day));
	return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

// src/vat-countries.ts
const ES_LETTERS = "TRWAGMYFPDXBNJZSQVHLCKE";
const IE_LETTERS = "WABCDEFGHIJKLMNOPQRSTUV";
const FR_SYMBOLS = "0123456789ABCDEFGHJKLMNPQRSTUVWXYZ";
/** Real-date test for a Bulgarian EGN: month +20 means 1800s, +40 means 2000s. */
function birthDate(yearTwoDigits, monthField, day) {
	let century = 1900;
	let month = monthField;
	if (month > 40) {
		century = 2e3;
		month -= 40;
	} else if (month > 20) {
		century = 1800;
		month -= 20;
	}
	return isRealDate(century + yearTwoDigits, month, day);
}
function mod11Check(sum) {
	const rest = sum % 11;
	return rest === 0 ? 0 : 11 - rest;
}
const bulgaria = (v) => {
	if (v.length === 9) {
		const first = weightedSum(v, [
			1,
			2,
			3,
			4,
			5,
			6,
			7,
			8
		]) % 11;
		const sum = first === 10 ? weightedSum(v, [
			3,
			4,
			5,
			6,
			7,
			8,
			9,
			10
		]) % 11 : first;
		return (sum === 10 ? 0 : sum) === digitAt(v, 8);
	}
	const last = digitAt(v, 9);
	const egn = weightedSum(v, [
		2,
		4,
		8,
		5,
		10,
		9,
		7,
		3,
		6
	]) % 11;
	const month = Number(v.slice(2, 4));
	if ((egn === 10 ? 0 : egn) === last && birthDate(Number(v.slice(0, 2)), month, Number(v.slice(4, 6)))) return true;
	if (weightedSum(v, [
		21,
		19,
		17,
		13,
		11,
		9,
		7,
		3,
		1
	]) % 10 === last) return true;
	const other = 11 - weightedSum(v, [
		4,
		3,
		2,
		7,
		6,
		5,
		4,
		3,
		2
	]) % 11;
	return other !== 10 && (other === 11 ? 0 : other) === last;
};
const cyprus = (v) => {
	if (v.startsWith("12")) return false;
	const odd = [
		1,
		0,
		5,
		7,
		9,
		13,
		15,
		17,
		19,
		21
	];
	let sum = 0;
	for (let index = 0; index < 8; index++) {
		const digit = digitAt(v, index);
		sum += index % 2 === 0 ? odd[digit] ?? 0 : digit;
	}
	return String.fromCharCode(65 + sum % 26) === v.charAt(8);
};
/** Month fields of a Czech birth number: 1-12, plus 20, 50 or 70 for the extended and female forms. */
const CZ_MONTH_OFFSETS = [
	90,
	70,
	50,
	40,
	20,
	0
];
function czBirthDate(year, monthField, day) {
	if (monthField === 50) return false;
	for (const offset of CZ_MONTH_OFFSETS) {
		const month = monthField - offset;
		if (month >= 1 && month <= 12) return isRealDate(year, month, day);
	}
	return false;
}
const czechRepublic = (v) => {
	if (v.length === 8) {
		if (v.startsWith("9")) return false;
		const rest = weightedSum(v, [
			8,
			7,
			6,
			5,
			4,
			3,
			2
		]) % 11;
		return (rest === 0 ? 1 : rest === 1 ? 0 : 11 - rest) === digitAt(v, 7);
	}
	if (v.length === 9 && v.startsWith("6")) return (weightedSum(v.slice(1), [
		8,
		7,
		6,
		5,
		4,
		3,
		2
	]) % 11 + 8) % 10 === digitAt(v, 8);
	const year = Number(v.slice(0, 2));
	const monthField = Number(v.slice(2, 4));
	const day = Number(v.slice(4, 6));
	if (v.length === 9) {
		if (year < 54) return czBirthDate(1900 + year, monthField, day);
		return year >= 80 && czBirthDate(1800 + year, monthField, day);
	}
	if (!czBirthDate(year < 54 ? 2e3 + year : 1900 + year, monthField, day)) return false;
	return modLong(v, 11) === 0 || modLong(v.slice(0, 9), 11) === 10 && v.endsWith("0");
};
const germany = (v) => iso7064Mod1110(v.slice(0, 8)) === digitAt(v, 8);
const spain = (v) => {
	const first = v.charAt(0);
	const last = v.charAt(8);
	if (/^\d/.test(v)) return ES_LETTERS.charAt(Number(v.slice(0, 8)) % 23) === last;
	if ("KLM".includes(first)) return ES_LETTERS.charAt(Number(v.slice(1, 8)) % 23) === last;
	if ("XYZ".includes(first)) {
		const number = String("XYZ".indexOf(first)) + v.slice(1, 8);
		return ES_LETTERS.charAt(Number(number) % 23) === last;
	}
	let sum = 0;
	for (let index = 1; index <= 7; index++) {
		const digit = digitAt(v, index);
		sum += index % 2 === 0 ? digit : digitSum(digit * 2);
	}
	const control = (10 - sum % 10) % 10;
	return last === "JABCDEFGHI".charAt(control) || last === String(control);
};
const france = (v) => {
	const key = v.slice(0, 2);
	const siren = Number(v.slice(2));
	if (!v.startsWith("000", 2) && !luhn(v.slice(2))) return false;
	if (/^\d\d$/.test(key)) return (12 + 3 * (siren % 97)) % 97 === Number(key);
	const first = FR_SYMBOLS.indexOf(key.charAt(0));
	const second = FR_SYMBOLS.indexOf(key.charAt(1));
	const total = /^\d/.test(key.charAt(0)) ? first * 24 + second - 10 : first * 34 + second - 100;
	return total % 11 === (siren + 1 + Math.floor(total / 11)) % 11;
};
const ireland = (v) => {
	let digits = v.slice(0, 7);
	let letters = v.slice(7);
	if (/^\d[A-Z+*]/.test(v)) {
		digits = `0${v.slice(2, 7)}${v.charAt(0)}`;
		letters = v.slice(7);
	}
	let sum = weightedSum(digits, [
		8,
		7,
		6,
		5,
		4,
		3,
		2
	]);
	if (letters.length === 2) {
		const second = letters.charAt(1);
		sum += IE_LETTERS.indexOf(second) * 9;
	}
	return IE_LETTERS.charAt(sum % 23) === letters.charAt(0);
};
const italy = (v) => {
	if (v.startsWith("0000000")) return false;
	const office = Number(v.slice(7, 10));
	if (!(office >= 1 && office <= 100 || office === 120 || office === 121 || office === 888 || office === 999)) return false;
	return luhn(v);
};
const lithuania = (v) => {
	const first = [
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8
	];
	const second = [
		3,
		4,
		5,
		6,
		7,
		8,
		9,
		1
	];
	if (v.length === 9) {
		if (v.charAt(7) !== "1") return false;
		let rest = weightedSum(v, first) % 11;
		if (rest === 10) rest = weightedSum(v, second) % 11;
		return (rest === 10 ? 0 : rest) === digitAt(v, 8);
	}
	if (v.charAt(10) !== "1") return false;
	let rest = weightedSum(v, [
		1,
		2,
		3,
		4,
		5,
		6,
		7,
		8,
		9,
		1,
		2
	]) % 11;
	if (rest === 10) rest = weightedSum(v, [
		3,
		4,
		5,
		6,
		7,
		8,
		9,
		1,
		2,
		3,
		4
	]) % 11;
	return (rest === 10 ? 0 : rest) === digitAt(v, 11);
};
const latvia = (v) => {
	if (Number(v.charAt(0)) > 3) return weightedSum(v, [
		9,
		1,
		4,
		8,
		3,
		10,
		2,
		5,
		7,
		6,
		1
	]) % 11 === 3;
	if (!v.startsWith("32")) {
		const century = 1800 + Number(v.charAt(6)) * 100;
		if (!isRealDate(century + Number(v.slice(4, 6)), Number(v.slice(2, 4)), Number(v.slice(0, 2)))) return false;
	}
	return (1101 - weightedSum(v, [
		1,
		6,
		3,
		7,
		9,
		10,
		5,
		8,
		4,
		2
	])) % 11 % 10 === digitAt(v, 10);
};
const netherlands = (v) => {
	const sum = weightedSum(v, [
		9,
		8,
		7,
		6,
		5,
		4,
		3,
		2
	]);
	if (sum % 11 === digitAt(v, 8) && sum % 11 !== 10) return true;
	const numeric = `2321${v.slice(0, 9)}11${v.slice(10)}`;
	return modLong(numeric, 97) === 1;
};
const romania = (v) => {
	const padded = v.padStart(10, "0");
	const check = weightedSum(padded, [
		7,
		5,
		3,
		2,
		1,
		7,
		5,
		3,
		2
	]) * 10 % 11;
	return (check === 10 ? 0 : check) === digitAt(padded, 9);
};
const slovakia = (v) => {
	if (!v.startsWith("0") && "234789".includes(v.charAt(2)) && modLong(v, 11) === 0) return true;
	const divisible = modLong(v, 11) === 0 || modLong(v.slice(0, 9), 11) === 10 && v.endsWith("0");
	const year = Number(v.slice(0, 2));
	return divisible && czBirthDate(year < 54 ? 2e3 + year : 1900 + year, Number(v.slice(2, 4)), Number(v.slice(4, 6)));
};
const unitedKingdomNorthernIreland = (v) => {
	if (v.startsWith("GD")) return Number(v.slice(2)) < 500;
	if (v.startsWith("HA")) return Number(v.slice(2)) >= 500;
	const rest = (weightedSum(v, [
		8,
		7,
		6,
		5,
		4,
		3,
		2
	]) + Number(v.slice(7, 9))) % 97;
	return rest === 0 || !v.startsWith("0") && (rest === 42 || rest === 55);
};
/** Rules per supported country. */
const VAT_RULES = {
	AT: {
		pattern: /^U\d{8}$/,
		check: (v) => {
			let sum = 0;
			for (let index = 1; index <= 7; index++) {
				const digit = digitAt(v, index);
				sum += index % 2 === 1 ? digit : digitSum(digit * 2);
			}
			return (10 - (sum + 4) % 10) % 10 === digitAt(v, 8);
		}
	},
	BE: {
		pattern: /^[01]\d{9}$/,
		check: (v) => (Number(v.slice(0, 8)) + Number(v.slice(8))) % 97 === 0,
		groups: [
			4,
			3,
			3
		]
	},
	BG: {
		pattern: /^\d{9,10}$/,
		check: bulgaria
	},
	CY: {
		pattern: /^\d{8}[A-Z]$/,
		check: cyprus
	},
	CZ: {
		pattern: /^\d{8,10}$/,
		check: czechRepublic
	},
	DE: {
		pattern: /^[1-9]\d{8}$/,
		check: germany,
		groups: [
			3,
			3,
			3
		]
	},
	DK: {
		pattern: /^[1-9]\d{7}$/,
		check: (v) => weightedSum(v, [
			2,
			7,
			6,
			5,
			4,
			3,
			2,
			1
		]) % 11 === 0,
		groups: [
			2,
			2,
			2,
			2
		]
	},
	EE: {
		pattern: /^\d{9}$/,
		check: (v) => weightedSum(v, [
			3,
			7,
			1,
			3,
			7,
			1,
			3,
			7,
			1
		]) % 10 === 0
	},
	EL: {
		pattern: /^\d{9}$/,
		check: (v) => weightedSum(v, [
			256,
			128,
			64,
			32,
			16,
			8,
			4,
			2
		]) % 11 % 10 === digitAt(v, 8),
		groups: [
			3,
			3,
			3
		]
	},
	ES: {
		pattern: /^(?:\d|[A-HJNPQRSUVW]|[KLM]|[XYZ])\d{7}[A-Z0-9]$/,
		check: spain
	},
	FI: {
		pattern: /^\d{8}$/,
		check: (v) => {
			return weightedSum(v, [
				7,
				9,
				10,
				5,
				8,
				4,
				2
			]) % 11 !== 1 && mod11Check(weightedSum(v, [
				7,
				9,
				10,
				5,
				8,
				4,
				2
			])) === digitAt(v, 7);
		}
	},
	FR: {
		pattern: /^(?:[A-HJ-NP-Z0-9]{2})\d{9}$/,
		check: france,
		groups: [
			2,
			3,
			3,
			3
		]
	},
	HR: {
		pattern: /^\d{11}$/,
		check: (v) => iso7064Mod1110(v.slice(0, 10)) === digitAt(v, 10)
	},
	HU: {
		pattern: /^\d{8}$/,
		check: (v) => weightedSum(v, [
			9,
			7,
			3,
			1,
			9,
			7,
			3,
			1
		]) % 10 === 0,
		groups: [4, 4]
	},
	IE: {
		pattern: /^(?:\d{7}[A-W][A-W]?|\d[A-Z+*]\d{5}[A-W])$/,
		check: ireland
	},
	IT: {
		pattern: /^\d{11}$/,
		check: italy,
		groups: [11]
	},
	LT: {
		pattern: /^(?:\d{9}|\d{12})$/,
		check: lithuania
	},
	LU: {
		pattern: /^\d{8}$/,
		check: (v) => Number(v.slice(0, 6)) % 89 === Number(v.slice(6)),
		groups: [4, 4]
	},
	LV: {
		pattern: /^\d{11}$/,
		check: latvia
	},
	MT: {
		pattern: /^[1-9]\d{7}$/,
		check: (v) => weightedSum(v, [
			3,
			4,
			6,
			7,
			8,
			9,
			10,
			1
		]) % 37 === 0,
		groups: [4, 4]
	},
	NL: {
		pattern: /^\d{9}B(?!00)\d{2}$/,
		check: netherlands
	},
	PL: {
		pattern: /^\d{10}$/,
		check: (v) => weightedSum(v, [
			6,
			5,
			7,
			2,
			3,
			4,
			5,
			6,
			7
		]) % 11 === digitAt(v, 9)
	},
	PT: {
		pattern: /^[1-9]\d{8}$/,
		check: (v) => {
			const check = 11 - weightedSum(v, [
				9,
				8,
				7,
				6,
				5,
				4,
				3,
				2
			]) % 11;
			return (check >= 10 ? 0 : check) === digitAt(v, 8);
		},
		groups: [
			3,
			3,
			3
		]
	},
	RO: {
		pattern: /^[1-9]\d{1,9}$/,
		check: romania
	},
	SE: {
		pattern: /^\d{10}01$/,
		check: (v) => luhn(v.slice(0, 10))
	},
	SI: {
		pattern: /^[1-9]\d{7}$/,
		check: (v) => {
			const check = 11 - weightedSum(v, [
				8,
				7,
				6,
				5,
				4,
				3,
				2
			]) % 11;
			return check !== 11 && (check === 10 ? 0 : check) === digitAt(v, 7);
		}
	},
	SK: {
		pattern: /^\d{10}$/,
		check: slovakia
	},
	XI: {
		pattern: /^(?:\d{9}|\d{12}|GD\d{3}|HA\d{3})$/,
		check: unitedKingdomNorthernIreland
	}
};

// src/eori.ts
const EORI_PATTERN = /^([A-Z]{2})([A-Z0-9]{1,15})$/;
/**
* Checks the format of an EORI number (Economic Operators Registration and
* Identification): a two-letter country code followed by up to 15 letters or digits.
*
* Italian EORI numbers made of 11 digits are built on the Partita IVA, so their check
* digit is verified too.
*
* This is a **format check only**. It cannot tell you whether the number is registered:
* ask the European Commission's EOS service for that.
*
* @example
* ```ts
* validateEori('IT12345678903').valid; // true
* validateEori('DE 1234567').valid; // true
* validateEori('1234').reason; // 'format'
* ```
*/
function validateEori(input) {
	const cleaned = input.replace(/[\s.\-/]/g, "").toUpperCase();
	if (cleaned === "") return {
		valid: false,
		reason: "empty"
	};
	const match = EORI_PATTERN.exec(cleaned);
	const country = match?.[1];
	const identifier = match?.[2];
	if (country === void 0 || identifier === void 0) return {
		valid: false,
		reason: "format"
	};
	if (country === "IT" && /^\d{11}$/.test(identifier) && !VAT_RULES.IT.check(identifier)) return {
		valid: false,
		reason: "checksum"
	};
	return {
		valid: true,
		country,
		identifier,
		eori: cleaned
	};
}

// src/italy.ts
/**
* Validates an Italian Partita IVA (the 11-digit VAT number), offline.
*
* Accepts an optional `IT` prefix and common separators.
*
* @example
* ```ts
* validatePartitaIva('IT 12345678903');
* // { valid: true, number: '12345678903', progressive: '1234567', office: '890' }
* ```
*/
function validatePartitaIva(input) {
	const cleaned = input.replace(/[\s.\-/]/g, "").toUpperCase();
	if (cleaned === "") return {
		valid: false,
		reason: "empty"
	};
	const number = cleaned.startsWith("IT") ? cleaned.slice(2) : cleaned;
	const rule = VAT_RULES.IT;
	if (!rule.pattern.test(number)) return {
		valid: false,
		reason: "format"
	};
	if (!rule.check(number)) return {
		valid: false,
		reason: "checksum"
	};
	return {
		valid: true,
		number,
		progressive: number.slice(0, 7),
		office: number.slice(7, 10)
	};
}

// src/vat.ts
const COUNTRY_ALIASES = { GR: "EL" };
/** Every country code that {@link validateVat} accepts. */
const VAT_COUNTRIES = Object.keys(VAT_RULES);
/** Type guard for {@link VatCountryCode}. */
function isVatCountry(value) {
	return Object.hasOwn(VAT_RULES, value);
}
/** Uppercases and removes spaces, dots, dashes and slashes. */
function clean(input) {
	return input.replace(/[\s.\-/]/g, "").toUpperCase();
}
function toCountry(code) {
	const aliased = COUNTRY_ALIASES[code] ?? code;
	return isVatCountry(aliased) ? aliased : void 0;
}
function fail(reason, country) {
	return country === void 0 ? {
		valid: false,
		reason
	} : {
		valid: false,
		reason,
		country
	};
}
/** Splits `value` into `groups`, joined by spaces. */
function group(value, groups) {
	if (groups === void 0) return value;
	const parts = [];
	let position = 0;
	for (const length of groups) {
		parts.push(value.slice(position, position + length));
		position += length;
	}
	return parts.join(" ");
}
/**
* Validates the format and the check digits of an EU VAT number, offline.
*
* Accepts separators and lower case. The country is read from the two-letter
* prefix (`GR` is accepted as an alias of `EL`), or taken from `options.country`
* when the input has no prefix. It does **not** ask VIES whether the company is
* registered: a number can be well-formed and still unassigned.
*
* @example
* ```ts
* validateVat('IT 12345678903');
* // { valid: true, country: 'IT', number: '12345678903', vat: 'IT12345678903', formatted: 'IT 12345678903' }
* validateVat('12345678903', { country: 'IT' }).valid; // true
* validateVat('IT12345678900'); // { valid: false, reason: 'checksum', country: 'IT' }
* ```
*/
function validateVat(input, options = {}) {
	const cleaned = clean(input);
	if (cleaned === "") return fail("empty");
	let country;
	let national;
	const prefixed = toCountry(cleaned.slice(0, 2));
	if (prefixed !== void 0) {
		country = prefixed;
		national = cleaned.slice(2);
	} else if (options.country !== void 0) {
		country = options.country;
		national = cleaned;
	} else return fail("unknown-country");
	const rule = VAT_RULES[country];
	if (!rule.pattern.test(national)) return fail("format", country);
	if (!rule.check(national)) return fail("checksum", country);
	return {
		valid: true,
		country,
		number: national,
		vat: `${country}${national}`,
		formatted: `${country} ${group(national, rule.groups)}`
	};
}
/**
* Shorthand for `validateVat(input, options).valid`.
*
* @example
* ```ts
* isValidVat('DE 136 695 976'); // true
* ```
*/
function isValidVat(input, options = {}) {
	return validateVat(input, options).valid;
}

export { VAT_COUNTRIES, isValidVat, isVatCountry, validateEori, validatePartitaIva, validateVat };
//# sourceMappingURL=index.js.map