/**
 * Les feines de veritat dels Butonis. Propietari: ELENA (L1).
 *
 * Fitxer separat de butonis.js per respectar el límit de 600 línies: ací viuen
 * els efectes de cavar, colonitzar, fortificar, recollir, carregar i descarregar.
 * La màquina d'estats (butonis.js) crida «executarTasca» i els mètodes d'entrega.
 * Res de Three.js ni de DOM: tot passa pel mapa, les sales, les entitats i el bus.
 */
import {
  EV, TERRENY, BANDOL, SALA, ITEM, ANIM, CATEGORIA, PORTA,
} from '../nucli/contracte.js';
import { TASCA } from './tasques.js';
import { casellaDe } from './cami.js';
import { emetreAlerta } from './economia.js';

const PORTES_CONEGUDES = new Set(Object.values(PORTA));

/** El que porta el Butoni és un plànol de porta (no de trampa). */
function esPorta(portat, tr) {
  if (tr?.categoria === 'porta' || tr?.categoria === CATEGORIA.PORTA) return true;
  if (portat?.categoria === CATEGORIA.PORTA) return true;
  const tipus = portat?.tipus ?? portat?.dades?.tipus ?? tr?.tipus;
  return PORTES_CONEGUDES.has(tipus);
}

/**
 * E13: quan un Butoni deixa un plànol, el mòdul de feines NO instal·la.
 * Delega `joc.portes` / `joc.trampes`. Si no hi ha servici, torna false
 * i el cridador marca el plànol com a instalat (no-op de la fitxa).
 */
function instalarPlanol(ctx, b, portat, desti, tr) {
  const portes = ctx.serveis.obtenir('joc.portes');
  const trampes = ctx.serveis.obtenir('joc.trampes');
  const tipus = portat?.tipus ?? portat?.dades?.tipus ?? tr?.tipus;
  try {
    if (esPorta(portat, tr)) {
      if (typeof portes?.instalar === 'function') return !!portes.instalar(portat, desti);
      if (typeof portes?.construir === 'function') return !!portes.construir(tipus, desti.x, desti.z);
      if (typeof trampes?.construir === 'function') {
        return !!trampes.construir('porta', tipus, desti.x, desti.z);
      }
      if (typeof trampes?.instalar === 'function') return !!trampes.instalar(b, portat, desti);
      return false;
    }
    if (typeof trampes?.instalar === 'function') return !!trampes.instalar(b, portat, desti);
    if (typeof trampes?.construir === 'function') {
      return !!trampes.construir('trampa', tipus, desti.x, desti.z);
    }
    return false;
  } catch (e) {
    ctx.log?.('jugabilitat.feines', 'instal·lar plànol ha petat', e?.message);
    return false;
  }
}

/**
 * Les feines són una extensió de l'API de Butonis: els getters eviten duplicar
 * referències a serveis que es poden registrar més tard.
 */
export class Feines {
  /** @param {Butonis} api */
  constructor(api) { this.api = api; }

  get ctx() { return this.api.ctx; }
  get cfg() { return this.api.cfg; }
  get tauler() { return this.api.tauler; }
  get camins() { return this.api.camins; }
  get economia() { return this.api.economia; }

  /** Guarda una pila de caramels a terra quan no caben al magatzem. */
  deixarPila(b, quantitat, robats = Math.min(quantitat, Math.max(0, b.dades?.caramelsRobatori ?? 0))) {
    if (quantitat <= 0) return;
    const { mapa, entitats, bus } = this.ctx;
    const c = casellaDe(b);
    let desti = null;
    for (const v of [{ x: c.x, z: c.z }, ...mapa.veins8(c.x, c.z)]) {
      if (mapa.esCaminable(v.x, v.z)) { desti = v; break; }
    }
    if (!desti) return;
    const robatsNets = Math.min(quantitat, Math.max(0, Number(robats) || 0));
    const pila = entitats.crear(ITEM.CARAMELS, {
      x: desti.x + 0.5, z: desti.z + 0.5,
      // `robada` manté M-04; `robats` manté la quantitat que B14 pot recuperar.
      dades: { quantitat, robada: robatsNets > 0, robats: robatsNets },
    });
    bus.emit(EV.FX, { tipus: 'caramels', x: pila.x, y: 0.3, z: pila.z });
    this.tauler?.invalidar();
  }

