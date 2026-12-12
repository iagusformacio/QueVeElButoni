/** Peníscola · la retirada amable de la darrera onada no deixa estratègies penjades. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));

function partida() {
  const ctx = crearContext({
    equilibri: json('equilibri.json'),
    nivell: json('nivells/peniscola.json'),
    textos: json('textos_va.json'),
    bestiari: json('bestiari.json'),
  }, { llavor: 31, prova: true });
  const finals = [];
  ctx.bus.on(C.EV.JOC_FI, (d) => finals.push(d));
  for (const modul of jugabilitat) modul.init?.(ctx);
  ctx.iniciarPartida();
  ctx.reprendreTot();
  return { ctx, finals, bucle: new Bucle(ctx, jugabilitat) };
}

function avancar(ctx, bucle, segons) {
  for (let i = 0; i < Math.round(segons / DT_FIX) && ctx.estat.nivell.fase === C.FASE.JOC; i++) {
    bucle.pas(DT_FIX);
  }
}

function prepararUltimaOnada(ctx) {
  const onades = ctx.serveis.obtenir('joc.onades');
  for (const num of [1, 2, 3]) onades.iniciarOnada(num, true);
  onades._cua.length = 0;
  const heroi = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.FANTASMA, {
    x: 16.5,
    z: 23.5,
    // És viu però no intervé abans que vença el rellotge; la retirada pactada
    // ha de tindre preferència sobre este estat temporal.
    dades: { atorditFins: 100000 },
  });
  return heroi;
}

function provarEstrategia(nom, preparar) {
  const { ctx, finals, bucle } = partida();
  preparar(ctx);
  const heroi = prepararUltimaOnada(ctx);
  const vida = heroi.vida;
  const valentia = heroi.dades.valentia;
  const final = ctx.serveis.obtenir('joc.b14_final');

  avancar(ctx, bucle, 89.95);
  assert.equal(heroi.dades.fugidaCapACau, undefined, `${nom}: abans dels 90 s no es retira`);
  assert.equal(final.estat().fugidaUltimaOnada, false, `${nom}: el temporitzador encara no ha vençut`);

  avancar(ctx, bucle, 0.1);
  assert.equal(heroi.dades.fugidaCapACau, true, `${nom}: l'invasor viu va cap al Cau`);
  assert.equal(heroi.vida, vida, `${nom}: la retirada no fa dany`);
  assert.equal(heroi.dades.valentia, valentia, `${nom}: la retirada no canvia la valentia`);
  assert.equal(final.estat().invasorsFugitsCapAlCau, 1, `${nom}: només compta l'invasor viu`);

  avancar(ctx, bucle, 12);
  assert.equal(ctx.entitats.existix(heroi.id), false, `${nom}: arriba al Cau i ix de la llista activa`);
  assert.equal(ctx.estat.nivell.fase, C.FASE.VICTORIA, `${nom}: la retirada compta com una onada neta`);
  assert.equal(finals.length, 1, `${nom}: només hi ha un final`);
  assert.equal(finals[0].motiu, 'onades', `${nom}: conserva el motiu de victòria`);
}

test('Peníscola · l’estratègia passiva acaba amb la retirada als 90 s', () => {
  provarEstrategia('passiva', () => {});
});

test('Peníscola · l’estratègia cava acaba amb la mateixa retirada als 90 s', () => {
  provarEstrategia('cava', (ctx) => {
    const ordres = ctx.serveis.obtenir('joc.ordres');
    for (let z = 0; z < ctx.mapa.alcada; z++) {
      for (let x = 0; x < ctx.mapa.amplada; x++) {
        if (!ordres.potMarcar(x, z)) continue;
        assert.equal(ordres.marcar(x, z, true), true, 'cava marca una roca real');
        return;
      }
    }
    assert.fail('el mapa de Peníscola ha de tindre almenys una roca cavable revelada');
  });
});
