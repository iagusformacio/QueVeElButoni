/**
 * B12 · La barra d'objectiu — bateria de proves sense navegador.
 * ---------------------------------------------------------------------
 * `node --test proves/b12_objectiu.prova.mjs`
 *
 * Es prova el que es pot provar sense pantalla: el text que compondria la barra
 * (amb els números de veritat), les variants d'objectiu, el comportament quan no
 * hi ha serveis, que la barra no es pinte fora de la partida, i que **no tape** la
 * fitxa d'onada ni la faixa de cares (amb rectangles de veritat, encara que siguen
 * d'un DOM de mentida).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import barra, { milers, tempsCurt, totalOnades } from '../src/contingut/ui/objectiu.js';
import { Bus } from '../src/nucli/bus.js';
import { EV, FASE, SALA } from '../src/nucli/contracte.js';

/* ─────────────────────────── un DOM xicotet ─────────────────────────── */

class Node {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.style = {};
    this.children = [];
    this.parentElement = null;
    this.textContent = '';
    this.attrs = {};
    this._rect = null;
    this._escriptures = 0;
  }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  getAttribute(k) { return this.attrs[k] ?? null; }
  appendChild(n) { n.parentElement = this; this.children.push(n); return n; }
  removeChild(n) {
    const i = this.children.indexOf(n);
    if (i >= 0) { this.children.splice(i, 1); n.parentElement = null; }
    return n;
  }
  get isConnected() { let n = this; while (n.parentElement) n = n.parentElement; return n === doc.body || n === doc._ui; }
  getBoundingClientRect() {
    if (this._rect) return this._rect;
    const w = parseFloat(this.style.width);
    const h = parseFloat(this.style.height);
    return { top: parseFloat(this.style.top) || 0, left: parseFloat(this.style.left) || 0,
      width: Number.isFinite(w) ? w : 0, height: Number.isFinite(h) ? h : 0 };
  }
}

let doc;
function documentFals({ ample = 1280 } = {}) {
  doc = {
    defaultView: { innerWidth: ample },
    body: new Node('body'),
    _ui: new Node('div'),
    _tots: [],
    createElement(tag) { const n = new Node(tag); this._tots.push(n); return n; },
    getElementById(id) {
      if (id === 'ui') return this._ui;
      return this._tots.find((n) => n.attrs.id === id) ?? null;
    },
    querySelector(selector) {
      return this._tots.find((n) => n.attrs.class === selector.slice(1)) ?? null;
    },
  };
  doc.body.appendChild(doc._ui);
  doc._ui.attrs.id = 'ui';
  return doc;
}

/** Un node germà del joc amb la seua posició (per a la prova de no solapar-se). */
function nodeAmbRect(id, { top, left, width, height }) {
  const n = doc.createElement('div');
  n.setAttribute('id', id);
  n._rect = { top, left, width, height };
  doc._ui.appendChild(n);
  return n;
}

/* ─────────────────────── un context com el de debò ─────────────────────── */

const SALA_PEROLA = { dades: { vida: 3200 } };

function context({ fase = FASE.JOC, serveis = {}, sales = [SALA_PEROLA], nivell = null, t = null } = {}) {
  const bus = new Bus();
  const mapa = new Map(Object.entries(serveis));
  return {
    doc,
    bus,
    t: t ?? ((clau) => clau),
    estat: { nivell: { fase, onada: 1 } },
    dades: {
      nivell: nivell ?? {
        objectiu: { tipus: 'onades', onades: 3, clau: 'nivell.morella.objectiu' },
        onades: [{ num: 1 }, { num: 2 }, { num: 3 }],
      },
    },
    sales: { perTipus: (tipus) => (tipus === SALA.PEROLA ? sales : []) },
    serveis: { obtenir: (n) => mapa.get(n) ?? null, registrar: (n, v) => mapa.set(n, v) },
  };
}

/** Monta la barra amb un context donat, sense tocar l'objecte global entre proves. */
function munta(ctx) {
  const m = Object.assign({}, barra);
  m.ctx = null; m.node = null; m.doc = null; m._fora = []; m._ultimaClau = null; m._topPosat = 52;
  m.init(ctx);
  return m;
}

const victoriaOnades = (fetes, total = 3) => ({ estat: () => ({ tipus: 'onades', fetes, total, ultima: fetes, netejant: 0, feta: false }) });
const onadesServei = (minutsRestants) => ({ avisProperaOnada: () => ({ num: 2, hora: '20:25', nom: 'onada.morella.2.nom', minutsRestants, fase: 'normal' }) });

