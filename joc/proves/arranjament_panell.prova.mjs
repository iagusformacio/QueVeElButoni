/** R23 · Contractes CSS; la geometria es comprova també amb Chromium. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const css = readFileSync(new URL('../src/contingut/ui/arranjament.css', import.meta.url), 'utf8');
const regles = css.slice(css.indexOf('/* R23:'));

test('R23 · ajuda a l’esquerra i allunyada de la Iaia i del minimapa', () => {
  assert.match(regles, /@media \(min-width: 621px\)[\s\S]*?\.fets-tut-ajuda\s*\{[^}]*left:\s*max\(8px,[^}]*right:\s*auto/);
  assert.match(regles, /@media \(max-width: 620px\) and \(min-height: 501px\)[\s\S]*?\.fets-tut-ajuda\s*\{[^}]*bottom:\s*min\(calc\(var\(--tactil-alt\) \+ 158px\)/);
});

test('R23 · els botons de compra caben i el contingut es pot desplaçar', () => {
  assert.match(regles, /\.fets-contingut\s*\{[^}]*flex-wrap:\s*wrap[^}]*overflow-x:\s*hidden[^}]*overflow-y:\s*auto/);
  assert.match(regles, /\.fets-contingut \.fets-element\s*\{[^}]*max-width:\s*100%[^}]*height:\s*auto[^}]*flex-wrap:\s*wrap[^}]*white-space:\s*normal/);
  assert.match(regles, /@media \(pointer: coarse\)[\s\S]*?\.fets-element\s*\{[^}]*min-height:\s*44px/);
  assert.match(regles, /\.fets-atraccio\s*\{[^}]*overflow-wrap:\s*anywhere/);
});
