/**
 * PROVA · ×5 autoritzat (CLAUDE 30/10 10:58) · PROFESSOR
 * ------------------------------------------------------------------
 * `posarVelocitat()` topava a 3 i ELENA no podia provar la persistència a ×5
 * per la via pública. Ara el sostre és 5. Esta prova fixa el contracte:
 *
 *   1. `posarVelocitat(5)` deixa l'estat a 5 i emet `JOC_VELOCITAT` amb 5.
 *   2. El sostre es respecta: 6, 99 i valors rars cauen a 5; 0 i negatius a 1.
 *   3. Els valors intermedis (2, 4) entren tal qual: el botó del HUD puja d'un en un.
 *   4. **La persistència que demana Claude:** a ×5, un tic de rellotge avança el
 *      temps de joc cinc voltes més que a ×1, i pausar no perd res.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { Bucle } from '../src/nucli/index.js';
import defaultMods from '../src/jugabilitat/index.js';
import { EV } from '../src/nucli/contracte.js';

function partida() {
  const c = nouContext({ llavor: 7 });
  for (const m of defaultMods) m.init?.(c);
  c.iniciarPartida();
  return c;
}

test('×5 entra a l\'estat i s\'anuncia per l\'esdeveniment', () => {
  const c = partida();
  const vists = [];
  c.bus.on(EV.JOC_VELOCITAT, (d) => vists.push(d.velocitat));
  c.posarVelocitat(5);
  assert.equal(c.estat.temps.velocitat, 5);
  assert.deepEqual(vists, [5]);
});

test('el sostre és 5 i el mínim 1, sense forats', () => {
  const c = partida();
  for (const [entra, ix] of [[6, 5], [99, 5], [5, 5], [4, 4], [3, 3], [2, 2], [1, 1], [0, 1], [-7, 1], [NaN, 1]]) {
    c.posarVelocitat(entra);
    assert.equal(c.estat.temps.velocitat, ix, `posarVelocitat(${entra}) ha de deixar ${ix}`);
  }
});

test('a ×5 el rellotge de joc corre cinc voltes més que a ×1', () => {
  const mesura = (velocitat) => {
    const c = partida();
    c.posarVelocitat(velocitat);
    const b = new Bucle(c, defaultMods);
    const t0 = c.estat.temps.segons;
    // `pas()` és el que aplica la velocitat; `tick()` és un tic de simulació cru.
    // 600 fotogrames a 60 Hz = 10 s reals.
    for (let i = 0; i < 600; i++) b.pas(1 / 60);
    return c.estat.temps.segons - t0;
  };
  const x1 = mesura(1);
  const x5 = mesura(5);
  assert.ok(x1 > 0, 'a ×1 el temps ha d\'avançar');
  assert.ok(Math.abs(x5 / x1 - 5) < 0.15, `a ×5 hauria de ser ~5× (${x1} → ${x5})`);
});

test('a ×5 pausar deté el rellotge i reprendre el deixa on era', () => {
  const c = partida();
  c.posarVelocitat(5);
  const b = new Bucle(c, defaultMods);
  for (let i = 0; i < 60; i++) b.pas(1 / 60);
  const abans = c.estat.temps.segons;
  c.pausar(true);
  for (let i = 0; i < 60; i++) b.pas(1 / 60);
  assert.equal(c.estat.temps.segons, abans, 'en pausa el temps no ha de moure\'s');
  assert.equal(c.estat.temps.velocitat, 5, 'pausar no ha de tocar la velocitat');
  c.pausar(false);
  for (let i = 0; i < 60; i++) b.pas(1 / 60);
  assert.ok(c.estat.temps.segons > abans, 'en reprendre ha de continuar avançant');
});
