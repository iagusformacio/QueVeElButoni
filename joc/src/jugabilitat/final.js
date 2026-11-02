/**
 * Final de la nit (L4). Propietari: ELENA.
 *
 * És l'únic lloc que decideix la victòria i la derrota a partir de L4.
 * `combat.js` delega ací la Perola buida i `onades.js` delega ací la caiguda
 * de la Fallera; mentre no existisca `joc.final`, L3 conserva el seu final de
 * reserva. `ctx.acabar()` ja és idempotent, així que només pot haver-hi un
 * `JOC_FI`.
 *
 * - Segons el GDD v1.0.1 i l'addendum del PROFESSOR, la victòria és
 *   **immediata** en estabornir la Fallera amb la Perola dempeus; la nit pot
 *   continuar més enllà de les 00:00 fins que caiga ella o la Perola. El
 *   comportament antic de F.10 (esperar les campanades) es conserva com a opció
 *   `jugabilitat.final.esperarMitjanit = true` o amb la bandera
 *   `flags['jugabilitat.final.esperarMitjanit'] = true`.
 * - A les 00:00 sona la campana i, si la Fallera encara és dreta, CONTINGUT
 *   rep `mentora.mitjanit.continua` des d'`onades.js`. El joc NO acaba per
 *   l'hora.
 * - La nota en bunyols reutilitza `joc.onades.bunyols()` (equilibri.puntuacio)
 *   i afig el bonus opcional del Drac, sense passar de 3.
 * - Victòria: la cinemàtica per defecte és `crema`; la música és `crema` al Micalet
 *   i `festa` fora d'allí, llevat que el nivell trie una pista pròpia (p. ex. Morella:
 *   `calma`). També emet `SO victoria`, `FX confeti` i `MENTORA mentora.victoria.<n>`.
 * - Derrota: `CINEMATICA 'derrota'`, `MUSICA {pista: null}` (v1.0.1),
 *   `SO derrota`, `FX fum`, `MENTORA mentora.derrota`. La Perola buida sempre perd;
 *   a més, `jugabilitat.final.derrotaAmbPorZero = true` fa perdre si la Por es
 *   queda a 0 durant `segonsPorZero` (la regla que demanava la fitxa E5; per
 *   defecte està apagada perquè el balanç de L5 no la necessita).
 *
 * Servici «joc.final»: victoria, derrota, bunyols, registrarDrac, estat.
 */
import {
  EV, FASE, HORA_MITJANIT, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Configuració del final; totes les xifres poden ajustar-se a L5. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.final ?? {};
  return {
    esperarMitjanit: c.esperarMitjanit ?? false,
    bonusDrac: c.bonusDrac ?? 0,
    minimBunyols: c.minimBunyols ?? 1,
    maximBunyols: c.maximBunyols ?? 3,
    sacseig: c.sacseig ?? 0.8,
    duradaSacseig: c.duradaSacseig ?? 1.5,
    alturaFX: c.alturaFX ?? 1,
    porDrac: c.porDrac ?? 0,
    derrotaAmbPorZero: c.derrotaAmbPorZero ?? false,
    segonsPorZero: c.segonsPorZero ?? 10,
  };
}

