/**
 * B14 · PAPA LUNA (ELENA2) — ajudant de Peníscola, sense vida ni dany.
 * ------------------------------------------------------------------
 * Onada 1: estàtua quieta. Onada 2: s'alça i carrega. Cada BU rebut suma 1;
 * al tretzé torna caminant al tron. Onada 3: es torna a alçar amb el comptador
 * a zero. Tornar al tron MAI és derrota.
 *
 * No toca `combat.js`, `herois.js` ni el contracte d'esdeveniments. Els BU que
 * rep es generen ací mateix quan un xiquet actiu el té a l'abast. La càrrega
 * selecciona MONSTRES i activa `joc.fugida_papa` (8 s, sense dany ni perdre càrrega).
 *
 * Servei: `joc.papa_luna` { estat, rebreBu, alcar, tick }.
 * Totes les xifres: `equilibri.ajudants.papa_luna`.
 */
import {
  EV, FASE, BANDOL, CATEGORIA, DECORAT, HEROI, ANIM, ICONA, SALA,
  VERSIO_CONTRACTE,
} from '../../nucli/contracte.js';
import { FugidaPapa } from './fugida_papa.js';

export const TIPUS_PAPA = DECORAT.PAPA_LUNA;
const n = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

export function configuracioPapa(ctx) {
  const c = ctx.dades.equilibri?.ajudants?.papa_luna ?? {};
  return {
    buMaxim: Math.max(1, Math.floor(n(c.buMaxim, 13))),
    velocitatCarrega: Math.max(0.1, n(c.velocitatCarrega, 5.2)),
    velocitatRetorn: Math.max(0.1, n(c.velocitatRetorn, 2.1)),
    abastCarrega: Math.max(0.2, n(c.abastCarrega, 1.25)),
    radiDeteccio: Math.max(1, n(c.radiDeteccio, 30)),
    segonsEntreCarregues: Math.max(0.1, n(c.segonsEntreCarregues, 1.1)),
    segonsAlcar: Math.max(0, n(c.segonsAlcar, 1.2)),
    radiBu: Math.max(0.5, n(c.radiBu, 1.35)),
    segonsEntreBu: Math.max(0.1, n(c.segonsEntreBu, 1)),
    onadesActives: Array.isArray(c.onadesActives) ? c.onadesActives : [2, 3],
  };
}

/** Camí curt per a un vianant (4 direccions, sense travessar portes tancades). */
export function camiLliure(ctx, origen, desti) {
  const { mapa } = ctx;
  const portes = ctx.serveis?.obtenir?.('joc.portes');
  const ix = Math.floor(origen.x), iz = Math.floor(origen.z);
  const gx = Math.floor(desti.x), gz = Math.floor(desti.z);
  if (!mapa.dins(ix, iz) || !mapa.dins(gx, gz)) return null;
  const passable = (x, z) => mapa.esCaminable(x, z)
    && (!portes?.caminable || portes.caminable(x, z, BANDOL.MONSTRES));
  if (!passable(gx, gz)) return null;
  const clau = (x, z) => z * mapa.amplada + x;
  const inici = clau(ix, iz), fi = clau(gx, gz);
  const pare = new Map([[inici, null]]);
  const cua = [[ix, iz]];
  for (let i = 0; i < cua.length; i++) {
    const [x, z] = cua[i];
    if (clau(x, z) === fi) break;
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, nz = z + dz, k = clau(nx, nz);
      if (!passable(nx, nz) || pare.has(k)) continue;
      pare.set(k, clau(x, z));
      cua.push([nx, nz]);
    }
  }
  if (!pare.has(fi)) return null;
  const cells = [];
  for (let k = fi; k !== inici; k = pare.get(k)) {
    cells.push({ x: k % mapa.amplada + 0.5, z: Math.floor(k / mapa.amplada) + 0.5 });
  }
  return cells.reverse();
}

export class PapaLuna {
  constructor(ctx) {
    this.ctx = ctx;
    this.cfg = configuracioPapa(ctx);
    this.tron = { ...ctx.dades.nivell.tron };
    this.entitat = null;
    this.tronEntitat = null;
    this.fase = 'tron';
    this.bu = 0;
    this.onada = 0;
    this._tempsAlcar = 0;
    this._refredament = 0;
    this._cami = null;
    this._objectiuId = null;
    this._recalc = 0;
    this._buPerXiquet = new Map();
    this._offs = [];
    this._crear();
    this._offs.push(ctx.bus.on(EV.ONADA_INICI, ({ num }) => this._onada(num)));
    this._offs.push(ctx.bus.on(EV.JOC_INICI, () => this._reiniciar()));
  }

