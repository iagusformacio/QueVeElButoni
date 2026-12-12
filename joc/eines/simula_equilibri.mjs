#!/usr/bin/env node
/**
 * T2 · simulador reproduïble d'equilibri, sense navegador.
 *
 * Exemple oficial (12-12-2026):
 *   node joc/eines/simula_equilibri.mjs --partides 200 \
 *     --sortida joc/mesures/equilibri_b23_20261212.json
 *
 * Cada partida usa el bucle, les onades, la Valentia i l'economia reals. Les
 * ordres de l'estratègia criden els mateixos serveis que la UI; no s'escriuen
 * caramels, onades ni posicions a mà. El navegador no intervé: és important
 * perquè una mesura de balanç ha de ser repetible també en CI.
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';
import { Campanya } from '../src/jugabilitat/campanya.js';
import { connectarCampanya } from '../src/jugabilitat/campanya_connexio.js';

const aci = dirname(fileURLToPath(import.meta.url));
const joc = resolve(aci, '..');
const arrel = resolve(joc, '..');
const DIA_MESURA = '2026-12-12';
const SEGONS_MAXIMS = 1200;
const OBJECTIUS = Object.freeze({ morella: 90, peniscola: 75 });
const NIVELLS_DECLARATS = Object.freeze(['morella', 'peniscola']);
const NIVELLS_PENDENTS = Object.freeze({
  castello: 'B16 no es pot avaluar amb els perfils actuals: la victòria depén de finalitzable().',
  vilareal: 'B16 no es pot avaluar amb els perfils actuals: la victòria depén de finalitzable().',
});

const llegirJson = (relatiu) => JSON.parse(readFileSync(resolve(joc, 'dades', relatiu), 'utf8'));
const clonar = (valor) => structuredClone(valor);
const arrodonir = (n, decimals = 2) => Number(Number(n).toFixed(decimals));
const mitjana = (valors) => valors.length
  ? arrodonir(valors.reduce((suma, n) => suma + n, 0) / valors.length) : null;

/** Perfils deliberadament simples, descrits en dades auditables. */
export const PERFILS = Object.freeze([
  Object.freeze({
    id: 'cau_forn',
    nom: 'Cau i Forn',
    descripcio: 'Construeix un Cau i un Forn; deixa que el Pou atraga Bubotes.',
    sales: [[C.SALA.CAU, 1], [C.SALA.FORN, 1]],
    ordre: false,
    reforcos: 0,
  }),
  Object.freeze({
    id: 'reserva_i_ordre',
    nom: 'Reserva i ordre',
    descripcio: 'Afig un Sac i usa Que ve el Butoni quan veu una colla.',
    sales: [[C.SALA.SAC, 1], [C.SALA.CAU, 1], [C.SALA.FORN, 1]],
    ordre: true,
    reforcos: 0,
  }),
  Object.freeze({
    id: 'mes_mans',
    nom: 'Més mans',
    descripcio: 'Cau i Forn; crida fins a tres Butonis i dona l’ordre de combat.',
    sales: [[C.SALA.CAU, 1], [C.SALA.FORN, 1]],
    ordre: true,
    reforcos: 3,
  }),
]);

/** Cada nivell es mesura desbloquejat, sense alterar el progrés real. */
function magatzemCampanya(id) {
  const nivells = llegirJson('nivells/index.json').nivells;
  const pos = nivells.findIndex(n => n.id === id);
  const previs = nivells.slice(0, Math.max(0, pos));
  let valor = JSON.stringify({ versio: 1, guanyats: previs.map(n => n.id),
    reclutats: previs.map(n => n.recluta).filter(Boolean) });
  return {
    getItem: () => valor,
    setItem: (_clau, nouValor) => { valor = String(nouValor); },
  };
}

function carregarDadesNivell(id) {
  return {
    equilibri: llegirJson('equilibri.json'),
    nivell: llegirJson(`nivells/${id}.json`),
    textos: llegirJson('textos_va.json'),
    bestiari: llegirJson('bestiari.json'),
  };
}

