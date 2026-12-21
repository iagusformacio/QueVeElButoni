/**
 * La Mà de la Iaia (L2). Propietari: ELENA.
 *
 * És la façana definitiva de la Mà per a tots els monstres. L'L1 ja interpretava
 * els clics del MOTOR (CLIC_ENTITAT, CLIC_CASELLA, ARROSSEGAR) a «ordres.js» i
 * tenia la màquina dels Butonis; este mòdul NO torna a llegir el ratolí ni fa
 * servir DOM/Three.js: només rep ordres del servei «joc.ordres» i emet els
 * esdeveniments del contracte MA_AGAFAT / MA_DEIXAT / MA_BUFETADA.
 *
 * Novetats L2:
 *  - Es poden agafar monstres grans i, sobretot, monstres ESTABORNITS: la Iaia
 *    els pot dur a pols al Cau o al Racó de Càstig i això els rescata abans que
 *    passen els segonsPerRescatar (el rescat automàtic dels Butonis és L1).
 *  - Espardenyada definitiva per a monstres de L2, amb l'impuls de faena,
 *    el colp de vida i la baixada d'humor d'equilibri.espardenyada.
 *  - Massa espardenyades en poc de temps: el Butoni desapareix (L1) i un
 *    monstre gran fa vaga i se'n va (L2, necessitats).
 *  - La Mà es manté coherent si una entitat desapareix mentre la portem.
 *
 * Servici «joc.ma»: capacitat, portats, potAgafar, agafar, deixar,
 * espardenyada, alliberarTots, esRescat.
 */
