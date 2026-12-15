import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { Campanya } from '../src/jugabilitat/campanya.js';
import { connectarCampanya } from '../src/jugabilitat/campanya_connexio.js';
import { Pou } from '../src/jugabilitat/pou.js';
import { nouContext } from './arnes.mjs';

const dadesDir = new URL('../dades/', import.meta.url);
const json = (ruta) => JSON.parse(readFileSync(new URL(ruta, dadesDir), 'utf8'));

function crearMagatzem(id) {
  const nivells = json('nivells/index.json').nivells;
  const pos = nivells.findIndex((n) => n.id === id);
  const previs = nivells.slice(0, Math.max(0, pos));
  let val = JSON.stringify({
    versio: 1,
    guanyats: previs.map((n) => n.id),
    reclutats: previs.map((n) => n.recluta).filter(Boolean),
  });
  return {
    getItem: () => val,
    setItem: (_k, v) => { val = String(v); },
  };
}

function casellesPropiesLliures(ctx) {
  const perola = ctx.dades.nivell.perola;
  const gegants = ctx.serveis.obtenir('joc.tombatossals')?.actors?.() ?? [];
  const llista = [];
  for (let z = 0; z < ctx.mapa.alcada; z++) {
    for (let x = 0; x < ctx.mapa.amplada; x++) {
      if (!ctx.mapa.esSolDe(x, z, C.BANDOL.MONSTRES) || ctx.mapa.bloquejat(x, z) || ctx.mapa.salaId(x, z)) continue;
      if (gegants.some((g) => Math.floor(g.x) === x && Math.floor(g.z) === z)) continue;
      llista.push({ x, z, d: (x - perola.x) ** 2 + (z - perola.z) ** 2 });
    }
  }
  return llista.sort((a, b) => a.d - b.d || a.z - b.z || a.x - b.x);
}

function construirSales(ctx, llista) {
  const construccio = ctx.serveis.obtenir('joc.construccio');
  for (const [tipus, quantitat] of llista) {
    let fetes = 0;
    for (const casella of casellesPropiesLliures(ctx)) {
      if (fetes >= quantitat) break;
      if (construccio.construir('sala', tipus, casella.x, casella.z)) fetes++;
    }
  }
}

function construirBloc3x3(ctx, tipus, reserva = 0) {
  const construccio = ctx.serveis.obtenir('joc.construccio');
  const gegants = ctx.serveis.obtenir('joc.tombatossals')?.actors?.() ?? [];
  const perola = ctx.dades.nivell.perola;
  const llocs = [];
  for (let z0 = 1; z0 <= ctx.mapa.alcada - 4; z0++) {
    for (let x0 = 1; x0 <= ctx.mapa.amplada - 4; x0++) {
      let ok = true;
      for (let dz = 0; dz < 3 && ok; dz++) {
        for (let dx = 0; dx < 3; dx++) {
          const x = x0 + dx;
          const z = z0 + dz;
          if (!ctx.mapa.esSolDe(x, z, C.BANDOL.MONSTRES) || ctx.mapa.bloquejat(x, z) || ctx.mapa.salaId(x, z)) {
            ok = false;
            break;
          }
          if (gegants.some((g) => Math.floor(g.x) === x && Math.floor(g.z) === z)) {
            ok = false;
            break;
          }
        }
      }
      if (ok) llocs.push({ x0, z0, d: (x0 + 1 - perola.x) ** 2 + (z0 + 1 - perola.z) ** 2 });
    }
  }
  if (!llocs.length) return false;
  llocs.sort((a, b) => a.d - b.d);
  const cost = (ctx.dades.equilibri.sales?.[tipus]?.cost ?? 250) * 9;
  if (ctx.estat.recursos.caramels < cost + reserva) return false;
  const { x0, z0 } = llocs[0];
  let fetes = 0;
  for (let dz = 0; dz < 3; dz++) {
    for (let dx = 0; dx < 3; dx++) {
      if (construccio.construir('sala', tipus, x0 + dx, z0 + dz)) fetes++;
    }
  }
  return fetes === 9;
}