  /** Comença el viatge al Sac (manté la tasca reservada). */
  iniciarEntrega(b) {
    const desti = this.economia?.magatzemProper(b);
    if (!desti) return;
    b.dades.entrega = true;
    b.dades.entregaDesti = desti;
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
    b.portant = { tipus: 'caramels', quantitat: b.dades.caramels };
    b.anim = ANIM.PORTAR;
    b.dades.estatText = 'estat.portant';
    this.ctx.bus.emit(EV.SO, { nom: 'caramels', x: b.x, z: b.z });
  }

  /** Camina cap al Sac i deposita la càrrega. */
  executarEntrega(b, dt, velocitat) {
    const desti = b.dades.entregaDesti ?? this.economia?.magatzemProper(b);
    if (!desti) {
      this.deixarPila(b, b.dades.caramels);
      b.dades.caramels = 0;
      b.dades.caramelsRobatori = 0;
      b.portant = null;
      b.dades.entrega = false;
      return;
    }
    const robatsB14 = this.ctx.dades.nivell?.id === 'peniscola' && (b.dades.caramelsRobatori ?? 0) > 0;
    const opcions = robatsB14 ? { ignoraBoira: true, parcial: false } : {};
    const res = this.api.apropar(b, desti, opcions, `entrega:${desti.x},${desti.z}`,
      dt, velocitat * this.cfg.velocitatCarregat, this.cfg.distanciaCasella);
    b.anim = ANIM.PORTAR;
    b.dades.estatText = 'estat.portant';
    if (res !== 'aprop') return;
    const { bus } = this.ctx;
    const carrega = Math.max(0, Number(b.dades.caramels) || 0);
    const robatsCarrega = Math.min(carrega, Math.max(0, Number(b.dades.caramelsRobatori) || 0));
    const guardats = this.economia?.dipositar(carrega,
      b.dades.origenCaramels ?? 'cavar') ?? 0;
    const restants = carrega - guardats;
    // Es diposita primer la part normal. Així, si el Sac només admet una part,
    // la porció robada que queda a terra continua marcada i recuperable.
    const normals = carrega - robatsCarrega;
    const robatsRestants = Math.min(restants,
      Math.max(0, robatsCarrega - Math.max(0, guardats - normals)));
    bus.emit(EV.FX, { tipus: 'caramels', x: b.x, y: 0.4, z: b.z });
    bus.emit(EV.SO, { nom: 'caramels', x: desti.x, z: desti.z });
    if (restants > 0) {
      this.deixarPila(b, restants, robatsRestants);
      emetreAlerta(this.ctx, 'sac_ple', desti.x, desti.z);
    }
    b.dades.caramels = 0;
    // La part no depositada ja viatja amb la pila; no duplicar-ne el comptador.
    b.dades.caramelsRobatori = 0;
    b.dades.origenCaramels = null;
    b.portant = null;
    b.dades.entrega = false;
    b.dades.entregaDesti = null;
    b.dades.ultimTreball = this.ctx.estat.temps.sim;
    b.anim = ANIM.REPOS;
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
    // Si no hi havia tasca (pila recol·lectada), el tauler tornarà a assignar.
    if (!this.tauler?.tascaDe(b)) this.tauler?.alliberar(b);
  }

  /** Porta un estabornit o un plànol al seu destí. */
  executarTransport(b, dt, velocitat) {
    const tr = b.dades.transport;
    if (!tr) { b.portant = null; return; }
    const portat = this.ctx.entitats.get(tr.id);
    if (!portat) { b.dades.transport = null; b.portant = null; return; }
    const res = this.api.apropar(b, tr.desti, {}, `transport:${tr.desti.x},${tr.desti.z}`,
      dt, velocitat * this.cfg.velocitatCarregat, this.cfg.distanciaCasella);
    portat.x = b.x; portat.z = b.z; portat.y = this.cfg.alcadaPortar;
    b.anim = ANIM.PORTAR;
    b.dades.estatText = 'estat.portant';
    if (res !== 'aprop') return;
    const { bus } = this.ctx;
    portat.y = 0;
    portat.dades.portatPer = null;
    portat.x = tr.desti.x + 0.5;
    portat.z = tr.desti.z + 0.5;
    if (tr.tipus === 'entitat') {
      portat.dades.rescatat = true;
      portat.anim = ANIM.ESTABORNIT;
      const raco = this.ctx.serveis.obtenir('joc.raco');
      const necessitats = this.ctx.serveis.obtenir('joc.necessitats');
      if (portat.bandol === BANDOL.MONSTRES) necessitats?.rescatar?.(portat);
      else raco?.ingressar?.(portat);
    } else {
      // E13: plànol → joc.portes / joc.trampes (no-op si no hi són).
      if (!instalarPlanol(this.ctx, b, portat, tr.desti, tr)) {
        portat.dades.instalat = true;
        portat.dades.llest = false;
      }
    }
    bus.emit(EV.SO, { nom: 'deixar', x: tr.desti.x, z: tr.desti.z });
    bus.emit(EV.FX, { tipus: 'pols', x: portat.x, y: 0.3, z: portat.z });
    b.dades.transport = null;
    b.portant = null;
    b.anim = ANIM.REPOS;
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
  }

