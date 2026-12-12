/**
 * Targeta «Ha arribat pel Pou»: cada retrat i la Iaia són WebP pintats de `recursos/`
 * (no SVG de reserva). Comprova que els fitxers existixen, que pesen menys de 500 KB i
 * que el mòdul passa la ruta de `recursos/`.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { statSync, existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import { RETRATS, IAIA_CARD } from '../src/contingut/ui/targeta_presentacio.js';

const joc = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const rec = resolve(joc, 'recursos');

test('la Bubota té retrat pintat (retrat_bubota.webp) i pesa menys de 500 KB', () => {
  const f = resolve(rec, 'retrats/retrat_bubota.webp');
  assert.ok(existsSync(f), 'falta retrat_bubota.webp');
  assert.ok(statSync(f).size < 500 * 1024);
});

test('cada tipus de la targeta té el seu WebP pintat, de menys de 500 KB', () => {
  for (const tipus of Object.keys(RETRATS)) {
    const f = resolve(rec, 'retrats', `retrat_${tipus}.webp`);
    assert.ok(existsSync(f), `falta retrat_${tipus}.webp`);
    assert.ok(statSync(f).size < 500 * 1024, `${tipus} pesa més de 500 KB`);
  }
});

test('la Iaia de la targeta és iaia_explicant.webp pintada', () => {
  assert.equal(IAIA_CARD, 'iaia_explicant');
  assert.ok(existsSync(resolve(rec, 'iaia', IAIA_CARD + '.webp')));
});

test('el mòdul passa la ruta de recursos i no hi ha reserva SVG a la targeta', () => {
  const modul = readFileSync(resolve(joc, 'src/contingut/ui/targeta_presentacio_modul.js'), 'utf8');
  assert.match(modul, /new URL\('\.\.\/\.\.\/\.\.\/recursos\/', import\.meta\.url\)/);
  const peça = readFileSync(resolve(joc, 'src/contingut/ui/targeta_presentacio.js'), 'utf8');
  assert.doesNotMatch(peça, /svgRetrat\(tipus, 132\)|svgIaia\(this\.expressio/);
});