async function prepararPartida(id, campanyaId = null) {
  const fitxer = id === 'nivell1' ? 'nivell1.json' : `nivells/${id}.json`;
  const dades = {
    equilibri: json('equilibri.json'),
    nivell: json(fitxer),
    textos: json('textos_va.json'),
    bestiari: json('bestiari.json'),
  };
  const ctx = crearContext(dades, { llavor: 1, prova: true, debug: false });
  for (const m of jugabilitat) await m.init?.(ctx);
  let campanya = null;
  if (campanyaId) {
    campanya = new Campanya(json('nivells/index.json'), { magatzem: crearMagatzem(campanyaId) });
    connectarCampanya(ctx, campanya, campanyaId);
  }
  ctx.iniciarPartida();
  ctx.reprendreTot();
  return { ctx, campanya };
}

test('E2E · Micalet (nivell1) arriba a victòria derrotant la Fallera Embutida', async () => {
  const { ctx } = await prepararPartida('nivell1', null);
  const ordres = ctx.serveis.obtenir('joc.ordres');
  const encanteris = ctx.serveis.obtenir('joc.encanteris');

  // Obrim corredor cap al Pou des de la Perola
  for (let x = 13; x <= 20; x++) ordres.marcar(x, 24, true);
  construirSales(ctx, [[C.SALA.SAC, 2], [C.SALA.CAU, 6], [C.SALA.FORN, 4]]);

  const finals = [];
  ctx.bus.on(C.EV.JOC_FI, (d) => finals.push(d));
  const bucle = new Bucle(ctx, jugabilitat);

  const ticks = Math.ceil(1400 / DT_FIX);
  for (let tick = 0; tick < ticks && finals.length === 0; tick++) {
    bucle.tick(DT_FIX);
    if (tick === 1200) {
      for (let z = 17; z <= 19; z++) {
        for (let x = 22; x <= 24; x++) ordres.marcar(x, z, true);
      }
    }
    if (tick % 20 === 0) {
      const actius = ctx.entitats.perCategoria(C.CATEGORIA.HEROI)
        .filter((e) => !e.dades?.fugint && !e.dades?.estabornit);
      const fallera = actius.find((e) => e.tipus === 'fallera_embutida');
      const objectiu = fallera ?? actius[0];
      if (objectiu) {
        encanteris?.llancar?.(C.ENCANTERI.QUE_VE, Math.floor(objectiu.x), Math.floor(objectiu.z));
        if (fallera && ctx.estat.recursos.por >= 100) {
          encanteris?.llancar?.(C.ENCANTERI.ESPANT, Math.floor(objectiu.x), Math.floor(objectiu.z));
        }
      }
    }
  }

  assert.equal(finals.length, 1);
  assert.equal(finals[0].resultat, 'victoria');
  assert.equal(finals[0].motiu, 'fallera');
  assert.equal(ctx.serveis.obtenir('joc.onades')?.estat()?.falleraDerrotada, true);
});

test('E2E · Morella i Peníscola acaben amb victòria real i estreles', async () => {
  for (const id of ['morella', 'peniscola']) {
    const { ctx } = await prepararPartida(id, id);
    construirSales(ctx, [[C.SALA.SAC, 2], [C.SALA.CAU, 2], [C.SALA.FORN, 2]]);
    const encanteris = ctx.serveis.obtenir('joc.encanteris');
    const finals = [];
    ctx.bus.on(C.EV.JOC_FI, (d) => finals.push(d));
    const bucle = new Bucle(ctx, jugabilitat);

    const ticks = Math.ceil(900 / DT_FIX);
    for (let tick = 0; tick < ticks && finals.length === 0; tick++) {
      bucle.tick(DT_FIX);
      if (tick % 100 === 0) {
        const heroi = ctx.entitats.perCategoria(C.CATEGORIA.HEROI)
          .find((e) => !e.dades?.fugint && !e.dades?.estabornit);
        if (heroi) encanteris?.llancar?.(C.ENCANTERI.QUE_VE, Math.floor(heroi.x), Math.floor(heroi.z));
      }
    }

    assert.equal(finals.length, 1, `${id} hauria d'acabar`);
    assert.equal(finals[0].resultat, 'victoria', `${id} hauria de guanyar`);
    if (id === 'peniscola') {
      assert.ok((finals[0].estrelles ?? 0) >= 1, 'Peníscola atorga almenys 1 estrela');
    }
  }
});