  /** Un colp de pic: efectes i caramels de la veta o del torró. */
  colp(b, t) {
    const { mapa, bus, dades, estat } = this.ctx;
    const eq = dades.equilibri;
    const terreny = mapa.terreny(t.x, t.z);
    bus.emit(EV.FX, { tipus: 'pols', x: t.x + 0.5, y: 0.5, z: t.z + 0.5 });
    bus.emit(EV.SO, { nom: 'cavar', x: t.x, z: t.z });
    if (terreny !== TERRENY.VETA && terreny !== TERRENY.TORRO) return;
    const font = terreny === TERRENY.VETA ? eq.terreny.veta : eq.terreny.torro;
    const espai = (eq.butonis?.capacitatCarrega ?? 150) - b.dades.caramels;
    let quantitat = Math.min(font.caramelsPerColp ?? 0, Math.max(0, espai));
    if (terreny === TERRENY.VETA) quantitat = Math.min(quantitat, mapa.caramels(t.x, t.z));
    if (quantitat <= 0) return;
    b.dades.caramels += quantitat;
    b.dades.ultimTreball = estat.temps.sim;
    b.dades.origenCaramels = 'cavar';
    b.portant = { tipus: 'caramels', quantitat: b.dades.caramels };
    if (terreny === TERRENY.VETA) {
      mapa.posarCaramels(t.x, t.z, Math.max(0, mapa.caramels(t.x, t.z) - quantitat));
      if (!estat.flags['jugabilitat.primeraVeta']) {
        estat.flags['jugabilitat.primeraVeta'] = true;
        bus.emit(EV.MENTORA, { clau: 'mentora.tutorial.veta', prioritat: 2 });
      }
    }
    bus.emit(EV.FX, { tipus: 'caramels', x: t.x + 0.5, y: 0.6, z: t.z + 0.5 });
  }

  /** Cavar una paret marcada (terra, veta, torró o mur propi a desfer). */
  cavar(b, t, dt, impuls) {
    const { mapa, bus, dades, estat } = this.ctx;
    const eq = dades.equilibri;
    const terreny = mapa.terreny(t.x, t.z);
    const feinaBase = terreny === TERRENY.VETA ? eq.terreny.veta.cavar
      : terreny === TERRENY.TORRO ? eq.terreny.torro.cavar
        : terreny === TERRENY.MUR_FORT ? eq.terreny.mur_fort.trencar
          : eq.terreny.terra.cavar;
    b.anim = ANIM.CAVAR;
    b.rot = Math.atan2(t.x + 0.5 - b.x, t.z + 0.5 - b.z);
    b.dades.estatText = 'estat.cavant';
    mapa.posarSalut(t.x, t.z, mapa.salut(t.x, t.z) - dt * impuls);
    b.dades.cop += dt;
    if (b.dades.cop >= this.cfg.segonsCopCavar) {
      b.dades.cop = 0;
      this.colp(b, t);
    }
    if (mapa.salut(t.x, t.z) > 0) return;

    // Veta finita: es torna a cavar mentre queden caramels.
    if (terreny === TERRENY.VETA && mapa.caramels(t.x, t.z) > 0) {
      mapa.posarSalut(t.x, t.z, feinaBase);
      return;
    }
    // Torró infinit: la pedrera no s'esgota; el Butoni fa un descans i torna.
    if (terreny === TERRENY.TORRO && !t.dades?.obrirPas) {
      mapa.posarSalut(t.x, t.z, feinaBase);
      b.dades.torroFins = estat.temps.sim + this.cfg.segonsDescansTorro;
      this.tauler?.alliberar(b);
      return;
    }
    // Terra / mur propi / veta esgotada: sòl neutral que caldrà colonitzar.
    mapa.lot(() => {
      mapa.posarTerreny(t.x, t.z, TERRENY.SOL);
      mapa.posarPropietari(t.x, t.z, BANDOL.NEUTRAL);
      mapa.posarMarca(t.x, t.z, false);
      mapa.posarSalut(t.x, t.z, 0);
    });
    if (mapa.veins8(t.x, t.z).some((v) => !mapa.revelat(v.x, v.z))) mapa.revelarRegio(t.x, t.z);
    bus.emit(EV.FX, { tipus: 'pols', x: t.x + 0.5, y: 0.5, z: t.z + 0.5 });
    bus.emit(EV.SO, { nom: 'cavar', x: t.x, z: t.z });
    // Si la casella excavada toca el Pou, el Pou encara és neutral: cal colonitzar.
    this.tauler?.completar(t);
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
  }

