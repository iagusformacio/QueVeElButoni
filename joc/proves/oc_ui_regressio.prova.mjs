import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, statSync } from 'node:fs';

const arrel = new URL('../', import.meta.url);
const llig = (ruta) => readFileSync(new URL(ruta, arrel), 'utf8');

test('OC-02 · tactil.js publica --tactil-alt dinàmic i arranjament.css respecta el marge a 1280×720', () => {
  const tactil = llig('src/contingut/ui/tactil.js');
  const arr = llig('src/contingut/ui/arranjament.css');

  assert.match(tactil, /setProperty\('--tactil-alt'/);
  assert.match(arr, /@media \(min-width: 901px\)[\s\S]*#ui \.fets-panell\s*\{\s*width:\s*min\(1040px,\s*calc\(100vw - 370px\)\)\s*!important;/);
});

test('OC-03 · textos_va.json inclou Agustin Gil i menus.js suporta enllaç https a crèdits', () => {
  const textos = JSON.parse(llig('dades/textos_va.json'));
  const menus = llig('src/contingut/ui/menus.js');

  assert.match(textos['credits.musica'] ?? '', /Agustin Gil/);
  assert.match(menus, /credits\.musica_enllac/);
  assert.match(menus, /\/\^https:\\\/\\\/\/\.test\(urlMusica\)/);
});

test('OC-07 + recursos_v1 · Bestiari, Mapa de La Terreta i targeta integren les 8 làmines noves', () => {
  const bestiari = llig('src/contingut/ui/bestiari.js');
  const mapaCss = llig('src/contingut/ui/mapa_terreta.css');
  const recercaCss = llig('src/contingut/ui/recerca.css');
  const estils = llig('src/contingut/ui/estils.css');

  assert.match(bestiari, /RETRATS_V1_BESTIARI\s*=\s*new Set\(\['papa_luna', 'tombatossals', 'pasqualet'\]\)/);
  assert.match(mapaCss, /recursos_v1\/pantalles\/pant_mapa_terreta\.webp/);
  assert.match(recercaCss, /\.fets-recerca-hud\[data-lloc="dalt"\]\s*\{\s*z-index:\s*70;/);
  assert.match(estils, /#ui \.fets-targeta:has\(\.fets-tut-ajuda-llista\) \.fets-targeta-cos\s*\{\s*max-height:\s*70vh;/);

  const lamines = [
    'recursos_v1/pantalles/pant_mapa_terreta.webp',
    'recursos_v1/retrats/retrat_papa_luna.webp',
    'recursos_v1/retrats/retrat_tombatossals.webp',
    'recursos_v1/retrats/retrat_pasqualet.webp',
    'recursos_v1/intro/intro_morella.webp',
    'recursos_v1/intro/intro_peniscola.webp',
    'recursos_v1/intro/intro_castello.webp',
    'recursos_v1/intro/intro_vilareal.webp',
  ];
  for (const lamina of lamines) {
    const ruta = new URL(lamina, arrel);
    assert.ok(existsSync(ruta), `Falta làmina v1: ${lamina}`);
    assert.ok(statSync(ruta).size < 410_000, `Làmina massa pesada (<400KB): ${lamina}`);
  }
});
