/**
 * Lògica de les sales. Propietari: ELENA (L2).
 *
 * - Una sala «activa» només funciona a partir de sales.<tipus>.midaMinima
 *   (3×3 per a Trinquet, Rondalles, Taller, Racó i Bar; 1 per a Cau, Forn i Sac).
 * - Forn: genera entitats «bunyol» a les seues caselles, fins a
 *   bunyolsMaxPerCasella × caselles. Els monstres se les mengen (L2/criatures).
 * - Cau: assigna jaç(os) a cada monstre segons monstres.<tipus>.casellesCau;
 *   si no n'hi ha prou, ALERTA sense_lloc. Dormir recupera son i cura (L2/necessitats).
 * - Perola: regenera la seua vida (L3 la colpejarà).
 * - puntA(tipus, ent) dóna una casella caminable de la sala activa més pròxima:
 *   la fan servir criatures.js, L3 i L4 per a treballar, investigar o fabricar.
 *
 * Servici «joc.sales_logica»: activa, capacitat, puntA, bunyolProper,
 * puntRaco, puntMagatzem, assignarJacos.
 */
import {
  EV, SALA, ITEM, BANDOL, CATEGORIA, MONSTRE, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.sales_logica ?? {};
  return {
    segonsRefrescJacos: c.segonsRefrescJacos ?? 2,
    segonsEntreAlertesSenseLloc: c.segonsEntreAlertesSenseLloc ?? 20,
    bunyolsInicials: c.bunyolsInicials ?? 1,
  };
}

