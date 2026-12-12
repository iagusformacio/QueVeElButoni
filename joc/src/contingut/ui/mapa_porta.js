/**
 * B10-01 · LA PORTA DEL MAPA: triar un poble i començar el nivell
 * ---------------------------------------------------------------------------
 * B10-02 va deixar el mapa en un sol estat i amb un sol focus, però el mapa no
 * tenia porta: `ui.mapa_terreta.triar()` només posava un flag i amagava la
 * pantalla. Este mòdul és la porta, i no inventa res:
 *
 *   1. Mira si el poble està obert (servici `joc.campanya` de B10 v2, si hi és;
 *      si no, el propi node del mapa ja ho diu).
 *   2. Comprova que el nivell tinga **dades de veres** en el joc (el fitxer de
 *      `dades/nivells/index.json`, llegit amb `fetch`). Peníscola, Castelló i
 *      Vila-real encara no en tenen: la porta ho diu i no navega en fals.
 *   3. Si tot està, comença el nivell pel camí que el joc ja té: `index.html`
 *      amb `?nivell=<id>&jugar` (el que llig `main.js` i `nucli/nivells.js`).
 *
 * És **opt-in**: no s'instal·la sola. `connectarPorta()` és qui la munta, i si
 * ningú la munta, el joc es comporta exactament igual que abans. No toca
 * `nucli/`, ni `textos_va.json`, ni `menus.js`, ni cap fitxer de FETS.
 */

import { VERSIO_CONTRACTE } from '../../nucli/contracte.js';
import mapaTerreta from './mapa_terreta.js';

/** Per què no s'ha pogut començar (per a telemetria i proves; no és text d'UI). */
export const MOTIU = Object.freeze({
  BLOQUEJAT: 'bloquejat',
  SENSE_DADES: 'sense_dades',
  DESCONEGUT: 'desconegut',
  INDEX: 'index_illegible',
  OK: 'ok',
});

/** El nivell per omissió del joc, si el mapa no en diu cap. */
export const NIVELL_PER_OMISSIO = 'morella';

/** Només un id senzill: res de rutes ni de «../» (el fitxer ix de l'índex). */
export function idValid(id) {
  return typeof id === 'string' && /^[a-z0-9_]{2,32}$/.test(id);
}

/**
 * Decisió pura: què s'ha de fer amb un poble triat?
 *
 * @param {object} args
 * @param {string} args.id          poble/nivell triat
 * @param {boolean} args.obert      el mapa diu que es pot entrar
 * @param {boolean|undefined} args.disponible  què diu la campanya (si hi és)
 * @param {boolean} args.teDades    el fitxer del nivell existix i carrega
 * @param {string} [args.ruta]      pàgina del joc (per omissió `./index.html`)
 * @returns {{ok:boolean, url?:string, motiu:string}}
 */
export function resoldreInici({ id, obert = false, disponible, teDades = false, ruta = null }) {
  if (!idValid(id)) return { ok: false, motiu: MOTIU.DESCONEGUT };
  // La campanya mana si està connectada; si no, decidix el node del mapa.
  const pot = disponible === undefined ? !!obert : (!!disponible && !!obert);
  if (!pot) return { ok: false, motiu: MOTIU.BLOQUEJAT };
  if (!teDades) return { ok: false, motiu: MOTIU.SENSE_DADES };
  // Amb `ruta` explícita (proves, altres pantalles) es respecta tal qual.
  if (ruta) {
    const sep = ruta.includes('?') ? '&' : '?';
    return { ok: true, motiu: MOTIU.OK, url: `${ruta}${sep}nivell=${id}&jugar` };
  }
  return { ok: true, motiu: MOTIU.OK, url: rutaAmbNivell(id) };
}

/**
 * La URL del joc per a començar un nivell, conservant el que ja hi havia en la
 * consulta (`?debug`, `?caramels=…`) i canviant només `nivell` i `jugar`.
 * Així el mapa no es menjava els paràmetres de depuració en navegar.
 */
export function rutaAmbNivell(id, actual = null) {
  const loc = actual ?? (typeof location !== 'undefined' ? location : null);
  const base = loc?.pathname || './index.html';
  const params = new URLSearchParams(loc?.search ?? '');
  params.delete('nivell');
  params.delete('jugar');
  // Una entrada nova des del mapa torna a mostrar la B17 i no relança la V-13.
  params.delete('repetir');
  params.delete('intro');
  params.delete('mapa');
  params.set('nivell', id);
  params.set('jugar', '');
  // `?debug` sense valor ha de quedar `debug`, no `debug=` (el joc mira
  // `params.has('debug')`, però la URL neta és més fàcil de llegir i de copiar).
  const q = [...params.entries()].map(([k, v]) => (v === '' ? k : `${k}=${encodeURIComponent(v)}`)).join('&');
  return q ? `${base}?${q}` : base;
}

/** L'entrada de l'índex per a un nivell, o null. */
export function entradaIndex(index, id) {
  const llista = index?.nivells;
  if (!Array.isArray(llista)) return null;
  return llista.find((n) => n && n.id === id) ?? null;
}

/**
 * El fitxer de dades del nivell segons l'índex (`nivells/morella.json`).
 * Es valida que no escape de `dades/`: l'índex és dades, però una dada no és
 * una ordre.
 */
export function fitxerDe(index, id) {
  const n = entradaIndex(index, id);
  const f = n?.fitxer;
  if (typeof f !== 'string' || !/^nivells\/[a-z0-9_]+\.json$/.test(f)) return null;
  if (f !== `nivells/${id}.json`) return null;
  return f;
}

