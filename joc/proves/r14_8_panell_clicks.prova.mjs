/**
 * R14.8 · contract test for pointer-event ownership in the construction bar.
 * Run from joc/: node --experimental-default-type=module proves/r14_8_panell_clicks.prova.mjs
 * Browser hit-testing lives in r14_8_clicks_harness.html and r14_8_fullgame_smoke.html.
 */
import assert from 'node:assert/strict';
import panells from '../src/contingut/ui/panells.js';
import { EV } from '../src/nucli/contracte.js';
import { readFileSync } from 'node:fs';

class ClassList {
  constructor(el) { this.el = el; }
  _tokens() { return new Set(this.el.className.split(/\s+/).filter(Boolean)); }
  contains(name) { return this._tokens().has(name); }
  add(...names) { const s = this._tokens(); names.forEach((n) => s.add(n)); this.el.className = [...s].join(' '); }
  remove(...names) { const s = this._tokens(); names.forEach((n) => s.delete(n)); this.el.className = [...s].join(' '); }
  toggle(name, force) {
    const has = this.contains(name);
    const add = force === undefined ? !has : !!force;
    if (add) this.add(name); else this.remove(name);
    return add;
  }
}
class Element {
  constructor(tag, id = '', className = '') {
    this.tagName = tag.toUpperCase(); this.id = id; this.className = className;
    this.dataset = {}; this.children = []; this.listeners = {}; this.attributes = {};
    this.classList = new ClassList(this); this.style = {};
  }
  set innerHTML(value) { this._html = value; }
  get innerHTML() { return this._html ?? ''; }
  appendChild(el) { this.children.push(el); el.parentElement = this; return el; }
  replaceChildren(...els) { this.children = []; els.forEach((el) => this.appendChild(el)); }
  addEventListener(name, fn) { (this.listeners[name] ??= []).push(fn); }
  setAttribute(name, value) { this.attributes[name] = String(value); }
  click() { for (const fn of this.listeners.click ?? []) fn({ target: this }); }
}
const ids = new Map();
const root = new Element('div', 'fets-panell', 'fets-panell fets-marc interactiu');
const pestanyes = new Element('div', 'fets-pestanyes', 'fets-pestanyes');
const plegar = new Element('button', 'fets-plegar', 'fets-plegar interactiu');
const contingut = new Element('div', 'fets-contingut', 'fets-contingut');
const recerca = new Element('span', 'fets-recerca', 'fets-recerca');
const vendre = new Element('button', 'fets-vendre', 'fets-vendre interactiu');
pestanyes.appendChild(plegar);
for (const el of [root, pestanyes, plegar, contingut, recerca, vendre]) ids.set(el.id, el);
const doc = { getElementById: (id) => ids.get(id) ?? null, createElement: (tag) => new Element(tag) };
const estat = { jugador: { mode: 'ma', modeTipus: null }, desbloquejat: {}, recerca: { actual: null } };
const listeners = new Map();
const bus = {
  on(ev, fn) { const l = listeners.get(ev) ?? []; l.push(fn); listeners.set(ev, l); return () => {}; },
  emit(ev, payload) { for (const fn of listeners.get(ev) ?? []) fn(payload); },
};
let modePosat = null;
const serveiUi = {
  posarMode(mode, tipus) {
    modePosat = { mode, tipus };
    estat.jugador.mode = mode; estat.jugador.modeTipus = tipus;
    bus.emit(EV.MODE_CANVI, { mode, tipus });
  },
};
const serveiJoc = { cost: () => ({ caramels: 10, por: 0 }), desbloquejat: () => true, resumCriatures: () => [] };
const t = (k) => k; t.te = () => true;
const ctx = {
  doc, estat,
  dades: { equilibri: { sales: {}, trampes: {}, portes: {}, encanteris: {}, recerca: { ordre: [] } } },
  serveis: { obtenir: (nom) => nom === 'ui' ? serveiUi : nom === 'joc' ? serveiJoc : null },
  bus, entitats: { perCategoria: () => [], perTipus: () => [] }, t,
};

await panells.init(ctx);

// Background wrappers pass through with no selected tool; actual controls opt in.
assert.equal(root.classList.contains('interactiu'), false, 'empty panel must pass clicks before selecting a tool');
assert.equal(pestanyes.classList.contains('interactiu'), false, 'tab-strip wrapper is not a hit target');
assert.equal(contingut.classList.contains('interactiu'), false, 'content wrapper is not a hit target');
assert.equal(plegar.classList.contains('interactiu'), true, 'collapse button remains interactive');
assert.equal(vendre.classList.contains('interactiu'), true, 'sell button remains interactive');
assert.doesNotMatch(root.innerHTML, /class="fets-pestanyes interactiu"/);
assert.doesNotMatch(root.innerHTML, /class="fets-contingut interactiu"/);
assert.doesNotMatch(root.innerHTML, /class="fets-peu-panell interactiu"/);
assert.match(root.innerHTML, /class="fets-plegar interactiu"/);
assert.match(root.innerHTML, /class="fets-vendre interactiu"/);
const tabButtons = pestanyes.children.filter((el) => el.classList.contains('fets-pestanya'));
assert.equal(tabButtons.length, 4, 'all four tabs render');
assert(tabButtons.every((el) => el.classList.contains('interactiu')), 'each tab button opts into pointer events');
assert(contingut.children.length > 0, 'build controls render');
assert(contingut.children.every((el) => el.classList.contains('interactiu')), 'each build control opts into pointer events');

tabButtons[1].click();
assert.equal(panells.pestanyaIndex, 1, 'tab click still switches category');
const buildButton = contingut.children.find((el) => el.classList.contains('fets-element'));
assert(buildButton, 'a build button exists');
buildButton.click();
assert(modePosat && modePosat.mode, 'build button still selects its mode');
assert.equal(root.classList.contains('interactiu'), true, 'panel captures only after a tool is selected');
estat.jugador.modeTipus = null;
bus.emit(EV.MODE_CANVI, { mode: 'ma', modeTipus: null });
assert.equal(root.classList.contains('interactiu'), false, 'panel releases the background when the selection is cleared');

const base = readFileSync(new URL('../src/contingut/index.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../src/contingut/ui/estils.css', import.meta.url), 'utf8');
assert.match(base, /#ui\s*\{[^}]*pointer-events:\s*none/s, '#ui default must let pointer events reach the game');
assert.match(css, /#ui\s+\.interactiu\s*\{\s*pointer-events:\s*auto\s*;?\s*\}/, 'interactive controls must opt in');

console.log('R14.8 panel pointer contract: all assertions passed.');
