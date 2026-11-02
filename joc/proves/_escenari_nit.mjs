/**
 * Escenari compartit de nit, per a les bateries que simulen partides senceres.
 * Propietat: ELENA.
 *
 * Trau de `nit_balance.prova.mjs` la part de muntatge (context, mapa, sales, tropa,
 * trampes, portes i encanteris del jugador) perquè més d'una bateria puguen simular
 * nits senceres sense copiar-hi seixanta línies. La bateria original no es toca: si
 * este mòdul canvia, `nit_balance` seguix passant o fallant pel seu compte.
 */
import { readFileSync } from 'node:fs';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';

export { Bucle, DT_FIX, C, jugabilitat };

/** Carrega els quatre JSON de `joc/dades/` (el disc és la font de veritat). */
export function dades() {
  const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
  return {
    equilibri: json('equilibri.json'),
    nivell: json('nivell1.json'),
    textos: json('textos_va.json'),
    bestiari: json('bestiari.json'),
  };
}

/** Context nou amb llavor. `prova: true` evita efectes de presentació. */
export function nou(llavor = 7, d = dades()) {
  return crearContext(d, { llavor, prova: true, debug: false });
}

function casella(ctx, x, z) {
  ctx.mapa.posarTerreny(x, z, C.TERRENY.SOL);
  ctx.mapa.posarPropietari(x, z, C.BANDOL.MONSTRES);
  ctx.mapa.posarBloquejat(x, z, false);
  ctx.mapa.posarMarca(x, z, false);
  ctx.mapa.posarSala(x, z, 0);
  ctx.mapa.posarRevelat(x, z, true);
}

function sala(ctx, tipus, x0, z0) {
  const cells = [];
  for (let z = z0; z < z0 + 3; z++) {
    for (let x = x0; x < x0 + 3; x++) { casella(ctx, x, z); cells.push({ x, z }); }
  }
  return ctx.sales.crear(tipus, cells, C.BANDOL.MONSTRES, {});
}

function monstre(ctx, tipus, x, z) {
  const st = ctx.dades.equilibri.monstres?.[tipus] ?? { vida: 100 };
  const e = ctx.entitats.crear(tipus, {
    x, z, vida: st.vida, vidaMax: st.vida,
    bandol: C.BANDOL.MONSTRES, anim: C.ANIM.REPOS, dades: { humor: 100 },
  });
  ctx.serveis.obtenir('joc.necessitats')?.inicialitzar(e);
  return e;
}

function corredor(ctx) {
  for (let z = 26; z <= 44; z++) casella(ctx, 24, z);
  for (let z = 27; z <= 43; z++) casella(ctx, 25, z);
}

/**
 * Muntanya la defensa de l'escenari.
 * @param {number} nivell 0 = res · 1 = bàsica · 2 = completa (amb Socarrat, Ponentà i Drac despert)
 */
export function defenses(ctx, nivell) {
  if (nivell === 0) return;
  corredor(ctx);
  const rooms = [C.SALA.CAU, C.SALA.FORN, C.SALA.SAC, C.SALA.TRINQUET,
    C.SALA.RONDALLES, C.SALA.TALLER, C.SALA.RACO, C.SALA.BAR];
  rooms.forEach((tipus, i) => sala(ctx, tipus, 5 + (i % 4) * 4, 5 + Math.floor(i / 4) * 4));
  ctx.serveis.obtenir('joc.recerca').completar('foc_falla', true);
  const d = ctx.estat.desbloquejat;
  if (!d.trampes.includes(C.TRAMPA.MASCLET)) d.trampes.push(C.TRAMPA.MASCLET);
  if (!d.portes.includes(C.PORTA.FUSTA)) d.portes.push(C.PORTA.FUSTA);
  const tropa = [
    C.MONSTRE.BUBOTA, C.MONSTRE.BUBOTA, C.MONSTRE.BUBOTA,
    C.MONSTRE.QUARANTAMAULA, C.MONSTRE.QUARANTAMAULA,
    C.MONSTRE.HOME_DEL_SAC, C.MONSTRE.HOME_DEL_SAC,
    C.MONSTRE.BRUIXA, C.MONSTRE.BRUIXA,
    C.MONSTRE.DIMONI, C.MONSTRE.DIMONI,
    C.MONSTRE.MORO_MUSSA, C.MONSTRE.DRAC,
  ];
  if (nivell >= 2) tropa.push(C.MONSTRE.BUBOTA, C.MONSTRE.BUBOTA, C.MONSTRE.QUARANTAMAULA,
    C.MONSTRE.BRUIXA, C.MONSTRE.DIMONI, C.MONSTRE.HOME_DEL_SAC);
  tropa.forEach((t, i) => monstre(ctx, t, 23.5 + (i % 3) * 0.6, 27.5 + Math.floor(i / 3) * 0.8));
  const trampes = ctx.serveis.obtenir('joc.trampes');
  trampes._crearTrampa(C.TRAMPA.MASCLET, 24, 40);
  trampes._crearTrampa(C.TRAMPA.TRACA, 24, 38);
  if (nivell >= 2) {
    trampes._crearTrampa(C.TRAMPA.SOCARRAT, 24, 36);
    trampes._crearTrampa(C.TRAMPA.PONENTA, 24, 34);
    trampes._crearTrampa(C.TRAMPA.MASCLET, 25, 38);
    trampes._crearTrampa(C.TRAMPA.PONENTA, 25, 34);
  }
  const portes = ctx.serveis.obtenir('joc.portes');
  portes.instalar({ dades: { tipus: C.PORTA.REIXA } }, { x: 24, z: 32 });
  portes.instalar({ dades: { tipus: C.PORTA.FUSTA } }, { x: 24, z: 30 });
  if (nivell >= 2) {
    const penjat = ctx.entitats.perTipus(C.DECORAT.DRAC_PENJAT)[0];
    if (penjat) for (let i = 0; i < 3; i++) ctx.bus.emit(C.EV.CLIC_ENTITAT, { id: penjat.id, boto: 2, mods: {} });
  }
}

