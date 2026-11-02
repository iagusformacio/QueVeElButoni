/**
 * Experiència, nivells i el Trinquet. Propietari: ELENA (L2).
 *
 * - Cada monstre acumula XP al Trinquet (trinquetXpPerSegon) mentre hi ha
 *   caramels per a pagar trinquetCostPerSegon; L3 (combat) cridarà «afegir»
 *   amb els punts de combat (combatXpPerDany).
 * - Els nivells 1..10 segueixen experiencia.nivells. En pujar: ENTITAT_NIVELL,
 *   FX i SO «nivell», icona NIVELL i una mica de cura.
 * - bonus(ent) = 1 + bonusPerNivell × (nivell − 1) és el multiplicador que
 *   L3 ha d'aplicar a atac i resistència.
 *
 * Servici «joc.experiencia»: afegir, bonus, xpSeguent, nivellDe.
 */
import { EV, CATEGORIA, MONSTRE, ANIM, ICONA, VERSIO_CONTRACTE } from '../nucli/contracte.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.experiencia ?? {};
  return {
    curaPerNivell: c.curaPerNivell ?? 0.15,
    segonsIconaNivell: c.segonsIconaNivell ?? 4,
  };
}

export class Experiencia {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
  }

  get _nivells() {
    return this.ctx.dades.equilibri.experiencia?.nivells ?? [0, 100, 250, 450, 700, 1000];
  }

  /** XP necessària per al nivell següent (0 si ja és el màxim). */
  xpSeguent(ent) {
    const taula = this._nivells;
    const nivell = ent.nivell ?? 1;
    if (nivell >= taula.length) return 0;
    return taula[nivell] ?? 0;
  }

  /** Multiplicador d'estadístiques per nivell. */
  bonus(ent) {
    const b = this.ctx.dades.equilibri.experiencia?.bonusPerNivell ?? 0.12;
    return 1 + b * ((ent.nivell ?? 1) - 1);
  }

  /** Nivell actual (1 si encara no n'ha pujat). E26: infoEntitat ja el llig. */
  nivellDe(ent) {
    return ent?.nivell ?? 1;
  }

  /** Afegeix punts d'experiència i puja tants nivells com calga. */
  afegir(ent, punts) {
    if (!ent || !ent.dades || punts <= 0 || ent.dades.estabornit) return ent?.nivell ?? 0;
    ent.dades.xp = (ent.dades.xp ?? 0) + punts;
    const taula = this._nivells;
    let guarda = 0;
    while ((ent.nivell ?? 1) < taula.length
      && ent.dades.xp >= (taula[ent.nivell] ?? Infinity)
      && guarda++ < taula.length) {
      this._pujar(ent);
    }
    return ent.nivell;
  }

  /** Puja un nivell amb efectes i esdeveniments. */
  _pujar(ent) {
    const { ctx } = this;
    ent.nivell = (ent.nivell ?? 1) + 1;
    ent.vida = Math.min(ent.vidaMax, ent.vida + ent.vidaMax * this.cfg.curaPerNivell);
    ent.dades.nivellFins = ctx.estat.temps.sim + this.cfg.segonsIconaNivell;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.NIVELL)) icones.push(ICONA.NIVELL);
    ctx.bus.emit(EV.ENTITAT_NIVELL, { id: ent.id, nivell: ent.nivell });
    ctx.bus.emit(EV.FX, { tipus: 'nivell', x: ent.x, y: 0.6, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'nivell', x: ent.x, z: ent.z });
    if (ent.anim === ANIM.REPOS) ent.anim = ANIM.CELEBRAR;
    ctx.log('jugabilitat.experiencia', ent.tipus, 'nivell', ent.nivell);
  }

  /** Un tick: XP del Trinquet i neteja de la icona de nivell. */
  tick(dt) {
    const { ctx } = this;
    const e = ctx.dades.equilibri.experiencia ?? {};
    const ara = ctx.estat.temps.sim;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.tipus === MONSTRE.BUTONI || m.dades?.estabornit || m.enMa) continue;
      if (m.dades.nivellFins && ara > m.dades.nivellFins) {
        m.dades.nivellFins = 0;
        m.icones = (m.icones ?? []).filter((i) => i !== ICONA.NIVELL);
      }
      if (m.dades.entrenant) {
        const cost = (e.trinquetCostPerSegon ?? 1) * dt;
        if (!ctx.gastar({ caramels: cost }, 'trinquet')) {
          m.dades.entrenant = false;
          m.dades.estatText = 'estat.passejant';
          m.anim = ANIM.REPOS;
        } else {
          this.afegir(m, (e.trinquetXpPerSegon ?? 2) * dt);
        }
        continue;
      }
      // E26: el treball (cavar, forn, taller…) també puja xp. Combat ja crida afegir().
      const treballa = m.anim === ANIM.TREBALLAR || m.anim === ANIM.CAVAR
        || m.dades.estatText === 'estat.treballant';
      if (treballa) this.afegir(m, (e.treballXpPerSegon ?? e.trinquetXpPerSegon ?? 2) * dt * 0.5);
    }
  }
}

const experiencia = {
  id: 'jugabilitat.experiencia',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Experiencia(ctx);
    ctx.serveis.registrar('joc.experiencia', this.api);
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default experiencia;
