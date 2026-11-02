/**
 * Racó de Càstig: ningú mor, els xiquets es reformen. Propietari: ELENA (L3).
 *
 * - L'L1 ja fa el transport: `tasques.refrescar` crea una tasca RESCATAR per a
 *   qualsevol entitat amb `dades.estabornit`, `_destiRescat` envia els herois
 *   al RACO i `feines.executarTransport` crida `joc.raco.ingressar(ent)`.
 * - Ací es compta la capacitat (`sales.raco.capacitatPerCasella × caselles`),
 *   es manté el presoner `ANIM.ESTABORNIT` i, passats `segonsReformar`:
 *     · un xiquet → es torna un DIMONI_XICOTET (monstre teu, `xiquetsReformats++`);
 *     · un adult  → fuig per sempre i dóna `porPerAdultFugit` de Por.
 * - Si el Racó es ven o es destruïx, els presoners s'alliberen i fugen.
 *
 * Servici «joc.raco»: teLloc, capacitat, presoners, ingressar, desbloquejar,
 * alliberarTots.
 */
import {
  EV, SALA, BANDOL, CATEGORIA, HEROI, MONSTRE, ANIM, ICONA,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.raco ?? {};
  return {
    vidaEnReformar: c.vidaEnReformar ?? 0.5,
    segonsReformar: ctx.dades.equilibri?.sales?.raco?.segonsReformar ?? 60,
    segonsFugida: c.segonsFugida ?? 30,
  };
}

const XIQUETS = [HEROI.FANTASMA, HEROI.CARABASSA, HEROI.BRUIXETA];
/** Nombre finit; si no, el fallback. Evita NaN a temps/vida. */
const n = (v, fb = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fb;
};