/** Jugador automàtic: llança els seus encanteris cada 4 s sobre la Fallera. */
export function encanteris(ctx) {
  const sv = ctx.serveis.obtenir('joc.encanteris');
  const ara = ctx.estat.temps.segons;
  if (!sv || ara < (ctx.estat.flags['prova.torn'] ?? 0)) return;
  ctx.estat.flags['prova.torn'] = ara + 4;
  const fallera = ctx.entitats.perTipus(C.HEROI.FALLERA)
    .filter((f) => f.vida > 0 && !f.dades?.derrotat && !f.dades?.fugint)[0];
  if (!fallera) return;
  const x = Math.floor(fallera.x);
  const z = Math.floor(fallera.z);
  for (const e of [C.ENCANTERI.QUE_VE, C.ENCANTERI.FOC, C.ENCANTERI.BUFADA]) {
    try { sv.llancar(e, x, z); } catch { /* si no està desbloquejat, no passa res */ }
  }
}

/** Prepara una partida a punt de començar (mòduls iniciats, fase de joc, defensa). */
export async function preparar(llavor, nivellDefensa) {
  const ctx = nou(llavor);
  for (const m of jugabilitat) await m.init(ctx);
  if (ctx.estat.nivell.fase === C.FASE.MENU) ctx.iniciarPartida();
  defenses(ctx, nivellDefensa);
  return ctx;
}

/**
 * Passa una nit sencera i torna el resum.
 * @returns {Promise<object>} resum amb el context, els finals, els errors i l'estat final
 */
export async function nit(nivellDefensa, llavor = 7, segons = 1200) {
  const ctx = await preparar(llavor, nivellDefensa);
  const comptes = new Map();
  for (const nom of Object.values(C.EV)) ctx.bus.on(nom, () => comptes.set(nom, (comptes.get(nom) ?? 0) + 1));
  const finals = [];
  let segonFi = null;
  ctx.bus.on(C.EV.JOC_FI, (d) => {
    finals.push(JSON.parse(JSON.stringify(d)));
    if (segonFi === null) segonFi = ctx.estat.temps.segons;
  });

  const combat = ctx.serveis.obtenir('joc.combat');
  const bucle = new Bucle(ctx, jugabilitat);
  const ticks = Math.round(segons / DT_FIX);
  const errors = [];
  let nanVist = false;
  const hores = new Set();

  for (let i = 0; i < ticks; i++) {
    try {
      bucle.tick(DT_FIX);
    } catch (e) {
      if (errors.length < 3) errors.push(`${(i * DT_FIX).toFixed(1)} s: ${e?.message}`);
    }
    if (i % 100 === 0) {
      if (Number.isNaN(combat?.vidaPerola?.())) nanVist = true;
      hores.add(ctx.estat.temps.hora);
    }
    encanteris(ctx);
  }

  const fallera = ctx.entitats.perTipus(C.HEROI.FALLERA);
  return {
    ctx,
    finals,
    errors,
    nan: nanVist,
    hores,
    onades: comptes.get(C.EV.ONADA_INICI) ?? 0,
    hp: combat ? combat.vidaPerola() : null,
    falleraViva: fallera.some((f) => f.vida > 0 && !f.dades?.derrotat),
    fase: ctx.estat.nivell.fase,
    segons: ctx.estat.temps.segons,
    segonFi,
    comptes,
  };
}
