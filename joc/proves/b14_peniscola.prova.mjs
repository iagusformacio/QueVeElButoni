/** B14 · Peníscola + Papa Luna — proves Node (patró b13_*.prova.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { fitxerDeNivell } from '../src/nucli/nivells.js';
import { camiLliure } from '../src/jugabilitat/ajudants/papa_luna.js';
import { pilesAccessibles } from '../src/jugabilitat/b14_final.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
const dades = (nivell = 'nivells/peniscola.json') => ({
  equilibri: json('equilibri.json'), nivell: json(nivell),
  textos: json('textos_va.json'), bestiari: json('bestiari.json'),
});

function partida(nivell) {
  const ctx = crearContext(dades(nivell), { llavor: 14, prova: true });
  const fets = { fi: [], onades: [], mentora: [], cinema: [] };
  ctx.bus.on(C.EV.JOC_FI, (d) => fets.fi.push(d));
  ctx.bus.on(C.EV.ONADA_INICI, (d) => fets.onades.push(d));
  ctx.bus.on(C.EV.MENTORA, (d) => fets.mentora.push(d.clau));
  ctx.bus.on(C.EV.CINEMATICA, (d) => fets.cinema.push(d));
  for (const m of jugabilitat) m.init?.(ctx);
  const bucle = new Bucle(ctx, jugabilitat);
  ctx.iniciarPartida();
  ctx.reprendreTot();
  return { ctx, bucle, fets };
}
function avancar(ctx, bucle, s) {
  for (let i = 0; i < Math.round(s / DT_FIX); i++) {
    if (ctx.estat.nivell.fase !== C.FASE.JOC) break;
    bucle.pas(DT_FIX);
  }
}
const papa = (ctx) => ctx.serveis.obtenir('joc.papa_luna');
const final = (ctx) => ctx.serveis.obtenir('joc.b14_final');
function buidaPiles(ctx) {
  for (const p of ctx.entitats.perTipus(C.ITEM.CARAMELS)) ctx.entitats.eliminar(p.id);
}
function netejarInvasors(ctx) {
  const onades = ctx.serveis.obtenir('joc.onades');
  onades._cua.length = 0;
  for (const h of ctx.entitats.perCategoria(C.CATEGORIA.HEROI)) ctx.entitats.eliminar(h.id);
}
function tresOnades(ctx) {
  const onades = ctx.serveis.obtenir('joc.onades');
  for (const n of [1, 2, 3]) onades.iniciarOnada(n, true);
  netejarInvasors(ctx);
}

test('B14 · ruta, mapa 32×32, Perola, Pou, porta i tron vàlids', () => {
  assert.equal(fitxerDeNivell('peniscola'), 'nivells/peniscola.json');
  const { ctx } = partida();
  const n = ctx.dades.nivell;
  assert.equal(ctx.mapa.amplada, 32); assert.equal(ctx.mapa.alcada, 32);
  assert.equal(n.files.length, 32);
  for (const f of n.files) { assert.equal(f.length, 32); for (const ch of f) assert.ok(n.llegenda[ch]); }
  assert.equal(ctx.sales.perTipus(C.SALA.PEROLA).length, 1);
  assert.equal(ctx.sales.perTipus(C.SALA.POU).length, 1);
  assert.equal(ctx.mapa.terreny(n.portaHerois.x, n.portaHerois.z), C.TERRENY.PORTA_HEROIS);
  assert.ok(camiLliure(ctx, { x: n.portaHerois.x + .5, z: n.portaHerois.z + .5 }, { x: n.perola.x + 2, z: n.perola.z + 2 }));
  assert.equal(ctx.entitats.perTipus('papa_luna').length, 1);
  assert.equal(ctx.entitats.perTipus('tron_papa').length, 1);
});

test('B14 · tres onades equilibrades 4/7/19, només Butoni+Bubota+Bruixa', () => {
  const { ctx } = partida();
  assert.deepEqual(ctx.dades.nivell.monstres, ['butoni', 'bubota', 'bruixa']);
  const onades = ctx.serveis.obtenir('joc.onades');
  assert.deepEqual([1, 2, 3].map((n) => onades.iniciarOnada(n, true)), [4, 7, 19]);
  const pou = ctx.serveis.obtenir('joc.pou');
  assert.equal(pou.arribar('dimoni_xicotet', true), null);
  assert.equal(pou.arribar('moro_mussa', true), null);
  assert.ok(ctx.estat.desbloquejat.sales.includes(C.SALA.RONDALLES));
});

test('B14 · cicle Papa: quiet → alça → 13 BU → tron caminant → alça de nou', () => {
  const { ctx } = partida();
  const p = papa(ctx);
  assert.equal(p.estat().estat, 'tron');
  ctx.serveis.obtenir('joc.onades').iniciarOnada(1, true);
  p.tick(1); assert.equal(p.estat().estat, 'tron');
  ctx.serveis.obtenir('joc.onades').iniciarOnada(2, true);
  assert.equal(p.estat().estat, 'alcant');
  p.tick(1.3); assert.equal(p.estat().estat, 'actiu');
  // El mouem perquè la tornada siga un recorregut real, no un canvi de bandera.
  ctx.entitats.moure(p.entitat, 16.5, 22.5);
  for (let i = 0; i < 12; i++) assert.equal(p.rebreBu(i), true);
  assert.equal(p.estat().bu, 12); assert.equal(p.estat().estat, 'actiu');
  p.rebreBu(12);
  assert.equal(p.estat().estat, 'tornant');
  for (let i = 0; i < 400 && p.estat().estat === 'tornant'; i++) p.tick(DT_FIX);
  assert.equal(p.estat().estat, 'tron');
  assert.ok(Math.hypot(p.entitat.x - 21.5, p.entitat.z - 16.5) < 0.01);
  ctx.serveis.obtenir('joc.onades').iniciarOnada(3, true);
  assert.equal(p.estat().bu, 0); assert.equal(p.estat().estat, 'alcant');
  p.tick(1.3); assert.equal(p.estat().estat, 'actiu');
  for (let i = 0; i < 13; i++) p.rebreBu(i);
  assert.equal(p.estat().estat, 'tornant');
});

test('B14 · càrrega del Papa fa fugir el Butoni sense dany ni perdre la càrrega', () => {
  const { ctx } = partida();
  const p = papa(ctx);
  ctx.serveis.obtenir('joc.onades').iniciarOnada(2, true);
  p.tick(1.3);
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0];
  ctx.entitats.moure(b, p.entitat.x + 0.6, p.entitat.z);
  b.dades.caramels = 40; b.dades.caramelsRobatori = 40;
  const vidaAbans = b.vida;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, {
    x: p.entitat.x + 0.8, z: p.entitat.z, dades: { carrega: 10 },
  });
  p.tick(0.05);
  assert.equal(b.dades.fugint, true);
  assert.equal(b.vida, vidaAbans);
  assert.equal(b.dades.caramels, 40);
  assert.equal(b.dades.caramelsRobatori, 40);
  assert.notEqual(h.dades.fugint, true);
  assert.equal(h.dades.carrega, 10);
});

test('B14 · robatori a zero sense recuperació és derrota; la cinemàtica és peniscola', () => {
  const { ctx, fets } = partida();
  buidaPiles(ctx);
  ctx.estat.recursos.caramels = 10;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, { x: 16.5, z: 24.5 });
  ctx.serveis.obtenir('joc.herois')._robar(h);
  ctx.entitats.eliminar(h.id);
  final(ctx).tick(0.05);
  assert.equal(ctx.estat.nivell.fase, C.FASE.DERROTA);
  assert.equal(fets.fi[0].motiu, 'saldo');
  assert.ok(fets.cinema.some((d) => d.id === 'peniscola'));
});

test('B14 · càrrega dins ajorna la derrota; en eixir per la porta ja no es recupera', () => {
  const { ctx } = partida();
  buidaPiles(ctx);
  ctx.estat.recursos.caramels = 0;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, { x: 16.5, z: 24.5, dades: { carrega: 10 } });
  final(ctx).tick(0.05);
  assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  ctx.entitats.eliminar(h.id);
  assert.equal(final(ctx).estat().caramelsEixits, 10);
  final(ctx).tick(0.05);
  assert.equal(ctx.estat.nivell.fase, C.FASE.DERROTA);
});

test('B14 · pila amb camí ajorna la derrota; pila sense camí no compta', () => {
  const { ctx } = partida();
  buidaPiles(ctx);
  ctx.estat.recursos.caramels = 0;
  const p = ctx.entitats.crear(C.ITEM.CARAMELS, { x: 14.5, z: 20.5, dades: { quantitat: 25, robats: 25 } });
  final(ctx)._zeroPerRobatori = true; // fixture d'un robatori anterior ja completat
  assert.equal(pilesAccessibles(ctx).length, 1);
  final(ctx).tick(0.05); assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  // El mar a llevant està separat de la plaça per roca/muralla: no hi ha camí.
  ctx.entitats.moure(p, 30.5, 10.5);
  assert.equal(pilesAccessibles(ctx).length, 0);
  final(ctx).tick(0.05); assert.equal(ctx.estat.nivell.fase, C.FASE.DERROTA);
});

test('B14 · victòria exigeix 3 onades netes i >=1 caramel; estreles 50% i Perola', () => {
  for (const [saldo, toc, esperat] of [[1525, false, 3], [1525, true, 2], [1524, false, 1], [1, false, 1]]) {
    const { ctx, fets } = partida();
    tresOnades(ctx);
    ctx.estat.recursos.caramels = saldo;
    final(ctx)._tocPerola = toc;
    avancar(ctx, new Bucle(ctx, jugabilitat), 2.2);
    assert.equal(ctx.estat.nivell.fase, C.FASE.VICTORIA, `saldo ${saldo}`);
    assert.equal(fets.fi[0].estrelles, esperat);
    assert.equal(fets.fi[0].bunyols, 0);
  }
  const zero = partida();
  tresOnades(zero.ctx); zero.ctx.estat.recursos.caramels = 0; buidaPiles(zero.ctx);
  final(zero.ctx).tick(2.2);
  assert.equal(zero.ctx.estat.nivell.fase, C.FASE.JOC);
  assert.equal(zero.fets.fi.length, 0);
});

test('B14 · Morella no hereta el final ni el Papa de Peníscola', () => {
  const { ctx } = partida('nivells/morella.json');
  assert.equal(ctx.serveis.obtenir('joc.b14_final'), null);
  assert.equal(ctx.serveis.obtenir('joc.papa_luna'), null);
  assert.ok(ctx.serveis.obtenir('joc.victoria_onades'));
  assert.equal(ctx.entitats.perTipus('papa_luna').length, 0);
});
