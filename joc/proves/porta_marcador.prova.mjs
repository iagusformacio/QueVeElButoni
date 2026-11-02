/**
 * PROVA · ui/porta_marcador.js (R19-4C, CAIXA) · PROFESSOR
 * -------------------------------------------------------------------------
 * No hi ha navegador en este entorn (Playwright KO per `libnspr4`), així que
 * ací es munta un DOM **simulat** prou xicotet per a comprovar el contracte
 * del mòdul sense tocar el joc:
 *
 *   1. Sense `document`, el mòdul no peta i no col·loca res.
 *   2. Sense `#minimapa_motor`, no hi ha marcador (ni un altre senyal).
 *   3. Amb el plànol visible, hi ha **un** element i polsa **com a molt un**.
 *   4. Amb el plànol amagat (`display:none`), no en queda cap de polsant.
 *   5. Un clic emet `CAMERA_ANAR` cap a la porta i demana el so.
 *   6. `dispose()` trau el node i els escoltadors.
 *   7. Si la porta cau a la vora del mapa, el marcador no se'n ix del marc.
 *
 * El DOM simulat NO valida CSS real ni pintura: només el contracte del mòdul.
 * Una prova de navegador de debò és faena del porter (IAGUS).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import modul, { PortaMarcador } from '../src/contingut/ui/porta_marcador.js';

/* ─────────────────────────── DOM simulat ─────────────────────────── */

class Estil {
  constructor() { this.display = ''; this.visibility = ''; this.animationName = 'fets-porta-polsa'; }
  setProperty(k, v) { this[k] = v; }
  getPropertyValue(k) { return this[k] ?? ''; }
}

class Node {
  constructor(tag) {
    this.tagName = String(tag).toUpperCase();
    this.style = new Estil();
    this.dataset = {};
    this.hidden = false;
    this.children = [];
    this.parentElement = null;
    this.attrs = {};
    this.oidors = new Map();
    this._classes = new Set();
    this._rect = { width: 0, height: 0 };
    this.classList = {
      add: (c) => this._classes.add(c),
      remove: (c) => this._classes.delete(c),
      contains: (c) => this._classes.has(c),
      toggle: (c, on) => { if (on === undefined) { this._classes.has(c) ? this._classes.delete(c) : this._classes.add(c); } else if (on) this._classes.add(c); else this._classes.delete(c); },
    };
  }
  set className(v) { this._classes = new Set(String(v).split(/\s+/).filter(Boolean)); }
  get className() { return [...this._classes].join(' '); }
  setAttribute(k, v) { if (k === 'class') this.className = v; this.attrs[k] = v; }
  getAttribute(k) { return this.attrs[k] ?? null; }
  appendChild(n) { n.parentElement = this; this.children.push(n); return n; }
  removeChild(n) { this.children = this.children.filter((c) => c !== n); n.parentElement = null; }
  remove() { this.parentElement?.removeChild(this); }
  addEventListener(ev, fn) { if (!this.oidors.has(ev)) this.oidors.set(ev, new Set()); this.oidors.get(ev).add(fn); }
  removeEventListener(ev, fn) { this.oidors.get(ev)?.delete(fn); }
  despatxar(ev, dades = {}) {
    for (const fn of [...(this.oidors.get(ev) ?? [])]) fn({ type: ev, preventDefault() {}, stopPropagation() {}, ...dades });
  }
  getBoundingClientRect() { return { width: this._rect.width, height: this._rect.height, top: 0, left: 0 }; }
  closest(sel) {
    const cls = sel.replace(/^\./, '');
    let n = this;
    while (n) { if (n._classes?.has(cls)) return n; n = n.parentElement; }
    return null;
  }
  /** `innerHTML` molt limitat: crea fills a partir de `class="..."` del text. */
  set innerHTML(html) {
    this.children = [];
    this._html = String(html);
    const re = /class="([^"]+)"/g;
    let m;
    while ((m = re.exec(this._html))) {
      const fill = new Node('span');
      fill.className = m[1];
      this.appendChild(fill);
    }
  }
  get innerHTML() { return this._html ?? ''; }
  /** Selectors que entén la prova: `.classe` i `.classe.classe`. */
  coincideix(sel) {
    return sel.split('.').filter(Boolean).every((c) => this._classes.has(c));
  }
}

class Document extends Node {
  constructor() { super('#document'); this._tots = []; this.defaultView = null; this.body = new Node('body'); this.head = new Node('head'); }
  createElement(tag) { const n = new Node(tag); this._tots.push(n); return n; }
  getElementById(id) { return this._tots.find((n) => n.attrs.id === id && !n._esborrat) ?? null; }
  registrar(n) { this._tots.push(n); return n; }
  querySelectorAll(sel) {
    const sels = String(sel).split(',').map((s) => s.trim());
    const vistos = new Set();
    const eixida = [];
    for (const n of this._tots) {
      if (n._esborrat) continue;
      if (sels.some((s) => n.coincideix(s)) && !vistos.has(n)) { vistos.add(n); eixida.push(n); }
    }
    return eixida;
  }
}

