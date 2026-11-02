/**
 * _resol_three.mjs — ganxo de Node perquè `import 'three'` trobe `vendor/three/`
 * =========================================================================
 *
 *   Al navegador, l'importmap d'`index.html` fa que `three` siga
 *   `vendor/three/three.module.js`. Node no llig importmaps, així que qualsevol
 *   prova que carregue models reals (els gegants, les passades de bellesa) ha de
 *   registrar-se este ganxo:
 *
 *     import { register } from 'node:module';
 *     register('./_resol_three.mjs', import.meta.url);
 *
 *   Res més: no empaqueta, no toca el disc ni baixa res. Tot el que fa és dir
 *   on és el fitxer.
 *
 * NOTA (CAIXA, 02/11 16:35): h7b v3 no portava este fitxer —el porter el va
 * deixar fora— i per això dos proves que l'importaven no arrancaven: la de
 * CAIXA2 (`gegants_r30v2`) i la meua `m05l`. La meua es va fer autosuficient
 * (M-05t). Esta versió és la mínima que servix per a les dos: la pots posar o
 * no, però si hi és, les proves que el demanen arranquen.
 */
export async function resolve(especificador, context, seguent) {
  if (especificador === 'three') {
    return { url: new URL('../vendor/three/three.module.js', import.meta.url).href, shortCircuit: true };
  }
  if (especificador.startsWith('three/addons/')) {
    const resta = especificador.slice('three/addons/'.length);
    return { url: new URL('../vendor/three/addons/' + resta, import.meta.url).href, shortCircuit: true };
  }
  return seguent(especificador, context);
}
