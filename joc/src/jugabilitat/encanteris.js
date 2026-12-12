/**
 * Encanteris de la Iaia (L4). Propietari: ELENA.
 *
 * Els dos encanteris inicials (`crida_butoni`, `que_ve_el_butoni`) ja estaven
 * desbloquejats a `equilibri.desbloquejatInici.encanteris`; la recerca obri
 * `herbes_iaia`, `bufada_bubota`, `possessio` i `foc_falla` en eixe orde.
 * Tots es paguen amb Por i tots passen per `potConstruir()` de `joc.construccio`
 * abans que `ordres.js` cride `llancar(tipus, x, z)`.
 *
 * - Crida un Butoni: cost `30 + 10 × (butonis actuals − inici)`.
 * - Que ve el Butoni!: tots els monstres de combat corren al punt marcat.
 * - Herbes de la Iaia: cura en àrea amb `joc.combat.curar`.
 * - Bufada de la Bubota: deixa caure els caramels i espanta amb `joc.especials`.
 * - Foc a la Falla: dany en àrea que ignora la reducció frontal de la Fallera.
 * - Possessió (extra): control en primera persona. El MOTOR (`possessio.js`)
 *   emet quatre esdeveniments propis; este mòdul els escolta, mou l'entitat i
 *   consumeix `porPerSegon`. La criatura posseïda s'aparta de la FSM de
 *   `criatures.js` amb `dades.posseït`. Estos quatre noms NO són dins `EV` del
 *   contracte encara: estan proposats a «PROPOSTA DE CANVI DE CONTRACTE».
 *
 * Cada encanteri té un **refredament** propi: `equilibri.encanteris.<tipus>.refredament`
 * si el PROFESSOR l'afig, o `jugabilitat.encanteris.refredament[<tipus>]` (la meua
 * secció de lògica). Mentre corre, `potConstruir()` respon «no» i `llançar()` no gasta
 * Por. `refredamentRestant(tipus)` i `refredaments()` ho donen a la UI.
 *
 * Servici «joc.encanteris»: cost, desbloquejat, potConstruir, llancar,
 * refredamentRestant, refredaments, alliberarPossessio, estat.
 */
import {
  EV, ENCANTERI, MONSTRE, BANDOL, CATEGORIA, ANIM, ICONA, FASE,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Esdeveniments del MOTOR per a la Possessió (proposta de contracte). */
const EV_POSSESSIO = Object.freeze({
  MOURE: 'possessio:moure',
  ATURAR: 'possessio:aturar',
  MIRAR: 'possessio:mirar',
  EIXIR: 'possessio:eixir',
});

const TIPUS = Object.values(ENCANTERI);

/** Configuració de la lògica (valors de seguretat per si falta el JSON). */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.encanteris ?? {};
  return {
    radiPossessio: c.radiPossessio ?? 1.5,
    velocitatPossessio: c.velocitatPossessio ?? 3.5,
    duradaOrdre: c.duradaOrdre ?? 10,
    multiplicadorVelocitatOrdre: c.multiplicadorVelocitatOrdre ?? 1.2,
    sacseig: c.sacseig ?? 0.25,
    duradaSacseig: c.duradaSacseig ?? 0.2,
    alturaFX: c.alturaFX ?? 0.6,
  };
}

/** Refredament d'un encanteri: `equilibri.encanteris.<tipus>.refredament` o el de lògica. */
function refredamentDe(ctx, tipus) {
  const eq = ctx.dades.equilibri;
  const deLaFitxa = eq.encanteris?.[tipus]?.refredament;
  if (typeof deLaFitxa === 'number' && deLaFitxa > 0) return deLaFitxa;
  // Es llig en viu: el PROFESSOR pot canviar-ho sense reiniciar el mòdul.
  const deLaLogica = eq.jugabilitat?.encanteris?.refredament?.[tipus];
  return typeof deLaLogica === 'number' && deLaLogica > 0 ? deLaLogica : 0;
}

