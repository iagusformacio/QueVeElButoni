/**
 * M-05n · porter [13]: el botó «? com es juga» no es mou de damunt del plànol
 * ========================================================================
 *
 *   node proves/m05n_ajuda_fora_del_planol.prova.mjs --arrel <carpeta joc> [--paquet <M05n>]
 *
 * El porter d'h7b v3 (IAGUS, 02/11 12:15) va mesurar-ho amb xifres:
 *
 *   botó a (1159, 687), 108×24 · tapa (1173, 694) = sí · display = block
 *
 * I el marcador que tapava era `DIV.fets-porta-marcador polsa`, dins de
 * `#minimapa_motor`: el plànol del motor, 200×200 px a 10 px de cada vora.
 *
 * M-05i li havia baixat el `z-index` (90 → 12) i ja tenia la regla que l'amaga
 * amb el plànol obert, però en h7b v3 eixa regla no s'havia aplicat (`display=block`)
 * i, a més, **z-index no arregla una superposició: només decidix qui pinta damunt**.
 * Si el plànol és prou transparent o el marcador cau davall del botó, el dit seguix
 * trobant el botó primer.
 *
 * Ací es comprova el que sí que ho arregla: **que les dos caixes no es toquen**.
 */
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const proves = [];
const comprova = (nom, ok, detall = '') => proves.push({ nom, ok: !!ok, detall });

const args = process.argv.slice(2);
const opt = (nom, def) => (args.includes(nom) ? path.resolve(args[args.indexOf(nom) + 1]) : def);
const arrel = opt('--arrel', process.cwd());
const paquet = opt('--paquet', path.join(process.cwd(), 'M05n'));

const PANTALLA = path.join(arrel, 'src', 'jugabilitat', 'tutorial', 'pantalla.js');
const MINIMAPA = path.join(arrel, 'src', 'motor', 'minimapa.js');
const ARRANJAMENT = path.join(arrel, 'src', 'contingut', 'ui', 'arranjament.css');
const css = fs.readFileSync(PANTALLA, 'utf8');
const arranjament = fs.readFileSync(ARRANJAMENT, 'utf8');
const motor = fs.readFileSync(MINIMAPA, 'utf8');

