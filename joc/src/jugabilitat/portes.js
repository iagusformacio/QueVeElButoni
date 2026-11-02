/**
 * Portes de fusta i reixes de ferro (L4 + tasca E2). Propietari: ELENA.
 *
 * Una porta és una ENTITAT de `CATEGORIA.PORTA` damunt d'una casella. Té dos
 * estats —**tancada** (per defecte) i **oberta**— i això canvia la caminabilitat
 * per als invasors:
 *
 *   · **Tancada** per als herois: `esEnemiga()` torna `true`, `camins._cost()`
 *     hi posa `jugabilitat.cami.costPortaEnemiga` i, quan un heroi arriba al
 *     node, `herois._desobstruir()` crida `trencar()` fins que cau.
 *   · **Oberta** per als herois: `esEnemiga()` torna `false` i l'A* hi passa
 *     amb cost 1, com si no hi haguera porta.
 *
 * Els monstres propis (`BANDOL.MONSTRES`) la travessen sempre, oberta o tancada:
 * la porta és seua. Les reixes de ferro són el doble de dures i estan pensades
 * per a barrar el pas als adults (`reixa_ferro` té `vida: 900` a l'equilibri).
 *
 * Cada porta viu en **una sola casella** (`construir()` i `instalar()` fan 1×1).
 * `obrir()`, `tancar()` i `alternar()` emeten `SO clic` i assenyalen el canvi a
 * `joc.camins`, que invalida la memòria cau d'A* en el tick següent.
 *
 * Servici «joc.portes»: a, totes, esEnemiga, caminable, oberta, obrir, tancar,
 * alternar, construir, instalar, ferir, trencar, vendre, vida, estat.
 */
import {
  EV, PORTA, BANDOL, CATEGORIA, ANIM, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Configuració de la lògica; tots els valors poden vindre d'equilibri. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.portes ?? {};
  return {
    multiplicadorDanyHeroi: c.multiplicadorDanyHeroi ?? 2,
    segonsEntreCops: c.segonsEntreCops ?? 0.5,
    sacseig: c.sacseig ?? 0.15,
    duradaSacseig: c.duradaSacseig ?? 0.12,
  };
}

