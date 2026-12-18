/* @poligold/a11y-statement@0.3.0 · MIT · vendored from the npm registry by scripts/sync.mjs */
// src/catalog.ts
/**
* Web success criteria at level A and AA, in the order of the standard.
* EN 301 549 clause 9 restates each criterion under the number `9.<criterion>`.
* Version 4.1.1 adds six WCAG 2.2 criteria and drops 4.1.1 Parsing.
*/
const ROWS = [
	[
		"1.1.1",
		"A",
		"Non-text Content",
		"both"
	],
	[
		"1.2.1",
		"A",
		"Audio-only and Video-only (Prerecorded)",
		"both"
	],
	[
		"1.2.2",
		"A",
		"Captions (Prerecorded)",
		"both"
	],
	[
		"1.2.3",
		"A",
		"Audio Description or Media Alternative (Prerecorded)",
		"both"
	],
	[
		"1.2.4",
		"AA",
		"Captions (Live)",
		"both"
	],
	[
		"1.2.5",
		"AA",
		"Audio Description (Prerecorded)",
		"both"
	],
	[
		"1.3.1",
		"A",
		"Info and Relationships",
		"both"
	],
	[
		"1.3.2",
		"A",
		"Meaningful Sequence",
		"both"
	],
	[
		"1.3.3",
		"A",
		"Sensory Characteristics",
		"both"
	],
	[
		"1.3.4",
		"AA",
		"Orientation",
		"both"
	],
	[
		"1.3.5",
		"AA",
		"Identify Input Purpose",
		"both"
	],
	[
		"1.4.1",
		"A",
		"Use of Color",
		"both"
	],
	[
		"1.4.2",
		"A",
		"Audio Control",
		"both"
	],
	[
		"1.4.3",
		"AA",
		"Contrast (Minimum)",
		"both"
	],
	[
		"1.4.4",
		"AA",
		"Resize Text",
		"both"
	],
	[
		"1.4.5",
		"AA",
		"Images of Text",
		"both"
	],
	[
		"1.4.10",
		"AA",
		"Reflow",
		"both"
	],
	[
		"1.4.11",
		"AA",
		"Non-text Contrast",
		"both"
	],
	[
		"1.4.12",
		"AA",
		"Text Spacing",
		"both"
	],
	[
		"1.4.13",
		"AA",
		"Content on Hover or Focus",
		"both"
	],
	[
		"2.1.1",
		"A",
		"Keyboard",
		"both"
	],
	[
		"2.1.2",
		"A",
		"No Keyboard Trap",
		"both"
	],
	[
		"2.1.4",
		"A",
		"Character Key Shortcuts",
		"both"
	],
	[
		"2.2.1",
		"A",
		"Timing Adjustable",
		"both"
	],
	[
		"2.2.2",
		"A",
		"Pause, Stop, Hide",
		"both"
	],
	[
		"2.3.1",
		"A",
		"Three Flashes or Below Threshold",
		"both"
	],
	[
		"2.4.1",
		"A",
		"Bypass Blocks",
		"both"
	],
	[
		"2.4.2",
		"A",
		"Page Titled",
		"both"
	],
	[
		"2.4.3",
		"A",
		"Focus Order",
		"both"
	],
	[
		"2.4.4",
		"A",
		"Link Purpose (In Context)",
		"both"
	],
	[
		"2.4.5",
		"AA",
		"Multiple Ways",
		"both"
	],
	[
		"2.4.6",
		"AA",
		"Headings and Labels",
		"both"
	],
	[
		"2.4.7",
		"AA",
		"Focus Visible",
		"both"
	],
	[
		"2.4.11",
		"AA",
		"Focus Not Obscured (Minimum)",
		"4"
	],
	[
		"2.5.1",
		"A",
		"Pointer Gestures",
		"both"
	],
	[
		"2.5.2",
		"A",
		"Pointer Cancellation",
		"both"
	],
	[
		"2.5.3",
		"A",
		"Label in Name",
		"both"
	],
	[
		"2.5.4",
		"A",
		"Motion Actuation",
		"both"
	],
	[
		"2.5.7",
		"AA",
		"Dragging Movements",
		"4"
	],
	[
		"2.5.8",
		"AA",
		"Target Size (Minimum)",
		"4"
	],
	[
		"3.1.1",
		"A",
		"Language of Page",
		"both"
	],
	[
		"3.1.2",
		"AA",
		"Language of Parts",
		"both"
	],
	[
		"3.2.1",
		"A",
		"On Focus",
		"both"
	],
	[
		"3.2.2",
		"A",
		"On Input",
		"both"
	],
	[
		"3.2.3",
		"AA",
		"Consistent Navigation",
		"both"
	],
	[
		"3.2.4",
		"AA",
		"Consistent Identification",
		"both"
	],
	[
		"3.2.6",
		"A",
		"Consistent Help",
		"4"
	],
	[
		"3.3.1",
		"A",
		"Error Identification",
		"both"
	],
	[
		"3.3.2",
		"A",
		"Labels or Instructions",
		"both"
	],
	[
		"3.3.3",
		"AA",
		"Error Suggestion",
		"both"
	],
	[
		"3.3.4",
		"AA",
		"Error Prevention (Legal, Financial, Data)",
		"both"
	],
	[
		"3.3.7",
		"A",
		"Redundant Entry",
		"4"
	],
	[
		"3.3.8",
		"AA",
		"Accessible Authentication (Minimum)",
		"4"
	],
	[
		"4.1.1",
		"A",
		"Parsing",
		"3"
	],
	[
		"4.1.2",
		"A",
		"Name, Role, Value",
		"both"
	],
	[
		"4.1.3",
		"AA",
		"Status Messages",
		"both"
	]
];
function includes(edition, standard) {
	if (edition === "both") return true;
	return edition === (standard === "3.2.1" ? "3" : "4");
}
const cache = /* @__PURE__ */ new Map();
/**
* Returns the web clauses (EN 301 549 chapter 9) of an edition of the standard.
*
* @param standard - `'3.2.1'` (50 clauses) or `'4.1.1'` (55 clauses, WCAG 2.2).
* @returns Clauses in the order of the standard.
* @example
* ```ts
* clauseCatalog('4.1.1').length; // 55
* clauseCatalog('4.1.1').find((c) => c.criterion === '1.4.3')?.clause; // '9.1.4.3'
* ```
*/
function clauseCatalog(standard) {
	const cached = cache.get(standard);
	if (cached) return cached;
	const built = ROWS.filter((row) => includes(row[3], standard)).map(([criterion, level, title]) => ({
		clause: `9.${criterion}`,
		criterion,
		level,
		title
	}));
	cache.set(standard, built);
	return built;
}

