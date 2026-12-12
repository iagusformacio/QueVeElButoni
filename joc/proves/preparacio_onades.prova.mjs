/**
 * Temps de preparació de les onades (decisió de la persona, no es discutix).
 * ------------------------------------------------------------------------
 * La partida comença a les 20:00. Entre el començament de la partida i la 1a onada hi ha
 * com a màxim 10 min; entre la 1a i la 2a, 15 min; entre la 2a i la 3a i les següents, 20 min.
 * Mai més de 25 min, en cap nivell. La mesura és entre hores d'inici consecutives.
 * Aplica a tots els nivells: dades/nivell*.json i dades/nivells/*.json.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..', 'dades');
const INICI = 20 * 60;
const MAX_ABSOLUT = 25;
const MAX_PER_ONADA = [10, 15]; // la resta (3a i següents) tenen 20

const minuts = (h) => {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(h));
  assert.ok(m, `hora mal formada: ${h}`);
  return Number(m[1]) * 60 + Number(m[2]);
};

/** Tots els fitxers de nivell, amb l'índex de la campanya exclòs. */
function fitxersDeNivell() {
  const arrel = readdirSync(ARREL)
    .filter((n) => /^nivell.*\.json$/.test(n))
    .map((n) => join(ARREL, n));
  const dir = join(ARREL, 'nivells');
  const campanya = readdirSync(dir)
    .filter((n) => n.endsWith('.json') && n !== 'index.json')
    .map((n) => join(dir, n));
  return [...arrel, ...campanya];
}

/** Preparacions (en minuts) de cada onada, en ordre. */
function preparacions(nivell) {
  const hores = nivell.onades.map((o) => minuts(o.hora)).sort((a, b) => a - b);
  const prep = [];
  let anterior = INICI;
  for (const h of hores) {
    prep.push(h - anterior);
    anterior = h;
  }
  return prep;
}

const fitxers = fitxersDeNivell();
const amb_onades = fitxers
  .map((f) => ({ f, nivell: JSON.parse(readFileSync(f, 'utf8')) }))
  .filter((x) => Array.isArray(x.nivell.onades) && x.nivell.onades.length > 0);

test('preparació · hi ha almenys un nivell amb onades per comprovar', () => {
  assert.ok(amb_onades.length >= 1);
});

for (const { f, nivell } of amb_onades) {
  const nom = f.split(/[\\/]/).pop();

  test(`preparació · ${nom}: cap preparació supera 25 min`, () => {
    const prep = preparacions(nivell);
    prep.forEach((p, i) => {
      assert.ok(p > 0, `${nom}: l'onada ${i + 1} no és després de l'anterior (${p} min)`);
      assert.ok(p <= MAX_ABSOLUT, `${nom}: preparació de ${p} min abans de l'onada ${i + 1}`);
    });
  });

  test(`preparació · ${nom}: cada onada respecta el seu límit (10 / 15 / 20 min)`, () => {
    const prep = preparacions(nivell);
    prep.forEach((p, i) => {
      const limit = i < MAX_PER_ONADA.length ? MAX_PER_ONADA[i] : 20;
      assert.ok(p <= limit, `${nom}: ${p} min abans de l'onada ${i + 1} (límit ${limit})`);
    });
  });
}