export class Raco {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._primeraReforma = true;
  }

  /** Sales actives del Racó (via `joc.sales_logica` si està registrat). */
  _sales() {
    const logica = this.ctx.serveis.obtenir('joc.sales_logica');
    if (logica?.actives) return logica.actives(SALA.RACO);
    return this.ctx.sales.perTipus(SALA.RACO, BANDOL.MONSTRES)
      .filter((s) => s.caselles.length >= (this.ctx.dades.equilibri.sales?.raco?.midaMinima ?? 9));
  }

  /** Places totals del Racó. */
  capacitat() {
    const per = this.ctx.dades.equilibri.sales?.raco?.capacitatPerCasella ?? 1;
    return this._sales().reduce((n, s) => n + s.caselles.length * per, 0);
  }

  /** Herois que estan ara mateix al Racó esperant la reforma. */
  presoners() {
    return this.ctx.entitats.perCategoria(CATEGORIA.HEROI)
      .filter((e) => e.dades?.alRaco && !e.dades?.alliberat);
  }

  /** Hi ha lloc per a un invasor estabornit? */
  teLloc() {
    return this.capacitat() > 0 && this.presoners().length < this.capacitat();
  }

  /** Desbloqueja el Racó a la interfície (fita de l'L3 o recerca de l'L4). */
  desbloquejar() {
    const llista = this.ctx.estat.desbloquejat?.sales;
    if (Array.isArray(llista) && !llista.includes(SALA.RACO)) llista.push(SALA.RACO);
    this.ctx.estat.flags['jugabilitat.racoDesbloquejat'] = true;
  }

  /** Un Butoni acaba de deixar un invasor estabornit al Racó. */
  ingressar(ent) {
    if (!ent || ent.categoria !== CATEGORIA.HEROI) return false;
    const { ctx } = this;
    const d = ent.dades ?? (ent.dades = {});
    if (d.alRaco && !d.alliberat) return true;
    if (!this.teLloc()) {
      // El Racó s'ha omplert o s'ha venut mentre el Butoni el portava:
      // no deixem l'estabornit abandonat al mig del mapa.
      d.rescatat = false;
      d.estabornit = false;
      d.fugint = true;
      d.fugintFins = n(ctx.estat?.temps?.segons) + n(this.cfg.segonsFugida, 30);
      ent.anim = ANIM.FUGIR;
      return false;
    }
    d.alRaco = true;
    d.alliberat = false;
    d.estabornit = true;
    // `rescatat = true` (ho posa feines.js) evita que el tauler torne a crear
    // una tasca de rescat per a un presoner que ja és a dins.
    d.rescatat = true;
    d.portatPer = null;
    d.reformatFins = n(ctx.estat?.temps?.segons) + n(this.cfg.segonsReformar, 60);
    d.estatText = 'estat.estabornit';
    ent.anim = ANIM.ESTABORNIT;
    ent.icones = [ICONA.ATORDIT];
    ctx.bus.emit(EV.SO, { nom: 'deixar', x: n(ent.x), z: n(ent.z) });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: n(ent.x), y: 0.3, z: n(ent.z) });
    ctx.log?.('jugabilitat.raco', 'ingressa', ent.tipus, ent.id);
    return true;
  }

  /** Transforma un xiquet en un Dimoni Xicotet (monstre del bàndol propi). */
  _reformar(ent) {
    const { ctx } = this;
    const st = ctx.dades.equilibri.monstres?.[MONSTRE.DIMONI] ?? {};
    const { x, z, rot } = ent;
    ctx.entitats.eliminar(ent.id);
    const dimoni = ctx.entitats.crear(MONSTRE.DIMONI, {
      x, z, rot,
      vida: st.vida ?? 90, vidaMax: st.vida ?? 90,
      bandol: BANDOL.MONSTRES,
      anim: ANIM.CELEBRAR,
      icones: [ICONA.NIVELL],
      dades: { humor: ctx.dades.equilibri.necessitats?.humorInicial ?? 70 },
    });
    ctx.serveis.obtenir('joc.necessitats')?.inicialitzar(dimoni);
    dimoni.vida = Math.max(1, dimoni.vidaMax * this.cfg.vidaEnReformar);
    ctx.estat.estadistiques.xiquetsReformats++;
    ctx.bus.emit(EV.CRIATURA_ARRIBA, {
      id: dimoni.id, tipus: dimoni.tipus, primera: this._primeraReforma,
    });
    this._primeraReforma = false;
    ctx.bus.emit(EV.MENTORA, { clau: 'mentora.reformat', prioritat: 2 });
    ctx.bus.emit(EV.FX, { tipus: 'confeti', x, y: 0.8, z });
    ctx.bus.emit(EV.SO, { nom: 'nivell', x, z });
    ctx.log('jugabilitat.raco', 'reformat', dimoni.id);
    return dimoni;
  }

  /** Un adult se'n va per sempre i dóna Por. */
  _fugirAdult(ent) {
    const { ctx } = this;
    const { x, z } = ent;
    ctx.entitats.eliminar(ent.id);
    ctx.canviarRecursos({
      por: ctx.dades.equilibri.recursos?.porPerAdultFugit ?? 100,
    }, 'por_adult');
    ctx.bus.emit(EV.FX, { tipus: 'fum', x, y: 0.4, z });
    ctx.bus.emit(EV.SO, { nom: 'heroi_fuig', x, z });
  }

  /** Si el Racó desapareix, els presoners fugen cap a la porta. */
  alliberarTots() {
    const { ctx } = this;
    let alliberats = 0;
    for (const ent of this.presoners()) {
      const d = ent.dades ?? (ent.dades = {});
      d.alliberat = true;
      d.alRaco = false;
      d.estabornit = false;
      d.rescatat = false;
      d.fugint = true;
      d.fugintFins = n(ctx.estat?.temps?.segons) + n(this.cfg.segonsFugida, 30);
      ent.anim = ANIM.FUGIR;
      ent.icones = [ICONA.ESPANTAT];
      alliberats++;
    }
    return alliberats;
  }

  tick() {
    try {
      const { ctx } = this;
      const ara = n(ctx.estat?.temps?.segons);
      if (!this._sales().length && this.presoners().length) this.alliberarTots();
      for (const ent of this.presoners()) {
        if (ara < n(ent.dades?.reformatFins)) continue;
        ent.dades.alliberat = true;
        ent.dades.alRaco = false;
        const potReformar = ctx.dades.equilibri.invasors?.xiquetsPodenSerReformats ?? true;
        if (potReformar && XIQUETS.includes(ent.tipus)) this._reformar(ent);
        else this._fugirAdult(ent);
      }
    } catch (err) {
      this.ctx.log?.('jugabilitat.raco', 'tick', err?.message ?? err);
    }
  }
}

const raco = {
  id: 'jugabilitat.raco',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Raco(ctx);
    ctx.serveis.registrar('joc.raco', this.api);
    ctx.bus.on(EV.SALA_ELIMINADA, ({ tipus }) => {
      if (tipus === SALA.RACO) this.api.alliberarTots();
    });
  },

  tick() {
    this.api.tick();
  },
};

export default raco;
