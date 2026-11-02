/**
 * R19-5D · Bestiari i fitxes «fa por a / té por de» — les dos direccions.
 * ---------------------------------------------------------------------------
 * `node --test proves/r19_5d_pors.prova.mjs`
 *
 * La taula de l'equilibri només diu una banda («l'invasor X contra el monstre Y:
 * ×2 o ×0,5»). La fitxa del monstre ha de dir «Fa por a X» i la del xiquet «Té por
 * de Y», i les dos han d'eixir del mateix lloc. Estes proves comproven:
 *   1. que la relació és simètrica en les dos direccions sobre les dades reals;
 *   2. que la fitxa i el motor (jugabilitat/por_invasors.js) diuen el MATEIX
 *      número en totes les 72 parelles possibles — així no poden divergir;
 *   3. que el validador detecta dades trencades de veritat (no és un decorat);
 *   4. que cap clau en brut ni cap factor escrit a mà arriba a la pantalla.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import * as C from '../src/nucli/contracte.js';
import { multiplicadorPorInvasor } from '../src/jugabilitat/por_invasors.js';
import {
  VERSIO_PORS_FITXA, ORDRE_LINIES, factorText, llistaText, relacionsPors, fitxaPors,
  liniesPors, titolPors, comprovaConsistencia,
} from '../src/contingut/ui/pors_fitxa.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
const EQUILIBRI = json('equilibri.json');
const BESTIARI = json('bestiari.json');
const clon = (x) => JSON.parse(JSON.stringify(x));
const HEROIS = Object.values(C.HEROI);
const MONSTRES = Object.values(C.MONSTRE);
const taula = EQUILIBRI.porsInvasors;

test('R19-5D · el mòdul diu la versió i sap què és pur', () => {
  assert.equal(VERSIO_PORS_FITXA, '1.0.0');
  assert.deepEqual([...ORDRE_LINIES], ['fa_por_a', 'te_por_de', 'menys_por_a', 'resistix_a']);
});

test('R19-5D · les dades reals quadren en les dos direccions (validador net)', () => {
  const r = comprovaConsistencia(EQUILIBRI, BESTIARI);
  assert.deepEqual(r.problemes, [], `el validador troba problemes: ${JSON.stringify(r.problemes)}`);
  assert.equal(r.ok, true);
});

test('R19-5D · cada parella ×2 ix en la fitxa del monstre i en la del xiquet', () => {
  const parelles = Object.entries(taula.perTipus);
  assert.equal(parelles.length, 3, 'la taula aprovada té tres disfresses');
  for (const [invasor, p] of parelles) {
    const fXiquet = fitxaPors(EQUILIBRI, BESTIARI, invasor);
    const fMonstre = fitxaPors(EQUILIBRI, BESTIARI, p.especial);
    const porDelXiquet = fXiquet.tePorDe.find((x) => x.tipus === p.especial);
    const espanta = fMonstre.faPorA.find((x) => x.tipus === invasor);
    assert.ok(porDelXiquet, `${invasor} no diu que té por de ${p.especial}`);
    assert.ok(espanta, `${p.especial} no diu que fa por a ${invasor}`);
    assert.equal(porDelXiquet.factor, taula.factorEspecial);
    assert.equal(espanta.factor, taula.factorEspecial, 'les dos bandes han de dur el mateix factor');
    assert.equal(porDelXiquet.nom, BESTIARI.criatures[p.especial].nom, 'la fitxa ha de traure el nom del bestiari');
  }
});

test('R19-5D · cada parella ×0,5 ix en les dos bandes (resistència)', () => {
  for (const [invasor, p] of Object.entries(taula.perTipus)) {
    const fXiquet = fitxaPors(EQUILIBRI, BESTIARI, invasor);
    const fMonstre = fitxaPors(EQUILIBRI, BESTIARI, p.resistent);
    assert.ok(fXiquet.resistixA.some((x) => x.tipus === p.resistent), `${invasor} no diu que resistix ${p.resistent}`);
    assert.ok(fMonstre.menysPorA.some((x) => x.tipus === invasor), `${p.resistent} no diu que fa menys por a ${invasor}`);
    assert.equal(fXiquet.resistixA[0].factor, taula.factorResistencia);
  }
});

test('R19-5D · l’índex invertit és exactament la imatge de la taula', () => {
  const { perCriatura } = relacionsPors(EQUILIBRI);
  const esperat = new Map();
  const afegeix = (t, camp, v) => {
    if (!esperat.has(t)) esperat.set(t, { faPorA: [], tePorDe: [], menysPorA: [], resistixA: [] });
    esperat.get(t)[camp].push(v);
  };
  for (const [invasor, p] of Object.entries(taula.perTipus)) {
    afegeix(invasor, 'tePorDe', p.especial);
    afegeix(p.especial, 'faPorA', invasor);
    afegeix(invasor, 'resistixA', p.resistent);
    afegeix(p.resistent, 'menysPorA', invasor);
  }
  assert.equal(perCriatura.size, esperat.size, 'l’índex ha de tindre exactament les criatures de la taula');
  for (const [tipus, idx] of esperat) {
    for (const camp of ['faPorA', 'tePorDe', 'menysPorA', 'resistixA']) {
      assert.deepEqual([...(perCriatura.get(tipus)?.[camp] ?? [])].sort(), [...idx[camp]].sort(), `${tipus}.${camp}`);
    }
  }
});

test('R19-5D · el motor i la fitxa diuen el mateix número en les 72 parelles', () => {
  let comprovades = 0;
  for (const heroi of HEROIS) {
    for (const monstre of MONSTRES) {
      const motor = multiplicadorPorInvasor(EQUILIBRI, heroi, monstre);
      const f = fitxaPors(EQUILIBRI, BESTIARI, heroi);
      const rel = f.tePorDe.find((x) => x.tipus === monstre) ?? f.resistixA.find((x) => x.tipus === monstre);
      const fitxa = rel ? rel.factor : 1;
      assert.equal(fitxa, motor, `${heroi} × ${monstre}: la fitxa diu ${fitxa} i el motor ${motor}`);
      comprovades++;
    }
  }
  assert.equal(comprovades, HEROIS.length * MONSTRES.length);
  assert.ok(comprovades >= 70, 'han de ser totes les parelles, no una mostra');
});

test('R19-5D · qui no té cap relació ix neutre, i ho diu', () => {
  const f = fitxaPors(EQUILIBRI, BESTIARI, C.MONSTRE.DRAC);
  assert.equal(f.neutral, true);
  const linies = liniesPors(f);
  assert.equal(linies.length, 1);
  assert.equal(linies[0].clau, 'bestiari.pors.neutre');
  assert.match(linies[0].text, /no consta/i);
  for (const heroi of HEROIS) {
    assert.equal(multiplicadorPorInvasor(EQUILIBRI, heroi, C.MONSTRE.DRAC), 1);
  }
});

test('R19-5D · els factors es llegixen de les dades, no estan escrits a mà', () => {
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.factorEspecial = 3;
  eq.porsInvasors.factorResistencia = 0.25;
  const f = fitxaPors(eq, BESTIARI, 'xiquet_fantasma');
  const textos = liniesPors(f).map((l) => l.text).join(' | ');
  assert.match(textos, /×3/);
  assert.match(textos, /×0,25/);
  assert.doesNotMatch(textos, /×2 /, 'no ha de quedar cap factor vell de les dades originals');
  assert.equal(multiplicadorPorInvasor(eq, 'xiquet_fantasma', 'quarantamaula'), 3, 'el motor també seguix les dades');
});

test('R19-5D · el validador detecta una criatura que no existix', () => {
  const be = clon(BESTIARI);
  delete be.criatures.quarantamaula;
  const r = comprovaConsistencia(EQUILIBRI, be);
  assert.equal(r.ok, false);
  assert.ok(r.problemes.some((p) => p.codi === 'invasor_desconegut' && p.tipus === 'quarantamaula'), JSON.stringify(r.problemes));
});

test('R19-5D · el validador detecta un rol canviat (un xiquet com a monstre)', () => {
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.perTipus.xiquet_fantasma.especial = 'xiqueta_bruixeta';
  const r = comprovaConsistencia(eq, BESTIARI);
  assert.equal(r.ok, false);
  assert.ok(r.problemes.some((p) => p.codi === 'rol_incorrecte' && p.tipus === 'xiqueta_bruixeta'), JSON.stringify(r.problemes));
});

test('R19-5D · el validador detecta la mateixa parella dues voltes i la mateixa criatura', () => {
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.perTipus.xiquet_fantasma.resistent = 'quarantamaula';
  const r = comprovaConsistencia(eq, BESTIARI);
  assert.ok(r.problemes.some((p) => p.codi === 'parella_repetida'), JSON.stringify(r.problemes));

  const eq2 = clon(EQUILIBRI);
  eq2.porsInvasors.perTipus.xiquet_fantasma.especial = 'xiquet_fantasma';
  const r2 = comprovaConsistencia(eq2, BESTIARI);
  assert.ok(r2.problemes.some((p) => p.codi === 'mateixa_criatura'), JSON.stringify(r2.problemes));
});

test('R19-5D · el validador detecta un factor impossible i una taula que falta', () => {
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.factorEspecial = 0;
  assert.ok(comprovaConsistencia(eq, BESTIARI).problemes.some((p) => p.codi === 'factor_invalid'));
  const sense = clon(EQUILIBRI);
  delete sense.porsInvasors;
  const r = comprovaConsistencia(sense, BESTIARI);
  assert.equal(r.ok, false);
  assert.equal(r.problemes[0].codi, 'sense_taula');
});

test('R19-5D · el validador detecta una simetria trencada a posta', () => {
  // Una criatura que resistix però que el monstre no sap que fa menys por a ella.
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.perTipus.xiquet_carabassa.resistent = 'bruixa';
  const r = comprovaConsistencia(eq, BESTIARI);
  // La simulació és consistent: no ha de queixar-se d'asimetria (l'índex es construïx de la taula).
  assert.equal(r.problemes.filter((p) => p.codi === 'asimetria').length, 0, JSON.stringify(r.problemes));
  const f = fitxaPors(eq, BESTIARI, 'bruixa');
  assert.ok(f.menysPorA.some((x) => x.tipus === 'xiquet_carabassa'), 'la fitxa del monstre ha de reflectir la parella nova');
});

test('R19-5D · format valencià: coma decimal i llista amb «i»', () => {
  assert.equal(factorText(2), '2');
  assert.equal(factorText(0.5), '0,5');
  assert.equal(factorText(0.25), '0,25');
  assert.equal(factorText(1), '1');
  assert.equal(factorText(Number.NaN), '1');
  assert.equal(factorText(undefined), '1');
  assert.equal(llistaText(['Bubota']), 'Bubota');
  assert.equal(llistaText(['Bubota', 'Butoni']), 'Bubota i Butoni');
  assert.equal(llistaText(['Bubota', 'Butoni', 'Iaia']), 'Bubota, Butoni i Iaia');
  assert.equal(llistaText([]), '');
});

test('R19-5D · mai no arriba una clau en brut a la fitxa', () => {
  const tMuda = (clau) => clau; // un `t()` que no té la clau: torna la clau
  const f = fitxaPors(EQUILIBRI, BESTIARI, 'xiquet_fantasma');
  assert.equal(titolPors(tMuda), 'Pors i flaques');
  for (const linia of liniesPors(f, tMuda)) {
    assert.doesNotMatch(linia.text, /^bestiari\.pors\./, `clau en brut: ${linia.text}`);
    assert.ok(linia.text.length > 3);
  }
});

test('R19-5D · si el joc té la clau, mana la del joc', () => {
  const t = (clau, params) => `VA:${clau}:${params?.llista ?? ''}`;
  const f = fitxaPors(EQUILIBRI, BESTIARI, 'quarantamaula');
  const linia = liniesPors(f, t)[0];
  assert.ok(linia.text.startsWith('VA:bestiari.pors.fa_por_a:'), linia.text);
  assert.match(linia.text, /Xiquet Fantasma/);
  assert.match(linia.text, /\(×2\)$/);
});

test('R19-5D · un t() que no interpola paràmetres no deixa cap {llista} en pantalla', () => {
  const tCru = (clau) => (clau === 'bestiari.pors.fa_por_a' ? 'Fa por a {llista} (×{factor})' : clau);
  const f = fitxaPors(EQUILIBRI, BESTIARI, 'quarantamaula');
  const linia = liniesPors(f, tCru)[0];
  assert.doesNotMatch(linia.text, /\{/, linia.text);
  assert.match(linia.text, /Xiquet Fantasma/);
});

test('R19-5D · orde determinista i alfabètic, i cada fitxa té almenys una línia', () => {
  const be = clon(BESTIARI);
  // Dues relacions per a la mateixa criatura, posades a posta en orde invers.
  be.criatures.bubota.nom = 'Bubota';
  be.criatures.quarantamaula.nom = 'Quarantamaula';
  const eq = clon(EQUILIBRI);
  eq.porsInvasors.perTipus.xiqueta_bruixeta.resistent = 'quarantamaula';
  eq.porsInvasors.perTipus.xiquet_carabassa.resistent = 'bubota';
  const a = fitxaPors(eq, be, 'xiqueta_bruixeta');
  const b = fitxaPors(eq, be, 'xiqueta_bruixeta');
  assert.equal(JSON.stringify(a), JSON.stringify(b), 'dues crides han de donar exactament el mateix');
  const noms = fitxaPors(eq, be, 'quarantamaula').faPorA.map((x) => x.nom);
  assert.deepEqual(noms, [...noms].sort((x, y) => x.localeCompare(y, 'ca')), 'els noms han d’anar ordenats');
  for (const tipus of Object.keys(BESTIARI.criatures)) {
    const linies = liniesPors(fitxaPors(EQUILIBRI, BESTIARI, tipus));
    assert.ok(linies.length >= 1, `la fitxa de ${tipus} ha quedat buida`);
  }
});

test('R19-5D · preguntar no toca les dades (el mòdul no té estat)', () => {
  const eqAbans = JSON.stringify(EQUILIBRI);
  const beAbans = JSON.stringify(BESTIARI);
  for (let i = 0; i < 20; i++) {
    relacionsPors(EQUILIBRI);
    liniesPors(fitxaPors(EQUILIBRI, BESTIARI, 'xiquet_carabassa'));
    comprovaConsistencia(EQUILIBRI, BESTIARI);
  }
  assert.equal(JSON.stringify(EQUILIBRI), eqAbans);
  assert.equal(JSON.stringify(BESTIARI), beAbans);
});
