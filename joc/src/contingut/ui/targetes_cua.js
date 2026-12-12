/**
 * R19-30A · LA CUA DE LES TARGETES DE PRIMERA VEGADA (E-30)
 * -------------------------------------------------------------------------
 * R19-30B diu QUAN ix una targeta; este mòdul decidix **si pot ixir ara**,
 * **en quin orde** i **si torna a ixir mai més**. No dibuixa res (el dibuix és
 * de R19.1): només guarda una cua i avisa quan toca obrir i quan es tanca.
 *
 * Tres coses que ha de fer i que se solen fer mal:
 *
 *   1. PAUSA. Mentre una targeta està oberta, el joc no pot avançar. NO es
 *      crida `ctx.pausar()`: això obriria el menú de pausa per davall de la
 *      targeta. Es fa el mateix que el tutorial: es clava `temps.segons` a
 *      l'inici del minut en curs des de `frame()` (que corre sempre) i des de
 *      `tick()`. Com que el valor clavat és múltiple de `SEGONS_PER_MINUT_JOC`,
 *      la suma d'un tick mai no creua un minut: no hi ha `JOC_MINUT`, no ixen
 *      onades i el rellotge de la Iaia es queda quiet.
 *      Es compon amb el congelament del tutorial sense compartir estat: els
 *      dos claven al mateix múltiple i cap dels dos no descongela l'altre.
 *
 *   2. SIMULTANIETAT. Dins d'un mateix fotograma poden arribar dos senyals
 *      (el primer monstre i un robatori). Si s'obrira la targeta en el moment
 *      del senyal, guanyaria la que va arribar primer, que no és la que més
 *      importa. Per això `demanar()` només encua i l'obertura es fa en el
 *      `tick` següent, amb l'orde de `ORDE` (el mateix de R19-30B).
 *
 *   3. UNA VOLTA. Cada targeta ix una volta per partida i, si hi ha
 *      emmagatzematge, tampoc no torna a ixir en partides següents; l'opció
 *      «Tornar a vore les ajudes» (R19-30C) crida `reiniciar()` i les rearma.
 *      La clau és `joc.targetes.vistes`, la mateixa que usa R19-30C.
 *
 * Servei publicat: `ui.targetes`.
 *   demanar(id, dades) → bool      tancar() → bool
 *   estaOberta() / oberta()        pendents() / vistes()
 *   reiniciar() → número           novaPartida()
 *   estat()                        exportar() / importar()
 *
 * Propietari: CAIXA. Contracte 1.1.0. No toca `nucli/` ni `contracte.js`.
 */
