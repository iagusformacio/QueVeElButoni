/**
 * Registre de sales. Propietari: PROFESSOR.
 * Una sala és un conjunt de caselles d'un mateix tipus i propietari.
 * El mapa guarda a cada casella l'id de la seua sala (mapa.salaId).
 *
 * Qui escriu:  la JUGABILITAT (construir, ampliar, vendre) i el NUCLI en carregar (Perola i Pou).
 * Qui llig:    el MOTOR (mobles i sòl), el CONTINGUT (UI i minimapa), tothom.
 *
 * Forma d'una sala:
 *   { id, tipus, propietari, caselles: [{x, z}], dades: {} }
 * «dades» és lliure per a la JUGABILITAT (capacitat, ocupants, estoc de bunyols…).
 */
import { EV, BANDOL } from './contracte.js';

export class Sales {
  constructor(mapa, bus) {
    this.mapa = mapa;
    this.bus = bus;
    this._sales = new Map();
    this._seguent = 1;
  }

  /** Crea una sala nova amb les caselles donades. Torna la sala. */
  crear(tipus, caselles, propietari = BANDOL.MONSTRES, dades = {}) {
    const sala = { id: this._seguent++, tipus, propietari, caselles: [], dades };
    this._sales.set(sala.id, sala);
    const robades = [];
    this.mapa.lot(() => {
      for (const c of caselles) this._afegirCasella(sala, c.x, c.z, robades);
    });
    this._tancarRobades(robades);
    this.bus?.emit(EV.SALA_CREADA, { id: sala.id, tipus });
    return sala;
  }

  /** Afegix caselles a una sala existent (per a ampliar-la). */
  afegirCaselles(id, caselles) {
    const sala = this._sales.get(id);
    if (!sala) return null;
    const robades = [];
    this.mapa.lot(() => { for (const c of caselles) this._afegirCasella(sala, c.x, c.z, robades); });
    this._tancarRobades(robades);
    this.bus?.emit(EV.SALA_CANVIADA, { id, tipus: sala.tipus });
    return sala;
  }

  /** Lleva caselles d'una sala. Si es queda buida, s'elimina. */
  treureCaselles(id, caselles) {
    const sala = this._sales.get(id);
    if (!sala) return;
    const fora = new Set(caselles.map((c) => `${c.x},${c.z}`));
    this.mapa.lot(() => {
      sala.caselles = sala.caselles.filter((c) => {
        if (!fora.has(`${c.x},${c.z}`)) return true;
        this.mapa.posarSala(c.x, c.z, 0);
        return false;
      });
    });
    if (sala.caselles.length === 0) this.eliminar(id);
    else this.bus?.emit(EV.SALA_CANVIADA, { id, tipus: sala.tipus });
  }

  /** Canvia el propietari d'una sala (p. ex. quan es colonitza el Pou). */
  posarPropietari(id, propietari) {
    const sala = this._sales.get(id);
    if (!sala || sala.propietari === propietari) return;
    sala.propietari = propietari;
    this.mapa.lot(() => { for (const c of sala.caselles) this.mapa.posarPropietari(c.x, c.z, propietari); });
    this.bus?.emit(EV.SALA_CANVIADA, { id, tipus: sala.tipus });
  }

  eliminar(id) {
    const sala = this._sales.get(id);
    if (!sala) return;
    this.mapa.lot(() => { for (const c of sala.caselles) this.mapa.posarSala(c.x, c.z, 0); });
    this._sales.delete(id);
    this.bus?.emit(EV.SALA_ELIMINADA, { id, tipus: sala.tipus, caselles: sala.caselles });
  }

  get(id) { return this._sales.get(id) ?? null; }
  totes() { return [...this._sales.values()]; }
  perTipus(tipus, propietari = null) {
    return this.totes().filter((s) => s.tipus === tipus && (propietari === null || s.propietari === propietari));
  }
  /** La sala que ocupa la casella (x, z), o null. */
  aCasella(x, z) { return this.get(this.mapa.salaId(x, z)); }
  /** Nombre de caselles d'una sala. */
  mida(id) { return this._sales.get(id)?.caselles.length ?? 0; }
  /** Nombre total de caselles de totes les sales d'un tipus. */
  midaTotal(tipus, propietari = BANDOL.MONSTRES) {
    return this.perTipus(tipus, propietari).reduce((n, s) => n + s.caselles.length, 0);
  }

  /** Centre geomètric d'una sala (coordenades del món). */
  centre(id) {
    const sala = this._sales.get(id);
    if (!sala || !sala.caselles.length) return null;
    let sx = 0, sz = 0;
    for (const c of sala.caselles) { sx += c.x + 0.5; sz += c.z + 0.5; }
    return { x: sx / sala.caselles.length, z: sz / sala.caselles.length };
  }

  /** Caselles interiors: les que tenen els 8 veïns dins de la mateixa sala. */
  interiors(id) {
    const sala = this._sales.get(id);
    if (!sala) return [];
    return sala.caselles.filter((c) => this.mapa.veins8(c.x, c.z).length === 8
      && this.mapa.veins8(c.x, c.z).every((v) => this.mapa.salaId(v.x, v.z) === id));
  }

  _afegirCasella(sala, x, z, robades = null) {
    if (!this.mapa.dins(x, z)) return;
    const anterior = this.mapa.salaId(x, z);
    if (anterior === sala.id) return;
    if (anterior) {
      const altra = this._sales.get(anterior);
      if (altra) {
        altra.caselles = altra.caselles.filter((c) => c.x !== x || c.z !== z);
        if (robades && !robades.includes(altra.id)) robades.push(altra.id);
      }
    }
    sala.caselles.push({ x, z });
    this.mapa.posarSala(x, z, sala.id);
    this.mapa.posarPropietari(x, z, sala.propietari);
  }

  /** Si una sala ha perdut caselles a favor d'una altra: l'actualitza o l'elimina. */
  _tancarRobades(ids) {
    for (const id of ids) {
      const s = this._sales.get(id);
      if (!s) continue;
      if (s.caselles.length === 0) this.eliminar(id);
      else this.bus?.emit(EV.SALA_CANVIADA, { id, tipus: s.tipus });
    }
  }
}
