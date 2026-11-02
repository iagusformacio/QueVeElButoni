/**
 * Registre de serveis: la manera de cridar funcions d'un altre mòdul sense importar-lo.
 * Propietari: COORDINADOR.
 *
 * Serveis previstos pel contracte:
 *   'motor' (MOTOR)  'art' (MODELADOR)  'joc' (JUGABILITAT)  'ui' i 'so' (FETS)
 *
 *   ctx.serveis.registrar('art', { crearVisual, crearMoble, crearMa, texturaTerreny });
 *   const art = ctx.serveis.obtenir('art');   // null si encara no hi és
 *   const joc = ctx.serveis.requerir('joc');  // llança un error si no hi és
 */
export class Serveis {
  constructor() {
    this._serveis = new Map();
  }

  registrar(nom, objecte) {
    if (this._serveis.has(nom)) console.warn(`[serveis] el servei «${nom}» se substituïx`);
    this._serveis.set(nom, objecte);
    return objecte;
  }

  obtenir(nom) {
    return this._serveis.get(nom) ?? null;
  }

  requerir(nom) {
    const s = this._serveis.get(nom);
    if (!s) throw new Error(`[serveis] falta el servei «${nom}»`);
    return s;
  }

  te(nom) {
    return this._serveis.has(nom);
  }

  noms() {
    return [...this._serveis.keys()];
  }
}