function hashFitxer(relatiu) {
  return createHash('sha256').update(readFileSync(resolve(joc, relatiu))).digest('hex');
}

/** Caselles on un clic de construcció seria vàlid, de prop a lluny de la Perola. */
function casellesPropies(ctx) {
  const perola = ctx.dades.nivell.perola;
  const resultat = [];
  for (let z = 0; z < ctx.mapa.alcada; z++) {
    for (let x = 0; x < ctx.mapa.amplada; x++) {
      if (!ctx.mapa.esSolDe(x, z, C.BANDOL.MONSTRES)
        || ctx.mapa.bloquejat(x, z) || ctx.mapa.salaId(x, z)) continue;
      resultat.push({ x, z, distancia: (x - perola.x) ** 2 + (z - perola.z) ** 2 });
    }
  }
  return resultat.sort((a, b) => a.distancia - b.distancia || a.z - b.z || a.x - b.x);
}

/** Fa clics de construcció reals; si un perfil no cap, la mesura ha de fallar. */
function construirSales(ctx, sales) {
  const construccio = ctx.serveis.obtenir('joc.construccio');
  for (const [tipus, quantitat] of sales) {
    let fetes = 0;
    for (const casella of casellesPropies(ctx)) {
      if (fetes >= quantitat) break;
      if (construccio.construir('sala', tipus, casella.x, casella.z)) fetes++;
    }
    if (fetes !== quantitat) {
      throw new Error(`estratègia no pot construir ${tipus}: ${fetes}/${quantitat}`);
    }
  }
}

function heroiActiu(ctx) {
  const perola = ctx.dades.nivell.perola;
  return ctx.entitats.perCategoria(C.CATEGORIA.HEROI)
    .filter((e) => !e.dades?.fugint && !e.dades?.derrotat && !e.dades?.estabornit)
    .sort((a, b) => Math.hypot(a.x - perola.x, a.z - perola.z)
      - Math.hypot(b.x - perola.x, b.z - perola.z))[0] ?? null;
}

/** Acció curta cada cinc segons: exactament les dues accions inicials de la UI. */
function jugarPerfil(ctx, perfil) {
  const encanteris = ctx.serveis.obtenir('joc.encanteris');
  if (!encanteris) return;
  if (perfil.reforcos > 0) {
    const actuals = ctx.entitats.perTipus(C.MONSTRE.BUTONI).length;
    const objectiu = (ctx.dades.nivell.inici?.butonis ?? 4) + perfil.reforcos;
    if (actuals < objectiu) {
      const p = ctx.dades.nivell.perola;
      encanteris.llancar(C.ENCANTERI.CRIDA_BUTONI, p.x + 3, p.z + 3);
    }
  }
  if (perfil.ordre) {
    const heroi = heroiActiu(ctx);
    if (heroi) encanteris.llancar(C.ENCANTERI.QUE_VE, Math.floor(heroi.x), Math.floor(heroi.z));
  }
}

function connectarContextCampanya(ctx, id) {
  const index = llegirJson('nivells/index.json');
  const campanya = new Campanya(index, { magatzem: magatzemCampanya(id) });
  // A més de reproduir el flux del mapa, ací evita que el Pou deixe arribar
  // criatures que la fitxa del nivell no permet (p. ex. Bruixes a Morella).
  return connectarCampanya(ctx, campanya, id);
}

/**
 * Una partida capçalera, executable sense DOM. `cap` vol dir que el límit va
 * acabar abans d'un JOC_FI; compta com a no-victòria i no es disfressa de derrota.
 */
