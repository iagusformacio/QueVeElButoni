/**
 * Registre unificat dels 16 objectes visuals no-criatura de TIPUS_VISUALS (joc/src/art/objectes/index.js):
 * - 4 ITEM: pila_caramels, bunyol, planol, paella_bruta
 * - 4 TRAMPA: masclet, traca, socarrat, ponenta
 * - 2 PORTA: porta_fusta, reixa_ferro
 * - 4 PROJECTIL: projectil_cudol, projectil_mal_ull, projectil_caramel, projectil_petard
 * - 2 DECORAT: porta_apostols, drac_penjat
 */
import { crearItemVisual, alliberarCacheObjectesItems } from './items.js';
import { crearTrampaOPortaVisual } from './trampes_portes.js';
import { crearProjectilODecoratVisual } from './projectils_decorats.js';

const SET_ITEMS = new Set(['pila_caramels', 'bunyol', 'planol', 'paella_bruta']);
const SET_TRAMPES_PORTES = new Set([
  'masclet',
  'traca',
  'socarrat',
  'ponenta',
  'porta_fusta',
  'reixa_ferro',
]);
const SET_PROJ_DECORATS = new Set([
  'projectil_cudol',
  'projectil_mal_ull',
  'projectil_caramel',
  'projectil_petard',
  'porta_apostols',
  'drac_penjat',
]);

/**
 * Crea la instància Visual d'un objecte no-criatura si està registrat; altrament null.
 * @param {string} tipus
 * @param {object} [opcions]
 * @returns {import('../../nucli/contracte.js').Visual | null}
 */
export function crearObjecteVisual(tipus, opcions = {}) {
  if (SET_ITEMS.has(tipus)) return crearItemVisual(tipus, opcions);
  if (SET_TRAMPES_PORTES.has(tipus)) return crearTrampaOPortaVisual(tipus, opcions);
  if (SET_PROJ_DECORATS.has(tipus)) return crearProjectilODecoratVisual(tipus, opcions);
  return null;
}

/** Allibera totes les geometries compartides en memòria cau dels 16 objectes. */
export function alliberarObjectes() {
  alliberarCacheObjectesItems();
}
