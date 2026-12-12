import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { RETRATS, TargetaPresentacio, urlIaiaExplicant, urlRetratPintat } from '../src/contingut/ui/targeta_presentacio.js';

const equilibri = JSON.parse(readFileSync(new URL('../dades/equilibri.json', import.meta.url), 'utf8'));
const midaMaxima = 500 * 1024;

test('R23 · tots els monstres que poden arribar pel Pou tenen un WebP pintat menor de 500 KB', () => {
  const monstres = Object.keys(equilibri.atraccio).filter((tipus) => tipus !== '_comentari');
  assert.ok(monstres.length > 0);
  const registrats = Object.entries(RETRATS).filter(([, retrat]) => retrat.classe === 'monstre').map(([tipus]) => tipus);
  assert.ok(registrats.length >= monstres.length);
  for (const tipus of registrats) {
    const ruta = new URL(`../${urlRetratPintat(tipus)}`, import.meta.url);
    const mida = statSync(ruta).size;
    assert.ok(mida > 0 && mida < midaMaxima, `${tipus}: ${mida} bytes`);
  }
  for (const tipus of monstres) assert.ok(registrats.includes(tipus), `${tipus}: retrat registrat`);
  const carpeta = new URL('../recursos/retrats/', import.meta.url);
  for (const fitxer of readdirSync(carpeta).filter((nom) => nom.endsWith('.webp'))) {
    const mida = statSync(new URL(fitxer, carpeta)).size;
    assert.ok(mida > 0 && mida < midaMaxima, `${fitxer}: ${mida} bytes`);
  }
});

test('R23 · la fitxa per defecte carrega recursos WebP, no els SVG de reserva', () => {
  assert.equal(new TargetaPresentacio({}).recursos, 'recursos/');
});

test('R23 · la Bubota és retrat pintat de boira i la targeta usa la Iaia explicant pintada', () => {
  assert.equal(urlRetratPintat('bubota'), 'recursos/retrats/retrat_bubota.webp');
  assert.equal(urlIaiaExplicant(), 'recursos/iaia/iaia_explicant.webp');
  for (const ruta of [urlRetratPintat('bubota'), urlIaiaExplicant()]) {
    const mida = statSync(new URL(`../${ruta}`, import.meta.url)).size;
    assert.ok(mida < midaMaxima, `${ruta}: menys de 500 KB (${mida})`);
  }
});
