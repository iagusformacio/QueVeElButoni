/**
 * Economia del cau: capacitat de caramels, pagaments, generació de Por, magatzem i sou.
 * Propietari: ELENA (L1) · Ampliació E9 (CAIXA): potPagar() i gastar().
 * No toca el DOM ni Three.js; funciona en Node i amb stubs.
 *
 * - caramelsMax = capacitatPerola + capacitatSacPerCasella × caselles de Sac.
 * - Por per segon = Perola + caselles colonitzades × porPerSegonPerCasellaColonitzada.
 * - «Dia de paga» a cada JOC_HORA_EN_PUNT: cada monstre cobra el seu sou.
 * - Servei «joc.economia»: potPagar(), gastar(), dipositar(), espai(),
 *   capacitat(), recalcular(), invalidarCapacitat(), magatzemProper(),
 *   diaDePaga(), porPerSegon(), casellesColonitzades().
 */
import {
  EV, SALA, BANDOL, TERRENY, MONSTRE, CATEGORIA, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/**
 * Emet una alerta i la recorda per a la tecla Espai (la fa servir tota la peça).
 * @param {object} ctx context compartit del nucli
 * @param {string} tipus identificador d'alerta del contracte
 * @param {number} [x=0] casella X de referència
 * @param {number} [z=0] casella Z de referència
 */
export function emetreAlerta(ctx, tipus, x, z) {
  const dades = { tipus, x: x ?? 0, z: z ?? 0 };
  if (ctx?.estat?.jugador) ctx.estat.jugador.ultimaAlerta = dades;
  ctx?.bus?.emit(ctx.C?.EV?.ALERTA ?? EV.ALERTA, dades);
}

/** Configuració d'economia amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx?.dades?.equilibri?.jugabilitat?.economia ?? {};
  return {
    segonsRefrescColonitzades: c.segonsRefrescColonitzades ?? 1,
    segonsEntreAlertesSacPle: c.segonsEntreAlertesSacPle ?? 12,
  };
}

/**
 * Normalitza un objecte de cost `{ caramels, por }` (o un número de caramels).
 * Els imports negatius es claven a 0; `NaN` o `Infinity` es conserven perquè
 * `potPagar` els rebutge amb `false`.
 * @param {object|number|null|undefined} cost
 * @returns {{ caramels: number, por: number }}
 */
function normalitzarCost(cost) {
  if (typeof cost === 'number') {
    return { caramels: cost < 0 ? 0 : cost, por: 0 };
  }
  if (!cost || typeof cost !== 'object') {
    return { caramels: 0, por: 0 };
  }
  const caramels = cost.caramels === undefined || cost.caramels === null ? 0 : Number(cost.caramels);
  const por = cost.por === undefined || cost.por === null ? 0 : Number(cost.por);
  return {
    caramels: caramels < 0 ? 0 : caramels,
    por: por < 0 ? 0 : por,
  };
}

/** Converteix una entitat o casella en coordenades del món (centre si és casella entera). */
function puntMon(punt) {
  if (!punt || typeof punt !== 'object') return { x: 0.5, z: 0.5 };
  const x = Number(punt.x ?? 0);
  const z = Number(punt.z ?? 0);
  if ('id' in punt || !Number.isInteger(x) || !Number.isInteger(z)) {
    return { x, z };
  }
  return { x: x + 0.5, z: z + 0.5 };
}

export class Economia {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._capacitatBruta = true;
    this._casellesColonitzades = 0;
    this._tempsColonitzades = this.cfg.segonsRefrescColonitzades;
    this._ultimaAlertaSacPle = -Infinity;
    const n = (ctx.mapa?.amplada ?? 0) * (ctx.mapa?.alcada ?? 0);
    this._mapaColonitzat = n > 0 ? new Uint8Array(n) : null;
    this.recalcular();
    this._refrescarColonitzades();
  }

  /** Reinicia els comptadors i recalcula en començar partida (`JOC_INICI`). */
  reiniciar() {
    this.cfg = configuracio(this.ctx);
    this._ultimaAlertaSacPle = -Infinity;
    this._tempsColonitzades = this.cfg.segonsRefrescColonitzades;
    this.recalcular();
    this._refrescarColonitzades();
  }

  /**
   * Comprova si el jugador té prou recursos per a assumir un cost sense gastar res.
   * @param {{ caramels?: number, por?: number }|number} [cost]
   * @returns {boolean}
   */
  potPagar(cost) {
    const { caramels, por } = normalitzarCost(cost);
    if (!Number.isFinite(caramels) || !Number.isFinite(por)) return false;
    const r = this.ctx.estat?.recursos;
    if (!r) return false;
    return r.caramels >= caramels && r.por >= por;
  }

  /**
   * Descompta `{ caramels, por }` mitjançant `ctx.gastar`.
   * Si no n'hi ha prou (o el cost és invàlid), no gasta res i torna `false`.
   * @param {{ caramels?: number, por?: number }|number} [cost]
   * @param {string} [motiu='']
   * @returns {boolean}
   */
  gastar(cost, motiu = '') {
    const normalitzat = normalitzarCost(cost);
    if (!this.potPagar(normalitzat)) return false;
    return !!this.ctx.gastar(normalitzat, motiu);
  }

  /**
   * Recalcula la capacitat màxima de caramels (`Perola + Sac × caselles`).
   * Conserva qualsevol excés inicial de caramels fins que es gaste.
   * @returns {number}
   */
  recalcular() {
    const { estat, sales, dades } = this.ctx;
    const r = dades?.equilibri?.recursos ?? {};
    const sac = sales?.midaTotal?.(SALA.SAC, BANDOL.MONSTRES) ?? 0;
    estat.recursos.caramelsMax = (r.capacitatPerola ?? 1000) + (r.capacitatSacPerCasella ?? 500) * sac;
    if (typeof r.porMax === 'number' && r.porMax > 0) {
      estat.recursos.porMax = r.porMax;
    }
    this._capacitatBruta = false;
    return estat.recursos.caramelsMax;
  }

  /**
   * Capacitat màxima actual de caramels (recalculant si estava pendent).
   * @returns {number}
   */
  capacitat() {
    if (this._capacitatBruta) this.recalcular();
    return this.ctx.estat.recursos.caramelsMax;
  }

  /**
   * Caramels que encara caben a la Perola i al Sac.
   * @returns {number}
   */
  espai() {
    const max = this.capacitat();
    const actual = this.ctx.estat.recursos.caramels;
    return Math.max(0, max - actual);
  }

  /**
   * Guarda una quantitat de caramels. Torna la quantitat REALMENT guardada;
   * la resta l'ha de deixar caure el Butoni com a pila a terra.
   * @param {number} quantitat
   * @param {string} [motiu='cavar']
   * @returns {number}
   */
  dipositar(quantitat, motiu = 'cavar') {
    if (!Number.isFinite(quantitat) || quantitat <= 0) return 0;
    if (this._capacitatBruta) this.recalcular();
    const delta = this.ctx.canviarRecursos({ caramels: quantitat }, motiu).caramels;
    const estadistiques = this.ctx.estat.estadistiques;
    if (delta > 0 && estadistiques) {
      if (motiu === 'recuperar' || motiu === 'recollir') {
        estadistiques.caramelsRecuperats = (estadistiques.caramelsRecuperats ?? 0) + delta;
      } else if (motiu !== 'vendre' && motiu !== 'venda') {
        estadistiques.caramelsCavats = (estadistiques.caramelsCavats ?? 0) + delta;
      }
    }
    if (quantitat - delta > 0) this.alertarSacPle();
    return delta;
  }

  /** Alerta de Sac ple, amb silenciador per no marejar la iaia. */
  alertarSacPle() {
    const ara = this.ctx.estat.temps.sim;
    if (ara - this._ultimaAlertaSacPle < this.cfg.segonsEntreAlertesSacPle) return;
    this._ultimaAlertaSacPle = ara;
    const perola = this.ctx.dades?.nivell?.perola;
    const magatzem = this.magatzemProper(perola);
    emetreAlerta(this.ctx, 'sac_ple', magatzem?.x ?? perola?.x ?? 0, magatzem?.z ?? perola?.z ?? 0);
  }

  /**
   * Casella caminable més pròxima al Sac (o a la Perola si no hi ha Sac).
   * Quan existix un Sac amb caselles caminables, es tria directament una casella
   * del Sac; quan la sala està bloquejada (Perola 3×3), es tria l'anell veí caminable.
   * @param {{x:number,z:number}} [punt] punt del món, entitat o casella
   * @returns {{x:number,z:number}|null}
   */
  magatzemProper(punt) {
    const { sales, mapa, dades } = this.ctx;
    const salesGuardar = sales.perTipus(SALA.SAC, BANDOL.MONSTRES);
    if (!salesGuardar.length) salesGuardar.push(...sales.perTipus(SALA.PEROLA, BANDOL.MONSTRES));
    const { x: px, z: pz } = puntMon(punt);
    let millorDirecta = null, dDirecta = Infinity;
    let millorVeina = null, dVeina = Infinity;

    for (const sala of salesGuardar) {
      for (const c of sala.caselles) {
        if (mapa.esCaminable(c.x, c.z)) {
          const d = (c.x + 0.5 - px) ** 2 + (c.z + 0.5 - pz) ** 2;
          if (d < dDirecta) { dDirecta = d; millorDirecta = { x: c.x, z: c.z }; }
          continue;
        }
        for (const v of mapa.veins4(c.x, c.z)) {
          if (!mapa.esCaminable(v.x, v.z)) continue;
          const d = (v.x + 0.5 - px) ** 2 + (v.z + 0.5 - pz) ** 2;
          if (d < dVeina) { dVeina = d; millorVeina = { x: v.x, z: v.z }; }
        }
      }
    }
    if (millorDirecta) return millorDirecta;
    if (millorVeina) return millorVeina;

    // Si els 4 costats ortogonals estan ocupats o no hi ha sala registrada, prova l'anell de 8.
    for (const sala of salesGuardar) {
      for (const c of sala.caselles) {
        for (const v of mapa.veins8(c.x, c.z)) {
          if (!mapa.esCaminable(v.x, v.z)) continue;
          const d = (v.x + 0.5 - px) ** 2 + (v.z + 0.5 - pz) ** 2;
          if (d < dVeina) { dVeina = d; millorVeina = { x: v.x, z: v.z }; }
        }
      }
    }
    if (millorVeina) return millorVeina;

    const p = dades?.nivell?.perola;
    if (p) {
      for (const v of mapa.veins8(p.x, p.z)) {
        if (!mapa.esCaminable(v.x, v.z)) continue;
        const d = (v.x + 0.5 - px) ** 2 + (v.z + 0.5 - pz) ** 2;
        if (d < dVeina) { dVeina = d; millorVeina = { x: v.x, z: v.z }; }
      }
    }
    return millorVeina;
  }

  /** Actualitza en O(1) el recompte d'una casella quan el mapa emet `MAPA_CANVI`. */
  _actualitzarCasellaColonitzada(x, z) {
    const { mapa } = this.ctx;
    if (!this._mapaColonitzat || !mapa?.dins?.(x, z)) return;
    const idx = z * mapa.amplada + x;
    const ara = mapa.terreny(x, z) === TERRENY.SOL && mapa.propietari(x, z) === BANDOL.MONSTRES ? 1 : 0;
    const abans = this._mapaColonitzat[idx];
    if (ara !== abans) {
      this._mapaColonitzat[idx] = ara;
      this._casellesColonitzades += ara - abans;
    }
  }

  /** Sincronitza el recompte complet de caselles colonitzades. */
  _refrescarColonitzades() {
    const { mapa } = this.ctx;
    if (!mapa?.perCada) return;
    let n = 0;
    const bmp = this._mapaColonitzat;
    const amp = mapa.amplada ?? 0;
    mapa.perCada((x, z) => {
      const esTeua = mapa.terreny(x, z) === TERRENY.SOL && mapa.propietari(x, z) === BANDOL.MONSTRES ? 1 : 0;
      if (bmp) bmp[z * amp + x] = esTeua;
      n += esTeua;
    });
    this._casellesColonitzades = n;
  }

  /**
   * Nombre actual de caselles de sòl colonitzades pels monstres.
   * @returns {number}
   */
  casellesColonitzades() {
    return this._casellesColonitzades;
  }

  /**
   * Taxa passiva actual de generació de Por per segon (Perola + territori colonitzat).
   * @returns {number}
   */
  porPerSegon() {
    const { sales, dades } = this.ctx;
    const r = dades?.equilibri?.recursos ?? {};
    const peroles = sales?.perTipus?.(SALA.PEROLA, BANDOL.MONSTRES) ?? [];
    const perolaViva = peroles.length === 0 || peroles.some((s) => (s.dades?.vida ?? 1) > 0);
    const basePerola = perolaViva ? (r.porPerSegonPerola ?? 1) : 0;
    return basePerola + (r.porPerSegonPerCasellaColonitzada ?? 0.02) * this._casellesColonitzades;
  }

  /**
   * Dia de paga (`JOC_HORA_EN_PUNT`): cobren tots els monstres amb sou (excepte Butonis, sou 0).
   * @returns {{ pagats: number, impagats: number, totalGastat: number }}
   */
  diaDePaga() {
    const { entitats, dades, estat, bus } = this.ctx;
    const eq = dades?.equilibri ?? {};
    const necessitats = this.ctx.serveis.obtenir('joc.necessitats');
    let pagats = 0;
    let impagats = 0;
    let totalGastat = 0;

    for (const m of entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.tipus === MONSTRE.BUTONI) continue;
      if ((m.bandol ?? BANDOL.MONSTRES) !== BANDOL.MONSTRES) continue;
      if (m.dades?.estabornit || m.vida <= 0) continue;
      const sou = eq.monstres?.[m.tipus]?.sou ?? 0;
      if (sou <= 0) continue;

      const pagat = this.gastar({ caramels: sou }, 'sou');
      if (pagat) {
        pagats++;
        totalGastat += sou;
      } else {
        impagats++;
      }

      if (necessitats?.cobrar) {
        // L2: «cobrar» aplica l'humor UNA sola vegada i posa cobrantFins perquè
        // la FSM de criatures porte el monstre al Sac a celebrar-ho.
        necessitats.cobrar(m, pagat);
        if (m.enMa) m.dades.cobrant = false;
      } else {
        const d = m.dades ?? (m.dades = {});
        const humor = eq.necessitats ?? {};
        const segonsCobrar = eq.jugabilitat?.criatures?.segonsCobrar ?? 4;
        d.humor = Math.max(0, Math.min(100,
          (d.humor ?? humor.humorInicial ?? 70)
          + (pagat ? (humor.humorCobrar ?? 10) : (humor.humorSenseSou ?? -30))));
        d.souPendent = !pagat;
        d.cobrant = pagat && !m.enMa;
        d.cobrantFins = estat.temps.sim + segonsCobrar;
        if (pagat) m.icones = (m.icones ?? []).filter((i) => i !== ICONA.ENFADAT);
      }

      if (!pagat) {
        const icones = m.icones ?? [];
        if (!icones.includes(ICONA.ENFADAT)) icones.push(ICONA.ENFADAT);
        m.icones = icones;
      }
    }

    if (impagats > 0) {
      const perola = dades?.nivell?.perola;
      const magatzem = this.magatzemProper(perola) ?? perola;
      emetreAlerta(this.ctx, 'sense_caramels', magatzem?.x ?? 0, magatzem?.z ?? 0);
    }
    const perola = dades?.nivell?.perola;
    bus.emit(EV.SO, { nom: 'campana' });
    bus.emit(EV.FX, {
      tipus: 'caramels',
      x: (perola?.x ?? 0) + 0.5,
      y: 0.8,
      z: (perola?.z ?? 0) + 0.5,
    });
    if (estat.flags) estat.flags['jugabilitat.ultimaPaga'] = estat.temps.sim;
    return { pagats, impagats, totalGastat };
  }

  /**
   * Genera Por passiva i manté la capacitat al dia.
   * @param {number} dt pas de simulació en segons
   */
  tick(dt) {
    if (!(dt > 0)) return;
    if (this._capacitatBruta) this.recalcular();
    this._tempsColonitzades -= dt;
    if (this._tempsColonitzades <= 0) {
      this._tempsColonitzades = this.cfg.segonsRefrescColonitzades;
      this._refrescarColonitzades();
    }
    const por = this.porPerSegon();
    if (por > 0) this.ctx.canviarRecursos({ por: por * dt }, 'perola');
  }

  /** Marca la capacitat com a bruta (cridat per compatibilitat des d'altres sistemes). */
  invalidarCapacitat() {
    this._capacitatBruta = true;
  }
}

const economia = {
  id: 'jugabilitat.economia',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    const api = new Economia(ctx);
    this.api = api;
    ctx.serveis.registrar('joc.economia', api);
    const { bus } = ctx;
    for (const ev of [EV.SALA_CREADA, EV.SALA_CANVIADA, EV.SALA_ELIMINADA]) {
      bus.on(ev, () => api.recalcular());
    }
    bus.on(EV.MAPA_CANVI, (d) => {
      if (d && typeof d.x === 'number' && typeof d.z === 'number') {
        api._actualitzarCasellaColonitzada(d.x, d.z);
      }
    });
    bus.on(EV.MAPA_CANVI_LOT, (d) => {
      for (const c of d?.caselles ?? []) api._actualitzarCasellaColonitzada(c.x, c.z);
    });
    bus.on(EV.JOC_HORA_EN_PUNT, () => api.diaDePaga());
    bus.on(EV.JOC_INICI, () => api.reiniciar());
  },

  /**
   * @param {number} dt
   * @param {object} [ctx]
   */
  tick(dt, ctx) {
    const api = ctx?.serveis?.obtenir?.('joc.economia') ?? this.api;
    api?.tick(dt);
  },
};

export default economia;