/* ───────────────────────────── les proves ───────────────────────────── */

test('B12 · els números es pinten a la valenciana', () => {
  assert.equal(milers(3200), '3.200');
  assert.equal(milers(999), '999');
  assert.equal(milers(1234567), '1.234.567');
  assert.equal(milers(NaN), '0');
  assert.equal(tempsCurt(80), '1:20');
  assert.equal(tempsCurt(5), '0:05');
  assert.equal(tempsCurt(-3), '0:00', 'mai negatiu');
  assert.equal(totalOnades({ objectiu: { onades: 3 } }), 3);
  assert.equal(totalOnades({ victoria: { onades: 5 } }), 5);
  assert.equal(totalOnades({ onades: [1, 2] }), 2);
  assert.equal(totalOnades({}), 0);
});

test('B12 · a Morella la barra diu exactament el que ha de dir', () => {
  documentFals();
  const ctx = context({
    serveis: { 'joc.victoria_onades': victoriaOnades(1), 'joc.onades': onadesServei(16) },
  });
  const m = munta(ctx);
  m.frame();
  assert.equal(m.estat().visible, true);
  assert.equal(m.estat().text, 'Aguanta 3 onades · 1/3 · pròxima d’ací 1:20 · Perola 3.200');
});

test('B12 · 16 minuts de joc són 80 segons reals, no 16 minuts', () => {
  documentFals();
  const ctx = context({ serveis: { 'joc.onades': onadesServei(16) } });
  const m = munta(ctx);
  assert.equal(m.properaSegons(), 80);
  m.frame();
  assert.match(m.estat().text, /pròxima d’ací 1:20/);
});

test('B12 · quan l’onada és ara mateix, ho diu en paraules', () => {
  documentFals();
  const ctx = context({ serveis: { 'joc.onades': onadesServei(0) } });
  const m = munta(ctx);
  m.frame();
  assert.match(m.estat().text, /ara mateix/);
});

test('B12 · sense cap servei no peta i encara diu l’objectiu', () => {
  documentFals();
  const ctx = context();
  const m = munta(ctx);
  assert.doesNotThrow(() => m.frame());
  const e = m.estat();
  assert.equal(e.visible, true);
  assert.match(e.text, /Aguanta 3 onades/);
  assert.match(e.text, /1\/3/, 'el compte ix d’estat.nivell.onada encara que no hi haja victoria_onades');
  assert.ok(!/pròxima/.test(e.text), 'sense servei d’onades no s’inventa cap compte arrere');
});

test('B12 · fora de la partida (menú, victòria, pausa de pantalla) la barra s’amaga', () => {
  documentFals();
  for (const fase of [FASE.MENU, FASE.VICTORIA, FASE.DERROTA]) {
    const m = munta(context({ fase }));
    m.frame();
    assert.equal(m.estat().visible, false, `en fase ${fase} no s’ha de vore`);
  }
  // I si la UI diu que estem en una altra pantalla, tampoc.
  const m2 = munta(context({ serveis: { ui: { _pantalla: 'bestiari' } } }));
  m2.frame();
  assert.equal(m2.estat().visible, false);
});

test('B12 · un objectiu propi mana (Papa Luna 7/13)', () => {
  documentFals();
  const ctx = context({
    serveis: {
      'joc.objectiu': { progres: () => ({ tipus: 'ajudant', titol: 'Papa Luna', fet: 7, total: 13, detall: 'aguanta’l' }) },
    },
    sales: [],
  });
  const m = munta(ctx);
  m.frame();
  assert.equal(m.estat().text, 'Papa Luna · 7/13 · aguanta’l');
});

test('B12 · la variant de la pirotècnia (Tombatossals) també es pot dir', () => {
  documentFals();
  const ctx = context({
    serveis: { 'joc.objectiu': { progres: () => ({ tipus: 'pirotecnia', titol: 'Tombatossals', detall: 'només la pirotècnia' }) } },
    sales: [],
  });
  const m = munta(ctx);
  m.frame();
  assert.equal(m.estat().text, 'Tombatossals · només la pirotècnia');
});

test('B12 · si el joc té les claus de text, mana el text del joc', () => {
  documentFals();
  const textos = { 'hud.objectiu.onades': 'Aguanta {total} onades', 'hud.objectiu.perola': 'Perol {n}' };
  const ctx = context({ t: (clau) => textos[clau] ?? clau, sales: [SALA_PEROLA] });
  const m = munta(ctx);
  m.frame();
  assert.match(m.estat().text, /Perol 3\.200/);
});

