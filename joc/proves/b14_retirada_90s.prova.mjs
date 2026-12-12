/** B14: retirada després de l'última onada, amb el bucle i serveis reals. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';

const json = f => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
function partida(id = 'peniscola') {
  const ctx = crearContext({ equilibri: json('equilibri.json'), nivell: json(`nivells/${id}.json`),
    textos: json('textos_va.json'), bestiari: json('bestiari.json') }, { prova: true, llavor: 1 });
  let fi = null;
  ctx.bus.on(C.EV.JOC_FI, e => { fi = e; });
  for (const m of jugabilitat) m.init?.(ctx);
  const bucle = new Bucle(ctx, jugabilitat);
  ctx.iniciarPartida(); ctx.reprendreTot();
  return { ctx, bucle, final: () => fi };
}
function avancar(p, segons, accio = () => {}) {
  for (let i = 0; i < Math.round(segons / DT_FIX) && p.ctx.estat.nivell.fase === C.FASE.JOC; i++) {
    if (i % 20 === 0) accio(p.ctx);
    p.bucle.pas(DT_FIX);
  }
}
// Mateixa estratègia cava de la PR: quatre parets revelades, cada 30 s,
// ordenades per distància a la porta; la passiva no fa cap acció.
function cava() {
  let ultima = -Infinity;
  return ctx => {
    if (ctx.estat.temps.sim - ultima < 30) return;
    ultima = ctx.estat.temps.sim;
    const m = ctx.mapa, porta = ctx.dades.nivell.portaHerois, parets = [];
    for (let z = 0; z < m.alcada; z++) for (let x = 0; x < m.amplada; x++) {
      if (m.revelat(x, z) && m.esCavable(x, z) && !m.marcat(x, z))
        parets.push({ x, z, d: Math.hypot(x - porta.x, z - porta.z) });
    }
    parets.sort((a, b) => a.d - b.d);
    for (const p of parets.slice(0, 4)) ctx.serveis.obtenir('joc.ordres').marcar(p.x, p.z, true);
  };
}
for (const [nom, accio] of [['passiva', () => {}], ['cava', cava()]]) {
  test(`B14 · ${nom} arriba a un final amb les onades reals`, () => {
    const p = partida();
    let inici = null, capturat = null, retirada = null;
    p.ctx.bus.on(C.EV.ONADA_INICI, ({ num }) => {
      if (num !== 3) return;
      inici = p.ctx.estat.temps.sim;
      // Manté un invasor viu encallat: sense retirada la prova no acaba.
      capturat = p.ctx.serveis.obtenir('joc.herois').crear(C.HEROI.CARABASSA, {
        x: 16.5, z: 26.5, dades: { portatPer: 99999 },
      });
    });
    avancar(p, 600, ctx => {
      accio(ctx);
      if (capturat?.dades.fugidaPeniscola && retirada === null) retirada = ctx.estat.temps.sim;
    });
    assert.ok(retirada !== null, 'la retirada ha d’haver començat');
    assert.ok(retirada - inici >= 90 - 1e-8, 'no pot retirar abans dels 90 s');
    assert.ok(p.final(), 'no pot quedar-se sense final');
    assert.equal(p.final().resultat, 'victoria');
    assert.equal(p.final().motiu, 'onades');
    assert.ok(p.final().estrelles >= 1 && p.final().estrelles <= 3);
  });
}

test('B14 · als 90 s, no abans ni en pausa, es dirigixen al Cau i deixen la càrrega', () => {
  const p = partida(), { ctx } = p, onades = ctx.serveis.obtenir('joc.onades');
  // Event real, sense la cua, i un invasor controlat fora de l'abast dels monstres.
  onades.iniciarOnada(3, true); onades._cua.length = 0;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.CARABASSA, {
    x: 16.5, z: 26.5, dades: { carrega: 25 },
  });
  const inici = ctx.estat.temps.sim;
  ctx.estat.temps.sim = inici + 89.99;
  ctx.serveis.obtenir('joc.b14_final').tick(0.05);
  assert.notEqual(h.dades.fugidaPeniscola, true);
  ctx.estat.temps.sim = inici + 90;
  ctx.estat.temps.pausat = true;
  ctx.serveis.obtenir('joc.b14_final').tick(0.05);
  assert.notEqual(h.dades.fugidaPeniscola, true);
  ctx.estat.temps.pausat = false;
  ctx.serveis.obtenir('joc.b14_final').tick(0.05);
  assert.equal(h.dades.fugidaPeniscola, true);
  assert.equal(h.dades.carrega, 0);
  assert.ok(ctx.entitats.perTipus(C.ITEM.CARAMELS).some(e => e.dades.robats === 25));
  const abans = Math.hypot(h.x - 14.5, h.z - 17.5);
  for (let i = 0; i < 200 && ctx.entitats.get(h.id); i++) ctx.serveis.obtenir('joc.herois').tick(DT_FIX);
  assert.ok(!ctx.entitats.get(h.id) || Math.hypot(h.x - 14.5, h.z - 17.5) < abans);
});

test('B14 · ruta impossible o invasor capturat no impedeix acabar; cua pendent sí', () => {
  const p = partida(), { ctx } = p, onades = ctx.serveis.obtenir('joc.onades');
  for (const i of [1, 2, 3]) onades.iniciarOnada(i, true);
  onades._cua.length = 0;
  const h = ctx.serveis.obtenir('joc.herois').crear(C.HEROI.CARABASSA, {
    x: 16.5, z: 26.5, dades: { alRaco: true },
  });
  ctx.estat.temps.sim += 90;
  const f = ctx.serveis.obtenir('joc.b14_final');
  f.tick(0.05);
  assert.equal(h.dades.fugidaPeniscola, true);
  onades._cua.push({ tipus: C.HEROI.FANTASMA, num: 3 });
  ctx.estat.temps.sim += 30;
  f.tick(3);
  assert.equal(ctx.entitats.get(h.id), null);
  assert.equal(p.final(), null, 'mai guanyar amb invasors pendents de crear');
  onades._cua.length = 0;
  f.tick(3);
  assert.equal(p.final()?.resultat, 'victoria');
});

test('B14 · saldo zero per despesa es resol després del termini de recuperació', () => {
  const p = partida(), { ctx } = p, onades = ctx.serveis.obtenir('joc.onades');
  for (const i of [1, 2, 3]) onades.iniciarOnada(i, true);
  onades._cua.length = 0;
  ctx.estat.recursos.caramels = 0;
  const f = ctx.serveis.obtenir('joc.b14_final');
  ctx.estat.temps.sim += 149.9; f.tick(0.05);
  assert.equal(p.final(), null);
  ctx.estat.temps.sim += 0.1; f.tick(0.05);
  assert.equal(p.final()?.resultat, 'derrota');
  assert.equal(p.final()?.motiu, 'saldo_retirada');
});

test('Morella no hereta la retirada de Peníscola', () => {
  const p = partida('morella');
  assert.equal(p.ctx.serveis.obtenir('joc.b14_final'), null);
});
