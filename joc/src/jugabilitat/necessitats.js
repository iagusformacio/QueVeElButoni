/**
 * Necessitats, humor, vaga i estabornits. Propietari: ELENA (L2).
 *
 * - Gana i son pugen cada segon (equilibri.necessitats); l'humor baixa quan
 *   passen dels llindars i puja al Bar, menjant, cobrant i guanyant combats.
 * - Amb humor < llindarVaga el monstre fa vaga (icona VAGA) i, si dura
 *   segonsVagaAbansMarxar, se'n va pel Pou: FX fum + monstresPerduts++.
 * - Dormir recupera son i cura; un monstre a vida 0 queda ESTABORNIT i te
 *   segonsPerRescatar perquè un Butoni el porte al Cau (L1 ja fa el transport
 *   i crida «rescatar»). Si no, desapareix en una bafarada de fum.
 *
 * Servici «joc.necessitats»: inicialitzar, cobrar, espardenyada, rescatar,
 * estabornir, estat. Els Butonis queden fora d'esta FSM (la seua faena la
 * porta L1), però participen en l'humor i les espardenyades.
 */
import {
  EV, CATEGORIA, MONSTRE, BANDOL, ANIM, ICONA, SALA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';

/** Configuració amb valors de seguretat si falta l'equilibri. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.necessitats ?? {};
  return {
    ganaInicialMaxima: c.ganaInicialMaxima ?? 20,
    sonInicialMaxima: c.sonInicialMaxima ?? 20,
    segonsEntreAlertes: c.segonsEntreAlertes ?? 20,
    segonsIconaCura: c.segonsIconaCura ?? 3,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const afegirIcona = (ent, icona) => {
  const l = ent.icones ?? (ent.icones = []);
  if (!l.includes(icona)) l.push(icona);
};
const llevarIcona = (ent, icona) => {
  if (Array.isArray(ent.icones)) ent.icones = ent.icones.filter((i) => i !== icona);
};

export class Necessitats {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._ultimaAlerta = { gana: -Infinity, son: -Infinity, vaga: -Infinity, sense_lloc: -Infinity };
    this._ganaAlta = new Set();
    this._sonAlta = new Set();
  }

  /** Dóna valors inicials a un monstre acabat de crear. */
  inicialitzar(ent) {
    if (ent.dades.inicialitzat) return ent;
    const eq = this.ctx.dades.equilibri;
    const n = eq.necessitats ?? {};
    ent.dades.inicialitzat = true;
    ent.dades.gana = ent.dades.gana ?? this.ctx.atzar.entre(0, this.cfg.ganaInicialMaxima);
    ent.dades.son = ent.dades.son ?? this.ctx.atzar.entre(0, this.cfg.sonInicialMaxima);
    ent.dades.humor = ent.dades.humor ?? n.humorInicial ?? 70;
    ent.dades.xp = ent.dades.xp ?? 0;
    ent.dades.estatText = ent.dades.estatText ?? 'estat.passejant';
    ent.dades.vaga = false;
    ent.dades.vagaDesDe = 0;
    ent.dades.estabornit = false;
    ent.dades.estabornitFins = 0;
    ent.dades.cobrant = false;
    ent.dades.souPendent = false;
    ent.dades.jac = null;
    ent.dades.entrenant = false;
    ent.dades.investigant = false;
    ent.dades.fabricant = false;
    ent.dades.alBar = false;
    ent.dades.espardenyades = ent.dades.espardenyades ?? [];
    ent.dades.espardenyadaFins = ent.dades.espardenyadaFins ?? 0;
    ent.dades.curatFins = 0;
    ent.nivell = ent.nivell ?? 1;
    const st = eq.monstres?.[ent.tipus] ?? {};
    ent.vidaMax = ent.vidaMax && ent.vidaMax > 1 ? ent.vidaMax : (st.vida ?? 100);
    ent.vida = ent.vida > 0 ? ent.vida : ent.vidaMax;
    ent.bandol = ent.bandol || BANDOL.MONSTRES;
    ent.icones = ent.icones ?? [];
    return ent;
  }

  /** Cobrar el sou: l'L1 (economia) ja ha fet el pagament; ací només l'humor. */
  cobrar(ent, pagat) {
    const n = this.ctx.dades.equilibri.necessitats ?? {};
    this.inicialitzar(ent);
    ent.dades.humor = clamp(ent.dades.humor + (pagat ? (n.humorCobrar ?? 10) : (n.humorSenseSou ?? -30)), 0, 100);
    ent.dades.souPendent = !pagat;
    ent.dades.cobrant = pagat;
    ent.dades.cobrantFins = this.ctx.estat.temps.sim
      + (this.ctx.dades.equilibri.jugabilitat?.criatures?.segonsCobrar ?? 4);
    if (pagat) llevarIcona(ent, ICONA.ENFADAT);
    else afegirIcona(ent, ICONA.ENFADAT);
    return ent.dades.humor;
  }

  /**
   * Espardenyada. «jaAplicada» = true quan L1 (butonis.js) ja ha llevat la
   * vida i posat l'impuls; llavors només cal comptar l'humor i la vaga.
   */
  espardenyada(ent, opcions = {}) {
    const eq = this.ctx.dades.equilibri;
    const e = eq.espardenyada ?? {};
    const ara = this.ctx.estat.temps.sim;
    this.inicialitzar(ent);
    ent.dades.humor = clamp(ent.dades.humor + (e.humor ?? -5), 0, 100);
    const finestra = eq.butonis?.finestraEspardenyades ?? 30;
    ent.dades.espardenyades = (ent.dades.espardenyades ?? []).filter((t) => ara - t <= finestra);
    ent.dades.espardenyades.push(ara);
    if (!opcions.jaAplicada) {
      ent.vida = Math.max(1, ent.vida - ent.vidaMax * (e.danyPercentatge ?? 0.05));
      ent.dades.espardenyadaFins = ara + (e.durada ?? 10);
      ent.dades.atordit = ent.dades.atordit ?? 0.5;
      ent.anim = ANIM.ATORDIT;
      afegirIcona(ent, ICONA.ENFADAT);
    }
    return ent.dades.humor;
  }

  /** Un monstre ha arribat a vida 0: estabornit, no mort. */
  estabornir(ent) {
    if (ent.dades.estabornit) return;
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    this.inicialitzar(ent);
    ent.vida = 0;
    ent.dades.estabornit = true;
    ent.dades.estabornitFins = ctx.estat.temps.sim + (eq.estabornit?.segonsPerRescatar ?? 30);
    ent.dades.vaga = false;
    ent.dades.cobrant = false;
    ent.anim = ANIM.ESTABORNIT;
    ent.dades.estatText = 'estat.estabornit';
    ent.icones = [ICONA.ATORDIT];
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    ctx.serveis.obtenir('joc.tasques')?.alliberar(ent);
    ctx.bus.emit(EV.ENTITAT_ESTABORNIDA, { id: ent.id });
    ctx.bus.emit(EV.FX, { tipus: 'estrelles', x: ent.x, y: 0.6, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'estabornit_monstre', x: ent.x, z: ent.z });
    ctx.log('jugabilitat.necessitats', 'estabornit', ent.tipus, ent.id);
  }

  /** Un Butoni l'ha portat al Cau a temps: es recupera. */
  rescatar(ent) {
    if (!ent || !ent.dades) return false;
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    this.inicialitzar(ent);
    ent.dades.estabornit = false;
    ent.dades.rescatat = false;
    ent.dades.estabornitFins = 0;
    ent.dades.portatPer = null;
    ent.vida = Math.max(1, ent.vidaMax * (eq.estabornit?.vidaEnRecuperar ?? 0.25));
    ent.anim = ANIM.REPOS;
    ent.dades.estatText = 'estat.passejant';
    ent.dades.curatFins = ctx.estat.temps.sim + this.cfg.segonsIconaCura;
    ent.icones = [ICONA.CURA];
    ctx.bus.emit(EV.FX, { tipus: 'cura', x: ent.x, y: 0.5, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'cura', x: ent.x, z: ent.z });
    ctx.log('jugabilitat.necessitats', 'rescatat', ent.tipus, ent.id);
    return true;
  }

  /** Clau «estat.*» per al panell de Criatures. */
  estat(ent) {
    if (ent.dades?.estabornit) return 'estat.estabornit';
    if (ent.dades?.vaga) return 'estat.vaga';
    return ent.dades?.estatText ?? 'estat.passejant';
  }

  /** El monstre fa vaga i se'n va pel Pou després del temps establert. */
  _marxar(ent) {
    const { ctx } = this;
    const pou = ctx.sales.perTipus(SALA.POU, BANDOL.MONSTRES)[0]
      ?? ctx.sales.perTipus(SALA.POU)[0];
    const centre = pou ? ctx.sales.centre(pou.id) : null;
    ctx.bus.emit(EV.FX, { tipus: 'fum', x: ent.x, y: 0.4, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'portal', x: ent.x, z: ent.z });
    if (centre) ctx.bus.emit(EV.FX, { tipus: 'portal', x: centre.x, y: 0.4, z: centre.z });
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    ctx.serveis.obtenir('joc.tasques')?.alliberar(ent);
    const ma = ctx.estat.jugador.ma;
    const i = ma.indexOf(ent.id);
    if (i >= 0) ma.splice(i, 1);
    ctx.entitats.eliminar(ent.id);
    ctx.estat.estadistiques.monstresPerduts++;
    emetreAlerta(ctx, 'vaga', Math.floor(ent.x), Math.floor(ent.z));
  }

  /** Alertes sense marejar la iaia: una per tipus cada X segons. */
  _alertar(tipus, ent) {
    const ara = this.ctx.estat.temps.sim;
    if (ara - this._ultimaAlerta[tipus] < this.cfg.segonsEntreAlertes) return;
    this._ultimaAlerta[tipus] = ara;
    emetreAlerta(this.ctx, tipus, Math.floor(ent.x), Math.floor(ent.z));
  }

  /** Un tick de necessitats per a tots els monstres (excepte Butonis). */
  tick(dt) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const n = eq.necessitats ?? {};
    const ara = ctx.estat.temps.sim;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      try {
      if (m.tipus === MONSTRE.BUTONI) continue;
      this.inicialitzar(m);
      const d = m.dades;

      // Vida 0 → estabornit (L3 posarà els danys; ací es detecta).
      if (!d.estabornit && m.vida <= 0) { this.estabornir(m); continue; }

      // Neteja d'icones temporals.
      const curantAlLlit = m.anim === ANIM.DORMIR && m.vida < m.vidaMax - 0.5;
      if (!curantAlLlit && d.curatFins && ara > d.curatFins) { d.curatFins = 0; llevarIcona(m, ICONA.CURA); }
      else if (!curantAlLlit && !d.curatFins) llevarIcona(m, ICONA.CURA);
      if (d.nivellFins && ara > d.nivellFins) { d.nivellFins = 0; llevarIcona(m, ICONA.NIVELL); }
      if (d.espardenyadaFins < ara) llevarIcona(m, ICONA.ENFADAT);

      if (d.estabornit) {
        if (ara >= d.estabornitFins) {
          ctx.bus.emit(EV.FX, { tipus: 'fum', x: m.x, y: 0.4, z: m.z });
          ctx.bus.emit(EV.SO, { nom: 'portal', x: m.x, z: m.z });
          ctx.serveis.obtenir('joc.tasques')?.alliberar(m);
          ctx.entitats.eliminar(m.id);
          ctx.estat.estadistiques.monstresPerduts++;
        }
        continue;
      }
      if (m.enMa) continue;

      // Gana, son i humor.
      d.gana = clamp(d.gana + (n.ganaPerSegon ?? 0.42) * dt, 0, 100);
      d.son = clamp(d.son + (n.sonPerSegon ?? 0.28) * dt, 0, 100);
      let humor = d.humor;
      if (d.gana >= (n.llindarGana ?? 70)) humor += (n.humorGanaAltaPerSegon ?? -0.2) * dt;
      if (d.son >= (n.llindarSon ?? 80)) humor += (n.humorSonAltPerSegon ?? -0.15) * dt;
      if (d.alBar) humor += (n.humorBarPerSegon ?? 2) * dt;
      if (d.humorPerSegonExtra) humor += d.humorPerSegonExtra * dt;
      d.humor = clamp(humor, 0, 100);

      // Dormir: recupera son, cura i (en migdiada) puja l'humor.
      if (m.anim === ANIM.DORMIR) {
        const taxaCura = d.migdiadaActiva
          ? (n.migdiadaCuraPerSegon ?? 0.07)
          : (n.dormirCuraPerSegon ?? 0.045);
        d.son = Math.max(0, d.son - (n.dormirRecuperaPerSegon ?? 3.4) * dt);
        m.vida = Math.min(m.vidaMax, m.vida + m.vidaMax * taxaCura * dt);
        if (d.migdiadaActiva) {
          d.humor = clamp(d.humor + 1.2 * dt, 0, 100);
        }
        if (m.vida < m.vidaMax - 0.5) {
          afegirIcona(m, ICONA.CURA);
          d.migdiadaFxRestant = (d.migdiadaFxRestant ?? 0) - dt;
          if (d.migdiadaFxRestant <= 0) {
            d.migdiadaFxRestant = 1.2;
            ctx.bus.emit(EV.FX, { tipus: 'cura', x: m.x, y: 0.65, z: m.z });
          }
        }
      }
      // E22: gana / son / vaga es veuen (icona + estatText). Claus ja existents.
      const ocupat = d.vaga || d.estabornit || d.lluitant;
      const ganaAlta = d.gana >= (n.llindarGana ?? 70);
      const sonAlta = d.son >= (n.llindarSon ?? 80) || m.anim === ANIM.DORMIR;
      if (ganaAlta) {
        afegirIcona(m, ICONA.GANA);
        if (!ocupat) d.estatText = 'estat.menjant';
      } else llevarIcona(m, ICONA.GANA);
      if (sonAlta) {
        afegirIcona(m, ICONA.SON);
        if (!ocupat) d.estatText = 'estat.dormint';
      } else llevarIcona(m, ICONA.SON);

      // Vaga i marxa pel Pou.
      const enVaga = d.humor < (n.llindarVaga ?? 20);
      if (enVaga && !d.vaga) {
        d.vaga = true;
        d.vagaDesDe = ara;
        afegirIcona(m, ICONA.VAGA);
        d.estatText = 'estat.vaga';
        this._alertar('vaga', m);
      } else if (!enVaga && d.vaga) {
        d.vaga = false;
        llevarIcona(m, ICONA.VAGA);
      }
      if (d.vaga && ara - d.vagaDesDe >= (n.segonsVagaAbansMarxar ?? 60)) {
        this._marxar(m);
        continue;
      }
      if (d.gana >= (n.llindarGana ?? 70)) this._alertar('gana', m);
      if (d.son >= (n.llindarSon ?? 80)) this._alertar('son', m);
      } catch (err) {
        ctx.log?.('jugabilitat.necessitats', err?.message ?? err);
      }
    }
  }
}

const necessitats = {
  id: 'jugabilitat.necessitats',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Necessitats(ctx);
    ctx.serveis.registrar('joc.necessitats', this.api);
    // Qualsevol monstre creat per un altre mòdul (Pou, Drac, Racó…) es
    // inicialitza igualment a l'entrada següent, sense haver d'importar res.
    ctx.bus.on(EV.CRIATURA_ARRIBA, ({ id }) => {
      const e = ctx.entitats.get(id);
      if (e) this.api.inicialitzar(e);
    });
  },

  tick(dt, ctx) {
    try { this.api.tick(dt); } catch (err) { ctx?.log?.('jugabilitat.necessitats', err?.message ?? err); }
  },
};

export default necessitats;