test('E2E · Castelló i Vila-real completen Rondalles, Taller, Masclets via posarPlanol i victòria B16', async () => {
  for (const id of ['castello', 'vilareal']) {
    const { ctx, campanya } = await prepararPartida(id, id);
    const ordres = ctx.serveis.obtenir('joc.ordres');
    const trampes = ctx.serveis.obtenir('joc.trampes');
    const encanteris = ctx.serveis.obtenir('joc.encanteris');
    const b16 = ctx.serveis.obtenir('joc.b16');

    for (const x of [24, 25, 26]) for (const z of [9, 10, 11]) ordres.marcar(x, z, true);
    construirSales(ctx, [[C.SALA.SAC, 5], [C.SALA.CAU, 2], [C.SALA.FORN, 2]]);

    const finals = [];
    const sons = [];
    ctx.bus.on(C.EV.JOC_FI, (d) => finals.push(d));
    ctx.bus.on(C.EV.SO, (d) => sons.push(d.nom));
    const bucle = new Bucle(ctx, jugabilitat);

    let rondallesFeta = false;
    let tallerFet = false;
    let planols = 0;

    const ticks = Math.ceil(1400 / DT_FIX);
    for (let tick = 0; tick < ticks && finals.length === 0; tick++) {
      bucle.tick(DT_FIX);
      if (tick % 100 === 0) {
        // Quan es revela el soterrani (20:34), marquem accés i vetes/torrons
        for (const z of [16, 17]) ordres.marcar(7, z, true);
        for (let x = 4; x <= 6; x++) for (let z = 15; z <= 19; z++) ordres.marcar(x, z, true);

        const car = ctx.estat.recursos.caramels;
        if (!rondallesFeta && car >= 2250) {
          rondallesFeta = construirBloc3x3(ctx, C.SALA.RONDALLES);
        }
        if (!tallerFet && (ctx.estat.desbloquejat?.sales ?? []).includes('taller') && car >= 2750) {
          tallerFet = construirBloc3x3(ctx, C.SALA.TALLER, 500);
        }
        if (tallerFet && planols < 6 && (ctx.estat.desbloquejat?.trampes ?? []).includes('masclet') && car >= 150) {
          const obj = (b16?.actorsNivell ?? []).find((g) => g.dades?.objectiuB16 && g.dades?.estat === 'dret');
          if (obj) {
            const gx = Math.floor(obj.x);
            const gz = Math.floor(obj.z);
            const tePlanol = (trampes.planols?.() ?? []).some((p) => p.x === gx && p.z === gz);
            const teInstalada = (trampes.instalades?.() ?? []).some((t) => Math.floor(t.x) === gx && Math.floor(t.z) === gz);
            if (!tePlanol && !teInstalada && trampes.posarPlanol(C.TRAMPA.MASCLET, gx, gz)) {
              planols++;
            }
          }
        }
        const heroi = ctx.entitats.perCategoria(C.CATEGORIA.HEROI)
          .find((e) => !e.dades?.fugint && !e.dades?.estabornit);
        if (heroi) encanteris?.llancar?.(C.ENCANTERI.QUE_VE, Math.floor(heroi.x), Math.floor(heroi.z));
      }
    }

    assert.equal(finals.length, 1, `${id} hauria d'acabar`);
    assert.equal(finals[0].resultat, 'victoria', `${id} hauria de guanyar`);
    assert.ok(rondallesFeta && tallerFet, `${id} va bastir Rondalles i Taller`);
    // En Castelló els monstres ja baixen la valentia de Tombatossals fins al 5 % amb BU, així que 1 sol masclet el fa fugir;
    // en Vila-real en calen almenys 3 (100 -> 60 -> 20 -> 0).
    assert.ok(planols >= (id === 'vilareal' ? 3 : 1), `${id} va usar plànols de masclet al Taller (${planols})`);

    if (id === 'castello') {
      assert.ok(campanya.estat().reclutats.includes('tombatossals'), 'Castelló recluta Tombatossals');
    } else {
      const ajudant = b16.actorsNivell.find((g) => g.tipus === 'tombatossals');
      const objectiu = b16.actorsNivell.find((g) => g.tipus === 'pasqualet');
      assert.equal(ajudant?.dades?.paperB16, 'ajudant');
      assert.equal(objectiu?.dades?.fugidaPerValentia, true);
      assert.ok(sons.includes('tirori'), 'Vila-real emet el so tirori');
    }
  }
});

