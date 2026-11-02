/**
 * R19-3A · Requisits i estat de la recerca — les sis situacions, provades.
 * ---------------------------------------------------------------------------
 * `node --test proves/r19_3a_recerca.prova.mjs`
 *
 * La lògica ja existix (`jugabilitat/recerca.js` → `diagnostic()`, d'ELENA) i la UI la
 * pinta (`recerca_hud.js`, `comptador_sala.js`). El tauler demana la **prova de
 * tancament**: «cap Sala de Rondalles / sala sense monstre / investigació en marxa i
 * acabada». Ací estan les sis situacions que pot tornar `diagnostic()`:
 *
 *   falta_sala · sala_incompleta · investigant · aturada · pausada · acabada
 *
 * i les regles de dalt: el percentatge no passa de 100, el ritme ix dels monstres que
 * investiguen de veritat (ni en mà ni estabornits), i preguntar no gasta punts.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { crearContext } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { Recerca } from '../src/jugabilitat/recerca.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));

/** Context de debò, sense DOM (prova: true) i amb la jugabilitat muntada. */
function context() {
  const dades = {
    equilibri: json('equilibri.json'),
    nivell: json('nivell1.json'),
    textos: json('textos_va.json'),
    bestiari: json('bestiari.json'),
  };
  const ctx = crearContext(dades, { llavor: 5, prova: true });
  for (const m of jugabilitat) m.init?.(ctx);
  ctx.iniciarPartida();
  return ctx;
}

/** Una sala de Rondalles d'exactament `n` caselles al voltant de (x, z). */
function salaRondalles(ctx, n, x = 20, z = 20) {
  const costat = Math.max(1, Math.ceil(Math.sqrt(n)));
  const caselles = [];
  for (let dz = 0; dz < costat && caselles.length < n; dz++) {
    for (let dx = 0; dx < costat && caselles.length < n; dx++) {
      const cx = x + dx; const cz = z + dz;
      ctx.mapa.posarTerreny(cx, cz, C.TERRENY.SOL);
      ctx.mapa.posarPropietari(cx, cz, C.BANDOL.MONSTRES);
      ctx.mapa.posarBloquejat(cx, cz, false);
      ctx.mapa.posarSala(cx, cz, 0);
      ctx.mapa.posarRevelat(cx, cz, true);
      caselles.push({ x: cx, z: cz });
    }
  }
  return ctx.sales.crear(C.SALA.RONDALLES, caselles, C.BANDOL.MONSTRES, {});
}

/** Una bruixa investigant (la que més punts dona). */
function investigadora(ctx, tipus = C.MONSTRE.BRUIXA, punts = 2, extra = {}) {
  const e = ctx.entitats.crear(tipus, {
    x: 20.5, z: 20.5, vida: 100, vidaMax: 100, bandol: C.BANDOL.MONSTRES,
    anim: C.ANIM.REPOS, dades: { humor: 100, investigant: true, puntsRecerca: punts, ...extra },
  });
  return e;
}

const recerca = (ctx) => ctx.serveis.obtenir('joc.recerca');

test('R19-3A · sense cap Sala de Rondalles: «falta_sala»', () => {
  const ctx = context();
  const d = recerca(ctx).diagnostic();
  assert.equal(d.situacio, 'falta_sala');
  assert.equal(d.salaRondalles, false);
  assert.equal(d.nombreSalesRondalles, 0);
  assert.equal(d.acabada, false);
  assert.equal(d.percentatge, 0, 'sense res investigat el percentatge és zero, no NaN');
});

test('R19-3A · amb la sala massa menuda: «sala_incompleta»', () => {
  const ctx = context();
  const r = recerca(ctx);
  const minima = ctx.dades.equilibri.sales[C.SALA.RONDALLES].midaMinima;
  assert.ok(minima >= 4, 'la sala de Rondalles ha de demanar un mínim de caselles');
  salaRondalles(ctx, Math.max(1, minima - 1));
  const d = r.diagnostic();
  assert.equal(d.situacio, 'sala_incompleta');
  assert.equal(d.salaRondalles, true);
  assert.equal(d.nombreSalesRondalles, 1);
  assert.equal(d.salesRondallesActives, 0);
  assert.equal(d.midaMinimaRondalles, minima);
});

test('R19-3A · sala completa amb una bruixa: «investigant»', () => {
  const ctx = context();
  const r = recerca(ctx);
  const minima = ctx.dades.equilibri.sales[C.SALA.RONDALLES].midaMinima;
  salaRondalles(ctx, minima);
  investigadora(ctx);
  const d = r.diagnostic();
  assert.equal(d.situacio, 'investigant');
  assert.equal(d.salesRondallesActives, 1);
  assert.ok(d.investigadorsActius >= 1);
  assert.ok(d.puntsPerSegon > 0);
  assert.ok(d.segonsRestants > 0 && Number.isFinite(d.segonsRestants), 'amb ritme, el temps que falta és un número');
});

test('R19-3A · sala completa sense ningú que investigue: «aturada»', () => {
  const ctx = context();
  const r = recerca(ctx);
  const minima = ctx.dades.equilibri.sales[C.SALA.RONDALLES].midaMinima;
  salaRondalles(ctx, minima);
  const d = r.diagnostic();
  assert.equal(d.situacio, 'aturada');
  assert.equal(d.salaRondalles, true);
  assert.equal(d.puntsPerSegon, 0);
  assert.equal(d.segonsRestants, Infinity, 'sense ritme no es pot prometre cap hora');
});