  _crear() {
    const { ctx } = this;
    const st = ctx.dades.equilibri?.ajudants?.papa_luna ?? {};
    const x = this.tron.x + 0.5, z = this.tron.z + 0.5;
    this.tronEntitat = ctx.entitats.crear(DECORAT.TRON_PAPA, {
      x, z, y: 0, rot: Math.PI, bandol: BANDOL.NEUTRAL,
      dades: { tronDelPapa: true },
    });
    this.entitat = ctx.entitats.crear(TIPUS_PAPA, {
      x, z, y: 0, rot: Math.PI, bandol: BANDOL.MONSTRES,
      categoria: CATEGORIA.DECORAT, anim: ANIM.REPOS,
      vida: 1, vidaMax: 1, escala: 1,
      dades: { ajudant: true, bu: 0, buMaxim: this.cfg.buMaxim, estat: 'tron', alcada: st.alcada, radi: st.radi },
    });
  }

  _reiniciar() {
    this.fase = 'tron'; this.bu = 0; this.onada = 0;
    this._tempsAlcar = 0; this._refredament = 0;
    this._cami = null; this._objectiuId = null; this._recalc = 0;
    this._buPerXiquet.clear();
    if (this.entitat) {
      this.ctx.entitats.moure(this.entitat, this.tron.x + 0.5, this.tron.z + 0.5, false);
      this.entitat.rot = Math.PI; this.entitat.anim = ANIM.REPOS;
      Object.assign(this.entitat.dades, { bu: 0, estat: 'tron' });
    }
  }

  _onada(num) {
    this.onada = Math.max(this.onada, n(num));
    if (this.cfg.onadesActives.includes(num)) this.alcar(num);
  }

  /** S'alça (o torna a alçar-se) amb el comptador de BU net. */
  alcar(onada = this.onada) {
    if (this.ctx.estat.nivell.fase !== FASE.JOC) return false;
    this.onada = Math.max(this.onada, n(onada));
    this.bu = 0;
    this.fase = 'alcant';
    this._tempsAlcar = this.cfg.segonsAlcar;
    this._cami = null; this._objectiuId = null; this._refredament = 0;
    this._buPerXiquet.clear();
    if (this.entitat) {
      this.entitat.anim = ANIM.ESPECIAL;
      Object.assign(this.entitat.dades, { bu: 0, estat: 'alcant' });
    }
    const clau = onada >= 3 ? 'papa_luna.alcar_onada3' : 'papa_luna.alcar';
    this.ctx.bus.emit(EV.MENTORA, { clau, prioritat: 3 });
    this.ctx.bus.emit(EV.CINEMATICA, { nom: 'papa_alca', nivell: 'peniscola', durada: this.cfg.segonsAlcar });
    return true;
  }

  /** Un BU rebut. No resta vida: només compta per al cicle de 13. */
  rebreBu(font = null) {
    if (this.ctx.estat.nivell.fase !== FASE.JOC) return false;
    if (this.fase !== 'actiu' && this.fase !== 'alcant') return false;
    this.bu += 1;
    if (this.entitat) {
      this.entitat.dades.bu = this.bu;
      this.entitat.icones = [ICONA.ESPANTAT];
    }
    this.ctx.bus.emit(EV.FX, { tipus: 'bu', x: this.entitat?.x, y: 0.9, z: this.entitat?.z });
    if (this.bu >= this.cfg.buMaxim) { this._tornarAlTron(); return true; }
    return true;
  }

  _tornarAlTron() {
    this.fase = 'tornant';
    this._cami = null; this._objectiuId = null; this._recalc = 0;
    if (this.entitat) {
      this.entitat.anim = ANIM.CAMINAR;
      this.entitat.icones = [];
      this.entitat.dades.estat = 'tornant';
    }
    this.ctx.bus.emit(EV.MENTORA, { clau: 'papa_luna.tretze', prioritat: 3 });
  }

  _monstresActius() {
    return this.ctx.entitats.perCategoria(CATEGORIA.MONSTRE).filter((m) =>
      m.vida > 0 && !m.enMa && !m.dades?.estabornit && !m.dades?.derrotat
      && !m.dades?.fugint && !m.dades?.portatPer);
  }

  _xiquetsActius() {
    const { ctx } = this;
    const ara = n(ctx.estat.temps.sim);
    return ctx.entitats.perCategoria(CATEGORIA.HEROI).filter((h) =>
      h.vida > 0 && !h.enMa && !h.dades?.estabornit && !h.dades?.derrotat
      && !h.dades?.alRaco && !h.dades?.portatPer && !h.dades?.fugint
      && n(h.dades?.espantatFins) <= ara);
  }

