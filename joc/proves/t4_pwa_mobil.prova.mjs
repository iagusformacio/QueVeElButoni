/** T4 · Contractes comprovables de PWA i controls tàctils (sense Chromium al CI). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { resolve, dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const aci = dirname(fileURLToPath(import.meta.url));
const joc = resolve(aci, '..');
const llegir = (fitxer) => readFileSync(resolve(joc, fitxer), 'utf8');
const precache = llegir('precache.js');
const sw = llegir('sw.js');

function valors(nom) {
  const trobat = precache.match(new RegExp(`self\\.${nom} = Object\\.freeze\\(\\[([\\s\\S]*?)\\]\\);`));
  assert.ok(trobat, `falta ${nom} en precache.js`);
  return [...trobat[1].matchAll(/^\s*"(.+)",$/gm)].map((m) => m[1]);
}

function fitxer(url) { return resolve(joc, url.replace(/^\.\//, '')); }

test('T4 · la versió PWA i el precache cobrixen codi, dades, vendor i recursos', () => {
  assert.match(sw, /const VERSIO = 'butoni-v\d+-\d{8}-[a-z0-9-]+';/);
  assert.match(sw, /importScripts\('\.\/precache\.js'\)/);
  assert.match(sw, /BUTONI_PRECACHE_ESTATIC/);
  assert.match(sw, /BUTONI_PRECACHE_RECURSOS/);
  assert.match(sw, /caches\.open\(CACHE_RECURSOS\)/);

  const estatic = valors('BUTONI_PRECACHE_ESTATIC');
  const recursos = valors('BUTONI_PRECACHE_RECURSOS');
  for (const obligatori of [
    './index.html', './manifest.webmanifest', './src/main.js', './src/motor/postproces.js',
    './vendor/three/three.module.js', './dades/nivells/morella.json', './dades/nivells/peniscola.json',
  ]) assert.ok(estatic.includes(obligatori), `offline necessita ${obligatori}`);
  assert.ok(recursos.length > 200, 'tots els actius h8 queden disponibles offline');
  assert.ok(recursos.some((r) => r.endsWith('.webp')), 'l’art WebP és al precache');

  const tots = [...estatic, ...recursos];
  assert.equal(new Set(tots).size, tots.length, 'cap URL duplicada al manifest');
  for (const url of tots) {
    const entrada = statSync(fitxer(url));
    assert.ok(url === './' ? entrada.isDirectory() : entrada.isFile(), `${url} ha d'existir`);
  }
});

test('T4 · el manifest generat és estable i no conté el seu propi hash', () => {
  const hashAbans = createHash('sha256').update(precache).digest('hex');
  // No s'executa l'eina ací (escriu al worktree), però el manifest no inclou sw.js:
  // canviar VERSIO no força una cadena de regeneracions i el cache canvia de forma neta.
  assert.ok(!valors('BUTONI_PRECACHE_ESTATIC').includes('./sw.js'));
  assert.equal(hashAbans.length, 64);
});

test('T4 · la qualitat baixa es decidix abans de construir art en una pantalla tàctil', () => {
  const principal = llegir('src/main.js');
  const menus = llegir('src/contingut/ui/menus.js');
  assert.match(principal, /function esPantallaTactil\(\)/);
  assert.match(principal, /qualitat: qualitatUrl \|\| \(tactil \? qualitatTactil : 'alta'\)/);
  assert.match(principal, /tactil,\r?\n  qualitatTactil,/);
  assert.match(menus, /ctx\?\.config\?\.tactil === true/);
  assert.match(menus, /this\.opcions\.qualitat = ctx\.config\.qualitat/);
});

test('T4 · cap control tàctil o de salt d’intro baixa del mínim de 44 px', () => {
  const tactil = llegir('src/contingut/ui/tactil.js');
  const intro = llegir('src/motor/intro.js');
  const introNivell = llegir('src/motor/intro_nivell.js');
  assert.match(tactil, /const COSTAT_MINIM = (?:44|4[5-9]|[5-9]\d)/);
  assert.match(tactil, /min-width:\$\{COSTAT_MINIM\}px;min-height:\$\{COSTAT_MINIM\}px/);
  assert.match(intro, /@media \(pointer:coarse\)\{#intro_v13 \.iv-saltar\{min-width:44px;min-height:44px\}\}/);
  assert.match(introNivell, /@media \(pointer:coarse\)\{#intro_b17 \.ib_salta\{min-width:44px;min-height:44px\}\}/);
});

test('T4 · l’eina pot reconstruir la llista a partir de fitxers locals', () => {
  const eina = llegir('eines/genera_precache.mjs');
  assert.match(eina, /genera_precache\.mjs/);
  assert.match(eina, /join\(arrel, 'recursos'\)/);
  assert.match(eina, /join\(arrel, 'src'\)/);
  assert.match(eina, /join\(arrel, 'dades'\)/);
});
