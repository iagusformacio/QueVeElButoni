/**
 * proves_q04.mjs — la llista d'errades de valencià, comprovada contra el disc (Q-04).
 * ==================================================================================
 * Una llista d'errades que no es pot verificar és una llista d'opinions. Esta
 * bateria llig `docs/VALENCIA.md`, agafa cada fila de la taula de l'apartat 2 i
 * comprova la cita:
 *
 *   · si `on` és `fitxer:línia`, el fitxer existix, la línia existix i el text
 *     citat hi és (o ja està corregit, i llavors ho diu i no falla);
 *   · si `on` és `textos_va:<clau>`, la clau existix al JSON i conté el text citat
 *     (o la correcció proposada, si algú ja l'ha aplicada);
 *   · si no passa ni una cosa ni l'altra, **falla**: la cita s'ha quedat vella.
 *
 * I vigila dos compromisos de la fitxa:
 *
 *   · **`textos_va.json` no s'ha tocat**: el seu sha256 és el que diu el document.
 *   · **La llista diu la veritat sobre els límits**: cap línia de la Iaia passa de
 *     140 caràcters, cap `.nom` de 30 i cap `.desc` de 90 — el que afirma l'apartat 1.
 *
 * Executa:  node joc/proves/proves_q04.mjs
 * (mogut des de Drive `agafades/`; l'arrel és el disc del joc, dos nivells amunt)
 */

import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ACÍ = dirname(fileURLToPath(import.meta.url));
const ARREL = resolve(ACÍ, '../..');
const DOC = join(ARREL, 'docs/VALENCIA.md');
/** El JSON de textos: al disc del joc o a la còpia del Drive, el que hi haja. */
const JSONS = [join(ARREL, 'joc/dades/textos_va.json'), join(ARREL, 'google_drive/textos_va.json')];

let passades = 0;
const fallades = [];
const comprova = (nom, cond, detall = '') => {
  if (cond) { passades += 1; console.log(`  ✅ ${nom}`); }
  else { fallades.push(nom); console.log(`  ❌ ${nom}${detall ? ` → ${detall}` : ''}`); }
};
const seccio = (t) => console.log(`\n=== ${t} ===`);

const text = existsSync(DOC) ? readFileSync(DOC, 'utf8') : '';

/* ───────────── 1. El document ───────────── */

