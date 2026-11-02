/**
 * Recerca de la Sala de Rondalles (L4). Propietari: ELENA.
 *
 * - Les Bruixes investiguen a 1 punt/s; qualsevol altra criatura que treballe
 *   a la Sala de Rondalles, a 0,3 punts/s (`equilibri.recerca`).
 * - `equilibri.recerca.ordre` és una cua estricta: mai es pot investigar
 *   `foc_falla` abans d'haver desbloquejat `taller`, `raco`, `traca`… i així
 *   successivament. L'entrada `extra: true` (Possessió) es pot ometre amb
 *   `jugabilitat.recerca.inclouExtres = false`.
 * - Cada fitxa acabada afig el seu `tipus` a la llista plural que correspon
 *   d'`estat.desbloquejat` (`sala → sales`, `trampa → trampes`, `porta →
 *   portes`, `encanteri → encanteris`) i emet `RECERCA_COMPLETA` amb la
 *   categoria singular del JSON. El Racó, a més, crida `joc.raco.desbloquejar`.
 * - El progrés es publica amb `RECERCA_PROGRES` com a màxim una vegada per
 *   segon de joc; `joc.recerca()` / `joc.recerca.estat()` ho donen a la UI.
 * - Cada vegada que comença una fitxa s'emet `EV.RECERCA_INICI` (`recerca:inici`)
 *   amb `{tipus, categoria, cost}` (contracte 1.1.0).
 * - No hi ha cap text ni cap xifra de joc escrita al codi: tot ve de
 *   `ctx.dades.equilibri`, de `ctx.t` i dels esdeveniments del contracte.
 *
 * Servici «joc.recerca»: estat, ordre, completades, puntsPerSegon,
 * segonsRestants, completar, estaDesbloquejat.
 */
import {
  EV, SALA, CATEGORIA, BANDOL, MONSTRE, FASE, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Àlies estable: el contracte 1.1.0 ja té `EV.RECERCA_INICI`. */
export const EV_RECERCA_INICI = EV.RECERCA_INICI;

/** Les categories del JSON són singulars; les de l'estat són plurals. */
const PLURALS = Object.freeze({
  sala: 'sales', trampa: 'trampes', porta: 'portes', encanteri: 'encanteris',
});

/** Configuració de la lògica (totes les xifres tenen un valor de seguretat). */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.recerca ?? {};
  return {
    segonsProgres: c.segonsProgres ?? 1,
    inclouExtres: c.inclouExtres ?? true,
    sacseig: c.sacseig ?? 0.2,
    duradaSacseig: c.duradaSacseig ?? 0.18,
    alturaFX: c.alturaFX ?? 0.8,
  };
}