  /** Cada xiquet a l'abast pot fer un BU al Papa amb la seua pròpia cadència. */
  _rebreBuProxims(dt) {
    const { ctx } = this;
    const ara = n(ctx.estat.temps.sim);
    for (const h of this._xiquetsActius()) {
      const st = ctx.dades.equilibri.herois?.[h.tipus] ?? {};
      const abast = Math.max(this.cfg.radiBu, n(st.abast, 1) + n(st.radi, 0.2));
      if (dist(h, this.entitat) > abast) continue;
      const proxim = n(this._buPerXiquet.get(h.id), -Infinity);
      const cadencia = Math.max(this.cfg.segonsEntreBu, n(st.cadencia, 1));
      if (ara < proxim) continue;
      this._buPerXiquet.set(h.id, ara + cadencia);
      // Reserva el gest d'este xiquet: el combat genèric no ha de fer un altre
      // atac en el mateix instant. El Papa no té vida ni entra en joc.combat.
      h.dades.atacFins = ara + cadencia;
      h.rot = Math.atan2(this.entitat.x - h.x, this.entitat.z - h.z);
      h.anim = ANIM.ATACAR;
      this.rebreBu(h.id);
      if (this.fase === 'tornant') break;
    }
  }

  _seguirCami(desti, velocitat, dt) {
    const { ctx } = this;
    this._recalc -= dt;
    if (!this._cami || this._recalc <= 0) {
      // null és un bloqueig real: MAI substituïr-lo per un destí directe.
      this._cami = camiLliure(ctx, this.entitat, desti) ?? [];
      // Ja som a la casella final: centrar-hi és segur, però només ací.
      // Un null entre caselles diferents continua sent un bloqueig.
      const centre = { x: desti.x + 0.5, z: desti.z + 0.5 };
      if (camiLliure(ctx, this.entitat, desti)?.length === 0
        && Math.floor(this.entitat.x) === Math.floor(desti.x)
        && Math.floor(this.entitat.z) === Math.floor(desti.z)) this._cami = [centre];
      this._recalc = 0.5;
    }
    let pas = velocitat * dt;
    while (pas > 0 && this._cami.length) {
      const punt = this._cami[0];
      const portes = ctx.serveis.obtenir('joc.portes');
      if (!ctx.mapa.esCaminable(Math.floor(punt.x), Math.floor(punt.z))
        || (portes?.caminable && !portes.caminable(Math.floor(punt.x), Math.floor(punt.z), BANDOL.MONSTRES))) {
        this._cami = null; this._recalc = 0; return false;
      }
      const d = dist(this.entitat, punt);
      if (d <= pas) {
        ctx.entitats.moure(this.entitat, punt.x, punt.z);
        this._cami.shift(); pas -= d;
      } else {
        const k = pas / d;
        ctx.entitats.moure(this.entitat,
          this.entitat.x + (punt.x - this.entitat.x) * k,
          this.entitat.z + (punt.z - this.entitat.z) * k);
        pas = 0;
      }
    }
    return this._cami.length === 0 && dist(this.entitat, { x: desti.x + 0.5, z: desti.z + 0.5 }) < 0.05;
  }

  _carregar(dt) {
    const { ctx } = this;
    this._refredament = Math.max(0, this._refredament - dt);
    const candidats = this._monstresActius()
      .filter((h) => dist(h, this.entitat) <= this.cfg.radiDeteccio)
      .sort((a, b) => dist(a, this.entitat) - dist(b, this.entitat) || a.id - b.id);
    const objectiu = candidats[0] ?? null;
    if (!objectiu) { this.entitat.anim = ANIM.REPOS; return; }
    if (this._objectiuId !== objectiu.id) {
      this._objectiuId = objectiu.id; this._cami = null; this._recalc = 0;
    }
    if (dist(this.entitat, objectiu) <= this.cfg.abastCarrega) {
      this.entitat.rot = Math.atan2(objectiu.x - this.entitat.x, objectiu.z - this.entitat.z);
      this.entitat.anim = ANIM.CORRER;
      if (this._refredament <= 0) {
        // Monstre → fugida temporal al Cau; no ferir ni derrotar xiquets.
        const ok = ctx.serveis.obtenir('joc.fugida_papa')?.impactar(objectiu);
        if (ok) {
          this._refredament = this.cfg.segonsEntreCarregues;
          ctx.bus.emit(EV.FX, { tipus: 'bu', x: objectiu.x, y: 0.6, z: objectiu.z });
          ctx.bus.emit(EV.SO, { nom: 'esglai', x: objectiu.x, z: objectiu.z });
          ctx.bus.emit(EV.MENTORA, { clau: 'papa_luna.carregar', prioritat: 1 });
        }
      }
      return;
    }
    this.entitat.anim = ANIM.CORRER;
    this._seguirCami({ x: Math.floor(objectiu.x), z: Math.floor(objectiu.z) }, this.cfg.velocitatCarrega, dt);
  }