export class Encanteris {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._possessioId = null;
    this._moviment = null;
    this._rot = null;
    this._iconesPrevies = null;
    this._refredament = {};
  }

  /** Segons que falten per a tornar a llançar un encanteri (0 = llest). */
  refredamentRestant(tipus) {
    const fi = this._refredament[tipus] ?? 0;
    return Math.max(0, fi - this.ctx.estat.temps.sim);
  }

  /** Taula de refredaments per al panell d'Encanteris. */
  refredaments() {
    const taula = {};
    for (const tipus of TIPUS) {
      taula[tipus] = {
        base: refredamentDe(this.ctx, tipus),
        restant: this.refredamentRestant(tipus),
      };
    }
    return taula;
  }

  /** Cost en Por; «Crida un Butoni» és dinàmic segons la població actual. */
  cost(categoria, tipus) {
    if (categoria !== 'encanteri') return { caramels: 0, por: 0 };
    const eq = this.ctx.dades.equilibri;
    const cfg = eq.encanteris?.[tipus] ?? {};
    let por = cfg.por ?? 0;
    if (tipus === ENCANTERI.CRIDA_BUTONI) {
      const b = eq.butonis ?? {};
      const actuals = this.ctx.entitats.perTipus(MONSTRE.BUTONI).length;
      por = (b.costCridaBase ?? por)
        + (b.costCridaIncrement ?? 0) * Math.max(0, actuals - (b.inici ?? 4));
    }
    return { caramels: 0, por };
  }

  desbloquejat(tipus) {
    return (this.ctx.estat.desbloquejat?.encanteris ?? []).includes(tipus);
  }

  /** Heroi actiu (per a la Bufada i el Foc). */
  _esHeroi(e) {
    return e.categoria === CATEGORIA.HEROI && e.bandol === BANDOL.HEROIS
      && e.vida > 0 && !e.enMa && !e.dades?.derrotat
      && !e.dades?.estabornit && !e.dades?.alRaco && !e.dades?.fugint;
  }

  /** Monstre propi que es pot posseir a la casella clicada. */
  _monstreA(x, z) {
    return this.ctx.entitats.mesProxima(x + 0.5, z + 0.5, this.cfg.radiPossessio,
      (e) => e.categoria === CATEGORIA.MONSTRE && e.bandol === BANDOL.MONSTRES
        && e.tipus !== MONSTRE.BUTONI && e.vida > 0 && !e.enMa
        && !e.dades?.estabornit && !e.dades?.vaga && !e.dades?.fugidaPapa && !e.dades?.posseït);
  }

  /** Validació per a la UI i per a `llancar`. */
  potConstruir(categoria, tipus, x, z) {
    const { ctx } = this;
    if (categoria !== 'encanteri' || !TIPUS.includes(tipus)) {
      return { ok: false, motiu: 'ui.no_es_pot_construir' };
    }
    if (!this.desbloquejat(tipus)) return { ok: false, motiu: 'ui.bloquejat' };
    if (this.refredamentRestant(tipus) > 0) return { ok: false, motiu: 'ui.refredament' };
    if (!ctx.mapa.dins(x, z) || !ctx.mapa.revelat(x, z)) {
      return { ok: false, motiu: 'ui.no_es_pot_construir' };
    }
    if (tipus === ENCANTERI.CRIDA_BUTONI) {
      const maxim = ctx.dades.equilibri.butonis?.maxim ?? 20;
      if (ctx.entitats.perTipus(MONSTRE.BUTONI).length >= maxim) {
        return { ok: false, motiu: 'ui.no_es_pot_construir' };
      }
    }
    if (tipus === ENCANTERI.POSSESSIO && !this._monstreA(x, z)) {
      return { ok: false, motiu: 'ui.no_es_pot_construir' };
    }
    const preu = this.cost('encanteri', tipus);
    if (ctx.estat.recursos.por < preu.por) {
      return { ok: false, motiu: 'ui.no_hi_ha_prou_por' };
    }
    return { ok: true, motiu: null };
  }

  /** Llança un encanteri al punt clicat. Torna true si s'ha consumit la Por. */
  llancar(tipus, x, z) {
    const { ctx } = this;
    const validacio = this.potConstruir('encanteri', tipus, x, z);
    if (!validacio.ok) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return false;
    }
    const preu = this.cost('encanteri', tipus);
    if (!ctx.gastar({ por: preu.por }, 'encanteri')) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return false;
    }
    let exit = false;
    switch (tipus) {
      case ENCANTERI.CRIDA_BUTONI: exit = this._crida(x, z); break;
      case ENCANTERI.QUE_VE: exit = this._ordre(x, z); break;
      case ENCANTERI.HERBES: exit = this._herbes(x, z); break;
      case ENCANTERI.BUFADA: exit = this._bufada(x, z); break;
      case ENCANTERI.FOC: exit = this._foc(x, z); break;
      case ENCANTERI.POSSESSIO: exit = this._possessio(x, z); break;
      default: exit = false; break;
    }
    if (!exit) {
      ctx.canviarRecursos({ por: preu.por }, 'encanteri');
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return false;
    }
    const refredament = refredamentDe(ctx, tipus);
    if (refredament > 0) this._refredament[tipus] = ctx.estat.temps.sim + refredament;
    ctx.bus.emit(EV.SO, { nom: 'encanteri', x, z, encanteri: tipus });
    ctx.bus.emit(EV.FX, {
      tipus: 'portal', x: x + 0.5, y: this.cfg.alturaFX, z: z + 0.5,
    });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, {
      intensitat: this.cfg.sacseig, durada: this.cfg.duradaSacseig,
    });
    ctx.log('jugabilitat.encanteris', 'llançat', tipus, x, z);
    return true;
  }

  /** Casella segura per a fer aparéixer un Butoni (Perola si el clic no val). */
  _casellaSegura(x, z) {
    const { mapa } = this.ctx;
    if (mapa.dins(x, z) && mapa.esCaminable(x, z)
      && !mapa.bloquejat(x, z) && mapa.esSolDe(x, z, BANDOL.MONSTRES)) {
      return { x, z };
    }
    const economia = this.ctx.serveis.obtenir('joc.economia');
    const magatzem = economia?.magatzemProper?.({ x, z });
    if (magatzem) return magatzem;
    const p = this.ctx.dades.nivell?.perola ?? { x: 24, z: 24 };
    for (const v of mapa.veins8(p.x, p.z)) {
      if (mapa.esCaminable(v.x, v.z)) return { x: v.x, z: v.z };
    }
    return { x: p.x, z: p.z };
  }

  _crida(x, z) {
    const desti = this._casellaSegura(x, z);
    const butonis = this.ctx.serveis.obtenir('joc.butonis');
    const ent = butonis?.crearButoni(desti.x, desti.z);
    return !!ent;
  }

  _ordre(x, z) {
    const { ctx } = this;
    const ara = ctx.estat.temps.sim;
    const centre = { x: x + 0.5, z: z + 0.5 };
    let n = 0;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.tipus === MONSTRE.BUTONI || m.bandol !== BANDOL.MONSTRES) continue;
      if (m.enMa || m.dades?.estabornit || m.dades?.vaga || m.dades?.posseït) continue;
      if ((ctx.dades.equilibri.monstres?.[m.tipus]?.atac ?? 0) <= 0) continue;
      m.dades.ordreAtac = centre;
      m.dades.ordreAtacFins = ara + this.cfg.duradaOrdre;
      m.dades.estatText = 'estat.lluitant';
      n++;
    }
    ctx.bus.emit(EV.SO, { nom: 'xiulet', x, z });
    ctx.bus.emit(EV.FX, {
      tipus: 'notes_musica', x: x + 0.5, y: this.cfg.alturaFX, z: z + 0.5,
    });
    if (ctx.t.te('mentora.alerta.atac')) {
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.alerta.atac', prioritat: 2 });
    }
    return n > 0;
  }

  _herbes(x, z) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.encanteris?.[ENCANTERI.HERBES] ?? {};
    const combat = ctx.serveis.obtenir('joc.combat');
    const centre = { x: x + 0.5, z: z + 0.5 };
    for (const m of ctx.entitats.aprop(centre.x, centre.z, cfg.radi ?? 0,
      (e) => e.categoria === CATEGORIA.MONSTRE && e.bandol === BANDOL.MONSTRES
        && e.vida > 0 && !e.dades?.estabornit)) {
      combat?.curar(m, cfg.cura ?? 0, null);
    }
    ctx.bus.emit(EV.FX, {
      tipus: 'cura', x: centre.x, y: this.cfg.alturaFX, z: centre.z,
    });
    return true;
  }

  _bufada(x, z) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.encanteris?.[ENCANTERI.BUFADA] ?? {};
    const herois = ctx.serveis.obtenir('joc.herois');
    const especials = ctx.serveis.obtenir('joc.especials');
    const centre = { x: x + 0.5, z: z + 0.5 };
    for (const h of ctx.entitats.aprop(centre.x, centre.z, cfg.radi ?? 0,
      (e) => this._esHeroi(e))) {
      herois?.deixarCarrega(h);
      especials?.porA(h, cfg.durada ?? 0, null);
    }
    ctx.bus.emit(EV.SO, { nom: 'esglai', x, z });
    ctx.bus.emit(EV.FX, {
      tipus: 'boira_aigua', x: centre.x, y: this.cfg.alturaFX, z: centre.z,
    });
    return true;
  }

  _foc(x, z) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.encanteris?.[ENCANTERI.FOC] ?? {};
    const combat = ctx.serveis.obtenir('joc.combat');
    const centre = { x: x + 0.5, z: z + 0.5 };
    for (const h of ctx.entitats.aprop(centre.x, centre.z, cfg.radi ?? 0,
      (e) => this._esHeroi(e))) {
      combat?.ferir(h, cfg.dany ?? 0, null, {
        ignoraFrontal: true, font: ENCANTERI.FOC,
      });
    }
    ctx.bus.emit(EV.SO, { nom: 'foc', x, z });
    ctx.bus.emit(EV.FX, {
      tipus: 'foc', x: centre.x, y: this.cfg.alturaFX, z: centre.z,
    });
    return true;
  }

  /** Comença la Possessió i avisa el MOTOR amb `estat.jugador.possessio`. */
  _possessio(x, z) {
    const { ctx } = this;
    const ent = this._monstreA(x, z);
    if (!ent) return false;
    this.alliberarPossessio();
    this._possessioId = ent.id;
    this._moviment = null;
    this._rot = ent.rot ?? 0;
    this._iconesPrevies = (ent.icones ?? []).slice();
    ent.dades.posseït = true;
    ent.dades.estatText = 'estat.posseint';
    ent.anim = ANIM.REPOS;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.NIVELL)) icones.push(ICONA.NIVELL);
    ctx.estat.jugador.possessio = ent.id;
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    ctx.serveis.obtenir('joc.tasques')?.alliberar(ent);
    ctx.bus.emit(EV.CAMERA_ANAR, { x: ent.x, z: ent.z, suau: true });
    if (ctx.t.te('mentora.recerca.possessio')) {
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.recerca.possessio', prioritat: 1 });
    }
    return true;
  }

  /** Ix de la Possessió (Escape, fi de partida, mort o Por esgotada). */
  alliberarPossessio() {
    const { ctx } = this;
    const id = this._possessioId;
    if (id) {
      const ent = ctx.entitats.get(id);
      if (ent) {
        ent.dades.posseït = false;
        ent.dades.estatText = 'estat.esperant';
        ent.anim = ANIM.REPOS;
        ent.icones = this._iconesPrevies ? this._iconesPrevies.slice() : [];
      }
    }
    this._possessioId = null;
    this._moviment = null;
    this._rot = null;
    this._iconesPrevies = null;
    ctx.estat.jugador.possessio = null;
  }

  /** Estat de la Possessió per a la depuració. */
  estat() {
    const cfg = this.ctx.dades.equilibri.encanteris?.[ENCANTERI.POSSESSIO] ?? {};
    return {
      posseint: this._possessioId,
      porPerSegon: cfg.porPerSegon ?? 0,
      velocitat: this.cfg.velocitatPossessio,
      movent: !!this._moviment,
    };
  }

  /** Mantín la Possessió: consumeix Por i mou la criatura amb els events del MOTOR. */
  tick(dt) {
    const { ctx } = this;
    if (!this._possessioId) return;
    if (ctx.estat.nivell.fase !== FASE.JOC) { this.alliberarPossessio(); return; }
    const ent = ctx.entitats.get(this._possessioId);
    if (!ent || ent.vida <= 0 || ent.dades?.estabornit) {
      this.alliberarPossessio();
      return;
    }
    const cfg = ctx.dades.equilibri.encanteris?.[ENCANTERI.POSSESSIO] ?? {};
    const por = (cfg.porPerSegon ?? 0) * dt;
    if (por > 0 && !ctx.gastar({ por }, 'possessio')) {
      ctx.bus.emit(EV.SO, { nom: 'error', x: ent.x, z: ent.z });
      this.alliberarPossessio();
      return;
    }
    ent.dades.estatText = 'estat.posseint';
    if (this._rot !== null) ent.rot = this._rot;
    if (!this._moviment) { ent.anim = ANIM.REPOS; return; }
    const pas = this.cfg.velocitatPossessio * dt;
    const nx = ent.x + this._moviment.dx * pas;
    const nz = ent.z + this._moviment.dz * pas;
    if (!ctx.mapa.dins(nx, nz) || !ctx.mapa.esCaminable(Math.floor(nx), Math.floor(nz))) {
      ent.anim = ANIM.REPOS;
      return;
    }
    ctx.entitats.moure(ent, nx, nz, false);
    ent.anim = ANIM.CAMINAR;
  }
}

