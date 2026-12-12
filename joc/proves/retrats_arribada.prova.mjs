import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { MONSTRE } from '../src/nucli/contracte.js';
import { TargetaPresentacio, urlRetratPintat } from '../src/contingut/ui/targeta_presentacio.js';

const recurs = f => new URL(`../recursos/${f}`, import.meta.url);

test('tots els monstres tenen retrat pintat WebP local de menys de 500 KB', () => {
  for (const tipus of Object.values(MONSTRE)) {
    const cami = urlRetratPintat(tipus, '');
    assert.equal(cami, `retrats/retrat_${tipus}.webp`);
    assert.ok(statSync(recurs(cami)).size < 500_000, cami);
    const bytes = readFileSync(recurs(cami));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
  }
  assert.ok(statSync(recurs('iaia/iaia_explicant.webp')).size < 500_000);
});

test('la targeta real tria els retrats pintats de cada monstre i la Iaia', () => {
  for (const tipus of Object.values(MONSTRE)) {
    const api = new TargetaPresentacio({ t: () => '' });
    const caixes = new Map();
    api.capa = { querySelector(s) { if (!caixes.has(s)) caixes.set(s, {
      textContent: '', innerHTML: '', appendChild() {}, checked: false,
    }); return caixes.get(s); } };
    api.doc = { createElement: () => ({ dataset: {} }) };
    const camins = [];
    api._pintaImatge = (_caixa, cami) => camins.push(api.recursos + cami);
    api._pinta({ tipus, linies: [] });
    assert.deepEqual(camins, ['recursos/iaia/iaia_explicant.webp', `recursos/retrats/retrat_${tipus}.webp`]);
  }
});

test('si el fitxer falla, conserva el SVG de reserva', () => {
  const api = new TargetaPresentacio({});
  let error;
  const img = { complete: false, addEventListener(ev, fn) { if (ev === 'error') error = fn; } };
  const caixa = { innerHTML: '', querySelector: () => img };
  api._pintaImatge(caixa, urlRetratPintat('bubota', ''), () => '<svg>reserva</svg>');
  assert.match(caixa.innerHTML, /retrat_bubota\.webp/);
  error();
  assert.equal(caixa.innerHTML, '<svg>reserva</svg>');
});
