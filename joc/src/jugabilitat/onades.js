/**
 * Onades, excavadors i calendari del nivell. Propietari: ELENA (L3).
 *
 * - Llig `nivell.onades` (hores "21:00"…), `nivell.excavadors` i
 *   `nivell.esdeveniments` i els dispara al minut de joc corresponent
 *   (1 minut de joc = 5 segons reals, ho porta el NUCLI amb JOC_MINUT).
 * - Cada onada emet ONADA_INICI {num, nom}, posa estat.nivell.onada i la
 *   frase de la Iaia `mentora.onada.<num>`. Els invasors ixen per la
 *   Porta dels Apòstols d'un en un (segonsEntreInvasors) formant una COLLA
 *   amb un líder (el primer de la llista ordenada per jerarquia).
 * - INVASOR_NOU {id, tipus, primera} per al primer exemplar de cada tipus.
 * - El Llauro i els esdeveniments `revelar` / `mentora` / `arribada`.
 * - Fallback de final de partida mentre no existisca `joc.final` (L4):
 *   si la Fallera ha caigut i arriba la mitjanit, victòria amb la nota en
 *   bunyols d'equilibri.puntuacio.
 *
 * Servici «joc.onades»: iniciarOnada, seguent, estat, comprovarFinal.
 */
import {
  EV, HEROI, SALA, CATEGORIA, FASE, HORA_MITJANIT, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';

/** «21:45» → 105 minuts des de les 20:00. */
export function minutsDeHora(hora) {
  if (typeof hora === 'number') return hora;
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(hora ?? ''));
  if (!m) return Infinity;
  const h = Number(m[1]);
  return (h - 20) * 60 + Number(m[2]);
}

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.onades ?? {};
  return {
    segonsEntreInvasors: c.segonsEntreInvasors ?? 0.6,
    prioritatCami: c.prioritatCami ?? 30,
    separacioInvasors: c.separacioInvasors ?? 0.35,
  };
}

/** Jerarquia per a triar el líder de la colla. */
const JERARQUIA = [
  HEROI.FALLERA, HEROI.PRESIDENT, HEROI.MONITORA, HEROI.GUIRI,
  HEROI.LLAURO, HEROI.CARABASSA, HEROI.BRUIXETA, HEROI.FANTASMA,
];

