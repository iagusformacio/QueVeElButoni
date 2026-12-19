/** Prova la instal·lació sense dependre d'Internet ni de la velocitat del disc. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';

function muntar() {
  const events = {};
  const esborrades = [];
  const peticions = [];
  let simultanies = 0, pic = 0;
  const self = {
    BUTONI_PRECACHE_ESTATIC: ['./index.html', './src/main.js'],
    BUTONI_PRECACHE_RECURSOS: Array.from({ length: 19 }, (_, i) => './' + i + '.webp'),
    addEventListener(nom, fn) { events[nom] = fn; },
    skipWaiting() {},
    clients: { claim() {} },
  };
  const caches = {
    keys: async () => ['butoni-v19-20261217-oficial-tema-estatic', 'altra-aplicacio'],
    delete: async (nom) => esborrades.push(nom),
    open: async (nom) => ({
      async add(req) {
        peticions.push([nom, req.url]);
        pic = Math.max(pic, ++simultanies);
        await new Promise(resol => setImmediate(resol));
        simultanies--;
        if (req.url === './1.webp') throw new Error('Recurs temporalment inaccessible');
      },
    }),
  };
  const codi = readFileSync(new URL('../sw.js', import.meta.url), 'utf8');
  runInNewContext(codi, {
    self, caches, importScripts() {}, AbortSignal,
    Request: class { constructor(url) { this.url = url; } },
  });
  const executar = (nom) => new Promise(resol => events[nom]({ waitUntil: resol }));
  return { executar, peticions, esborrades, maxim: () => pic };
}

test('Mòbil · sis descàrregues com a màxim i la cua continua si falta una imatge', async () => {
  const prova = muntar();
  await prova.executar('install');
  assert.ok(prova.maxim() > 0 && prova.maxim() <= 6);
  assert.equal(new Set(prova.peticions.map(([, url]) => url)).size, 21);
  assert.ok(prova.peticions.slice(0, 2).every(([nom]) => nom.endsWith('-estatic')));
  assert.ok(prova.peticions.slice(2).every(([nom]) => nom.endsWith('-recursos')));
});

test('Mòbil · actualitzar el Butoni conserva les memòries cau alienes', async () => {
  const prova = muntar();
  await prova.executar('activate');
  assert.deepEqual(prova.esborrades, ['butoni-v19-20261217-oficial-tema-estatic']);
});