const encanteris = {
  id: 'jugabilitat.encanteris',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Encanteris(ctx);
    ctx.serveis.registrar('joc.encanteris', this.api);
    const { bus } = ctx;
    bus.on(EV_POSSESSIO.MOURE, ({ id, dx, dz, rot }) => {
      if (id !== this.api._possessioId) return;
      this.api._moviment = { dx, dz };
      if (Number.isFinite(rot)) this.api._rot = rot;
    });
    bus.on(EV_POSSESSIO.MIRAR, ({ id, rot }) => {
      if (id === this.api._possessioId && Number.isFinite(rot)) this.api._rot = rot;
    });
    bus.on(EV_POSSESSIO.ATURAR, ({ id }) => {
      if (id === this.api._possessioId) this.api._moviment = null;
    });
    bus.on(EV_POSSESSIO.EIXIR, ({ id }) => {
      if (!id || id === this.api._possessioId) this.api.alliberarPossessio();
    });
    bus.on(EV.ENTITAT_ELIMINADA, ({ id }) => {
      if (id === this.api._possessioId) this.api.alliberarPossessio();
    });
    bus.on(EV.JOC_FI, () => this.api.alliberarPossessio());
    bus.on(EV.JOC_INICI, () => this.api.alliberarPossessio());
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default encanteris;