test('Pou · evita el bloqueig en campanya: deixa entrar 1 Bruixa/Dimoni encara amb maximMonstres ple i respecta filtre', () => {
  const dadesIndex = json('nivells/index.json');
  const eq = json('equilibri.json');
  const camp = new Campanya(dadesIndex, { magatzem: crearMagatzem('castello') });

  const ctx = nouContext();
  ctx.serveis.registrar('joc.campanya', {
    permetMonstre: (t) => camp.permetMonstre('castello', t),
  });
  const pouSala = ctx.sales.perTipus(C.SALA.POU)[0];
  pouSala.propietari = C.BANDOL.MONSTRES;
  ctx.sales.crear(C.SALA.CAU, [{ x: 20, z: 20 }], C.BANDOL.MONSTRES);
  const casRond = [];
  for (let dz = 0; dz < 3; dz++) for (let dx = 0; dx < 3; dx++) casRond.push({ x: 20 + dx, z: 26 + dz });
  ctx.sales.crear(C.SALA.RONDALLES, casRond, C.BANDOL.MONSTRES);

  const maxim = eq.pou?.maximMonstres ?? 20;
  for (let i = 0; i < maxim; i++) {
    ctx.entitats.crear(C.MONSTRE.BUBOTA, { x: 24.5, z: 24.5, vida: 100, vidaMax: 100 });
  }
  const pou = new Pou(ctx);
  assert.equal(pou.comptarMonstres(), maxim);

  // Primer tic amb comptador ple -> ha de deixar entrar 1 Bruixa indispensable
  pou._temps = 0.01;
  pou.tick(0.05);
  assert.equal(ctx.entitats.perTipus(C.MONSTRE.BRUIXA).length, 1);

  // Segon tic amb comptador encara ple i Bruixa ja present -> NO ha de deixar entrar ni 2a Bruixa ni 21a Bubota
  pou._temps = 0.01;
  pou.tick(0.05);
  assert.equal(ctx.entitats.perTipus(C.MONSTRE.BRUIXA).length, 1);
  assert.equal(ctx.entitats.perTipus(C.MONSTRE.BUBOTA).length, maxim);

  // En Morella (sense Bruixa permesa) amb el mateix estat ple, no entra cap Bruixa
  const ctxMorella = nouContext();
  ctxMorella.serveis.registrar('joc.campanya', {
    permetMonstre: (t) => camp.permetMonstre('morella', t),
  });
  ctxMorella.sales.perTipus(C.SALA.POU)[0].propietari = C.BANDOL.MONSTRES;
  ctxMorella.sales.crear(C.SALA.CAU, [{ x: 20, z: 20 }], C.BANDOL.MONSTRES);
  ctxMorella.sales.crear(C.SALA.RONDALLES, casRond, C.BANDOL.MONSTRES);
  for (let i = 0; i < maxim; i++) {
    ctxMorella.entitats.crear(C.MONSTRE.BUBOTA, { x: 24.5, z: 24.5, vida: 100, vidaMax: 100 });
  }
  const pouM = new Pou(ctxMorella);
  pouM._temps = 0.01;
  pouM.tick(0.05);
  assert.equal(ctxMorella.entitats.perTipus(C.MONSTRE.BRUIXA).length, 0);
  assert.equal(ctxMorella.entitats.perTipus(C.MONSTRE.BUBOTA).length, maxim);
});
