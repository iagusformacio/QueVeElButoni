/**
 * El Pou: per on arriben els monstres. Propietari: ELENA (L2).
 *
 * - Quan el Pou és nostre (L1 el colonitza), cada segonsEntreArribades es tria
 *   a l'atzar un tipus que complisca TOTES les condicions d'equilibri.atraccio
 *   (mida de sales, mínim de monstres, hora, i «unic» una sola vegada).
 * - Límit maximMonstres (sense comptar els Butonis, que tenen el seu propi).
 * - Aparixen en una casella caminable vora el Pou: FX portal, SO portal,
 *   CRIATURA_ARRIBA {id, tipus, primera} i la rondalla de la Iaia si existix.
 * - El Moro Mussa arriba amb MUSICA «entrada_mora» i FX «notes_musica»;
 *   l'Home dels Nassos (extra) es comprova a les campanades de les 22:00.
 *
 * Servici «joc.pou»: arribar(tipus), candidats(), esPropi(), comptarMonstres().
 */
import {
  EV, SALA, BANDOL, CATEGORIA, MONSTRE, ANIM, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.pou ?? {};
  return {
    segonsComprovacioExtra: c.segonsComprovacioExtra ?? 5,
    radiEixida: c.radiEixida ?? 2,
  };
}

export class Pou {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._temps = ctx.dades.equilibri.pou?.segonsEntreArribades ?? 25;
    this._arribats = new Set();
    this._unic = new Set();
    this._comprovacioExtra = 0;
  }

  /** El Pou ja és dels monstres? */
  esPropi() {
    const pou = this.ctx.sales.perTipus(SALA.POU)[0];
    return !!pou && pou.propietari === BANDOL.MONSTRES;
  }

  /** Monstres de combat (els Butonis no compten per al Pou). */
  comptarMonstres() {
    return this.ctx.entitats.comptar((e) => e.categoria === CATEGORIA.MONSTRE
      && e.tipus !== MONSTRE.BUTONI && !e.dades?.estabornit);
  }

  /** Es complixen totes les condicions d'atraccio d'un tipus? */
  complix(condicio, tipus) {
    const { ctx } = this;
    if (!condicio || typeof condicio !== 'object') return false;
    if (condicio.sales) {
      for (const [sala, mida] of Object.entries(condicio.sales)) {
        if (ctx.sales.midaTotal(sala, BANDOL.MONSTRES) < mida) return false;
      }
    }
    if (condicio.minimMonstres && this.comptarMonstres() < condicio.minimMonstres) return false;
    if (condicio.desDeLaHora && ctx.estat.temps.hora < condicio.desDeLaHora) return false;
    if (condicio.unic && this._unic.has(tipus)) return false;
    return true;
  }

  /** Tipus que poden arribar ara mateix. */
  candidats() {
    const atraccio = this.ctx.dades.equilibri.atraccio ?? {};
    const res = [];
    for (const [tipus, condicio] of Object.entries(atraccio)) {
      if (tipus.startsWith('_')) continue;
      if (this._permes(tipus) && this.complix(condicio, tipus)) res.push(tipus);
    }
    return res;
  }

  /** Compatibilitat: sense campanya activa el Pou conserva el comportament anterior. */
  _permes(tipus) {
    const campanya = this.ctx.serveis.obtenir('joc.campanya');
    return campanya ? campanya.permetMonstre(tipus) === true : true;
  }

  /** Casella caminable més pròxima al centre del Pou. */
  _llocEixida(pou) {
    const { ctx } = this;
    const { mapa } = ctx;
    const centre = ctx.sales.centre(pou.id) ?? { x: 10.5, z: 24.5 };
    let millor = null, d = Infinity;
    for (const c of pou.caselles) {
      const veins = [c, ...mapa.veins8(c.x, c.z)];
      for (const v of veins) {
        if (!mapa.esCaminable(v.x, v.z) || !mapa.revelat(v.x, v.z)) continue;
        const dd = (v.x + 0.5 - centre.x) ** 2 + (v.z + 0.5 - centre.z) ** 2;
        if (dd < d) { d = dd; millor = { x: v.x, z: v.z }; }
      }
    }
    return millor;
  }

  /** B16: un cabdill declarat pel nivell entra pel portal, però mai és candidat del Pou. */
  arribarCabdill(tipus) {
    const { ctx } = this;
    if (ctx.dades.nivell?.cabdill_pendent !== tipus || this._cabdillArribat) return null;
    const st = ctx.dades.equilibri.monstres?.[tipus];
    if (!st) return null;
    const pou = ctx.sales.perTipus(SALA.POU, BANDOL.MONSTRES)[0] ?? ctx.sales.perTipus(SALA.POU)[0];
    const lloc = pou ? this._llocEixida(pou) : null;
    const p = lloc ?? ctx.dades.nivell?.perola ?? { x: 16, z: 17 };
    const ent = ctx.entitats.crear(tipus, {
      x: p.x + 0.5, z: p.z + 0.5, vida: st.vida, vidaMax: st.vida,
      nivell: 1, anim: ANIM.REPOS, variant: ctx.atzar.enter(0, 2), escala: 1,
    });
    if (!ent) return null;
    this._cabdillArribat = true;
    ctx.serveis.obtenir('joc.necessitats')?.inicialitzar(ent);
    this._eixirFxSo(ent, p.x, p.z);
    ctx.bus.emit(EV.CRIATURA_ARRIBA, { id: ent.id, tipus, primera: true });
    ctx.bus.emit(EV.MUSICA, { pista: 'entrada_mora' });
    ctx.bus.emit(EV.FX, { tipus: 'notes_musica', x: ent.x, y: 1, z: ent.z });
    return ent;
  }

  /** Fa eixir un monstre del Pou. Torna l'entitat o null. */
  arribar(tipus, forcar = false) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const st = eq.monstres?.[tipus];
    if (!st || !this._permes(tipus) || !this.esPropi()) return null;
    if (!forcar && this.comptarMonstres() >= (eq.pou?.maximMonstres ?? 20)) return null;
    const pou = ctx.sales.perTipus(SALA.POU, BANDOL.MONSTRES)[0]
      ?? ctx.sales.perTipus(SALA.POU)[0];
    const lloc = pou ? this._llocEixida(pou) : null;
    const perola = ctx.dades.nivell?.perola ?? { x: 24, z: 24 };
    const x = lloc?.x ?? perola.x;
    const z = lloc?.z ?? perola.z;
    const ent = ctx.entitats.crear(tipus, {
      x: x + 0.5, z: z + 0.5,
      vida: st.vida, vidaMax: st.vida, nivell: 1,
      anim: ANIM.REPOS, variant: ctx.atzar.enter(0, 2),
      escala: 1,
    });
    ctx.serveis.obtenir('joc.necessitats')?.inicialitzar(ent);
    const condicio = eq.atraccio?.[tipus] ?? {};
    if (condicio.unic) this._unic.add(tipus);
    const primera = !this._arribats.has(tipus);
    this._arribats.add(tipus);
    this._eixirFxSo(ent, x, z);
    ctx.bus.emit(EV.CRIATURA_ARRIBA, { id: ent.id, tipus, primera });
    const clau = `mentora.arriba.${tipus}`;
    if (primera && ctx.t.te(clau)) ctx.bus.emit(EV.MENTORA, { clau, prioritat: 2 });
    if (tipus === MONSTRE.MORO_MUSSA) {
      ctx.bus.emit(EV.MUSICA, { pista: 'entrada_mora' });
      ctx.bus.emit(EV.FX, { tipus: 'notes_musica', x: ent.x, y: 1, z: ent.z });
    }
    ctx.log('jugabilitat.pou', 'arriba', tipus, ent.id);
    return ent;
  }

  /** E24: SO i FX del portal al mateix tick; un listener que peta no silencia l'altre. */
  _eixirFxSo(ent, x, z) {
    const { ctx } = this;
    try {
      ctx.bus.emit(EV.FX, { tipus: 'portal', x: ent.x, y: 0.4, z: ent.z });
    } catch (err) {
      ctx.log?.('jugabilitat.pou', err?.message ?? err);
    }
    try {
      ctx.bus.emit(EV.SO, { nom: 'portal', x, z });
    } catch (err) {
      ctx.log?.('jugabilitat.pou', err?.message ?? err);
    }
  }

  /** Comprova l'Home dels Nassos (extra: 8 monstres a partir de les 22:00). */
  _comprovarExtra() {
    const { ctx } = this;
    const condicio = ctx.dades.equilibri.atraccio?.home_dels_nassos;
    if (!condicio || this._unic.has(MONSTRE.HOME_DELS_NASSOS)) return;
    if (!this.esPropi() || !this.complix(condicio, MONSTRE.HOME_DELS_NASSOS)) return;
    this.arribar(MONSTRE.HOME_DELS_NASSOS, true);
  }

  tick(dt) {
    const { ctx } = this;
    if (!this.esPropi()) return;
    this._comprovacioExtra -= dt;
    if (this._comprovacioExtra <= 0) {
      this._comprovacioExtra = this.cfg.segonsComprovacioExtra;
      this._comprovarExtra();
    }
    this._temps -= dt;
    if (this._temps > 0) return;
    this._temps = ctx.dades.equilibri.pou?.segonsEntreArribades ?? 25;
    const candidats = this.candidats();
    if (!candidats.length) return;
    if (this.comptarMonstres() >= (ctx.dades.equilibri.pou?.maximMonstres ?? 20)) {
      // Evita bloqueig en campanya (Castelló/Vila-real): si el límit de monstres ja és ple
      // amb combatents bàsics abans de bastir Rondalles/Taller, deixem entrar un primer
      // especialista indispensable (Bruixa o Dimoni Xicotet) quan encara no n'hi ha cap.
      const especialistes = [MONSTRE.BRUIXA, MONSTRE.DIMONI].filter((tipus) =>
        candidats.includes(tipus)
        && !ctx.entitats.perTipus(tipus).some((e) => !e.dades?.estabornit));
      if (especialistes.length) this.arribar(especialistes[0], true);
      return;
    }
    this.arribar(ctx.atzar.triar(candidats));
  }
}

const pou = {
  id: 'jugabilitat.pou',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Pou(ctx);
    ctx.serveis.registrar('joc.pou', this.api);
    // Quan es colonitza el Pou, la primera criatura no ha d'esperar 25 s.
    ctx.bus.on(EV.SALA_CANVIADA, ({ tipus }) => {
      if (tipus === SALA.POU && this.api.esPropi()) this.api._temps = Math.min(this.api._temps, 2);
    });
    ctx.bus.on(EV.JOC_HORA_EN_PUNT, ({ hora }) => {
      if (hora >= 22) this.api._comprovarExtra();
    });
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default pou;
