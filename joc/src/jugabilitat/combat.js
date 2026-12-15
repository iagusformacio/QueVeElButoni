/**
 * Combat cos a cos, a distància i defensa de la Perola. Propietari: ELENA (L3).
 *
 * - Dany = `atac × bonusPerNivell` (via `joc.experiencia.bonus`) × els
 *   multiplicadors d'auras i especials (`joc.especials`). Es respecta la
 *   `cadencia` de cada fitxa d'equilibri.monstres / equilibri.herois.
 * - Cos a cos si la distància ≤ `abast` + radi; a distància amb entitats
 *   `PROJECTIL.*` que volen cap al blanc i fan el dany en arribar (amb dany
 *   en àrea opcional). ENTITAT_FERIDA, SO cop/cop_fort, FX espurnes.
 * - XP en combat (`combatXpPerDany`) per als monstres que fan dany.
 * - Vida 0: monstre → `joc.necessitats.estabornir`; heroi → `joc.herois.derrotar`
 *   (ningú mor). Perola a 0 → derrota (F.8).
 *
 * Servici «joc.combat»: ferir, curar, atordir, espentar, disparar, danyBase,
 * multiplicadorDany, vidaPerola.
 */
import {
  EV, SALA, BANDOL, CATEGORIA, MONSTRE, HEROI, PROJECTIL, ANIM, ICONA,
  FASE, VERSIO_CONTRACTE,
} from '../nucli/contracte.js';
import { emetreAlerta } from './economia.js';
import { EnsurtsR19 } from './ensurts_r19_2c.js';
import { reduirValentia } from './valentia.js';

/** Configuració amb valors de seguretat. */
function configuracio(ctx) {
  const c = ctx.dades.equilibri?.jugabilitat?.combat ?? {};
  return {
    velocitatProjectil: c.velocitatProjectil ?? 9,
    radiImpacte: c.radiImpacte ?? 0.45,
    segonsFerit: c.segonsFerit ?? 0.35,
    segonsImmunitatFerit: c.segonsImmunitatFerit ?? 1.8,
    segonsEntreAlertesPerola: c.segonsEntreAlertesPerola ?? 12,
    segonsEntreMentoresPerola: c.segonsEntreMentoresPerola ?? 40,
  };
}

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Nombre finit; si no, el fallback. Evita NaN a vida/dany. */
const n = (v, fb = 0) => {
  const x = Number(v);
  return Number.isFinite(x) ? x : fb;
};

