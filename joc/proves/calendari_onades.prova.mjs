/** R23 · totes les dades reals, també les noves que s'afegeixen al directori. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { minutsDeHora } from '../src/jugabilitat/onades.js';

const arrel = new URL('../dades/', import.meta.url);
const fitxers = [
  ...readdirSync(arrel).filter(f => /^nivell.*\.json$/.test(f)),
  ...readdirSync(new URL('nivells/', arrel)).filter(f => f.endsWith('.json')).map(f => `nivells/${f}`),
];

test('calendari: 10, 15 i màxim 20 minuts; mai més de 25', () => {
  let nivells = 0;
  for (const fitxer of fitxers) {
    const nivell = JSON.parse(readFileSync(new URL(fitxer, arrel), 'utf8'));
    if (!Array.isArray(nivell.onades) || !nivell.onades.length) continue;
    nivells++;
    let anterior = 0; // rellotge comença a les 20:00
    nivell.onades.forEach((onada, i) => {
      const minut = minutsDeHora(onada.hora), espera = minut - anterior;
      assert.ok(Number.isFinite(minut) && espera > 0 && espera <= 25, `${fitxer} onada ${i + 1}: espera ${espera}`);
      if (i === 0) assert.equal(espera, 10, fitxer);
      else if (i === 1) assert.equal(espera, 15, fitxer);
      else assert.ok(espera <= 20, `${fitxer} onada ${i + 1}: espera ${espera}`);
      anterior = minut;
    });
  }
  assert.ok(nivells >= 5, 'han de revisar-se Micalet i els quatre pobles');
});
