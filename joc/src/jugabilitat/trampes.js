/**
 * Pirotècnia: plànols, fabricació al Taller, instal·lació i trampes (L4 + E1).
 * Propietari: ELENA.
 *
 * Flux complet (F.9, estil Dungeon Keeper 2):
 *   1. `posarPlanol()` cobra un plànol de trampa o de porta i el posa en cua.
 *   2. El Taller acumula els `puntsFabricacio` que deixen els Dimonis Xicotets
 *      i les Quarantamaules a `criatures.js`.
 *   3. El plànol apareix com a `ITEM.PLANOL` amb `dades.llest` i `dades.desti`;
 *      el tauler de l'L1 crea `INSTALAR` i un Butoni el porta al destí.
 *   4. `instalar()` crea la trampa o delega la porta a `joc.portes.instalar()`.
 *
 * `construir()` és la via curta de la tasca E1: valida, cobra i planta la
 * trampa en un pas (sense Taller). Les dos vies comparteixen `potConstruir()`
 * i `_crearTrampa()`, i totes les xifres de joc vénen d'`equilibri.trampes`
 * (o `equilibri.portes` per a les portes).
 *
 * Les quatre trampes: **Masclet** (un BUM d'àrea), **Traca** (cadena pel
 * corredor), **Socarrat** (alenteix) i **Ponentà** (con de foc que socarra,
 * alenteix i empeny). Ningú no mor: `joc.combat.ferir` estabornix els monstres
 * i `joc.herois.derrotar` s'encarrega dels invasors.
 *
 * Servici «joc.trampes»: potConstruir, construir, posarPlanol, fabricacio,
 * cua, pendents, instalar, vendre, instalades.
 */
