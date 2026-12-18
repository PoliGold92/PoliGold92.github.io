/* Playgrounds for fatturapa and a11y-statement. Runs the vendored npm builds, offline. */
export async function init({ el, $, mood }) {
  const setMood = (valid) => { mood.tok = valid ? 1 : 0; mood.tbad = valid ? 0 : 1; };
  const status = (box, ok, text) => {
    box.className = `pg-result ${ok ? 'ok' : 'bad'}`;
    box.textContent = '';
    box.append(el('span', { className: 'ic', textContent: ok ? '✓' : '✕' }), el('span', { textContent: text }));
    setMood(ok);
  };
  if ($('#pg-invoice')) await invoice(el, $, status);
  if ($('#pg-a11y')) await a11y(el, $, status);
}

const base = () => ({
  FatturaElettronicaHeader: {
    DatiTrasmissione: { IdTrasmittente: { IdPaese: 'IT', IdCodice: '12345670017' }, ProgressivoInvio: '00001', FormatoTrasmissione: 'FPR12', CodiceDestinatario: 'ABCDEFG' },
    CedentePrestatore: {
      DatiAnagrafici: { IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '12345670017' }, Anagrafica: { Denominazione: 'Rossi Servizi SRL' }, RegimeFiscale: 'RF01' },
      Sede: { Indirizzo: 'Via Roma 1', CAP: '00100', Comune: 'Roma', Provincia: 'RM', Nazione: 'IT' },
    },
    CessionarioCommittente: {
      DatiAnagrafici: { IdFiscaleIVA: { IdPaese: 'IT', IdCodice: '00743110157' }, Anagrafica: { Denominazione: 'Bianchi SPA' } },
      Sede: { Indirizzo: 'Via Milano 2', CAP: '20100', Comune: 'Milano', Provincia: 'MI', Nazione: 'IT' },
    },
  },
  FatturaElettronicaBody: [
    {
      DatiGenerali: { DatiGeneraliDocumento: { TipoDocumento: 'TD01', Divisa: 'EUR', Data: '2026-12-01', Numero: '1' } },
      DatiBeniServizi: { DettaglioLinee: [{ Descrizione: 'Consulenza', Quantita: '2.00', PrezzoUnitario: '100.00', AliquotaIVA: '22.00' }] },
    },
  ],
});

async function invoice(el, $, status) {
  const lib = await import('./vendor/fatturapa.js');
  const ta = $('#inv-json');
  const ver = $('#inv-version');
  const out = $('#inv-out');
  const box = $('#inv-status');
  const line = (d) => d.FatturaElettronicaBody[0].DatiBeniServizi.DettaglioLinee[0];
  const samples = [
    ['Valid invoice', () => base()],
    ['Exempt, with Natura', () => { const d = base(); Object.assign(line(d), { AliquotaIVA: '0.00', Natura: 'N4' }); return d; }],
    ['Zero rate without Natura', () => { const d = base(); line(d).AliquotaIVA = '0.00'; return d; }],
    ['Wrong check digit', () => { const d = base(); d.FatturaElettronicaHeader.CedentePrestatore.DatiAnagrafici.IdFiscaleIVA.IdCodice = '12345670010'; return d; }],
    ['Missing description', () => { const d = base(); delete line(d).Descrizione; return d; }],
  ];
  const run = () => {
    out.textContent = '';
    let data;
    try { data = JSON.parse(ta.value); }
    catch (e) { status(box, false, `Not valid JSON: ${e instanceof Error ? e.message : 'parse error'}`); return; }
    const options = { schemaVersion: ver.value === '1.2.4' ? '1.2.4' : '1.2.3' };
    let inv = data;
    try { inv = lib.completeInvoice(data); } catch { /* validated below */ }
    const res = lib.generateXml(inv, options);
    if (res.valid) {
      status(box, true, 'Valid: the schema and the SdI business rules are satisfied.');
      const doc = inv.FatturaElettronicaBody?.[0];
      const total = doc?.DatiGenerali?.DatiGeneraliDocumento?.ImportoTotaleDocumento;
      const sum = doc?.DatiBeniServizi?.DatiRiepilogo ?? [];
      out.append(
        el('p', { className: 'pg-sum', textContent: `Document total: ${total ?? '?'} · ${sum.map((r) => `VAT ${r.AliquotaIVA}% on ${r.ImponibileImporto} = ${r.Imposta}`).join(' · ')}` }),
        el('pre', { tabIndex: 0, textContent: res.xml }),
      );
    } else {
      const issues = lib.validateInvoice(inv, options).errors;
      status(box, false, `${issues.length} problem${issues.length === 1 ? '' : 's'} found: the SdI would reject this file.`);
      out.append(el('ul', { className: 'pg-issues' }, ...issues.map((i) => el('li', {}, el('code', { textContent: i.code }), ` ${i.path}`, el('br'), i.message))));
    }
  };
  const load = (make) => { ta.value = JSON.stringify(make(), null, 2); run(); };
  const ex = $('#inv-form .pg-ex');
  samples.forEach(([label, make]) => ex.append(el('button', { type: 'button', className: 'btn', textContent: label, onclick: () => load(make) })));
  ta.addEventListener('input', run);
  ver.addEventListener('change', run);
  load(samples[0][1]);
  if (typeof lib.parseXml === 'function') xmlReader(lib, el, $, status, () => lib.generateXml(lib.completeInvoice(base())).xml);
}

