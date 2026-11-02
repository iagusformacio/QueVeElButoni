/**
 * B13 · QUIN NIVELL ES CARREGA
 * -----------------------------------------------------------------
 * Fins ara `carregarDades()` llegia sempre `nivell1.json` i no hi havia manera de
 * jugar Morella des del navegador. Este mòdul és la llista de fitxers de nivell i
 * el traductor de «?nivell=morella» a «nivells/morella.json».
 *
 * És **afegit**, no substitut: sense paràmetre es carrega `nivell1.json`, com tota
 * la vida, i cap altra part del joc nota el canvi.
 *
 * Ús a `src/main.js` (dos línies, al pedaç del lliurament):
 *
 *   import { fitxerDeNivell } from './nucli/nivells.js';
 *   const dades = await carregarDades('./dades/', fitxerDeNivell(params.get('nivell')));
 */
/** Nivells de la campanya (CLAUDE 12:45) i el fitxer de dades de cada un. */
export const FITXERS_NIVELL = Object.freeze({
  micalet: 'nivell1.json',       // nivell 1 · El Cau del Micalet (el de sempre)
  morella: 'nivells/morella.json', // nivell 0 · Morella, el Sexenni (B13)
  peniscola: 'nivells/peniscola.json', // nivell 1 · B14 (ELENA2)
  // M-05f (CAIXA) · els dos pobles que el mapa B11 ja pinta i que ENCARA no tenen
  // dades: es declaren ací perquè `?nivell=castello` demane el fitxer que no hi és
  // i el joc ho diga (404), en compte de carregar el Micalet en silenci.
  castello: 'nivells/castello.json', // nivell 2 · Castelló (pendent: B16)
  vilareal: 'nivells/vilareal.json', // nivell 3 · Vila-real (pendent: B16)
});

/** El nivell per defecte, si no es diu res o el nom no es coneix. */
export const NIVELL_PER_DEFECTE = 'nivell1.json';

/** Als noms humans: «micalet», «Morella», «morella.json»… tot cau al mateix lloc. */
function normalitza(id) {
  return String(id ?? '')
    .trim()
    .toLowerCase()
    .replace(/^nivell[_-]?/, '')
    .replace(/\.json$/, '')
    .replace(/\s+/g, '_');
}

/**
 * @param {string|null|undefined} id  valor de «?nivell=» (pot ser un nom o un fitxer)
 * @returns {string} el nom del fitxer dins de `dades/`
 */
export function fitxerDeNivell(id) {
  if (id == null || id === '') return NIVELL_PER_DEFECTE;
  const nit = normalitza(id);
  if (FITXERS_NIVELL[nit]) return FITXERS_NIVELL[nit];
  // Si ja és una ruta de fitxer de nivell («nivells/morella.json», «nivell_x.json»), val.
  const ruta = String(id).trim();
  if (/^(nivells\/)?(nivell|morella|peniscola|castello|vilareal)[a-z0-9_\/\-]*\.json$/.test(ruta)) return ruta;
  return NIVELL_PER_DEFECTE;
}

export default { FITXERS_NIVELL, NIVELL_PER_DEFECTE, fitxerDeNivell };