// src/evaluate.ts
function stateOf(clause, manual) {
	if (clause.auto === "fail" || manual?.result === "fail") return "fail";
	if (manual?.result === "pass") return "pass";
	if (manual?.result === "not-applicable") return "not-applicable";
	return "unverified";
}
function hasReason(exemption) {
	return exemption.reason.trim().length > 0;
}
function pickStatus(failing, exempted, unverified, manualChecks, total, ratio) {
	if (failing > 0) return failing / total >= ratio ? "non-compliant" : "partially-compliant";
	if (exempted > 0) return "partially-compliant";
	if (unverified > 0) return manualChecks === 0 ? "unverified" : "partially-compliant";
	return "fully-compliant";
}
/**
* Combines automatic results, manual checks and exemptions into a conformance status.
*
* `fully-compliant` is returned only when every clause has a manual `pass` or `not-applicable`
* result and nothing fails. With axe-core results alone the status is at best `unverified`,
* because automatic tests cannot confirm that a criterion is met.
*
* @param clauses - Output of `mapToClauses`.
* @param options - Manual checks, exemptions and thresholds.
* @returns The status, every clause with its final state, and counts.
* @example
* ```ts
* const result = evaluate(mapToClauses(findings), {
*   manual: { '9.1.1.1': { result: 'pass', assessedOn: '2026-12-01' } },
* });
* result.status; // 'unverified' until every clause is checked
* ```
*/
function evaluate(clauses, options = {}) {
	const manualChecks = options.manual ?? {};
	const exemptions = (options.exemptions ?? []).filter(hasReason);
	const evaluated = clauses.map((clause) => {
		const manual = manualChecks[clause.clause];
		const state = stateOf(clause, manual);
		const exemption = state === "fail" ? exemptions.find((e) => e.clause === clause.clause) : void 0;
		return {
			...clause,
			state,
			...manual ? { manual } : {},
			...exemption ? { exemption } : {}
		};
	});
	const failing = evaluated.filter((c) => c.state === "fail" && !c.exemption);
	const exempted = evaluated.filter((c) => c.state === "fail" && c.exemption);
	const unverified = evaluated.filter((c) => c.state === "unverified");
	const manualCount = evaluated.filter((c) => c.manual).length;
	const status = pickStatus(failing.length, exempted.length, unverified.length, manualCount, Math.max(evaluated.length, 1), options.nonCompliantRatio ?? .5);
	return {
		standard: options.standard ?? "4.1.1",
		status,
		clauses: evaluated,
		failing,
		exempted,
		unverified,
		summary: {
			total: evaluated.length,
			pass: evaluated.filter((c) => c.state === "pass").length,
			fail: failing.length + exempted.length,
			exempted: exempted.length,
			notApplicable: evaluated.filter((c) => c.state === "not-applicable").length,
			unverified: unverified.length,
			manualChecks: manualCount
		}
	};
}

// src/map.ts
function autoResult(findings) {
	if (findings.some((finding) => finding.outcome === "violation")) return "fail";
	if (findings.some((finding) => finding.outcome === "incomplete")) return "review";
	if (findings.some((finding) => finding.outcome === "pass")) return "auto-pass";
	return "untested";
}
/**
* Links axe-core findings to the web clauses of EN 301 549.
* Every clause of the chosen edition appears in the result, even when no rule tests it.
* A clause is `auto-pass` when rules passed: automatic checks cover only part of a criterion,
* so this is never proof of conformance.
*
* @param findings - Output of `parseAxeResults`.
* @param options - Standard edition and rule overrides.
* @returns One entry per clause, in the order of the standard.
* @example
* ```ts
* const clauses = mapToClauses(findings, { standard: '4.1.1' });
* clauses.filter((c) => c.auto === 'fail').map((c) => c.clause); // ['9.1.4.3']
* ```
*/
function mapToClauses(findings, options = {}) {
	const override = options.override ?? {};
	return clauseCatalog(options.standard ?? "4.1.1").map((info) => {
		const related = findings.filter((finding) => {
			return (override[finding.ruleId] ?? finding.criteria).includes(info.criterion);
		});
		return {
			...info,
			auto: autoResult(related),
			findings: related
		};
	});
}
/**
* Returns the findings that belong to no success criterion, usually axe-core best practices.
* They are recommendations, not legal non-conformities.
*
* @param findings - Output of `parseAxeResults`.
* @param options - The same `override` given to `mapToClauses`.
* @returns Violations and incomplete results without a criterion.
* @example
* ```ts
* bestPracticeFindings(findings).map((f) => f.ruleId); // ['region']
* ```
*/
function bestPracticeFindings(findings, options = {}) {
	const override = options.override ?? {};
	return findings.filter((finding) => finding.outcome !== "pass" && (override[finding.ruleId] ?? finding.criteria).length === 0);
}