  /** Colonitzar una casella de sòl neutral o enemic. */
  colonitzar(b, t, dt, impuls) {
    const { mapa, sales, bus, estat, dades } = this.ctx;
    b.anim = ANIM.TREBALLAR;
    b.dades.estatText = 'estat.colonitzant';
    b.dades.treball += dt * impuls;
    if (b.dades.treball < dades.equilibri.terreny.colonitzar) return;
    mapa.posarPropietari(t.x, t.z, BANDOL.MONSTRES);
    bus.emit(EV.SO, { nom: 'colonitzar', x: t.x, z: t.z });
    bus.emit(EV.FX, { tipus: 'pols', x: t.x + 0.5, y: 0.2, z: t.z + 0.5 });
    // Toca el Pou? El Pou (i les seues 9 caselles) passa a ser nostre.
    for (const v of mapa.veins8(t.x, t.z)) {
      const sala = sales.aCasella(v.x, v.z);
      if (sala?.tipus === SALA.POU && sala.propietari !== BANDOL.MONSTRES) {
        sales.posarPropietari(sala.id, BANDOL.MONSTRES);
        const c = sales.centre(sala.id) ?? { x: t.x + 0.5, z: t.z + 0.5 };
        bus.emit(EV.FX, { tipus: 'portal', x: c.x, y: 0.4, z: c.z });
        bus.emit(EV.SO, { nom: 'portal', x: Math.floor(c.x), z: Math.floor(c.z) });
        if (!estat.flags['jugabilitat.pouColonitzat']) {
          estat.flags['jugabilitat.pouColonitzat'] = true;
          bus.emit(EV.MENTORA, { clau: 'mentora.tutorial.pou', prioritat: 2 });
        }
      }
    }
    if (mapa.veins8(t.x, t.z).some((v) => !mapa.revelat(v.x, v.z))) mapa.revelarRegio(t.x, t.z);
    this.economia?.invalidarCapacitat();
    this.tauler?.completar(t);
  }

  /** Fortificar una paret de terra que toca sòl propi. */
  fortificar(b, t, dt, impuls) {
    const { mapa, bus, dades } = this.ctx;
    b.anim = ANIM.TREBALLAR;
    b.dades.estatText = 'estat.fortificant';
    b.dades.treball += dt * impuls;
    if (b.dades.treball < dades.equilibri.terreny.fortificar) return;
    mapa.lot(() => {
      mapa.posarTerreny(t.x, t.z, TERRENY.MUR_FORT);
      mapa.posarPropietari(t.x, t.z, BANDOL.MONSTRES);
      mapa.posarSalut(t.x, t.z, dades.equilibri.terreny.mur_fort.trencar);
    });
    bus.emit(EV.SO, { nom: 'fortificar', x: t.x, z: t.z });
    bus.emit(EV.FX, { tipus: 'pols', x: t.x + 0.5, y: 0.6, z: t.z + 0.5 });
    this.tauler?.registrarFortificacio();
    this.tauler?.completar(t);
  }