export async function simularPartida({ id, llavor, perfil, maxSegons = SEGONS_MAXIMS }) {
  const dades = carregarDadesNivell(id);
  const ctx = crearContext(dades, { llavor, prova: true, debug: false });
  for (const modul of jugabilitat) await modul.init?.(ctx);
  const connexio = connectarContextCampanya(ctx, id);
  ctx.iniciarPartida();
  ctx.reprendreTot();
  construirSales(ctx, perfil.sales);

  const finals = [];
  ctx.bus.on(C.EV.JOC_FI, (dadesFi) => finals.push(clonar(dadesFi)));
  const bucle = new Bucle(ctx, jugabilitat);
  const ticks = Math.ceil(maxSegons / DT_FIX);
  for (let tick = 0; tick < ticks && finals.length === 0; tick++) {
    bucle.tick(DT_FIX);
    // 100 × 0,05 = 5 segons. El mateix interval per a tots els perfils i llavors.
    if (tick % 100 === 0) jugarPerfil(ctx, perfil);
  }

  const final = finals[0] ?? null;
  const resultat = final?.resultat ?? 'cap';
  const registre = {
    nivell: id,
    perfil: perfil.id,
    llavor,
    resultat,
    acabada: final !== null,
    duradaSegons: arrodonir(ctx.estat.temps.segons),
    caramelsSobrants: Math.max(0, Math.round(ctx.estat.recursos.caramels)),
    porFinal: arrodonir(ctx.estat.recursos.por),
    onada: ctx.estat.nivell.onada ?? 0,
    invasorsRestants: ctx.entitats.perCategoria(C.CATEGORIA.HEROI).length,
    estadistiques: clonar(ctx.estat.estadistiques),
    motiu: final?.motiu ?? (final ? '' : 'temps_maxim'),
  };
  connexio.desconnectar?.();
  return registre;
}

function resumir(registres) {
  const victories = registres.filter((r) => r.resultat === 'victoria');
  const acabades = registres.filter((r) => r.acabada);
  const derrotes = registres.filter((r) => r.resultat === 'derrota');
  const caps = registres.filter((r) => r.resultat === 'cap');
  return {
    partides: registres.length,
    victories: victories.length,
    derrotes: derrotes.length,
    senseFiAlLimit: caps.length,
    victoriaPct: arrodonir((100 * victories.length) / Math.max(1, registres.length)),
    caramelsSobrantsMitjans: mitjana(registres.map((r) => r.caramelsSobrants)),
    caramelsSobrantsMitjansVictoria: mitjana(victories.map((r) => r.caramelsSobrants)),
    duradaMitjanaFinsFiS: mitjana(acabades.map((r) => r.duradaSegons)),
    duradaMitjanaSimuladaS: mitjana(registres.map((r) => r.duradaSegons)),
  };
}

function firma(registre) {
  const { nivell, perfil, llavor, resultat, acabada, duradaSegons, caramelsSobrants,
    porFinal, onada, invasorsRestants, estadistiques, motiu } = registre;
  return JSON.stringify({ nivell, perfil, llavor, resultat, acabada, duradaSegons,
    caramelsSobrants, porFinal, onada, invasorsRestants, estadistiques, motiu });
}

/** Torna els nivells mesurables i explica per què els altres encara no tenen perfil vàlid. */
export function coberturaNivells() {
  const simulables = NIVELLS_DECLARATS.filter((id) => existsSync(resolve(joc, 'dades/nivells', `${id}.json`)));
  return {
    simulables,
    noSimulables: [
      ...NIVELLS_DECLARATS.filter((id) => !simulables.includes(id)).map((id) => ({
        id,
        motiu: `falta joc/dades/nivells/${id}.json`,
        objectiuVictoriaPct: OBJECTIUS[id],
      })),
      ...Object.entries(NIVELLS_PENDENTS).map(([id, motiu]) => ({ id, motiu })),
    ],
  };
}