export class Onades {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._cua = [];
    this._seguent = 0;
    this._onadesFetes = new Set();
    /** Un avís per onada i llindar (no es repeteix si la Iaia torna a parlar). */
    this._avisades = new Set();
    this._excavadorsFets = new Set();
    this._esdevenimentsFets = new Set();
    this._tipusVistos = new Set();
    this._lider = new Map();
  }

  /** Minut de joc actual (des de les 20:00). Sense temps vàlid → 0, no NaN. */
  get minut() {
    const t = this.ctx.estat?.temps;
    const h = Number(t?.hora);
    const m = Number(t?.minut);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
    return (h - 20) * 60 + m;
  }

  /** La porta per on entren (i per on fugen). */
  porta() {
    return this.ctx.dades.nivell?.portaHerois ?? { x: 24, z: 45 };
  }

  /** Onada següent sense disparar (per a la UI). */
  seguent() {
    const ara = this.minut;
    return (this.ctx.dades.nivell?.onades ?? [])
      .filter((o) => !this._onadesFetes.has(o.num) && minutsDeHora(o.hora) >= ara)
      .sort((a, b) => minutsDeHora(a.hora) - minutsDeHora(b.hora))[0] ?? null;
  }

  /** R19.4: pròxima onada pendent; minuts de rellotge del joc, no segons reals.
   * El rellotge queda immòbil durant el tutorial/pausa i l'avís també.
   * «ara» és zero minuts, no un minut abans: el HUD no ha d'anunciar-la
   * com iniciada abans d'hora. No modifica el calendari ni inicia onades.
   */
  avisProperaOnada() {
    const o = this.seguent();
    if (!o) return null;
    const minutOnada = minutsDeHora(o.hora);
    if (!Number.isFinite(minutOnada)) return null;
    const minutsRestants = Math.max(0, minutOnada - this.minut);
    const fase = minutsRestants === 0 ? 'ara'
      : minutsRestants <= 3 ? 'urgent'
        : minutsRestants <= 5 ? 'avis' : 'normal';
    return { num: o.num, hora: o.hora, nom: o.nom, minutsRestants, fase };
  }

  /** Propietat llegible des de ctx.serveis.obtenir('joc.onades').avis. */
  get avis() { return this.avisProperaOnada(); }

  /** Es pot cridar ja la pròxima onada (en calma i amb onada pendent)? */
  potCridarProperaOnada() {
    const { ctx } = this;
    if (ctx.estat?.nivell?.fase !== FASE.JOC || ctx.estat?.temps?.pausat) return false;
    if (this._cua.length > 0) return false;
    const o = this.seguent();
    if (!o) return false;
    const desti = minutsDeHora(o.hora);
    if (!Number.isFinite(desti) || desti <= this.minut) return false;
    const heroisActius = (ctx.entitats?.perCategoria?.(CATEGORIA.HEROI) ?? [])
      .some((h) => (h.vida ?? 0) > 0 && !h.dades?.fugint && !h.dades?.derrotat && !h.dades?.alRaco);
    return !heroisActius;
  }

  /** Avança el rellotge fins a la pròxima onada a canvi d'una propina de 100 caramels. */
  cridarProperaOnada() {
    if (!this.potCridarProperaOnada()) return false;
    const { ctx } = this;
    const o = this.seguent();
    if (!o) return false;
    // Si el tutorial estava congelant el rellotge, l'alliberem perquè l'onada avance normalment.
    const tut = ctx.serveis?.obtenir?.('joc.tutorial');
    if (typeof tut?._descongelar === 'function') tut._descongelar();
    const desti = minutsDeHora(o.hora);
    ctx.canviarRecursos?.({ caramels: 100 }, 'onada_avancada');
    for (let m = this.minut + 1; m <= desti; m++) {
      ctx.estat.temps.segons = m * 5;
      ctx.estat.temps.hora = 20 + Math.floor(m / 60);
      ctx.estat.temps.minut = m % 60;
      ctx.bus.emit(EV.JOC_MINUT, { hora: ctx.estat.temps.hora, minut: ctx.estat.temps.minut });
      this.comprovarCalendari();
    }
    return true;
  }

  /**
   * R19-4A · Avisos de la Iaia a −8 i −4 minuts de cada onada, en minuts de RELLOTGE del
   * joc (el rellotge s'atura en la pausa i el tutorial, així que l'avís també). Una volta
   * per onada i llindar. No inicia res: només parla.
   *
   * **Dada, no nom de nivell:** si el nivell ja anuncia eixa onada pel seu calendari
   * (`esdeveniments` de tipus `mentora` dins dels huit minuts abans), el codi calla i
   * parla el calendari, que és qui té el text propi d'eixe poble (Morella, Peníscola).
   * Així el Micalet, que només té l'avís de les 20:55, rep els de les quatre onades que
   * li falten, i els altres dos nivells no diuen res dues voltes.
   */
  _avisarOnadaPropera() {
    const { ctx } = this;
    const o = this.seguent();
    if (!o) return;
    if (this._jaAnunciada(o)) return;
    const restants = minutsDeHora(o.hora) - this.minut;
    if (restants < 0) return;
    // **Només l'avís més proper.** Si el rellotge pega un salt —una partida que es reprén a
    // 21:39, o una prova que forja `temps.segons`— els dos llindars queden vençuts alhora i
    // la Iaia diria dos bafarades seguides dient el mateix. Es tria el més urgent i es donen
    // per passats els altres (una volta per onada i llindar, com mana R19-4A).
    const llindar = restants <= 4 ? 4 : restants <= 8 ? 8 : null;
    if (llindar === null) return;
    if (this._avisades.has(`${o.num}:${llindar}`)) return;
    for (const t of [8, 4]) if (t >= llindar) this._avisades.add(`${o.num}:${t}`);
    const text = llindar >= 8 ? 'mentora.onada.avis_previ' : 'mentora.onada.avis_imminent';
    if (ctx.t?.te?.(text)) ctx.bus.emit(EV.MENTORA, { clau: text, prioritat: 2 });
  }

  /** El calendari del nivell ja avisa esta onada? (finestra de huit minuts abans) */
  _jaAnunciada(onada) {
    const quan = minutsDeHora(onada?.hora);
    if (!Number.isFinite(quan)) return false;
    return (this.ctx.dades.nivell?.esdeveniments ?? []).some((ev) => {
      if (!ev || ev.tipus !== 'mentora' || !ev.clau) return false;
      const q = minutsDeHora(ev.hora);
      return Number.isFinite(q) && q <= quan && q > quan - 8;
    });
  }

  /** Estat per a `joc.depuracio()` i la interfície. */
  estat() {
    return {
      onada: this.ctx.estat.nivell.onada,
      pendents: this._cua.length,
      seguent: this.seguent()?.num ?? null,
      falleraDerrotada: !!this.ctx.estat.flags['jugabilitat.falleraDerrotada'],
    };
  }

  /** Comença una onada (tambe es pot cridar a mà des de proves o encanteris). */
  iniciarOnada(num, forcar = false) {
    const { ctx } = this;
    const onada = (ctx.dades.nivell?.onades ?? []).find((o) => o.num === num);
    if (!onada || (!forcar && this._onadesFetes.has(num))) return 0;
    this._onadesFetes.add(num);
    ctx.estat.nivell.onada = Math.max(ctx.estat.nivell.onada ?? 0, num);
    ctx.bus.emit(EV.ONADA_INICI, { num: onada.num, nom: onada.nom });
    // B13: el nivell pot dur la seua pròpia línia de Iaia a `onada.mentora`;
    // si no la du, s'usa la genèrica de sempre (comportament intacte).
    const clau = onada.mentora ?? `mentora.onada.${num}`;
    if (ctx.t?.te?.(clau)) ctx.bus.emit(EV.MENTORA, { clau, prioritat: 3 });
    ctx.bus.emit(EV.SO, { nom: 'alerta' });
    ctx.bus.emit(EV.MUSICA, { pista: 'combat' });
    // L3 no té recerca (és L4): el Racó de Càstig es desbloqueja com a fita
    // argumental a l'onada del Guiri. L4 pot desbloquejar-lo abans; és idempotent.
    if (num >= 3) this._desbloquejarRaco();
    // El primer de la colla és el de més jerarquia; la resta el seguixen.
    const llista = [];
    for (const grup of onada.herois ?? []) {
      for (let i = 0; i < (grup.quantitat ?? 1); i++) llista.push(grup.tipus);
    }
    llista.sort((a, b) => JERARQUIA.indexOf(a) - JERARQUIA.indexOf(b));
    llista.forEach((tipus, i) => {
      this._cua.push({ tipus, num, lider: i === 0, origen: onada.origen ?? 'porta' });
    });
    // Compte enrere en segons (no una marca de temps absoluta): el rellotge
    // de joc pot avançar de colp i un absolut deixaria la cua congelada.
    this._seguent = 0;
    ctx.log('jugabilitat.onades', 'onada', num, llista.length, 'invasors');
    return llista.length;
  }

  /** Desbloqueja el Racó de Càstig (fita de l'L3; L4 ho farà amb recerca). */
  _desbloquejarRaco() {
    const { ctx } = this;
    const llista = ctx.estat.desbloquejat?.sales;
    if (!Array.isArray(llista) || llista.includes(SALA.RACO)) return;
    llista.push(SALA.RACO);
    ctx.estat.flags['jugabilitat.racoDesbloquejat'] = true;
    ctx.bus.emit(EV.SO, { nom: 'recerca' });
    ctx.bus.emit(EV.FX, { tipus: 'nivell', x: 24.5, y: 1, z: 24.5 });
    ctx.log('jugabilitat.onades', 'Raco desbloquejat');
  }

  /** Crea un invasor i avisa si és el primer del seu tipus. Mai llança. */
  _crearInvasiors(peticio, index) {
    const { ctx } = this;
    const herois = ctx.serveis.obtenir('joc.herois');
    if (!herois || !peticio?.tipus) return null;
    const porta = this.porta();
    const desplacament = (index % 5) * this.cfg.separacioInvasors;
    let ent = null;
    try {
      ent = herois.crear(peticio.tipus, {
        x: porta.x + 0.5 + desplacament - 0.7,
        z: porta.z + 0.5,
        dades: {
          colla: peticio.num,
          lider: peticio.lider,
          leaderId: this._lider.get(peticio.num) ?? null,
        },
      });
    } catch (err) {
      ctx.log?.('jugabilitat.onades', 'crear', peticio.tipus, err?.message ?? err);
      return null;
    }
    if (!ent) return null;
    if (peticio.lider) this._lider.set(peticio.num, ent.id);
    const primera = !this._tipusVistos.has(peticio.tipus);
    this._tipusVistos.add(peticio.tipus);
    ctx.bus.emit(EV.INVASOR_NOU, { id: ent.id, tipus: peticio.tipus, primera });
    ctx.bus.emit(EV.FX, { tipus: 'pols', x: ent.x, y: 0.3, z: ent.z });
    // L'entrada del Moro Mussa ja la emet pou.js; ací només la música de combat.
    return ent;
  }

  /** El Llauro del Tractor entra cavant per la vora indicada. */
  _comprovarExcavadors() {
    const { ctx } = this;
    const ara = this.minut;
    const llista = ctx.dades.nivell?.excavadors ?? [];
    llista.forEach((ex, i) => {
      if (this._excavadorsFets.has(i) || ara < minutsDeHora(ex.hora)) return;
      this._excavadorsFets.add(i);
      const herois = ctx.serveis.obtenir('joc.herois');
      const origen = ex.origen ?? { x: 46, z: 30 };
      const ent = herois?.crear(ex.tipus ?? HEROI.LLAURO, {
        x: origen.x + 0.5, z: origen.z + 0.5,
        dades: { colla: 0, lider: true, excavador: true, objectiu: ex.objectiu ?? 'sac' },
      });
      if (ent) {
        const primera = !this._tipusVistos.has(ent.tipus);
        this._tipusVistos.add(ent.tipus);
        ctx.bus.emit(EV.INVASOR_NOU, { id: ent.id, tipus: ent.tipus, primera });
      }
      emetreAlerta(ctx, 'excavador', origen.x, origen.z);
      if (ctx.t?.te?.('mentora.excavador')) {
        ctx.bus.emit(EV.MENTORA, { clau: 'mentora.excavador', prioritat: 3 });
      }
      ctx.bus.emit(EV.SO, { nom: 'cavar', x: origen.x, z: origen.z });
      ctx.bus.emit(EV.FX, { tipus: 'pols', x: origen.x, y: 0.4, z: origen.z });
      ctx.log('jugabilitat.onades', 'excavador', ex.tipus ?? HEROI.LLAURO);
    });
  }

  /** Esdeveniments de nivell: revelar zones, frases i arribades extra. */
  _comprovarEsdeveniments() {
    const { ctx } = this;
    const ara = this.minut;
    const llista = ctx.dades.nivell?.esdeveniments ?? [];
    llista.forEach((ev, i) => {
      if (this._esdevenimentsFets.has(i) || ara < minutsDeHora(ev.hora)) return;
      this._esdevenimentsFets.add(i);
      if (ev.tipus === 'revelar' && ev.zona) {
        ctx.mapa.revelarZona(ev.zona);
        ctx.log('jugabilitat.onades', 'revela', ev.zona);
      } else if (ev.tipus === 'mentora' && ev.clau) {
        // La benvinguda ja l'emet base a JOC_INICI: no la repetim.
        if (ev.clau === 'mentora.tutorial.benvinguda'
          && ctx.estat.flags['jugabilitat.benvinguda']) return;
        ctx.bus.emit(EV.MENTORA, { clau: ev.clau, prioritat: 2 });
      } else if (ev.tipus === 'arribada') {
        ctx.serveis.obtenir('joc.pou')?._comprovarExtra?.();
      }
    });
  }

  /** Comprova el calendari (cridat a cada minut de joc i a l'arrencada). */
  comprovarCalendari() {
    const { ctx } = this;
    if (ctx.estat?.nivell?.fase !== FASE.JOC) return;
    try {
      const ara = this.minut;
      for (const onada of ctx.dades.nivell?.onades ?? []) {
        if (!onada || this._onadesFetes.has(onada.num)) continue;
        if (ara >= minutsDeHora(onada.hora)) this.iniciarOnada(onada.num);
      }
      this._comprovarExcavadors();
      this._comprovarEsdeveniments();
      this._avisarOnadaPropera();
      this._comprovarMitjanit();
      this.comprovarFinal();
    } catch (err) {
      ctx.log?.('jugabilitat.onades', 'calendari', err?.message ?? err);
    }
  }

  /** R19.2 D1: la victòria exigeix mitjanit i que la Fallera haja fugit.
   * Si encara no és a la porta, no es marca el final com resolt.
   */
  _comprovarMitjanit() {
    const { ctx } = this;
    if (ctx.estat?.nivell?.fase !== FASE.JOC) return false;
    if (ctx.estat.flags['jugabilitat.mitjanit.resolt']) return false;
    if (this.minut < (HORA_MITJANIT - 20) * 60) return false;
    if (!ctx.estat.flags['jugabilitat.falleraDerrotada']) return false;
    const final = ctx.serveis.obtenir('joc.final');
    if (typeof final?.victoria !== 'function') return false;
    const ok = final.victoria('fallera');
    if (ok) ctx.estat.flags['jugabilitat.mitjanit.resolt'] = true;
    return ok;
  }

  /** Nota en bunyols (equilibri.puntuacio). */
  bunyols() {
    const { ctx } = this;
    const p = ctx.dades.equilibri.puntuacio ?? {};
    const e = ctx.estat.estadistiques;
    const total = Math.max(1, (ctx.dades.nivell?.inici?.caramels ?? 0) + e.caramelsCavats);
    const robat = e.caramelsRobats / total;
    if (robat < (p.tresBunyols?.robatMaxim ?? 0.1)
      && e.monstresPerduts <= (p.tresBunyols?.monstresPerdutsMaxim ?? 0)) return 3;
    if (robat < (p.dosBunyols?.robatMaxim ?? 0.3)) return 2;
    return 1;
  }

  /**
   * Final de partida de reserva mentre L4 no registre «joc.final».
   * La derrota per la Perola la crida combat.js (F.8).
   */
  comprovarFinal() {
    const { ctx } = this;
    if (ctx.estat.nivell.fase !== FASE.JOC) return false;
    if (ctx.serveis.obtenir('joc.final')) return false; // L4 pren el relleu.
    if (ctx.estat.temps.hora < HORA_MITJANIT) return false;
    if (!ctx.estat.flags['jugabilitat.falleraDerrotada']) return false;
    const bunyols = this.bunyols();
    /* M-05 · CAIXA 01/11 · El final de reserva ha de respectar la festa del NIVELL, igual que
       `joc.final`: Morella fa el Sexenni, no la Cremà (`nivell.final.cinematica = null`).
       Sense bloc `final` al nivell, tot queda com estava (`crema`). */
    const fin = (ctx.dades?.nivell?.final ?? {});
    const cine = fin.cinematica === null ? null
      : (typeof fin.cinematica === 'string' ? fin.cinematica : 'crema');
    if (cine) ctx.bus.emit(EV.CINEMATICA, { nom: cine });
    const pista = typeof fin.pista === 'string' ? fin.pista : 'calma';
    ctx.bus.emit(EV.MENTORA, { clau: 'mentora.victoria', prioritat: 3 });
    ctx.bus.emit(EV.SO, { nom: 'victoria' });
    ctx.bus.emit(EV.MUSICA, { pista });
    ctx.bus.emit(EV.FX, { tipus: 'confeti', x: 24.5, y: 2, z: 24.5 });
    ctx.acabar('victoria', { motiu: 'fallera', bunyols });
    return true;
  }

  tick(dt) {
    if (!this._cua.length) return;
    const pas = Number(dt);
    this._seguent -= Number.isFinite(pas) ? pas : 0;
    if (this._seguent > 0) return;
    this._seguent = this.cfg.segonsEntreInvasors;
    const peticio = this._cua.shift();
    try {
      this._crearInvasiors(peticio, this._cua.length);
    } catch (err) {
      this.ctx.log?.('jugabilitat.onades', 'tick', err?.message ?? err);
    }
  }
}

const onades = {
  id: 'jugabilitat.onades',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Onades(ctx);
    ctx.serveis.registrar('joc.onades', this.api);
    ctx.bus.on(EV.JOC_MINUT, () => this.api.comprovarCalendari());
    ctx.bus.on(EV.JOC_HORA_EN_PUNT, () => this.api.comprovarFinal());
    ctx.bus.on(EV.JOC_INICI, () => this.api.comprovarCalendari());
    // Comprovació inicial per si els mòduls s'initen després de JOC_INICI.
    this.api.comprovarCalendari();
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default onades;