export class Combat {
  /** @param {object} ctx */
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracio(ctx);
    this.ensurts = new EnsurtsR19(ctx);
    this._ultimaAlertaPerola = -Infinity;
    this._ultimaMentoraPerola = -Infinity;
  }

  /** Fitxa d'atac d'una entitat (monstre o heroi). */
  _stats(ent) {
    const eq = this.ctx.dades.equilibri;
    return ent.categoria === CATEGORIA.HEROI
      ? (eq.herois?.[ent.tipus] ?? {})
      : (eq.monstres?.[ent.tipus] ?? {});
  }

  /** Dany base: atac × (1 + bonusPerNivell × (nivell − 1)). */
  danyBase(ent) {
    if (!ent) return 0;
    const bonus = n(this.ctx.serveis.obtenir('joc.experiencia')?.bonus(ent), 1);
    return Math.max(0, n(this._stats(ent).atac) * bonus);
  }

  /** Multiplicador d'atac (Entrada del Moro Mussa, aura del Guiri…). */
  multiplicadorDany(ent) {
    return this.ctx.serveis.obtenir('joc.especials')?.multiplicadorDany?.(ent) ?? 1;
  }

  /** Reducció de dany del defensor (Fallera de front). */
  reduccioFrontal(defensor, atacant) {
    return this.ctx.serveis.obtenir('joc.especials')?.reduccioFrontal?.(defensor, atacant) ?? 1;
  }

  /** Projectil segons qui dispara. */
  _tipusProjectil(ent) {
    if (ent.categoria === CATEGORIA.HEROI) return PROJECTIL.CARAMEL;
    if (ent.tipus === MONSTRE.QUARANTAMAULA) return PROJECTIL.CUDOL;
    if (ent.tipus === MONSTRE.DIMONI || ent.tipus === HEROI.PRESIDENT) {
      return PROJECTIL.PETARD;
    }
    return PROJECTIL.MAL_ULL;
  }

  /** Crea un projectil que perseguix l'objectiu fins a l'impacte. */
  disparar(atacant, objectiu, dany, opcions = {}) {
    const { ctx } = this;
    if (!atacant || !objectiu) return null;
    const tipus = opcions.tipus ?? this._tipusProjectil(atacant);
    const p = ctx.entitats.crear(tipus, {
      x: atacant.x, z: atacant.z, y: 0.5,
      bandol: atacant.bandol,
      vida: 1, vidaMax: 1,
      dades: {
        objectiuId: objectiu.id,
        atacantId: atacant.id,
        dany,
        radi: opcions.radi ?? 0,
        velocitat: opcions.velocitat ?? this.cfg.velocitatProjectil,
      },
    });
    atacant.anim = ANIM.DISPARAR;
    ctx.bus.emit(EV.SO, { nom: 'cop', x: atacant.x, z: atacant.z });
    ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: atacant.x, y: 0.5, z: atacant.z });
    return p;
  }

  /** Mou els projectils i aplica el dany en arribar. */
  _projectils(dt) {
    const { ctx } = this;
    for (const p of ctx.entitats.perCategoria(CATEGORIA.PROJECTIL)) {
      const d = p.dades;
      const objectiu = ctx.entitats.get(d.objectiuId);
      if (!objectiu || objectiu.vida <= 0 || objectiu.dades?.estabornit) {
        ctx.entitats.eliminar(p.id);
        continue;
      }
      const atacant = ctx.entitats.get(d.atacantId) ?? null;
      const dx = objectiu.x - p.x, dz = objectiu.z - p.z;
      const dist = Math.hypot(dx, dz) || 1e-6;
      const pas = (d.velocitat ?? this.cfg.velocitatProjectil) * dt;
      if (dist > pas + this.cfg.radiImpacte) {
        ctx.entitats.moure(p, p.x + (dx / dist) * pas, p.z + (dz / dist) * pas);
        p.rot = Math.atan2(dx, dz);
        continue;
      }
      p.x = objectiu.x;
      p.z = objectiu.z;
      this.ferir(objectiu, d.dany, atacant);
      if (d.radi > 0) {
        for (const e of ctx.entitats.aprop(p.x, p.z, d.radi, (o) => o.id !== objectiu.id
          && o.bandol === objectiu.bandol
          && (o.categoria === CATEGORIA.MONSTRE || o.categoria === CATEGORIA.HEROI)
          && o.vida > 0)) {
          this.ferir(e, d.dany, atacant);
        }
        ctx.bus.emit(EV.FX, { tipus: 'explosio', x: p.x, y: 0.4, z: p.z });
        ctx.bus.emit(EV.SO, { nom: 'masclet', x: p.x, z: p.z });
      }
      ctx.entitats.eliminar(p.id);
    }
  }

  /** Aplica una ferida i, si cal, la derrota / estaborniment. */
  ferir(defensor, dany, atacant = null, opcions = {}) {
    const { ctx } = this;
    if (!defensor || !ctx.entitats.existix?.(defensor.id) || n(dany) <= 0) return 0;
    if (defensor.categoria === CATEGORIA.HEROI) {
      // Compatibilitat de trampes i encanteris: sense canviar vida ni emetre ferides.
      const r = reduirValentia(defensor, ctx.dades.equilibri, n(dany), atacant?.tipus);
      if (r?.quantitat > 0 && atacant?.bandol === BANDOL.MONSTRES) {
        const xp = ctx.dades.equilibri.experiencia?.combatXpPerDany ?? 0.5;
        ctx.serveis.obtenir('joc.experiencia')?.afegir(atacant, r.quantitat * xp);
      }
      if (r?.nouZero) ctx.serveis.obtenir('joc.herois')?.fugirPerPor?.(defensor);
      return r?.quantitat ?? 0;
    }
    if (defensor.dades?.estabornit || defensor.dades?.derrotat) return 0;
    if (!defensor.dades) defensor.dades = {};
    const ara = n(ctx.estat?.temps?.segons);
    const factor = opcions.ignoraFrontal ? 1 : n(this.reduccioFrontal(defensor, atacant), 1);
    const efectiu = Math.max(0, n(dany) * factor);
    if (efectiu <= 0) return 0;
    defensor.vida = Math.max(0, n(defensor.vida) - efectiu);
    if (ara >= n(defensor.dades.immunitatFeritFins, -Infinity)) {
      defensor.dades.feritFins = ara + this.cfg.segonsFerit;
      defensor.dades.immunitatFeritFins = ara + this.cfg.segonsFerit + this.cfg.segonsImmunitatFerit;
      defensor.anim = ANIM.FERIT;
    }
    ctx.bus.emit(EV.ENTITAT_FERIDA, {
      id: defensor.id, dany: efectiu, font: atacant?.id ?? opcions.font ?? 'desconegut',
    });
    ctx.bus.emit(EV.SO, {
      nom: efectiu >= 30 ? 'cop_fort' : 'cop', x: defensor.x, z: defensor.z,
    });
    ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: defensor.x, y: 0.5, z: defensor.z });
    if (atacant?.bandol === BANDOL.MONSTRES) {
      const xp = ctx.dades.equilibri.experiencia?.combatXpPerDany ?? 0.5;
      ctx.serveis.obtenir('joc.experiencia')?.afegir(atacant, efectiu * xp);
    }
    if (defensor.vida > 0) return efectiu;
    if (defensor.categoria === CATEGORIA.HEROI) {
      ctx.serveis.obtenir('joc.herois')?.derrotar(defensor, atacant);
    } else if (defensor.categoria === CATEGORIA.MONSTRE) {
      ctx.serveis.obtenir('joc.necessitats')?.estabornir(defensor);
    }
    return efectiu;
  }

  /** Cura (entrepà de la Monitora, herbes de la Iaia en L4). */
  curar(ent, quantitat, font = null) {
    const { ctx } = this;
    if (!ent || n(ent.vida) <= 0 || ent.dades?.estabornit) return 0;
    const abans = n(ent.vida);
    const max = n(ent.vidaMax, abans);
    ent.vida = Math.min(max, abans + n(quantitat));
    const cura = ent.vida - abans;
    if (cura <= 0) return 0;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.CURA)) icones.push(ICONA.CURA);
    ent.dades.curatFins = ctx.estat.temps.sim + 3;
    ctx.bus.emit(EV.FX, { tipus: 'cura', x: ent.x, y: 0.6, z: ent.z });
    ctx.bus.emit(EV.SO, { nom: 'cura', x: ent.x, z: ent.z });
    if (font) ctx.log('jugabilitat.combat', 'cura', font.tipus, ent.id, cura);
    return cura;
  }

  /** Atordir uns segons (mascletà, Ensacar, trampes). */
  atordir(ent, segons) {
    if (!ent || ent.vida <= 0) return false;
    // Si l'efecte arriba després de reduir la valentia a zero, no ha de
    // substituir l'animació ni interrompre la fugida definitiva.
    if (ent.categoria === CATEGORIA.HEROI && ent.dades?.fugint && ent.dades?.fugidaPerValentia) return false;
    ent.dades.atorditFins = this.ctx.estat.temps.sim + segons;
    ent.anim = ANIM.ATORDIT;
    const icones = ent.icones ?? (ent.icones = []);
    if (!icones.includes(ICONA.ATORDIT)) icones.push(ICONA.ATORDIT);
    return true;
  }

  /** Espenta una entitat (Ventallada de la Fallera). */
  espentar(ent, dx, dz, forca) {
    const { ctx } = this;
    const d = Math.hypot(dx, dz) || 1;
    const nx = clamp(ent.x + (dx / d) * forca, 0.5, ctx.mapa.amplada - 0.5);
    const nz = clamp(ent.z + (dz / d) * forca, 0.5, ctx.mapa.alcada - 0.5);
    if (!ctx.mapa.esCaminable(Math.floor(nx), Math.floor(nz))) return false;
    ctx.entitats.moure(ent, nx, nz);
    ctx.serveis.obtenir('joc.camins')?.cancelar(ent);
    return true;
  }

  /** Vida actual de la Perola (per a la UI i proves). */
  vidaPerola() {
    const perola = this.ctx.sales.perTipus(SALA.PEROLA, BANDOL.MONSTRES)[0];
    return perola?.dades?.vida ?? this.ctx.dades.equilibri.perola?.vida ?? 3000;
  }

  /** Invasor adjacent a la Perola: la colpeja. */
  _atacarPerola(heroi, ara) {
    const { ctx } = this;
    const perola = ctx.sales.perTipus(SALA.PEROLA, BANDOL.MONSTRES)[0];
    if (!perola) return false;
    const prop = perola.caselles.some((c) => Math.hypot(
      c.x + 0.5 - heroi.x, c.z + 0.5 - heroi.z,
    ) <= 2.2);
    if (!prop) return false;
    if (ara < (heroi.dades.atacFins ?? 0)) return true;
    heroi.dades.atacFins = ara + (this._stats(heroi).cadencia ?? 1);
    const dany = n(this.danyBase(heroi) * n(this.multiplicadorDany(heroi), 1));
    if (!perola.dades) perola.dades = {};
    const vida = n(perola.dades.vida, n(ctx.dades.equilibri?.perola?.vida, 3000));
    perola.dades.vida = Math.max(0, vida - dany);
    heroi.anim = ANIM.ATACAR;
    heroi.dades.atacantPerola = true;
    ctx.bus.emit(EV.SO, { nom: 'cop_fort', x: heroi.x, z: heroi.z });
    ctx.bus.emit(EV.FX, { tipus: 'espurnes', x: 24.5, y: 0.8, z: 24.5 });
    if (ara - this._ultimaAlertaPerola > this.cfg.segonsEntreAlertesPerola) {
      this._ultimaAlertaPerola = ara;
      emetreAlerta(ctx, 'perola', 24, 24);
    }
    if (ara - this._ultimaMentoraPerola > this.cfg.segonsEntreMentoresPerola) {
      this._ultimaMentoraPerola = ara;
      ctx.bus.emit(EV.MENTORA, { clau: 'mentora.perola_atacada', prioritat: 3 });
    }
    if (perola.dades.vida <= 0) this._derrotaPerola();
    return true;
  }

  /** La Perola buida: fi de partida (F.8). */
  _derrotaPerola() {
    const { ctx } = this;
    if (ctx.estat.nivell.fase !== FASE.JOC) return;
    ctx.bus.emit(EV.CINEMATICA, { nom: 'derrota' });
    ctx.bus.emit(EV.CAMERA_SACSEJAR, { intensitat: 1, durada: 1.5 });
    ctx.bus.emit(EV.SO, { nom: 'derrota' });
    ctx.bus.emit(EV.MENTORA, { clau: 'mentora.derrota', prioritat: 3 });
    ctx.bus.emit(EV.FX, { tipus: 'fum', x: 24.5, y: 1, z: 24.5 });
    ctx.acabar('derrota', { motiu: 'perola' });
  }

  /** Objectiu enemic dins de l'abast. */
  _objectiuA(ent, abast, categoria) {
    const filtre = (e) => e.categoria === categoria && e.vida > 0
      && !e.dades?.estabornit && !e.dades?.derrotat && !e.dades?.alRaco
      && !e.dades?.portatPer && !e.enMa && !e.dades?.fugint;
    const candidat = this.ctx.entitats.mesProxima(ent.x, ent.z, abast + 1, filtre);
    if (!candidat) return null;
    const dist = Math.hypot(candidat.x - ent.x, candidat.z - ent.z);
    if (dist > abast + (this._stats(ent).radi ?? 0.2) + 0.35) return null;
    return candidat;
  }

  /** Candidat experimental: BU de monstres i BU breu de passada del Butoni. */
  _atacsMonstres(ara) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    for (const m of ctx.entitats.perCategoria(CATEGORIA.MONSTRE)) {
      if (m.dades?.estabornit || m.enMa || m.dades?.vaga || m.dades?.dormint
        || m.dades?.atorditFins > ara || m.dades?.feritFins > ara) continue;
      const st = eq.monstres?.[m.tipus] ?? {};
      if (!st.atac) continue;
      let objectiu;
      let abast = (st.abast ?? 1) + (st.radi ?? .2) + .35;
      if (m.tipus === MONSTRE.BUTONI) {
        abast = 1.0;
        // Aplicar el mateix filtre del BU abans de triar la més pròxima:
        // una Bruixeta en la Mà, al Racó o invàlida no ha de tapar-ne una altra.
        objectiu = ctx.entitats.mesProxima(m.x, m.z, abast, e =>
          (e.tipus === HEROI.BRUIXETA || (e.tipus === 'tombatossals' && e.categoria === CATEGORIA.DECORAT))
          && this.ensurts.victimaValida(e));
      } else objectiu = this._objectiuA(m, st.abast ?? 1, CATEGORIA.HEROI);
      if (!objectiu) continue;
      const potencia = this.danyBase(m) * this.multiplicadorDany(m);
      // El BU del Butoni és immediat i no té els 1,15 s d'animació que
      // ocupen els altres monstres: ha de conservar la cadència completa.
      const refredament = m.tipus === MONSTRE.BUTONI
        ? Math.max(.1, st.cadencia ?? 1)
        : Math.max(.1, (st.cadencia ?? 1) - 1.15);
      this.ensurts.iniciar(m, objectiu, potencia, {abast, refredament});
    }
  }

  /** Atacs dels invasors. */
  _atacsHerois(ara) {
    const { ctx } = this;
    const eq = ctx.dades.equilibri;
    const herois = ctx.serveis.obtenir('joc.herois');
    for (const h of ctx.entitats.perCategoria(CATEGORIA.HEROI)) {
      if (!herois?.esActiu(h)) continue;
      if (h.dades?.atorditFins > ara || h.dades?.feritFins > ara
        || h.dades?.espantatFins > ara) continue;
      if (ara < (h.dades.atacFins ?? 0)) continue;
      const st = eq.herois?.[h.tipus] ?? {};
      const objectiu = st.atac ? this._objectiuA(h, st.abast ?? 1, CATEGORIA.MONSTRE) : null;
      // Primer un monstre a l'abast; si no n'hi ha i és vora la Perola, la colpeja.
      if (!objectiu && this._atacarPerola(h, ara)) continue;
      if (!objectiu) continue;
      h.dades.atacFins = ara + (st.cadencia ?? 1);
      const dany = this.danyBase(h) * this.multiplicadorDany(h);
      h.rot = Math.atan2(objectiu.x - h.x, objectiu.z - h.z);
      if ((st.abast ?? 1) >= 3) this.disparar(h, objectiu, dany);
      else { h.anim = ANIM.ATACAR; this.ferir(objectiu, dany, h); }
    }
  }

  tick(dt) {
    try {
      const ara = n(this.ctx.estat?.temps?.segons);
      this.ensurts.tick(n(dt));
      this._atacsMonstres(ara);
      this._atacsHerois(ara);
      this._projectils(n(dt));
    } catch (err) {
      this.ctx.log?.('jugabilitat.combat', 'tick', err?.message ?? err);
    }
  }
}

const combat = {
  id: 'jugabilitat.combat',
  contracte: VERSIO_CONTRACTE,

  /** @param {object} ctx */
  init(ctx) {
    this.api = new Combat(ctx);
    ctx.serveis.registrar('joc.combat', this.api);
  },

  tick(dt, ctx) {
    this.api.tick(dt);
  },
};

export default combat;