test('R19-3A · en pausa la recerca està «pausada», no «investigant»', () => {
  const ctx = context();
  const r = recerca(ctx);
  const minima = ctx.dades.equilibri.sales[C.SALA.RONDALLES].midaMinima;
  salaRondalles(ctx, minima);
  investigadora(ctx);
  ctx.estat.temps.pausat = true;
  assert.equal(r.diagnostic().situacio, 'pausada');
  ctx.estat.temps.pausat = false;
  assert.equal(r.diagnostic().situacio, 'investigant');
});

test('R19-3A · un monstre en mà o estabornit no investiga', () => {
  const ctx = context();
  const r = recerca(ctx);
  const minima = ctx.dades.equilibri.sales[C.SALA.RONDALLES].midaMinima;
  salaRondalles(ctx, minima);
  const a = investigadora(ctx);
  assert.ok(r.diagnostic().puntsPerSegon > 0);
  a.enMa = true;
  assert.equal(r.diagnostic().puntsPerSegon, 0, 'a la mà no llig');
  a.enMa = false;
  a.dades.estabornit = true;
  assert.equal(r.diagnostic().puntsPerSegon, 0, 'estabornit no llig');
  a.dades.estabornit = false;
  a.dades.investigant = false;
  assert.equal(r.diagnostic().situacio, 'aturada');
});

test('R19-3A · amb tot investigat: «acabada» i 100 %', () => {
  const ctx = context();
  const r = recerca(ctx);
  ctx.estat.recerca.completades = (ctx.dades.equilibri.recerca?.ordre ?? []).map((p) => p.tipus);
  const d = r.diagnostic();
  assert.equal(d.acabada, true);
  assert.equal(d.situacio, 'acabada');
  assert.equal(d.percentatge, 100);
  assert.equal(d.tipus, null);
  assert.equal(d.segonsRestants, 0);
});

test('R19-3A · el percentatge va de 0 a 100 i no s’escapa', () => {
  const ctx = context();
  const r = recerca(ctx);
  const pas = ctx.dades.equilibri.recerca.ordre[0];
  ctx.estat.recerca.actual = pas.tipus;
  ctx.estat.recerca.punts = 0;
  assert.equal(r.estat().percentatge, 0);
  ctx.estat.recerca.punts = Math.floor(pas.cost / 2);
  const mig = r.estat().percentatge;
  assert.ok(mig > 0 && mig < 100, `a mig camí el percentatge ha de ser parcial (${mig})`);
  ctx.estat.recerca.punts = pas.cost * 10;
  assert.equal(r.estat().percentatge, 100, 'passar-se de punts no ha de passar del 100 %');
});

test('R19-3A · preguntar l’estat no gasta punts ni canvia la fitxa', () => {
  const ctx = context();
  const r = recerca(ctx);
  const abans = { punts: ctx.estat.recerca.punts, actual: ctx.estat.recerca.actual };
  for (let i = 0; i < 30; i++) { r.estat(); r.diagnostic(); }
  assert.equal(ctx.estat.recerca.punts, abans.punts);
  assert.equal(ctx.estat.recerca.actual, abans.actual);
});

test('R19-3A · cada fitxa té nom traduït (cap clau en brut al HUD)', () => {
  const ctx = context();
  const r = recerca(ctx);
  for (const pas of ctx.dades.equilibri.recerca?.ordre ?? []) {
    const nom = r.nom(pas.tipus);
    assert.ok(nom && nom !== pas.tipus, `la fitxa «${pas.tipus}» no té text a textos_va.json`);
    assert.ok(!/^recerca\./.test(nom), `«${pas.tipus}» torna la clau en brut`);
  }
});

test('R19-3A · el desbloqueig que diu la recerca és el que diu l’estat', () => {
  const ctx = context();
  const r = recerca(ctx);
  const pas = ctx.dades.equilibri.recerca.ordre[0];
  const clau = { sala: 'sales', trampa: 'trampes', porta: 'portes', encanteri: 'encanteris' }[pas.categoria];
  assert.ok(clau, `categoria desconeguda: ${pas.categoria}`);
  ctx.estat.desbloquejat[clau] = ctx.estat.desbloquejat[clau] ?? [];
  assert.equal(r.estaDesbloquejat(pas.categoria, pas.tipus), false);
  if (!ctx.estat.desbloquejat[clau].includes(pas.tipus)) ctx.estat.desbloquejat[clau].push(pas.tipus);
  assert.equal(r.estaDesbloquejat(pas.categoria, pas.tipus), true);
  assert.equal(r.estaDesbloquejat('categoria_inventada', pas.tipus), false, 'una categoria roïna no peta');
});

test('R19-3A · la classe no depén del mòdul: es pot provar de manera aïllada', () => {
  const ctx = context();
  const aillada = new Recerca(ctx);
  const d = aillada.diagnostic();
  assert.equal(d.situacio, 'falta_sala');
  assert.equal(typeof d.percentatgeRestant, 'number');
  assert.equal(d.percentatgeRestant, Math.max(0, 100 - d.percentatge));
});
