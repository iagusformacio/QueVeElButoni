/**
 * Servei públic «joc» (F.11 del contracte). Propietari: ELENA (L1 + L2 + L3).
 *
 * És l'única finestra que tenen CONTINGUT, MOTOR i ART per a preguntar-li
 * coses a la jugabilitat. Totes les dades ixen de ctx.estat, de les entitats
 * o de ctx.dades.equilibri: cap text ni cap xifra escrita a mà.
 *
 * L2 omplix els camps que abans eren neutres: «joc.necessitats.estat» dóna la
 * clau «estat.*» de veritat (vaga i estaborniment inclosos) i «joc.ma.potAgafar»
 * amplia la Mà als monstres grans i als estabornits que cal rescatar. Els camps
 * de recerca continuen a l'espera de L4. Si algun servei intern no està
 * L3 afig `resumInvasors()` i amplia `depuracio()` amb onades, presoners del
 * Racó i la vida de la Perola. Si algun servei intern no està registrat,
 * es respon amb valors neutres i no es trenca res.
 */
import {
  CATEGORIA, ANIM, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Determina la clau «estat.*» d'una entitat per al panell de Criatures. */
function estatDe(e, ctx = null) {
  const d = e.dades ?? {};
  // L2: «joc.necessitats.estat» té la veritat sobre vaga i estaborniment.
  const servei = ctx?.serveis?.obtenir('joc.necessitats');
  if (servei?.estat) return servei.estat(e);
  if (d.estatText) return d.estatText;
  if (e.anim === ANIM.ESTABORNIT) return 'estat.estabornit';
  if (e.anim === ANIM.DORMIR) return 'estat.dormint';
  if (e.anim === ANIM.MENJAR) return 'estat.menjant';
  if (e.anim === ANIM.ENTRENAR) return 'estat.entrenant';
  if (e.anim === ANIM.LLEGIR) return 'estat.investigant';
  if (e.anim === ANIM.CAVAR) return 'estat.cavant';
  if (e.anim === ANIM.PORTAR) return 'estat.portant';
  if (e.anim === ANIM.ATACAR || e.anim === ANIM.DISPARAR) return 'estat.lluitant';
  if (e.anim === ANIM.TREBALLAR) return 'estat.treballant';
  if (e.icones?.includes(ICONA.VAGA)) return 'estat.vaga';
  if (e.anim === ANIM.CAMINAR || e.anim === ANIM.CORRER) return 'estat.passejant';
  return 'estat.treballant';
}

export class ServeiJoc {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
  }

  /** Construcció delegada (admet la signatura vella de l'stub). */
  potConstruir(...args) {
    const c = this.ctx.serveis.obtenir('joc.construccio');
    if (!c) return { ok: false, motiu: 'ui.no_es_pot_construir' };
    return c.potConstruir(...args);
  }

  /** Cost d'un element → { caramels, por }. */
  cost(categoria, tipus) {
    const c = this.ctx.serveis.obtenir('joc.construccio');
    return c ? c.cost(categoria, tipus) : { caramels: 0, por: 0 };
  }

  /** Està desbloquejat? */
  desbloquejat(categoria, tipus) {
    const c = this.ctx.serveis.obtenir('joc.construccio');
    return c ? c.desbloquejat(categoria, tipus) : false;
  }

  /**
   * Façana E11: delega `joc.construccio.construir`.
   * Sense servici → `false` (no-op). No cobra ni valida ací.
   */
  construir(...args) {
    const c = this.ctx.serveis.obtenir('joc.construccio');
    if (typeof c?.construir !== 'function') return false;
    try {
      return c.construir(...args) ?? false;
    } catch (e) {
      this.ctx.log?.('jugabilitat.servei', 'construir ha petat', e?.message);
      return false;
    }
  }

  /**
   * Façana E11: delega `joc.encanteris.llancar` (o `llançar`).
   * Sense servici → `false` (no-op).
   */
  llancar(tipus, x, z) {
    const e = this.ctx.serveis.obtenir('joc.encanteris');
    if (!e) return false;
    const fn = typeof e.llancar === 'function' ? e.llancar
      : typeof e.llançar === 'function' ? e.llançar
      : null;
    if (!fn) return false;
    try {
      return fn.call(e, tipus, x, z) ?? false;
    } catch (err) {
      this.ctx.log?.('jugabilitat.servei', 'llancar ha petat', err?.message);
      return false;
    }
  }

  /** El mateix, amb accent: mig projecte escriu «llançar». */
  llançar(tipus, x, z) {
    return this.llancar(tipus, x, z);
  }

  /** Fitxa d'una entitat per a la interfície, o null si no existix. */
  infoEntitat(id) {
    const { entitats, dades } = this.ctx;
    const e = entitats.get(id);
    if (!e) return null;
    const eq = dades.equilibri;
    const d = e.dades ?? {};
    const nivell = e.nivell ?? 1;
    const taula = eq.experiencia?.nivells ?? [];
    const xpSeguent = taula[Math.min(nivell, taula.length - 1)] ?? 0;
    return {
      tipus: e.tipus,
      nivell,
      vida: e.vida,
      vidaMax: e.vidaMax,
      // R19.2: dades separades per a la UI. Vida es conserva només com a
      // compatibilitat mentre els consumidors antics es migren.
      valentia: e.categoria === CATEGORIA.HEROI ? (d.valentia ?? null) : null,
      valentiaMax: e.categoria === CATEGORIA.HEROI ? (d.valentiaMax ?? null) : null,
      gana: d.gana ?? 0,
      son: d.son ?? 0,
      humor: d.humor ?? eq.necessitats?.humorInicial ?? 70,
      estat: estatDe(e, this.ctx),
      sou: eq.monstres?.[e.tipus]?.sou ?? 0,
      xp: d.xp ?? 0,
      xpSeguent,
    };
  }

  /** Resum per tipus per al panell de Criatures. */
  resumCriatures() {
    const grups = new Map();
    for (const e of this.ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      let g = grups.get(e.tipus);
      if (!g) {
        g = { tipus: e.tipus, total: 0, treballant: 0, lluitant: 0, dormint: 0, vaga: 0 };
        grups.set(e.tipus, g);
      }
      g.total++;
      const estat = estatDe(e, this.ctx);
      if (estat === 'estat.lluitant') g.lluitant++;
      else if (estat === 'estat.dormint') g.dormint++;
      else if (estat === 'estat.vaga') g.vaga++;
      else if (estat !== 'estat.passejant' && estat !== 'estat.estabornit') g.treballant++;
    }
    return [...grups.values()];
  }

  /** Recerca en curs (L4 l'omplirà); abans, null. */
  recerca() {
    const { estat, dades } = this.ctx;
    const actual = estat.recerca?.actual;
    if (!actual) return null;
    const pas = (dades.equilibri.recerca?.ordre ?? []).find((p) => p.tipus === actual);
    return {
      tipus: actual,
      categoria: pas?.categoria ?? 'sala',
      punts: estat.recerca?.punts ?? 0,
      cost: pas?.cost ?? 0,
    };
  }

  /** Es pot agafar amb la Mà? L2 també permet agafar estabornits per a rescatar-los. */
  potAgafar(id) {
    const e = this.ctx.entitats.get(id);
    if (!e) return false;
    const ma = this.ctx.serveis.obtenir('joc.ma');
    const butonis = this.ctx.serveis.obtenir('joc.butonis');
    const limit = this.ctx.dades.equilibri?.jugabilitat?.butonis?.maximMa ?? 8;
    return this.ctx.estat.jugador.ma.length < limit
      && !!(ma?.potAgafar(e) || butonis?.potAgafar(e));
  }

  /** Resum dels invasors actius per tipus (L3; extensió de F.11). */
  resumInvasors() {
    const grups = new Map();
    for (const e of this.ctx.entitats.perCategoria(CATEGORIA.HEROI)) {
      let g = grups.get(e.tipus);
      if (!g) {
        g = { tipus: e.tipus, total: 0, combatint: 0, fugint: 0, estabornits: 0 };
        grups.set(e.tipus, g);
      }
      g.total++;
      if (e.dades?.estabornit || e.dades?.alRaco) g.estabornits++;
      else if (e.dades?.fugint || e.dades?.espantatFins > this.ctx.estat.temps.sim) g.fugint++;
      else g.combatint++;
    }
    return [...grups.values()];
  }

  /** Dades de depuració (no són del contracte; les fa servir el PROFESSOR). */
  depuracio() {
    const t = this.ctx.serveis.obtenir('joc.tasques');
    const c = this.ctx.serveis.obtenir('joc.camins');
    const o = this.ctx.serveis.obtenir('joc.onades');
    const r = this.ctx.serveis.obtenir('joc.raco');
    const combat = this.ctx.serveis.obtenir('joc.combat');
    return {
      tasques: t?.llista?.length ?? 0,
      reserves: t?.llista?.reduce((n, x) => n + x.reservats.size, 0) ?? 0,
      peticionsCami: c?._cua?.length ?? 0,
      versioCami: c?._versio ?? 0,
      onades: o?.estat?.() ?? null,
      presoners: r?.presoners?.().length ?? 0,
      placesRaco: r?.capacitat?.() ?? 0,
      vidaPerola: combat?.vidaPerola?.() ?? null,
    };
  }
}

const servei = {
  id: 'jugabilitat.servei',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new ServeiJoc(ctx);
    ctx.serveis.registrar('joc', this.api);
  },
};

export default servei;