  tick(dt) {
    const { ctx } = this;
    if (!this.entitat || ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat) return;
    const pas = Math.max(0, n(dt));
    if (this.fase === 'tron') { this.entitat.anim = ANIM.REPOS; return; }
    if (this.fase === 'alcant') {
      this._tempsAlcar -= pas;
      if (this._tempsAlcar <= 0) {
        this.fase = 'actiu'; this.entitat.anim = ANIM.REPOS;
        this.entitat.dades.estat = 'actiu';
      }
      return;
    }
    if (this.fase === 'tornant') {
      const arribat = this._seguirCami(this.tron, this.cfg.velocitatRetorn, pas);
      if (arribat) {
        this.fase = 'tron'; this.entitat.anim = ANIM.REPOS;
        this.entitat.dades.estat = 'tron'; this.entitat.rot = Math.PI;
        this._buPerXiquet.clear();
      }
      return;
    }
    this._rebreBuProxims(pas);
    if (this.fase === 'actiu') this._carregar(pas);
  }

  estat() {
    return {
      estat: this.fase, bu: this.bu, maxim: this.cfg.buMaxim, onada: this.onada,
      x: this.entitat?.x, z: this.entitat?.z,
      tron: { ...this.tron }, actiu: this.fase === 'actiu' || this.fase === 'alcant',
    };
  }

  destruir() {
    for (const off of this._offs) off?.();
    this._offs = [];
    if (this.entitat) this.ctx.entitats.eliminar(this.entitat.id);
    if (this.tronEntitat) this.ctx.entitats.eliminar(this.tronEntitat.id);
  }
}

const papaLuna = {
  id: 'jugabilitat.papa_luna',
  contracte: VERSIO_CONTRACTE,
  init(ctx) {
    this.api = null; this._pouOriginal = null; this._pou = null;
    if (ctx.dades?.nivell?.id !== 'peniscola') return;
    // La Bruixa ha de poder investigar/atraure des del principi d'este nivell.
    if (!ctx.estat.desbloquejat.sales.includes(SALA.RONDALLES)) ctx.estat.desbloquejat.sales.push(SALA.RONDALLES);
    // Cau inicial de Peníscola: destí real de la fugida, sense tocar el nucli.
    const cau = ctx.dades.nivell.cau;
    if (cau && !ctx.sales.perTipus(SALA.CAU, BANDOL.MONSTRES).length) {
      const caselles = [];
      for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) {
        const x = cau.x + dx, z = cau.z + dz;
        if (ctx.mapa.esCaminable(x, z)) caselles.push({ x, z });
      }
      if (caselles.length) ctx.sales.crear(SALA.CAU, caselles, BANDOL.MONSTRES, { inicialB14: true });
    }
    this.fugida = new FugidaPapa(ctx);
    ctx.serveis.registrar('joc.fugida_papa', this.fugida);
    this.api = new PapaLuna(ctx);
    ctx.serveis.registrar('joc.papa_luna', this.api);
    ctx.serveis.registrar('joc.objectiu', {
      progres: () => {
        const p = this.api.estat();
        const clau = { tron: 'b14.ui.tron', alcant: 'b14.ui.alcant', actiu: 'b14.ui.actiu', tornant: 'b14.ui.tornant' }[p.estat];
        return {
          tipus: 'onades', fet: ctx.estat.nivell.onada ?? 0, total: 3,
          detall: `${ctx.t('b14.ui.papa')} ${p.bu}/${p.maxim} · ${ctx.t(clau)}`,
        };
      },
    });
    // Filtre local de B14 sense tocar el sistema de campanya B10.
    const pou = ctx.serveis.obtenir('joc.pou');
    if (pou) {
      this._pou = pou;
      const candidats = pou.candidats.bind(pou), arribar = pou.arribar.bind(pou);
      const permesos = new Set(ctx.dades.nivell.monstres ?? []);
      this._pouOriginal = { candidats: pou.candidats, arribar: pou.arribar };
      pou.candidats = () => candidats().filter((t) => permesos.has(t));
      pou.arribar = (tipus, forcar = false) => permesos.has(tipus) ? arribar(tipus, forcar) : null;
    }
  },
  tick(dt) { this.api?.tick(dt); },
  destruir() {
    if (this._pou && this._pouOriginal) Object.assign(this._pou, this._pouOriginal);
    this.api?.destruir(); this.api = null;
    this.fugida?.destruir(); this.fugida = null;
  },
};

export default papaLuna;
