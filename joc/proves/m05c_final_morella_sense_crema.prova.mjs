/**
 * proves/m05c_final_morella_sense_crema.prova.mjs — M-05c
 * La victòria de Morella no pot dur Cremà: ni flames a la targeta, ni làmina de
 * `pant_crema` per damunt de la festa, ni foc/explosió en celebrar.
 *
 *   node --test proves/m05c_final_morella_sense_crema.prova.mjs
 *
 * Les tres coses són les dos observacions d'ELENA2 a la revisió de M-05b:
 *   1. `afegirLaminaFinal()` tornava a posar `pant_crema` dins de la targeta;
 *   2. `celebrar()` emetia `foc` i `explosio` en qualsevol victòria.
 * I una tercera que vaig trobar llegint el codi:
 *   3. `pintar()` afegia `.fets-final-flames` (una flama animada) a TOTA victòria.
 *
 * I una trampa que cal no caure-hi: **no** es pot deduir «este nivell fa festa»
 * d'«este nivell té onades». Peníscola també en té tres i no és el Sexenni de
 * Morella. La festa només va si el nivell la declara a `final.pantalla`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import modulFinal, { IMATGES_FINAL, clauFonsFinal, hiHaCremà } from '../src/contingut/ui/final.js';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(readFileSync(join(arrel, 'dades', f), 'utf8'));
const morella = json('nivells/morella.json');
const peniscola = json('nivells/peniscola.json');

/** Document de mentida: prou per a `pintar()` i `aplicarFonsFinal()`. */
function docFals() {
  const creats = [];
  return {
    creats,
    getElementById: () => null,
    createElement(tag) {
      const el = {
        tag, className: '', style: {}, dataset: {}, children: [], textContent: '',
        addEventListener() {}, setAttribute() {},
        appendChild(f) { this.children.push(f); return f; },
        classList: {
          _c: new Set(),
          add(c) { this._c.add(c); },
          remove(c) { this._c.delete(c); },
          toggle(c, on) { if (on) this._c.add(c); else this._c.delete(c); },
          contains(c) { return this._c.has(c); },
        },
      };
      creats.push(el);
      return el;
    },
  };
}

function ctxAmb(nivell, { fx = [] } = {}) {
  return {
    dades: { nivell, textos: {} },
    estat: {
      nivell: { id: nivell?.id ?? 'x', fase: 'joc' },
      temps: { hora: 24, minut: 0 },
      estadistiques: {},
    },
    t: Object.assign((k) => k, { te: () => false }),
    bus: { emit(tipus, dades) { if (tipus === 'fx' || tipus === 'FX') fx.push(dades); }, on() {} },
    sales: { totes: () => [] },
    serveis: { obtenir: () => null },
  };
}

function arrelFalsa() {
  return {
    style: {}, dataset: {}, children: [],
    classList: {
      _c: new Set(),
      add(c) { this._c.add(c); },
      remove(c) { this._c.delete(c); },
      toggle(c, on) { if (on) this._c.add(c); else this._c.delete(c); },
      contains(c) { return this._c.has(c); },
    },
    replaceChildren(n) { this.children = [n]; },
  };
}

function finalNou(ctx, doc, arrel_) {
  return Object.assign(Object.create(Object.getPrototypeOf(modulFinal)), modulFinal, {
    ctx, doc, arrel: arrel_, servei: { mostrar() {} }, _estatImatges: new Map(),
  });
}

/** Recorre l'arbre de nodes creats i torna els classNames. */
function classes(node, out = []) {
  if (!node) return out;
  if (node.className) out.push(node.className);
  for (const f of node.children ?? []) classes(f, out);
  return out;
}

function pintarFinal(nivell, { resultat = 'victoria', fx = [] } = {}) {
  const doc = docFals();
  const arrel_ = arrelFalsa();
  const ctx = ctxAmb(nivell, { fx });
  const f = finalNou(ctx, doc, arrel_);
  f.pintar({ resultat, bunyols: 3, temps: 610, monstres: 12 });
  return { doc, arrel: arrel_, fx, classes: classes(arrel_.children[0]) };
}

/* ── 1 · Morella: ni flames ni làmina de Cremà ─────────────────────────────── */

test('1 · la victòria de Morella NO porta la flama de la Cremà', () => {
  const { classes: cs, arrel: a } = pintarFinal(morella);
  assert.ok(!cs.includes('fets-final-flames'), 'hi ha `.fets-final-flames` en la victòria de Morella');
  assert.equal(a.classList.contains('fets-crema'), false, 'i no ha de dur la classe `fets-crema`');
});

test('2 · la victòria de Morella NO pinta `pant_crema` dins de la targeta', () => {
  const { doc } = pintarFinal(morella);
  const urls = (doc.creats ?? [])
    .filter((e) => e.tag === 'img')
    .map((e) => e.src ?? '');
  assert.ok(!urls.some((u) => u.includes('pant_crema')), `hi ha una imatge de pant_crema: ${urls}`);
  assert.ok(!(doc.creats ?? []).some((e) => e.className === 'fets-final-ilustracio'),
    'hi ha la làmina interior, que taparia el fons del nivell');
});