const bloc = css.match(/#ui \.fets-tut-ajuda\{([^}]*)\}/s)?.[1] ?? '';
const zAjuda = Number((bloc.match(/z-index:\s*(\d+)/) ?? [])[1] ?? NaN);
const zPlanol = Number((motor.match(/zIndex:\s*'(\d+)'/) ?? [])[1] ?? NaN);

/* la finestra del porter: 1280×720; el botó mesura 108×24 (mesurat per ell) */
const ALT = 720, AMPLE = 1280, REM = 16;
const ampleBoto = 108, altBoto = 24;

const boto = (() => {
  const override = arranjament.match(/@media \(min-width: 621px\)\s*\{\s*#ui \.fets-tut-ajuda\s*\{([^}]*)\}/s)?.[1] ?? '';
  const leftMatch = override.match(/left:\s*([\d.]+)rem/);
  const right = parseFloat((bloc.match(/right:\s*([\d.]+)rem/) ?? [])[1]) * REM;
  const bottom = parseFloat((bloc.match(/bottom:\s*(?:calc\()?([\d.]+)rem/) ?? [])[1]) * REM;
  const x0 = leftMatch ? parseFloat(leftMatch[1]) * REM : AMPLE - right - ampleBoto;
  return { x0, y0: ALT - bottom - altBoto, ample: ampleBoto, alt: altBoto };
})();

const planol = (() => {
  const dret = parseFloat((motor.match(/right:\s*'(\d+)px'/) ?? [])[1]);
  const baix = parseFloat((motor.match(/bottom:\s*'(\d+)px'/) ?? [])[1]);
  const escala = parseFloat((motor.match(/const ESCALA_PX = (\d+)/) ?? [])[1]);
  const caselles = 48;
  const farciment = 3, vora = 1;
  const costat = caselles * escala + 2 * (farciment + vora);
  return { x0: AMPLE - dret - costat, y0: ALT - baix - costat, ample: costat, alt: costat };
})();

const toca = (a, b) => a.x0 < b.x0 + b.ample && b.x0 < a.x0 + a.ample
  && a.y0 < b.y0 + b.alt && b.y0 < a.y0 + a.alt;
const separacioVertical = planol.y0 - (boto.y0 + boto.alt);

/* ── 1 · apilament (es manté el de M-05i) ─────────────────────────────────── */
comprova('1 · el botó seguix per davall del plànol (z-index menor)',
  Number.isFinite(zAjuda) && Number.isFinite(zPlanol) && zAjuda < zPlanol,
  `botó ${zAjuda} · plànol ${zPlanol}`);

/* ── 2 · el que arregla el defecte: les caixes no es toquen ───────────────── */
comprova('2 · la caixa del botó NO toca la del plànol (1280×720, xifres del porter)',
  !toca(boto, planol),
  `botó (${boto.x0.toFixed(0)},${boto.y0.toFixed(0)}) ${boto.ample}×${boto.alt} · `
  + `plànol (${planol.x0.toFixed(0)},${planol.y0.toFixed(0)}) ${planol.ample}×${planol.alt}`);

comprova('3 · i queda una separació de veritat, no raspant (≥ 4 px)',
  separacioVertical >= 4, `${separacioVertical.toFixed(1)} px buits davall del botó`);
comprova('3b · en escriptori l’ajuda se situa a l’esquerra, lluny del retrat de la Iaia',
  /#ui \.fets-tut-ajuda\s*\{\s*left:\s*\.85rem\s*!important;\s*right:\s*auto\s*!important;/.test(arranjament)
    && boto.x0 + boto.ample < AMPLE - 320,
  `x=${boto.x0.toFixed(0)} px`);

comprova('4 · el botó no se’n va de la finestra ni puja al HUD',
  boto.y0 >= 120 && boto.y0 + boto.alt <= ALT,
  `y ${boto.y0.toFixed(0)}…${(boto.y0 + boto.alt).toFixed(0)} (finestra 0…720, HUD fins 120)`);

/* ── 5 · les dos xarxes de seguretat que ja hi eren ───────────────────────── */
comprova('5 · la regla que l’amaga amb el plànol obert seguix',
  /body:has\(#minimapa_motor\[aria-hidden="false"\]\) #ui \.fets-tut-ajuda\{display:none\}/.test(css),
  'body:has(…) → display:none');
comprova('6 · el motor escriu eixe atribut de veritat',
  /setAttribute\?\.\('aria-hidden',\s*actiu \? 'false' : 'true'\)/.test(motor),
  'minimapa.js: aria-hidden = actiu ? false : true');

/* ── 7 · la diana tàctil no s’ha tocat ────────────────────────────────────── */
comprova('7 · la diana tàctil de 44 px seguix (mòbil)',
  /@media \(pointer: coarse\)\{#ui \.fets-tut-ajuda\{min-width:44px;min-height:44px/.test(css),
  '44×44 en punter gruixut');

/* ── 8 · el pedaç no trenca la plantilla (lliçó d’M-05i) ──────────────────── */
const abans = path.join(paquet, 'abans', 'pantalla.js');
let backticksOk = true, detallBt = 'sense abans al paquet';
if (fs.existsSync(abans)) {
  const n = (s) => (s.match(/`/g) ?? []).length;
  const a = n(fs.readFileSync(abans, 'utf8')), b = n(css);
  backticksOk = a === b;
  detallBt = `${a} → ${b} accents invertits`;
}
comprova('8 · el fitxer no ha guanyat accents invertits (el CSS viu dins d’una plantilla)',
  backticksOk, detallBt);

/* ── 9 · el mòdul continua carregant ──────────────────────────────────────── */
let importa = false, detallImp = '';
try {
  execFileSync(process.execPath, ['--input-type=module', '-e',
    `import(${JSON.stringify(pathToFileURL(PANTALLA).href)}).then(()=>process.exit(0)).catch(()=>process.exit(3))`],
  { stdio: 'pipe' });
  importa = true;
} catch (e) { detallImp = `exit ${e.status}`; }
comprova('9 · el mòdul importa (un accent invertit el deixaria mut)', importa, detallImp || 'ok');

/* ── resultat ─────────────────────────────────────────────────────────────── */
for (const p of proves) console.log(`${p.ok ? '✔' : '✘'} ${p.nom}${p.detall ? ` · ${p.detall}` : ''}`);
const ok = proves.filter((p) => p.ok).length;
console.log(`\n${ok}/${proves.length}`);
process.exitCode = ok === proves.length ? 0 : 1;
