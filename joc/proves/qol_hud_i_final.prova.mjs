import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import hud from '../src/contingut/ui/hud.js';
import finalUi from '../src/contingut/ui/final.js';
import contingut from '../src/contingut/index.js';
import { EV } from '../src/nucli/contracte.js';
import { nouContext } from './arnes.mjs';

function crearNode(tag = 'div', id = null) {
  const classes = new Set();
  const listeners = {};
  const node = {
    tagName: tag.toLowerCase(),
    id,
    get className() { return [...classes].join(' '); },
    set className(v) {
      classes.clear();
      for (const c of String(v ?? '').split(/\s+/).filter(Boolean)) classes.add(c);
    },
    textContent: '',
    innerHTML: '',
    title: '',
    style: {},
    children: [],
    attrs: {},
    firstElementChild: { style: {} },
    classList: {
      add: (...c) => c.forEach((x) => classes.add(x)),
      remove: (...c) => c.forEach((x) => classes.delete(x)),
      toggle: (x, f) => {
        const val = f === undefined ? !classes.has(x) : !!f;
        if (val) classes.add(x); else classes.delete(x);
        return val;
      },
      contains: (x) => classes.has(x),
    },
    setAttribute(k, v) { this.attrs[k] = String(v); },
    addEventListener(ev, fn) { (listeners[ev] ??= []).push(fn); },
    click() { for (const fn of listeners.click ?? []) fn(); },
    appendChild(child) { this.children.push(child); return child; },
    replaceChildren(...els) { this.children = els; },
  };
  return node;
}

test('HUD QoL · botó Perola, botó música, deltes de caramels i indicadors ple/baix', () => {
  const ctx = nouContext();
  const nodes = new Map([
    ['fets-hud', crearNode('div', 'fets-hud')],
    ['fets-hud-caramels', crearNode('div', 'fets-hud-caramels')],
    ['fets-hud-caramels-delta', crearNode('span', 'fets-hud-caramels-delta')],
    ['fets-hud-capacitat', crearNode('div', 'fets-hud-capacitat')],
    ['fets-hud-por', crearNode('div', 'fets-hud-por')],
    ['fets-hud-por-valor', crearNode('div', 'fets-hud-por-valor')],
    ['fets-hud-barra-por', crearNode('div', 'fets-hud-barra-por')],
    ['fets-hud-monstres', crearNode('div', 'fets-hud-monstres')],
    ['fets-hud-butoris', crearNode('div', 'fets-hud-butoris')],
    ['fets-hud-recerca', crearNode('div', 'fets-hud-recerca')],
    ['fets-hud-barra-recerca', crearNode('div', 'fets-hud-barra-recerca')],
    ['fets-hud-perola', crearNode('button', 'fets-hud-perola')],
    ['fets-hud-musica', crearNode('button', 'fets-hud-musica')],
    ['fets-hud-velocitat-mes', crearNode('button', 'fets-hud-velocitat-mes')],
    ['fets-hud-velocitat-menys', crearNode('button', 'fets-hud-velocitat-menys')],
    ['fets-hud-velocitat', crearNode('span', 'fets-hud-velocitat')],
    ['fets-hud-pausa', crearNode('button', 'fets-hud-pausa')],
    ['fets-hud-rellotge', crearNode('span', 'fets-hud-rellotge')],
  ]);
  ctx.doc = {
    head: null,
    getElementById: (id) => nodes.get(id) ?? null,
    createElement: (t) => crearNode(t),
  };

  let silenciat = false;
  ctx.serveis.registrar('so', {
    get silenciat() { return silenciat; },
    alternarMusica: () => { silenciat = !silenciat; return silenciat; },
  });

  const cameras = [];
  ctx.bus.on(EV.CAMERA_ANAR, (d) => cameras.push(d));

  ctx.estat.recursos.caramels = 500;
  ctx.estat.recursos.caramelsMax = 1000;
  hud.init(ctx);

  // Botó Perola
  nodes.get('fets-hud-perola').click();
  assert.equal(cameras.length, 1);
  assert.equal(cameras[0].x, ctx.dades.nivell.perola.x + 0.5);

  // Botó Música
  const bMus = nodes.get('fets-hud-musica');
  assert.equal(bMus.textContent, '🔊');
  bMus.click();
  assert.equal(silenciat, true);
  assert.equal(bMus.textContent, '🔇');

  // Delta positiu (+300)
  ctx.estat.recursos.caramels = 800;
  hud.pintar();
  const delta = nodes.get('fets-hud-caramels-delta');
  assert.equal(delta.textContent, '+300');
  assert.equal(delta.classList.contains('positiu'), true);
  assert.equal(delta.classList.contains('visible'), true);

  // Ple (>= 1000)
  ctx.estat.recursos.caramels = 1000;
  hud.pintar();
  assert.equal(nodes.get('fets-hud-caramels').classList.contains('ple'), true);

  // Baix (< 200) i delta negatiu
  ctx.estat.recursos.caramels = 150;
  hud.pintar();
  assert.equal(delta.textContent, '-850');
  assert.equal(delta.classList.contains('negatiu'), true);
  assert.equal(nodes.get('fets-hud-caramels').classList.contains('baix'), true);
});

test('Teclat · H i Home centren la càmera a la Perola', () => {
  const ctx = nouContext();
  const baseMod = contingut[0];
  baseMod.ctx = ctx;
  baseMod.servei = { _pantalla: 'joc' };

  const cameras = [];
  ctx.bus.on(EV.CAMERA_ANAR, (d) => cameras.push(d));

  baseMod._tecla('KeyH');
  baseMod._tecla('Home');
  assert.equal(cameras.length, 2);
  assert.equal(cameras[0].x, ctx.dades.nivell.perola.x + 0.5);
  assert.equal(cameras[1].z, ctx.dades.nivell.perola.z + 0.5);
});

test('Final de victòria · mostra estreles de campanya i botó directe al mapa', () => {
  const ctx = nouContext();
  const pantalla = crearNode('div', 'fets-pantalla');
  ctx.doc = {
    getElementById: (id) => (id === 'fets-pantalla' ? pantalla : null),
    createElement: (t) => crearNode(t),
  };
  const vistes = [];
  ctx.serveis.registrar('ui', {
    registrarPantalla: () => {},
    mostrar: (nom, d) => vistes.push({ nom, d }),
  });
  ctx.dades.campanya = { nivells: [{ id: 'morella' }, { id: 'peniscola' }] };
  ctx.dades.progresCampanya = { guanyats: ['morella'], estrelles: { morella: 2 } };

  finalUi.init(ctx);
  finalUi.pintar({ resultat: 'victoria', bunyols: 2, estrelles: 2 });

  const buscar = (n, fn) => {
    const res = [];
    if (fn(n)) res.push(n);
    for (const f of n.children ?? []) res.push(...buscar(f, fn));
    return res;
  };
  const estreles = buscar(pantalla, (n) => n.classList?.contains('fets-final-estrela'));
  assert.equal(estreles.length, 3);
  assert.equal(estreles.filter((e) => e.classList.contains('aconseguida')).length, 2);

  const botoMapa = buscar(pantalla, (n) => n.id === 'fets-final-mapa')[0];
  assert.ok(botoMapa, 'hauria d’existir el botó directe al mapa');
  botoMapa.click();
  assert.equal(vistes[0]?.nom, 'mapa');
});