export class Recerca {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this.ordre = this._llista();
    this._ultimProgres = -Infinity;
    this._iniciAvisat = false;
    this._primeraSalaObservada = false;
    this._seguent(true);
  }

  /** Cua d'investigació, sense modificar el JSON original. */
  _llista() {
    const bruta = this.ctx.dades.equilibri.recerca?.ordre ?? [];
    return bruta
      .filter((p) => p && p.tipus && p.categoria && (p.cost ?? 0) > 0)
      .map((p) => ({
        tipus: p.tipus,
        categoria: p.categoria,
        cost: p.cost,
        extra: !!p.extra,
      }));
  }

  /** Nom localitzat d'una fitxa (`recerca.<tipus>.nom`). */
  nom(tipus) {
    const clau = `recerca.${tipus}.nom`;
    return this.ctx.t.te(clau) ? this.ctx.t(clau) : tipus;
  }

  /** Punts de recerca per segon que aporten les criatures que lligen. */
  puntsPerSegon() {
    let total = 0;
    for (const m of this.ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.bandol !== BANDOL.MONSTRES || m.enMa || m.dades?.estabornit) continue;
      if (!m.dades?.investigant) continue;
      total += Math.max(0, m.dades.puntsRecerca ?? 0);
    }
    return total;
  }

  /** Segons que falten per a acabar la fitxa actual (0 si ja està tot fet). */
  segonsRestants() {
    const pas = this._actual();
    if (!pas) return 0;
    const ritme = this.puntsPerSegon();
    if (ritme <= 0) return Infinity;
    return Math.max(0, (pas.cost - (this.ctx.estat.recerca?.punts ?? 0)) / ritme);
  }

  /** Llista de fitxes ja desbloquejades. */
  completades() {
    return (this.ctx.estat.recerca?.completades ?? []).slice();
  }

  /** Estat complet per a `joc.recerca()` i per al panell de depuració. */
  estat() {
    const { estat } = this.ctx;
    const pas = this._actual();
    const punts = estat.recerca?.punts ?? 0;
    return {
      tipus: pas?.tipus ?? null,
      categoria: pas?.categoria ?? null,
      nom: pas ? this.nom(pas.tipus) : this.ctx.t('recerca.completada'),
      punts,
      cost: pas?.cost ?? 0,
      percentatge: pas ? Math.min(100, Math.round((100 * punts) / Math.max(1, pas.cost))) : 100,
      completades: this.completades(),
      puntsPerSegon: this.puntsPerSegon(),
      segonsRestants: this.segonsRestants(),
      acabada: !pas,
    };
  }

  /**
   * R19.3: informació observable per al HUD, sense promeses sobre camins,
   * ocupació o disponibilitat futura. No inicia ni accelera la recerca.
   * El ritme és el mateix que usa tick(); la sala i els investigadors són
   * comprovacions separades perquè una marca pot canviar entre ticks.
   */
  diagnostic() {
    const estat = this.estat();
    const sales = this.ctx.sales?.perTipus?.(SALA.RONDALLES, BANDOL.MONSTRES) ?? [];
    const minima = this.ctx.dades.equilibri?.sales?.[SALA.RONDALLES]?.midaMinima ?? 1;
    const nombreSales = sales.filter(s => (s.caselles?.length ?? 0) > 0).length;
    const salesActives = sales.filter(s => (s.caselles?.length ?? 0) >= minima).length;
    const investigadors = (this.ctx.entitats?.perCategoria?.(CATEGORIA.MONSTRE) ?? [])
      .filter(m => m.bandol === BANDOL.MONSTRES && !m.enMa && !m.dades?.estabornit
        && m.dades?.investigant && m.dades?.puntsRecerca > 0).length;
    const situacio = estat.acabada ? 'acabada'
      : nombreSales === 0 ? 'falta_sala'
        : salesActives === 0 ? 'sala_incompleta'
        : estat.puntsPerSegon > 0 ? (this.ctx.estat.temps?.pausat ? 'pausada' : 'investigant') : 'aturada';
    return {
      ...estat,
      situacio,
      salaRondalles: nombreSales > 0,
      nombreSalesRondalles: nombreSales,
      salesRondallesActives: salesActives,
      midaMinimaRondalles: minima,
      investigadorsActius: investigadors,
      percentatgeRestant: Math.max(0, 100 - estat.percentatge),
    };
  }

  /** Està desbloquejat este element per la recerca? */
  estaDesbloquejat(categoria, tipus) {
    const clau = PLURALS[categoria];
    if (!clau) return false;
    return (this.ctx.estat.desbloquejat?.[clau] ?? []).includes(tipus);
  }

  /** Restaura fitxes ja guanyades entre nivells sense reproduir FX ni diàlegs.
   * Només accepta tipus de l'ordre real; no inventa fitxes desconegudes.
   * Cridar després d'inicialitzar els servicis i abans d'iniciar la partida.
   */
  restaurar(completades) {
    if (!Array.isArray(completades)) return [];
    const { estat } = this.ctx;
    const guardades = new Set(completades.filter(x => typeof x === 'string'));
    const afegides = [];
    for (const pas of this.ordre) {
      if (!guardades.has(pas.tipus)) continue;
      const plural = PLURALS[pas.categoria];
      const desti = estat.desbloquejat?.[plural];
      if (!plural || !Array.isArray(desti)) continue;
      if (!estat.recerca.completades.includes(pas.tipus)) {
        estat.recerca.completades.push(pas.tipus); afegides.push(pas.tipus);
      }
      if (!desti.includes(pas.tipus)) desti.push(pas.tipus);
      if (pas.tipus === SALA.RACO) this.ctx.serveis.obtenir('joc.raco')?.desbloquejar?.();
      if (pas.tipus === SALA.TALLER) estat.flags['jugabilitat.tallerInvestigat'] = true;
    }
    const actual = this.ordre.find(p => !estat.recerca.completades.includes(p.tipus)
      && (this.cfg.inclouExtres || !p.extra)) ?? null;
    if (estat.recerca.actual !== (actual?.tipus ?? null)) estat.recerca.punts = 0;
    estat.recerca.actual = actual?.tipus ?? null;
    if (!actual) estat.flags['jugabilitat.recercaAcabada'] = true;
    return afegides;
  }

  /** Fitxa que s'està investigant ara (null si ja s'ha acabat tot). */
  _actual() {
    const actual = this.ctx.estat.recerca?.actual;
    let pas = this.ordre.find((p) => p.tipus === actual);
    if (!pas || this._feta(pas)) {
      this._seguent(true);
      pas = this.ordre.find((p) => p.tipus === this.ctx.estat.recerca?.actual);
    }
    return pas ?? null;
  }

  _feta(pas) {
    return (this.ctx.estat.recerca?.completades ?? []).includes(pas.tipus);
  }

  /** Posa `estat.recerca.actual` a la primera fitxa pendent de la cua. */
  _seguent(silenci = false) {
    const { estat } = this.ctx;
    const fetes = estat.recerca?.completades ?? [];
    const pas = this.ordre.find((p) => !fetes.includes(p.tipus)
      && (this.cfg.inclouExtres || !p.extra)) ?? null;
    estat.recerca.actual = pas?.tipus ?? null;
    estat.recerca.punts = 0;
    if (pas) this._anunciar();
    if (!pas) {
      if (!estat.flags['jugabilitat.recercaAcabada']) {
        estat.flags['jugabilitat.recercaAcabada'] = true;
        this.ctx.bus.emit(EV.MENTORA, {
          clau: 'mentora.recerca.completa',
          params: { nom: this.ctx.t('recerca.completada') },
          prioritat: 1,
        });
        this.ctx.bus.emit(EV.SO, { nom: 'recerca' });
        this._fxCentral('confeti');
      }
      return;
    }
    if (!silenci) this._avisarInici();
  }

  /** Anuncia la fitxa que s'investiga ara (recerca:inici). */
  _anunciar() {
    const pas = this.ordre.find((p) => p.tipus === this.ctx.estat.recerca?.actual);
    if (!pas) return;
    this.ctx.bus.emit(EV.RECERCA_INICI, {
      tipus: pas.tipus, categoria: pas.categoria, cost: pas.cost,
    });
  }

  /** La primera Sala de Rondalles (o l'inici de partida) dona la benvinguda. */
  _avisarInici() {
    if (this._iniciAvisat || !this.ctx.estat.recerca?.actual) return;
    this._iniciAvisat = true;
    this.ctx.bus.emit(EV.MENTORA, { clau: 'mentora.recerca.inici', prioritat: 1 });
  }

  /** Efecte visual al centre del cau; la xifra d'altura ve d'equilibri. */
  _fxCentral(tipus) {
    const p = this.ctx.dades.nivell?.perola ?? { x: 24, z: 24 };
    this.ctx.bus.emit(EV.FX, {
      tipus, x: (p.x ?? 24) + 0.5, y: this.cfg.alturaFX, z: (p.z ?? 24) + 0.5,
    });
  }

  /** Desbloqueja una fitxa i avisa CONTINGUT, ART i MOTOR. */
  _completar(pas) {
    const { ctx } = this;
    const { estat, bus } = ctx;
    const fetes = estat.recerca.completades;
    if (!fetes.includes(pas.tipus)) fetes.push(pas.tipus);
    const plural = PLURALS[pas.categoria];
    const llista = estat.desbloquejat?.[plural];
    if (Array.isArray(llista) && !llista.includes(pas.tipus)) llista.push(pas.tipus);
    if (pas.tipus === SALA.RACO) ctx.serveis.obtenir('joc.raco')?.desbloquejar?.();
    if (pas.tipus === SALA.TALLER) estat.flags['jugabilitat.tallerInvestigat'] = true;
    const nom = this.nom(pas.tipus);
    bus.emit(EV.RECERCA_COMPLETA, { tipus: pas.tipus, categoria: pas.categoria, nom });
    bus.emit(EV.MENTORA, {
      clau: 'mentora.recerca.completa', params: { nom }, prioritat: 1,
    });
    const especifica = `mentora.recerca.${pas.tipus}`;
    if (ctx.t.te(especifica)) bus.emit(EV.MENTORA, { clau: especifica, prioritat: 1 });
    bus.emit(EV.SO, { nom: 'recerca' });
    bus.emit(EV.CAMERA_SACSEJAR, {
      intensitat: this.cfg.sacseig, durada: this.cfg.duradaSacseig,
    });
    this._fxCentral('nivell');
    ctx.log('jugabilitat.recerca', 'completada', pas.tipus, pas.categoria);
  }

  /**
   * Completa una fitxa (per a proves i partides desades). Sense `forcar`,
   * exigix que totes les anteriors de la cua ja estiguen fetes.
   */
  completar(tipus, forcar = false) {
    const idx = this.ordre.findIndex((p) => p.tipus === tipus);
    if (idx < 0) return false;
    const fetes = this.ctx.estat.recerca.completades;
    if (fetes.includes(tipus)) return true;
    for (let i = 0; i < idx; i++) {
      const anterior = this.ordre[i];
      if (anterior.extra && !this.cfg.inclouExtres) continue;
      if (fetes.includes(anterior.tipus)) continue;
      if (!forcar) return false;
      this._completar(anterior);
    }
    this._completar(this.ordre[idx]);
    this.ctx.estat.recerca.punts = 0;
    this._seguent();
    return true;
  }

  /** Un tick: suma punts, resol la cua i publica el progrés. */
  tick(dt) {
    const { ctx } = this;
    if (ctx.estat.nivell.fase !== FASE.JOC) return;
    // Una sala de nou caselles no està activa quan se'n crea la primera.
    // Avisem en detectar la primera sala completa, no en SALA_CREADA.
    if (!this._primeraSalaObservada
      && ctx.serveis.obtenir('joc.sales_logica')?.actives?.(SALA.RONDALLES)?.length) {
      this._primeraSalaObservada = true;
      const hiHaBruixa = ctx.entitats.perCategoria(CATEGORIA.MONSTRE)
        .some(m => m.bandol === BANDOL.MONSTRES && m.tipus === MONSTRE.BRUIXA && m.vida > 0);
      if (!hiHaBruixa && ctx.estat.recerca?.actual) {
        ctx.bus.emit(EV.MENTORA, { clau: 'mentora.tutorial.recerca', prioritat: 1 });
      }
    }
    let restants = this.puntsPerSegon() * dt;
    if (restants <= 0) return;
    let guarda = 0;
    while (restants > 0 && guarda++ <= this.ordre.length) {
      const pas = this._actual();
      if (!pas) break;
      ctx.estat.recerca.punts += restants;
      if (ctx.estat.recerca.punts < pas.cost) break;
      restants = ctx.estat.recerca.punts - pas.cost;
      ctx.estat.recerca.punts = 0;
      this._completar(pas);
      this._seguent();
    }
    const ara = ctx.estat.temps.sim;
    if (ara - this._ultimProgres < this.cfg.segonsProgres) return;
    this._ultimProgres = ara;
    const pas = this._actual();
    if (pas) {
      ctx.bus.emit(EV.RECERCA_PROGRES, {
        tipus: pas.tipus,
        punts: ctx.estat.recerca.punts,
        cost: pas.cost,
      });
    }
  }
}

const recerca = {
  id: 'jugabilitat.recerca',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Recerca(ctx);
    ctx.serveis.registrar('joc.recerca', this.api);
    ctx.bus.on(EV.JOC_INICI, () => {
      this.api._primeraSalaObservada = false;
      this.api._anunciar();
      this.api._avisarInici();
    });
    ctx.bus.on(EV.SALA_CREADA, ({ tipus }) => {
      if (tipus === SALA.RONDALLES) this.api._avisarInici();
    });
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default recerca;
