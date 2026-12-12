/**
 * B13 · VICTÒRIA PER ONADES — per als nivells que no tenen Fallera.
 * -----------------------------------------------------------------
 * A Morella (nivell 0) no hi ha cap Fallera a estabornir: el que hi ha és una nit
 * curta de tres onades i prou. `joc.final` només sap guanyar quan cau la Fallera, i
 * `onades.js` espera la mitjanit, així que eixa nit no s'acabava mai.
 *
 * Este mòdul és **nou i no toca res de ningú**: escolta les onades i, quan l'última
 * s'ha netejat, crida `joc.final.victoria('onades')` (o `ctx.acabar` si el servei no
 * hi és). És el mateix patró que `final.js` ja fa servir per a la Fallera.
 *
 * Regles (B13):
 *   · el nivell diu `victoria: { onades: 3 }`; si no ho diu, el mòdul no fa res;
 *   · es guanya quan l'última onada ha començat i **no queda cap invasor viu** durant
 *     `segonsNeteja` (2 s de joc): eixa espera evita guanyar just abans que isca el
 *     darrer xiquet de la cua;
 *   · la Perola ha de ser dempeus (si s'ha buidat, `combat.js` ja ha tancat la partida
 *     en derrota i ací no es fa res);
 *   · una sola victòria: una bandera d'estat ho impedix, com a `final.js`.
 *
 * Servix també d'objectiu per a la barra de B12: `estat()` torna
 * `{ tipus:'onades', fetes, total, ultima, netejant, feta }`.
 *
 * Servei: **`joc.victoria_onades`**.
 */
import { EV, FASE, CATEGORIA, BANDOL, SALA, VERSIO_CONTRACTE } from '../nucli/contracte.js';

export const VERSIO_VICTORIA_ONADES = '1.0.0';
export const CONTRACTE_ESPERAT = VERSIO_CONTRACTE;

/** Segons de joc sense invasors abans de donar la nit per guanyada. */
const SEGONS_NETEJA = 2;
/** Bandera d'estat que impedix guanyar dos voltes (la mateixa idea que `final.js`). */
const FLAG_FET = 'jugabilitat.victoriaOnades.feta';

