/** R19.2 D1 · dades de valentia, separades de vida i de Por del Pou.
 * Candidat aïllat: l'integrador del combat és responsable de la fugida i de la UI.
 * `vida` de compatibilitat es manté intacta mentre les APIs antigues la necessiten.
 */
import { BANDOL, CATEGORIA } from '../nucli/contracte.js';
import { multiplicadorPorInvasor } from './por_invasors.js';

/** Garantix estat vàlid sense reiniciar una valentia parcial o igual a zero.
 * `maxim` es pren de les dades de disseny (vida només com a compatibilitat).
 */
export function inicialitzarValentia(ent, equilibri) {
  if (!ent || ent.categoria !== CATEGORIA.HEROI || ent.bandol !== BANDOL.HEROIS) return false;
  const fitxa = equilibri?.herois?.[ent.tipus] ?? {};
  const max = fitxa.valentia ?? fitxa.vida;
  if (typeof max !== 'number' || !Number.isFinite(max) || max <= 0) return false;
  const d = ent.dades ?? (ent.dades = {});
  // Un màxim ja vàlid (p.ex. salvat) no es canvia amb una relectura tardana.
  if (!(typeof d.valentiaMax === 'number' && Number.isFinite(d.valentiaMax) && d.valentiaMax > 0)) d.valentiaMax = max;
  if (!(typeof d.valentia === 'number' && Number.isFinite(d.valentia))) d.valentia = d.valentiaMax;
  d.valentia = Math.max(0, Math.min(d.valentiaMax, d.valentia));
  return true;
}

/** Aplicació numèrica, sense ferir/animar/emetre FX; el resultat informa del
 * trànsit únic a zero. Zero es conserva i les repeticions no reprodueixen la fugida.
 */
export function reduirValentia(ent, equilibri, potencia, tipusMonstre = null) {
  if (!(typeof potencia === 'number' && Number.isFinite(potencia) && potencia > 0)) return null;
  if (!inicialitzarValentia(ent, equilibri) || ent.dades.fugint || ent.dades.estabornit || ent.dades.derrotat || ent.dades.alRaco || ent.dades.portatPer || ent.enMa) return null;
  const abans = ent.dades.valentia;
  if (abans <= 0) return { abans, despres: abans, quantitat: 0, factor: 1, nouZero: false };
  const factor = multiplicadorPorInvasor(equilibri, ent.tipus, tipusMonstre);
  const despres = Math.max(0, abans - potencia * factor);
  ent.dades.valentia = despres;
  return { abans, despres, quantitat: abans - despres, factor, nouZero: despres === 0 };
}