seccio('1. El document');
comprova('docs/VALENCIA.md existix i és un document de veritat', text.length > 3000, `${text.length} caràcters`);
for (const n of [1, 2, 3, 4, 5, 6]) {
  comprova(`té l'apartat ${n}`, new RegExp(`^## ${n}\\. `, 'm').test(text));
}
comprova('diu que NO s\'ha tocat textos_va.json', /No s'ha tocat `textos_va\.json`/i.test(text));
comprova('diu qui ho arregla a cada fila', /PROFESSOR/.test(text) && /ELENA/.test(text));

/* ───────────── 2. Les cites de la taula d'errades ───────────── */

seccio('2. Cada errada citada, contra el disc');
const files = [...text.matchAll(/^\| `([^`]+)` \| «([^»]+)» \| «([^»]+)» \| ([A-Z]+) \|$/gm)].map((m) => ({
  on: m[1], com_està: m[2], correcció: m[3], qui: m[4],
}));
comprova('la taula té files llegibles (on | com està | correcció | qui)', files.length >= 5, String(files.length));
comprova('i totes diuen qui les arregla', files.every((f) => ['PROFESSOR', 'ELENA', 'CAIXA', 'FETS', 'IAGUS'].includes(f.qui)),
  files.map((f) => f.qui).join(','));

// JSON de textos, si és a mà.
const camíJson = JSONS.find((p) => existsSync(p));
const dades = camíJson ? JSON.parse(readFileSync(camíJson, 'utf8')) : null;
const valors = (k) => {
  const v = dades?.[k];
  if (v == null) return null;
  return (Array.isArray(v) ? v : [v]).map(String);
};

let pendents = 0;
for (const f of files) {
  if (f.on.startsWith('textos_va:')) {
    const clau = f.on.slice('textos_va:'.length);
    if (!dades) { console.log(`    · (sense textos_va.json: no es pot comprovar «${clau}»)`); continue; }
    const v = valors(clau);
    if (!v) { comprova(`la clau «${clau}» existix`, false, 'no és al JSON'); continue; }
    const teError = v.some((s) => s.includes(f.com_està));
    const teBo = v.some((s) => s.includes(f.correcció));
    comprova(`«${clau}»: la cita és certa (o ja està corregida)`, teError || teBo,
      `no hi ha ni «${f.com_està}» ni «${f.correcció}»`);
    if (teError) pendents += 1;
    console.log(`    · ${clau}: ${teError ? 'PENDENT' : 'ja corregida'} (${f.qui})`);
  } else {
    const m = f.on.match(/^(.+):(\d+)$/);
    if (!m) { comprova(`la cita «${f.on}» té forma fitxer:línia`, false); continue; }
    const camí = join(ARREL, m[1]);
    const línia = Number(m[2]);
    if (!existsSync(camí)) { comprova(`el fitxer «${m[1]}» existix`, false); continue; }
    const línies = readFileSync(camí, 'utf8').split('\n');
    const contingut = línies[línia - 1] ?? '';
    const teError = contingut.includes(f.com_està);
    const teBo = contingut.includes(f.correcció);
    comprova(`${f.on}: la línia diu el que la llista diu`, teError || teBo,
      `la línia ${línia} és: ${contingut.trim().slice(0, 80)}`);
    if (teError) pendents += 1;
    console.log(`    · ${f.on}: ${teError ? 'PENDENT' : 'ja corregida'} (${f.qui})`);
  }
}
console.log(`    ℹ️  ${pendents} de ${files.length} errades continuen al disc; ${files.length - pendents} ja estan corregides.`);

/* ───────────── 3. textos_va.json intacte ───────────── */

seccio('3. El JSON de textos no s\'ha tocat');
if (!camíJson) {
  console.log('    · (sense textos_va.json a mà: comprovació d\'integritat omesa)');
} else {
  const sha = createHash('sha256').update(readFileSync(camíJson)).digest('hex');
  const citat = (text.match(/`([0-9a-f]{64})`/) ?? [])[1] ?? '';
  comprova('el document cita un sha256 de 64 dígits hexadecimals', /^[0-9a-f]{64}$/.test(citat), citat.slice(0, 16));
  comprova('i el fitxer del disc té exactament eixe sha256', sha === citat,
    `disc ${sha.slice(0, 12)}… ≠ document ${citat.slice(0, 12)}…`);
}

/* ───────────── 4. Els límits que afirma l'apartat 1 ───────────── */

seccio('4. Els límits del guió es complixen (ho diu i és cert)');
if (!dades) {
  console.log('    · (sense JSON: no es poden comptar els límits)');
} else {
  const claus = Object.keys(dades);
  const totes = claus.flatMap((k) => (Array.isArray(dades[k]) ? dades[k] : [dades[k]]).map((s) => [k, String(s)]));
  const llargues = totes.filter(([k, s]) => k.startsWith('mentora.') && s.length > 140);
  const noms = totes.filter(([k, s]) => k.endsWith('.nom') && s.length > 30);
  const descs = totes.filter(([k, s]) => k.endsWith('.desc') && s.length > 90);
  const buides = totes.filter(([, s]) => !s.trim());
  comprova(`hi ha ${claus.length} claus (el document diu 576)`, claus.length === 576, String(claus.length));
  comprova('cap línia de la Iaia passa de 140 caràcters', llargues.length === 0, llargues.map(([k]) => k).join(','));
  comprova('cap .nom passa de 30', noms.length === 0, noms.map(([k]) => k).join(','));
  comprova('cap .desc passa de 90', descs.length === 0, descs.map(([k]) => k).join(','));
  comprova('cap text buit', buides.length === 0, buides.map(([k]) => k).join(','));

  /* ───────────── 5. El que no s'ha de corregir ───────────── */
  seccio('5. El registre intencionat seguix viu (i no s\'ha traduït)');
  comprova('la Iaia diu «Mare meua»', totes.some(([, s]) => s.includes('Mare meua')));
  comprova('el Guiri parla en castellà i en anglés', (dades['guiri.frases'] ?? []).some((s) => /Paella con chorizo|Truco o trato/.test(s)));
  comprova('el President barreja els dos idiomes', (dades['president.frases'] ?? []).some((s) => /Visca la falla/.test(s)));
  comprova('i les criatures sense investigar diuen «???»',
    (valors('monstre.desconegut.nom') ?? [''])[0] === '???' || (valors('monstre.desconegut.nom') ?? [''])[0] === '???');
  const castellàFora = claus.filter((k) => !k.startsWith('guiri.') && !k.startsWith('president.') && !k.startsWith('heroi.guiri')
    && (valors(k) ?? []).some((s) => /\b(vale|tío|coger|pequeño|miedo|dinero|también|además)\b/i.test(s)));
  comprova('cap castellà fora de la boca del Guiri i del President', castellàFora.length === 0,
    castellàFora.slice(0, 4).join(','));
}

/* ───────────── resultat ───────────── */

console.log(`\n${'─'.repeat(62)}`);
console.log(`  Q-04 · revisió del valencià`);
console.log(`  ${passades} passades · ${fallades.length} fallades`);
if (fallades.length) {
  for (const f of fallades) console.log(`   · ${f}`);
  process.exitCode = 1;
} else {
  console.log('  ✅ Cada cita de la llista és certa, i el JSON no s\'ha tocat.');
}
console.log(`${'─'.repeat(62)}\n`);