  /** Recollir una pila de caramels. */
  recollir(b, t) {
    const { entitats, bus, dades, estat } = this.ctx;
    const pila = entitats.get(t.dades.entitatId);
    if (!pila) { this.tauler?.completar(t); return; }
    const capacitat = dades.equilibri.butonis?.capacitatCarrega ?? 150;
    const quantitat = Math.min(pila.dades?.quantitat ?? 0, capacitat - b.dades.caramels);
    if (quantitat > 0) {
      b.dades.caramels += quantitat;
      b.dades.ultimTreball = estat.temps.sim;
      b.dades.origenCaramels = 'recuperar';
      // Les piles M-04 anteriors només tenien `robada:true`; per a no perdre
      // eixa procedència, equival a tota la quantitat que contenia la pila.
      const marcador = Number(pila.dades.robats);
      const robatsDisponibles = Number.isFinite(marcador)
        ? Math.max(0, marcador)
        : (pila.dades.robada === true ? Math.max(0, Number(pila.dades.quantitat) || 0) : 0);
      const robats = Math.min(quantitat, robatsDisponibles);
      b.dades.caramelsRobatori = Math.max(0, Number(b.dades.caramelsRobatori) || 0) + robats;
      pila.dades.robats = Math.max(0, robatsDisponibles - robats);
      pila.dades.robada = pila.dades.robats > 0;
      b.portant = { tipus: 'caramels', quantitat: b.dades.caramels };
      pila.dades.quantitat -= quantitat;
      bus.emit(EV.FX, { tipus: 'caramels', x: pila.x, y: 0.4, z: pila.z });
      bus.emit(EV.SO, { nom: 'caramels', x: pila.x, z: pila.z });
    }
    if ((pila.dades.quantitat ?? 0) <= 0) entitats.eliminar(pila.id);
    this.tauler?.completar(t);
  }

  /** Carregar un estabornit o un plànol. */
  carregar(b, t) {
    const { entitats, bus } = this.ctx;
    const portat = entitats.get(t.dades.entitatId);
    if (!portat) { this.tauler?.completar(t); return; }
    portat.dades.portatPer = b.id;
    b.portant = t.tipus === TASCA.RESCATAR
      ? { tipus: 'entitat', id: portat.id }
      : { tipus: 'item', item: portat.tipus };
    b.dades.transport = {
      tipus: t.tipus === TASCA.RESCATAR ? 'entitat' : 'item',
      id: portat.id, desti: t.dades.desti ?? { x: t.x, z: t.z },
    };
    b.anim = ANIM.PORTAR;
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
    bus.emit(EV.SO, { nom: 'agafar', x: portat.x, z: portat.z });
    bus.emit(EV.FX, { tipus: 'estrelles', x: portat.x, y: 0.5, z: portat.z });
    this.tauler?.completar(t);
  }

  /** Executa la tasca reservada (primer s'hi apropa pel camí calculat). */
  executarTasca(b, t, dt, velocitat, impuls) {
    const solid = t.tipus === TASCA.CAVAR || t.tipus === TASCA.FORTIFICAR;
    const pila = t.tipus === TASCA.RECOLLIR ? this.ctx.entitats.get(t.dades.entitatId) : null;
    const robatsB14 = this.ctx.dades.nivell?.id === 'peniscola'
      && (pila?.dades?.robada === true || Number(pila?.dades?.robats) > 0);
    const opcions = solid ? { adjacent: true } : robatsB14 ? { ignoraBoira: true, parcial: false } : {};
    const clau = `${t.tipus}:${t.x},${t.z}`;
    if (t.tipus === TASCA.CAVAR && this.ctx.mapa.terreny(t.x, t.z) === TERRENY.TORRO
      && this.ctx.estat.temps.sim < (b.dades.torroFins ?? 0)) {
      this.tauler?.alliberar(b);
      return;
    }
    const res = this.api.apropar(b, t, opcions, clau, dt, velocitat,
      solid ? this.cfg.distanciaTreballParet : this.cfg.distanciaCasella);
    if (res !== 'aprop') {
      if (res === 'caminant') {
        b.anim = b.portant?.tipus === 'caramels' ? ANIM.PORTAR : ANIM.CAMINAR;
        b.dades.estatText = b.dades.entrega ? 'estat.portant' : 'estat.treballant';
      } else if (res === 'esperant') b.anim = ANIM.REPOS;
      else if (res === 'bloquejat') {
        // Camí tallat per un mur o una porta: prova una altra feina i torna-hi.
        b.dades.fallides = b.dades.fallides ?? {};
        b.dades.fallides[t.id] = this.ctx.estat.temps.sim + this.cfg.segonsEvitaTasca;
        b.dades.tascaId = null;
        this.tauler?.alliberar(b);
      }
      return;
    }
    switch (t.tipus) {
      case TASCA.CAVAR: this.cavar(b, t, dt, impuls); break;
      case TASCA.COLONITZAR: this.colonitzar(b, t, dt, impuls); break;
      case TASCA.FORTIFICAR: this.fortificar(b, t, dt, impuls); break;
      case TASCA.RECOLLIR: this.recollir(b, t); break;
      case TASCA.RESCATAR:
      case TASCA.INSTALAR: this.carregar(b, t); break;
      default: this.tauler?.completar(t); break;
    }
  }

}
