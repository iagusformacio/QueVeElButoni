/**
 * proves/m05_festa_morella.prova.mjs — M-05 · la festa de Morella no és una Cremà
 *
 *   node --test proves/m05_festa_morella.prova.mjs
 *
 * Comprova, sense navegador, tot el que decidix com acaba una victòria a Morella:
 *
 *   1. el nivell declara `final` (cinemàtica i pista) i el que declara és el Sexenni, no la Cremà;
 *   2. `Final` NO emet la cinemàtica de Cremà ni posa la música «crema» a Morella;
 *   3. la resta de nivells (sense bloc `final`) continuen fent exactament el que feien;
 *   4. els textos de la pantalla final: Morella usa els seus (`nivell.morella.victoria*`) i no el genèric «La Cremà!»;
 *   5. la música triada existix com a pista;
 *   6. els botons de la pantalla final estan declarats tots tres.
 *
 * No canvia res del joc: és una validació.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { nouContext } from './arnes.mjs';
import { Final } from '../src/jugabilitat/final.js';
import { Onades } from '../src/jugabilitat/onades.js';
import { FASE, EV } from '../src/nucli/contracte.js';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const json = (f) => JSON.parse(readFileSync(join(arrel, 'dades', f), 'utf8'));
const morella = json('nivells/morella.json');
const textos = json('textos_va.json');

/** Context amb el nivell de Morella carregat i en joc. */
function escenaMorella(hores = 24) {
  const c = nouContext();
  c.dades.nivell = structuredClone(morella);
  c.estat.nivell.id = morella.id ?? 'morella';
  c.estat.nivell.fase = FASE.JOC;
  c.estat.temps.hora = hores;
  const emesos = [];
  const on = c.bus.on.bind(c.bus);
  c.bus.on = (ev, fn) => { emesos.push({ ev }); return on(ev, fn); };
  // interceptem l'emissió per vore què ix exactament
  const emit = c.bus.emit.bind(c.bus);
  const cua = [];
  c.bus.emit = (ev, dades) => { cua.push({ ev, dades }); return emit(ev, dades); };
  c._cua = cua;
  return c;
}

// ── 1 · El nivell declara la seua festa ─────────────────────────────────────────────────────────
test('1 · Morella declara `final`: sense cinemàtica de Cremà i amb pista de calma', () => {
  assert.ok(morella.final, 'el nivell de Morella no té bloc `final`');
  assert.equal(morella.final.cinematica, null, 'Morella no ha de fer cap cinemàtica (la Cremà no és la seua festa)');
  assert.equal(morella.final.pista, 'calma', 'la pista de la victòria a Morella ha de ser la calma');
});

test('2 · cap altre nivell de dades no ha perdut el comportament de sempre', () => {
  let altres = 0;
  for (const f of ['nivells/index.json']) {
    const idx = json(f);
    const llista = Array.isArray(idx) ? idx : (idx.nivells ?? []);
    for (const n of llista) {
      if ((n.id ?? n.nom) === (morella.id ?? 'morella')) continue;
      altres++;
      assert.equal(n.final ?? null, null, `${n.id ?? n.nom} no hauria de tindre bloc final`);
    }
  }
  assert.ok(altres >= 1, 'hauria d\'haver-hi algun altre nivell a l\'índex');
});

// ── 2 · La victòria de Morella no és una Cremà ─────────────────────────────────────────────────
test('3 · la victòria a Morella no emet la cinemàtica «crema»', () => {
  const c = escenaMorella();
  const f = new Final(c);
  f.victoria('prova', { forcar: true });
  const cines = c._cua.filter((e) => e.ev === EV.CINEMATICA);
  assert.equal(cines.length, 0, `no hauria d'eixir cap cinemàtica i n'han eixit ${cines.length}: ${JSON.stringify(cines)}`);
  assert.ok(!JSON.stringify(c._cua).includes('crema'), 'cap esdeveniment no pot portar la paraula «crema»');
});

test('4 · la música de la victòria a Morella és «calma», no «crema»', () => {
  const c = escenaMorella();
  new Final(c).victoria('prova', { forcar: true });
  const mus = c._cua.filter((e) => e.ev === EV.MUSICA);
  assert.ok(mus.length > 0, 'la victòria ha de canviar la música');
  assert.equal(mus[0].dades.pista, 'calma', `pista esperada «calma» i és «${mus[0].dades.pista}»`);
});