import {
  EV, MODE, SALA, ITEM, TRAMPA, PORTA, BANDOL, CATEGORIA, ICONA,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

const TIPUS_TRAMPA = Object.values(TRAMPA);
const TIPUS_PORTA = Object.values(PORTA);

/** Configuració de la presentació i dels radis que no són a les fitxes. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.trampes ?? {};
  return {
    radiTreball: c.radiTreball ?? 0.65,
    radiSocarrat: c.radiSocarrat ?? 1.5,
    radiTraca: c.radiTraca ?? 0.9,
    angleCon: c.angleCon ?? 0.7854,
    sacseigMasclet: c.sacseigMasclet ?? 0.4,
    sacseigTraca: c.sacseigTraca ?? 0.35,
    duradaSacseig: c.duradaSacseig ?? 0.2,
    alturaFX: c.alturaFX ?? 0.4,
    vidaTrampa: c.vidaTrampa ?? 1,
    segonsFXFabricacio: c.segonsFXFabricacio ?? 1.5,
    segonsFXPonenta: c.segonsFXPonenta ?? 0.4,
  };
}

function seccio(eq, categoria) {
  return categoria === 'porta' ? eq.portes : eq.trampes;
}

function costDe(eq, categoria, tipus) {
  return seccio(eq, categoria)?.[tipus]?.cost ?? 0;
}

function fabricacioDe(eq, categoria, tipus) {
  return seccio(eq, categoria)?.[tipus]?.fabricacio ?? 0;
}

function categoriaDe(mode, tipus) {
  if (mode === MODE.PORTA || mode === 'porta') return 'porta';
  if (mode === MODE.TRAMPA || mode === 'trampa') return 'trampa';
  return TIPUS_PORTA.includes(tipus) ? 'porta' : 'trampa';
}

function esTipusValid(categoria, tipus) {
  return categoria === 'porta' ? TIPUS_PORTA.includes(tipus) : TIPUS_TRAMPA.includes(tipus);
}

export class Trampes {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._cua = [];
    this._seguentOrdre = 1;
    this._ultimFXFabricacio = -Infinity;
  }

  /** Trampes ja instal·lades. */
  instalades() {
    return this.ctx.entitats.perCategoria(CATEGORIA.TRAMPA);
  }

  /** Files de fabricació pendents (la primera és la que rep punts). */
  cua() {
    return this._cua.map((o) => ({
      id: o.id, categoria: o.categoria, tipus: o.tipus,
      punts: o.punts, fabricacio: o.fabricacio, desti: Object.assign({}, o.desti),
    }));
  }

  pendents() {
    return this._cua.length;
  }

  /** Progrés de la fabricació actual per al panell de Pirotècnia. */
  fabricacio() {
    const o = this._cua[0];
    if (!o) return null;
    return {
      tipus: o.tipus, categoria: o.categoria,
      punts: o.punts, cost: o.fabricacio,
      percentatge: Math.min(100, Math.round((100 * o.punts) / Math.max(1, o.fabricacio))),
      desti: Object.assign({}, o.desti),
    };
  }

  /** Filtre d'herois actius (ni derrotats, ni al Racó, ni a la Mà). */
  _esHeroi(e) {
    return e.categoria === CATEGORIA.HEROI && e.bandol === BANDOL.HEROIS && e.vida > 0
      && !e.enMa && !e.dades?.derrotat && !e.dades?.estabornit && !e.dades?.alRaco && !e.dades?.fugint;
  }

  /** Casella lliure de trampes, portes i plànols (ignora el plànol que s'instal·la). */
  _casellaLliure(x, z, ignorarId = null) {
    for (const e of this.ctx.entitats.totes()) {
      if (e.id === ignorarId || e.enMa || e.dades?.portatPer) continue;
      if (e.categoria !== CATEGORIA.TRAMPA && e.categoria !== CATEGORIA.PORTA
        && e.tipus !== ITEM.PLANOL) continue;
      if (Math.floor(e.x) === Math.floor(x) && Math.floor(e.z) === Math.floor(z)) return false;
    }
    return !this._cua.some((o) => o.desti.x === Math.floor(x) && o.desti.z === Math.floor(z));
  }

  _casellaValida(x, z) {
    const { mapa } = this.ctx;
    return mapa.dins(x, z) && mapa.revelat(x, z)
      && mapa.esCaminable(x, z) && !mapa.bloquejat(x, z)
      && !mapa.salaId(x, z) && mapa.esSolDe(x, z, BANDOL.MONSTRES);
  }

  /** Validació per a la UI i per a `posarPlanol`. */
  potConstruir(categoria, tipus, x, z) {
    const { ctx } = this;
    const cat = categoriaDe(categoria, tipus);
    const no = (motiu) => ({ ok: false, motiu });
    if (cat !== 'trampa' && cat !== 'porta') return no('ui.no_es_pot_construir');
    if (!esTipusValid(cat, tipus)) return no('ui.no_es_pot_construir');
    if (categoria === MODE.PORTA && cat !== 'porta') return no('ui.no_es_pot_construir');
    if (categoria === MODE.TRAMPA && cat !== 'trampa') return no('ui.no_es_pot_construir');
    if (!ctx.serveis.obtenir('joc.construccio')?.desbloquejat(cat, tipus)) return no('ui.bloquejat');
    const cx = Math.floor(x), cz = Math.floor(z);
    if (!this._casellaValida(cx, cz) || !this._casellaLliure(cx, cz)) return no('ui.no_es_pot_construir');
    if (ctx.estat.recursos.caramels < costDe(ctx.dades.equilibri, cat, tipus)) return no('ui.no_hi_ha_prou');
    return { ok: true, motiu: null };
  }

  /** Paga i posa en cua un plànol; el Taller el fabricarà. */
  posarPlanol(tipus, x, z, mode = null) {
    const { ctx } = this;
    const categoria = categoriaDe(mode, tipus);
    const validacio = this.potConstruir(mode ?? categoria, tipus, x, z);
    if (!validacio.ok) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return false;
    }
    const cost = costDe(ctx.dades.equilibri, categoria, tipus);
    if (!ctx.gastar({ caramels: cost }, 'planol')) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return false;
    }
    const ordre = {
      id: this._seguentOrdre++,
      categoria, tipus,
      desti: { x: Math.floor(x), z: Math.floor(z) },
      cost,
      fabricacio: fabricacioDe(ctx.dades.equilibri, categoria, tipus),
      punts: 0,
    };
    this._cua.push(ordre);
    ctx.bus.emit(EV.SO, { nom: 'construir', x: ordre.desti.x, z: ordre.desti.z });
    ctx.bus.emit(EV.FX, {
      tipus: 'pols', x: ordre.desti.x + 0.5, y: 0.3, z: ordre.desti.z + 0.5,
    });
    ctx.log('jugabilitat.trampes', 'plànol en cua', categoria, tipus, ordre.id);
    return true;
  }

  /** Punts de fabricació per segon de les criatures que treballen al Taller. */
  _puntsFabricacio() {
    let total = 0;
    for (const m of this.ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.bandol !== BANDOL.MONSTRES || m.enMa || m.dades?.estabornit) continue;
      if (!m.dades?.fabricant) continue;
      total += Math.max(0, m.dades.puntsFabricacio ?? 0);
    }
    return total;
  }

  /** Avança la primera comanda de la cua i crea el `planol` quan està llest. */
  _fabricar(dt) {
    const { ctx } = this;
    const ordre = this._cua[0];
    if (!ordre) return;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    const tallers = logica?.actives(SALA.TALLER) ?? [];
    if (!tallers.length) return;
    const punts = this._puntsFabricacio() * dt;
    if (punts <= 0) return;
    ordre.punts += punts;
    const ara = ctx.estat.temps.sim;
    if (ara - this._ultimFXFabricacio >= this.cfg.segonsFXFabricacio) {
      this._ultimFXFabricacio = ara;
      const taller = tallers[0];
      const c = taller.caselles[0] ?? { x: 24, z: 24 };
      ctx.bus.emit(EV.FX, {
        tipus: 'espurnes', x: c.x + 0.5, y: this.cfg.alturaFX, z: c.z + 0.5,
      });
    }
    if (ordre.punts < ordre.fabricacio) return;
    this._cua.shift();
    this._crearPlanol(ordre, tallers);
  }

  /** Deixa el plànol fabricat en una casella utilitzable del Taller. */
  _crearPlanol(ordre, tallers) {
    const { ctx } = this;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    let lloc = null;
    for (const taller of tallers) {
      const caselles = logica?.casellesUtilitzables(taller) ?? [];
      if (caselles.length) { lloc = ctx.atzar.triar(caselles); break; }
    }
    // Sense cap casella lliure, la comanda torna a la cua sense perdre punts.
    if (!lloc) { ordre.punts = ordre.fabricacio; this._cua.unshift(ordre); return null; }
    const planol = ctx.entitats.crear(ITEM.PLANOL, {
      x: lloc.x + 0.5, z: lloc.z + 0.5,
      dades: {
        llest: true, instalat: false,
        categoria: ordre.categoria, tipus: ordre.tipus,
        desti: Object.assign({}, ordre.desti),
        cost: ordre.cost, ordreId: ordre.id,
        portatPer: null,
      },
    });
    ctx.bus.emit(EV.SO, { nom: 'construir', x: planol.x, z: planol.z });
    ctx.bus.emit(EV.FX, {
      tipus: 'estrelles', x: planol.x, y: this.cfg.alturaFX, z: planol.z,
    });
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    ctx.log('jugabilitat.trampes', 'plànol llest', ordre.tipus, planol.id);
    return planol;
  }

  /** Crea una trampa instal·lada a la casella. */
  _crearTrampa(tipus, x, z) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.trampes?.[tipus];
    if (!cfg) return null;
    const vida = this.cfg.vidaTrampa;
    return ctx.entitats.crear(tipus, {
      x: x + 0.5, z: z + 0.5, vida, vidaMax: vida, bandol: BANDOL.MONSTRES,
      dades: {
        tipusTrampa: tipus, usosRestants: cfg.usos ?? 1,
        recarregaFins: 0, activaFins: 0, direccio: null, ultimFX: -Infinity,
      },
    });
  }

  /** El Butoni ha deixat el plànol al destí: instal·la o cancel·la. */
  instalar(b, planol, desti) {
    const { ctx } = this;
    if (!planol || planol.tipus !== ITEM.PLANOL || !planol.dades?.llest) return false;
    const categoria = planol.dades.categoria ?? 'trampa';
    const tipus = planol.dades.tipus;
    const x = Math.floor(desti?.x ?? planol.x);
    const z = Math.floor(desti?.z ?? planol.z);
    if (!this._casellaValida(x, z) || !this._casellaLliure(x, z, planol.id)) {
      this._cancelarPlanol(planol, x, z);
      return false;
    }
    let creat = null;
    if (categoria === 'porta') {
      creat = ctx.serveis.obtenir('joc.portes')?.instalar(planol, { x, z }) ?? null;
    } else {
      creat = this._crearTrampa(tipus, x, z);
    }
    if (!creat) {
      this._cancelarPlanol(planol, x, z);
      return false;
    }
    ctx.entitats.eliminar(planol.id);
    ctx.bus.emit(EV.SO, { nom: 'construir', x, z });
    ctx.bus.emit(EV.FX, {
      tipus: 'espurnes', x: x + 0.5, y: this.cfg.alturaFX, z: z + 0.5,
    });
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    ctx.log('jugabilitat.trampes', 'instal·lat', categoria, tipus, creat.id, x, z);
    return true;
  }

  /** Desti ja no vàlid: torna la meitat del cost i lleva el plànol. */
  _cancelarPlanol(planol, x, z) {
    const { ctx } = this;
    const cost = planol.dades?.cost
      ?? costDe(ctx.dades.equilibri, planol.dades?.categoria ?? 'trampa', planol.dades?.tipus);
    ctx.bus.emit(EV.SO, { nom: 'error', x, z });
    this._retornar(planol, cost);
    ctx.log('jugabilitat.trampes', 'plànol cancel·lat', planol.dades?.tipus);
  }

  /** Ven un plànol, una trampa o una porta. */
  vendre(objecte) {
    const { ctx } = this;
    if (!objecte || !ctx.entitats.existix(objecte.id)) return false;
    if (objecte.tipus === ITEM.PLANOL) {
      const cost = objecte.dades?.cost ?? costDe(this.ctx.dades.equilibri,
        objecte.dades?.categoria ?? 'trampa', objecte.dades?.tipus);
      return this._retornar(objecte, cost);
    }
    if (objecte.categoria === CATEGORIA.PORTA) {
      const portes = ctx.serveis.obtenir('joc.portes');
      if (portes?.vendre) return !!portes.vendre(objecte);
    }
    if (objecte.categoria !== CATEGORIA.TRAMPA) return false;
    return this._retornar(objecte, costDe(this.ctx.dades.equilibri, 'trampa', objecte.tipus));
  }

  /** Ven qualsevol cosa de la pirotècnia i torna el 50 % del cost. */
  _retornar(ent, cost) {
    const { ctx } = this;
    const retorn = Math.floor(cost * (ctx.dades.equilibri.sales?.retornVenda ?? 0.5));
    const x = Math.floor(ent.x), z = Math.floor(ent.z);
    ctx.entitats.eliminar(ent.id);
    ctx.canviarRecursos({ caramels: retorn }, 'vendre');
    ctx.bus.emit(EV.SO, { nom: 'vendre', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.3, z: z + 0.5 });
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    return true;
  }

  /** Heroi actiu damunt de la trampa. */
  _heroiAl(t) {
    return this.ctx.entitats.mesProxima(t.x, t.z, this.cfg.radiTreball,
      (e) => this._esHeroi(e));
  }

  /** Dany en un radi, ignorant la reducció frontal de la Fallera. */
  _ferirRadi(t, dany, radi, atordir) {
    const combat = this.ctx.serveis.obtenir('joc.combat');
    if (!combat || dany <= 0) return;
    for (const h of this.ctx.entitats.aprop(t.x, t.z, radi, (e) => this._esHeroi(e))) {
      combat.ferir(h, dany, null, { ignoraFrontal: true, font: t.tipus });
      if (atordir > 0) combat.atordir(h, atordir);
    }
  }

  /** B15: impacte de domini (no FX), una vegada per gegant i activació. */
  _impactarGegants(x, z, radi, id, potencia) {
    if (!id || radi <= 0) return;
    const gegants = this.ctx.serveis.obtenir('joc.tombatossals');
    const b16 = this.ctx.serveis.obtenir('joc.b16');
    if (typeof gegants?.actors !== 'function' || typeof gegants?.aplicarImpacte !== 'function') return;
    for (const g of gegants.actors()) {
      if (!g || g.visible === false || g.dades?.fora || g.dades?.alCau
        || g.dades?.estat === 'reclutat' || (b16?.actiu && !b16.potImpactar(g))) continue;
      if (Math.hypot(g.x - x, g.z - z) <= radi) {
        gegants.aplicarImpacte(g, { id, potencia });
      }
    }
  }

  /** Masclet: un sol ús, dany en àrea i estaborniment. */
  _masclet(t, cfg, idActivacio = null) {
    const { ctx } = this;
    ctx.bus.emit(EV.SO, { nom: 'masclet', x: t.x, z: t.z });
    ctx.bus.emit(EV.FX, { tipus: 'explosio', x: t.x, y: this.cfg.alturaFX, z: t.z });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, {
      intensitat: this.cfg.sacseigMasclet, durada: this.cfg.duradaSacseig,
    });
    this._ferirRadi(t, cfg.dany ?? 0, cfg.radi ?? 0, cfg.atordir ?? 0);
    this._impactarGegants(t.x, t.z, cfg.radi ?? 0, idActivacio, 40);
  }

  /** Direcció del corredor: cap a l'heroi si és clar, sinó la més llarga. */
  _direccioCorredor(t, heroi, llargada) {
    const dx = heroi.x - t.x, dz = heroi.z - t.z;
    if (Math.abs(dx) > Math.abs(dz) && Math.abs(dx) > 0.1) return { dx: dx > 0 ? 1 : -1, dz: 0 };
    if (Math.abs(dz) > 0.1) return { dx: 0, dz: dz > 0 ? 1 : -1 };
    let millor = { dx: 1, dz: 0 }, max = 0;
    for (const c of [{ dx: 1, dz: 0 }, { dx: -1, dz: 0 }, { dx: 0, dz: 1 }, { dx: 0, dz: -1 }]) {
      let n = 0;
      while (n < llargada) {
        const x = Math.floor(t.x) + c.dx * (n + 1), z = Math.floor(t.z) + c.dz * (n + 1);
        if (!this.ctx.mapa.dins(x, z) || !this.ctx.mapa.esCaminable(x, z)) break;
        n++;
      }
      if (n > max) { max = n; millor = c; }
    }
    return millor;
  }

  /** Traca: explosions en cadena per un corredor de `llargada` caselles. */
  _traca(t, heroi, cfg, idActivacio = null) {
    const { ctx } = this;
    const llargada = cfg.llargada ?? 0;
    const dir = this._direccioCorredor(t, heroi, llargada);
    const afectats = new Set();
    const combat = ctx.serveis.obtenir('joc.combat');
    ctx.bus.emit(EV.SO, { nom: 'traca', x: t.x, z: t.z });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, {
      intensitat: this.cfg.sacseigTraca, durada: this.cfg.duradaSacseig,
    });
    for (let i = 0; i < llargada; i++) {
      const x = Math.floor(t.x) + dir.dx * i;
      const z = Math.floor(t.z) + dir.dz * i;
      if (!ctx.mapa.dins(x, z) || !ctx.mapa.esCaminable(x, z)) break;
      ctx.bus.emit(EV.FX, {
        tipus: 'traca', x: x + 0.5, y: this.cfg.alturaFX, z: z + 0.5,
      });
      this._impactarGegants(x + 0.5, z + 0.5, this.cfg.radiTraca, idActivacio, 25);
      for (const h of ctx.entitats.aprop(x + 0.5, z + 0.5, this.cfg.radiTraca,
        (e) => this._esHeroi(e))) {
        if (afectats.has(h.id)) continue;
        afectats.add(h.id);
        combat?.ferir(h, cfg.dany ?? 0, null, { ignoraFrontal: true, font: t.tipus });
      }
    }
  }

  /** Socarrat: sense dany, però alenteix els herois propers. */
  _socarrat(t, cfg) {
    const { ctx } = this;
    ctx.bus.emit(EV.SO, { nom: 'cop', x: t.x, z: t.z });
    ctx.bus.emit(EV.FX, { tipus: 'enganxos', x: t.x, y: this.cfg.alturaFX, z: t.z });
    for (const h of ctx.entitats.aprop(t.x, t.z, this.cfg.radiSocarrat,
      (e) => this._esHeroi(e))) {
      this._alentir(h, cfg.alentir ?? 0, cfg.durada ?? 0);
    }
  }

  /** Marca un heroi com a alentit; `herois.velocitat()` aplica la fracció. */
  _alentir(heroi, fraccio, segons) {
    if (!heroi || fraccio <= 0 || segons <= 0) return;
    const ara = this.ctx.estat.temps.sim;
    heroi.dades.alentit = Math.max(heroi.dades.alentit ?? 0, fraccio);
    heroi.dades.alentitFins = Math.max(heroi.dades.alentitFins ?? 0, ara + segons);
    const icones = heroi.icones ?? (heroi.icones = []);
    if (!icones.includes(ICONA.ENGANXAT)) icones.push(ICONA.ENGANXAT);
  }

  /** arrenca la Ponentà: un con de foc que dura `cfg.durada` segons. */
  _iniciarPonenta(t, heroi, cfg) {
    const dx = heroi.x - t.x, dz = heroi.z - t.z;
    const d = Math.hypot(dx, dz) || 1;
    t.dades.direccio = { dx: dx / d, dz: dz / d };
    t.dades.activaFins = this.ctx.estat.temps.sim + (cfg.durada ?? 0);
    t.dades.ultimFX = -Infinity;
  }

  /** Aplica el dany per segon i l'alentiment dins del con. */
  _ponenta(t, dt, inici) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.trampes?.[t.tipus] ?? {};
    const dir = t.dades.direccio ?? { dx: 0, dz: 1 };
    const cosLimit = Math.cos(this.cfg.angleCon);
    const radi = cfg.abast ?? 0;
    const combat = ctx.serveis.obtenir('joc.combat');
    const ara = ctx.estat.temps.sim;
    for (const h of ctx.entitats.aprop(t.x, t.z, radi, (e) => this._esHeroi(e))) {
      const vx = h.x - t.x, vz = h.z - t.z;
      const dist = Math.hypot(vx, vz) || 1;
      if ((vx * dir.dx + vz * dir.dz) / dist < cosLimit) continue;
      combat?.ferir(h, (cfg.danyPerSegon ?? 0) * dt, null, {
        ignoraFrontal: true, font: t.tipus,
      });
      this._alentir(h, cfg.alentir ?? 0, Math.max(cfg.durada ?? 0, dt));
      // El vent empeny cap enfora del con. La força ix de la mateixa fitxa
      // (abast / durada = caselles per segon) per no inventar xifres noves.
      combat?.espentar(h, vx, vz, this._forcaPonenta(cfg) * dt);
    }
    if (inici || ara - (t.dades.ultimFX ?? -Infinity) >= this.cfg.segonsFXPonenta) {
      t.dades.ultimFX = ara;
      ctx.bus.emit(EV.SO, { nom: 'foc', x: t.x, z: t.z });
      ctx.bus.emit(EV.FX, {
        tipus: 'foc', x: t.x, y: this.cfg.alturaFX, z: t.z,
      });
    }
  }

  /** Caselles per segon que empeny la Ponentà (abast repartit en la durada). */
  _forcaPonenta(cfg) {
    if (cfg.empenta > 0) return cfg.empenta;
    const abast = cfg.abast ?? 0;
    const durada = cfg.durada ?? 0;
    return durada > 0 ? abast / durada : abast;
  }

  /**
   * Via curta (tasca E1): valida, cobra i planta la trampa o la porta en un pas.
   * `construir('trampa', tipus, x, z)`, `construir('porta', tipus, x, z)` o
   * `construir(tipus, x, z)`.
   */
  construir(categoria, tipus, x, z) {
    const { ctx } = this;
    let cat = categoria;
    let t = tipus;
    let cx = x;
    let cz = z;
    if (typeof tipus === 'number') { cat = 'trampa'; t = categoria; cx = tipus; cz = x; }
    const validacio = this.potConstruir(cat, t, cx, cz);
    if (!validacio.ok) {
      ctx.bus.emit(EV.SO, { nom: 'error', x: cx, z: cz });
      return null;
    }
    const classe = categoriaDe(cat, t);
    const cost = costDe(ctx.dades.equilibri, classe, t);
    if (!ctx.gastar({ caramels: cost }, 'construir')) {
      ctx.bus.emit(EV.SO, { nom: 'error', x: cx, z: cz });
      return null;
    }
    const fx = Math.floor(cx);
    const fz = Math.floor(cz);
    let creat = null;
    if (classe === 'porta') {
      creat = ctx.serveis.obtenir('joc.portes')?.instalar({ dades: { tipus: t } }, { x: fx, z: fz }) ?? null;
    } else {
      creat = this._crearTrampa(t, fx, fz);
    }
    if (!creat) {
      ctx.canviarRecursos({ caramels: cost }, 'construir');
      ctx.bus.emit(EV.SO, { nom: 'error', x: fx, z: fz });
      return null;
    }
    ctx.bus.emit(EV.SO, { nom: 'construir', x: fx, z: fz });
    ctx.bus.emit(EV.FX, {
      tipus: 'espurnes', x: fx + 0.5, y: this.cfg.alturaFX, z: fz + 0.5,
    });
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    ctx.log('jugabilitat.trampes', 'construïda', classe, t, creat.id, fx, fz);
    return creat;
  }

  /** Consumeix un ús i dispara la trampa que toca. */
  _activar(t, heroi, cfg, dt) {
    const ara = this.ctx.estat.temps.sim;
    t.dades.usosRestants = (t.dades.usosRestants ?? cfg.usos ?? 1) - 1;
    t.dades.recarregaFins = ara + (cfg.recarrega ?? 0);
    const idActivacio = `trampa:${t.id}:${t.dades.usosRestants}`;
    switch (t.tipus) {
      case TRAMPA.MASCLET: this._masclet(t, cfg, idActivacio); break;
      case TRAMPA.TRACA: this._traca(t, heroi, cfg, idActivacio); break;
      case TRAMPA.SOCARRAT: this._socarrat(t, cfg); break;
      case TRAMPA.PONENTA:
        this._iniciarPonenta(t, heroi, cfg);
        this._ponenta(t, dt, true);
        return; // la Ponentà es consumeix quan acaba el seu con
      default: break;
    }
    if ((t.dades.usosRestants ?? 0) <= 0) this._consumir(t);
  }

  /** La trampa s'ha gastat: desapareix sense soroll de venda. */
  _consumir(t) {
    const { ctx } = this;
    const x = Math.floor(t.x), z = Math.floor(t.z);
    ctx.entitats.eliminar(t.id);
    ctx.bus.emit(EV.SO, { nom: 'vendre', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'fum', x: x + 0.5, y: 0.3, z: z + 0.5 });
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    ctx.log('jugabilitat.trampes', 'trampa consumida', t.tipus, x, z);
  }

  /** En B16 el gegant és qui trepitja la pólvora; cap heroi no fa falta al voltant. */
  _gegantAl(t) {
    const b16 = this.ctx.serveis.obtenir('joc.b16');
    const gegants = this.ctx.serveis.obtenir('joc.tombatossals');
    if (!b16?.actiu || typeof gegants?.actors !== 'function') return null;
    return gegants.actors().find((g) => b16.potImpactar(g) && !g.dades?.fora && !g.dades?.alCau
      && g.dades?.estat !== 'reclutat'
      && Math.hypot(g.x - t.x, g.z - t.z) <= this.cfg.radiTreball) ?? null;
  }

  /** Dispara les trampes instal·lades i mantín la Ponentà activa. */
  _disparar(dt) {
    const { ctx } = this;
    const ara = ctx.estat.temps.sim;
    for (const t of this.instalades()) {
      const cfg = ctx.dades.equilibri.trampes?.[t.tipus];
      if (!cfg || !t.dades) continue;
      const d = t.dades;
      if (t.tipus === TRAMPA.PONENTA && (d.activaFins ?? 0) > ara) {
        this._ponenta(t, dt, false);
        continue;
      }
      if ((d.usosRestants ?? 0) <= 0) { this._consumir(t); continue; }
      if ((d.recarregaFins ?? 0) > ara) continue;
      const blanc = this._heroiAl(t) ?? this._gegantAl(t);
      if (!blanc) continue;
      this._activar(t, blanc, cfg, dt);
    }
  }

  tick(dt) {
    this._fabricar(dt);
    this._disparar(dt);
  }
}

const trampes = {
  id: 'jugabilitat.trampes',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Trampes(ctx);
    ctx.serveis.registrar('joc.trampes', this.api);
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default trampes;
