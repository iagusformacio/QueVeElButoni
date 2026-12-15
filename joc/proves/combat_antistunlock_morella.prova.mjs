import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { Combat } from '../src/jugabilitat/combat.js';
import { Herois } from '../src/jugabilitat/herois.js';
import { INSTANT_BU } from '../src/jugabilitat/ensurts_r19_2c.js';
import { ANIM, BANDOL, CATEGORIA, FASE, HEROI, MONSTRE } from '../src/nucli/contracte.js';

function prepararEscena() {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  ctx.estat.temps.pausat = false;
  ctx.estat.temps.segons = 10;
  ctx.estat.temps.sim = 10;
  const herois = new Herois(ctx);
  ctx.serveis.registrar('joc.herois', herois);
  const combat = new Combat(ctx);
  ctx.serveis.registrar('joc.combat', combat);
  const bubota = ctx.entitats.crear(MONSTRE.BUBOTA, {
    x: 15, z: 20, vida: 120, vidaMax: 120, bandol: BANDOL.MONSTRES, dades: {},
  });
  const bruixeta = herois.crear(HEROI.BRUIXETA, { x: 16, z: 20 });
  return { ctx, combat, bubota, bruixeta };
}

test('Combat anti-stunlock: el primer colp aplica feritFins, el segon dins de la finestra deixa fer el BU i després torna a aplicar', () => {
  const { ctx, combat, bubota, bruixeta } = prepararEscena();

  // 1. Primer colp a t=10 s: aplica feritFins (10.35 s) i ANIM.FERIT.
  const dany1 = combat.ferir(bubota, 8, bruixeta);
  assert.equal(dany1, 8);
  assert.equal(bubota.vida, 112);
  assert.equal(bubota.anim, ANIM.FERIT);
  assert.ok(Math.abs(bubota.dades.feritFins - (10 + combat.cfg.segonsFerit)) < 1e-6);

  // 2. Avancem fins que passa el breu feritFins (t=10.40) i la Bubota inicia el BU.
  ctx.estat.temps.segons = 10.40;
  ctx.estat.temps.sim = 10.40;
  const valInicial = bruixeta.dades.valentia;
  const iniciat = combat.ensurts.iniciar(bubota, bruixeta, 12, { abast: 2 });
  assert.equal(iniciat, true);

  // 3. Durant el BU (t=10.65), rep un segon colp dins la finestra d'immunitat:
  //    però NO reinicia feritFins, de manera que el BU es completa a t=10.90!
  ctx.estat.temps.segons = 10.65;
  ctx.estat.temps.sim = 10.65;
  bubota.anim = ANIM.ATACAR;
  const dany2 = combat.ferir(bubota, 8, bruixeta);
  assert.equal(dany2, 8);
  assert.equal(bubota.vida, 104);
  assert.ok(bubota.dades.feritFins <= 10.40, 'no ha de reiniciar feritFins dins de la finestra');

  combat.ensurts.tick(INSTANT_BU + 0.05);
  assert.ok(bruixeta.dades.valentia < valInicial, 'la Bubota ha de poder completar el BU sense stunlock');

  // 4. Passada la finestra segonsFerit + segonsImmunitatFerit, el següent colp torna a aplicar feritFins.
  const tDespres = 10 + combat.cfg.segonsFerit + combat.cfg.segonsImmunitatFerit + 0.05;
  ctx.estat.temps.segons = tDespres;
  ctx.estat.temps.sim = tDespres;
  combat.ferir(bubota, 8, bruixeta);
  assert.equal(bubota.anim, ANIM.FERIT);
  assert.ok(Math.abs(bubota.dades.feritFins - (tDespres + combat.cfg.segonsFerit)) < 1e-6);
});