export class Portes {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
  }

  /** Totes les portes instal·lades. */
  totes() {
    return this.ctx.entitats.perCategoria(CATEGORIA.PORTA);
  }

  /** Porta que ocupa una casella (o null). */
  a(x, z) {
    return this.ctx.entitats.filtre((e) => e.categoria === CATEGORIA.PORTA
      && Math.floor(e.x) === Math.floor(x) && Math.floor(e.z) === Math.floor(z))[0] ?? null;
  }

  /** Està oberta? */
  oberta(porta) {
    return !!porta?.dades?.oberta;
  }

  /** Per a un bàndol, la casella de la porta és caminable? */
  caminable(x, z, bandol = BANDOL.HEROIS) {
    const porta = this.a(x, z);
    if (!porta) return true;
    if (porta.dades?.trencada) return true;
    if (bandol === BANDOL.HEROIS) return this.oberta(porta);
    return true; // els monstres propis sempre passen
  }

  /** És una porta enemiga per a qui demana el camí? (només si està tancada) */
  esEnemiga(x, z, bandol) {
    if (bandol !== BANDOL.HEROIS) return false;
    const porta = this.a(x, z);
    return !!porta && !porta.dades?.trencada && !this.oberta(porta);
  }

  /** Canvia l'estat d'una porta i fa que l'A* ho sàpia. */
  _posarOberta(porta, oberta) {
    const { ctx } = this;
    if (!porta || !ctx.entitats.existix(porta.id) || porta.dades?.trencada) return false;
    if (this.oberta(porta) === oberta) return false;
    porta.dades.oberta = oberta;
    const x = Math.floor(porta.x), z = Math.floor(porta.z);
    ctx.bus.emit(EV.SO, { nom: 'clic', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.3, z: z + 0.5 });
    ctx.serveis.obtenir('joc.camins')?.assenyalarCanvi(x, z);
    ctx.serveis.obtenir('joc.tasques')?.invalidar();
    return true;
  }

  /** Obri la porta (els invasors hi passen). */
  obrir(porta) { return this._posarOberta(porta, true); }

  /** Tanca la porta (els invasors l'han de trencar). */
  tancar(porta) { return this._posarOberta(porta, false); }

  /** Obri si està tancada i tanca si està oberta. */
  alternar(porta) { return this._posarOberta(porta, !this.oberta(porta)); }

  /** Vida actual d'una porta. */
  vida(porta) {
    return porta?.vida ?? 0;
  }

  /** Casella pròpia, revelada, caminable, sense res i sense sala. */
  _casellaValida(x, z, ignorarId = null) {
    const { ctx } = this;
    const { mapa } = ctx;
    if (!mapa.dins(x, z) || !mapa.revelat(x, z)) return false;
    if (!mapa.esCaminable(x, z) || mapa.bloquejat(x, z) || mapa.salaId(x, z)) return false;
    if (!mapa.esSolDe(x, z, BANDOL.MONSTRES)) return false;
    for (const e of ctx.entitats.totes()) {
      if (e.id === ignorarId || e.enMa || e.dades?.portatPer) continue;
      if (e.categoria !== CATEGORIA.TRAMPA && e.categoria !== CATEGORIA.PORTA
        && e.tipus !== 'planol') continue;
      if (Math.floor(e.x) === x && Math.floor(e.z) === z) return false;
    }
    return true;
  }

  /** Validació sense efectes per a la UI. */
  potConstruir(tipus, x, z) {
    const { ctx } = this;
    const no = (motiu) => ({ ok: false, motiu });
    if (tipus !== PORTA.FUSTA && tipus !== PORTA.REIXA) return no('ui.no_es_pot_construir');
    if (!ctx.dades.equilibri.portes?.[tipus]) return no('ui.no_es_pot_construir');
    if (!ctx.serveis.obtenir('joc.construccio')?.desbloquejat('porta', tipus)) {
      return no('ui.bloquejat');
    }
    if (!this._casellaValida(Math.floor(x), Math.floor(z))) return no('ui.no_es_pot_construir');
    const cost = ctx.dades.equilibri.portes[tipus].cost ?? 0;
    if (ctx.estat.recursos.caramels < cost) return no('ui.no_hi_ha_prou');
    return { ok: true, motiu: null };
  }

  /** Via curta (tasca E2): valida, cobra i planta la porta en UNA casella. */
  construir(tipus, x, z) {
    const { ctx } = this;
    const validacio = this.potConstruir(tipus, x, z);
    if (!validacio.ok) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return null;
    }
    const cost = ctx.dades.equilibri.portes[tipus].cost ?? 0;
    if (!ctx.gastar({ caramels: cost }, 'construir')) {
      ctx.bus.emit(EV.SO, { nom: 'error', x, z });
      return null;
    }
    return this.instalar({ dades: { tipus } }, { x: Math.floor(x), z: Math.floor(z) });
  }

  /** Estat de les portes per a la depuració i la UI. */
  estat() {
    const totes = this.totes();
    return {
      total: totes.length,
      obertes: totes.filter((p) => this.oberta(p)).length,
      tancades: totes.filter((p) => !this.oberta(p) && !p.dades?.trencada).length,
      vida: totes.reduce((n, p) => n + Math.max(0, p.vida ?? 0), 0),
    };
  }

  /** Crea una porta a partir d'un `planol` ja fabricat. */
  instalar(planol, desti) {
    const { ctx } = this;
    const tipus = planol?.dades?.tipus;
    const cfg = ctx.dades.equilibri.portes?.[tipus];
    if (!cfg || (tipus !== PORTA.FUSTA && tipus !== PORTA.REIXA)) return null;
    const x = Math.floor(desti?.x ?? planol.x);
    const z = Math.floor(desti?.z ?? planol.z);
    const vida = cfg.vida ?? 1;
    const porta = ctx.entitats.crear(tipus, {
      x: x + 0.5, z: z + 0.5,
      vida, vidaMax: vida,
      bandol: BANDOL.MONSTRES,
      dades: {
        tipusPorta: tipus, vidaMax: vida, oberta: !!cfg.obertaInicial,
        ultimCop: -Infinity, danyAcumulat: 0, trencada: false,
      },
    });
    ctx.bus.emit(EV.SO, { nom: 'construir', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: x + 0.5, y: 0.3, z: z + 0.5 });
    ctx.serveis.obtenir('joc.camins')?.assenyalarCanvi(x, z);
    ctx.log('jugabilitat.portes', 'instal·lada', tipus, porta.id, x, z);
    return porta;
  }

  /** Dany discret (projectils, encanteris o proves). */
  ferir(porta, dany, atacant = null) {
    const { ctx } = this;
    if (!porta || !ctx.entitats.existix(porta.id) || dany <= 0) return 0;
    if (porta.dades?.trencada || porta.vida <= 0) return 0;
    porta.vida = Math.max(0, porta.vida - dany);
    ctx.bus.emit(EV.ENTITAT_FERIDA, {
      id: porta.id, dany, font: atacant?.id ?? 'desconegut',
    });
    if (porta.vida <= 0) this._trencar(porta, atacant);
    return dany;
  }

  /** Un heroi colpeja la porta mentre el seu camí intenta travessar-la. */
  trencar(porta, atacant, dt) {
    const { ctx } = this;
    if (!porta || !ctx.entitats.existix(porta.id) || porta.dades?.trencada) return false;
    const combat = ctx.serveis.obtenir('joc.combat');
    const stats = ctx.dades.equilibri.herois?.[atacant?.tipus] ?? {};
    const base = combat?.danyBase?.(atacant) ?? stats.atac ?? 1;
    const dany = Math.max(0, base * this.cfg.multiplicadorDanyHeroi * dt);
    if (dany <= 0) return false;
    porta.vida = Math.max(0, porta.vida - dany);
    porta.dades.danyAcumulat = (porta.dades.danyAcumulat ?? 0) + dany;
    const ara = ctx.estat.temps.sim;
    if (ara - (porta.dades.ultimCop ?? -Infinity) >= this.cfg.segonsEntreCops) {
      porta.dades.ultimCop = ara;
      ctx.bus.emit(EV.ENTITAT_FERIDA, {
        id: porta.id,
        dany: porta.dades.danyAcumulat,
        font: atacant?.id ?? 'desconegut',
      });
      porta.dades.danyAcumulat = 0;
      ctx.bus.emit(EV.SO, { nom: 'cop_fort', x: porta.x, z: porta.z });
      ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: porta.x, y: 0.5, z: porta.z });
      ctx.bus.emit(EV.CAMERA_SACSEJAR, {
        intensitat: this.cfg.sacseig, durada: this.cfg.duradaSacseig,
      });
    }
    if (atacant) {
      atacant.anim = ANIM.ATACAR;
      atacant.dades.estatText = 'estat.lluitant';
      atacant.rot = Math.atan2(porta.x - atacant.x, porta.z - atacant.z);
    }
    if (porta.vida <= 0) this._trencar(porta, atacant);
    return true;
  }

  /** La porta es trenca: desapareix i el camí es recalcula. */
  _trencar(porta, atacant = null) {
    const { ctx } = this;
    if (porta.dades?.trencada) return;
    porta.dades.trencada = true;
    porta.dades.oberta = true;
    const x = Math.floor(porta.x), z = Math.floor(porta.z);
    ctx.bus.emit(EV.SO, { nom: 'cop_fort', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.4, z: z + 0.5 });
    ctx.entitats.eliminar(porta.id);
    ctx.serveis.obtenir('joc.camins')?.assenyalarCanvi(x, z);
    ctx.log('jugabilitat.portes', 'trencada', porta.tipus, atacant?.id ?? 'sense atacant');
  }

  /** Vén una porta (la crida `joc.trampes.vendre`). */
  vendre(porta) {
    const { ctx } = this;
    if (!porta || porta.categoria !== CATEGORIA.PORTA || !ctx.entitats.existix(porta.id)) return false;
    const cfg = ctx.dades.equilibri.portes?.[porta.tipus] ?? {};
    const retorn = Math.floor((cfg.cost ?? 0)
      * (ctx.dades.equilibri.sales?.retornVenda ?? 0.5));
    const x = Math.floor(porta.x), z = Math.floor(porta.z);
    ctx.entitats.eliminar(porta.id);
    ctx.canviarRecursos({ caramels: retorn }, 'vendre');
    ctx.bus.emit(EV.SO, { nom: 'vendre', x, z });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.3, z: z + 0.5 });
    ctx.serveis.obtenir('joc.camins')?.assenyalarCanvi(x, z);
    return true;
  }

  /** Defensa: si una porta s'ha quedat sense vida, es lleva. */
  tick() {
    for (const porta of this.totes()) {
      if (porta.vida <= 0 && !porta.dades?.trencada) this._trencar(porta, null);
    }
  }
}

const portes = {
  id: 'jugabilitat.portes',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Portes(ctx);
    ctx.serveis.registrar('joc.portes', this.api);
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default portes;
