/**
 * M-05q · el botó «? com es juga» contra el plànol, en sis pantalles
 * ================================================================
 *
 *   node proves/m05q_ajuda_tactil.prova.mjs        (des de l'arrel de `joc/`)
 *
 * **v2 · CAIXA · 02/11 16:15.** El porter (IAGUS) ha reescrit la regla estreta
 * d'`arranjament.css` amb variables (`--tactil-alt`, `--onada-alt`) en compte
 * del `calc(var(--peu) + 150px)` que hi havia a h6z. La v1 s'ancorava al text
 * vell i es trencava. La v2 llig les variables i **les resol a números**, així
 * que val per a les dos versions i diu la veritat de cada pantalla.
 *
 * Història curta, per a qui vinga després:
 *   · **M-05i** li va baixar el `z-index` (90 → 12). No va servir: `z-index` no
 *     mou una caixa, només decidix qui es pinta damunt.
 *   · **M-05n** el va pujar fora del plànol (`bottom` .55rem → 14rem).
 *   · **M-05q** ha trobat que la regla de diana tàctil **desfeia** M-05n:
 *     portava `bottom:4.5rem` dins del `@media (pointer: coarse)`, o siga que en
 *     qualsevol tauleta o portàtil tàctil de més de 620 px el botó tornava a
 *     caure dins del plànol (72 px de la vora de baix).
 *
 * Esta prova no és un navegador: és una **calculadora de caixes**. Llig les
 * xifres reals dels tres fitxers (CSS del tutorial, plànol del motor i
 * arranjament.css), les resol per a sis pantalles i comprova que el botó i el
 * plànol no es toquen. Si algú canvia una xifra del CSS, **la prova falla
 * dient-ho** (les taules d'ací davall han de coincidir amb el codi).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(join(arrel, 'src', 'jugabilitat', 'tutorial', 'pantalla.js'), 'utf8');
const motor = readFileSync(join(arrel, 'src', 'motor', 'minimapa.js'), 'utf8');
const arranjament = readFileSync(join(arrel, 'src', 'contingut', 'ui', 'arranjament.css'), 'utf8');

/* ── les xifres que esta prova ha de saber llegir del codi ──────────────── */

const REM = 16;

/** El bloc base de l'ajuda (`#ui .fets-tut-ajuda{…}`), sense el `:hover`. */
const blocAjuda = css.match(/#ui \.fets-tut-ajuda\{([^}]*)\}/)?.[1] ?? '';
const dretAjuda = parseFloat((blocAjuda.match(/right:\s*([\d.]+)rem/) ?? [])[1]) * REM;
const baixAjuda = parseFloat((blocAjuda.match(/bottom:\s*([\d.]+)rem/) ?? [])[1]) * REM;
const zAjuda = Number((blocAjuda.match(/z-index:\s*(\d+)/) ?? [])[1]);

/** La regla tàctil i la regla de pantalla estreta (arranjament.css). */
const reglaTactil = css.match(/@media \(pointer: coarse\)\{([^}]*\}[^}]*)\}/)?.[0] ?? '';
const reglaEstreta = arranjament.match(/@media \(max-width: 620px\) \{([\s\S]*?)\n\}/)?.[1] ?? '';
const ajudaEstreta = reglaEstreta.match(/#ui \.fets-tut-ajuda\s*\{([^}]*)\}/)?.[1] ?? '';
const reglaApaisada = css.match(/@media \(orientation: landscape\) and \(max-height: 520px\)\{([\s\S]*?)\n  \}/)?.[1] ?? '';
const ajudaApaisada = reglaApaisada.match(/#ui \.fets-tut\.fets-tut-ajuda\s*\{([^}]*)\}/)?.[1] ?? '';
const baixApaisada = parseFloat((ajudaApaisada.match(/bottom:\s*(\d+)px/) ?? [])[1]);
const esquerraApaisada = parseFloat((ajudaApaisada.match(/left:\s*(\d+)px/) ?? [])[1]);

/** El plànol: 48 caselles × escala + 2 × (padding + border). */
const escala = parseFloat((motor.match(/const ESCALA_PX = (\d+)/) ?? [])[1]);
const dretPlanol = parseFloat((motor.match(/right: '(\d+)px'/) ?? [])[1]);
const baixPlanol = parseFloat((motor.match(/bottom: '(\d+)px'/) ?? [])[1]);
const costatPlanol = 48 * escala + 2 * (3 + 1);

const peu = parseFloat((reglaEstreta.match(/--peu:\s*(\d+)px/) ?? [])[1]);

/** Les variables de la pila vertical del porter (les que van substituir el 150px fix). */
const tactilAlt = parseFloat((reglaEstreta.match(/--tactil-alt:\s*(\d+)px/) ?? [])[1]);
const onadaAlt = parseFloat((reglaEstreta.match(/--onada-alt:\s*(\d+)px/) ?? [])[1]);
/** Els píxels solts de dalt de la pila (16px a h7b v3, 150px a h6z). */
const sobreEstreta = parseFloat(
  (ajudaEstreta.match(/\+\s*(\d+)px\)/) ?? ajudaEstreta.match(/--peu\)\s*\+\s*(\d+)px/) ?? [])[1]
  ?? '150');
