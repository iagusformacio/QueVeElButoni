/**
 * Especials i aures de monstres i invasors. Propietari: ELENA (L3).
 *
 * Llig SEMPRE `equilibri.monstres[tipus].especial`, `equilibri.herois[tipus].especial`
 * i els camps `aura` / `mascleta` / `immunePor` / `auraVelocitat`. No duplica
 * cap número dins del codi.
 *
 *  - Monstres: Esglai (Bubota), Cudolada (Quarantamaula), Ensacar (Home del
 *    Sac), Petardet (Dimoni), Entrada (Moro Mussa) i Ensumada (Home dels Nassos).
 *  - Invasors: Entrepà + xiulet (Monitora), Petard de mà (President),
 *    Ventallada i Mascletà (Fallera).
 *  - Aures: el Guiri reduïx el dany i l'humor dels monstres propers; el
 *    President accelera la colla; la Monitora immunitza contra la Por.
 *
 * Servici «joc.especials»: multiplicadorDany, reduccioFrontal, esImmunePor,
 * bonusVelocitat, porA.
 */
import {
  EV, BANDOL, CATEGORIA, MONSTRE, HEROI, PROJECTIL, ICONA, ANIM,
  VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';
import { inicialitzarValentia } from './valentia.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.combat ?? {};
  const e = ctx.dades.equilibri?.jugabilitat?.especials ?? {};
  return {
    radiAuraPresident: c.radiAuraPresident ?? 5,
    radiXiulet: c.radiXiulet ?? 4,
    segonsEntreEnsumades: e.segonsEntreEnsumades ?? 15,
    segonsAura: e.segonsAura ?? 0.6,
  };
}

/** Noms d'habilitat que el switch reconeix (equilibri.especial.nom). E23. */
const HABILITATS = Object.freeze({
  monstres: ['esglai', 'cudolada', 'ensacar', 'petardet', 'entrada', 'ensumada'],
  herois: ['entrepa', 'petard_ma', 'ventallada'],
});

const afegirIcona = (ent, icona) => {
  const l = ent.icones ?? (ent.icones = []);
  if (!l.includes(icona)) l.push(icona);
};
const llevarIcona = (ent, icona) => {
  if (Array.isArray(ent.icones)) ent.icones = ent.icones.filter((i) => i !== icona);
};

