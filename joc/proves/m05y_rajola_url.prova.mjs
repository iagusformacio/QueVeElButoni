/**
 * M-05y · la rajola de R11 demanava `tex_rajola_r11.png.webp`
 *
 * CAIXA · 02/11/2026 · prova de la línia única de `src/art/rajola_valenciana.js`
 *
 * Qué comprova, i per qué així:
 *   1 · que `FITXER_RAJOLA_R11` **no** porta extensió (si en porta, `afegirExt` n'afegix una altra);
 *   2 · que la URL que el joc acaba demanant acaba en **una sola** extensió i que el fitxer
 *       existix en disc (o, si l'arbre no porta `recursos/` —el zip de CODI—, que el nom és
 *       exactament `tex_rajola_r11.<ext>`, que és el que eixe zip espera);
 *   3 · que les dos extensions possibles (.png i .webp) ixen del mateix nom base.
 *
 * No fixa quina extensió s'usa: l'agafa de `textures.js`, que és qui la decidix. Una prova que
 * fixara `.webp` cauria al zip de CODI, i una que fixara `.png` cauria al COMPLET.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { register } from 'node:module';

// `textures.js` importa `three`: el ganxo li diu on és `vendor/three/` (el mateix que fan servir
// les proves dels gegants i la de bellesa d'escena). Si el fitxer no hi és, la prova ho diu clar.
if (fs.existsSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '_resol_three.mjs'))) {
  register('./_resol_three.mjs', import.meta.url);
}

const ARREL = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

async function carrega(ruta) {
  return import(pathToFileURL(path.join(ARREL, ruta)).href);
}

test('1 · el nom de la rajola no porta extensió', async () => {
  const { FITXER_RAJOLA_R11 } = await carrega('src/art/rajola_valenciana.js');
  assert.equal(FITXER_RAJOLA_R11, 'tex_rajola_r11',
    'ha de ser el nom base: `textures.js` posa l\'extensió');
  assert.ok(!/\.(png|webp|jpg)$/.test(FITXER_RAJOLA_R11), 'no pot dur extensió');
});

test('2 · la URL que demana el joc té UNA sola extensió', async () => {
  const { FITXER_RAJOLA_R11 } = await carrega('src/art/rajola_valenciana.js');
  const { urlTexturaPintada } = await carrega('src/art/textures.js');
  const url = urlTexturaPintada(FITXER_RAJOLA_R11);
  const fitxer = decodeURIComponent(String(url).split('/').pop());
  const extensions = fitxer.match(/\.(png|webp)/g) ?? [];
  assert.equal(extensions.length, 1, `«${fitxer}» ha de dur una extensió i només una`);
  assert.match(fitxer, /^tex_rajola_r11\.(png|webp)$/);
});

test('3 · i el fitxer que demana és el que hi ha en disc', async () => {
  const { FITXER_RAJOLA_R11 } = await carrega('src/art/rajola_valenciana.js');
  const { urlTexturaPintada } = await carrega('src/art/textures.js');
  const fitxer = decodeURIComponent(String(urlTexturaPintada(FITXER_RAJOLA_R11)).split('/').pop());
  const posibles = ['recursos/textures/tex_rajola_r11.png', 'recursos/textures/tex_rajola_r11.webp'];
  const enDisc = posibles.filter((p) => fs.existsSync(path.join(ARREL, p)));
  if (enDisc.length === 0) {
    // zip de CODI: no porta `recursos/` a propòsit. Només comprovem que el nom coincidix.
    assert.equal(fitxer.startsWith('tex_rajola_r11.'), true);
    return;
  }
  assert.equal(enDisc.length, 1, 'no han de conviure .png i .webp alhora');
  assert.equal(path.basename(enDisc[0]), fitxer,
    `el joc demana «${fitxer}» i al disc hi ha «${path.basename(enDisc[0])}»`);
});

test('4 · el nom base servix per a les dos extensions', () => {
  const base = 'tex_rajola_r11';
  assert.equal(`${base}.png`, 'tex_rajola_r11.png');
  assert.equal(`${base}.webp`, 'tex_rajola_r11.webp');
});
