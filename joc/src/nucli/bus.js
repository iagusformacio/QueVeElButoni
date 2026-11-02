/**
 * Bus d'esdeveniments síncron i sense dependències.
 * Propietari: COORDINADOR.
 *
 *   const desubscriure = bus.on(EV.MAPA_CANVI, ({ x, z }) => { ... });
 *   bus.emit(EV.MAPA_CANVI, { x: 3, z: 7 });
 *   desubscriure();
 *
 * Un error dins d'un oient NO trenca els altres: es registra a la consola i es continua.
 */
export class Bus {
  constructor({ traca = false } = {}) {
    /** @type {Map<string, Set<Function>>} */
    this._oients = new Map();
    this._traca = traca;
  }

  /** Subscriu un oient. Torna una funció per a desubscriure'l. */
  on(nom, fn) {
    if (typeof nom !== 'string' || !nom) throw new Error('[bus] nom d\'esdeveniment invàlid');
    if (!this._oients.has(nom)) this._oients.set(nom, new Set());
    this._oients.get(nom).add(fn);
    return () => this.off(nom, fn);
  }

  /** Subscriu un oient que només s'executa una vegada. */
  una(nom, fn) {
    const desubscriure = this.on(nom, (dades) => { desubscriure(); fn(dades); });
    return desubscriure;
  }

  off(nom, fn) {
    this._oients.get(nom)?.delete(fn);
  }

  emit(nom, dades = {}) {
    if (this._traca) console.debug('[bus]', nom, dades);
    const oients = this._oients.get(nom);
    if (!oients) return;
    for (const fn of [...oients]) {
      try { fn(dades); } catch (err) { console.error(`[bus] error en un oient de «${nom}»:`, err); }
    }
  }

  /** Nombre d'oients d'un esdeveniment (útil per a les proves). */
  comptar(nom) {
    return this._oients.get(nom)?.size ?? 0;
  }
}
