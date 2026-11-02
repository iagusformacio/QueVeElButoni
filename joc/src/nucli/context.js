/**
 * Crea el context compartit (ctx) que reben tots els mòduls. Propietari: PROFESSOR.
 *
 * ctx = {
 *   versio,                                  // VERSIO_CONTRACTE
 *   C,                                       // totes les constants del contracte
 *   bus, estat, mapa, sales, entitats, serveis,
 *   dades: { equilibri, nivell, textos, bestiari },
 *   t(clau, params),                         // textos en valencià
 *   atzar(),                                 // aleatori amb llavor
 *   config: { debug, prova, llavor, qualitat },
 *   // ajudants:
 *   canviarRecursos({ caramels, por }, motiu) → delta real aplicat  (mai baixa de 0 ni puja per damunt del màxim)
 *   gastar({ caramels, por }, motiu)          → boolean             (només si n'hi ha prou)
 *   iniciarPartida(), pausar(bool), posarVelocitat(v), acabar(resultat, info)
 *   log(modul, ...missatges)                 // només amb ?debug=1
 * }
 */
import * as C from './contracte.js';
import { Bus } from './bus.js';
import { Mapa } from './mapa.js';
import { Sales } from './sales.js';
import { Entitats } from './entitats.js';
import { Serveis } from './serveis.js';
import { crearEstat } from './estat.js';
import { crearTextos } from './textos.js';
import { crearAtzar } from './atzar.js';

const { EV, FASE, SALA, BANDOL } = C;

/**
 * @param {object} dades  { equilibri, nivell, textos, bestiari }
 * @param {object} config { debug, prova, llavor, qualitat }
 */
