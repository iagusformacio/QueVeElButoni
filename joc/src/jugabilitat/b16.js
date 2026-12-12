/** B16 · actors dels gegants, reclutament només en victòria i cabdill especial. */
import { EV, FASE } from '../nucli/contracte.js';

export class B16 {
  constructor(ctx) {
    this.ctx = ctx;
    this.nivell = ctx.dades.nivell;
    this.actorsNivell = [];
    this._fet = false;
    this.actiu = ['castello', 'vilareal'].includes(this.nivell?.id);
    if (!this.actiu) return;
    for (const g of this.nivell.gegants ?? []) {
      const st = ctx.dades.equilibri.herois[g.tipus] ?? (ctx.dades.equilibri.herois[g.tipus] = {});
      st.valentia = g.valentia ?? st.valentia ?? 100;
      st.vida = st.vida ?? 100; st.velocitat = st.velocitat ?? 1.6; st.atac = st.atac ?? 0;
    }
    ctx.bus.on(EV.JOC_INICI, () => this.iniciar());
    ctx.bus.on(EV.JOC_FI, ({ resultat } = {}) => this.acabar(resultat));
    ctx.serveis.registrar('joc.b16', this);
  }

  iniciar() {
    if (!this.actiu || this._fet) return;
    this._fet = true;
    const gegants = this.ctx.serveis.obtenir('joc.tombatossals');
    for (const g of this.nivell.gegants ?? []) {
      const actor = gegants?.crearAlNivell(g.x, g.z, { tipus: g.tipus, valentia: g.valentia });
      if (actor) {
        actor.dades.objectiuB16 = g.objectiu !== false;
        actor.dades.paperB16 = g.paper ?? (g.objectiu === false ? 'ajudant' : 'gegant');
        this.actorsNivell.push(actor);
      }
    }
    if (this.nivell.cabdill_pendent) {
      this.ctx.serveis.obtenir('joc.pou')?.arribarCabdill?.(this.nivell.cabdill_pendent);
    }
  }

  /** Tombatossals + pólvora: Pasqualet no respon a cap altre estímul. */
  potImpactar(actor) {
    if (!actor?.dades?.objectiuB16) return false;
    if (actor.tipus !== 'pasqualet') return true;
    return this.actorsNivell.some((g) => g.tipus === 'tombatossals'
      && g.dades?.paperB16 === 'ajudant' && !g.dades?.fora && !g.dades?.fugidaPerValentia);
  }

  /** La victòria espera que hagen fugit els gegants que són objectiu del nivell. */
  finalitzable() {
    if (!this.actiu) return true;
    const objectius = this.actorsNivell.filter((g) => g.dades?.objectiuB16);
    return objectius.length > 0 && objectius.every((g) =>
      g.dades?.fugidaPerValentia && ['fora', 'alCau'].includes(g.dades?.estat));
  }

  acabar(resultat) {
    if (resultat !== 'victoria' || this.ctx.estat.nivell.fase !== FASE.VICTORIA) return;
    const campanya = this.ctx.serveis.obtenir('joc.campanya');
    const gegants = this.ctx.serveis.obtenir('joc.tombatossals');
    for (const actor of this.actorsNivell) {
      if (actor.tipus !== 'tombatossals' || !actor.dades?.fugidaPerValentia) continue;
      const r = gegants?.reclutar(actor, { victoria: true });
      if (r?.fet) campanya?.reclutar?.('tombatossals');
    }
    if (this.nivell.id === 'vilareal') this.ctx.bus.emit(EV.SO, { nom: 'tirori' });
  }
}

const modul = {
  id: 'jugabilitat.b16',
  init(ctx) { this.api = new B16(ctx); },
};
export default modul;