export class SalesLogica {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._refresc = 0;
    this._ultimaAlertaSenseLloc = -Infinity;
  }

  /** La sala té la mida mínima per a funcionar? */
  activa(sala) {
    if (!sala) return false;
    const minima = this.ctx.dades.equilibri.sales?.[sala.tipus]?.midaMinima ?? 1;
    return this.ctx.sales.mida(sala.id) >= minima;
  }

  /** Sales actives d'un tipus, del bàndol indicat. */
  actives(tipus, bandol = BANDOL.MONSTRES) {
    return this.ctx.sales.perTipus(tipus, bandol).filter((s) => this.activa(s));
  }

  /** Capacitat total d'un tipus de sala (per a la UI i la recerca). */
  capacitat(tipus) {
    const perCasella = this.ctx.dades.equilibri.sales?.[tipus]?.capacitatPerCasella ?? 0;
    return this.actives(tipus).reduce((n, s) => n + s.caselles.length * perCasella, 0);
  }

  /** Caselles caminables d'una sala (si la sala és bloquejada, les vores). */
  casellesUtilitzables(sala) {
    const { mapa } = this.ctx;
    const dins = sala.caselles.filter((c) => mapa.esCaminable(c.x, c.z));
    if (dins.length) return dins;
    const vores = [];
    for (const c of sala.caselles) {
      for (const v of mapa.veins8(c.x, c.z)) {
        if (mapa.esCaminable(v.x, v.z) && !vores.some((u) => u.x === v.x && u.z === v.z)) {
          vores.push({ x: v.x, z: v.z });
        }
      }
    }
    return vores;
  }

  /** Casella més pròxima a una entitat dins d'una sala activa del tipus donat. */
  puntA(tipus, ent) {
    const px = ent?.x ?? this.ctx.dades.nivell?.perola?.x ?? 24;
    const pz = ent?.z ?? this.ctx.dades.nivell?.perola?.z ?? 24;
    let millor = null, d = Infinity;
    for (const sala of this.actives(tipus)) {
      for (const c of this.casellesUtilitzables(sala)) {
        const dd = (c.x + 0.5 - px) ** 2 + (c.z + 0.5 - pz) ** 2;
        if (dd < d) { d = dd; millor = { x: c.x, z: c.z }; }
      }
    }
    return millor;
  }

  /** Bunyol més pròxim a una entitat. */
  bunyolProper(ent) {
    return this.ctx.entitats.mesProxima(ent.x, ent.z, Infinity,
      (e) => e.tipus === ITEM.BUNYOL && !e.dades?.portatPer);
  }

  /** Casella del Racó de Càstig (per a L3) o del Cau més pròxima. */
  puntRaco(ent) {
    return this.puntA(SALA.RACO, ent) ?? this.puntA(SALA.CAU, ent);
  }

  /** Reparteix els jaços del Cau entre els monstres (es recalcula cada 2 s). */
  assignarJacos() {
    const { ctx } = this;
    const { entitats } = ctx;
    const caues = this.actives(SALA.CAU);
    const celles = [];
    for (const cau of caues) {
      for (const c of this.casellesUtilitzables(cau)) celles.push({ ...c, salaId: cau.id, ocupant: null });
    }
    const monstres = entitats.perCategoria(CATEGORIA.MONSTRE)
      .filter((m) => m.tipus !== MONSTRE.BUTONI && !m.dades?.estabornit);
    // Els que ja tenen jaç el conserven si la casella encara existix.
    const ocupades = new Set();
    for (const m of monstres) {
      const jac = m.dades?.jac;
      if (!jac) continue;
      const lloc = celles.find((c) => c.x === jac.x && c.z === jac.z);
      if (lloc && !lloc.ocupant) { lloc.ocupant = m.id; ocupades.add(m.id); }
      else m.dades.jac = null;
    }
    let senseLloc = false;
    for (const m of monstres) {
      if (ocupades.has(m.id)) continue;
      const necessaris = ctx.dades.equilibri.monstres?.[m.tipus]?.casellesCau ?? 1;
      const lliures = celles.filter((c) => !c.ocupant).slice(0, necessaris);
      if (lliures.length < necessaris) {
        m.dades.jac = null;
        m.dades.jacExtres = [];
        senseLloc = true;
        continue;
      }
      for (const c of lliures) c.ocupant = m.id;
      m.dades.jac = { x: lliures[0].x, z: lliures[0].z };
      m.dades.jacExtres = lliures.slice(1).map((c) => ({ x: c.x, z: c.z }));
      ocupades.add(m.id);
    }
    if (senseLloc && ctx.estat.temps.sim - this._ultimaAlertaSenseLloc > this.cfg.segonsEntreAlertesSenseLloc) {
      this._ultimaAlertaSenseLloc = ctx.estat.temps.sim;
      const c = caues[0]?.caselles[0] ?? ctx.dades.nivell?.perola;
      if (c) emetreAlerta(ctx, 'sense_lloc', c.x, c.z);
    }
    // «casellesUtilitzables» ja consulta el mapa viu en cada repartiment.
    return celles.length;
  }

  /** Crea un bunyol en una casella utilitzable del Forn. */
  _crearBunyol(forn) {
    const { ctx } = this;
    const lloc = this.casellesUtilitzables(forn);
    if (!lloc.length) return null;
    const c = ctx.atzar.triar(lloc);
    const bunyol = ctx.entitats.crear(ITEM.BUNYOL, {
      x: c.x + 0.5, z: c.z + 0.5,
      dades: { fornId: forn.id, gana: ctx.dades.equilibri.necessitats?.ganaPerBunyol ?? 35 },
    });
    ctx.bus.emit(EV.SO, { nom: 'bunyol', x: c.x, z: c.z });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: c.x + 0.5, y: 0.2, z: c.z + 0.5 });
    return bunyol;
  }

  /** Un Forn acabat de construir ja té algun bunyol per a menjar de seguida. */
  _assegurarBunyolsInicials() {
    const { ctx } = this;
    const ara = ctx.estat.temps.sim;
    for (const forn of this.actives(SALA.FORN)) {
      if ((forn.dades?.empastifatFins ?? 0) > ara) continue;
      const quants = ctx.entitats.filtre(
        (e) => e.tipus === ITEM.BUNYOL && e.dades?.fornId === forn.id,
      ).length;
      for (let i = quants; i < this.cfg.bunyolsInicials; i++) {
        if (!this._crearBunyol(forn)) break;
      }
    }
  }

  /** Genera bunyols al Forn segons segonsPerBunyol i bunyolsMaxPerCasella. */
  _produirBunyols(dt) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const cfg = eq.sales?.forn ?? {};
    const segons = cfg.segonsPerBunyol ?? 20;
    const maximPerCasella = cfg.bunyolsMaxPerCasella ?? 2;
    const ara = ctx.estat.temps.sim;
    for (const forn of this.actives(SALA.FORN)) {
      // L3: el Guiri ha empastifat el Forn amb la paella; no produïx fins
      // que passe «segonsFornEmpastifat» (ho posa herois.empastifarForn).
      if ((forn.dades?.empastifatFins ?? 0) > ara) continue;
      const mida = ctx.sales.mida(forn.id);
      const maxim = maximPerCasella * mida;
      const meus = ctx.entitats.filtre((e) => e.tipus === ITEM.BUNYOL && e.dades?.fornId === forn.id);
      forn.dades.temporitzador = (forn.dades.temporitzador ?? 0) + dt * mida;
      let creats = 0;
      while (forn.dades.temporitzador >= segons) {
        forn.dades.temporitzador -= segons;
        if (meus.length + creats >= maxim) { forn.dades.temporitzador = 0; break; }
        if (!this._crearBunyol(forn)) { forn.dades.temporitzador = 0; break; }
        creats++;
      }
    }
  }

  /** La Perola es regenera a poc a poc (L3 la colpejarà). */
  _regenerarPerola(dt) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    for (const perola of ctx.sales.perTipus(SALA.PEROLA, BANDOL.MONSTRES)) {
      const maxim = eq.perola?.vida ?? 3000;
      perola.dades.vida = Math.min(maxim,
        (perola.dades.vida ?? maxim) + (eq.perola?.regeneracioPerSegon ?? 2) * dt);
    }
  }

  /** Bunyols que s'han quedat sense Forn (venut) desapareixen. */
  _netejarBunyols() {
    const { ctx } = this;
    for (const e of ctx.entitats.perTipus(ITEM.BUNYOL)) {
      // Els bunyols que pose un altre mòdul (L3/L4) sense «fornId» no es toquen.
      if (!e.dades?.fornId) continue;
      const forn = ctx.sales.get(e.dades.fornId);
      if (!forn || forn.tipus !== SALA.FORN) ctx.entitats.eliminar(e.id);
    }
    // L3: la paella bruta desapareix quan el Forn torna a estar net.
    const ara = ctx.estat.temps.sim;
    for (const p of ctx.entitats.perTipus(ITEM.PAELLA)) {
      const forn = ctx.sales.get(p.dades?.fornId);
      if (!forn || forn.tipus !== SALA.FORN || (forn.dades?.empastifatFins ?? 0) <= ara) {
        ctx.entitats.eliminar(p.id);
      }
    }
  }

  tick(dt) {
    this._refresc -= dt;
    if (this._refresc <= 0) {
      this._refresc = this.cfg.segonsRefrescJacos;
      this.assignarJacos();
      this._netejarBunyols();
      this._assegurarBunyolsInicials();
    }
    this._produirBunyols(dt);
    this._regenerarPerola(dt);
  }
}

const salesLogica = {
  id: 'jugabilitat.sales_logica',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new SalesLogica(ctx);
    ctx.serveis.registrar('joc.sales_logica', this.api);
    const refrescar = () => { this.api._refresc = 0; };
    for (const ev of [EV.SALA_CREADA, EV.SALA_CANVIADA, EV.SALA_ELIMINADA, EV.JOC_INICI]) {
      ctx.bus.on(ev, refrescar);
    }
    this.api.assignarJacos();
    this.api._assegurarBunyolsInicials();
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default salesLogica;
