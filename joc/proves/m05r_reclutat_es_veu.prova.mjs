/**
 * M-05r · el gegant reclutat ha de tornar a vore's
 * ================================================
 *
 *   node --test proves/m05r_reclutat_es_veu.prova.mjs      (des de l'arrel de `joc/`)
 *
 * El premi que no es veia: el gegant que se'n va per la porta queda `fora` i el
 * motor no el pinta (`_amagar`). En guanyar la partida es prem «reclutar», el
 * mòdul diu que sí (`estat: 'reclutat'`)… i **en pantalla no passa res**, perquè
 * ningú el tornava a fer visible.
 *
 * Era una decisió oberta des de l'01/11 (nota M-05k, §6). Es tanca així: qui
 * torna, celebra. I es pot apagar amb `{ celebrar: false }`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { Camins } from '../src/jugabilitat/cami.js';
import { Tombatossals, TRANSICIONS } from '../src/jugabilitat/tombatossals.js';
import { FASE, SALA, BANDOL, TERRENY, EV } from '../src/nucli/contracte.js';

const GEGANT = 'tombatossals';
const DT = 1 / 32;

function escenari({ opcions = {}, ambPorta = true, ambCau = false } = {}) {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  ctx.dades.equilibri.herois[GEGANT] = { vida: 100, valentia: 100, atac: 0, velocitat: 1.6 };
  for (let z = 14; z <= 32; z++) for (let x = 12; x <= 32; x++) ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  if (ambPorta) {
    ctx.mapa.posarTerreny(22, 29, TERRENY.PORTA_HEROIS);
    ctx.dades.nivell.portaHerois = { x: 22, z: 29 };
  }
  if (ambCau) {
    // Paret que tanca la porta i un Cau del costat: el gegant se n'hi va.
    const caselles = [{ x: 20, z: 22 }, { x: 21, z: 22 }, { x: 20, z: 23 }, { x: 21, z: 23 }];
    for (const c of caselles) ctx.mapa.posarTerreny(c.x, c.z, TERRENY.SOL);
    ctx.sales.crear(SALA.CAU, caselles, BANDOL.MONSTRES, {});
    for (let x = 0; x < ctx.mapa.amplada; x++) ctx.mapa.posarTerreny(x, 26, TERRENY.ROCA);
  }
  ctx.serveis.registrar('joc.camins', new Camins(ctx));
  const cap = new Tombatossals(ctx, opcions);
  ctx.serveis.registrar('joc.tombatossals', cap);
  const g = cap.crearAlNivell(18.5, 20.5);
  // Un espia del bus per a vore què s'emet.
  const fx = [];
  ctx.bus.on(EV.FX, (e) => fx.push(e));
  return { ctx, cap, g, fx };
}

function avancar(esc, segons) {
  const ticks = Math.round(segons / DT);
  for (let i = 0; i < ticks; i++) {
    esc.ctx.estat.temps.sim = (esc.ctx.estat.temps.sim ?? 0) + DT;
    esc.cap.tick(DT);
  }
}

/** El camí complet de la porta: colp de 100 i 30 s de fugida. */
function eixirPerLaPorta(esc) {
  esc.cap.aplicarImpacte(esc.g, { id: 'masclet#1', potencia: 100 });
  avancar(esc, 30);
  assert.equal(esc.cap.estat(esc.g), 'fora', 'l’escenari ha de deixar-lo fora');
}

/* ══════════════════════════════════════════════════════════════════════════ */

test('R1 · el defecte: en eixir per la porta el motor ja no el pinta', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  assert.equal(esc.g.visible, false, 'ací està el motiu pel qual reclutar-lo no es veia');
  assert.equal(esc.g.dades.fora, true);
});

test('R2 · i el premi que no es veia: reclutar-lo el torna a fer visible', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  const r = esc.cap.reclutar(esc.g, { victoria: true });
  assert.equal(r.fet, true);
  assert.equal(esc.cap.estat(esc.g), 'reclutat');
  assert.equal(esc.g.visible, true, 'el gegant ha de tornar a vore’s');
  assert.equal(esc.g.dades.visible, true);
  assert.equal(esc.g.dades.amagat, false);
  assert.equal(esc.g.dades.fora, false, 'ja no està fora: està a la plaça, celebrant');
});

test('R3 · i celebra: confeti una volta, en la seua casella', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  esc.cap.reclutar(esc.g, { victoria: true });
  const confeti = esc.fx.filter((e) => e.tipus === 'confeti');
  assert.equal(confeti.length, 1, `confeti: ${confeti.length}`);
  assert.equal(Math.floor(confeti[0].x), Math.floor(esc.g.x), 'el confeti ha de caure damunt d’ell');
  assert.equal(esc.cap.celebracions, 1);
});

test('R4 · reclutar dos voltes no fa dos confetis', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  esc.cap.reclutar(esc.g, { victoria: true });
  const r2 = esc.cap.reclutar(esc.g, { victoria: true });
  assert.equal(r2.fet, false, 'reclutat és final');
  assert.equal(esc.fx.filter((e) => e.tipus === 'confeti').length, 1);
  assert.equal(esc.cap.celebracions, 1);
});

test('R5 · sense victòria no passa res de res (ni es fa visible)', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  const r = esc.cap.reclutar(esc.g, { victoria: false });
  assert.equal(r.fet, false);
  assert.equal(r.motiu, 'la partida no està guanyada');
  assert.equal(esc.g.visible, false, 'si no es recluta, seguix amagat');
  assert.equal(esc.cap.celebracions, 0);
  assert.equal(esc.fx.filter((e) => e.tipus === 'confeti').length, 0);
});

test('R6 · `celebrar:false` recluta igual, però sense tornar-lo a pintar', () => {
  const esc = escenari({ opcions: { celebrar: false } });
  eixirPerLaPorta(esc);
  const r = esc.cap.reclutar(esc.g, { victoria: true });
  assert.equal(r.fet, true);
  assert.equal(esc.cap.estat(esc.g), 'reclutat');
  assert.equal(esc.g.visible, false, 'l’opció apagada ha de respectar el comportament antic');
  assert.equal(esc.cap.celebracions, 0);
});

test('R7 · el que ix del CAU també torna (és el mateix premi)', () => {
  const esc = escenari({ ambCau: true });
  esc.cap.aplicarImpacte(esc.g, { id: 'masclet#1', potencia: 100 });
  avancar(esc, 30);
  assert.equal(esc.cap.estat(esc.g), 'alCau');
  const r = esc.cap.reclutar(esc.g, { victoria: true });
  assert.equal(r.fet, true);
  assert.equal(esc.g.visible, true);
  assert.equal(esc.g.dades.amagat, false);
});

test('R8 · les transicions del contracte no s’han tocat', () => {
  assert.deepEqual({ ...TRANSICIONS }, {
    dret: ['fugint'], fugint: ['alCau', 'fora', 'dret'], alCau: ['reclutat'], fora: ['reclutat'], reclutat: [],
  });
});

test('R9 · la celebració no reobri la fuita: ni `fugint` ni `senseRuta` es tornen a posar', () => {
  const esc = escenari();
  eixirPerLaPorta(esc);
  esc.cap.reclutar(esc.g, { victoria: true });
  const b = esc.cap.banderes(esc.g);
  assert.equal(b.estat, 'reclutat');
  assert.equal(b.fugint, false, 'un reclutat no fuig');
  assert.equal(b.confirmada, true, 'l’arribada es va confirmar i això no se solapa');
  assert.equal(b.fugidaPerValentia, true, 'el motiu de la fugida no es borra');
});
