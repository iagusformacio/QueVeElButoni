/**
 * Els Butonis: obrers amb ànima. Propietari: ELENA (L1).
 *
 * Màquina d'estats per Butoni (en este orde):
 *   1. en la Mà / atordit / fugint d'un invasor;
 *   2. descarregar caramels al Sac (conserva la reserva de la seua tasca);
 *   3. transportar un estabornit o un plànol al seu destí;
 *   4. executar la tasca reservada del tauler: cavar, recollir, rescatar,
 *      instal·lar, colonitzar, fortificar;
 *   5. si no hi ha faena, passejar pel territori.
 *
 * Cada Butoni acumula caramels fins a «capacitatCarrega» i els porta a peu
 * al Sac. Les vetes són finites (es tornen sòl en esgotar-se); el torró és
 * infinit (la casella no es destruïx, però el Butoni fa un descans per torn).
 * Cavar una casella deixa sòl NEUTRAL: després cal colonitzar-lo.
 */
import {
  EV, TERRENY, BANDOL, MONSTRE, CATEGORIA, ANIM, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { TASCA } from './tasques.js';
import { casellaDe, distancia } from './cami.js';
import { Feines } from './feines.js';
import { iniciarMigdiadaCau, cancelarMigdiadaCau } from './ma.js';

/**
 * El botet de l'espardenyada (R14): el Butoni s'alça 0,34 caselles en 0,42 s,
 * just el temps que està atordit. Són visuals de la JUGABILITAT (l'ART no ha
 * de canviar res): el motor interpola `ent.y` com qualsevol altra alçada.
 */
const SALT_ESPARDENYADA = 0.42;
const SALT_ALTURA = 0.34;

/** Configuració dels Butonis amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.butonis ?? {};
  return {
    maximMa: c.maximMa ?? 8,
    distanciaTreballParet: c.distanciaTreballParet ?? 1.15,
    distanciaCasella: c.distanciaCasella ?? 0.6,
    segonsCopCavar: c.segonsCopCavar ?? 0.5,
    segonsAtordit: c.segonsAtordit ?? 0.55,
    segonsDipositarParcial: c.segonsDipositarParcial ?? 3,
    segonsPasseig: c.segonsPasseig ?? 3.5,
    radiPasseig: c.radiPasseig ?? 7,
    radiFuigInvasors: c.radiFuigInvasors ?? 5,
    radiCercaFugida: c.radiCercaFugida ?? 8,
    segonsFugida: c.segonsFugida ?? 6,
    segonsDescansTorro: c.segonsDescansTorro ?? 6,
    segonsEntrePeticions: c.segonsEntrePeticions ?? 1.2,
    // R14.7: un Butoni sense faena torna a mirar el tauler com a molt cada 1,2 s
    // (Claude: «cada 1–2 s qualsevol Butoni ociós busca faena»).
    segonsEntreCerques: c.segonsEntreCerques ?? 1.2,
    segonsMaximTasca: c.segonsMaximTasca ?? 90,
    segonsEvitaTasca: c.segonsEvitaTasca ?? 6,
    segonsEncallat: c.segonsEncallat ?? 4,
    // BUG 22:47: per davall d'un pas de caminar (2,2 × 0,05 = 0,11).
    distEncallat: c.distEncallat ?? 0.02,
    velocitatCarregat: c.velocitatCarregat ?? 0.85,
    velocitatFugint: c.velocitatFugint ?? 1.2,
    alcadaPortar: c.alcadaPortar ?? 0.15,
  };
}

/** Dades inicials de cada Butoni. */
function dadesInicials() {
  return {
    tasca: null, treball: 0, cami: null, objectiu: null,
    esperantCami: false, caramels: 0, origenCaramels: null,
    entrega: false, entregaDesti: null,
    transport: null, cop: 0, atordit: 0, espardenyades: [], espardenyadaFins: 0,
    humor: null, passeigFins: 0, fugint: false, fugiaFins: 0,
    ultimTreball: 0, ultimaPeticio: -Infinity, camiFallit: -Infinity,
    camiFallitPer: '', torroFins: 0, estatText: 'estat.passejant',
    tascaId: null, tascaInici: 0, fallides: {},
    xAnt: null, zAnt: null, quietDesDe: 0,
  };
}

export class Butonis {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this.tauler = ctx.serveis.obtenir('joc.tasques');
    this.camins = ctx.serveis.obtenir('joc.camins');
    this.economia = ctx.serveis.obtenir('joc.economia');
    this.feines = new Feines(this);
  }

  /** Crea els Butonis inicials al voltant de la Perola (només si no n'hi ha). */
  crearInicials() {
    const { entitats, dades, mapa } = this.ctx;
    if (entitats.perTipus(MONSTRE.BUTONI).length) return 0;
    const eq = dades.equilibri;
    const quants = dades.nivell?.inici?.butonis ?? eq.butonis?.inici ?? 4;
    const p = dades.nivell?.perola ?? { x: 24, z: 24 };
    const llocs = [];
    for (let z = p.z - 4; z <= p.z + 4; z++) {
      for (let x = p.x - 4; x <= p.x + 4; x++) {
        if (mapa.esCaminable(x, z) && mapa.esSolDe(x, z, BANDOL.MONSTRES)) {
          llocs.push({ x, z, d: (x - p.x) ** 2 + (z - p.z) ** 2 });
        }
      }
    }
    llocs.sort((a, b) => a.d - b.d);
    let creats = 0;
    for (let i = 0; i < quants && i < llocs.length; i++) {
      this.crearButoni(llocs[i].x, llocs[i].z, i, false);
      creats++;
    }
    return creats;
  }

  /** Crea un Butoni (també el fa servir L4 per a «Crida un Butoni»). */
  crearButoni(x, z, variant = 0, ambFX = true) {
    const { entitats, dades, mapa, bus } = this.ctx;
    const eq = dades.equilibri;
    const maxim = eq.butonis?.maxim ?? 20;
    if (entitats.perTipus(MONSTRE.BUTONI).length >= maxim) return null;
    let cx = Math.floor(Number.isFinite(x) ? x : (dades.nivell?.perola?.x ?? 24));
    let cz = Math.floor(Number.isFinite(z) ? z : (dades.nivell?.perola?.z ?? 24));
    if (!mapa.esCaminable(cx, cz)) {
      const veina = mapa.veins8(cx, cz).find((v) => mapa.esCaminable(v.x, v.z))
        ?? this.economia?.magatzemProper({ x: cx, z: cz });
      if (!veina) return null;
      cx = veina.x; cz = veina.z;
    }
    const st = eq.monstres?.butoni ?? { vida: 60, velocitat: 2.2 };
    const ent = entitats.crear(MONSTRE.BUTONI, {
      x: Math.floor(cx) + 0.5, z: Math.floor(cz) + 0.5,
      vida: st.vida, vidaMax: st.vida,
      variant: variant % 3, anim: ANIM.REPOS, animVel: 1,
      dades: dadesInicials(),
    });
    if (ambFX) bus.emit(EV.FX, { tipus: 'fum', x: ent.x, y: 0.3, z: ent.z });
    return ent;
  }

  /** Multiplicador de faena per l'espardenyada vigent. */
  _impuls(b) {
    const eq = this.ctx.dades.equilibri;
    const ara = this.ctx.estat.temps.sim;
    const actiu = ara < (b.dades.espardenyadaFins ?? 0);
    const valor = actiu ? (eq.espardenyada?.multiplicadorFeina ?? 1.5) : 1;
    b.animVel = valor;
    return valor;
  }

  /** És al costat (4-veïns) d'una casella? */
  _adjacent(b, x, z) {
    const c = casellaDe(b);
    return Math.abs(c.x - x) + Math.abs(c.z - z) === 1;
  }

  /** Demana un camí (amb pressupost i sense repetir peticions cada tick). */
  _demanar(b, desti, opcions, clau, prioritat = 50) {
    const { estat } = this.ctx;
    const ara = estat.temps.sim;
    if (!this.camins) return false;
    if (this.camins.tePeticio(b)) return false;
    if (b.dades.camiFallitPer === clau && ara - b.dades.camiFallit < this.cfg.segonsEntrePeticions) return false;
    if (ara - b.dades.ultimaPeticio < 0.05 && b.dades.objectiu === clau) return false;
    b.dades.ultimaPeticio = ara;
    b.dades.objectiu = clau;
    return this.camins.demanarCami({
      ent: b, desti, opcions, prioritat,
      enCami: (cami, ent) => {
        ent.dades.esperantCami = false;
        if (!cami) {
          ent.dades.camiFallit = this.ctx.estat.temps.sim;
          ent.dades.camiFallitPer = clau;
          ent.dades.objectiu = null;
        }
      },
    });
  }

  /**
   * Apropa una entitat a «desti». Torna
   * 'aprop' | 'caminant' | 'esperant' | 'bloquejat'.
   */
  apropar(b, desti, opcions, clau, dt, velocitat, llindar) {
    const d = distancia(b.x, b.z, desti.x + 0.5, desti.z + 0.5);
    if (d <= llindar && (!opcions.adjacent || this._adjacent(b, desti.x, desti.z))) {
      b.dades.objectiu = null;
      if (b.dades.cami) this.camins?.cancelar(b);
      return 'aprop';
    }
    if (b.dades.objectiu !== clau && b.dades.cami) this.camins?.cancelar(b);
    if (b.dades.cami) {
      const res = this.camins.seguirCami(b, dt, velocitat);
      if (res === 'arribat') { b.dades.objectiu = null; return 'caminant'; }
      if (res === 'bloquejat' || res === 'sense_cami') {
        b.dades.objectiu = null;
        b.dades.camiFallit = this.ctx.estat.temps.sim;
        b.dades.camiFallitPer = clau;
        return 'bloquejat';
      }
      return 'caminant';
    }
    this._demanar(b, desti, opcions, clau);
    return 'esperant';
  }

  /**
   * R14.7 · Despertar un Butoni ociós (precisió de Claude, 23:30).
   *
   * El que va vore la persona: el Butoni, quiet al costat d'una paret marcada,
   * no fa res fins que l'agafa amb la Mà i el deixa (deixar-lo li reinicia
   * l'estat). Eixa és la petjada de la memòria d'esperes: `dades.fallides`
   * guarda 6 s d'«evita esta paret» i, si la taula no canvia mai més, el
   * Butoni pot passar-se l'estona passejant al costat de la feina.
   *
   * Cada `segonsEntreCerques` (1,2 s), si no té faena, oblida les esperes de
   * les tasques que existixen i que **ningú** no està fent. No toca les que
   * tenen company: eixes sí que s'estan treballant.
   */
  _despertar(b, ara) {
    if (ara - (b.dades.ultimaCerca ?? -Infinity) < this.cfg.segonsEntreCerques) return false;
    b.dades.ultimaCerca = ara;
    const fallides = b.dades.fallides;
    if (!fallides) return false;
    let net = 0;
    for (const id of Object.keys(fallides)) {
      const t = this.tauler?.perId?.get?.(id) ?? null;
      if (!t || t.obsoleta) { delete fallides[id]; net++; continue; }
      if (t.reservats.size === 0 && fallides[id] > ara) { delete fallides[id]; net++; }
    }
    return net > 0;
  }

  /**
   * Si ja estem literalment a distància de cavar una paret marcada amb plaça
   * lliure, no cal tornar a esperar un camí que abans fallà: no hi ha camí
   * per demanar. Només es lleva l'espera d'eixa paret, no d'altres feines.
   * Les comprovacions són les mateixes que apropar(..., adjacent: true).
   */
  _desblocarParetAdjacent(b, ara) {
    const fallides = b.dades?.fallides;
    if (!fallides || !this.tauler) return;
    let hiHaEspera = false;
    for (const id of Object.keys(fallides)) if (fallides[id] > ara) { hiHaEspera = true; break; }
    if (!hiHaEspera) return;
    if (this.tauler._brut) this.tauler.refrescar();
    for (const t of this.tauler.llista) {
      if (t.tipus !== TASCA.CAVAR || t.obsoleta || t.reservats.size >= t.maxim) continue;
      if (!(fallides[t.id] > ara) || !this.ctx.mapa.marcat(t.x, t.z)) continue;
      if (!this._adjacent(b, t.x, t.z)) continue;
      if (distancia(b.x, b.z, t.x + 0.5, t.z + 0.5) > this.cfg.distanciaTreballParet) continue;
      delete fallides[t.id];
    }
  }

  /** Tria un lloc propi a l'atzar i hi passeja una estoneta. */
  _passejar(b, dt, velocitat) {
    const { mapa, estat } = this.ctx;
    const ara = estat.temps.sim;
    b.dades.estatText = 'estat.passejant';
    if (b.dades.cami) {
      const res = this.camins.seguirCami(b, dt, velocitat);
      b.anim = ANIM.CAMINAR;
      if (res === 'arribat' || res === 'bloquejat' || res === 'sense_cami') b.dades.objectiu = null;
      return;
    }
    if (b.dades.objectiu && this.camins?.tePeticio(b)) { b.anim = ANIM.REPOS; return; }
    if (ara < b.dades.passeigFins) { b.anim = ANIM.REPOS; return; }
    const c = casellaDe(b);
    const r = this.cfg.radiPasseig;
    const candidats = [];
    for (let z = c.z - r; z <= c.z + r; z += 2) {
      for (let x = c.x - r; x <= c.x + r; x += 2) {
        if (mapa.esCaminable(x, z) && mapa.esSolDe(x, z, BANDOL.MONSTRES)) candidats.push({ x, z });
      }
    }
    if (!candidats.length) { b.anim = ANIM.REPOS; return; }
    const desti = this.ctx.atzar.triar(candidats);
    b.dades.passeigFins = ara + this.cfg.segonsPasseig;
    this._demanar(b, desti, {}, `passeig:${desti.x},${desti.z}`, 90);
    b.anim = ANIM.REPOS;
  }

  /** Comença a fugir d'un invasor proper. */
  _iniciarFugida(b, enemic) {
    const { mapa, estat } = this.ctx;
    const c = casellaDe(b);
    const r = this.cfg.radiCercaFugida;
    let millor = null, puntuacio = -Infinity;
    for (let z = c.z - r; z <= c.z + r; z += 2) {
      for (let x = c.x - r; x <= c.x + r; x += 2) {
        if (!mapa.esCaminable(x, z)) continue;
        const p = distancia(x, z, enemic.x, enemic.z)
          - distancia(x, z, b.x, b.z) * 0.25
          + (mapa.esSolDe(x, z, BANDOL.MONSTRES) ? 2 : 0);
        if (p > puntuacio) { puntuacio = p; millor = { x, z }; }
      }
    }
    if (!millor) return;
    b.dades.fugint = true;
    b.dades.fugiaFins = estat.temps.sim + this.cfg.segonsFugida;
    b.dades.objectiu = null;
    this.camins?.cancelar(b);
    this._demanar(b, millor, {}, `fugida:${millor.x},${millor.z}`, 0);
  }

  /** Segueix la fugida; torna a la faena quan passa el perill. */
  _executarFugida(b, dt, velocitat) {
    const { estat, entitats } = this.ctx;
    const ara = estat.temps.sim;
    const enemic = entitats.mesProxima(b.x, b.z, this.cfg.radiFuigInvasors,
      (e) => e.bandol === BANDOL.HEROIS && !e.enMa && e.anim !== ANIM.ESTABORNIT);
    if (b.dades.cami) {
      this.camins?.seguirCami(b, dt, velocitat * this.cfg.velocitatFugint);
      b.anim = ANIM.FUGIR;
      b.icones = [ICONA.ESPANTAT];
      return;
    }
    if (ara > b.dades.fugiaFins && !enemic) {
      b.dades.fugint = false;
      b.dades.objectiu = null;
      b.icones = [];
      b.anim = ANIM.REPOS;
    } else if (!this.camins?.tePeticio(b)) {
      b.dades.fugint = false;
      b.dades.objectiu = null;
      b.icones = [];
    } else {
      b.anim = ANIM.FUGIR;
    }
  }

  /**
   * Actualitza el rellotge de quietud (E20: detectar cues).
   *
   * BUG 22:47 (els Butonis «donaven voltes» i no cavaven): el llindar era
   * 0,12 caselles, però a 20 Hz un Butoni que camina avança
   * `velocitat · DT_FIX` = 2,2 × 0,05 = **0,11** per tick. O siga que el joc
   * el prenia per encallat mentres anava a la paret i, als 4 s de
   * `segonsEncallat`, li llevava la faena i la marcava com a evitada 6 s.
   * Resultat: agafava una paret, l'abandonava, n'agafava una altra… voltes
   * infinites i cap casella cavada. Ara el llindar va per davall d'un pas i,
   * a més, si el camí avança (índex del node) també compta com a moviment.
   */
  _actualitzarQuietud(b, ara) {
    const x0 = Number.isFinite(b.dades.xAnt) ? b.dades.xAnt : b.x;
    const z0 = Number.isFinite(b.dades.zAnt) ? b.dades.zAnt : b.z;
    const d = Math.hypot((b.x ?? 0) - x0, (b.z ?? 0) - z0);
    const cami = b.dades.cami;
    const iCami = cami?.nodes ? (cami.i ?? 0) : -1;
    const camiAvança = iCami !== (b.dades.iCami ?? -2);
    if (cami) b.dades.iCami = iCami;
    const llindar = Math.min(this.cfg.distEncallat, 0.05);
    if (d > llindar || (cami && camiAvança)) b.dades.quietDesDe = ara;
    else if (!Number.isFinite(b.dades.quietDesDe)) b.dades.quietDesDe = ara;
    b.dades.xAnt = b.x;
    b.dades.zAnt = b.z;
  }

  /** Cava / colonitza / porta: estar quiet és treballar, no encallar-se. */
  _treballaEnLloc(b) {
    const a = b.anim;
    return a === ANIM.CAVAR || a === ANIM.TREBALLAR || a === ANIM.PORTAR
      || (b.dades.cop ?? 0) > 0.05 || (b.dades.treball ?? 0) > 0.05;
  }

  /** Allibera la reserva i evita la tasca una estona (cami fallit / cua). */
  _alliberarCua(b, tasca, ara) {
    if (tasca?.id != null) {
      b.dades.fallides = b.dades.fallides ?? {};
      b.dades.fallides[tasca.id] = ara + this.cfg.segonsEvitaTasca;
    }
    b.dades.tascaId = null;
    b.dades.objectiu = null;
    this.tauler?.alliberar(b);
    this.camins?.cancelar(b);
  }

  /** Un tick de tots els Butonis. */
  tick(dt) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const ara = ctx.estat.temps.sim;
    const velocitat = eq.monstres?.butoni?.velocitat ?? 2.2;
    const capacitat = eq.butonis?.capacitatCarrega ?? 150;
    if (!this.tauler) this.tauler = ctx.serveis.obtenir('joc.tasques');
    if (!this.camins) this.camins = ctx.serveis.obtenir('joc.camins');
    if (!this.economia) this.economia = ctx.serveis.obtenir('joc.economia');

    for (const b of ctx.entitats.perTipus(MONSTRE.BUTONI)) {
      try {
        this._salt(b, ara);
        if (b.enMa) { this._deixarAjudaRecerca(b); b.anim = ANIM.PENJAT; continue; }
        // B14: el monstre espantat pel Papa no treballa ni ataca mentre torna al Cau.
        if (ctx.serveis.obtenir('joc.fugida_papa')?.pas(b, dt)) continue;
        if (b.dades.atordit > 0) {
          this._deixarAjudaRecerca(b);
          b.dades.atordit -= dt;
          b.anim = ANIM.ATORDIT;
          b.icones = [ICONA.ATORDIT];
          continue;
        }
        if (b.icones?.[0] === ICONA.ATORDIT || b.icones?.[0] === ICONA.ENFADAT) b.icones = [];
        this._actualitzarQuietud(b, ara);
        const impuls = this._impuls(b);

        if (!b.dades.fugint) {
          const enemic = ctx.entitats.mesProxima(b.x, b.z, this.cfg.radiFuigInvasors,
            (e) => e.bandol === BANDOL.HEROIS && !e.enMa && e.anim !== ANIM.ESTABORNIT);
          if (enemic) this._iniciarFugida(b, enemic);
        }
        if (b.dades.fugint) {
          cancelarMigdiadaCau(b);
          this._deixarAjudaRecerca(b);
          this._executarFugida(b, dt, velocitat);
          continue;
        }

        if (b.dades.migdiadaActiva) {
          this._deixarAjudaRecerca(b);
          this.tauler?.alliberar(b);
          b.dades.tascaId = null;
          b.dades.migdiadaRestant = (b.dades.migdiadaRestant ?? 0) - dt;
          b.dades.migdiadaMaxRestant = (b.dades.migdiadaMaxRestant ?? 24) - dt;
          const taxaCura = eq.necessitats?.migdiadaCuraPerSegon ?? 0.07;
          b.vida = Math.min(b.vidaMax, b.vida + b.vidaMax * taxaCura * dt);
          b.dades.humor = Math.min(100, (b.dades.humor ?? 70) + 1.5 * dt);
          const encaraFerit = b.vida < b.vidaMax - 0.5;
          if (b.dades.migdiadaMaxRestant <= 0 || (b.dades.migdiadaRestant <= 0 && !encaraFerit)) {
            cancelarMigdiadaCau(b);
          } else {
            const cas = b.dades.migdiadaCasella;
            if (cas && Math.hypot((cas.x + 0.5) - b.x, (cas.z + 0.5) - b.z) > this.cfg.distanciaCasella) {
              this.apropar(b, cas, dt, velocitat);
            } else {
              b.anim = ANIM.DORMIR;
              b.rot = 0;
            }
            b.dades.estatText = 'estat.dormint';
            b.icones = encaraFerit ? [ICONA.SON, ICONA.CURA] : [ICONA.SON];
            b.dades.migdiadaFxRestant = (b.dades.migdiadaFxRestant ?? 0) - dt;
            if (encaraFerit && b.dades.migdiadaFxRestant <= 0) {
              b.dades.migdiadaFxRestant = 1.2;
              ctx.bus.emit(EV.FX, { tipus: 'cura', x: b.x, y: 0.65, z: b.z });
            }
            if (ctx.atzar.probabilitat(0.003)) {
              ctx.bus.emit(EV.SO, { nom: 'roncar', x: b.x, z: b.z });
            }
            continue;
          }
        }

        // Descarregar: ple o amb una càrrega parcial que ja té prou temps.
        const parcial = b.dades.caramels > 0
          && ara - b.dades.ultimTreball > this.cfg.segonsDipositarParcial;
        if (b.dades.caramels >= capacitat || parcial) b.dades.entrega = true;
        if (b.dades.entrega && b.dades.caramels > 0) {
          this._deixarAjudaRecerca(b);
          if ((ara - (b.dades.quietDesDe ?? ara)) > this.cfg.segonsEncallat) {
            this.camins?.cancelar(b);
            b.dades.objectiu = null;
            b.dades.quietDesDe = ara;
          }
          if (!b.dades.entregaDesti) this.feines.iniciarEntrega(b);
          this.feines.executarEntrega(b, dt, velocitat);
          continue;
        }
        b.dades.entrega = false;

        if (b.dades.transport) { this._deixarAjudaRecerca(b); this.feines.executarTransport(b, dt, velocitat); continue; }

        let tasca = this.tauler?.tascaDe(b) ?? null;
        if (!tasca) {
          this.tauler?.alliberar(b);
          b.dades.tascaId = null;
          const descansTorro = (t) => !(t.tipus === TASCA.CAVAR
            && ctx.mapa.terreny(t.x, t.z) === TERRENY.TORRO
            && ara < (b.dades.torroFins ?? 0));
          this._desblocarParetAdjacent(b, ara);
          const fallides = b.dades.fallides ?? {};
          const disponible = (t) => descansTorro(t) && !(fallides[t.id] > ara);
          tasca = this.tauler?.millorPer(b, disponible) ?? null;
        }
        if (!tasca) {
          this._despertar(b, ara);
          const criatures = ctx.serveis.obtenir('joc.criatures');
          if (criatures?.ajudarRecerca?.(b, dt, velocitat, {})) continue;
          this._deixarAjudaRecerca(b);
          this._passejar(b, dt, velocitat);
          continue;
        }
        this._deixarAjudaRecerca(b);
        // Guardià anti-encallament: cap feina pot acaparar un Butoni per sempre.
        if (b.dades.tascaId !== tasca.id) {
          b.dades.tascaId = tasca.id;
          b.dades.tascaInici = ara;
        } else if (ara - b.dades.tascaInici > this.cfg.segonsMaximTasca) {
          this._alliberarCua(b, tasca, ara);
          continue;
        }
        // E20: quiet massa estona sense picar → deixa la cua i prova una altra paret.
        const quiet = ara - (b.dades.quietDesDe ?? ara);
        if (!this._treballaEnLloc(b) && quiet > this.cfg.segonsEncallat) {
          this._alliberarCua(b, tasca, ara);
          continue;
        }
        this.feines.executarTasca(b, tasca, dt, velocitat, impuls);
      } catch (err) {
        ctx.log?.('jugabilitat.butonis', err?.message ?? err);
      }
    }
  }

  /** Un treball prioritari interromp immediatament la lectura auxiliar. */
  _deixarAjudaRecerca(b) {
    b.dades.investigant = false;
    b.dades.ajudantRecerca = false;
    if (String(b.dades.objectiu ?? '').startsWith('ajuda_recerca:')) {
      this.camins?.cancelar(b);
      b.dades.objectiu = null;
    }
  }

  /** Espardenyada de la Iaia: més faena, menys vida i humor. */
  aplicarEspardenyada(b) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const ara = ctx.estat.temps.sim;
    const { bus, estat, entitats } = ctx;
    cancelarMigdiadaCau(b);
    estat.estadistiques.espardenyades++;
    bus.emit(EV.MA_BUFETADA, { id: b.id });
    bus.emit(EV.SO, { nom: 'bufetada', x: b.x, z: b.z });
    bus.emit(EV.FX, { tipus: 'estrelles', x: b.x, y: 0.6, z: b.z });
    const finestra = eq.butonis?.finestraEspardenyades ?? 30;
    b.dades.espardenyades = (b.dades.espardenyades ?? []).filter((t) => ara - t <= finestra);
    b.dades.espardenyades.push(ara);
    if (b.dades.espardenyades.length >= (eq.butonis?.espardenyadesPerDesapareixer ?? 6)) {
      bus.emit(EV.FX, { tipus: 'fum', x: b.x, y: 0.4, z: b.z });
      if (b.dades.caramels > 0) this.feines.deixarPila(b, b.dades.caramels);
      this.tauler?.alliberar(b);
      this.camins?.cancelar(b);
      const ma = estat.jugador.ma;
      const i = ma.indexOf(b.id);
      if (i >= 0) ma.splice(i, 1);
      entitats.eliminar(b.id);
      bus.emit(EV.MENTORA, { clau: 'mentora.espardenyada', prioritat: 1 });
      return;
    }
    b.vida = Math.max(1, b.vida - b.vidaMax * (eq.espardenyada?.danyPercentatge ?? 0.05));
    const humor = eq.necessitats ?? {};
    b.dades.humor = Math.max(0, Math.min(100,
      (b.dades.humor ?? humor.humorInicial ?? 70) + (eq.espardenyada?.humor ?? -5)));
    b.dades.espardenyadaFins = ara + (eq.espardenyada?.durada ?? 10);
    b.dades.atordit = this.cfg.segonsAtordit;
    b.icones = [ICONA.ENFADAT];
    b.anim = ANIM.ATORDIT;
    // L'espardenyada s'ha de VORE: el Butoni bota, salta la pols dels peus i
    // la Iaia ho comenta (R14: la persona no sabia si l'havia encertada).
    b.dades.saltFins = ara + SALT_ESPARDENYADA;
    b.dades.rapidFins = ara + (eq.espardenyada?.iconaSegons ?? 4);
    bus.emit(EV.FX, { tipus: 'pols', x: b.x, y: 0.12, z: b.z });
    // La bafarada de la Iaia NO es duplica: `contingut/mentora/director.js`
    // ja escolta EV.MA_BUFETADA i diu `mentora.espardenyada` (amb 15 s de
    // marge). El text exacte que vol la persona és una variant d'eixa clau.
    estat.flags['jugabilitat.primeraEspardenyada'] = true;
  }

  /**
   * El botet de l'espardenyada: un arc curt en `ent.y` que el motor interpola
   * com qualsevol altra alçada (el model no es queda clavat a terra).
   */
  _salt(b, ara) {
    const fins = b.dades.saltFins ?? 0;
    if (!fins) return;
    if (ara >= fins) { b.dades.saltFins = 0; b.y = 0; return; }
    const p = 1 - (fins - ara) / SALT_ESPARDENYADA; // 0 → 1
    b.y = Math.sin(Math.PI * Math.max(0, Math.min(1, p))) * SALT_ALTURA;
  }

  /** Es pot agafar amb la Mà? */
  potAgafar(ent) {
    return !!ent && ent.categoria === CATEGORIA.MONSTRE
      && ent.bandol === BANDOL.MONSTRES && !ent.enMa
      && !ent.dades?.estabornit;
  }

  /** Agafa un monstre amb la Mà de la Iaia. */
  agafar(ent) {
    const { estat, bus } = this.ctx;
    if (!this.potAgafar(ent) || estat.jugador.ma.length >= this.cfg.maximMa) return false;
    cancelarMigdiadaCau(ent);
    this.tauler?.alliberar(ent);
    this.camins?.cancelar(ent);
    ent.enMa = true;
    ent.anim = ANIM.PENJAT;
    ent.icones = [];
    estat.jugador.ma.push(ent.id);
    bus.emit(EV.MA_AGAFAT, { id: ent.id });
    bus.emit(EV.SO, { nom: 'agafar', x: ent.x, z: ent.z });
    return true;
  }

  /** Deixa l'últim monstre de la Mà en una casella pròpia. */
  deixar(ent, x, z) {
    const { estat, mapa, bus } = this.ctx;
    if (!mapa.esCaminable(x, z) || !mapa.esSolDe(x, z, BANDOL.MONSTRES)) return false;
    const ma = estat.jugador.ma;
    const i = ma.lastIndexOf(ent.id);
    if (i >= 0) ma.splice(i, 1);
    ent.enMa = false;
    ent.x = x + 0.5;
    ent.z = z + 0.5;
    ent.dades.atordit = this.cfg.segonsAtordit;
    ent.dades.objectiu = null;
    ent.anim = ANIM.ATORDIT;
    this.camins?.cancelar(ent);
    bus.emit(EV.MA_DEIXAT, { id: ent.id, x, z });
    bus.emit(EV.SO, { nom: 'deixar', x, z });
    bus.emit(EV.FX, { tipus: 'pols', x: x + 0.5, y: 0.3, z: z + 0.5 });
    iniciarMigdiadaCau(this.ctx, ent, x, z);
    return true;
  }
}

const butonis = {
  id: 'jugabilitat.butonis',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Butonis(ctx);
    ctx.serveis.registrar('joc.butonis', this.api);
    this.api.crearInicials();
  },

  tick(dt, ctx) {
    try { this.api.tick(dt); } catch (err) { ctx?.log?.('jugabilitat.butonis', err?.message ?? err); }
  },
};

export default butonis;
