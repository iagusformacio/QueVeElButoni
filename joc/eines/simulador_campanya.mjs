/**
 * T2 · Simulador d'equilibri de la campanya (sense navegador).
 * ------------------------------------------------------------
 *   node eines/simulador_campanya.mjs                       # 200 llavors × 3 estratègies × nivells disponibles
 *   node eines/simulador_campanya.mjs --llavors 20 --nivells morella
 *   node eines/simulador_campanya.mjs --json sortida.json   # dades crues
 *
 * Juga cada nivell amb el mateix motor i els mateixos mòduls que el joc (`jugabilitat`),
 * amb tres estratègies simples del jugador. No és una IA de jugador perfecte: és una
 * referència per a comparar nivells entre ells i per a detectar equilibris absurds.
 *
 * Estratègies (només fan el que farà qualsevol persona amb el ratolí):
 *   · passiva     — no toca res.
 *   · cava        — cada 30 s marca fins a 4 parets revelades i cavables, les més
 *                   properes a la Perola (obri pas cap al tresor).
 *   · cava_sales  — com «cava», i a partir del minut 1 construïx sales de 3×3 prop de la
 *                   Perola (CAU, FORN, SAC…) quan hi ha caramels per pagar-les.
 *
 * Mesures per partida: resultat (victòria/derrota), motiu, segons de joc fins al final,
 * caramels que sobren al final i la nota (1-3 estreles, tal com la calcula el nucli).
 * Les partides sense final abans de 1.800 s compten com a derrota per temps.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..', 'dades');
const llegir = (f) => JSON.parse(readFileSync(join(ARREL, f), 'utf8'));
const args = process.argv.slice(2);
const valor = (nom, def) => { const i = args.indexOf(`--${nom}`); return i >= 0 && args[i + 1] ? args[i + 1] : def; };
const LLAVORS = Number(valor('llavors', 200));
const SEGONS_MAX = Number(valor('segons', 1800));
const JSON_SORTIDA = valor('json', null);

/** Nivells de la campanya amb fitxer present (Castelló i Vila-real arriben amb #2). */
const NIVELLS = valor('nivells', 'morella,peniscola,castello,vilareal').split(',')
  .filter((id) => { try { llegir(`nivells/${id}.json`); return true; } catch { return false; } });

const ESTRATEGIES = ['passiva', 'cava', 'cava_sales'];

function dadesNivell(id) {
  return {
    equilibri: llegir('equilibri.json'),
    nivell: llegir(`nivells/${id}.json`),
    textos: llegir('textos_va.json'),
    bestiari: llegir('bestiari.json'),
  };
}

/** Parets revelades i cavables, ordenades per distància a un punt (la porta dels herois). */
function paretsProperes(ctx, perola, max) {
  const { mapa } = ctx;
  const llista = [];
  for (let z = 0; z < mapa.alcada; z++) {
    for (let x = 0; x < mapa.amplada; x++) {
      if (!mapa.revelat(x, z) || !mapa.esCavable(x, z) || mapa.marcat(x, z)) continue;
      llista.push({ x, z, d: Math.hypot(x - perola.x, z - perola.z) });
    }
  }
  llista.sort((a, b) => a.d - b.d);
  return llista.slice(0, max);
}

/** Aplica l'estratègia en el moment `t` (segons de joc). */
function jugar(estrategia, ctx, estat) {
  const ordres = ctx.serveis.obtenir('joc.ordres');
  const perola = ctx.dades.nivell.perola;
  const porta = ctx.dades.nivell.portaHerois ?? perola;
  if (estrategia === 'passiva') return;
  // Cava cap a la porta dels herois: obri el pas cap a on arriben els invasors, no cap a la Perola.
  if (estat.t - estat.ultimaMarca >= 30) {
    estat.ultimaMarca = estat.t;
    for (const p of paretsProperes(ctx, porta, 4)) ordres.marcar(p.x, p.z, true);
  }
  if (estrategia !== 'cava_sales') return;
  if (estat.t < 60 || estat.t - estat.ultimaSala < 60) return;
  // Reserva: no es gasta tot. Sense caramels i sense pila accessible la derrota és immediata (B14).
  const reserva = 0.35 * (ctx.dades.nivell.inici?.caramels ?? 0);
  if (ctx.estat.recursos.caramels < reserva + 150) return;
  estat.ultimaSala = estat.t;
  const sales = [C.SALA.CAU, C.SALA.FORN, C.SALA.SAC, C.SALA.TRINQUET, C.SALA.RONDALLES, C.SALA.TALLER];
  const tipus = sales[estat.nSales % sales.length];
  // Busca una finestra 3×3 lliure (revelada, caminable, sense sala) prop de la Perola.
  for (let r = 3; r <= 9; r++) {
    for (let dz = -r; dz <= r; dz++) for (let dx = -r; dx <= r; dx++) {
      const x0 = perola.x + dx, z0 = perola.z + dz;
      if (!finestraLliure(ctx, x0, z0)) continue;
      if (ordres.construirRectangle(tipus, x0, z0, x0 + 2, z0 + 2) > 0) { estat.nSales++; return; }
    }
  }
}