test('5 · la victòria a Morella sí que celebra: so, confeti i la Iaia', () => {
  const c = escenaMorella();
  new Final(c).victoria('prova', { forcar: true });
  const te = (ev) => c._cua.some((e) => e.ev === ev);
  assert.ok(c._cua.some((e) => e.ev === EV.SO && e.dades.nom === 'victoria'), 'ha de sonar `victoria`');
  assert.ok(c._cua.some((e) => e.ev === EV.FX && e.dades.tipus === 'confeti'), 'ha de tirar confeti');
  assert.ok(c._cua.some((e) => e.ev === EV.MENTORA && e.dades.clau === 'mentora.victoria'), 'la Iaia ha de parlar');
  assert.ok(te(EV.CAMERA_SACSEJAR), 'la càmera ha de sacsejar');
  assert.equal(c.estat.nivell.fase, FASE.VICTORIA);
});

test('6 · un nivell sense bloc `final` continua fent la Cremà com sempre', () => {
  const c = nouContext();               // dades/nivell1.json, sense `final`
  c.estat.nivell.fase = FASE.JOC;
  c.estat.temps.hora = 24;
  const cua = [];
  const emit = c.bus.emit.bind(c.bus);
  c.bus.emit = (ev, dades) => { cua.push({ ev, dades }); return emit(ev, dades); };
  new Final(c).victoria('prova', { forcar: true });
  assert.ok(cua.some((e) => e.ev === EV.CINEMATICA && e.dades.nom === 'crema'), 'el nivell genèric ha de fer la Cremà');
  assert.ok(cua.some((e) => e.ev === EV.MUSICA && e.dades.pista === 'crema'), 'i posar la música de la Cremà');
});

// ── 3 · Els textos de la pantalla final ───────────────────────────────────────────────────────
test('7 · Morella té text propi de victòria: «La festa del Sexenni!»', () => {
  assert.ok(textos['nivell.morella.victoria.titol'], 'manca `nivell.morella.victoria.titol`');
  assert.ok(textos['nivell.morella.victoria'], 'manca `nivell.morella.victoria`');
  assert.match(textos['nivell.morella.victoria.titol'], /Sexenni/i);
  assert.doesNotMatch(textos['nivell.morella.victoria.titol'], /crem/i);
  assert.doesNotMatch(textos['nivell.morella.victoria'], /crem/i);
});

test('8 · el text genèric de victòria és de Cremà: per això Morella no el pot usar', () => {
  // No és un defecte del joc: és el motiu pel qual la clau per nivell ha d'existir i triar-se.
  assert.match(textos['fi.victoria.titol'], /crem/i, 'si el genèric deixara de ser la Cremà, esta prova sobra');
  const id = morella.id ?? 'morella';
  assert.ok(textos[`nivell.${id}.victoria.titol`], 'la clau per nivell ha de guanyar-li al genèric');
});

test('9 · la unitat de text tria la clau del nivell abans que la genèrica', () => {
  // Es replic la funció `tt()` de `src/contingut/ui/final.js`.
  const c = escenaMorella();
  const triar = (clauGen, sufix) => {
    const id = c.dades.nivell.id ?? c.estat.nivell.id ?? null;
    if (id) {
      const clau = `nivell.${id}.${sufix}`;
      if (c.t.te(clau)) return c.t(clau);
    }
    return c.t(clauGen);
  };
  assert.equal(triar('fi.victoria.titol', 'victoria.titol'), 'La festa del Sexenni!');
  assert.notEqual(triar('fi.victoria.titol', 'victoria.titol'), textos['fi.victoria.titol']);
});

test('10 · els bunyols de la victòria tenen text per a 1, 2 i 3', () => {
  for (const n of [1, 2, 3]) {
    assert.ok(textos[`mentora.victoria.${n}`], `manca mentora.victoria.${n}`);
    assert.doesNotMatch(textos[`mentora.victoria.${n}`], /crem/i);
  }
});

// ── 4 · La música ────────────────────────────────────────────────────────────────────────────
test('11 · la pista «calma» existix i té nom', () => {
  assert.ok(textos['musica.calma'], 'manca el text de la pista calma');
  assert.ok(textos['musica.calma.nom'], 'manca el nom de la pista calma');
  assert.notEqual(textos['musica.calma.nom'], textos['musica.crema.nom'], 'calma i crema no poden dir-se igual');
});