export class Final {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._acabat = false;
    this._resultat = null;
    this._bunyols = 0;
    this._falleraNotificada = false;
    this._pendentVictoria = false;
    this._mitjanitAvisada = false;
    this._porZero = 0;
  }

  /** Nota final de l'L3 amb el bonus opcional del Drac. */
  bunyols() {
    const onades = this.ctx.serveis.obtenir('joc.onades');
    let n = onades?.bunyols?.() ?? this.cfg.minimBunyols;
    if (this.ctx.estat.estadistiques.dracDespert) n += this.cfg.bonusDrac;
    return Math.max(this.cfg.minimBunyols,
      Math.min(this.cfg.maximBunyols, Math.round(n)));
  }

  /** El PROFESSOR pot canviar el criteri sense tocar el codi. */
  _esperar() {
    const bandera = this.ctx.estat.flags['jugabilitat.final.esperarMitjanit'];
    return typeof bandera === 'boolean' ? bandera : this.cfg.esperarMitjanit;
  }

  /**
   * Victòria. Si F.10 està activat i encara no és mitjanit, es queda pendent.
   * @param {string} motiu
   * @param {{forcar?:boolean}} [opcions]
   */
  victoria(motiu = 'fallera', opcions = {}) {
    const { ctx } = this;
    if (this._acabat || ctx.estat.nivell.fase !== FASE.JOC) return false;
    if (!ctx.estat.flags['jugabilitat.falleraDerrotada'] && !opcions.forcar) return false;
    if (this._esperar() && ctx.estat.temps.hora < HORA_MITJANIT && !opcions.forcar) {
      this._pendentVictoria = true;
      this._avisarPendent();
      return false;
    }
    return this._tancar('victoria', motiu);
  }

  /** Derrota (la crida `combat._derrotaPerola`). */
  derrota(motiu = 'perola') {
    const { ctx } = this;
    if (this._acabat || ctx.estat.nivell.fase !== FASE.JOC) return false;
    return this._tancar('derrota', motiu);
  }

  /** Missatge quan la Fallera ha caigut però encara cal aguantar fins a les 12. */
  _avisarPendent() {
    const { ctx } = this;
    if (ctx.estat.flags['jugabilitat.final.pendentAvisat']) return;
    ctx.estat.flags['jugabilitat.final.pendentAvisat'] = true;
    ctx.bus.emit(EV.SO, { nom: 'campana' });
    ctx.bus.emit(EV.FX, Object.assign({ tipus: 'confeti' }, this._centre()));
    if (ctx.t.te('mentora.mitjanit')) {
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.mitjanit', prioritat: 2 });
    }
  }

  _centre() {
    const p = this.ctx.dades.nivell?.perola ?? { x: 24, z: 24 };
    return { x: (p.x ?? 24) + 0.5, y: this.cfg.alturaFX, z: (p.z ?? 24) + 0.5 };
  }

  /** Allibera la Possessió abans d'acabar (si L4 l'ha deixat activa). */
  _alliberarPossessio() {
    const { ctx } = this;
    const id = ctx.estat.jugador.possessio;
    const encanteris = ctx.serveis.obtenir('joc.encanteris');
    if (encanteris?.alliberarPossessio) {
      encanteris.alliberarPossessio();
    } else {
      const ent = id ? ctx.entitats.get(id) : null;
      if (ent) {
        ent.dades.posseït = false;
        ent.dades.estatText = 'estat.esperant';
      }
      ctx.estat.jugador.possessio = null;
    }
  }

  /** Emet la presentació i crida `ctx.acabar` una sola vegada. */
  _tancar(resultat, motiu) {
    const { ctx } = this;
    this._acabat = true;
    this._resultat = resultat;
    this._bunyols = resultat === 'victoria' ? this.bunyols() : 0;
    this._pendentVictoria = false;
    this._alliberarPossessio();
    ctx.estat.flags['jugabilitat.resultatFinal'] = resultat;
    ctx.estat.flags['jugabilitat.final.bunyols'] = this._bunyols;
    const centre = this._centre();
    /* M-05 + nota musical 21:38 · el nivell pot triar una pista pròpia (Morella
       conserva `calma`). Si no la tria, fora del Micalet sona `festa`; al Micalet
       es manté `crema`. La cinemàtica continua sent una decisió separada. */
    const fin = (ctx.dades?.nivell?.final ?? {});
    const cineVictoria = fin.cinematica === null ? null
      : (typeof fin.cinematica === 'string' ? fin.cinematica : 'crema');
    const nomCine = resultat === 'victoria' ? cineVictoria : 'derrota';
    if (nomCine) ctx.bus.emit(EV.CINEMATICA, { nom: nomCine });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, {
      intensitat: this.cfg.sacseig, durada: this.cfg.duradaSacseig,
    });
    if (resultat === 'victoria') {
      ctx.bus.emit(EV.SO, { nom: 'victoria' });
      const idNivell = ctx.dades?.nivell?.id ?? ctx.estat?.nivell?.id;
      const pistaDefecte = idNivell === 'nivell1' ? 'crema' : 'festa';
      const pistaVictoria = typeof fin.pista === 'string'
        ? (fin.pista === 'crema' && idNivell !== 'nivell1' ? 'festa' : fin.pista)
        : pistaDefecte;
      ctx.bus.emit(EV.MUSICA, { pista: pistaVictoria });
      ctx.bus.emit(EV.FX, Object.assign({ tipus: 'confeti' }, centre));
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.victoria', prioritat: 3 });
      const nota = `mentora.victoria.${this._bunyols}`;
      if (ctx.t.te(nota)) ctx.bus.emit(EV.MENTORA, { clau: nota, prioritat: 3 });
    } else {
      ctx.bus.emit(EV.SO, { nom: 'derrota' });
      ctx.bus.emit(EV.MUSICA, { pista: null });
      ctx.bus.emit(EV.FX, Object.assign({ tipus: 'fum' }, centre));
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.derrota', prioritat: 3 });
    }
    ctx.acabar(resultat, { motiu, bunyols: this._bunyols });
    ctx.log('jugabilitat.final', resultat, motiu, this._bunyols);
    return true;
  }

  /** El Drac ja l'ha despertat `ordres.js`; ací es registra i dona Por extra. */
  registrarDrac(ent = null) {
    const { ctx } = this;
    if (ctx.estat.estadistiques.dracDespert) return false;
    ctx.estat.estadistiques.dracDespert = true;
    ctx.estat.flags['jugabilitat.dracDespert'] = true;
    if (this.cfg.porDrac > 0) {
      ctx.canviarRecursos({ por: this.cfg.porDrac }, 'drac');
    }
    ctx.log('jugabilitat.final', 'drac despert', ent?.id ?? 'sense entitat');
    return true;
  }

  /** Estat per a `joc.depuracio()` i per a les proves. */
  estat() {
    return {
      acabat: this._acabat,
      resultat: this._resultat,
      bunyols: this._bunyols,
      pendentVictoria: this._pendentVictoria,
      falleraDerrotada: !!this.ctx.estat.flags['jugabilitat.falleraDerrotada'],
      esperarMitjanit: this._esperar(),
      hora: this.ctx.estat.temps.hora,
      dracDespert: !!this.ctx.estat.estadistiques.dracDespert,
    };
  }

  /** A les 00:00 sona la campana; si la victòria era pendent, s'executa. */
  _minut() {
    const { ctx } = this;
    if (this._acabat || ctx.estat.nivell.fase !== FASE.JOC) return;
    if (ctx.estat.temps.hora < HORA_MITJANIT) return;
    if (!this._mitjanitAvisada) {
      this._mitjanitAvisada = true;
      ctx.estat.flags['jugabilitat.mitjanit'] = true;
      ctx.bus.emit(EV.SO, { nom: 'campana' });
      ctx.bus.emit(EV.FX, Object.assign({ tipus: 'notes_musica' }, this._centre()));
    }
    if (this._pendentVictoria) this.victoria('fallera', { forcar: true });
  }

  /** Detecta la caiguda de la Fallera i, si està activada, la Por esgotada. */
  tick(dt = 0) {
    const { ctx } = this;
    if (this._acabat || ctx.estat.nivell.fase !== FASE.JOC) return;
    if (!this._falleraNotificada && ctx.estat.flags['jugabilitat.falleraDerrotada']) {
      this._falleraNotificada = true;
      this.victoria('fallera');
      return;
    }
    // Regla opcional (F.12/E5): si la Por es queda a 0 massa estona, el cau es rendix.
    // Es llig en viu perquè el PROFESSOR la puga encendre sense reiniciar.
    const cfg = ctx.dades.equilibri?.jugabilitat?.final ?? {};
    if (!(cfg.derrotaAmbPorZero ?? this.cfg.derrotaAmbPorZero)) return;
    if ((ctx.estat.recursos.por ?? 1) > 0) { this._porZero = 0; return; }
    this._porZero += dt;
    if (this._porZero >= (cfg.segonsPorZero ?? this.cfg.segonsPorZero)) this.derrota('por');
  }

  /** Reinici per a una nova partida. */
  reiniciar() {
    this._acabat = false;
    this._resultat = null;
    this._bunyols = 0;
    this._falleraNotificada = false;
    this._pendentVictoria = false;
    this._mitjanitAvisada = false;
    this._porZero = 0;
  }
}

const final = {
  id: 'jugabilitat.final',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Final(ctx);
    ctx.serveis.registrar('joc.final', this.api);
    ctx.bus.on(EV.JOC_MINUT, () => this.api._minut());
    ctx.bus.on(EV.JOC_INICI, () => this.api.reiniciar());
    ctx.bus.on(EV.JOC_FI, (d) => {
      this.api._acabat = true;
      this.api._resultat = d.resultat ?? this.api._resultat;
      this.api._bunyols = d.bunyols ?? this.api._bunyols;
      this.api._alliberarPossessio();
    });
    ctx.bus.on(EV.ENTITAT_ELIMINADA, ({ id }) => {
      if (id && id === ctx.estat.jugador.possessio) this.api._alliberarPossessio();
    });
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default final;