import {
  EV, SALA, BANDOL, CATEGORIA, MONSTRE, ANIM, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const b = ctx.dades.equilibri?.jugabilitat?.butonis ?? {};
  const c = ctx.dades.equilibri?.jugabilitat?.ma ?? {};
  return {
    maximMa: b.maximMa ?? 8,
    segonsAtordit: b.segonsAtordit ?? 0.55,
    espardenyadesPerVaga: c.espardenyadesPerVaga
      ?? ctx.dades.equilibri?.butonis?.espardenyadesPerDesapareixer ?? 6,
    finestraEspardenyades: ctx.dades.equilibri?.butonis?.finestraEspardenyades ?? 30,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/**
 * Inicia una migdiada curativa si la casella és un Cau dels monstres.
 * Comparteix la regla entre monstres grans i Butonis.
 */
export function iniciarMigdiadaCau(ctx, ent, x, z) {
  const sala = ctx?.sales?.aCasella?.(x, z);
  if (!sala || sala.propietari !== BANDOL.MONSTRES || sala.tipus !== SALA.CAU) return false;
  if (!ent.dades) ent.dades = {};
  const d = ent.dades;
  const eqNec = ctx.dades?.equilibri?.necessitats ?? {};
  const ferit = (ent.vida ?? 0) < (ent.vidaMax ?? 0) - 0.5;
  d.atordit = 0;
  d.investigant = false;
  d.ajudantRecerca = false;
  d.migdiadaActiva = true;
  d.migdiadaRestant = Number(eqNec.segonsMigdiadaCau ?? 10);
  d.migdiadaMaxRestant = Number(eqNec.segonsMigdiadaCauMax ?? 24);
  d.migdiadaCasella = { x, z };
  d.migdiadaFxRestant = 0.2;
  d.dormint = true;
  if (ent.tipus !== MONSTRE.BUTONI && !d.jac) d.jac = { x, z };
  ent.anim = ANIM.DORMIR;
  d.estatText = 'estat.dormint';
  const icones = Array.isArray(ent.icones) ? ent.icones.filter((ic) => ic !== ICONA.ATORDIT) : [];
  if (!icones.includes(ICONA.SON)) icones.push(ICONA.SON);
  if (ferit && !icones.includes(ICONA.CURA)) icones.push(ICONA.CURA);
  ent.icones = icones;
  ctx.bus?.emit?.(EV.SO, { nom: ferit ? 'cura' : 'roncar', x, z });
  if (ferit) {
    ctx.bus?.emit?.(EV.FX, { tipus: 'cura', x: x + 0.5, y: 0.45, z: z + 0.5 });
  }
  if (ctx.estat?.flags && !ctx.estat.flags['jugabilitat.primeraMigdiadaCau']) {
    ctx.estat.flags['jugabilitat.primeraMigdiadaCau'] = true;
    ctx.bus?.emit?.(EV.MENTORA, { clau: 'mentora.cau_cura', prioritat: 1 });
  }
  return true;
}

/**
 * Desperta un monstre que estava fent la migdiada al Cau.
 */
export function cancelarMigdiadaCau(ent) {
  const d = ent?.dades;
  if (!d) return;
  const netejarIcones = !!d.migdiadaActiva || !!d.dormint;
  d.migdiadaActiva = false;
  d.migdiadaRestant = 0;
  d.migdiadaMaxRestant = 0;
  d.migdiadaCasella = null;
  d.dormint = false;
  if (netejarIcones && Array.isArray(ent.icones)) {
    ent.icones = ent.icones.filter((ic) => ic !== ICONA.SON && ic !== ICONA.CURA);
  }
}
/** Nombre finit; si no, el fallback. */
const n = (v, fb = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fb;
};
const INERCIA_SEGONS = 0.28;

export class Ma {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    /** @type {Map<number, { vx: number, vz: number, restant: number }>} */
    this._inercia = new Map();
  }

  /** Quantes criatures caben a la Mà. */
  capacitat() { return this.cfg.maximMa; }

  /** Entitats que porta la Mà ara mateix (en orde, l'última damunt). */
  portats() {
    return this.ctx.estat.jugador.ma
      .map((id) => this.ctx.entitats.get(id))
      .filter(Boolean);
  }

  buida() { return this.ctx.estat.jugador.ma.length === 0; }
  plena() { return this.ctx.estat.jugador.ma.length >= this.cfg.maximMa; }

  /** És una sala on deixar un estabornit el rescata? */
  esRescat(x, z) {
    const sala = this.ctx.sales.aCasella(x, z);
    return !!sala && sala.propietari === BANDOL.MONSTRES
      && (sala.tipus === SALA.CAU || sala.tipus === SALA.RACO);
  }

  /**
   * Es pot agafar? Monstres propis (inclosos els estabornits, per a rescatar-los)
   * i piles de caramels no: estes últimes ja les recull «ordres.js» de l'L1.
   */
  potAgafar(ent) {
    return !!ent && ent.categoria === CATEGORIA.MONSTRE
      && ent.bandol === BANDOL.MONSTRES && !ent.enMa
      && !this.plena();
  }

  /** Agafa una criatura. Els Butonis conserven la seua màquina de l'L1. */
  agafar(ent) {
    if (!this.potAgafar(ent)) return false;
    const butonis = this.ctx.serveis.obtenir('joc.butonis');
    if (ent.tipus === MONSTRE.BUTONI && butonis?.potAgafar(ent)) return butonis.agafar(ent);
    return this._agafarGeneric(ent);
  }

  /** Agafar dels monstres grans (i dels estabornits que cal rescatar). */
  _agafarGeneric(ent) {
    const { ctx } = this;
    const { estat, bus } = ctx;
    if (estat.jugador.ma.length >= this.cfg.maximMa) return false;
    if (!ent.dades) ent.dades = {};
    this._inercia.delete(ent.id);
    cancelarMigdiadaCau(ent);
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    ctx.serveis.obtenir('joc.tasques')?.alliberar(ent);
    ctx.serveis.obtenir('joc.necessitats')?.inicialitzar(ent);
    ent.enMa = true;
    ent.anim = ent.dades?.estabornit ? ANIM.ESTABORNIT : ANIM.PENJAT;
    ent.dades.objectiu = null;
    ent.dades.cami = null;
    ent.dades.destiArribada = null;
    ent.dades.vaga = false;
    estat.jugador.ma.push(ent.id);
    bus.emit(EV.MA_AGAFAT, { id: ent.id });
    bus.emit(EV.SO, { nom: 'agafar', x: n(ent.x), z: n(ent.z) });
    if (ent.dades.estabornit) {
      // «mentora.tutorial.ma» és la pista de la Mà que ja existix a
      // textos_va.json; a L5 es pot afegir una clau específica de rescat.
      bus.emit(EV.MENTORA, { clau: 'mentora.tutorial.ma', prioritat: 1 });
    }
    ctx.log('jugabilitat.ma', 'agafat', ent.tipus, ent.id);
    return true;
  }

  /** Deixa l'últim monstre de la Mà (o el que es demane) a una casella pròpia. */
  deixar(ent, x, z) {
    if (!ent) return false;
    const { ctx } = this;
    const { mapa, estat, bus } = ctx;
    if (!mapa.esCaminable(x, z) || !mapa.esSolDe(x, z, BANDOL.MONSTRES)) return false;
    const butonis = ctx.serveis.obtenir('joc.butonis');
    if (ent.tipus === MONSTRE.BUTONI && !ent.dades?.estabornit && butonis?.deixar) {
      const ox = n(ent.x), oz = n(ent.z);
      const ok = butonis.deixar(ent, x, z);
      if (ok && !ent.dades?.migdiadaActiva) this._marcarInercia(ent, ox, oz, x, z);
      else if (ok) this._inercia.delete(ent.id);
      return ok;
    }
    if (!ent.dades) ent.dades = {};
    const ma = estat.jugador.ma;
    const i = ma.lastIndexOf(ent.id);
    if (i >= 0) ma.splice(i, 1);
    const ox = n(ent.x), oz = n(ent.z);
    const destX = n(x) + 0.5, destZ = n(z) + 0.5;
    ent.enMa = false;
    ent.x = destX;
    ent.z = destZ;
    ent.dades.atordit = n(this.cfg.segonsAtordit, 0.55);
    ent.dades.objectiu = null;
    ent.dades.cami = null;
    this._marcarInercia(ent, ox, oz, x, z);
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    bus.emit(EV.MA_DEIXAT, { id: ent.id, x, z });
    bus.emit(EV.SO, { nom: 'deixar', x, z });
    bus.emit(EV.FX, { tipus: 'pols', x: destX, y: 0.3, z: destZ });
    // Rescat manual: estabornit deixat al Cau o al Racó abans del termini.
    if (ent.dades?.estabornit && this.esRescat(x, z)) {
      ctx.serveis.obtenir('joc.necessitats')?.rescatar(ent);
      ent.dades.atordit = 0;
      ctx.log('jugabilitat.ma', 'rescat manual', ent.tipus, ent.id);
    }
    if (!ent.dades?.estabornit && iniciarMigdiadaCau(ctx, ent, x, z)) {
      this._inercia.delete(ent.id);
    }
    return true;
  }

  /** Deixa tots els monstres portats a una casella. */
  alliberarTots(x, z) {
    let quants = 0;
    for (const ent of [...this.portats()]) if (this.deixar(ent, x, z)) quants++;
    return quants;
  }

  /** Espardenyada a un monstre gran de L2. */
  espardenyada(ent) {
    if (!ent || ent.categoria !== CATEGORIA.MONSTRE) return false;
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const e = eq.espardenyada ?? {};
    const ara = n(ctx.estat?.temps?.segons);
    const { bus, estat } = ctx;
    if (!ent.dades) ent.dades = {};
    cancelarMigdiadaCau(ent);
    // Impacte sempre al mateix tick (E19): so + FX, també si després deleguem al Butoni.
    bus.emit(EV.MA_BUFETADA, { id: ent.id });
    bus.emit(EV.SO, { nom: 'bufetada', x: n(ent.x), z: n(ent.z) });
    bus.emit(EV.SO, { nom: 'cop_fort', x: n(ent.x), z: n(ent.z) });
    bus.emit(EV.FX, { tipus: 'estrelles', x: n(ent.x), y: 0.6, z: n(ent.z) });
    bus.emit(EV.FX, { tipus: 'espurnes', x: n(ent.x), y: 0.5, z: n(ent.z) });
    bus.emit(EV.CAMERA_SACSEJAR, { intensitat: 0.15, durada: 0.18 });
    const butonis = ctx.serveis.obtenir('joc.butonis');
    // Els Butonis tenen la seua pròpia regla (6 en 30 s → desapareixen).
    if (ent.tipus === MONSTRE.BUTONI && butonis?.aplicarEspardenyada) {
      butonis.aplicarEspardenyada(ent);
      estat.estadistiques.espardenyades = n(estat.estadistiques.espardenyades) + 1;
      return true;
    }
    const necessitats = ctx.serveis.obtenir('joc.necessitats');
    estat.estadistiques.espardenyades++;
    ent.vida = Math.max(1, ent.vida - ent.vidaMax * (e.danyPercentatge ?? 0.05));
    ent.dades.espardenyadaFins = ara + (e.durada ?? 10);
    ent.dades.atordit = this.cfg.segonsAtordit;
    ent.anim = ANIM.ATORDIT;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.ENFADAT)) icones.push(ICONA.ENFADAT);
    if (necessitats?.espardenyada) necessitats.espardenyada(ent, { jaAplicada: true });
    else ent.dades.humor = clamp((ent.dades.humor ?? 70) + (e.humor ?? -5), 0, 100);
    // Massa espardenyades: el monstre gran fa vaga (no desapareix com un Butoni).
    const finestra = this.cfg.finestraEspardenyades;
    ent.dades.espardenyades = (ent.dades.espardenyades ?? []).filter((t) => ara - t <= finestra);
    if (ent.dades.espardenyades.length >= this.cfg.espardenyadesPerVaga) {
      ent.dades.humor = 0;
      ent.dades.vaga = true;
      ent.dades.vagaDesDe = Math.min(ent.dades.vagaDesDe ?? ara, ara - finestra);
      if (!ent.icones.includes(ICONA.VAGA)) ent.icones.push(ICONA.VAGA);
    }
    if (!estat.flags['jugabilitat.primeraEspardenyada']) {
      estat.flags['jugabilitat.primeraEspardenyada'] = true;
      bus.emit(EV.MENTORA, { clau: 'mentora.espardenyada', prioritat: 1 });
    }
    ctx.log('jugabilitat.ma', 'espardenyada', ent.tipus, ent.id);
    return true;
  }

  /** Treu de la Mà els ids que ja no existixen (morts, vaga, fum…). */
  validar() {
    const { ctx } = this;
    const ma = ctx.estat.jugador.ma;
    for (let i = ma.length - 1; i >= 0; i--) {
      if (!ctx.entitats.existix(ma[i])) ma.splice(i, 1);
    }
    return ma.length;
  }

  /** Desa una inèrcia curta cap al punt on s'ha deixat. */
  _marcarInercia(ent, ox, oz, x, z) {
    const destX = n(x) + 0.5, destZ = n(z) + 0.5;
    const dx = destX - n(ox), dz = destZ - n(oz);
    const len = Math.hypot(dx, dz);
    this._inercia.set(ent.id, {
      vx: (len > 0.05 ? dx / len : 0.35) * 1.8,
      vz: (len > 0.05 ? dz / len : 0.15) * 1.8,
      restant: INERCIA_SEGONS,
    });
  }

  /** Lleu inèrcia després de deixar (E19): un rebot curt, sense Three. */
  _aplicarInercia(dt) {
    const { ctx } = this;
    const pas = Math.max(0, n(dt));
    for (const [id, ine] of [...this._inercia]) {
      const ent = ctx.entitats.get(id);
      if (!ent || ent.enMa) { this._inercia.delete(id); continue; }
      ine.restant = n(ine.restant) - pas;
      if (ine.restant <= 0) { this._inercia.delete(id); continue; }
      const f = ine.restant / INERCIA_SEGONS;
      const nx = n(ent.x) + n(ine.vx) * pas * f;
      const nz = n(ent.z) + n(ine.vz) * pas * f;
      if (ctx.mapa.esCaminable(Math.floor(nx), Math.floor(nz))) {
        ctx.entitats.moure(ent, nx, nz);
      } else {
        this._inercia.delete(id);
      }
    }
  }

  /** Cada tick: validar la Mà i aplicar la inèrcia pendent. */
  tick(dt = 0) {
    try {
      this.validar();
      this._aplicarInercia(dt);
    } catch (err) {
      this.ctx.log?.('jugabilitat.ma', 'tick', err?.message ?? err);
    }
  }
}

const ma = {
  id: 'jugabilitat.ma',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Ma(ctx);
    ctx.serveis.registrar('joc.ma', this.api);
    ctx.bus.on(EV.ENTITAT_ELIMINADA, ({ id }) => {
      const llista = ctx.estat.jugador.ma;
      const i = llista.indexOf(id);
      if (i >= 0) llista.splice(i, 1);
    });
  },

  tick(dt) {
    this.api.tick(dt);
  },
};

export default ma;