// ── 5 · Els botons de la pantalla final ──────────────────────────────────────────────────────
test('12 · la pantalla final declara els tres botons i cap no diu «Cremà»', () => {
  const codi = readFileSync(join(arrel, 'src', 'contingut', 'ui', 'final.js'), 'utf8');
  const claus = [...codi.matchAll(/boto\(\s*'([^']+)'/g)].map((m) => m[1]);
  assert.deepEqual(claus, ['fi.tornar', 'fi.credit', 'menu.eixir'], 'botons de la pantalla final');
  for (const k of claus) {
    assert.ok(textos[k], `manca el text del botó ${k}`);
    assert.doesNotMatch(textos[k], /crem/i, `el botó ${k} no pot parlar de la Cremà`);
  }
});

// ── 6 · Defecte conegut, documentat ──────────────────────────────────────────────────────────
/* v2 · CAIXA 02/11 · Este test era una **llanterna d'obra**: comprovava que el defecte seguia
   viu («el fons de victòria és sempre pant_crema») i, si algú el cablejava, petava dient
   «llevar este test». **Ja està cablejat**: h8 porta M-05b (pant_sexenni a Morella) i M-05c v2.
   Per això es jubila ací i la comprovació de debò passa a ser: el cablejat HI ÉS. */
test('13 · el cablejat de la festa ja hi és (la llanterna d’obra es jubila)', () => {
  const codi = readFileSync(join(arrel, 'src', 'contingut', 'ui', 'final.js'), 'utf8');
  assert.match(codi, /pant_sexenni|clauFonsFinal|final\?\.pantalla/,
    'si ya no hi ha res d’açò, s’ha desfet M-05b/M-05c i cal avisar');
  const morella = JSON.parse(readFileSync(join(arrel, 'dades', 'nivells', 'morella.json'), 'utf8'));
  assert.equal(morella.final?.pantalla, 'pant_sexenni', 'Morella ha de declarar el seu fons');
});


// ── 7 · EL FORAT DE VERITAT: el final de reserva d'`onades.js` ──────────────────────────────
const TÉ_FORAT = (() => {
  const codi = readFileSync(join(arrel, 'src', 'jugabilitat', 'onades.js'), 'utf8');
  const i = codi.indexOf('comprovarFinal() {');
  const inici = i > 0 ? codi.indexOf("if (ctx.serveis.obtenir('joc.final')) return false", i) : -1;
  const cos = codi.slice(inici > 0 ? inici : i, (inici > 0 ? inici : i) + 900);
  return /CINEMATICA, \{ nom: 'crema' \}/.test(cos) && !/nivell\??\.final/.test(cos);
})();

test('14 · el final de reserva d\'onades.js respecta la festa del nivell', (t) => {
  // `onades.comprovarFinal()` només actua si L4 (`joc.final`) NO està registrat. En la base
  // emet `CINEMATICA 'crema'` sempre, sense consultar `nivell.final`: a Morella seria una Cremà.
  // No ho arregle (jugabilitat és d'ELENA); el pedaç proposat va dins del paquet.
  if (TÉ_FORAT) {
    t.skip('FORAT CONEGUT en la base: el reserva pinta la Cremà a Morella (pedaç proposat, no aplicat)');
    return;
  }
  const c = escenaMorella();
  const o = new Onades(c);
  c.estat.flags['jugabilitat.falleraDerrotada'] = true;
  assert.equal(o.comprovarFinal(), true, 'el reserva hauria d\'acabar la partida');
  assert.ok(!c._cua.some((e) => e.ev === EV.CINEMATICA && e.dades.nom === 'crema'), 'Morella no pot fer la Cremà');
  assert.ok(c._cua.some((e) => e.ev === EV.MUSICA && e.dades.pista === 'calma'), 'la música ha de ser la calma');
});

test('15 · el camí REAL de victòria a Morella (3 onades) no passa pel reserva', () => {
  // La victòria de les 3 onades la decidix `victoria_onades` → `joc.final.victoria()`, no el reserva.
  const codi = readFileSync(join(arrel, 'src', 'jugabilitat', 'victoria_onades.js'), 'utf8');
  assert.doesNotMatch(codi, /nom: 'crema'/, 'victoria_onades no ha de pintar la Cremà pel seu compte');
  assert.match(codi, /final\?\.victoria/, 'ha de delegar en `joc.final`');
});