/** Total d'onades d'una victòria per onades, o 0 si el nivell no en gasta. */
export function totalOnades(nivell) {
  const n = nivell?.victoria?.onades ?? nivell?.objectiu?.onades ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

export class VictoriaOnades {
  /**
   * @param {object} ctx context del joc (bus, estat, entitats, serveis, sales, dades)
   * @param {{segonsNeteja?: number}} [opcions]
   */
  constructor(ctx, { segonsNeteja = SEGONS_NETEJA } = {}) {
    this.ctx = ctx;
    this.total = totalOnades(ctx?.dades?.nivell);
    this.segonsNeteja = Math.max(0, Number(segonsNeteja) || 0);
    this._fetes = 0;        // onades que han començat
    this._ultima = 0;       // número de l'última onada començada
    this._buit = 0;         // segons seguits sense invasors
    this._feta = false;
    this._desubscriure = [];
    if (this.total > 0) this._instalar();
  }

  /** Està actiu en este nivell? */
  get actiu() { return this.total > 0; }

  _instalar() {
    const { bus } = this.ctx;
    if (!bus?.on) return;
    this._desubscriure.push(bus.on(EV.ONADA_INICI, ({ num }) => this._onada(num)));
    this._desubscriure.push(bus.on(EV.JOC_INICI, () => this._reiniciar()));
    this._desubscriure.push(bus.on(EV.JOC_FI, () => { this._feta = true; }));
  }

  _reiniciar() {
    this._fetes = 0;
    this._ultima = 0;
    this._buit = 0;
    this._feta = false;
    if (this.ctx.estat?.flags) delete this.ctx.estat.flags[FLAG_FET];
  }

  _onada(num) {
    const n = Number(num);
    if (!Number.isFinite(n) || n <= 0) return;
    this._ultima = Math.max(this._ultima, n);
    this._fetes = Math.max(this._fetes, Math.min(n, this.total));
    this._buit = 0;
  }

  /** Quants invasors vius hi ha (els que han fugit ja no compten: ixen de la llista). */
  invasorsVius() {
    const ents = this.ctx?.entitats;
    if (!ents?.totes) return 0;
    const llista = typeof ents.perCategoria === 'function'
      ? ents.perCategoria(CATEGORIA.HEROI)
      : ents.totes();
    return llista.filter((e) => e && (e.bandol === undefined || e.bandol === BANDOL.HEROIS)).length;
  }

  /** La Perola encara té caramels? Si no hi ha sala de Perola, es dona per bona. */
  perolaDempeus() {
    const sales = this.ctx?.sales;
    if (!sales?.perTipus) return true;
    const peroles = sales.perTipus(SALA.PEROLA);
    if (!peroles.length) return true;
    return peroles.some((s) => (s?.dades?.vida ?? 1) > 0);
  }

  /**
   * Un fotograma de joc. Es pot cridar sempre: si el nivell no gasta esta victòria,
   * o ja s'ha guanyat, no fa res.
   * @param {number} dt segons de joc
   * @returns {boolean} cert el fotograma en què es guanya
   */
  tick(dt) {
    if (!this.actiu || this._feta) return false;
    const estat = this.ctx?.estat;
    if (estat?.nivell?.fase !== FASE.JOC) return false;
    if (this._ultima < this.total) return false;
    if (!this.perolaDempeus()) return false;
    const b16 = this.ctx.serveis?.obtenir?.('joc.b16');
    if (b16 && !b16.finalitzable()) return false;
    if (this.invasorsVius() > 0) { this._buit = 0; return false; }
    const pas = Number(dt);
    this._buit += Number.isFinite(pas) && pas > 0 ? pas : 0;
    if (this._buit < this.segonsNeteja) return false;
    return this._guanyar();
  }

  _guanyar() {
    const { ctx } = this;
    if (ctx.estat?.flags?.[FLAG_FET]) return false;
    this._feta = true;
    if (ctx.estat?.flags) ctx.estat.flags[FLAG_FET] = true;
    const final = ctx.serveis?.obtenir?.('joc.final');
    let ok = false;
    try {
      if (typeof final?.victoria === 'function') ok = final.victoria('onades') !== false;
    } catch (err) {
      ctx.log?.('jugabilitat.victoria_onades', 'final.victoria', err?.message ?? err);
    }
    if (!ok) {
      try {
        ctx.acabar?.('victoria', { motiu: 'onades' });
        ok = true;
      } catch (err) {
        ctx.log?.('jugabilitat.victoria_onades', 'acabar', err?.message ?? err);
      }
    }
    return ok;
  }

  /** Per a la barra d'objectiu (B12) i per a `?debug`. */
  estat() {
    return {
      tipus: 'onades',
      fetes: this._fetes,
      total: this.total,
      ultima: this._ultima,
      netejant: this._buit,
      feta: this._feta,
    };
  }

  destruir() {
    for (const off of this._desubscriure) { try { off?.(); } catch { /* res */ } }
    this._desubscriure = [];
  }
}

/**
 * Crea el mòdul i el registra al servei `joc.victoria_onades`. Cridar-ho una sola volta
 * (la jugabilitat ho fa en arrancar). Torna `null` si el nivell no gasta esta victòria,
 * i així el joc no es queda amb un mòdul inútil.
 *
 * @param {object} ctx
 * @param {{segonsNeteja?: number, registrar?: boolean}} [opcions]
 * @returns {VictoriaOnades|null}
 */
export function crearVictoriaOnades(ctx, { segonsNeteja, registrar = true } = {}) {
  const m = new VictoriaOnades(ctx, { segonsNeteja });
  if (!m.actiu) { m.destruir(); return null; }
  if (registrar) {
    try {
      ctx?.serveis?.registrar?.('joc.victoria_onades', {
        estat: () => m.estat(),
        tick: (dt) => m.tick(dt),
        get total() { return m.total; },
        versio: VERSIO_VICTORIA_ONADES,
      });
    } catch (err) {
      ctx?.log?.('jugabilitat.victoria_onades', 'registrar', err?.message ?? err);
    }
  }
  return m;
}

/**
 * Mòdul de jugabilitat (el que espera `Bucle`): `init` + `tick`.
 * Per a encabir-lo, `src/jugabilitat/index.js` només ha d'afegir-lo al final de la
 * llista de mòduls (als pedaços del lliurament hi ha el diff d'una línia).
 */
export default {
  id: 'victoriaOnades',
  contracte: CONTRACTE_ESPERAT,
  init(ctx) {
    // B14 té el seu propi final (saldo global, càrregues, piles i estreles).
    if (ctx.dades?.nivell?.id === 'peniscola') { this._m = null; return; }
    this._m = crearVictoriaOnades(ctx);
  },
  tick(dt) { this._m?.tick(dt); },
};