test('B12 · no tapa la fitxa d’onada: si li toca el cantó, baixa', () => {
  documentFals();
  // Una fitxa d'onada llarga (la de debò ho pot ser: hora + nom de l'onada).
  nodeAmbRect('iagus-onada', { top: 68, left: 12, width: 440, height: 28 });
  const ctx = context({ serveis: { 'joc.onades': onadesServei(10) } });
  const m = munta(ctx);
  // La barra fa 420 px d'ample i va al centre de 1280 → ocupa de 430 a 850, i la fitxa
  // arriba fins a 452: es toquen de 430 a 452.
  m.node._rect = { top: 52, left: 430, width: 420, height: 28 };
  m.frame();
  assert.equal(m.estat().top, 104, 'ha de quedar davall de la fitxa (68+28+8)');
  assert.equal(m.node.style.top, '104px');
});

test('B12 · si les xips estan als cantons, es queda dalt al centre', () => {
  documentFals();
  nodeAmbRect('iagus-onada', { top: 68, left: 12, width: 300, height: 28 });
  nodeAmbRect('fets-onada-cares', { top: 14, left: 1150, width: 110, height: 200 });
  const ctx = context();
  const m = munta(ctx);
  m.node._rect = { top: 52, left: 470, width: 340, height: 28 };
  m.frame();
  assert.equal(m.estat().top, 52, 'no toca ningú: no s’ha de moure');
});

test('B12 · es recol·loca si apareixen la faixa i la recerca sense canviar el text', () => {
  documentFals();
  const m = munta(context());
  m.node._rect = { top: 52, left: 430, width: 420, height: 28 };
  m.frame();
  assert.equal(m.estat().top, 52);
  const cares = nodeAmbRect('cares', { top: 54, left: 800, width: 200, height: 60 });
  cares.setAttribute('class', 'fets-onada-cares');
  const recerca = nodeAmbRect('recerca', { top: 130, left: 450, width: 300, height: 35 });
  recerca.setAttribute('class', 'fets-recerca-hud');
  m.frame();
  assert.equal(m.estat().top, 173);
  cares._rect = { top: 54, left: 1000, width: 200, height: 60 };
  m.frame();
  assert.equal(m.estat().top, 52, 'torna a pujar quan la faixa ja no toca');
});

test('B12 · només toca el DOM quan canvia el text', () => {
  documentFals();
  const ctx = context({ serveis: { 'joc.victoria_onades': victoriaOnades(1), 'joc.onades': onadesServei(16) } });
  const m = munta(ctx);
  let escriptures = 0;
  Object.defineProperty(m.node, 'textContent', {
    get() { return this._text ?? ''; },
    set(v) { escriptures++; this._text = v; },
    configurable: true,
  });
  for (let i = 0; i < 20; i++) m.frame();
  assert.equal(escriptures, 1, '20 frames amb el mateix text = una sola escriptura');
  ctx.serveis.obtenir('joc.onades').avisProperaOnada = () => ({ num: 2, minutsRestants: 15, fase: 'normal' });
  m.frame();
  assert.equal(escriptures, 2, 'en canviar el compte arrere, es repinta');
});

test('B12 · actiu(false) l’amaga, i destruir lleva el node', () => {
  documentFals();
  const m = munta(context());
  m.frame();
  assert.equal(m.estat().visible, true);
  m.actiu(false);
  assert.equal(m.estat().visible, false);
  m.destruir();
  assert.equal(m.estat().muntada, false);
  assert.equal(doc.getElementById('fets-objectiu'), null);
});

test('B12 · els esdeveniments del joc forcen un repintat net', () => {
  documentFals();
  const ctx = context({ serveis: { 'joc.victoria_onades': victoriaOnades(1) } });
  const m = munta(ctx);
  m.frame();
  assert.equal(m._ultimaClau !== null, true);
  ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
  assert.equal(m._ultimaClau, null, 'en començar una onada s’ha de tornar a composar');
});

test('B12 · el mòdul declara el contracte i no pixa fora del seu node', () => {
  assert.equal(barra.contracte, '1.1.0');
  assert.equal(barra.id, 'contingut.ui.objectiu');
  assert.equal(typeof barra.init, 'function');
  assert.equal(typeof barra.frame, 'function');
  const font = barra._crear?.toString?.() ?? '';
  assert.ok(!/innerHTML/.test(font), 'la barra no ha d’injectar HTML');
});