/** El `bottom` real que la regla estreta imposa, en píxels. */
const baixEstreta = Number.isFinite(tactilAlt) && Number.isFinite(onadaAlt)
  ? tactilAlt + onadaAlt + sobreEstreta            // porter nou: calc(var + var + N)
  : peu + sobreEstreta;                             // h6z:      calc(var(--peu) + N)

/* ── la calculadora ─────────────────────────────────────────────────────── */

/**
 * On acaba el botó en una pantalla donada.
 * @param {{ample:number, alt:number, tactil?:boolean, estreta?:boolean, ampleBoto?:number, altBoto?:number}} p
 */
function caixaAjuda({ ample, alt, tactil = false, estreta = false, ampleBoto = 108, altBoto = 24 }) {
  if (tactil) { ampleBoto = Math.max(ampleBoto, 44); altBoto = Math.max(altBoto, 44); }
  if (estreta) {
    // En apaisat curt mana el remei local del tutorial; en vertical, la pila
    // del porter definida en arranjament.css.
    const apaisada = alt <= 520;
    const esquerra = apaisada ? esquerraApaisada : parseFloat(ajudaEstreta.match(/left:\s*(\d+)px/)?.[1] ?? '8');
    const baix = apaisada ? baixApaisada : baixEstreta;
    return { x0: esquerra, y0: alt - baix - altBoto, ample: ampleBoto, alt: altBoto };
  }
  // Si la regla tàctil declarara un `bottom`, guanyaria ella (va després en la cascada).
  const baixTactil = reglaTactil.match(/bottom:\s*([\d.]+)rem/)?.[1];
  const baix = tactil && baixTactil ? parseFloat(baixTactil) * REM : baixAjuda;
  return { x0: ample - dretAjuda - ampleBoto, y0: alt - baix - altBoto, ample: ampleBoto, alt: altBoto };
}

const caixaPlanol = (ample, alt) => ({
  x0: ample - dretPlanol - costatPlanol,
  y0: alt - baixPlanol - costatPlanol,
  ample: costatPlanol,
  alt: costatPlanol,
});

const toca = (a, b) => a.x0 < b.x0 + b.ample && b.x0 < a.x0 + a.ample
  && a.y0 < b.y0 + b.alt && b.y0 < a.y0 + a.alt;
const descriu = (c) => `(${c.x0.toFixed(0)},${c.y0.toFixed(0)}) ${c.ample}×${c.alt}`;

/** Les sis pantalles que cal defendre. */
const PANTALLES = [
  { nom: 'S1 · 1280×720 ratolí', ample: 1280, alt: 720 },
  { nom: 'S2 · 1280×720 DIT (tauleta apaisada)', ample: 1280, alt: 720, tactil: true },
  { nom: 'S3 · 1024×768 DIT', ample: 1024, alt: 768, tactil: true },
  { nom: 'S4 · 620×480 apaisat curt', ample: 620, alt: 480, tactil: true, estreta: true },
  { nom: 'S5 · 390×844 mòbil', ample: 390, alt: 844, tactil: true, estreta: true },
  { nom: 'S6 · 1920×1080', ample: 1920, alt: 1080 },
];

/* ══════════════════════════════════════════════════════════════════════════
   A · el codi diu el que la prova creu que diu
   ══════════════════════════════════════════════════════════════════════════ */

test('Q1 · les xifres del CSS del tutorial són les que esta prova calcula', () => {
  assert.equal(dretAjuda, 0.85 * REM, 'el botó ja no està a .85rem de la dreta');
  assert.equal(baixAjuda, 14 * REM, 'M-05n ha canviat el bottom: actualitza esta prova');
  assert.ok(zAjuda < 18, `el botó (${zAjuda}) ha de quedar per davall del plànol (18)`);
});

test('Q2 · la regla tàctil NO mou el botó (el que feia M-05q mal)', () => {
  assert.ok(reglaTactil, 'no trobe el @media (pointer: coarse) del tutorial');
  assert.ok(/min-width:\s*44px/.test(reglaTactil), 'la diana de 44 px ha de seguir');
  assert.ok(/min-height:\s*44px/.test(reglaTactil), 'la diana de 44 px ha de seguir');
  assert.equal(/bottom:/.test(reglaTactil), false,
    'la regla tàctil no pot tocar el bottom: desfà el treball de M-05n en tauletes');
});

test('Q3 · el plànol és 200×200 a 10 px de cada vora, i el rem és 16 px', () => {
  assert.equal(costatPlanol, 200, `el plànol ha canviat de mida: ${costatPlanol}`);
  assert.equal(dretPlanol, 10);
  assert.equal(baixPlanol, 10);
  assert.ok(Number.isFinite(peu) && peu > 0, 'arranjament.css ha de declarar --peu');
});