const MAX_XML = 1024 * 1024;

/** Reads an XML invoice with parseXml, then validates it. Shown only when the vendored build has parseXml. */
function xmlReader(lib, el, $, status, example) {
  $('#xml-box').hidden = false;
  const ta = $('#xml-in');
  const out = $('#xml-out');
  const box = $('#xml-status');
  const text = (v) => (v === undefined || v === null ? '?' : String(v));
  const run = () => {
    out.textContent = '';
    if (ta.value.trim() === '') { box.className = 'pg-result'; box.textContent = ''; return; }
    const raw = ta.value;
    const refuse = (msg) => { status(box, false, msg); };
    if (raw.length > MAX_XML) { refuse(`The file is too large (limit ${MAX_XML / 1024} KB). Invoices are normally much smaller.`); return; }
    if (!/^\uFEFF?\s*</.test(raw)) { refuse('This does not look like XML. A signed invoice (.xml.p7m) must have its signature removed first: this reader only accepts plain XML.'); return; }
    if (/<!DOCTYPE/i.test(raw)) { refuse('Files with a DOCTYPE are refused for safety: FatturaPA invoices do not use one.'); return; }
    const res = lib.parseXml(raw);
    if (!res.ok) {
      status(box, false, `Could not read the file: ${res.errors.length} problem${res.errors.length === 1 ? '' : 's'}.`);
      out.append(el('ul', { className: 'pg-issues' }, ...res.errors.map((i) => el('li', {}, el('code', { textContent: i.code }), ` ${i.path}`, el('br'), i.message))));
      return;
    }
    const inv = res.invoice;
    const doc = inv.FatturaElettronicaBody?.[0];
    const dg = doc?.DatiGenerali?.DatiGeneraliDocumento;
    const name = (p) => p?.DatiAnagrafici?.Anagrafica?.Denominazione ?? [p?.DatiAnagrafici?.Anagrafica?.Nome, p?.DatiAnagrafici?.Anagrafica?.Cognome].filter(Boolean).join(' ');
    const lines = doc?.DatiBeniServizi?.DettaglioLinee;
    const issues = lib.validateInvoice(inv).errors;
    status(box, issues.length === 0, issues.length === 0 ? 'Read and valid.' : `Read, but ${issues.length} problem${issues.length === 1 ? '' : 's'} found by the checks.`);
    out.append(el('dl', { className: 'pg-facts' },
      ...[['Seller', name(inv.FatturaElettronicaHeader?.CedentePrestatore)], ['Buyer', name(inv.FatturaElettronicaHeader?.CessionarioCommittente)], ['Document', `${text(dg?.TipoDocumento)} n. ${text(dg?.Numero)} of ${text(dg?.Data)}`], ['Total', `${text(dg?.ImportoTotaleDocumento)} ${text(dg?.Divisa)}`], ['Lines', Array.isArray(lines) ? String(lines.length) : '?']].flatMap(([k, v]) => [el('dt', { textContent: k }), el('dd', { textContent: v })])));
    if (res.warnings.length) out.append(el('ul', { className: 'pg-issues' }, ...res.warnings.map((i) => el('li', {}, el('code', { textContent: `warning ${i.code}` }), ` ${i.path}`, el('br'), i.message))));
    if (issues.length) out.append(el('ul', { className: 'pg-issues' }, ...issues.map((i) => el('li', {}, el('code', { textContent: i.code }), ` ${i.path}`, el('br'), i.message))));
  };
  ta.addEventListener('input', run);
  $('#xml-example').addEventListener('click', () => { ta.value = example(); run(); });
  $('#xml-file').addEventListener('change', async (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (/\.p7m$/i.test(f.name)) { ta.value = ''; out.textContent = ''; status(box, false, 'This is a signed invoice (.p7m). Remove the signature first: this reader only accepts plain XML.'); return; }
    if (f.size > MAX_XML) { ta.value = ''; out.textContent = ''; status(box, false, `The file is too large (limit ${MAX_XML / 1024} KB).`); return; }
    ta.value = await f.text();
    run();
  });
}