// src/result.ts
/** @internal */
function ok(value) {
	return {
		ok: true,
		value
	};
}
/** @internal */
function err(error) {
	return {
		ok: false,
		error
	};
}

// src/parse.ts
const IMPACTS = [
	"minor",
	"moderate",
	"serious",
	"critical"
];
const CRITERION_TAG = /^wcag(\d)(\d)(\d{1,2})$/;
function isRecord$1(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
/**
* Reads the WCAG success criteria from axe-core rule tags.
* `wcag143` becomes `1.4.3` and `wcag2411` becomes `2.4.11`. Level tags such as `wcag2aa` are ignored.
*
* @param tags - The `tags` array of an axe-core rule.
* @returns Unique criterion numbers in the order found.
* @example
* ```ts
* criteriaFromTags(['cat.color', 'wcag2aa', 'wcag143']); // ['1.4.3']
* ```
*/
function criteriaFromTags(tags) {
	const found = [];
	for (const tag of tags) {
		const match = CRITERION_TAG.exec(tag);
		if (match) {
			const criterion = `${match[1] ?? ""}.${match[2] ?? ""}.${match[3] ?? ""}`;
			if (!found.includes(criterion)) found.push(criterion);
		}
	}
	return found;
}
function readRule(raw, outcome) {
	if (!isRecord$1(raw) || typeof raw["id"] !== "string") return void 0;
	const tags = Array.isArray(raw["tags"]) ? raw["tags"].filter((tag) => typeof tag === "string") : [];
	const impact = typeof raw["impact"] === "string" && IMPACTS.includes(raw["impact"]) ? raw["impact"] : null;
	const nodes = Array.isArray(raw["nodes"]) ? raw["nodes"].length : 0;
	const base = {
		ruleId: raw["id"],
		impact,
		outcome,
		criteria: criteriaFromTags(tags),
		nodes
	};
	return typeof raw["helpUrl"] === "string" ? {
		...base,
		helpUrl: raw["helpUrl"]
	} : base;
}
const SECTIONS = [
	["violations", "violation"],
	["incomplete", "incomplete"],
	["passes", "pass"]
];
/**
* Reads an axe-core results object (the value returned by `axe.run`, or its JSON).
* Rules marked `inapplicable` are ignored. Rules without an `id` are skipped.
*
* @param input - Parsed axe-core results.
* @returns The findings, or a `ParseError` when the input is not an axe-core result.
* @example
* ```ts
* const parsed = parseAxeResults(await axe.run(document));
* if (parsed.ok) console.log(parsed.value.length);
* ```
*/
function parseAxeResults(input) {
	if (!isRecord$1(input)) return err({
		code: "not-an-object",
		message: "axe-core results must be an object."
	});
	const present = SECTIONS.filter(([key]) => key in input);
	if (present.length === 0) return err({
		code: "no-results",
		message: "Expected at least one of violations, incomplete or passes."
	});
	const findings = [];
	for (const [key, outcome] of present) {
		const section = input[key];
		if (!Array.isArray(section)) return err({
			code: "invalid-section",
			message: `"${key}" must be an array.`
		});
		for (const raw of section) {
			const finding = readRule(raw, outcome);
			if (finding) findings.push(finding);
		}
	}
	return ok(findings);
}

// src/escape.ts
/**
* Escapes text for use in HTML content and attribute values.
*
* @param text - Any string.
* @returns The string with `& < > " '` replaced by entities.
* @example
* ```ts
* escapeHtml('<b>"x"</b>'); // '&lt;b&gt;&quot;x&quot;&lt;/b&gt;'
* ```
*/
function escapeHtml(text) {
	return text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll("\"", "&quot;").replaceAll("'", "&#39;");
}
const SAFE_URL = /^https?:\/\//i;
/** An anchor for http(s) addresses; anything else (javascript:, data:) stays plain text. */
function link(url, label) {
	return SAFE_URL.test(url) ? `<a href="${escapeHtml(url)}">${escapeHtml(label)}</a>` : escapeHtml(label);
}

// src/html-agid.ts
const STANDARD = "appendice A della norma UNI CEI EN 301549";
const STATUS_NAME = {
	"fully-compliant": "Conforme",
	"partially-compliant": "Parzialmente conforme",
	"non-compliant": "Non conforme",
	unverified: "Non ancora verificato"
};
const STATUS_TEXT = {
	"fully-compliant": `I servizi elencati in questa dichiarazione sono pienamente conformi ai requisiti previsti dall’${STANDARD}.`,
	"partially-compliant": `I servizi elencati in questa dichiarazione sono parzialmente conformi ai requisiti previsti dall’${STANDARD} in ragione dei casi di non conformità e delle deroghe elencati di seguito.`,
	"non-compliant": `I servizi elencati in questa dichiarazione non sono conformi ai requisiti previsti dall’${STANDARD}. I casi di non conformità e le deroghe sono elencati di seguito.`,
	unverified: "Sono stati eseguiti solo test automatici, che non bastano a dichiarare la conformità. Le opzioni «conforme», «parzialmente conforme» e «non conforme» del modello AgID si possono scegliere solo dopo una valutazione."
};
function nouns(scope) {
	const site = scope.some((item) => item.kind === "website");
	const app = scope.some((item) => item.kind === "app");
	if (site && app) return {
		own: "il proprio sito web e la propria applicazione mobile",
		plain: "sito web e applicazione mobile"
	};
	return app ? {
		own: "la propria applicazione mobile",
		plain: "applicazione mobile"
	} : {
		own: "il proprio sito web",
		plain: "sito web"
	};
}
function items(rows) {
	if (rows.length === 0) return "<p>Nessuno.</p>";
	return `<ul>${rows.map((row) => {
		const alternative = row.alternative === void 0 ? "" : ` Alternativa accessibile: ${escapeHtml(row.alternative)}`;
		return `<li><strong>${escapeHtml(row.clause)}</strong> ${escapeHtml(row.title)}. ${escapeHtml(row.reason)}${alternative}</li>`;
	}).join("")}</ul>`;
}
function dated(label, date) {
	return `<p>${label} <time datetime="${escapeHtml(date)}">${escapeHtml(date)}</time>.</p>`;
}
function information(agid) {
	if (agid === void 0) return "";
	const rows = [];
	if (agid.publishedOn !== void 0) rows.push(`<li>Data di pubblicazione: <time datetime="${escapeHtml(agid.publishedOn)}">${escapeHtml(agid.publishedOn)}</time></li>`);
	if (agid.usabilityTested !== void 0) rows.push(`<li>Test di usabilità effettuati: ${agid.usabilityTested ? "sì" : "no"}</li>`);
	if (agid.cms !== void 0) rows.push(`<li>CMS utilizzato: ${escapeHtml(agid.cms)}</li>`);
	if (agid.mobileOs !== void 0 && agid.mobileOs.length > 0) {
		const names = agid.mobileOs.map((os) => os === "ios" ? "iOS" : "Android").join(", ");
		rows.push(`<li>Sistemi operativi dell’applicazione mobile: ${names}</li>`);
	}
	const site = rows.length > 0 ? `<h2>Informazioni sul sito / applicazione mobile</h2><ul>${rows.join("")}</ul>` : "";
	const structure = [];
	if (agid.employeesWithDisabilities !== void 0) structure.push(`<li>Numero di dipendenti con disabilità: ${String(agid.employeesWithDisabilities)}</li>`);
	if (agid.workstationsForEmployeesWithDisabilities !== void 0) structure.push(`<li>Numero di postazioni di lavoro per dipendenti con disabilità: ${String(agid.workstationsForEmployeesWithDisabilities)}</li>`);
	return `${site}${structure.length > 0 ? `<h2>Informazioni sulla struttura</h2><ul>${structure.join("")}</ul>` : ""}`;
}
/**
* Renders a statement in the layout of AgID's model for private operators (Allegato 1 to the
* guidelines on accessibility, law 4/2004 art. 3 para. 1-bis). The text is always Italian.
* An unverified evaluation is never presented as one of the model's three conformance options.
*
* @param statement - A built statement.
* @param asDocument - `true` returns a complete page.
* @returns An HTML string.
*/
function renderAgidHtml(statement, asDocument) {
	const { own, plain } = nouns(statement.scope);
	const na = statement.nonAccessible;
	const scope = statement.scope.map((item) => `<li>${link(item.url, item.name)}</li>`).join("");
	const unverified = statement.unverified.length === 0 ? "" : `<h3>Requisiti non ancora verificati</h3><ul>${statement.unverified.map((row) => `<li><strong>${escapeHtml(row.clause)}</strong> ${escapeHtml(row.title)}</li>`).join("")}</ul>`;
	const review = statement.lastReviewOn === void 0 ? "" : dated("La dichiarazione è stata riesaminata da ultimo il", statement.lastReviewOn);
	const fragment = `<article lang="it">
<h1>Dichiarazione di accessibilità</h1>
<p>${escapeHtml(statement.entityName)} si impegna a rendere accessibile ${own}, conformemente alla legge 9 gennaio 2004, n. 4. La presente dichiarazione di accessibilità si applica a ${plain}:</p>
<ul>${scope}</ul>
<h2>Stato di conformità</h2>
<p><strong>${STATUS_NAME[statement.status]}</strong></p>
<p>${STATUS_TEXT[statement.status]}</p>
<p>Edizione di riferimento: EN 301 549 v${escapeHtml(statement.standard)}.</p>
<h2>Contenuti non accessibili</h2>
<h3>a) Inosservanza della legge 9 gennaio 2004, n. 4</h3>
${items(na.nonCompliant)}
<h3>b) Onere sproporzionato (articolo 3-ter della legge 9 gennaio 2004, n. 4)</h3>
${items(na.disproportionateBurden)}
<h3>c) Contenuto non rientrante nell’ambito della legislazione applicabile</h3>
${items(na.outOfScope)}
${unverified}
<h2>Redazione della dichiarazione di accessibilità</h2>
${dated("La presente dichiarazione è stata redatta il", statement.preparedOn)}
<p>Le informazioni sono ricavate da: ${escapeHtml(statement.method)}</p>
${review}
<h2>Modalità di invio delle segnalazioni e recapiti del soggetto erogatore</h2>
<p>${link(statement.feedbackUrl, statement.feedbackUrl)}</p>
<p>Responsabile delle segnalazioni: <a href="mailto:${escapeHtml(statement.contactEmail)}">${escapeHtml(statement.contactEmail)}</a></p>
<h2>Modalità di invio delle segnalazioni all’AgID</h2>
<p>In caso di risposta insoddisfacente o di mancata risposta, nel termine di trenta giorni, alla notifica o alla richiesta, l’interessato può inoltrare una segnalazione utilizzando la modalità indicata nel sito istituzionale di AgID: ${link(statement.enforcement.url, statement.enforcement.name)}.</p>
${information(statement.agid)}
</article>`;
	if (!asDocument) return fragment;
	return `<!doctype html>
<html lang="it">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Dichiarazione di accessibilità - ${escapeHtml(statement.entityName)}</title>
</head>
<body>
<main>
${fragment}
</main>
</body>
</html>
`;
}

// src/i18n.ts
const STATUS_NAMES = {
	"fully-compliant": ["Fully compliant", "Pienamente conforme"],
	"partially-compliant": ["Partially compliant", "Parzialmente conforme"],
	"non-compliant": ["Not compliant", "Non conforme"],
	unverified: ["Not yet verified", "Non ancora verificato"]
};
const STATUS_TEXTS = {
	"fully-compliant": ["The services below meet every requirement.", "I servizi indicati rispettano tutti i requisiti."],
	"partially-compliant": ["The services below are partially compliant, because of the non-compliances and exceptions listed in this statement.", "I servizi indicati sono parzialmente conformi, a causa delle non conformità e delle deroghe elencate in questa dichiarazione."],
	"non-compliant": ["The services below are not compliant. The non-compliances are listed below.", "I servizi indicati non sono conformi. Le non conformità sono elencate di seguito."],
	unverified: ["Only automatic tests have been run. They cannot confirm that a requirement is met, so conformance has not been verified yet.", "Sono stati eseguiti solo test automatici. Non bastano a confermare che un requisito sia rispettato, quindi la conformità non è ancora stata verificata."]
};
/** Fixed text that is a plain string, in English and Italian. */
const TEXTS = {
	title: ["Accessibility statement", "Dichiarazione di accessibilità"],
	statusHeading: ["Conformance status", "Stato di conformità"],
	scopeHeading: ["Services covered", "Servizi interessati"],
	nonAccessibleHeading: ["Content that is not accessible", "Contenuti non accessibili"],
	nonCompliantHeading: ["Non-compliance with the requirements", "Non conformità ai requisiti"],
	burdenHeading: ["Disproportionate burden", "Onere sproporzionato"],
	outOfScopeHeading: ["Content outside the scope", "Contenuti fuori dall’ambito di applicazione"],
	unverifiedHeading: ["Requirements not yet verified", "Requisiti non ancora verificati"],
	unverifiedText: ["No automatic or manual check has confirmed these requirements yet.", "Nessuna verifica, automatica o manuale, ha ancora confermato questi requisiti."],
	none: ["None.", "Nessuno."],
	clause: ["Clause", "Clausola"],
	requirement: ["Requirement", "Requisito"],
	reason: ["Reason", "Motivo"],
	alternative: ["Accessible alternative", "Alternativa accessibile"],
	preparationHeading: ["Preparation of this statement", "Redazione della dichiarazione"],
	preparedOn: ["Prepared on", "Redatta il"],
	method: ["Method", "Metodo"],
	lastReview: ["Last reviewed on", "Ultima revisione il"],
	feedbackHeading: ["Feedback and contact", "Feedback e contatti"],
	feedbackText: ["To report an accessibility problem or ask for content that is not accessible, use the link below or write to us.", "Per segnalare un problema di accessibilità o richiedere contenuti non accessibili, usa il link seguente o scrivici."],
	contact: ["Contact", "Contatto"],
	enforcementHeading: ["Enforcement procedure", "Procedura di attuazione"],
	enforcementText: ["If the answer to your report is not satisfactory, you can contact the following body.", "Se la risposta alla segnalazione non è soddisfacente, puoi rivolgerti al seguente organismo."]
};
function pick(pair, index) {
	return pair[index];
}
function mapStatus(source, index) {
	return {
		"fully-compliant": pick(source["fully-compliant"], index),
		"partially-compliant": pick(source["partially-compliant"], index),
		"non-compliant": pick(source["non-compliant"], index),
		unverified: pick(source.unverified, index)
	};
}
function build(index) {
	return {
		...Object.fromEntries(Object.entries(TEXTS).map(([key, pair]) => [key, pick(pair, index)])),
		intro: (entity, standard) => index === 0 ? `${entity} is committed to making its digital services accessible. This statement refers to EN 301 549 v${standard}, which includes WCAG 2.2 level AA from v4.1.1.` : `${entity} si impegna a rendere accessibili i propri servizi digitali. Questa dichiarazione fa riferimento alla norma EN 301 549 v${standard}, che dalla v4.1.1 include il livello AA delle WCAG 2.2.`,
		status: mapStatus(STATUS_NAMES, index),
		statusText: mapStatus(STATUS_TEXTS, index),
		kind: index === 0 ? {
			website: "Website",
			app: "App"
		} : {
			website: "Sito web",
			app: "App"
		},
		clauseTableCaption: (heading) => heading
	};
}
const EN = build(0);
const IT = build(1);
/**
* Returns the fixed text of a statement in a language.
*
* @param locale - `'en'` or `'it'`.
* @returns The strings for that language.
* @example
* ```ts
* stringsFor('it').status['partially-compliant']; // 'Parzialmente conforme'
* ```
*/
function stringsFor(locale) {
	return locale === "it" ? IT : EN;
}

// src/html.ts
function table(heading, rows, s) {
	const withAlternative = rows.some((row) => row.alternative !== void 0);
	const head = `<tr><th scope="col">${s.clause}</th><th scope="col">${s.requirement}</th><th scope="col">${s.reason}</th>${withAlternative ? `<th scope="col">${s.alternative}</th>` : ""}</tr>`;
	const body = rows.map((row) => `<tr><th scope="row">${escapeHtml(row.clause)}</th><td>${escapeHtml(row.title)}</td><td>${escapeHtml(row.reason)}</td>${withAlternative ? `<td>${escapeHtml(row.alternative ?? "")}</td>` : ""}</tr>`).join("");
	return `<table><caption>${escapeHtml(s.clauseTableCaption(heading))}</caption><thead>${head}</thead><tbody>${body}</tbody></table>`;
}
function section(heading, rows, s) {
	return `<h3>${escapeHtml(heading)}</h3>${rows.length > 0 ? table(heading, rows, s) : `<p>${s.none}</p>`}`;
}
function unverifiedList(rows, s) {
	if (rows.length === 0) return `<p>${s.none}</p>`;
	const items = rows.map((row) => `<li><strong>${escapeHtml(row.clause)}</strong> ${escapeHtml(row.title)}</li>`).join("");
	return `<p>${s.unverifiedText}</p><ul>${items}</ul>`;
}
/**
* Renders a statement as accessible HTML: headings in order, real tables with captions and
* header cells, a language attribute, and links only for http(s) addresses.
* All text is escaped. The output is deterministic.
*
* @param statement - Output of `buildStatement` or a validated stored statement.
* @param options - Profile and whether to return a full page.
* @returns An HTML string.
* @example
* ```ts
* const html = renderHtml(statement, { document: true });
* ```
*/
function renderHtml(statement, options = {}) {
	if (options.profile === "agid") return renderAgidHtml(statement, options.document === true);
	const s = stringsFor(statement.locale);
	const scope = statement.scope.map((item) => `<li>${escapeHtml(s.kind[item.kind])}: ${link(item.url, item.name)}</li>`).join("");
	const na = statement.nonAccessible;
	const fragment = `<article lang="${statement.locale}">
<h1>${escapeHtml(s.title)}</h1>
<p>${escapeHtml(s.intro(statement.entityName, statement.standard))}</p>
<h2>${escapeHtml(s.statusHeading)}</h2>
<p><strong>${escapeHtml(s.status[statement.status])}</strong></p>
<p>${escapeHtml(s.statusText[statement.status])}</p>
<h2>${escapeHtml(s.scopeHeading)}</h2>
<ul>${scope}</ul>
<h2>${escapeHtml(s.nonAccessibleHeading)}</h2>
${section(s.nonCompliantHeading, na.nonCompliant, s)}
${section(s.burdenHeading, na.disproportionateBurden, s)}
${section(s.outOfScopeHeading, na.outOfScope, s)}
<h3>${escapeHtml(s.unverifiedHeading)}</h3>
${unverifiedList(statement.unverified, s)}
<h2>${escapeHtml(s.preparationHeading)}</h2>
<ul>
<li>${s.preparedOn}: <time datetime="${escapeHtml(statement.preparedOn)}">${escapeHtml(statement.preparedOn)}</time></li>
<li>${s.method}: ${escapeHtml(statement.method)}</li>${statement.lastReviewOn === void 0 ? "" : `\n<li>${s.lastReview}: <time datetime="${escapeHtml(statement.lastReviewOn)}">${escapeHtml(statement.lastReviewOn)}</time></li>`}
</ul>
<h2>${escapeHtml(s.feedbackHeading)}</h2>
<p>${s.feedbackText}</p>
<ul>
<li>${link(statement.feedbackUrl, statement.feedbackUrl)}</li>
<li>${s.contact}: <a href="mailto:${escapeHtml(statement.contactEmail)}">${escapeHtml(statement.contactEmail)}</a></li>
</ul>
<h2>${escapeHtml(s.enforcementHeading)}</h2>
<p>${s.enforcementText}</p>
<p>${link(statement.enforcement.url, statement.enforcement.name)}</p>
</article>`;
	if (options.document !== true) return fragment;
	return `<!doctype html>
<html lang="${statement.locale}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(s.title)} - ${escapeHtml(statement.entityName)}</title>
</head>
<body>
<main>
${fragment}
</main>
</body>
</html>
`;
}

// src/report.ts
function row(cells) {
	return `| ${cells.map((cell) => cell.replaceAll("|", "\\|").replaceAll("\n", " ")).join(" | ")} |`;
}
/**
* Renders an audit report: the status, the counts, and every non-compliance, exemption and
* unverified clause. `markdown` suits a CI job summary or a pull request; `json` is the statement
* itself, formatted.
*
* @param statement - Output of `buildStatement`.
* @param options - `format`, `'markdown'` by default.
* @returns The report as text.
* @example
* ```ts
* console.log(renderAuditReport(statement, { format: 'markdown' }));
* ```
*/
function renderAuditReport(statement, options = {}) {
	if (options.format === "json") return JSON.stringify(statement, null, 2);
	const { summary, nonAccessible } = statement;
	const lines = [
		`# Accessibility audit: ${statement.entityName}`,
		"",
		`- Status: **${statement.status}**`,
		`- Standard: EN 301 549 v${statement.standard}`,
		`- Prepared on: ${statement.preparedOn}`,
		`- Clauses: ${String(summary.total)} (pass ${String(summary.pass)}, fail ${String(summary.fail)}, not applicable ${String(summary.notApplicable)}, unverified ${String(summary.unverified)})`,
		`- Manual checks: ${String(summary.manualChecks)}`,
		""
	];
	const groups = [
		["Non-compliant", nonAccessible.nonCompliant],
		["Disproportionate burden", nonAccessible.disproportionateBurden],
		["Out of scope", nonAccessible.outOfScope]
	];
	for (const [heading, items] of groups) {
		lines.push(`## ${heading}`, "");
		if (items.length === 0) {
			lines.push("None.", "");
			continue;
		}
		lines.push(row([
			"Clause",
			"Requirement",
			"Reason"
		]), row([
			"---",
			"---",
			"---"
		]));
		for (const item of items) lines.push(row([
			item.clause,
			item.title,
			item.reason
		]));
		lines.push("");
	}
	lines.push("## Unverified", "");
	if (statement.unverified.length === 0) lines.push("None.");
	else for (const item of statement.unverified) lines.push(`- ${item.clause} ${item.title}`);
	return `${lines.join("\n")}\n`;
}

// src/statement.ts
function automaticReason(clause) {
	const rules = clause.findings.filter((finding) => finding.outcome === "violation").map((finding) => finding.ruleId);
	if (rules.length > 0) return `Automatic test failed (${rules.join(", ")}).`;
	return clause.manual?.note ?? "Manual check failed.";
}
function toItem(clause) {
	const base = {
		clause: clause.clause,
		criterion: clause.criterion,
		title: clause.title,
		reason: clause.exemption?.reason ?? automaticReason(clause)
	};
	return clause.exemption?.alternative === void 0 ? base : {
		...base,
		alternative: clause.exemption.alternative
	};
}
/**
* Builds the accessibility statement data from an evaluation.
* Failing clauses go under "non-compliant", exemptions under their own kind, and clauses nobody
* has checked under "unverified". The result contains only strings, numbers and arrays.
*
* @param conformance - Output of `evaluate`.
* @param meta - Organisation, scope, dates and contacts.
* @returns The statement as plain data.
* @example
* ```ts
* const statement = buildStatement(evaluate(mapToClauses(findings)), {
*   entityName: 'Example Srl',
*   scope: [{ name: 'Shop', url: 'https://example.com', kind: 'website' }],
*   preparedOn: '2026-12-18',
*   method: 'Automated tests with axe-core and manual review.',
*   feedbackUrl: 'https://example.com/contact',
*   contactEmail: 'accessibility@example.com',
*   enforcement: { name: 'AgID', url: 'https://www.agid.gov.it' },
*   locale: 'en',
* });
* ```
*/
function buildStatement(conformance, meta) {
	const exempted = conformance.exempted;
	const ofKind = (kind) => exempted.filter((c) => c.exemption?.kind === kind).map(toItem);
	return {
		schemaVersion: 1,
		standard: conformance.standard,
		status: conformance.status,
		locale: meta.locale,
		entityName: meta.entityName,
		scope: meta.scope,
		preparedOn: meta.preparedOn,
		method: meta.method,
		feedbackUrl: meta.feedbackUrl,
		contactEmail: meta.contactEmail,
		enforcement: meta.enforcement,
		nonAccessible: {
			nonCompliant: [...conformance.failing.map(toItem), ...exempted.filter((c) => c.exemption?.kind === "not-yet-fixed").map(toItem)],
			disproportionateBurden: ofKind("disproportionate-burden"),
			outOfScope: ofKind("out-of-scope")
		},
		unverified: conformance.unverified.map(({ clause, criterion, title }) => ({
			clause,
			criterion,
			title
		})),
		summary: {
			total: conformance.summary.total,
			pass: conformance.summary.pass,
			fail: conformance.summary.fail,
			notApplicable: conformance.summary.notApplicable,
			unverified: conformance.summary.unverified,
			manualChecks: conformance.summary.manualChecks
		},
		...meta.lastReviewOn === void 0 ? {} : { lastReviewOn: meta.lastReviewOn },
		...meta.agid === void 0 ? {} : { agid: meta.agid }
	};
}
const STATUSES = [
	"fully-compliant",
	"partially-compliant",
	"non-compliant",
	"unverified"
];
function isRecord(value) {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
function checkString(value, path, errors) {
	if (typeof value !== "string" || value.trim() === "") errors.push({
		path,
		message: "Must be a non-empty string."
	});
}
function checkItems(value, path, errors) {
	if (!Array.isArray(value)) {
		errors.push({
			path,
			message: "Must be an array."
		});
		return;
	}
	value.forEach((item, index) => {
		if (!isRecord(item)) {
			errors.push({
				path: `${path}[${String(index)}]`,
				message: "Must be an object."
			});
			return;
		}
		for (const key of [
			"clause",
			"criterion",
			"title"
		]) checkString(item[key], `${path}[${String(index)}].${key}`, errors);
	});
}
function checkAgid(value, errors) {
	if (value === void 0) return;
	if (!isRecord(value)) {
		errors.push({
			path: "agid",
			message: "Must be an object."
		});
		return;
	}
	for (const key of ["publishedOn", "cms"]) if (value[key] !== void 0 && typeof value[key] !== "string") errors.push({
		path: `agid.${key}`,
		message: "Must be a string."
	});
	if (value["usabilityTested"] !== void 0 && typeof value["usabilityTested"] !== "boolean") errors.push({
		path: "agid.usabilityTested",
		message: "Must be true or false."
	});
	const os = value["mobileOs"];
	if (os !== void 0 && (!Array.isArray(os) || os.some((o) => o !== "android" && o !== "ios"))) errors.push({
		path: "agid.mobileOs",
		message: "Must be a list of \"android\" or \"ios\"."
	});
	for (const key of ["employeesWithDisabilities", "workstationsForEmployeesWithDisabilities"]) {
		const count = value[key];
		if (count !== void 0 && (typeof count !== "number" || !Number.isInteger(count) || count < 0)) errors.push({
			path: `agid.${key}`,
			message: "Must be a whole number, zero or more."
		});
	}
}
/**
* Checks that unknown data (for example a stored JSON file) is a valid statement.
*
* @param input - Parsed JSON.
* @returns The statement, or every problem found.
* @example
* ```ts
* const checked = validateStatement(JSON.parse(text));
* if (!checked.ok) console.log(checked.error.map((e) => e.path));
* ```
*/
function validateStatement(input) {
	if (!isRecord(input)) return err([{
		path: "",
		message: "Must be an object."
	}]);
	const errors = [];
	if (input["schemaVersion"] !== 1) errors.push({
		path: "schemaVersion",
		message: "Must be 1."
	});
	if (input["standard"] !== "3.2.1" && input["standard"] !== "4.1.1") errors.push({
		path: "standard",
		message: "Must be \"3.2.1\" or \"4.1.1\"."
	});
	if (typeof input["status"] !== "string" || !STATUSES.includes(input["status"])) errors.push({
		path: "status",
		message: "Unknown status."
	});
	if (input["locale"] !== "en" && input["locale"] !== "it") errors.push({
		path: "locale",
		message: "Must be \"en\" or \"it\"."
	});
	for (const key of [
		"entityName",
		"preparedOn",
		"method",
		"feedbackUrl",
		"contactEmail"
	]) checkString(input[key], key, errors);
	const scope = input["scope"];
	if (!Array.isArray(scope) || scope.length === 0) errors.push({
		path: "scope",
		message: "Must be a non-empty array."
	});
	else scope.forEach((item, index) => {
		const at = `scope[${String(index)}]`;
		if (!isRecord(item)) {
			errors.push({
				path: at,
				message: "Must be an object."
			});
			return;
		}
		checkString(item["name"], `${at}.name`, errors);
		checkString(item["url"], `${at}.url`, errors);
		if (item["kind"] !== "website" && item["kind"] !== "app") errors.push({
			path: `${at}.kind`,
			message: "Must be \"website\" or \"app\"."
		});
	});
	const enforcement = input["enforcement"];
	if (isRecord(enforcement)) {
		checkString(enforcement["name"], "enforcement.name", errors);
		checkString(enforcement["url"], "enforcement.url", errors);
	} else errors.push({
		path: "enforcement",
		message: "Must be an object."
	});
	const nonAccessible = input["nonAccessible"];
	if (isRecord(nonAccessible)) for (const key of [
		"nonCompliant",
		"disproportionateBurden",
		"outOfScope"
	]) checkItems(nonAccessible[key], `nonAccessible.${key}`, errors);
	else errors.push({
		path: "nonAccessible",
		message: "Must be an object."
	});
	checkItems(input["unverified"], "unverified", errors);
	checkAgid(input["agid"], errors);
	if (!isRecord(input["summary"])) errors.push({
		path: "summary",
		message: "Must be an object."
	});
	return errors.length > 0 ? err(errors) : ok(input);
}
const item = {
	type: "object",
	required: [
		"clause",
		"criterion",
		"title"
	],
	properties: {
		clause: { type: "string" },
		criterion: { type: "string" },
		title: { type: "string" },
		reason: { type: "string" },
		alternative: { type: "string" }
	}
};
/**
* JSON Schema (draft 2020-12) of a statement, for storing and exchanging statements.
* `validateStatement` enforces the same required fields.
*
* @example
* ```ts
* statementJsonSchema.title; // 'Accessibility statement'
* ```
*/
const statementJsonSchema = {
	$schema: "https://json-schema.org/draft/2020-12/schema",
	title: "Accessibility statement",
	type: "object",
	required: [
		"schemaVersion",
		"standard",
		"status",
		"locale",
		"entityName",
		"scope",
		"preparedOn",
		"method",
		"feedbackUrl",
		"contactEmail",
		"enforcement",
		"nonAccessible",
		"unverified",
		"summary"
	],
	properties: {
		schemaVersion: { const: 1 },
		standard: { enum: ["3.2.1", "4.1.1"] },
		status: { enum: STATUSES },
		locale: { enum: ["en", "it"] },
		entityName: {
			type: "string",
			minLength: 1
		},
		scope: {
			type: "array",
			minItems: 1,
			items: {
				type: "object",
				required: [
					"name",
					"url",
					"kind"
				],
				properties: {
					name: { type: "string" },
					url: { type: "string" },
					kind: { enum: ["website", "app"] }
				}
			}
		},
		preparedOn: { type: "string" },
		method: { type: "string" },
		lastReviewOn: { type: "string" },
		agid: {
			type: "object",
			properties: {
				publishedOn: { type: "string" },
				usabilityTested: { type: "boolean" },
				cms: { type: "string" },
				mobileOs: {
					type: "array",
					items: { enum: ["android", "ios"] }
				},
				employeesWithDisabilities: {
					type: "integer",
					minimum: 0
				},
				workstationsForEmployeesWithDisabilities: {
					type: "integer",
					minimum: 0
				}
			}
		},
		feedbackUrl: { type: "string" },
		contactEmail: { type: "string" },
		enforcement: {
			type: "object",
			required: ["name", "url"],
			properties: {
				name: { type: "string" },
				url: { type: "string" }
			}
		},
		nonAccessible: {
			type: "object",
			required: [
				"nonCompliant",
				"disproportionateBurden",
				"outOfScope"
			],
			properties: {
				nonCompliant: {
					type: "array",
					items: item
				},
				disproportionateBurden: {
					type: "array",
					items: item
				},
				outOfScope: {
					type: "array",
					items: item
				}
			}
		},
		unverified: {
			type: "array",
			items: item
		},
		summary: { type: "object" }
	}
};

export { bestPracticeFindings, buildStatement, clauseCatalog, criteriaFromTags, escapeHtml, evaluate, mapToClauses, parseAxeResults, renderAuditReport, renderHtml, statementJsonSchema, stringsFor, validateStatement };
//# sourceMappingURL=index.js.map