export class Especials {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
  }

  /** Monstres que poden actuar. */
  _monstreActiu(ent) {
    return !!ent && ent.categoria === CATEGORIA.MONSTRE && ent.vida > 0
      && !ent.dades?.estabornit && !ent.enMa && !ent.dades?.vaga && !ent.dades?.fugidaPapa;
  }

  /** Invasors que poden actuar. */
  _heroiActiu(ent) {
    return !!ent && ent.categoria === CATEGORIA.HEROI && ent.vida > 0
      && !ent.dades?.estabornit && !ent.dades?.alRaco && !ent.dades?.derrotat
      && !ent.dades?.fugint && !ent.dades?.portatPer;
  }

  /** Multiplicador de dany de l'atacant (Entrada + aura del Guiri). */
  multiplicadorDany(ent) {
    const { ctx } = this;
    const ara = ctx.estat.temps.sim;
    const d = ent.dades ?? {};
    let m = 1;
    const entrada = ctx.dades.equilibri.monstres?.[MONSTRE.MORO_MUSSA]?.especial ?? {};
    if (d.entradaFins > ara) m *= 1 + (entrada.bonusDany ?? 0.25);
    const aura = ctx.dades.equilibri.herois?.[HEROI.GUIRI]?.aura ?? {};
    if (ent.bandol === BANDOL.MONSTRES && d.auraGuiriFins > ara) {
      m *= 1 - (aura.reduccioDany ?? 0.3);
    }
    return m;
  }

  /** La Fallera rep menys dany si la colpegen de front (±angleFrontal). */
  reduccioFrontal(defensor, atacant) {
    if (!defensor || defensor.tipus !== HEROI.FALLERA || !atacant) return 1;
    const st = this.ctx.dades.equilibri.herois?.[HEROI.FALLERA] ?? {};
    const angle = st.angleFrontal ?? 60;
    const fx = Math.sin(defensor.rot ?? 0), fz = Math.cos(defensor.rot ?? 0);
    const dx = atacant.x - defensor.x, dz = atacant.z - defensor.z;
    const dist = Math.hypot(dx, dz) || 1;
    const cos = (fx * dx + fz * dz) / dist;
    if (cos >= Math.cos((angle * Math.PI) / 180)) return 1 - (st.reduccioFrontal ?? 0.5);
    return 1;
  }

  /** La Fallera no té por; el xiulet de la Monitora immunitza la colla. */
  esImmunePor(ent) {
    if (!ent) return true;
    if (this.ctx.dades.equilibri.herois?.[ent.tipus]?.immunePor) return true;
    return (ent.dades?.xiuletFins ?? 0) > this.ctx.estat.temps.sim;
  }

  /** Bonus de velocitat que `herois.velocitat()` aplicarà. */
  bonusVelocitat(ent) {
    return ent?.dades?.velocitatExtra ?? 0;
  }

  /** E23: el tipus té habilitat a equilibri i el switch la reconeix. */
  usaHabilitat(tipus) {
    const eq = this.ctx.dades.equilibri;
    const nom = eq.monstres?.[tipus]?.especial?.nom ?? eq.herois?.[tipus]?.especial?.nom;
    if (!nom) return false;
    return HABILITATS.monstres.includes(nom) || HABILITATS.herois.includes(nom);
  }

  /** Espanta un invasor respectant la immunitat a la Por. */
  porA(ent, segons, font = null) {
    if (this.esImmunePor(ent)) return false;
    const herois = this.ctx.serveis.obtenir('joc.herois');
    if (!herois?.espantar) return false;
    const ok = herois.espantar(ent, segons);
    if (ok && font) this.ctx.log('jugabilitat.especials', 'por', font.tipus, ent.id);
    return ok;
  }

  /** Aures persistents (Guiri, President, Monitora). */
  _aures(ara) {
    const { ctx } = this;
    const monstres = ctx.entitats.perCategoria(CATEGORIA.MONSTRE);
    const herois = ctx.entitats.perCategoria(CATEGORIA.HEROI);
    for (const m of monstres) {
      m.dades.humorPerSegonExtra = 0;
      if ((m.dades.auraGuiriFins ?? 0) < ara) llevarIcona(m, ICONA.HORROR);
    }
    for (const h of herois) {
      h.dades.velocitatExtra = 0;
      h.dades.xiuletFins = 0;
    }
    const aura = ctx.dades.equilibri.herois?.[HEROI.GUIRI]?.aura ?? {};
    for (const g of herois) {
      if (g.tipus !== HEROI.GUIRI || !this._heroiActiu(g)) continue;
      for (const m of ctx.entitats.aprop(g.x, g.z, aura.radi ?? 4,
        (e) => this._monstreActiu(e))) {
        m.dades.auraGuiriFins = ara + this.cfg.segonsAura;
        m.dades.humorPerSegonExtra = aura.humorPerSegon ?? -1;
        afegirIcona(m, ICONA.HORROR);
      }
    }
    const vel = ctx.dades.equilibri.herois?.[HEROI.PRESIDENT]?.auraVelocitat ?? 0;
    for (const p of herois) {
      if (p.tipus !== HEROI.PRESIDENT || !this._heroiActiu(p)) continue;
      for (const a of ctx.entitats.aprop(p.x, p.z, this.cfg.radiAuraPresident,
        (e) => e.id !== p.id && this._heroiActiu(e))) {
        a.dades.velocitatExtra = vel;
      }
    }
    for (const mon of herois) {
      if (mon.tipus !== HEROI.MONITORA || !this._heroiActiu(mon)) continue;
      const immunitza = ctx.dades.equilibri.herois?.[HEROI.MONITORA]?.xiuletImmunitzaPor;
      if (!immunitza) continue;
      for (const a of ctx.entitats.aprop(mon.x, mon.z, this.cfg.radiXiulet,
        (e) => this._heroiActiu(e))) {
        a.dades.xiuletFins = ara + this.cfg.segonsAura;
      }
    }
  }

  /** R19.2: tots els especials de monstre són BU, mai projectils ni colps.
   * La potència reutilitza la xifra de l'especial quan existix; en la resta,
   * és el doble de l'atac base (provisional fins a l'equilibri R6.2).
   */
  _especialsMonstres(ara) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const combat = ctx.serveis.obtenir('joc.combat');
    if (!combat?.ensurts) return;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (!this._monstreActiu(m) || (m.dades.atorditFins ?? 0) > ara) continue;
      const stats = eq.monstres?.[m.tipus] ?? {};
      const esp = stats.especial;
      if (!esp?.nom || !HABILITATS.monstres.includes(esp.nom) || ara < (m.dades.especialFins ?? 0)) continue;
      const abast = esp.abast ?? esp.radi ?? ((stats.abast ?? 1) + 1);
      const obj = ctx.entitats.mesProxima(m.x, m.z, abast, e => {
        if (!this._heroiActiu(e)) return false;
        if (esp.nom !== 'ensacar') return true;
        if (!inicialitzarValentia(e, eq)) return false;
        return e.dades.valentia / Math.max(1, e.dades.valentiaMax) <= (esp.llindarVida ?? 0.3);
      });
      if (!obj) continue;
      const radi = esp.nom === 'esglai' ? (esp.radi ?? 3)
        : esp.nom === 'petardet' ? (esp.radi ?? 0) : 0;
      // Sempre supera el BU normal fins i tot amb nivell i aures; R6.2 ho
      // podrà calibrar després de la integració, sense tocar equilibri ara.
      const potenciaNormal = combat.danyBase(m) * combat.multiplicadorDany(m);
      const potencia = Math.max(esp.valentia ?? esp.dany ?? 0, potenciaNormal * 2);
      const visual = { esglai:'boira_aigua', cudolada:'notes_musica', ensacar:'fum',
        petardet:'confeti', entrada:'notes_musica', ensumada:'esglai' }[esp.nom];
      // Efectes auxiliars no violents ocorren en el pic, mai en una acció
      // interrompuda abans. El rellotge del buff comença al mateix impacte.
      const enImpacte = () => {
        const instant = ctx.estat.temps.sim;
        if (esp.nom === 'entrada') {
          for (const a of ctx.entitats.aprop(m.x, m.z, esp.radi ?? 4, e => this._monstreActiu(e)))
            a.dades.entradaFins = instant + (esp.durada ?? 10);
        } else if (esp.nom === 'ensumada' && !obj.dades.ensumat) {
          obj.dades.ensumat = true;
          emetreAlerta(ctx, 'atac', Math.floor(obj.x), Math.floor(obj.z));
        }
      };
      const ok = combat.ensurts.iniciar(m, obj, potencia, {
        abast, refredament: stats.cadencia ?? .5,
        especial: { nom: esp.nom, radi, visual, enImpacte,
          centre: esp.nom === 'esglai' ? 'atacant' : 'victima' },
      });
      if (!ok) continue;
      m.dades.especialFins = ara + (esp.recarrega ?? this.cfg.segonsEntreEnsumades);
    }
  }

  /** Especials dels invasors. */
  _especialsHerois(ara) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const combat = ctx.serveis.obtenir('joc.combat');
    for (const h of ctx.entitats.perCategoria(CATEGORIA.HEROI)) {
      if (!this._heroiActiu(h) || (h.dades.atorditFins ?? 0) > ara) continue;
      const esp = eq.herois?.[h.tipus]?.especial;
      if (!esp?.nom || ara < (h.dades.especialFins ?? 0)) continue;
      switch (esp.nom) {
        case 'entrepa': {
          const aliats = ctx.entitats.aprop(h.x, h.z, esp.radi ?? 3,
            (e) => this._heroiActiu(e) && e.vida < e.vidaMax);
          if (!aliats.length || !combat) continue;
          h.dades.especialFins = ara + (esp.recarrega ?? 8);
          for (const a of aliats) combat.curar(a, esp.cura ?? 40, h);
          ctx.bus.emit(EV.SO, { nom: 'xiulet', x: h.x, z: h.z });
          ctx.bus.emit(EV.FX, { tipus: 'cor', x: h.x, y: 0.7, z: h.z });
          break;
        }
        case 'petard_ma': {
          const obj = ctx.entitats.mesProxima(h.x, h.z, esp.abast ?? 4,
            (e) => this._monstreActiu(e));
          if (!obj || !combat) continue;
          h.dades.especialFins = ara + (esp.recarrega ?? 6);
          combat.disparar(h, obj, esp.dany ?? 35, {
            tipus: PROJECTIL.PETARD, radi: esp.radi ?? 2,
          });
          ctx.bus.emit(EV.FX, { tipus: 'foc', x: h.x, y: 0.5, z: h.z });
          ctx.bus.emit(EV.SO, { nom: 'masclet', x: h.x, z: h.z });
          break;
        }
        case 'ventallada': {
          const objectius = ctx.entitats.aprop(h.x, h.z, esp.abast ?? 2,
            (e) => this._monstreActiu(e));
          if (!objectius.length || !combat) continue;
          h.dades.especialFins = ara + (esp.recarrega ?? 7);
          for (const m of objectius) {
            combat.ferir(m, esp.dany ?? 60, h);
            combat.espentar(m, m.x - h.x, m.z - h.z, esp.espenta ?? 1.5);
          }
          ctx.bus.emit(EV.SO, { nom: 'ventallada', x: h.x, z: h.z });
          ctx.bus.emit(EV.CAMERA_SACSEJAR, { intensitat: 0.35, durada: 0.35 });
          break;
        }
        default:
          break;
      }
    }
  }

  /** Mascletà de la Fallera: una sola vegada en baixar del 50 % de vida. */
  _mascleta(ara) {
    const { ctx } = this;
    const cfg = ctx.dades.equilibri.herois?.[HEROI.FALLERA]?.mascleta;
    if (!cfg) return;
    const combat = ctx.serveis.obtenir('joc.combat');
    for (const f of ctx.entitats.perTipus(HEROI.FALLERA)) {
      if (!this._heroiActiu(f) || f.dades?.mascletaFeta) continue;
      if (f.vida > f.vidaMax * (cfg.llindarVida ?? 0.5)) continue;
      f.dades.mascletaFeta = true;
      f.dades.mascletaFins = ara;
      for (const m of ctx.entitats.aprop(f.x, f.z, cfg.radi ?? 4,
        (e) => this._monstreActiu(e))) {
        combat?.ferir(m, cfg.dany ?? 80, f);
        combat?.atordir(m, cfg.atordir ?? 2);
      }
      ctx.bus.emit(EV.CAMERA_SACSEJAR, { intensitat: 1, durada: 1.2 });
      ctx.bus.emit(EV.SO, { nom: 'mascleta', x: f.x, z: f.z });
      ctx.bus.emit(EV.FX, { tipus: 'explosio', x: f.x, y: 0.6, z: f.z });
      ctx.bus.emit(EV.FX, { tipus: 'foc', x: f.x, y: 0.3, z: f.z });
      emetreAlerta(ctx, 'atac', Math.floor(f.x), Math.floor(f.z));
    }
  }

  /** L'Entrada del Moro Mussa encoratja tothom quan arriba. */
  _entradaMussa(ent) {
    const { ctx } = this;
    const esp = ctx.dades.equilibri.monstres?.[MONSTRE.MORO_MUSSA]?.especial ?? {};
    const ara = ctx.estat.temps.sim;
    let n = 0;
    for (const a of ctx.entitats.aprop(ent.x, ent.z, esp.radi ?? 4,
      (e) => this._monstreActiu(e))) {
      a.dades.entradaFins = ara + (esp.durada ?? 10);
      n++;
    }
    ctx.bus.emit(EV.FX, { tipus: 'notes_musica', x: ent.x, y: 1, z: ent.z });
    ctx.log('jugabilitat.especials', 'entrada', n, 'aliats');
  }

  /** Avís de l'Home dels Nassos quan comença una onada. */
  _avisarOnada() {
    const { ctx } = this;
    const nassos = ctx.entitats.perTipus(MONSTRE.HOME_DELS_NASSOS);
    if (!nassos.length) return;
    ctx.bus.emit(EV.MENTORA, { clau: 'mentora.onada.s_acosten', prioritat: 2 });
    ctx.bus.emit(EV.SO, { nom: 'xiulet', x: nassos[0].x, z: nassos[0].z });
  }

  tick() {
    try {
      const ara = this.ctx.estat.temps.sim;
      this._aures(ara);
      this._especialsMonstres(ara);
      this._especialsHerois(ara);
      this._mascleta(ara);
    } catch (err) {
      this.ctx.log?.('jugabilitat.especials', err?.message ?? err);
    }
  }
}

const especials = {
  id: 'jugabilitat.especials',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Especials(ctx);
    ctx.serveis.registrar('joc.especials', this.api);
    ctx.bus.on(EV.CRIATURA_ARRIBA, ({ id, tipus }) => {
      if (tipus !== MONSTRE.MORO_MUSSA) return;
      const ent = ctx.entitats.get(id);
      if (ent) this.api._entradaMussa(ent);
    });
    ctx.bus.on(EV.ONADA_INICI, () => this.api._avisarOnada());
  },

  tick(dt, ctx) {
    try { this.api.tick(); } catch (err) { ctx?.log?.('jugabilitat.especials', err?.message ?? err); }
  },
};

export default especials;