/**
 * Comprova que el nivell tinga dades de veres.
 * @returns {Promise<{teDades:boolean, motiu:string, index:object|null}>}
 */
export async function comprovarDades({ id, base = './dades/', fetchJson } = {}) {
  const f = fetchJson ?? (typeof fetch === 'function'
    ? async (u) => { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(String(r.status)); return r.json(); }
    : null);
  if (typeof f !== 'function') return { teDades: false, motiu: MOTIU.INDEX, index: null };
  let index = null;
  try { index = await f(`${base}nivells/index.json`); } catch { return { teDades: false, motiu: MOTIU.INDEX, index: null }; }
  const fitxer = fitxerDe(index, id);
  if (!fitxer) return { teDades: false, motiu: MOTIU.SENSE_DADES, index };
  try {
    const dades = await f(`${base}${fitxer}`);
    // El fitxer ha de ser el nivell que diu ser: si no, no s'arranca res.
    if (!dades || dades.id !== id) return { teDades: false, motiu: MOTIU.SENSE_DADES, index };
    return { teDades: true, motiu: MOTIU.OK, index };
  } catch {
    return { teDades: false, motiu: MOTIU.SENSE_DADES, index };
  }
}

/**
 * Muntada de la porta sobre el mòdul del mapa ja inicialitzat.
 *
 * @param {object} args
 * @param {object} args.ctx        context del joc (per a `joc.campanya` i flags)
 * @param {object} args.mapa       el mòdul `ui.mapa_terreta` (té `opcions` i `triar`)
 * @param {Function} [args.navegar]  per a proves; per omissió canvia `location`
 * @param {Function} [args.fetchJson]
 * @param {string} [args.ruta]       per a proves: ruta de la pàgina del joc
 * @returns {{ultim:object|null, desconnectar:Function, triar:Function}}
 */
export function connectarPorta({ ctx, mapa, navegar, fetchJson, ruta = null, base = './dades/' } = {}) {
  if (!mapa || typeof mapa !== 'object') throw new Error('connectarPorta necessita el mòdul del mapa');
  const registre = { ultim: null };
  const anar = navegar ?? ((url) => {
    const loc = globalThis.location;
    if (!loc) throw new Error('sense navegador per a començar el nivell');
    loc.href = url;
  });
  const campanya = () => {
    try { return ctx?.serveis?.obtenir?.('joc.campanya') ?? null; } catch { return null; }
  };

  const triar = async (id, node = null) => {
    const camp = campanya();
    let disponible;
    if (camp && typeof camp.disponible === 'function') {
      try { disponible = !!camp.disponible(id); } catch { disponible = undefined; }
    }
    const obert = node ? !!node.obert : true;
    const { teDades, motiu, index } = await comprovarDades({ id, base, fetchJson });
    const res = resoldreInici({ id, obert, disponible, teDades, ruta });
    const resultat = { ...res, comprovat: motiu, index: index ? index.nivells?.length ?? 0 : 0, t: Date.now() };
    registre.ultim = resultat;
    if (ctx?.estat?.flags) ctx.estat.flags['campanya.inici'] = { ...resultat };
    if (res.ok) anar(res.url);
    return resultat;
  };

  // El mapa crida `opcions.enTriar` si hi és; si no, mira el servici `joc.campanya`.
  // Posem la porta davant i mantenim el que hi haguera darrere, si era una funció.
  const anterior = mapa.opcions?.enTriar;
  mapa.opcions = { ...(mapa.opcions ?? {}), enTriar: (id, node) => {
    if (typeof anterior === 'function') { try { anterior(id, node); } catch { /* seguim */ } }
    return triar(id, node);
  } };
  // El mapa s'amaga en triar: volem que la porta decidisca primer i que la
  // pantalla no desaparega si el nivell no es pot començar.
  const tancava = mapa.opcions.tancarEnTriar;
  mapa.opcions.tancarEnTriar = false;

  return {
    get ultim() { return registre.ultim; },
    triar,
    desconnectar() {
      if (mapa.opcions) {
        mapa.opcions.enTriar = anterior ?? null;
        mapa.opcions.tancarEnTriar = tancava;
      }
      registre.ultim = null;
    },
  };
}

/**
 * Opt-in: la porta es munta només si les dades porten campanya, o si algú la
 * demana expressament. Sense cap de les dos coses, el joc es comporta igual.
 */
export function volsPorta(ctx, demana = null) {
  const c = ctx?.dades?.campanya;
  const teCampanya = !!(c && ((Array.isArray(c.pobles) && c.pobles.length) || (Array.isArray(c.nivells) && c.nivells.length)));
  return teCampanya || demana === true;
}

let portaActiva = null;

const modul = {
  id: 'contingut.mapa_porta',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx, opcions = {}) {
    const demana = opcions.demana ?? ((typeof location !== 'undefined')
      && new URLSearchParams(location.search).get('mapa') === '1');
    if (!volsPorta(ctx, demana)) { this.porta = null; return; }
    try {
      this.porta = portaActiva = connectarPorta({ ctx, mapa: mapaTerreta, ...opcions });
    } catch { this.porta = null; }
  },

  /** El mapa s'amaga i es torna a mostrar: la porta seguix muntada. */
  tick() {},

  dispose() {
    this.porta?.desconnectar?.();
    this.porta = null;
    portaActiva = null;
  },
};

export { modul as mapaPorta };
// El mòdul és l'export per omissió, com la resta de mòduls de `contingut/`:
// `main.js` i `contingut/index.js` el criden sense mirar noms.
export default modul;