import {
  EV, FASE, SEGONS_PER_MINUT_JOC, VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';

/** Clau d'emmagatzematge compartida amb R19-30C. */
export const CLAU_PERSISTENCIA = 'joc.targetes.vistes';

/**
 * Orde de les nou targetes quan dos senyals arriben alhora.
 * És el mateix orde de R19-30B: primer el que explica què està passant,
 * i al final la investigació acabada i la Fallera, que ja es veuen soles.
 */
export const ORDE = Object.freeze(['V1', 'V2', 'V4', 'V5', 'V6', 'V7', 'V8', 'V3', 'V9']);

/** Quantes targetes recordem com a vistes (les més recents). */
export const MAX_PERSISTIDES = 64;

/** Quantes poden esperar en cua alhora; la resta es descarta. */
export const MAX_CUA = 12;

/** Canal de bus (no és del contracte: és intern d'este parell de mòduls). */
export const EV_INTERN = 'ui:targeta';

/** Posició d'una targeta en l'orde; les desconegudes van al final. */
export function prioritat(id) {
  const i = ORDE.indexOf(String(id));
  return i === -1 ? ORDE.length : i;
}

export class CuaTargetes {
  /**
   * @param {object} ctx context del joc
   * @param {object} [opcions]
   * @param {(id: string, dades: object) => void} [opcions.onMostrar]
   * @param {(id: string) => void} [opcions.onTancar]
   * @param {boolean} [opcions.persistir] false = no toca l'emmagatzematge
   * @param {boolean} [opcions.congelar] false = no para el rellotge (proves)
   * @param {boolean} [opcions.auto] false = no escolta el bus (proves)
   */
  constructor(ctx, {
    onMostrar = null, onTancar = null, persistir = true, congelar = true, auto = true,
  } = {}) {
    this.ctx = ctx;
    this.onMostrar = onMostrar;
    this.onTancar = onTancar;
    this.persistir = !!persistir;
    this.congelar = !!congelar;

    /** @type {{id: string, dades: object}[]} */
    this._cua = [];
    /** @type {{id: string, dades: object, desde: number}|null} */
    this._oberta = null;
    /** Oberta pendent d'aplicar en el pròxim tick (simultaneïtat). */
    this._planificat = false;
    /** Vistes en esta partida (funciona també sense emmagatzematge). */
    this._vistesPartida = new Set();
    /** @type {Set<string>} vistes en qualsevol partida anterior */
    this._persistides = new Set();
    /** @type {number|null} segon de joc clavat mentre hi ha targeta oberta */
    this._congelat = null;
    this._escoltats = [];
    this._mostrades = 0;
    this._descartades = 0;
    this._rearmades = 0;
    this._t = 0;

    if (this.persistir) this._llegir();
    if (auto) this._escoltar();
  }

  /* ─────────────────────────── escolta del bus ─────────────────────────── */

  _escoltar() {
    const bus = this.ctx?.bus;
    if (!bus?.on) return;
    const on = (ev, fn) => this._escoltats.push(bus.on(ev, fn));
    // Partida nova: la cua es buida i les targetes tornen a estar disponibles
    // dins d'esta partida (les ja vistes en partides anteriors, no).
    on(EV.JOC_INICI, () => this.novaPartida());
    // Si la partida s'acaba amb una targeta oberta, no es queda congelada.
    on(EV.JOC_FI, () => this._tancarForçat());
  }

  /* ─────────────────────────── l'API de la cua ─────────────────────────── */

  /**
   * Encua una targeta. No l'obri: l'obri el `tick` següent, perquè dos senyals
   * del mateix fotograma es puguen ordenar per prioritat.
   * @param {string} id
   * @param {object} [dades]
   * @returns {boolean} si s'ha acceptat
   */
  demanar(id, dades = {}) {
    const clau = String(id ?? '').trim();
    if (!clau) return false;
    if (this.vista(clau)) return false;             // ja vista: ni ara ni després
    if (this._oberta?.id === clau) return false;    // ja està a la pantalla
    if (this._cua.some((c) => c.id === clau)) return false; // ja espera

    if (this._cua.length >= MAX_CUA) {
      // La cua plena: si la nova té més prioritat que l'última, entra i fora
      // l'última; si no, es descarta la nova. En cap cas no es perd la cua.
      const pitjor = this._cua[this._cua.length - 1];
      if (prioritat(clau) >= prioritat(pitjor.id)) {
        this._descartades++;
        return false;
      }
      this._cua.pop();
      this._descartades++;
    }

    this._cua.push({ id: clau, dades: { ...dades } });
    this._ordenar();
    this._planificat = true;
    this.ctx?.log?.('ui.targetes', 'encuada', clau, this._cua.map((c) => c.id).join(' '));
    return true;
  }

  /** @returns {{id: string, dades: object}|null} la targeta oberta */
  oberta() {
    return this._oberta ? { id: this._oberta.id, dades: this._oberta.dades } : null;
  }

  estaOberta() { return this._oberta !== null; }

  /** @returns {string[]} ids que esperen, en orde */
  pendents() { return this._cua.map((c) => c.id); }

  /** @returns {string[]} ids que ja han eixit en esta partida */
  vistes() { return [...this._vistesPartida]; }

  /**
   * Tanca la targeta oberta i, si hi ha cua, obri la següent en el tick.
   * @returns {boolean} si hi havia alguna cosa a tancar
   */
  tancar() {
    if (!this._oberta) return false;
    const { id } = this._oberta;
    this._oberta = null;
    this._descongelar();
    this._planificat = this._cua.length > 0;
    try {
      this.onTancar?.(id);
    } catch (err) {
      this.ctx?.log?.('ui.targetes', 'onTancar', err?.message ?? err);
    }
    this._emetre('tancada', id);
    return true;
  }

  /** Obra ja la següent, sense esperar el tick (proves i teclat). */
  bombar() {
    this._obrirSeguent();
    return this._oberta?.id ?? null;
  }

  /** @returns {boolean} si la targeta s'ha vist en esta partida o abans */
  vista(id) {
    const clau = String(id ?? '');
    return this._vistesPartida.has(clau) || this._persistides.has(clau);
  }

  /** Marca com a vista (ho fa `_obrirSeguent`; existix per a poder importar). */
  marcarVista(id) {
    const clau = String(id ?? '').trim();
    if (!clau) return false;
    this._vistesPartida.add(clau);
    this._persistides.add(clau);
    this._escriure();
    return true;
  }

  /** Nova partida: es buida la cua i es poden tornar a vore dins d'esta. */
  novaPartida() {
    this._cua = [];
    this._planificat = false;
    this._vistesPartida.clear();
    if (this._oberta) { this._oberta = null; this._descongelar(); }
    // El disparador de R19-30B guarda el seu propi joc de «una per partida».
    try {
      this.ctx?.serveis?.obtenir?.('ui.targetes_disparadors')?.reiniciar?.();
    } catch { /* si no hi és, no passa res */ }
    this.ctx?.log?.('ui.targetes', 'nova partida');
  }

  /**
   * «Tornar a vore les ajudes» (R19-30C): esborra el record i rearma tot.
   * @returns {number} quantes targetes s'han rearmat
   */
  reiniciar() {
    const quantes = new Set([...this._vistesPartida, ...this._persistides]).size;
    this._vistesPartida.clear();
    this._persistides.clear();
    this._cua = [];
    this._planificat = false;
    if (this._oberta) { this._oberta = null; this._descongelar(); }
    this._esborrar();
    try {
      this.ctx?.serveis?.obtenir?.('ui.targetes_disparadors')?.reiniciar?.();
    } catch { /* noop */ }
    this._rearmades = quantes;
    this.ctx?.log?.('ui.targetes', 'rearmades', quantes);
    return quantes;
  }

  /* ─────────────────────────── el cicle del joc ────────────────────────── */

  /** @param {number} dt */
  tick(dt) {
    this._reclavar();
    if (this._planificat && !this._oberta) this._obrirSeguent();
    this._t += Number.isFinite(dt) ? dt : 0;
  }

  /** El bucle crida `frame()` sempre, també en pausa i en menú. */
  frame() {
    this._reclavar();
  }

  /* ─────────────────────────── dins de la caixa ────────────────────────── */

  _ordenar() {
    // Estable: dins de la mateixa prioritat, qui va arribar primer.
    this._cua = this._cua
      .map((c, i) => ({ c, i }))
      .sort((a, b) => (prioritat(a.c.id) - prioritat(b.c.id)) || (a.i - b.i))
      .map(({ c }) => c);
  }

  _obrirSeguent() {
    if (this._oberta) return false;
    this._planificat = false;
    const seg = this._cua.shift();
    if (!seg) return false;
    this._oberta = { id: seg.id, dades: seg.dades, desde: this._ara() };
    this._vistesPartida.add(seg.id);
    this._persistides.add(seg.id);
    this._escriure();
    this._mostrades++;
    this._congelar();
    try {
      this.onMostrar?.(seg.id, seg.dades);
    } catch (err) {
      this.ctx?.log?.('ui.targetes', 'onMostrar', err?.message ?? err);
    }
    this._emetre('oberta', seg.id, seg.dades);
    return true;
  }

  /** Tanca sense marcar res de nou (fi de partida). */
  _tancarForçat() {
    // També es buida una cua encara no oberta: JOC_FI pot arribar entre
    // `demanar()` i el tick que obri la targeta.
    this._oberta = null;
    this._cua = [];
    this._planificat = false;
    this._descongelar();
  }

  /* ─────────────────────────── el rellotge ─────────────────────────────── */

  _potCongelar() {
    if (!this.congelar) return false;
    if (this.ctx?.config?.prova) return false;       // partides automàtiques
    return this.ctx?.estat?.nivell?.fase === FASE.JOC;
  }

  _ara() {
    const t = this.ctx?.estat?.temps;
    return Number.isFinite(t?.segons) ? t.segons : 0;
  }

  _congelar() {
    if (!this._oberta || !this._potCongelar()) return;
    const t = this.ctx.estat.temps;
    const minut = Math.max(0, Math.floor(t.segons / SEGONS_PER_MINUT_JOC));
    this._congelat = minut * SEGONS_PER_MINUT_JOC;
    t.segons = this._congelat;
  }

  _propagar() {
    if (!this._oberta) return;
    if (!this._potCongelar()) { this._congelat = null; return; }
    const t = this.ctx.estat.temps;
    if (this._congelat === null) {
      const minut = Math.max(0, Math.floor(t.segons / SEGONS_PER_MINUT_JOC));
      this._congelat = minut * SEGONS_PER_MINUT_JOC;
    }
    t.segons = this._congelat;
  }

  _reclavar() { this._propagar(); }

  _descongelar() { this._congelat = null; }

  /* ─────────────────────────── emmagatzematge ──────────────────────────── */

  _magatzem() {
    const propi = this.ctx?.emmagatzematge;
    if (propi?.getItem) return propi;
    try {
      if (typeof localStorage !== 'undefined') return localStorage;
    } catch { /* mode privat */ }
    return null;
  }

  _llegir() {
    const m = this._magatzem();
    this._persistides = new Set();
    if (!m) return;
    try {
      const cru = m.getItem(CLAU_PERSISTENCIA);
      if (!cru) return;
      const dades = JSON.parse(cru);
      const llista = Array.isArray(dades) ? dades : (Array.isArray(dades?.vistes) ? dades.vistes : []);
      this._persistides = new Set(llista.filter((x) => typeof x === 'string' && x));
    } catch {
      this._persistides = new Set();  // una clau iŀlegible no tomba el joc
    }
  }

  _escriure() {
    if (!this.persistir) return;
    const m = this._magatzem();
    if (!m?.setItem) return;
    try {
      const llista = [...this._persistides].slice(-MAX_PERSISTIDES);
      m.setItem(CLAU_PERSISTENCIA, JSON.stringify(llista));
    } catch { /* sense espai o sense permís: la partida seguix */ }
  }

  _esborrar() {
    const m = this._magatzem();
    try { m?.removeItem?.(CLAU_PERSISTENCIA); } catch { /* noop */ }
  }

  /* ─────────────────────────── bus i diagnòstic ────────────────────────── */

  _emetre(estat, id, dades = null) {
    try {
      this.ctx?.bus?.emit?.(EV_INTERN, { estat, id, dades });
    } catch { /* el bus no ha de tombar la cua */ }
  }

  /** Foto per a les proves i per al panell de depuració. */
  estat() {
    return {
      oberta: this._oberta?.id ?? null,
      pendents: this.pendents(),
      vistesPartida: [...this._vistesPartida],
      persistides: [...this._persistides],
      congelada: this._congelat,
      segons: this._ara(),
      mostrades: this._mostrades,
      descartades: this._descartades,
      rearmades: this._rearmades,
    };
  }

  exportar() {
    return { vistes: [...this._persistides] };
  }

  importar(dades) {
    const llista = Array.isArray(dades?.vistes) ? dades.vistes : (Array.isArray(dades) ? dades : []);
    this._persistides = new Set(llista.filter((x) => typeof x === 'string' && x));
    this._escriure();
  }

  dispose() {
    for (const f of this._escoltats) {
      try { f(); } catch { /* noop */ }
    }
    this._escoltats.length = 0;
    this._descongelar();
    this._oberta = null;
    this._cua = [];
  }
}

export default {
  id: 'ui.targetes',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.api = new CuaTargetes(ctx);
    ctx?.serveis?.registrar?.('ui.targetes', this.api);
    return this.api;
  },
  tick(dt) { this.api?.tick(dt); },
  frame() { this.api?.frame(); },
  dispose() { this.api?.dispose(); },
};