test('3 · celebrar() a Morella no llança foc ni explosió', () => {
  const { fx } = pintarFinal(morella);
  const tipus = fx.map((e) => e.tipus);
  assert.ok(!tipus.includes('foc'), `s'ha llançat foc: ${tipus}`);
  assert.ok(!tipus.includes('explosio'), `s'ha llançat una explosió: ${tipus}`);
  assert.ok(tipus.includes('confeti'), 'però sí que ha de fer festa (confeti)');
});

test('4 · el fons de la victòria de Morella és el Sexenni', () => {
  const { arrel: a } = pintarFinal(morella);
  assert.ok(String(a.style.backgroundImage).includes('pant_sexenni'), a.style.backgroundImage);
  assert.equal(a.dataset.pantallaPintada, 'pant_sexenni');
});

/* ── 2 · Els altres nivells, com estaven ───────────────────────────────────── */

// Nivell sense onades i sense bloc `final`: el Micalet de tota la vida.
const generic = {
  id: 'prova', num: 9, nom: 'Nivell de prova', perola: { x: 20, z: 20 },
};

test('5 · un nivell sense bloc `final` ni onades continua amb pant_crema, flames i foc', () => {
  const { arrel: a, classes: cs, fx } = pintarFinal(generic);
  assert.ok(String(a.style.backgroundImage).includes('pant_crema'), a.style.backgroundImage);
  assert.ok(cs.includes('fets-final-flames'), 'la Cremà ha de continuar eixint ací');
  assert.equal(a.classList.contains('fets-crema'), true);
  assert.ok(fx.map((e) => e.tipus).includes('foc'), 'i el foc en celebrar');
  assert.ok(cs.includes('fets-final-ilustracio'), 'i la làmina de sempre');
});

test('6 · Peníscola (3 onades) NO rep la festa de Morella i, per P2, no té Cremà', () => {
  // Parany 1: deduir «festa» de «té onades» posaria el Sexenni de Morella a Peníscola.
  assert.equal(peniscola.onades.length, 3);
  /* v2 · CAIXA 02/11 · A h6z Peníscola no declarava fons i la prova podia fixar
     «pantalla === undefined». A h7b v3 **sí que en declara un** (`pant_peniscola`),
     i és millor així. La prova no ha de fixar l'absència: ha de comprovar que, si
     el nivell en declara un, és EL SEU (no el de Morella ni `pant_festa`) i que
     darrere no s'hi amaga la Cremà. Si no en declara cap, mana `pant_crema`. */
  const declarada = peniscola.final?.pantalla;
  const esperada = typeof declarada === 'string' && declarada.trim() ? declarada.trim() : IMATGES_FINAL.victoria;
  assert.equal(clauFonsFinal({ dades: { nivell: peniscola } }, true), esperada);
  const { arrel: a, classes: cs, fx } = pintarFinal(peniscola);
  assert.ok(String(a.style.backgroundImage).includes(esperada), a.style.backgroundImage);
  assert.ok(!String(a.style.backgroundImage).includes('pant_sexenni'));
  assert.ok(!String(a.style.backgroundImage).includes('pant_festa'));
  if (esperada !== IMATGES_FINAL.victoria) {
    assert.ok(!String(a.style.backgroundImage).includes('pant_crema'), 'el fons propi no pot dur la Cremà a sota');
  }
  // Parany 2: `PROGRES` v301 diu «un nivell d'onades mai acaba en Cremà».
  assert.equal(hiHaCremà(peniscola), false);
  assert.ok(!cs.includes('fets-final-flames'), 'ni flames');
  assert.ok(!(fx ?? []).map((e) => e.tipus).includes('foc'), 'ni foc');
});

test('7 · la derrota no canvia: pant_derrota, sense flames ni celebració', () => {
  const { arrel: a, classes: cs, fx } = pintarFinal(morella, { resultat: 'derrota' });
  assert.ok(String(a.style.backgroundImage).includes('pant_derrota'), a.style.backgroundImage);
  assert.ok(!cs.includes('fets-final-flames'));
  assert.equal(a.classList.contains('fets-crema'), false);
  assert.equal(fx.length, 0, 'en perdre no es celebra res');
});

test('8 · `pant_festa` existix com a clau, però només s’usa si el nivell la declara', () => {
  assert.equal(IMATGES_FINAL.festa, 'pant_festa');
  // I la regla de la Cremà, en orde: el nivell mana; si no diu res, onades = no Cremà.
  assert.equal(hiHaCremà({ final: { cinematica: null } }), false);
  assert.equal(hiHaCremà({ final: { cinematica: 'crema' } }), true);
  assert.equal(hiHaCremà({ final: {}, victoria: { onades: 3 } }), false);
  assert.equal(hiHaCremà({ victoria: { onades: 3 } }), false);
  assert.equal(hiHaCremà({ objectiu: { onades: 2 } }), false);
  assert.equal(hiHaCremà({ onades: [{}, {}] }), false);
  assert.equal(hiHaCremà(generic), true, 'un nivell normal continua cremant');
  assert.equal(clauFonsFinal({ dades: { nivell: generic } }, true), 'pant_crema');
  assert.equal(clauFonsFinal({ dades: { nivell: { final: { pantalla: 'pant_festa' } } } }, true), 'pant_festa');
  assert.equal(clauFonsFinal({ dades: { nivell: morella } }, true), 'pant_sexenni');
  assert.equal(clauFonsFinal({ dades: { nivell: morella } }, false), 'pant_derrota');
});
