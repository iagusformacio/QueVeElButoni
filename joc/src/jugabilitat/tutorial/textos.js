/**
 * T-01 · Textos del tutorial guiat (ELENA · R14.1).
 * ------------------------------------------------
 * Viuen ací i NO a `dades/textos_va.json` per una raó de propietat: eixe fitxer
 * és del PROFESSOR (R4.2). Quan el PROFESSOR vulga, pot copiar estes claus allà
 * i el mòdul les preferirà (`ctx.t` primer, este objecte com a reserva).
 *
 * Regles que complixen tots els textos:
 *   - valencià de la guia d'estil, amb l'humor de la Iaia Amparo;
 *   - **≤ 140 caràcters** per línia (ho comprova la prova);
 *   - cap xifra escrita a mà: els números venen de les dades del joc.
 */

/** Límit oficial de longitud per a cada línia de la Iaia (R14.1). */
export const MAX_CARACTERS = 140;

/** Els set passos, en orde. `id` és el nom del flag i el de la prova. */
export const PASSOS = Object.freeze([
  'cavar',
  'cau',
  'forn',
  'monstre',
  'diners',
  'encanteri',
  'defensa',
]);

/**
 * Títol curt de cada objectiu (el requadre les mostra davall de «Objectiu:»).
 * `{n}` i `{total}` només apareixen a `progres`.
 */
export const OBJECTIUS = Object.freeze({
  cavar: 'Cava una casella de roca',
  cau: 'Construïx un Cau',
  forn: 'Construïx un Forn de Bunyols',
  monstre: "Agafa un monstre amb la Mà i deixa'l",
  diners: 'Mira els comptadors de dalt',
  encanteri: 'Llança l’encanteri «Crida un Butoni»',
  defensa: 'Defén la Perola fins a la matinada',
});

/** Què diu la Iaia quan s'activa cada pas. */
export const DIU = Object.freeze({
  cavar:
    'Cava ací, menut: clica damunt d’eixa roca i trau la primera pedra. ' +
    'La nit és llarga i el cau s’ha de fer gran.',
  cau:
    'Molt bé! Ara fes un Cau. És el llit d’un butoni: si no en té, ' +
    's’enfada i se’n va a espantar-te a tu.',
  forn:
    'Un butoni famolenc no vigila res. Fes un Forn de Bunyols, ' +
    'que la Perola s’omplirà d’oloretes i tot.',
  monstre:
    'Mira, ja tens butonis! Agafa’n un amb la Mà i deixa’l on vullgues: ' +
    'dins del cau treballa, fora espanta els xiquets.',
  diners:
    'Els caramels són els diners i la Por és la màgia. Mira’ls adalt, ' +
    'no els gastes tots d’un colp que després plores.',
  encanteri:
    'Prova un encanteri: tria «Crida un Butoni» i clica en terra. ' +
    'Ix un butoni nou de trinca. Gasta un poc de Por, així que no abusis.',
  defensa:
    '¡Que ve el Butoni! A les 20:10 vindran els xiquets a per la Perola. Defén-la ' +
    'i no els deixes ni un caramel. Ara sí: que córrega el rellotge!',
});

/** Variant textual de FETS per a l'objectiu final de Morella (B13). */
export const DEFENSA_MORELLA = 'Aguanta tres onades i cuida la Perola: que no es buide!';

/** Els altres passos i nivells conserven exactament les línies originals. */
export function textDelPas(id, nivellId) {
  return id === 'defensa' && nivellId === 'morella' ? DEFENSA_MORELLA : DIU[id];
}

/** Peces fixes de la interfície. */
export const INTERFICIE = Object.freeze({
  titol: 'Objectiu',
  progres: '{n}/{total}',
  saltar: 'Saltar el tutorial',
  tornar: 'Com es juga?',
  fet: 'Fet!',
  ajuda: 'Clica «Objectiu» o açò per a tornar a vore el tutorial.',
});
