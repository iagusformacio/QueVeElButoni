/** T4 · el service worker precacheja tot el joc (la llista surt del disc, no a mà). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { llistaPrecache, blocPrecache } from '../eines/genera_precache.mjs';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..');
const sw = readFileSync(join(ARREL, 'sw.js'), 'utf8');

test('T4 · el bloc de sw.js és el que genera eines/genera_precache.mjs (no s’ha tocat a mà)', () => {
  assert.ok(sw.includes(blocPrecache()), 'sw.js desfasat: executa node eines/genera_precache.mjs');
});

test('T4 · cada fitxer precachejat existix al disc', () => {
  const falten = llistaPrecache().filter((r) => r !== './' && !existsSync(join(ARREL, r)));
  assert.deepEqual(falten, []);
});

test('T4 · tot el codi de src/ i el vendor són a la llista', () => {
  const llista = new Set(llistaPrecache());
  const cami = (dir) => readdirSync(join(ARREL, dir)).flatMap((n) => {
    const r = `${dir}/${n}`;
    return statSync(join(ARREL, r)).isDirectory() ? cami(r) : [r];
  });
  const codi = [...cami('src'), ...cami('vendor')].filter((r) => /\.(js|css)$/.test(r));
  const fora = codi.filter((r) => !llista.has(`./${r}`));
  assert.deepEqual(fora, [], 'fitxers de codi fora del precache');
});

test('T4 · la llista inclou les dades i l’àudio que el joc necessita sense xarxa', () => {
  const llista = llistaPrecache();
  for (const f of ['./index.html', './dades/textos_va.json', './dades/nivells/morella.json',
    './dades/nivells/peniscola.json', './recursos/so/musica/butoni_01_intro_joc.mp3']) {
    assert.ok(llista.includes(f), `manca ${f}`);
  }
});

test('T4 · les proves i les eines no entren al precache', () => {
  assert.equal(llistaPrecache().some((r) => /\/(proves|eines|demo)\//.test(r)), false);
});