/* ══════════════════════════════════════════════════════════════════════════
   B · en cap de les sis pantalles el botó toca el plànol
   ══════════════════════════════════════════════════════════════════════════ */

for (const p of PANTALLES) {
  test(`Q4 · ${p.nom}: el botó no toca el plànol`, () => {
    const boto = caixaAjuda(p);
    const planol = caixaPlanol(p.ample, p.alt);
    assert.equal(toca(boto, planol), false,
      `botó ${descriu(boto)} · plànol ${descriu(planol)}`);
    assert.ok(boto.x0 >= 0 && boto.y0 >= 0
      && boto.x0 + boto.ample <= p.ample && boto.y0 + boto.alt <= p.alt,
    `el botó s'ix de la finestra: ${descriu(boto)} en ${p.ample}×${p.alt}`);
  });
}

/* ══════════════════════════════════════════════════════════════════════════
   C · el control: amb la regla vella, la S2 cau
   ══════════════════════════════════════════════════════════════════════════ */

test('Q5 · control negatiu: amb un bottom tàctil de 4.5rem, la S2 sí que toca', () => {
  const ambDefecte = { ...PANTALLES[1] };
  const boto = (() => {
    const ampleBoto = 108, altBoto = 44;
    const baix = 4.5 * REM;
    return { x0: ambDefecte.ample - dretAjuda - ampleBoto, y0: ambDefecte.alt - baix - altBoto, ample: ampleBoto, alt: altBoto };
  })();
  const planol = caixaPlanol(ambDefecte.ample, ambDefecte.alt);
  assert.equal(toca(boto, planol), true, 'si esta prova no detecta el defecte, no val per a res');
});

/* ══════════════════════════════════════════════════════════════════════════
   D · les dos xarxes de seguretat que ja hi havia
   ══════════════════════════════════════════════════════════════════════════ */

test('Q6 · amb el plànol obert el botó s’amaga (i el motor escriu aria-hidden)', () => {
  assert.ok(/body:has\(#minimapa_motor\[aria-hidden="false"\]\) #ui \.fets-tut-ajuda\{display:none\}/.test(css));
  assert.ok(/setAttribute\?\.\('aria-hidden',\s*actiu \? 'false' : 'true'\)/.test(motor));
});

test('Q7 · en menú obert el botó tampoc no ix (FETS ja en té un)', () => {
  assert.ok(/#ui\.fets-menu-obert \.fets-tut-ajuda\{display:none\}/.test(css));
});

test('Q8 · la pantalla estreta mana ella (la regla movedora seguix a arranjament.css)', () => {
  assert.ok(ajudaEstreta, 'no trobe la regla de .fets-tut-ajuda dins de ≤620 px');
  assert.ok(/left:\s*8px\s*!important/.test(ajudaEstreta), 'ha de fixar l esquerra');
  // El `bottom` pot ser el de h6z (--peu + 150px) o el del porter (calc de variables).
  // El que no pot passar és que desaparega o que perda el calc.
  assert.ok(/bottom:\s*calc\(.*var\(--.*\)\s*!important/.test(ajudaEstreta),
    'la regla estreta ha de seguir movent el botó amb un calc de variables i important');
  assert.ok(Number.isFinite(baixEstreta) && baixEstreta > 0,
    'no he pogut resoldre el bottom de la regla estreta a un número');
});

test('Q9 · a la pantalla que el porter va mesurar (412×915), el botó no toca el plànol', () => {
  const p = { ample: 412, alt: 915, tactil: true, estreta: true };
  const boto = caixaAjuda(p);
  const planol = caixaPlanol(p.ample, p.alt);
  assert.equal(toca(boto, planol), false,
    `botó ${descriu(boto)} · plànol ${descriu(planol)} · bottom resolt ${baixEstreta}px`);
  assert.ok(boto.y0 >= 0, 'el botó s ix per dalt: ' + descriu(boto));
});

test('Q10 · en apaisat de 620×480 el botó queda dins de pantalla i fora del plànol', () => {
  assert.ok(ajudaApaisada, 'falta la regla específica per a apaisat curt');
  assert.match(ajudaApaisada, /left:\s*8px\s*!important/);
  assert.match(ajudaApaisada, /bottom:\s*8px\s*!important/);
  const boto = caixaAjuda({ ample: 620, alt: 480, tactil: true, estreta: true });
  const planol = caixaPlanol(620, 480);
  assert.ok(boto.y0 >= 0 && boto.y0 + boto.alt <= 480,
    'en apaisat el botó queda a y=' + boto.y0.toFixed(0));
  assert.equal(toca(boto, planol), false,
    `botó ${descriu(boto)} · plànol ${descriu(planol)}`);
});
