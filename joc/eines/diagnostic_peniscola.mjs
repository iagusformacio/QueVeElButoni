/**
 * T2 · Diagnòstic de punts morts (sense navegador).
 * ------------------------------------------------
 *   node eines/diagnostic_peniscola.mjs [nivell] [llavor]     # per defecte peniscola, llavor 1
 *
 * Juga una partida passiva i, cada 60 s de joc, imprimix: monstres vius, herois vius amb el
 * seu objectiu, i la distància del heroi més pròxim a un monstre. Serveix per a detectar la
 * situació de la DECISIONS.md (T2): herois que persegueixen butonis que fugen i no acaben mai.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearContext, Bucle, DT_FIX } from '../src/nucli/index.js';
import * as C from '../src/nucli/contracte.js';
import jugabilitat from '../src/jugabilitat/index.js';

const ARREL = join(dirname(fileURLToPath(import.meta.url)), '..', 'dades');
const llegir = (f) => JSON.parse(readFileSync(join(ARREL, f), 'utf8'));
const id = process.argv[2] ?? 'peniscola';
const llavor = Number(process.argv[3] ?? 1);

const dades = {
  equilibri: llegir('equilibri.json'),
  nivell: llegir(`nivells/${id}.json`),
  textos: llegir('textos_va.json'),
  bestiari: llegir('bestiari.json'),
};
const ctx = crearContext(dades, { llavor, prova: true });
let fi = null;
ctx.bus.on(C.EV.JOC_FI, (d) => { fi = d; });
for (const m of jugabilitat) m.init?.(ctx);
const bucle = new Bucle(ctx, jugabilitat);
ctx.iniciarPartida();
ctx.reprendreTot?.();

const passos = Math.round(1800 / DT_FIX);
let ultimMinut = -1;
for (let i = 0; i < passos && ctx.estat.nivell.fase === C.FASE.JOC; i++) {
  bucle.pas(DT_FIX);
  const t = ctx.estat.temps.segons;
  const minut = Math.floor(t / 60);
  if (minut === ultimMinut) continue;
  ultimMinut = minut;
  const monstres = ctx.entitats.totes().filter((e) => e.bandol === C.BANDOL.MONSTRES
    && e.categoria === C.CATEGORIA.MONSTRE && e.vida > 0);
  const herois = ctx.entitats.totes().filter((e) => e.categoria === C.CATEGORIA.HEROI && e.vida > 0);
  const distancies = herois.map((h) => {
    let d = Infinity;
    for (const m of monstres) d = Math.min(d, Math.hypot(m.x - h.x, m.z - h.z));
    return d;
  });
  console.log(`t=${Math.round(t)} monstresVius=${monstres.length} herois=${herois.length}`
    + ` ${herois.map((h, k) => `${h.tipus}(${h.dades.objectiu}, mon. a ${distancies[k].toFixed(1)})`).join(' ')}`);
}
console.log('final', fi ? `${fi.resultat} (${fi.motiu})` : `sense final, temps ${Math.round(ctx.estat.temps.segons)} s`);