/** Executa totes les llavors i perfils. És la API que usa la prova Node curta. */
export async function executarMesura({
  partides = 200,
  maxSegons = SEGONS_MAXIMS,
  nivells = coberturaNivells().simulables,
  perfils = PERFILS,
  verificarDeterminisme = true,
  informar = () => {},
} = {}) {
  if (!Number.isInteger(partides) || partides < 1) throw new TypeError('partides ha de ser un enter positiu');
  if (!Number.isFinite(maxSegons) || maxSegons <= 0) throw new TypeError('maxSegons ha de ser positiu');
  const cobertura = coberturaNivells();
  for (const id of nivells) {
    if (!cobertura.simulables.includes(id)) throw new Error(`nivell no simulable: ${id}`);
  }

  const registres = [];
  for (const id of nivells) {
    for (const perfil of perfils) {
      informar(`· ${id} · ${perfil.id}: ${partides} llavors\n`);
      for (let llavor = 1; llavor <= partides; llavor++) {
        const registre = await simularPartida({ id, llavor, perfil, maxSegons });
        registres.push(registre);
      }
    }
  }

  const perPerfil = Object.fromEntries(nivells.flatMap((id) => perfils.map((perfil) => {
    const clau = `${id}/${perfil.id}`;
    return [clau, resumir(registres.filter((r) => r.nivell === id && r.perfil === perfil.id))];
  })));
  const perNivell = Object.fromEntries(nivells.map((id) => [id, {
    objectiuVictoriaPct: OBJECTIUS[id],
    ...resumir(registres.filter((r) => r.nivell === id)),
  }]));

  const comprovacions = [];
  if (verificarDeterminisme) {
    for (const id of nivells) for (const perfil of perfils) {
      const a = await simularPartida({ id, llavor: 1, perfil, maxSegons });
      const b = await simularPartida({ id, llavor: 1, perfil, maxSegons });
      comprovacions.push({ nivell: id, perfil: perfil.id, llavor: 1, igual: firma(a) === firma(b) });
    }
  }

  return {
    esquema: 'que-ve-el-butoni/equilibri-v1',
    dataMesura: DIA_MESURA,
    motor: { dtFix: DT_FIX, maxSegons, llavors: `1..${partides}`, navegador: false },
    metodologia: {
      perfils: perfils.map(({ id, nom, descripcio, sales, ordre, reforcos }) => ({ id, nom, descripcio, sales, ordre, reforcos })),
      nota: 'Les construccions i encanteris usen serveis reals; el tutorial visual no forma part de la mesura.',
      capEsNoVictoria: true,
    },
    cobertura: { ...cobertura, objectius: OBJECTIUS },
    hashesDades: Object.fromEntries([
      'dades/equilibri.json', 'dades/nivells/index.json',
      ...nivells.map((id) => `dades/nivells/${id}.json`),
    ].map((relatiu) => [relatiu, hashFitxer(relatiu)])),
    resumPerPerfil: perPerfil,
    resumPerNivell: perNivell,
    determinisme: { correcte: comprovacions.every((c) => c.igual), comprovacions },
    registres,
  };
}

function argsCli(args) {
  const valor = (nom, reserva) => {
    const i = args.indexOf(`--${nom}`);
    return i >= 0 && args[i + 1] ? args[i + 1] : reserva;
  };
  return {
    partides: Number(valor('partides', 200)),
    maxSegons: Number(valor('segons', SEGONS_MAXIMS)),
    sortida: valor('sortida', resolve(joc, 'mesures', 'equilibri_b23_20261212.json')),
  };
}

async function principal() {
  const opcions = argsCli(process.argv.slice(2));
  process.stdout.write(`Simulador T2 · ${opcions.partides} llavors × ${PERFILS.length} perfils · sense navegador\n`);
  const resultat = await executarMesura({
    partides: opcions.partides,
    maxSegons: opcions.maxSegons,
    informar: (text) => process.stdout.write(text),
  });
  mkdirSync(dirname(opcions.sortida), { recursive: true });
  writeFileSync(opcions.sortida, `${JSON.stringify(resultat, null, 2)}\n`);
  process.stdout.write(`\nResum per nivell:\n${JSON.stringify(resultat.resumPerNivell, null, 2)}\n`);
  process.stdout.write(`Determinisme: ${resultat.determinisme.correcte ? 'correcte' : 'FALLA'}\n`);
  process.stdout.write(`Resultat: ${resolve(opcions.sortida)}\n`);
  if (!resultat.determinisme.correcte) process.exitCode = 1;
}

const esExecutat = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (esExecutat) await principal();
