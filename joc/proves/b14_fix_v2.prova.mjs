/** B14 fix v2 · regressions de l'auditoria independent d'ELENA (cinc defectes). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jug from '../src/jugabilitat/index.js';
import { camiLliure } from '../src/jugabilitat/ajudants/papa_luna.js';
import { pilesAccessibles } from '../src/jugabilitat/b14_final.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
function partida() {
  const ctx = crearContext({ equilibri: json('equilibri.json'), nivell: json('nivells/peniscola.json'),
    textos: json('textos_va.json'), bestiari: json('bestiari.json') }, { llavor: 14, prova: true });
  const fi = []; ctx.bus.on(C.EV.JOC_FI, (d) => fi.push(d));
  for (const m of jug) m.init?.(ctx);
  ctx.iniciarPartida(); ctx.reprendreTot();
  return { ctx, fi, loop: new Bucle(ctx, jug), p: ctx.serveis.obtenir('joc.papa_luna'),
    f: ctx.serveis.obtenir('joc.b14_final'), fuga: ctx.serveis.obtenir('joc.fugida_papa') };
}
function sensePiles(ctx) { for (const p of ctx.entitats.perTipus(C.ITEM.CARAMELS)) ctx.entitats.eliminar(p.id); }
function senseMonstres(ctx, excepte = null) {
  for (const m of ctx.entitats.perCategoria(C.CATEGORIA.MONSTRE)) if (m !== excepte) ctx.entitats.eliminar(m.id);
}
function ticks(loop, ctx, s) { for (let i = 0; i < Math.round(s / DT_FIX) && ctx.estat.nivell.fase === C.FASE.JOC; i++) loop.tick(DT_FIX); }
function robarAEixir(ctx) {
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, { x: 16.5, z: 24.5 });
  ctx.serveis.obtenir('joc.herois')._robar(h);
  ctx.entitats.eliminar(h.id);
}
function pilaRobada(ctx, q = 25) {
  return ctx.entitats.crear(C.ITEM.CARAMELS, { x: 14.5, z: 21.5, dades: { quantitat: q, robats: q } });
}

// Les cinc assercions són el REQUISIT, no la conducta defectuosa de v1.
test('fix 1 · carrega el monstre, no el xiquet; cap dany ni sac perdut', () => {
  const { ctx, p } = partida(); p.alcar(2); p.tick(1.3);
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0];
  ctx.entitats.moure(b, p.entitat.x + .2, p.entitat.z);
  b.dades.caramels = 40; b.dades.caramelsRobatori = 40;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA,
    { x: p.entitat.x + .6, z: p.entitat.z, dades: { carrega: 10 } });
  const vida = b.vida, valentia = h.dades.valentia;
  p.tick(.05);
  assert.equal(b.dades.fugint, true); assert.equal(b.vida, vida);
  assert.equal(b.dades.caramels, 40); assert.equal(b.dades.caramelsRobatori, 40);
  assert.notEqual(h.dades.fugint, true); assert.equal(h.dades.valentia, valentia);
  assert.equal(h.dades.carrega, 10);
});

test('fix 2 · gastar el darrer caramel no perd ni dona victòria artificial', () => {
  const { ctx, f, fi } = partida(); sensePiles(ctx);
  ctx.estat.recursos.caramels = 1;
  assert.equal(ctx.gastar({ caramels: 1 }, 'construir'), true);
  f.tick(.05); assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  assert.equal(f.estat().zeroPerRobatori, false); assert.equal(fi.length, 0);
  const onades = ctx.serveis.obtenir('joc.onades');
  for (const n of [1, 2, 3]) onades.iniciarOnada(n, true);
  onades._cua.length = 0;
  for (const h of ctx.entitats.perCategoria(C.CATEGORIA.HEROI)) ctx.entitats.eliminar(h.id);
  f.tick(3); assert.equal(fi.length, 0);
});

test('fix 3 · càrrega robada del Butoni compta fins i tot oculta i sense ruta', () => {
  const { ctx, f, fi } = partida(); sensePiles(ctx); ctx.estat.recursos.caramels = 10; robarAEixir(ctx);
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0];
  b.dades.caramels = 10; b.dades.caramelsRobatori = 10;
  ctx.mapa.posarRevelat(Math.floor(b.x), Math.floor(b.z), false);
  f.tick(.05); assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  assert.equal(f.carregaRobadaButonis(), 10); assert.equal(fi.length, 0);
  b.dades.caramelsRobatori = 0; // caramels cavats, no robats
  f.tick(.05); assert.equal(ctx.estat.nivell.fase, C.FASE.DERROTA);
});

test('fix 4 · un mur sense ruta no es travessa; tornar al tron no teletransporta', () => {
  const { ctx, p } = partida();
  ctx.mapa.lot(() => { for (let z = 0; z < 32; z++) for (let x = 0; x < 32; x++) {
    ctx.mapa.posarTerreny(x, z, x === 15 ? C.TERRENY.ROCA : C.TERRENY.SOL);
    ctx.mapa.posarBloquejat(x, z, false);
  }});
  ctx.entitats.moure(p.entitat, 14.5, 10.5);
  assert.equal(camiLliure(ctx, p.entitat, { x: 16, z: 10 }), null);
  for (let i = 0; i < 30; i++) assert.equal(p._seguirCami({ x: 16, z: 10 }, 5.2, .05), false);
  assert.equal(p.entitat.x, 14.5); assert.equal(p.entitat.z, 10.5);
});

test('fix 5 · piles normals no ajornen derrota; una pila robada accessible sí', () => {
  const { ctx, f } = partida(); sensePiles(ctx); ctx.estat.recursos.caramels = 10; robarAEixir(ctx);
  const normal = ctx.entitats.crear(C.ITEM.CARAMELS, { x: 14.5, z: 21.5, dades: { quantitat: 9, robats: 0 } });
  assert.equal(pilesAccessibles(ctx).length, 0);
  f.tick(.05); assert.equal(ctx.estat.nivell.fase, C.FASE.DERROTA);
  const altre = partida(); sensePiles(altre.ctx); altre.ctx.estat.recursos.caramels = 10; robarAEixir(altre.ctx);
  const p = pilaRobada(altre.ctx); assert.equal(pilesAccessibles(altre.ctx).length, 1);
  altre.f.tick(.05); assert.equal(altre.ctx.estat.nivell.fase, C.FASE.JOC);
  p.dades.robats = 0; assert.equal(pilesAccessibles(altre.ctx).length, 0);
  altre.f.tick(.05); assert.equal(altre.ctx.estat.nivell.fase, C.FASE.DERROTA);
  assert.ok(normal); // la fixture no confon una pila inicial amb recuperar un robatori
});

test('fix 6 · els tres monstres van al Cau real, esperen 8 s i no ataquen mentre fugen', () => {
  for (const tipus of [C.MONSTRE.BUTONI, C.MONSTRE.BUBOTA, C.MONSTRE.BRUIXA]) {
    const { ctx, p, fuga, loop } = partida();
    const pouSala = ctx.sales.perTipus(C.SALA.POU)[0];
    ctx.sales.posarPropietari(pouSala.id, C.BANDOL.MONSTRES);
    const m = tipus === C.MONSTRE.BUTONI ? ctx.entitats.perTipus(tipus)[0]
      : ctx.serveis.obtenir('joc.pou').arribar(tipus, true);
    assert.ok(m, tipus); senseMonstres(ctx, m);
    ctx.entitats.moure(m, 14.5, 21.5); ctx.entitats.moure(p.entitat, 24.5, 24.5);
    const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, { x: 15.5, z: 21.5 });
    const vida = m.vida, valentia = h.dades.valentia;
    assert.equal(fuga.impactar(m), true);
    ticks(loop, ctx, 7.8); assert.equal(fuga.activa(m), true, tipus);
    assert.equal(m.vida, vida); assert.equal(h.dades.valentia, valentia);
    ticks(loop, ctx, .4); assert.equal(fuga.activa(m), false, tipus);
    assert.equal(m.dades.cauArribat, true); assert.equal(m.dades.fugint, false);
    assert.ok(Math.floor(m.x) >= 13 && Math.floor(m.x) <= 15);
    assert.ok(Math.floor(m.z) >= 16 && Math.floor(m.z) <= 18);
  }
});

test('fix 7 · trajecte llarg: 8 s són mínim, no abandona la fugida a mig camí', () => {
  const { ctx, p, fuga, loop } = partida();
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0]; senseMonstres(ctx, b);
  ctx.dades.equilibri.monstres.butoni.velocitat = .5;
  ctx.entitats.moure(b, 23.5, 25.5); ctx.entitats.moure(p.entitat, 24.5, 24.5);
  fuga.impactar(b); ticks(loop, ctx, 9);
  assert.equal(fuga.activa(b), true); assert.notEqual(b.dades.cauArribat, true);
  ticks(loop, ctx, 35); assert.equal(fuga.activa(b), false); assert.equal(b.dades.cauArribat, true);
});

test('fix 8 · Cau inaccessible: cap salt de mur ni falsa arribada; efecte temporal acabat', () => {
  const { ctx, fuga, loop } = partida();
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0]; senseMonstres(ctx, b);
  ctx.entitats.moure(b, 20.5, 21.5);
  ctx.mapa.lot(() => { for (let z = 15; z <= 19; z++) for (let x = 12; x <= 16; x++) {
    if (x === 12 || x === 16 || z === 15 || z === 19) ctx.mapa.posarTerreny(x, z, C.TERRENY.ROCA);
  }});
  fuga.impactar(b); ticks(loop, ctx, 7.8);
  assert.equal(fuga.activa(b), true); assert.equal(b.x, 20.5); assert.equal(b.z, 21.5);
  assert.notEqual(b.dades.cauArribat, true);
  ticks(loop, ctx, .4); assert.equal(fuga.activa(b), false);
});

test('fix 9 · pausa congela la fugida i el retorn del Papa', () => {
  const { ctx, p, fuga, loop } = partida();
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0]; senseMonstres(ctx, b);
  ctx.entitats.moure(b, 14.5, 21.5); fuga.impactar(b);
  ticks(loop, ctx, 3); ctx.pausarPerMotiu('cinematica');
  const abans = ctx.estat.temps.sim;
  for (let i = 0; i < 100; i++) loop.pas(DT_FIX);
  assert.equal(ctx.estat.temps.sim, abans); assert.equal(fuga.activa(b), true);
  ctx.reprendrePerMotiu('cinematica'); ticks(loop, ctx, 4.8); assert.equal(fuga.activa(b), true);
  ticks(loop, ctx, .4); assert.equal(fuga.activa(b), false);
  p.alcar(2); p.tick(1.3); ctx.entitats.moure(p.entitat, 16.5, 22.5);
  for (let i = 0; i < 13; i++) p.rebreBu(i);
  ctx.pausarPerMotiu('targeta'); const pos = { x: p.entitat.x, z: p.entitat.z };
  for (let i = 0; i < 20; i++) loop.pas(DT_FIX);
  assert.deepEqual({ x: p.entitat.x, z: p.entitat.z }, pos);
  ctx.reprendrePerMotiu('targeta');
});

test('fix 10 · recollida i depòsit reals d’una pila robada oculta, sense derrota prematura', () => {
  const { ctx, f, loop } = partida(); sensePiles(ctx);
  for (const h of ctx.entitats.perCategoria(C.CATEGORIA.HEROI)) ctx.entitats.eliminar(h.id);
  ctx.estat.recursos.caramels = 25; robarAEixir(ctx);
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0]; senseMonstres(ctx, b);
  ctx.entitats.moure(b, 14.5, 22.5);
  const p = pilaRobada(ctx); ctx.mapa.posarRevelat(14, 21, false);
  f.tick(0); assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  let vista = false;
  for (let i = 0; i < 1000 && ctx.estat.recursos.caramels === 0 && ctx.estat.nivell.fase === C.FASE.JOC; i++) {
    loop.tick(DT_FIX); vista ||= (b.dades.caramelsRobatori ?? 0) > 0;
  }
  assert.ok(vista, 'el Butoni ha portat càrrega amb proveniència de robatori');
  assert.ok(ctx.estat.recursos.caramels > 0);
  assert.equal(ctx.entitats.existix(p.id), false);
  assert.equal(ctx.estat.nivell.fase, C.FASE.JOC);
  assert.ok(ctx.estat.estadistiques.caramelsRecuperats >= 25);
});

test('fix 11 · la pila parcial conserva la proveniència en tornar-la a deixar', () => {
  const { ctx } = partida(); sensePiles(ctx);
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0];
  const feines = ctx.serveis.obtenir('joc.butonis').feines;
  const p = pilaRobada(ctx, 25); ctx.entitats.moure(b, p.x, p.z);
  ctx.estat.recursos.caramels = 0; // hi ha espai real al magatzem per a recollir
  const tauler = ctx.serveis.obtenir('joc.tasques'); tauler.refrescar();
  const tasca = tauler.millorPer(b, (t) => t.tipus === 'recollir' && t.dades.entitatId === p.id);
  assert.ok(tasca); feines.recollir(b, tasca);
  assert.equal(b.dades.caramelsRobatori, 25);
  feines.deixarPila(b, 10);
  const nova = ctx.entitats.perTipus(C.ITEM.CARAMELS).find((x) => x.dades.quantitat === 10);
  assert.equal(nova.dades.robats, 10);
  b.dades.caramels = 15; b.dades.caramelsRobatori = 15;
  ctx.estat.recursos.caramels = 0; ctx.estat.recursos.caramelsMax = 5;
  b.dades.entregaDesti = { x: Math.floor(b.x), z: Math.floor(b.z) };
  feines.executarEntrega(b, .05, 2.2);
  assert.equal(ctx.estat.recursos.caramels, 5);
  const restant = ctx.entitats.perTipus(C.ITEM.CARAMELS).find((x) => x.dades.quantitat === 10);
  assert.ok(restant); assert.equal(restant.dades.robats, 10);
  assert.equal(b.dades.caramelsRobatori, 0);
});

test('fix 12 · copy FETS: quatre vinyetes, 13 BU i retorn no és derrota', () => {
  const t = json('textos_va.json');
  assert.equal(t['papa_luna.alcar_onada3'], "Xiquets, ja m'esteu cansant…");
  assert.equal(t['papa_luna.tretze'], "Ja estic fart d'estos! Me'n torne al meu tron.");
  assert.equal(t['targeta.papa_luna.fa'], "S'alça i fa fugir els monstres; 13 BU el tornen al tron.");
  for (let i = 0; i < 4; i++) assert.ok(t[`b14.intro.${i}`].length > 20);
  assert.ok(t['b14.intro.0'].startsWith('En esta rondalla'));
  assert.ok(t['b14.intro.3'].includes('la defensa continua'));
  assert.equal(t['fi.derrota.papa_cansat'], undefined);
});

test('fix 13 · reinici neteja fugides, càrregues i marca d’estreles sense duplicar ganxos', () => {
  const { ctx, p, fuga, f } = partida();
  const b = ctx.entitats.perTipus(C.MONSTRE.BUTONI)[0]; fuga.impactar(b);
  ctx.estat.flags['b14.estrelles'] = 3; p.bu = 7;
  ctx.estat.nivell.fase = C.FASE.MENU; ctx.iniciarPartida();
  assert.equal(fuga.actius.size, 0); assert.notEqual(b.dades.fugint, true);
  assert.equal(p.bu, 0); assert.equal(f.estat().estrelles, 0);
  assert.equal(f.estat().zeroPerRobatori, false);
  const robar = ctx.serveis.obtenir('joc.herois')._robar;
  for (const m of jug) m.destruir?.();
  assert.notEqual(ctx.serveis.obtenir('joc.herois')._robar, robar);
});
