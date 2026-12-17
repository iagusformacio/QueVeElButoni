import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const aci = dirname(fileURLToPath(import.meta.url));
const joc = resolve(aci, '..');
const llegir = (f) => readFileSync(resolve(joc, f), 'utf8');

test('PWA · index.html registra el service worker sense cache HTTP i amb actualització neta', () => {
  const html = llegir('index.html');
  assert.match(html, /register\('\.\/sw\.js',\s*\{\s*updateViaCache:\s*'none'\s*\}\)/);
  assert.match(html, /addEventListener\('controllerchange'/);
  assert.match(html, /addEventListener\('updatefound'/);
  assert.match(html, /butoni-avis-actualitzacio/);
  assert.match(html, /Hi ha una versió nova del cau!/);
  assert.match(html, /sessionStorage\.getItem\(clauReload\)/);
  assert.match(html, /visibilitychange/);
});

test('PWA · sw.js escolta SALTAR_ESPERA i manté skipWaiting, clients.claim i format de VERSIO', () => {
  const sw = llegir('sw.js');
  assert.match(sw, /const VERSIO = 'butoni-v\d+-\d{8}-[a-z0-9-]+';/);
  assert.match(sw, /addEventListener\('message'/);
  assert.match(sw, /SALTAR_ESPERA/);
  assert.match(sw, /self\.skipWaiting\(\)/);
  assert.match(sw, /self\.clients\.claim\(\)/);
});

test('PWA · precache.js no inclou sw.js i inclou el nucli i els nivells', () => {
  const precache = llegir('precache.js');
  assert.ok(!precache.includes('"./sw.js"'), 'sw.js mai dins del precache');
  assert.ok(precache.includes('"./index.html"'));
  assert.ok(precache.includes('"./src/jugabilitat/combat.js"'));
});