export function crearContext(dades, config = {}) {
  const bus = new Bus({ traca: !!config.tracaBus });
  const atzar = crearAtzar(config.llavor ?? 20261101);
  const { equilibri = {}, nivell, textos = {}, bestiari = {} } = dades;

  const mapa = Mapa.desDeNivell(nivell, bus, equilibri);
  const sales = new Sales(mapa, bus);
  const entitats = new Entitats(bus);
  const serveis = new Serveis();
  const estat = crearEstat(equilibri, nivell);
  const t = crearTextos(textos, atzar);

  /** Motius pels quals la partida està parada (B07). Buit = el rellotge corre. */
  const motiusPausa = new Set();

  /** El motiu que obri el menú de pausa (CLAUDE 14:40). `'manual'` és el nom vell. */
  const MOTIU_JUGADOR = 'jugador';

  /**
   * Normalitza un motiu de pausa. Torna `null` si no n'hi ha.
   * `'manual'` → `'jugador'`: hi ha codi i notes que encara diuen «manual», i no
   * volem dos noms per a la mateixa cosa dins del `Set`.
   */
  function normalitzaMotiu(motiu) {
    if (motiu === null || motiu === undefined || motiu === '') return null;
    const m = String(motiu);
    return m === 'manual' ? MOTIU_JUGADOR : m;
  }

  /** Deixa l'estat coherent amb els motius i avisa NOMÉS si canvia de veritat. */
  function aplicarPausa(motiu = '') {
    const pausat = motiusPausa.size > 0;
    if (estat.temps.pausat === pausat) return;
    estat.temps.pausat = pausat;
    bus.emit(EV.JOC_PAUSA, { pausat, motiu, motius: [...motiusPausa] });
  }

  const ctx = {
    versio: C.VERSIO_CONTRACTE,
    C,
    bus, estat, mapa, sales, entitats, serveis,
    dades: { equilibri, nivell, textos, bestiari },
    t,
    atzar,
    config: { debug: false, prova: false, qualitat: 'alta', ...config },

    canviarRecursos({ caramels = 0, por = 0 } = {}, motiu = '') {
      const r = estat.recursos;
      const abans = { caramels: r.caramels, por: r.por };
      // Si ja estàs per damunt del màxim (p. ex. en començar), no en perds; simplement no en caben més.
      const aplicar = (actual, delta, max) => (delta >= 0
        ? Math.max(actual, Math.min(max, actual + delta))
        : Math.max(0, actual + delta));
      r.caramels = aplicar(r.caramels, caramels, r.caramelsMax);
      r.por = aplicar(r.por, por, r.porMax);
      const delta = { caramels: r.caramels - abans.caramels, por: r.por - abans.por };
      if (delta.caramels || delta.por) bus.emit(EV.RECURSOS_CANVI, { caramels: r.caramels, por: r.por, delta, motiu });
      return delta;
    },

    gastar({ caramels = 0, por = 0 } = {}, motiu = '') {
      const r = estat.recursos;
      if (r.caramels < caramels || r.por < por) return false;
      ctx.canviarRecursos({ caramels: -caramels, por: -por }, motiu);
      return true;
    },

    iniciarPartida() {
      if (estat.nivell.fase !== FASE.MENU) return;
      estat.nivell.fase = FASE.JOC;
      estat.temps.pausat = false;
      motiusPausa.clear();          // B07 · una partida nova comença sense motius
      bus.emit(EV.JOC_INICI, {});
      bus.emit(EV.JOC_PAUSA, { pausat: false });
    },

    /**
     * Pausa la partida o la reprén. Compatible amb tot el que ja existix:
     * `pausar()`, `pausar(true)`, `pausar(false)`.
     *
     * B07 (CLAUDE 12:45): a més, la pausa pot tindre **motius**. Una targeta de
     * primera vegada, una cinemàtica o una intro demanen pausa pel seu motiu i la
     * retiren quan acaben; el rellotge només corre quan no queda cap motiu. Així
     * dos sistemes no es pisense: si el tutorial té la pausa i la targeta també,
     * la partida no es descongela fins que els dos l'hagen deixada.
     *
     * B07b (CLAUDE 14:40): **només el motiu `jugador`** —la tecla P, el botó de
     * pausa— obri el menú de pausa. La resta de motius (`targeta`, `carta`,
     * `intro`, `cinematica`…) paren el rellotge i prou: es veu la targeta i res
     * més. `'manual'` es continua acceptant com a nom vell de `'jugador'`.
     */
    pausar(pausat = !motiusPausa.has(MOTIU_JUGADOR), motiu = null) {
      if (estat.nivell.fase !== FASE.JOC) return;
      const m = normalitzaMotiu(motiu);
      if (m) {
        if (pausat) motiusPausa.add(m);
        else motiusPausa.delete(m);
      } else if (pausat) {
        motiusPausa.add(MOTIU_JUGADOR);
      } else {
        // CLAUDE 14:40: `pausar(false)` sense motiu és «tornar del menú de pausa»,
        // i això lleva **només** el motiu del jugador. Si una targeta o una intro
        // tenien la partida parada, seguix parada fins que elles la deixen. Per a
        // llevar-ho TOT hi ha `reprendreTot()`.
        motiusPausa.delete(MOTIU_JUGADOR);
      }
      aplicarPausa(m || MOTIU_JUGADOR);
    },

    /** Demana pausa per un motiu (`'targeta'`, `'cinematica'`, `'intro'`…). */
    pausarPerMotiu(motiu = 'general') {
      if (estat.nivell.fase !== FASE.JOC) return false;
      const m = normalitzaMotiu(motiu) ?? 'general';
      motiusPausa.add(m);
      aplicarPausa(m);
      return true;
    },

    /** Retira el motiu; si no en queda cap, el rellotge torna a córrer. */
    reprendrePerMotiu(motiu = 'general') {
      if (estat.nivell.fase !== FASE.JOC) return false;
      const m = normalitzaMotiu(motiu) ?? 'general';
      const tenia = motiusPausa.delete(m);
      aplicarPausa(m);
      return tenia;
    },

    /**
     * Lleva **tots** els motius de colp (escape, fi de partida, canvi de menú).
     * És el que abans feia `pausar(false)`; ara eixe gest només lleva el del
     * jugador, perquè tancar el menú no ha de descongelar una targeta oberta.
     * @returns {string[]} els motius que hi havia
     */
    reprendreTot() {
      const hiHavia = [...motiusPausa];
      if (!hiHavia.length) return hiHavia;
      if (estat.nivell.fase === FASE.JOC) {
        motiusPausa.clear();
        aplicarPausa(MOTIU_JUGADOR);
      }
      return hiHavia;
    },

    /** Els motius que ara mateix tenen la partida parada (per a diagnòstic). */
    motiusPausa() { return [...motiusPausa]; },

    /**
     * Velocitat del joc: 1, 3 o 5 (CLAUDE 30/10 10:58: ×5 autoritzat). 2 i 4 també
     * s'accepten perquè el botó del HUD puja d'un en un; el que no passa mai és el
     * sostre: res fora de 1..5 no entra a l'estat.
     */
    posarVelocitat(v) {
      estat.temps.velocitat = Math.max(1, Math.min(5, v | 0));
      bus.emit(EV.JOC_VELOCITAT, { velocitat: estat.temps.velocitat });
    },

    /** Només la JUGABILITAT ho crida. resultat: 'victoria' | 'derrota'. */
    acabar(resultat, info = {}) {
      if (estat.nivell.fase !== FASE.JOC) return;
      estat.nivell.fase = resultat === 'victoria' ? FASE.VICTORIA : FASE.DERROTA;
      estat.nivell.resultat = resultat;
      bus.emit(EV.JOC_FI, { ...info, resultat, motiu: info.motiu ?? '', bunyols: info.bunyols ?? 0, estadistiques: { ...estat.estadistiques } });
    },

    log(modul, ...missatges) {
      if (ctx.config.debug) console.log(`[${modul}]`, ...missatges);
    },
  };

  prepararNivell(ctx);
  return ctx;
}

