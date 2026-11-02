/**
 * bellesa_r23.js — la crida única que demana CAIXA (R23-1 rajoles + R23-2 roca).
 * PROFESSOR, 30/10.
 *
 * CAIXA lliura dos post-passos d'escena:
 *   · `aplicarRajoles(escena, THREE)` — sòls de sala, sòcols i passadissos pintats;
 *   · `aplicarRoca(escena, THREE)`    — roca, terra, veta i torro amb relleu.
 *
 * Les dos són **idempotents** (marquen `userData.r23Rajola` / `userData.r23Roca`),
 * així que es poden cridar més d'una volta sense cost: només toquen el que és nou.
 * Això és el que necessitem, perquè `mapa3d.js` crea les piles de sòls a poc a poc
 * (`processarCua`, 800 caselles per fotograma) i les sales es fan i es desfan
 * durant la partida.
 *
 * No decidix res del joc ni toca cap fitxer del motor: només canvia `map`,
 * `bumpMap` i quatre paràmetres dels materials que ya existixen.
 */
import * as THREE from 'three';
import { aplicarRajoles, CSS as CSS_RAJOLA, VERSIO_RAJOLES } from './rajoles_valencianes.js';
import { aplicarRoca, VERSIO_ROCA } from './roca_valenciana.js';
import { aplicarMursTorxes, VERSIO_MURS } from './murs_torxes.js';
import { aplicarMetalls, VERSIO_METALLS } from './metalls_rics.js';

export const VERSIO_BELLESA = `23.${VERSIO_RAJOLES.split('.')[0]}-${VERSIO_ROCA}-${VERSIO_MURS}-${VERSIO_METALLS}`;

/**
 * Passa la bellesa valenciana damunt de l'escena.
 *
 * @param {object|null} escena escena de Three (`ctx.serveis.obtenir('motor').escena`)
 * @param {{qualitat?: string}} [opcions] `qualitat` del `ctx.config`; en 'baixa' o
 *        'retro' només es fan les dos passades barates.
 * @returns {{lleuger: boolean, rajoles: number, roca: number, murs: number,
 *            metalls: number, nomsMetalls: Array}|null} comptadors; `null` sense escena.
 */
export function aplicarBellesaR23(escena, { qualitat = 'alta' } = {}) {
  if (!escena?.traverse) return null;
  // M-01 · En qualitat baixa o retro (o quan el motor baixa sol per FPS) només
  // fem les dos passades que més es vegen i més barates són: rajola i roca.
  // Entre les quatre passades es creen ~100 MB de textures a memòria de vídeo;
  // en un mòbil això és la diferència entre anar i no anar.
  const lleuger = qualitat === 'baixa' || qualitat === 'retro';
  const rajoles = aplicarRajoles(escena, THREE, { repeticions: 1 });
  const roca = aplicarRoca(escena, THREE);
  // R23-3 (23.3.1): carreu dels murs, flama i cera de les torxes. Va ABANS dels
  // metalls: `aplicarMetalls` treballa per nom de malla i no ha de vore murs repintats.
  const murs = lleuger ? { canviats: 0 } : aplicarMursTorxes(escena, THREE, { repeticions: 2 });
  // R23-4b (CAIXA 23.4.1): la via «per malla». Els mobles del joc es diuen
  // `moble_perola` i `moble_pou`, que entren pels patrons de REGLES_MALLA.
  // 23.4.2 (R23-4c de CAIXA): la guarda que jo havia escrit a `regles_metalls.js`
  // (fora `sol_`/`terreny`/`rajola`/`paret`/`vora`, i `almivar` només si el nom ho diu)
  // ja viu dins de `REGLES_MALLA` de CAIXA. Ja no cal passar regles pròpies.
  // Línia de consola esperada: `[art] R23.4c: 2 desgranats [moble_perola=coure …, moble_pou=aigua …]`.
  const metalls = lleuger ? { materials: 0, perMalla: [] } : aplicarMetalls(escena, THREE, { perMalla: true });
  return {
    lleuger,
    rajoles: rajoles?.canviats ?? 0,
    roca: roca?.canviats ?? 0,
    murs: murs?.canviats ?? 0,
    // R23.4b · IAGUS 30/10: `materials` i `perMalla` comptaven NOMÉS la via de la malla
    // sencera. La via «desgranat» (la de debò: el perol i el pou són malles fusionades amb
    // colors de vèrtex) afig a `desgranats` i a `canviats`, i el número que eixia era 0: la
    // línia `[art] R23.4b` no s'imprimia mai encara que el metall s'haguera aplicat. Ací es
    // sumen les dos vies, que és el que el porter comprova.
    metalls: (metalls?.materials ?? 0) + (metalls?.desgranats?.length ?? 0),
    nomsMetalls: [
      ...(metalls?.perMalla ?? []),
      ...(metalls?.desgranats ?? []).map((d) => ({ nom: d.nom, clau: d.clau, triangles: d.triangles })),
    ],
  };
}

/* ───────────── la vora de rajola de la interfície (R23-1, §CSS) ───────────── */

/**
 * Injerta el full d'estil de la vora de rajola. Es pot cridar voltes: només
 * escriu una vegada (`#fets-estils-rajola`). Si no hi ha `document`, no fa res.
 *
 * @param {Document|null} [doc]
 * @returns {boolean} si el full està posat
 */
export function posarEstilsRajola(doc) {
  const d = doc ?? (typeof document !== 'undefined' ? document : null);
  if (!d?.createElement || !d.head) return false;
  if (d.getElementById('fets-estils-rajola')) return true;
  const st = d.createElement('style');
  st.id = 'fets-estils-rajola';
  st.textContent = CSS_RAJOLA;
  d.head.appendChild(st);
  return true;
}

/**
 * Posa la classe `.fets-vora-rajola` a un element (o a una llista). És només
 * una vora pintada: no canvia ni el tamany ni el lloc de res.
 *
 * @param {Element|Element[]|null} el
 * @returns {number} quants elements han canviat
 */
export function voraRajola(el) {
  const llista = Array.isArray(el) ? el : [el];
  let n = 0;
  for (const e of llista) {
    if (!e?.classList?.add) continue;
    if (e.classList.contains('fets-vora-rajola')) continue;
    e.classList.add('fets-vora-rajola');
    n++;
  }
  return n;
}

export default { aplicarBellesaR23, posarEstilsRajola, voraRajola, VERSIO_BELLESA };
