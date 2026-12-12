/**
 * B13 · Morella — partida sencera de mentida, sense navegador.
 * -------------------------------------------------------------------
 * Carrega el nivell al context de debò (el mateix `crearContext` del joc), munta la
 * jugabilitat sencera i fa córrer el rellotge:
 *
 *   1. a 20:10 de joc (50 s reals) ha d'eixir la primera onada amb dos xiquets;
 *   2. quan arribe la tercera i la plaça es queda buida, la nit s'ha d'acabar en
 *      victòria (ho fa `victoria_onades.js`, no `final.js`);
 *   3. si la Perola es buida, no es guanya gens.
 *
 * `node --test proves/b13_partida.prova.mjs`
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { crearVictoriaOnades } from '../src/jugabilitat/victoria_onades.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));

/** Les 20 claus de B13 ja són dins de `textos_va.json` (PROFESSOR, 30/10 13:58). */
function textosSolt() {
  try { return json('textos_morella.json'); } catch { return {}; }
}

/** Dades del nivell de Morella amb els textos fusionats com ho farà el PROFESSOR. */
function dadesMorella() {
  return {
    equilibri: json('equilibri.json'),
    nivell: json('nivells/morella.json'),
    textos: { ...json('textos_va.json'), ...textosSolt() },
    bestiari: json('bestiari.json'),
  };
}

/** Munta context + jugabilitat + la victòria per onades. */
function partida() {
  const ctx = crearContext(dadesMorella(), { llavor: 7, prova: true });
  const fets = { onades: [], mentora: [], fi: null };
  ctx.bus.on(C.EV.ONADA_INICI, (d) => fets.onades.push({ ...d, hora: `${ctx.estat.temps.hora}:${String(ctx.estat.temps.minut).padStart(2, '0')}` }));
  ctx.bus.on(C.EV.MENTORA, (d) => fets.mentora.push(d.clau));
  ctx.bus.on(C.EV.JOC_FI, (d) => { fets.fi = d; });
  const victoria = {
    init: (c) => { c.__victoria = crearVictoriaOnades(c); },
    tick: (dt, c) => c.__victoria?.tick(dt),
  };
  const moduls = [...jugabilitat, victoria];
  for (const m of moduls) m.init?.(ctx);
  const bucle = new Bucle(ctx, moduls);
  return { ctx, fets, bucle };
}

/** Avança el rellotge de joc `segons` reals pel camí de debò (Bucle → JOC_MINUT). */
function avancar(ctx, segons, bucle) {
  const passos = Math.round(segons / DT_FIX);
  for (let i = 0; i < passos; i++) {
    if (ctx.estat.nivell.fase !== C.FASE.JOC) break;
    bucle.pas(DT_FIX);
  }
}

test('B13 · a 20:10 ix la primera onada amb dos xiquets per la porta', () => {
  const { ctx, fets, bucle } = partida();
  ctx.iniciarPartida();
  avancar(ctx, 49, bucle);
  assert.equal(fets.onades.length, 0, 'abans de 50 s no ha d’eixir ningú');
  avancar(ctx, 2, bucle);
  assert.equal(fets.onades.length, 1, 'en arribar a 20:10 ha d’eixir la primera onada');
  assert.equal(fets.onades[0].num, 1);
  assert.equal(fets.onades[0].nom, 'onada.morella.1.nom');
  // onades.js encara gasta `mentora.onada.<num>`; amb la pedaç de la .md gasta `onada.mentora`.
  assert.ok(fets.mentora.some((k) => k === 'mentora.morella.onada.1' || k === 'mentora.onada.1'),
    'la Iaia ha d’avisar de l’onada');
  const invasors = ctx.entitats.perBandol(C.BANDOL.HEROIS);
  assert.equal(invasors.length, 2, 'l’onada 1 són dos xiquets');
  for (const h of invasors) {
    assert.ok(['xiquet_fantasma', 'xiquet_carabassa'].includes(h.tipus), `ha eixit «${h.tipus}»`);
    const dx = h.x - ctx.dades.nivell.portaHerois.x;
    const dz = h.z - ctx.dades.nivell.portaHerois.z;
    assert.ok(Math.hypot(dx, dz) < 12, 'els invasors han d’eixir per la porta de la muralla');
  }
});

test('B13 · les tres onades ixen a 20:10, 20:25 i 20:45', () => {
  const { ctx, fets, bucle } = partida();
  ctx.iniciarPartida();
  avancar(ctx, 80, bucle);    // 80 s reals = 16 minuts de joc → 20:16
  assert.deepEqual(fets.onades.map((o) => o.num), [1]);
  avancar(ctx, 46, bucle);    // fins passats els 20:25
  assert.deepEqual(fets.onades.map((o) => o.num), [1, 2]);
  avancar(ctx, 101, bucle);   // fins passats els 20:45
  assert.deepEqual(fets.onades.map((o) => o.num), [1, 2, 3]);
  assert.ok(fets.mentora.some((k) => k === 'mentora.morella.onada.3' || k === 'mentora.onada.3'));
});

test('B13 · netejar la tercera onada acaba la nit en victòria', () => {
  const { ctx, fets, bucle } = partida();
  ctx.iniciarPartida();
  const onades = ctx.serveis.obtenir('joc.onades');
  for (const n of [1, 2, 3]) onades.iniciarOnada(n, true);
  // La plaça es buida: se'n van tots els invasors i la cua de la porta també.
  onades._cua.length = 0;
  for (const e of ctx.entitats.perBandol(C.BANDOL.HEROIS)) ctx.entitats.eliminar(e.id);
  avancar(ctx, 3.5, bucle);
  assert.ok(fets.fi, 'la nit s’hauria d’haver acabat');
  assert.equal(fets.fi?.resultat, 'victoria');
  assert.equal(fets.fi?.motiu, 'onades');
  assert.equal(ctx.__victoria.estat().feta, true);
});

test('B13 · amb la Perola buida no es guanya encara que la plaça quede neta', () => {
  const { ctx, fets, bucle } = partida();
  ctx.iniciarPartida();
  const onades = ctx.serveis.obtenir('joc.onades');
  for (const n of [1, 2, 3]) onades.iniciarOnada(n, true);
  for (const e of ctx.entitats.perBandol(C.BANDOL.HEROIS)) ctx.entitats.eliminar(e.id);
  const peroles = ctx.sales.perTipus(C.SALA.PEROLA);
  assert.ok(peroles.length, 'Morella ha de tindre Perola');
  for (const p of peroles) p.dades.vida = 0;
  avancar(ctx, 4, bucle);
  assert.equal(ctx.__victoria.tick(1), false, 'amb la Perola buida no es guanya');
  assert.notEqual(fets.fi?.motiu, 'onades');
});

test('B13 · el nivell té Perola, Pou, porta i zones a lloc', () => {
  const { ctx } = partida();
  assert.equal(ctx.mapa.amplada, 32);
  assert.equal(ctx.sales.perTipus(C.SALA.PEROLA).length, 1, 'una Perola, com a nivell1');
  assert.ok(ctx.sales.perTipus(C.SALA.POU).length >= 1, 'el Pou ha d’existir com a sala');
  assert.equal(ctx.mapa.terreny(ctx.dades.nivell.portaHerois.x, ctx.dades.nivell.portaHerois.z), C.TERRENY.PORTA_HEROIS);
});