const EXAMPLE = {
  violations: [
    { id: 'image-alt', impact: 'critical', tags: ['wcag2a', 'wcag111'], nodes: [{}, {}] },
    { id: 'label', impact: 'critical', tags: ['wcag2a', 'wcag131', 'wcag412'], nodes: [{}] },
  ],
  incomplete: [{ id: 'color-contrast', impact: 'serious', tags: ['wcag2aa', 'wcag143'], nodes: [{}] }],
  passes: [{ id: 'html-has-lang', tags: ['wcag2a', 'wcag311'], nodes: [{}] }],
};

async function a11y(el, $, status) {
  const lib = await import('./vendor/a11y-statement.js');
  const ta = $('#a11y-json');
  const std = $('#a11y-standard');
  const loc = $('#a11y-locale');
  const prof = $('#a11y-profile');
  const out = $('#a11y-out');
  const box = $('#a11y-status');
  const prev = $('#a11y-preview');
  let html = '';
  const run = () => {
    out.textContent = '';
    html = '';
    prev.srcdoc = '';
    let data;
    try { data = JSON.parse(ta.value); }
    catch { status(box, false, 'This is not valid JSON.'); return; }
    const parsed = lib.parseAxeResults(data);
    if (!parsed.ok) { status(box, false, parsed.error.message); return; }
    const edition = std.value;
    const conf = lib.evaluate(lib.mapToClauses(parsed.value, { standard: edition }), { standard: edition });
    const statement = lib.buildStatement(conf, {
      entityName: 'Example Srl',
      scope: [{ name: 'Example shop', url: 'https://example.com', kind: 'website' }],
      preparedOn: new Date().toISOString().slice(0, 10),
      method: 'Automated tests with axe-core. No manual checks have been recorded.',
      feedbackUrl: 'https://example.com/accessibility-feedback',
      contactEmail: 'accessibility@example.com',
      enforcement: { name: 'AgID', url: 'https://www.agid.gov.it' },
      locale: loc.value,
    });
    const s = conf.summary;
    status(box, conf.failing.length === 0, `Status: ${conf.status} · ${s.fail} failing, ${s.unverified} unverified of ${s.total} clauses`);
    if (conf.failing.length) out.append(el('ul', { className: 'pg-issues' }, ...conf.failing.map((c) => el('li', {}, el('code', { textContent: c.clause }), ` ${c.title}`))));
    html = lib.renderHtml(statement, { document: true, profile: prof.value });
    prev.srcdoc = html;
  };
  ta.value = JSON.stringify(EXAMPLE, null, 2);
  ta.addEventListener('input', run);
  std.addEventListener('change', run);
  loc.addEventListener('change', run);
  prof.addEventListener('change', run);
  $('#a11y-example').addEventListener('click', () => { ta.value = JSON.stringify(EXAMPLE, null, 2); run(); });
  $('#a11y-copy').addEventListener('click', async (e) => {
    const b = e.currentTarget;
    try { await navigator.clipboard.writeText(html); b.textContent = 'Copied'; } catch { b.textContent = 'Copy failed'; }
    setTimeout(() => { b.textContent = 'Copy HTML'; }, 2000);
  });
  $('#a11y-download').addEventListener('click', () => {
    if (!html) return;
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
    const a = el('a', { href: url, download: 'accessibility-statement.html' });
    a.click();
    URL.revokeObjectURL(url);
  });
  run();
}
