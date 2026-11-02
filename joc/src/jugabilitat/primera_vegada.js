/** E-30 · Cua independent de DOM. L'adaptador ha d'aportar un bloqueig de
 * pausa amb propietat: adquirirPausa() torna una funció d'alliberament que
 * NO reprén una pausa aliena. mostrar(id,dades) i ocultar(id) són síncrons.
 * Encara no hi ha adaptador UI ni subscripcions d'esdeveniments del joc.
 */
export class CuaPrimeraVegada {
  constructor({ adquirirPausa, mostrar, ocultar }) {
    if (![adquirirPausa, mostrar, ocultar].every(f => typeof f === 'function'))
      throw new TypeError('Falta l’adaptador de pausa o presentació');
    this._adquirir = adquirirPausa; this._mostrar = mostrar; this._ocultar = ocultar;
    this._vistes = new Set(); this._cua = []; this._activa = null;
    this._alliberar = null; this._canviant = false;
  }

  /** True si la petició s'ha acceptat. Duplicats actius, pendents o vists: false. */
  oferir(id, dades = {}) {
    if (typeof id !== 'string' || !id.trim()) return false;
    if (this._vistes.has(id) || this._activa?.id === id || this._cua.some(x => x.id === id)) return false;
    this._cua.push({ id, dades });
    this._bombar();
    return true;
  }

  /** Torna a intentar una targeta que no s'havia pogut presentar. */
  reprendre() { this._bombar(); }

  _soltar() {
    const alliberar = this._alliberar;
    this._alliberar = null;
    alliberar?.();
  }

  _bombar() {
    if (this._canviant || this._activa || this._cua.length === 0) return;
    this._canviant = true;
    let item = null;
    try {
      if (!this._alliberar) {
        const alliberar = this._adquirir();
        if (typeof alliberar !== 'function') throw new TypeError('El bloqueig no té alliberament');
        this._alliberar = alliberar;
      }
      item = this._cua.shift();
      this._activa = item;
      this._mostrar(item.id, item.dades);
      this._vistes.add(item.id); // només després que la presentació haja tingut èxit
    } catch (err) {
      if (item) {
        this._activa = null;
        this._cua.unshift(item);
        try { this._ocultar(item.id); } catch { /* neteja opcional del presentador */ }
      }
      this._soltar();
      throw err;
    } finally { this._canviant = false; }
  }

  /** Tanca l'activa i passa a la següent sense alliberar la pausa entre elles. */
  confirmar() {
    if (this._canviant || !this._activa) return false;
    this._canviant = true;
    try { this._ocultar(this._activa.id); }
    finally { this._canviant = false; }
    this._activa = null;
    if (this._cua.length) this._bombar();
    else this._soltar();
    return true;
  }

  /** A Opcions: habilita de nou les ajudes ja vistes, no interromp l'actual. */
  reactivar() { this._vistes.clear(); }

  /** Nova partida / eixida: descarta la cua i retira el nostre bloqueig. */
  reiniciar() {
    if (this._canviant) throw new Error('No es pot reiniciar durant una transició');
    this._canviant = true;
    try { if (this._activa) this._ocultar(this._activa.id); }
    finally {
      this._activa = null; this._cua = []; this._vistes.clear();
      try { this._soltar(); } finally { this._canviant = false; }
    }
  }

  estat() {
    return { activa: this._activa?.id ?? null, pendents: this._cua.map(x => x.id), vistes: [...this._vistes] };
  }
}