function finestraLliure(ctx, x0, z0) {
  const { mapa } = ctx;
  for (let z = z0; z < z0 + 3; z++) for (let x = x0; x < x0 + 3; x++) {
    if (!mapa.dins(x, z) || !mapa.revelat(x, z) || !mapa.esCaminable(x, z)) return false;
    if (mapa.salaId(x, z) !== 0) return false;
  }
  return true;
}

/** Una partida. Retorna les mesures crues. */
export function partida(idNivell, estrategia, llavor) {
  const ctx = crearContext(dadesNivell(idNivell), { llavor, prova: true });
  let fi = null;
  ctx.bus.on(C.EV.JOC_FI, (d) => { fi = d; });
  const moduls = jugabilitat; // inclou victoria_onades (la victòria per onades)
  for (const m of moduls) m.init?.(ctx);
  const bucle = new Bucle(ctx, moduls);
  ctx.iniciarPartida();
  ctx.reprendreTot?.();
  const estat = { t: 0, ultimaMarca: -999, ultimaSala: -999, nSales: 0 };
  const passos = Math.round(SEGONS_MAX / DT_FIX);
  for (let i = 0; i < passos && ctx.estat.nivell.fase === C.FASE.JOC; i++) {
    estat.t = i * DT_FIX;
    if (i % Math.round(1 / DT_FIX) === 0) jugar(estrategia, ctx, estat);
    bucle.pas(DT_FIX);
  }
  const acabada = fi !== null;
  const resultat = acabada ? fi.resultat : 'temps';
  const caramels = Math.round(ctx.estat.recursos.caramels);
  const inicial = ctx.dades.nivell.inici?.caramels ?? 0;
  return {
    nivell: idNivell, estrategia, llavor,
    resultat,
    motiu: fi?.motiu ?? 'temps',
    segons: Math.round(estat.t),
    caramels,
    fraccioCaramels: inicial > 0 ? +(caramels / inicial).toFixed(3) : 0,
    estrelles: fi?.estrelles ?? 0,
    sales: estat.nSales,
  };
}

/** Resum d'un conjunt de partides. */
export function resumir(mostres) {
  const n = mostres.length;
  const vict = mostres.filter((m) => m.resultat === 'victoria');
  const mitjana = (xs) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : NaN);
  return {
    n,
    victoria: +(vict.length / n * 100).toFixed(1),
    caramelsSobrants: Math.round(mitjana(vict.map((m) => m.caramels))),
    segonsVictoria: Math.round(mitjana(vict.map((m) => m.segons))),
    segonsDerrota: Math.round(mitjana(mostres.filter((m) => m.resultat !== 'victoria').map((m) => m.segons))),
    estrellesMitjanes: +mitjana(vict.map((m) => m.estrelles)).toFixed(2),
  };
}

// Execució directa (no quan el mòdul s'importa des d'una prova).
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const tots = [];
  const taula = [];
  for (const niv of NIVELLS) {
    for (const est of ESTRATEGIES) {
      const mostres = [];
      for (let l = 1; l <= LLAVORS; l++) mostres.push(partida(niv, est, l));
      tots.push(...mostres);
      const r = resumir(mostres);
      taula.push({ nivell: niv, estrategia: est, ...r });
      console.log(`${niv.padEnd(10)} ${est.padEnd(10)} victòria ${String(r.victoria).padStart(5)} % · caramels sobrants ${r.caramelsSobrants} · segons victòria ${r.segonsVictoria} · estrelles ${r.estrellesMitjanes}`);
    }
  }
  if (JSON_SORTIDA) writeFileSync(JSON_SORTIDA, JSON.stringify({ llavors: LLAVORS, taula, partides: tots }, null, 1));
}
