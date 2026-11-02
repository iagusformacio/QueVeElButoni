import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { configuracioB14 } from '../src/jugabilitat/b14_final.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));

test('B14: victoria.caramelsMinim del nivell és l’override real del llindar', () => {
  const dades = {
    equilibri: json('equilibri.json'),
    nivell: { victoria: { caramelsMinim: 4 } },
  };
  assert.equal(configuracioB14({ dades }).caramelsMinim, 4);
  dades.nivell.victoria.caramelsMinim = 0.4;
  assert.equal(configuracioB14({ dades }).caramelsMinim, 1, 'el mínim continua sent un caramel');
});

test('B14: si el nivell no indica llindar, s’usa equilibri com a reserva', () => {
  const dades = {
    equilibri: json('equilibri.json'),
    nivell: { victoria: { onades: 3 } },
  };
  assert.equal(configuracioB14({ dades }).caramelsMinim, 1);
});
