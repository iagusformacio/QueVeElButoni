import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import menus from '../src/contingut/ui/menus.js';
import { nouContext } from './arnes.mjs';

const arrel = new URL('../', import.meta.url);
const llig = (ruta) => readFileSync(new URL(ruta, arrel), 'utf8');

test('PWA · index.html declara favicon, icona Apple, meta capaç i captura beforeinstallprompt', () => {
  const html = llig('index.html');
  assert.match(html, /rel="icon"[^>]+pwa_icona_192\.png/);
  assert.match(html, /rel="apple-touch-icon"[^>]+pwa_icona_192\.png/);
  assert.match(html, /name="apple-mobile-web-app-title"/);
  assert.match(html, /addEventListener\('beforeinstallprompt'/);
  assert.match(html, /addEventListener\('appinstalled'/);
});

test('PWA · manifest.webmanifest és vàlid, té id, 2 dreceres i totes les icones en disc', () => {
  const manifest = JSON.parse(llig('manifest.webmanifest'));
  assert.equal(manifest.id, './index.html');
  assert.equal(manifest.shortcuts?.length, 2);
  for (const ic of manifest.icons ?? []) {
    const neta = ic.src.replace(/^\.\//, '');
    assert.ok(existsSync(new URL(neta, arrel)), `Falta icona PWA: ${ic.src}`);
  }
});

test('PWA · menus.js crea #fets-menu-installar ocult per defecte i crida prompt() quan hi ha petició', async () => {
  const nodes = [];
  const doc = {
    getElementById: (id) => nodes.find((n) => n.id === id) ?? null,
    createElement: (tag) => {
      const listeners = {};
      const n = {
        tagName: tag.toLowerCase(),
        id: '',
        type: '',
        className: '',
        textContent: '',
        hidden: false,
        children: [],
        style: {},
        classList: { add() {}, remove() {}, toggle() {} },
        setAttribute() {},
        appendChild(c) { this.children.push(c); return c; },
        addEventListener(ev, fn) { (listeners[ev] ??= []).push(fn); },
        async click() { for (const fn of listeners.click ?? []) await fn(); },
      };
      nodes.push(n);
      return n;
    },
  };

  let promptCridat = false;
  globalThis.window = {
    __butoniInstallPrompt: {
      prompt: async () => { promptCridat = true; },
      userChoice: Promise.resolve({ outcome: 'accepted' }),
    },
    addEventListener() {},
  };

  try {
    const ctx = nouContext();
    menus.ctx = ctx;
    menus.doc = doc;
    menus.servei = { mostrar() {} };
    const contenidor = doc.createElement('div');
    menus._afegirBotoInstallar(contenidor);

    const bInstall = nodes.find((n) => n.id === 'fets-menu-installar');
    assert.ok(bInstall, 'hauria d’existir el botó Instal·la l’app');
    assert.equal(bInstall.hidden, false);
    await bInstall.click();
    assert.equal(promptCridat, true);
    assert.equal(bInstall.hidden, true);
    assert.equal(globalThis.window.__butoniInstallPrompt, null);
  } finally {
    delete globalThis.window;
  }
});

test('PWA · precache inclou les textures 3D d’Astra dins src/art/', () => {
  const precache = llig('precache.js');
  for (const textura of ['src/art/estrats_cau.webp', 'src/art/lloses_cau.webp', 'src/art/pel_butoni.webp']) {
    assert.ok(existsSync(new URL(textura, arrel)), `Falta textura d'art 3D: ${textura}`);
    assert.ok(precache.includes(`./${textura}`), `precache.js ha d'incloure ./${textura}`);
  }
});
