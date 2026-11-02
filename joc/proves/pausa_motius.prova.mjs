/**
 * PROVA · B07 · la pausa per motius (CLAUDE 12:45)
 * ---------------------------------------------------------------------------
 * PROFESSOR, 30/10.
 *
 * El que demana CLAUDE: les targetes, les cartes i les intros demanen pausa **per
 * motiu** (`pausar('targeta')` / `reprendre('targeta')`) i el rellotge només corre
 * quan no queda cap motiu. L'esdeveniment és el de sempre, `EV.JOC_PAUSA`, ara amb
 * `{ pausat, motiu, motius }`.
 *
 * El cas que ho justifica tot: el tutorial té la partida parada i una targeta també.
 * Si la targeta se'n va i descongela «a lo seu», el tutorial es queda sense pausa i
 * el rellotge comença a córrer mentre el xiquet encara llegix.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { EV, FASE } from '../src/nucli/contracte.js';

function partida() {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  ctx.estat.temps.pausat = false;
  const avisos = [];
  ctx.bus.on(EV.JOC_PAUSA, (d) => avisos.push({ ...d }));
  return { ctx, avisos };
}

test('un motiu para la partida i el retira quan se’n va', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('targeta');
  assert.equal(ctx.estat.temps.pausat, true);
  ctx.reprendrePerMotiu('targeta');
  assert.equal(ctx.estat.temps.pausat, false);
});

test('dos motius: el rellotge no corre fins que se’n van els dos', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('tutorial');
  ctx.pausarPerMotiu('targeta');
  ctx.reprendrePerMotiu('targeta');
  assert.equal(ctx.estat.temps.pausat, true, 'encara queda el tutorial');
  ctx.reprendrePerMotiu('tutorial');
  assert.equal(ctx.estat.temps.pausat, false);
  assert.deepEqual(ctx.motiusPausa(), []);
});

test('reprendre un motiu que no estava posat no descongela res', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('tutorial');
  assert.equal(ctx.reprendrePerMotiu('targeta'), false);
  assert.equal(ctx.estat.temps.pausat, true);
});

test('l’API de sempre seguix funcionant: pausar() / pausar(false)', () => {
  const { ctx } = partida();
  ctx.pausar();
  assert.equal(ctx.estat.temps.pausat, true);
  ctx.pausar(false);
  assert.equal(ctx.estat.temps.pausat, false);
});

// CLAUDE 14:40 va canviar este gest: `pausar(false)` és «tornar del menú de pausa» i
// només lleva el motiu del jugador. Per a llevar-ho tot hi ha `reprendreTot()`.
test('pausar(false) lleva només el motiu del jugador, no els dels altres', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('targeta');
  ctx.pausarPerMotiu('intro');
  ctx.pausar(false);
  assert.equal(ctx.estat.temps.pausat, true, 'la targeta i la intro seguixen');
  assert.deepEqual(ctx.motiusPausa().sort(), ['intro', 'targeta']);
});

test('reprendreTot() sí que ho lleva tot (l’escape de sempre)', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('targeta');
  ctx.pausarPerMotiu('intro');
  assert.deepEqual(ctx.reprendreTot().sort(), ['intro', 'targeta']);
  assert.equal(ctx.estat.temps.pausat, false);
  assert.deepEqual(ctx.motiusPausa(), []);
});

test('només avisa quan canvia de veritat (res de missatges repetits)', () => {
  const { ctx, avisos } = partida();
  ctx.pausarPerMotiu('a');
  ctx.pausarPerMotiu('b');
  assert.equal(avisos.length, 1, 'el segon motiu no canvia l’estat');
  ctx.reprendrePerMotiu('a');
  assert.equal(avisos.length, 1, 'encara està parada');
  ctx.reprendrePerMotiu('b');
  assert.equal(avisos.length, 2);
  assert.equal(avisos[1].pausat, false);
});

test('l’avís porta el motiu i la llista de motius', () => {
  const { ctx, avisos } = partida();
  ctx.pausarPerMotiu('targeta');
  assert.equal(avisos[0].pausat, true);
  assert.equal(avisos[0].motiu, 'targeta');
  assert.deepEqual(avisos[0].motius, ['targeta']);
});

test('una partida nova comença neta, encara que l’anterior acabara parada', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('targeta');
  ctx.estat.nivell.fase = FASE.MENU;
  ctx.iniciarPartida();
  assert.equal(ctx.estat.temps.pausat, false);
  assert.deepEqual(ctx.motiusPausa(), []);
});

test('en menú no es pot demanar pausa per motiu', () => {
  const { ctx } = partida();
  ctx.estat.nivell.fase = FASE.MENU;
  assert.equal(ctx.pausarPerMotiu('targeta'), false);
  assert.equal(ctx.estat.temps.pausat, false);
});

/* ── B07b · CLAUDE 14:40: només `jugador` obri el menú de pausa ─────────────── */

test('només el motiu `jugador` obri el menú de pausa', async () => {
  const { obriMenuDePausa } = await import('../src/contingut/index.js');
  assert.equal(obriMenuDePausa('jugador'), true);
  assert.equal(obriMenuDePausa('manual'), true, 'el nom vell ha de seguir valent');
  assert.equal(obriMenuDePausa(null), true, 'qui no passa motiu vol el menú');
  for (const m of ['targeta', 'carta', 'intro', 'cinematica', 'tutorial']) {
    assert.equal(obriMenuDePausa(m), false, `${m} no ha d'obrir el menú`);
  }
});

test('pausar() sense motiu es guarda com a `jugador`, no com a `manual`', () => {
  const { ctx } = partida();
  ctx.pausar();
  assert.deepEqual(ctx.motiusPausa(), ['jugador']);
});

test('`manual` i `jugador` són el mateix motiu (no es dupliquen)', () => {
  const { ctx } = partida();
  ctx.pausar(true, 'jugador');
  assert.equal(ctx.pausarPerMotiu('manual'), true);
  assert.deepEqual(ctx.motiusPausa(), ['jugador'], 'un sol motiu, no dos');
  // I en llevar-ne un, la partida continua parada perquè l'altre nom encara hi és…
  // però com que és el mateix, llevarlo el lleva del tot.
  ctx.reprendrePerMotiu('manual');
  assert.deepEqual(ctx.motiusPausa(), []);
  assert.equal(ctx.estat.temps.pausat, false);
});

test('targeta oberta + P: el menú ix, però la targeta seguix parant el rellotge', () => {
  const { ctx } = partida();
  ctx.pausarPerMotiu('targeta');
  ctx.pausar();                                    // la P del jugador
  assert.deepEqual(ctx.motiusPausa().sort(), ['jugador', 'targeta']);
  ctx.pausar(false);                               // tornar del menú lleva NOMÉS el del jugador
  assert.deepEqual(ctx.motiusPausa(), ['targeta'], 'la targeta seguix parant el rellotge');
  assert.equal(ctx.estat.temps.pausat, true);
  ctx.reprendrePerMotiu('targeta');
  assert.equal(ctx.estat.temps.pausat, false);
});