/** Crea les sales fixes (Perola, Pou) i els objectes definits al nivell. */
function prepararNivell(ctx) {
  const { mapa, sales, entitats, dades } = ctx;
  const nivell = dades.nivell;

  // Perola (3×3, bloquejada) a partir del centre
  if (nivell.perola) {
    const { x, z } = nivell.perola;
    const caselles = rect3(x, z);
    sales.crear(SALA.PEROLA, caselles, BANDOL.MONSTRES, { vida: dades.equilibri?.perola?.vida ?? 3000 });
    mapa.lot(() => caselles.forEach((c) => mapa.posarBloquejat(c.x, c.z, true)));
  }
  // Pous (3×3, bloquejats, neutrals fins que es colonitzen)
  for (const pou of nivell.pous ?? []) {
    const caselles = rect3(pou.x, pou.z);
    sales.crear(SALA.POU, caselles, BANDOL.NEUTRAL, {});
    mapa.lot(() => caselles.forEach((c) => mapa.posarBloquejat(c.x, c.z, true)));
  }
  // Objectes (piles de caramels, decorats…)
  for (const obj of nivell.objectes ?? []) {
    const { tipus, x, z, rot = 0, ...resta } = obj;
    entitats.crear(tipus, { x: x + 0.5, z: z + 0.5, rot, dades: { ...resta } });
  }
}

function rect3(cx, cz) {
  const caselles = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) caselles.push({ x: cx + dx, z: cz + dz });
  return caselles;
}

/** Carrega els JSON de dades amb fetch (navegador). */
export async function carregarDades(base = './dades/', fitxerNivell = 'nivell1.json') {
  const llegir = async (nom) => {
    const r = await fetch(base + nom, { cache: 'no-cache' });
    if (!r.ok) throw new Error(`[dades] no s'ha pogut carregar ${nom} (${r.status})`);
    return r.json();
  };
  const [equilibri, nivell, textos, bestiari] = await Promise.all([
    llegir('equilibri.json'), llegir(fitxerNivell), llegir('textos_va.json'),
    llegir('bestiari.json').catch(() => ({})),
  ]);
  return { equilibri, nivell, textos, bestiari };
}