function documentAmbMinimapa({ ample = 200, alt = 200, display = 'block' } = {}) {
  const d = new Document();
  d.defaultView = { getComputedStyle: (el) => el.style };
  const planol = d.createElement('div');
  planol.setAttribute('id', 'minimapa_motor');
  planol._rect = { width: ample, height: alt };
  planol.style.display = display;
  return { d, planol };
}

const ctxx = (d, extra = {}) => ({
  doc: d,
  mapa: { amplada: 48, alcada: 48 },
  dades: { nivell: { portaHerois: { x: 24, z: 45 } } },
  bus: { emit() {} },
  ...extra,
});

/* ───────────────────────────── proves ───────────────────────────── */

test('1 · sense document no peta i no col·loca res', () => {
  const m = new PortaMarcador({ mapa: { amplada: 48, alcada: 48 }, dades: {}, bus: { emit() {} } });
  assert.equal(m.lloc(), 'cap');
  assert.equal(m.quantsPolsen(), 0);
  assert.equal(m.tick(0.5), undefined);
  assert.doesNotThrow(() => m.dispose());
});

test('2 · sense #minimapa_motor no hi ha cap senyal', () => {
  const d = new Document();
  d.defaultView = { getComputedStyle: (el) => el.style };
  const m = new PortaMarcador(ctxx(d));
  assert.equal(m.lloc(), 'cap');
  assert.equal(m.quantsPolsen(), 0);
  assert.equal(m.arrel.hidden, true);
  m.dispose();
});

test('3 · plànol visible → un sol element, polsa com a molt un', () => {
  const { d, planol } = documentAmbMinimapa();
  d.registrar(planol);
  const m = new PortaMarcador(ctxx(d));
  assert.equal(m.lloc(), 'minimapa');
  assert.equal(m.arrel.hidden, false);
  assert.equal(m.arrel.dataset.lloc, 'minimapa');
  assert.equal(m.arrel.parentElement, planol);
  assert.ok(m.quantsPolsen() <= 1, `han de polsar 0 o 1, no ${m.quantsPolsen()}`);
  m.dispose();
});

test('4 · plànol amagat → res no polsa', () => {
  const { d, planol } = documentAmbMinimapa();
  d.registrar(planol);
  const m = new PortaMarcador(ctxx(d));
  assert.equal(m.lloc(), 'minimapa');
  planol.style.display = 'none';
  m.tick(0.25);
  assert.equal(m.lloc(), 'cap');
  assert.equal(m.arrel.hidden, true);
  assert.equal(m.quantsPolsen(), 0);
  // I si torna, torna a aparéixer: un sol element, mai dos.
  planol.style.display = 'block';
  m.tick(0.25);
  assert.equal(m.lloc(), 'minimapa');
  assert.equal(d.querySelectorAll('.fets-porta-marcador').length, 1);
  m.dispose();
});

test('5 · el clic porta la càmera a la porta i demana el so', () => {
  const { d, planol } = documentAmbMinimapa();
  d.registrar(planol);
  const emesos = [];
  const sons = [];
  const m = new PortaMarcador(ctxx(d, {
    bus: { emit: (ev, dades) => emesos.push([ev, dades]) },
    serveis: { obtenir: () => ({ reproduir: (k) => sons.push(k) }) },
  }));
  m.arrel.despatxar('click');
  assert.equal(emesos.length, 1);
  assert.deepEqual(emesos[0][1], { x: 24, z: 45, suau: true });
  assert.deepEqual(sons, ['clic']);
  // Enter també: és un botó de debò.
  m.arrel.despatxar('keydown', { key: 'Enter' });
  assert.equal(emesos.length, 2);
  m.dispose();
});

test('6 · dispose() trau el node i deixa de respondre', () => {
  const { d, planol } = documentAmbMinimapa();
  d.registrar(planol);
  const emesos = [];
  const m = new PortaMarcador(ctxx(d, { bus: { emit: (ev) => emesos.push(ev) } }));
  m.dispose();
  assert.equal(planol.children.includes(m.arrel), false);
  m.arrel.despatxar('click');
  assert.equal(emesos.length, 0);
});

test('7 · la porta a la vora no eixix del marc', () => {
  const { d, planol } = documentAmbMinimapa({ ample: 120, alt: 120 });
  d.registrar(planol);
  const m = new PortaMarcador(ctxx(d, { dades: { nivell: { portaHerois: { x: 47, z: 47 } } } }));
  const x = parseFloat(m.arrel.style.left);
  const y = parseFloat(m.arrel.style.top);
  const mida = parseFloat(m.arrel.style.width);
  assert.ok(Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(mida));
  assert.ok(x >= 3, `left ${x} ha de ser >= 3`);
  assert.ok(y >= 3, `top ${y} ha de ser >= 3`);
  assert.ok(x + mida <= 120, `left+mida ${x + mida} ha de cabre en 120`);
  assert.ok(y + mida <= 120);
  m.dispose();
});

test('8 · el mòdul registra el contracte i no inventa serveis', () => {
  assert.equal(modul.id, 'ui.porta_marcador');
  assert.equal(typeof modul.init, 'function');
  assert.equal(typeof modul.tick, 'function');
  assert.equal(typeof modul.dispose, 'function');
  assert.equal(modul.serveis, undefined, 'no ha de registrar cap servei');
});
