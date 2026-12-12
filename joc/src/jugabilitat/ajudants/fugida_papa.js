/**
 * B14 fix v2 · fugida temporal de MONSTRES, exclusiva de Peníscola.
 * No és la fugida definitiva dels xiquets ni el Racó de Càstig.
 * Conserva vida i càrrega. El viatge és real: null/no ruta no es converteix
 * mai en moviment directe. Si el Cau queda tapat, espera sense travessar-lo
 * i torna a buscar ruta durant el termini; si no hi ha ruta, l'efecte acaba
 * al mateix lloc. No s'inventa una arribada ni un teletransport.
 *
 * Els 8 s es compten des de l'impacte i són un mínim: un trajecte més llarg
 * continua fins al Cau. Després resta al Cau fins que acaba el termini.
 */
import { ANIM, BANDOL, CATEGORIA, EV, FASE, ICONA, SALA } from '../../nucli/contracte.js';

const n = (v, d = 0) => Number.isFinite(Number(v)) ? Number(v) : d;

export class FugidaPapa {
  constructor(ctx) {
    this.ctx = ctx;
    this.segons = Math.max(0.1, n(ctx.dades.equilibri?.ajudants?.papa_luna?.segonsFugida, 8));
    this.actius = new Map();
    this._offEliminar = ctx.bus.on(EV.ENTITAT_ELIMINADA, ({ id }) => this._netejar(id));
    this._offInici = ctx.bus.on(EV.JOC_INICI, () => this.reiniciar());
  }

  activa(ent) { return !!ent && this.actius.has(ent.id); }

  _desti(ent) {
    const { ctx } = this;
    const camins = ctx.serveis.obtenir('joc.camins');
    if (!camins?.trobarCami) return null;
    const portes = ctx.serveis.obtenir('joc.portes');
    const punts = ctx.sales.perTipus(SALA.CAU, BANDOL.MONSTRES)
      .flatMap((s) => s.caselles)
      .filter((p) => ctx.mapa.esCaminable(p.x, p.z)
        && (!portes?.caminable || portes.caminable(p.x, p.z, BANDOL.MONSTRES)))
      .sort((a, b) => Math.hypot(ent.x - a.x - .5, ent.z - a.z - .5)
        - Math.hypot(ent.x - b.x - .5, ent.z - b.z - .5));
    const opcions = { parcial: false, ignoraBoira: true,
      travessaAigua: !!ctx.dades.equilibri.monstres?.[ent.tipus]?.travessaAigua };
    for (const p of punts) {
      const ruta = camins.trobarCami(ent, p, opcions, ent);
      const fi = ruta?.at(-1);
      if (fi?.x === p.x && fi?.z === p.z) return { x: p.x, z: p.z };
    }
    return null;
  }

  impactar(ent) {
    const { ctx } = this;
    if (ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat
      || !ent || ctx.entitats.get(ent.id) !== ent || ent.categoria !== CATEGORIA.MONSTRE
      || ent.bandol !== BANDOL.MONSTRES || ent.vida <= 0 || ent.enMa
      || ent.dades?.estabornit || ent.dades?.derrotat || this.activa(ent)) return false;
    const camins = ctx.serveis.obtenir('joc.camins');
    ctx.serveis.obtenir('joc.tasques')?.alliberar?.(ent);
    camins?.cancelar?.(ent);
    const ara = n(ctx.estat.temps.sim);
    const desti = this._desti(ent);
    this.actius.set(ent.id, { ent, fins: ara + this.segons, desti,
      arribat: false, retry: 0, icones: [...(ent.icones ?? [])] });
    Object.assign(ent.dades, { fugint: true, fugidaPapa: true, fugiaFins: ara + this.segons,
      cauArribat: false, tasca: null, tascaId: null, objectiu: null,
      lluitant: false, objectiuEnemic: null, ajudantRecerca: false, investigant: false });
    ent.anim = ANIM.FUGIR;
    ent.icones = [...new Set([...(ent.icones ?? []), ICONA.ESPANTAT])];
    return true;
  }

  pas(ent, dt) {
    const e = this.actius.get(ent?.id);
    if (!e || e.ent !== ent) return false;
    const { ctx } = this;
    if (ctx.entitats.get(ent.id) !== ent || ent.vida <= 0) { this._netejar(ent.id); return false; }
    if (ctx.estat.nivell.fase !== FASE.JOC || ctx.estat.temps.pausat || ent.enMa) return true;
    const ara = n(ctx.estat.temps.sim);
    if (ara + 1e-8 >= e.fins && (e.arribat || !e.desti)) { this._acabar(ent); return false; }
    if (!e.arribat) {
      if (!e.desti && ara >= e.retry) {
        e.desti = this._desti(ent);
        e.retry = ara + Math.min(0.5, this.segons / 4);
      }
      if (e.desti) {
        const camins = ctx.serveis.obtenir('joc.camins');
        const butonis = ctx.serveis.obtenir('joc.butonis');
        const vel = n(ctx.dades.equilibri.monstres?.[ent.tipus]?.velocitat, 1.5)
          * n(ctx.dades.equilibri.ajudants?.papa_luna?.multiplicadorFugida, 1.5);
        const opcions = { parcial: false, ignoraBoira: true,
          travessaAigua: !!ctx.dades.equilibri.monstres?.[ent.tipus]?.travessaAigua };
        const r = butonis?.apropar?.(ent, e.desti, opcions, `papa_cau:${ent.id}`,
          Math.max(0, n(dt)), vel, 0.1);
        if (r === 'aprop') {
          e.arribat = true; ent.dades.cauArribat = true;
          camins?.cancelar?.(ent); ent.dades.objectiu = null;
        } else if (r === 'bloquejat' || r === 'sense_cami') {
          e.desti = null; e.retry = ara + Math.min(0.5, this.segons / 4);
          camins?.cancelar?.(ent); ent.dades.objectiu = null;
        }
      }
    }
    // Mai reprén la faena abans d'hora, ni tan sols si el Cau ha desaparegut.
    ent.dades.fugint = true;
    ent.anim = e.arribat || !e.desti ? ANIM.REPOS : ANIM.FUGIR;
    return true;
  }

  _acabar(ent) {
    const e = this.actius.get(ent.id);
    if (!e) return;
    this.actius.delete(ent.id);
    this.ctx.serveis.obtenir('joc.camins')?.cancelar?.(ent);
    Object.assign(ent.dades, { fugint: false, fugidaPapa: false, objectiu: null });
    ent.icones = e.icones;
    ent.anim = ANIM.REPOS;
  }

  _netejar(id) {
    const e = this.actius.get(id);
    if (e) this._acabar(e.ent);
  }

  reiniciar() {
    for (const id of [...this.actius.keys()]) this._netejar(id);
  }

  destruir() {
    this.reiniciar(); this._offEliminar?.(); this._offInici?.();
  }
}
