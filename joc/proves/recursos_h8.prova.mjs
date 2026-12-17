/** #1 · Els recursos pintats originals de la base h8 formen part del paquet. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const RECURSOS = fileURLToPath(new URL('../recursos', import.meta.url));

function fitxers(directori) {
  return readdirSync(directori, { withFileTypes: true }).flatMap((entrada) => {
    const ruta = join(directori, entrada.name);
    return entrada.isDirectory() ? fitxers(ruta) : [ruta];
  });
}

const normalitzaRuta = (ruta) => ruta.replaceAll('\\', '/');

test('h8/B23: els 231 recursos estan sencers, inclosa la Iaia, la Bubota pintada i la calma instrumental', () => {
  const tots = fitxers(RECURSOS);
  const webp = tots.filter((ruta) => ruta.endsWith('.webp'));
  assert.equal(tots.length, 231);
  assert.equal(webp.length, 218);
  assert.equal(tots.reduce((suma, ruta) => suma + statSync(ruta).size, 0), 39_991_409);
  assert.ok(tots.every((ruta) => statSync(ruta).size <= 5 * 1024 * 1024));
  for (const ruta of webp) assert.equal(readFileSync(ruta, { encoding: null }).subarray(0, 4).toString(), 'RIFF');

  for (const relatiu of [
    'iaia/iaia_normal.webp',
    'pantalles/pant_titol.webp',
    'pantalles/pant_peniscola.webp',
    'textures/tex_rajola_r11.webp',
    'bestiari/best_butoni.webp',
    'ui/ui_boto_normal.webp',
    'icones/pwa_icona_192.png',
    'so/musica/butoni_calma_instrumental.mp3',
  ]) assert.ok(tots.some((ruta) => normalitzaRuta(ruta).endsWith(relatiu)), `falta ${relatiu}`);
});
