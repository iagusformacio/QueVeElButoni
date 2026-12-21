/**
 * Màquina d'estats dels monstres. Propietari: ELENA (L2).
 *
 * Prioritats (F.7): estabornit → lluitar (invasor a ≤ 6 caselles i a la vista)
 * → cobrar → dormir (son ≥ 80) → menjar (gana ≥ 70) → treballar segons el
 * tipus (Bruixa → Rondalles; Dimoni i Quarantamaula → Taller; Home del Sac →
 * vigilar el Sac; Bubota → patrullar; la resta → Trinquet si hi ha caramels)
 * → Bar si l'humor és baix → passejar.
 *
 * Reutilitza el seguidor de camins de l'L1 a través de «joc.butonis.apropar»
 * (és un helper genèric: només escriu dades.cami/objectiu). Els danys reals
 * dels combats els posarà L3: ací els monstres s'hi acosten, alcen el braç i
 * avisen amb ALERTA atac. Les sales, els bunyols i els jaços venen de
 * «joc.sales_logica»; l'humor, la son i la vaga, de «joc.necessitats».
 */
import {
  EV, SALA, BANDOL, CATEGORIA, MONSTRE, ANIM, ICONA, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';
import { cancelarMigdiadaCau } from './ma.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.criatures ?? {};
  return {
    radiLluita: c.radiLluita ?? 6,
    radiVei: c.radiVei ?? 1.6,
    passosVista: c.passosVista ?? 10,
    llindarBar: c.llindarBar ?? 35,
    llindarDeixarBar: c.llindarDeixarBar ?? 65,
    llindarDespertar: c.llindarDespertar ?? 8,
    segonsCobrar: c.segonsCobrar ?? 4,
    segonsPatrulla: c.segonsPatrulla ?? 6,
    segonsPasseig: c.segonsPasseig ?? 3,
    radiPasseig: c.radiPasseig ?? 7,
    segonsEntreAlertesAtac: c.segonsEntreAlertesAtac ?? 15,
    distanciaCasella: c.distanciaCasella ?? 0.6,
    prioritatCami: c.prioritatCami ?? 40,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Criatures {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this._ultimaAlertaAtac = -Infinity;
  }

  /** Camps que el seguidor de camins de l'L1 espera trobar a dades. */
  _assegurar(m) {
    const d = m.dades;
    if (d.cami === undefined) d.cami = null;
    if (d.objectiu === undefined) d.objectiu = null;
    if (d.ultimaPeticio === undefined) d.ultimaPeticio = -Infinity;
    if (d.camiFallit === undefined) d.camiFallit = -Infinity;
    if (d.camiFallitPer === undefined) d.camiFallitPer = '';
    if (d.esperantCami === undefined) d.esperantCami = false;
    if (d.treball === undefined) d.treball = 0;
    if (d.tasca === undefined) d.tasca = null;
    if (d.estatText === undefined) d.estatText = 'estat.passejant';
  }

  /** Apropa una criatura a una casella amb el camícalculat de l'L1. */
  _apropa(m, desti, opcions, clau, dt, vel) {
    const butonis = this.ctx.serveis.obtenir('joc.butonis');
    if (!butonis?.apropar || !desti) return 'bloquejat';
    return butonis.apropar(m, desti, opcions ?? {}, clau, dt, vel, this.cfg.distanciaCasella);
  }

  /** Línea de visió sense travessar cap casella sòlida. */
  _enVista(a, b) {
    const { mapa } = this.ctx;
    if (!mapa.revelat(Math.floor(b.x), Math.floor(b.z))) return false;
    const passos = this.cfg.passosVista;
    for (let i = 1; i < passos; i++) {
      const t = i / passos;
      const x = Math.floor(a.x + (b.x - a.x) * t);
      const z = Math.floor(a.z + (b.z - a.z) * t);
      if (mapa.esSolid(x, z)) return false;
    }
    return true;
  }

  /** És veí de casella (4 o 8)? E21: el veí reacciona sense línia de visió. */
  _esVei(m, e) {
    const dx = Math.abs(Math.floor(e.x) - Math.floor(m.x));
    const dz = Math.abs(Math.floor(e.z) - Math.floor(m.z));
    return dx <= 1 && dz <= 1 && (dx + dz) > 0;
  }

  /** Invasor veí o a la vista (≤ radiLluita). */
  _enemicProper(m) {
    const actiu = (e) => e.categoria === CATEGORIA.HEROI && !e.enMa && e.vida > 0
      && !e.dades?.estabornit && e.anim !== ANIM.ESTABORNIT;
    const veins = this.ctx.entitats.aprop(m.x, m.z, this.cfg.radiVei, actiu);
    for (const e of veins) if (this._esVei(m, e)) return e;
    const candidats = this.ctx.entitats.aprop(m.x, m.z, this.cfg.radiLluita, actiu);
    for (const e of candidats) if (this._enVista(m, e)) return e;
    return null;
  }

  /** Casella pròpia a l'atzar per a passejar o patrullar. */
  _casellaAleatoria(m) {
    const { mapa } = this.ctx;
    const cx = Math.floor(m.x), cz = Math.floor(m.z);
    const r = this.cfg.radiPasseig;
    const llista = [];
    for (let z = cz - r; z <= cz + r; z += 2) {
      for (let x = cx - r; x <= cx + r; x += 2) {
        if (mapa.esCaminable(x, z) && mapa.esSolDe(x, z, BANDOL.MONSTRES)) llista.push({ x, z });
      }
    }
    return llista.length ? this.ctx.atzar.triar(llista) : null;
  }

  /** Camina sense rumb fix: reutilitza el camí ja calculat i no el recalcula. */
  _vagar(m, dt, vel, opcions, clauPrefix, estat, segonsAturar) {
    const { ctx } = this;
    const camins = ctx.serveis.obtenir('joc.camins');
    if (!camins) { m.anim = ANIM.REPOS; return; }
    const d = m.dades;
    const ara = ctx.estat.temps.sim;
    d.estatText = estat;
    if (d.cami) {
      const res = camins.seguirCami(m, dt, vel);
      m.anim = ANIM.CAMINAR;
      if (res !== 'caminant') {
        d.cami = null;
        d.objectiu = null;
        d.vagarFins = ara + segonsAturar;
      }
      return;
    }
    if (camins.tePeticio(m) || ara < (d.vagarFins ?? 0)) { m.anim = ANIM.REPOS; return; }
    const desti = this._casellaAleatoria(m);
    if (!desti) { m.anim = ANIM.REPOS; d.vagarFins = ara + segonsAturar; return; }
    camins.demanarCami({
      ent: m, desti, opcions, prioritat: 90,
      enCami: (cami) => { if (!cami) d.vagarFins = ara + 2; },
    });
    d.objectiu = `${clauPrefix}:${desti.x},${desti.z}`;
    d.vagarFins = ara + segonsAturar;
    m.anim = ANIM.REPOS;
  }

  /** Fa avançar el monstre cap a l'interior tot just ix del Pou. */
  _arribant(m, dt, vel, opcions) {
    const d = m.dades;
    const desti = d.destiArribada;
    if (!desti) return false;
    if (this.ctx.estat.temps.sim > (d.arribadaFins ?? 0)
      || !this.ctx.mapa.esCaminable(desti.x, desti.z)) {
      d.destiArribada = null;
      return false;
    }
    const res = this._apropa(m, desti, opcions, `arribada:${desti.x},${desti.z}`, dt, vel);
    if (res === 'aprop' || res === 'bloquejat') {
      d.destiArribada = null;
      d.vagarFins = 0;
      return false;
    }
    m.anim = ANIM.CAMINAR;
    d.estatText = 'estat.passejant';
    return true;
  }

  /** Acostar-se a l'invasor i atacar (L3 aplicarà el dany). */
  _lluitar(m, enemic, dt, vel, opcions) {
    const { ctx } = this;
    const d = m.dades;
    const equips = ctx.dades.equilibri.monstres?.[m.tipus] ?? {};
    const abast = equips.abast ?? 1;
    const desti = { x: Math.floor(enemic.x), z: Math.floor(enemic.z) };
    d.estatText = 'estat.lluitant';
    d.lluitant = true;
    d.alerta = true;
    d.objectiuEnemic = enemic.id;
    if (!m.icones?.includes(ICONA.ENFADAT)) {
      m.icones = [...(m.icones ?? []).filter((i) => i !== ICONA.ENFADAT), ICONA.ENFADAT];
    }
    const dist = Math.hypot(enemic.x - m.x, enemic.z - m.z);
    if (dist <= abast + 0.5) {
      m.anim = ANIM.ATACAR;
      m.rot = Math.atan2(enemic.x - m.x, enemic.z - m.z);
    } else {
      const res = this._apropa(m, desti, opcions, `lluita:${enemic.id}`, dt, vel);
      m.anim = res === 'bloquejat' ? ANIM.REPOS : ANIM.CAMINAR;
    }
    const ara = ctx.estat.temps.sim;
    if (ara - this._ultimaAlertaAtac >= this.cfg.segonsEntreAlertesAtac) {
      this._ultimaAlertaAtac = ara;
      emetreAlerta(ctx, 'atac', Math.floor(enemic.x), Math.floor(enemic.z));
    }
  }

  /** Anar a cobrar al Sac o la Perola (L1 ja ha pagat). */
  _cobrar(m, dt, vel, opcions) {
    const { ctx } = this;
    const d = m.dades;
    const ara = ctx.estat.temps.sim;
    if (ara > (d.cobrantFins ?? 0)) {
      d.cobrant = false;
      d.estatText = 'estat.passejant';
      return false;
    }
    const magatzem = ctx.serveis.obtenir('joc.economia')?.magatzemProper(m);
    if (!magatzem) { d.cobrant = false; return false; }
    const res = this._apropa(m, magatzem, opcions, `cobrar:${magatzem.x},${magatzem.z}`, dt, vel);
    m.anim = res === 'aprop' ? ANIM.REPOS : ANIM.CAMINAR;
    d.estatText = 'estat.cobrant';
    return true;
  }

  /** Dormir al jaç fins que la son baixa prou. */
  _dormir(m, dt, vel, opcions) {
    const { ctx } = this;
    const d = m.dades;
    const jac = d.jac;
    d.dormint = true;
    if (d.son <= this.cfg.llindarDespertar) {
      d.dormint = false;
      d.estatText = 'estat.passejant';
      const ara = ctx.estat?.temps?.sim ?? 0;
      const seguirCura = (d.curatFins ?? 0) > ara;
      m.icones = (m.icones ?? []).filter((i) => i !== ICONA.SON && (seguirCura || i !== ICONA.CURA));
      return;
    }
    if (!jac) { d.dormint = false; return; }
    const res = this._apropa(m, jac, opcions, `jac:${jac.x},${jac.z}`, dt, vel);
    if (res === 'aprop') {
      m.anim = ANIM.DORMIR;
      d.estatText = 'estat.dormint';
      m.icones = (m.icones ?? []).filter((i) => i !== ICONA.SON);
      if (!m.icones.includes(ICONA.SON)) m.icones.push(ICONA.SON);
      if (ctx.atzar.probabilitat(0.002)) ctx.bus.emit(EV.SO, { nom: 'roncar', x: m.x, z: m.z });
    } else {
      m.anim = ANIM.CAMINAR;
      d.estatText = 'estat.dormint';
    }
  }

  /** Menjar un bunyol del Forn. Torna false si no hi ha Forn (per a seguir). */
  _menjar(m, dt, vel, opcions) {
    const { ctx } = this;
    const d = m.dades;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    const n = ctx.dades.equilibri.necessitats ?? {};
    d.estatText = 'estat.menjant';
    const bunyol = logica?.bunyolProper(m);
    if (!bunyol) {
      const forn = logica?.puntA(SALA.FORN, m);
      if (!forn) return false;
      const res = this._apropa(m, forn, opcions, `forn:${forn.x},${forn.z}`, dt, vel);
      m.anim = res === 'aprop' ? ANIM.REPOS : ANIM.CAMINAR;
      return true;
    }
    const desti = { x: Math.floor(bunyol.x), z: Math.floor(bunyol.z) };
    const res = this._apropa(m, desti, opcions, `bunyol:${bunyol.id}`, dt, vel);
    if (res === 'aprop') {
      d.gana = Math.max(0, d.gana - (n.ganaPerBunyol ?? 35));
      d.humor = clamp(d.humor + (n.humorMenjar ?? 3), 0, 100);
      ctx.entitats.eliminar(bunyol.id);
      m.anim = ANIM.MENJAR;
      ctx.bus.emit(EV.SO, { nom: 'menjar', x: m.x, z: m.z });
      ctx.bus.emit(EV.FX, { tipus: 'cor', x: m.x, y: 0.6, z: m.z });
    } else {
      m.anim = ANIM.CAMINAR;
    }
    return true;
  }

  /** Anar al Bar fins que l'humor se refà. */
  _bar(m, dt, vel, opcions) {
    const { ctx } = this;
    const d = m.dades;
    if (d.enBar && d.humor >= this.cfg.llindarDeixarBar) {
      d.enBar = false;
      d.estatText = 'estat.passejant';
      return false;
    }
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    const desti = logica?.puntA(SALA.BAR, m);
    if (!desti) { d.enBar = false; return false; }
    const res = this._apropa(m, desti, opcions, `bar:${desti.x},${desti.z}`, dt, vel);
    if (res === 'aprop') {
      d.enBar = true;
      d.alBar = true;
      m.anim = ANIM.MENJAR;
      d.estatText = 'estat.esmorzant';
    } else {
      m.anim = ANIM.CAMINAR;
      d.estatText = 'estat.esmorzant';
    }
    return true;
  }

  /** Feina segons el tipus de monstre. Torna false si no hi ha sala. */
  _treballar(m, dt, vel, opcions) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    if (!logica) return false;
    let tipusSala, anim, estat, accio;
    switch (m.tipus) {
      case MONSTRE.BRUIXA:
        tipusSala = SALA.RONDALLES; anim = ANIM.LLEGIR; estat = 'estat.investigant'; accio = 'investigant';
        break;
      case MONSTRE.DIMONI:
      case MONSTRE.QUARANTAMAULA:
        tipusSala = SALA.TALLER; anim = ANIM.TREBALLAR; estat = 'estat.fabricant'; accio = 'fabricant';
        break;
      case MONSTRE.HOME_DEL_SAC:
        tipusSala = SALA.SAC; anim = ANIM.REPOS; estat = 'estat.treballant'; accio = 'vigilar';
        break;
      case MONSTRE.BUBOTA:
        this._vagar(m, dt, vel, opcions, 'patrulla', 'estat.treballant', this.cfg.segonsPatrulla);
        return true;
      default:
        tipusSala = SALA.TRINQUET; anim = ANIM.ENTRENAR; estat = 'estat.entrenant'; accio = 'entrenant';
        break;
    }
    if (accio === 'entrenant' && ctx.estat.recursos.caramels <= 0) return false;
    const desti = logica.puntA(tipusSala, m);
    if (!desti) return false;
    const res = this._apropa(m, desti, opcions, `${accio}:${desti.x},${desti.z}`, dt, vel);
    if (res === 'aprop') {
      m.anim = anim;
      m.dades.estatText = estat;
      if (accio === 'entrenant') m.dades.entrenant = true;
      if (accio === 'investigant') {
        m.dades.investigant = true;
        m.dades.puntsRecerca = eq.recerca?.puntsPerSegonBruixa ?? 1;
      }
      if (accio === 'fabricant') {
        m.dades.fabricant = true;
        m.dades.puntsFabricacio = eq.fabricacio?.puntsPerSegon?.[m.tipus]
          ?? eq.recerca?.puntsPerSegonAltres ?? 0.3;
      }
      if (accio === 'vigilar') m.rot = Math.atan2(desti.x + 0.5 - m.x, desti.z + 0.5 - m.z);
      if (accio === 'entrenant' && ctx.atzar.probabilitat(0.004)) {
        ctx.bus.emit(EV.SO, { nom: 'trinquet_pilota', x: m.x, z: m.z });
      }
    } else {
      m.anim = ANIM.CAMINAR;
      m.dades.estatText = estat;
    }
    return true;
  }

  /** Ajuda de recerca només per a un monstre realment ociós i sense Bruixa. */
  ajudarRecerca(m, dt, vel, opcions = {}) {
    const { ctx } = this;
    if (m.bandol !== BANDOL.MONSTRES || m.enMa || !(m.vida > 0)
      || m.dades?.estabornit || (m.dades?.atordit ?? 0) > 0 || m.dades?.vaga
      || !ctx.estat.recerca?.actual) return false;
    const logica = ctx.serveis.obtenir('joc.sales_logica');
    const desti = logica?.puntA(SALA.RONDALLES, m);
    if (!desti) return false;
    const monstres = ctx.entitats.perCategoria(CATEGORIA.MONSTRE);
    if (monstres.some(e => e.bandol === BANDOL.MONSTRES
      && e.tipus === MONSTRE.BRUIXA && e.vida > 0)) return false;
    if (monstres.some(e => e.id !== m.id && e.bandol === BANDOL.MONSTRES
      && e.vida > 0 && !e.enMa && !e.dades?.estabornit
      && !(e.dades?.atordit > 0) && !e.dades?.vaga && e.dades?.ajudantRecerca)) return false;
    const clau = `ajuda_recerca:${desti.x},${desti.z}`;
    const descans = ctx.serveis.obtenir('joc.butonis')?.cfg?.segonsEntrePeticions ?? 1;
    if (m.dades.camiFallitPer === clau
      && ctx.estat.temps.sim - m.dades.camiFallit < descans) return false;
    // Un camí parcial no prova que l'ajudant puga arribar a la sala.
    const res = this._apropa(m, desti, { ...opcions, parcial: false }, clau, dt, vel);
    if (res === 'bloquejat') return false;
    m.dades.ajudantRecerca = true;
    m.dades.estatText = 'estat.investigant';
    if (res === 'aprop') {
      m.anim = ANIM.LLEGIR;
      m.dades.investigant = true;
      m.dades.puntsRecerca = ctx.dades.equilibri.recerca?.puntsPerSegonAltres ?? 0.6;
    } else m.anim = ANIM.CAMINAR;
    return true;
  }

  /** Objectiu de combat d'una criatura (per a L3). */
  objectiu(ent) {
    const id = ent?.dades?.objectiuEnemic;
    if (!id || !ent.dades.lluitant) return null;
    return this.ctx.entitats.get(id) ?? null;
  }

  /** Estan lluitant? */
  enCombat(ent) {
    return !!ent?.dades?.lluitant;
  }

  /** Un tick de la màquina d'estats. */
  tick(dt) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const n = eq.necessitats ?? {};
    const cfg = this.cfg;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      try {
      if (m.tipus === MONSTRE.BUTONI || m.enMa) continue;
      // B14: ganxo opt-in; els altres nivells no registren este servei.
      if (ctx.serveis.obtenir('joc.fugida_papa')?.pas(m, dt)) continue;
      this._assegurar(m);
      const d = m.dades;
      if (d.atordit > 0) { d.investigant = false; d.ajudantRecerca = false; d.atordit -= dt; m.anim = ANIM.ATORDIT; continue; }
      if (d.estabornit) { cancelarMigdiadaCau(m); d.investigant = false; d.ajudantRecerca = false; m.anim = ANIM.ESTABORNIT; d.estatText = 'estat.estabornit'; continue; }
      d.entrenant = false;
      d.investigant = false;
      d.ajudantRecerca = false;
      d.fabricant = false;
      d.alBar = false;
      d.lluitant = false;
      d.alerta = false;
      d.objectiuEnemic = null;
      const vel = eq.monstres?.[m.tipus]?.velocitat ?? 1.5;
      const opcions = { travessaAigua: !!eq.monstres?.[m.tipus]?.travessaAigua };

      // E21: després d'estabornit, abans de vaga/faena.
      const enemic = this._enemicProper(m);
      if (enemic) { cancelarMigdiadaCau(m); this._lluitar(m, enemic, dt, vel, opcions); continue; }
      if (d.vaga) {
        cancelarMigdiadaCau(m);
        m.anim = ANIM.REPOS;
        d.estatText = 'estat.vaga';
        continue;
      }
      if (d.cobrant && this._cobrar(m, dt, vel, opcions)) continue;
      if (d.migdiadaActiva) {
        d.migdiadaRestant = (d.migdiadaRestant ?? 0) - dt;
        d.migdiadaMaxRestant = (d.migdiadaMaxRestant ?? 24) - dt;
        const encaraFerit = m.vida < m.vidaMax - 0.5;
        const teSon = (d.son ?? 0) > this.cfg.llindarDespertar;
        if (d.migdiadaMaxRestant <= 0 || (d.migdiadaRestant <= 0 && !encaraFerit && !teSon)) {
          cancelarMigdiadaCau(m);
        } else {
          const desti = d.migdiadaCasella ?? d.jac;
          if (!desti || Math.hypot((desti.x + 0.5) - m.x, (desti.z + 0.5) - m.z) <= this.cfg.distanciaCasella) {
            m.anim = ANIM.DORMIR;
            d.estatText = 'estat.dormint';
            if (ctx.atzar.probabilitat(0.003)) ctx.bus.emit(EV.SO, { nom: 'roncar', x: m.x, z: m.z });
          } else {
            const res = this._apropa(m, desti, opcions, `migdiada:${desti.x},${desti.z}`, dt, vel);
            m.anim = res === 'aprop' ? ANIM.DORMIR : ANIM.CAMINAR;
            d.estatText = 'estat.dormint';
          }
          continue;
        }
      }
      if ((d.dormint || d.son >= (n.llindarSon ?? 80)) && d.jac) {
        this._dormir(m, dt, vel, opcions);
        continue;
      }
      if (d.gana >= (n.llindarGana ?? 70) && this._menjar(m, dt, vel, opcions)) continue;
      // F.7 posa el Bar darrere de «treballar». En la pràctica això faria el
      // Bar inútil: qualsevol monstre amb Trinquet/Rondalles/Taller continuaria
      // treballant fins a la vaga i l'humor no es podria recuperar. Per això,
      // amb humor < llindarBar, el Bar passa per davant de la faena; és l'única
      // inversió de la llista i està justificada a les notes del lliurament.
      if ((d.enBar || d.humor < cfg.llindarBar) && this._bar(m, dt, vel, opcions)) continue;
      if (this._arribant(m, dt, vel, opcions)) continue;
      if (this._treballar(m, dt, vel, opcions)) continue;
      if (this.ajudarRecerca(m, dt, vel, opcions)) continue;
      this._vagar(m, dt, vel, opcions, 'passeig', 'estat.passejant', cfg.segonsPasseig);
      } catch (err) {
        ctx.log?.('jugabilitat.criatures', err?.message ?? err);
      }
    }
  }
}

const criatures = {
  id: 'jugabilitat.criatures',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Criatures(ctx);
    ctx.serveis.registrar('joc.criatures', this.api);
  },

  tick(dt, ctx) {
    try { this.api.tick(dt); } catch (err) { ctx?.log?.('jugabilitat.criatures', err?.message ?? err); }
  },
};

export default criatures;
