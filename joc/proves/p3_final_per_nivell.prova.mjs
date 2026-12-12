import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearTextos } from '../src/nucli/textos.js';
import finalUI from '../src/contingut/ui/final.js';

const textos = JSON.parse(readFileSync(new URL('../dades/textos_va.json', import.meta.url), 'utf8'));

class ElementFals {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.handlers = {};
    this.classList = {
      add() {},
      toggle() {},
    };
  }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  addEventListener(nom, fn) { this.handlers[nom] = fn; }
  setAttribute() {}
  replaceChildren(...nodes) { this.children = nodes; }
}

function pintarFinal(id, resultat) {
  const arrel = new ElementFals('main');
  const doc = {
    createElement: (tag) => new ElementFals(tag),
    getElementById: (idElement) => idElement === 'fets-pantalla' ? arrel : null,
  };
  let pintar;
  const ctx = {
    doc,
    dades: { nivell: { id } },
    estat: { estadistiques: {}, temps: { hora: 21, minut: 0 }, nivell: { id, onada: 0 } },
    t: crearTextos(textos, () => 0),
    bus: { emit() {} },
    serveis: {
      obtenir: () => ({
        registrarPantalla(_nom, callback) { pintar = callback; },
        mostrar() {},
      }),
    },
    sales: { totes: () => [] },
  };
  const ui = Object.create(finalUI);
  ui.init(ctx);
  pintar({ resultat, bunyols: 2 });

  const nodes = [];
  const visitar = (node) => {
    nodes.push(node);
    for (const fill of node.children ?? []) visitar(fill);
  };
  visitar(arrel);
  return nodes.filter((node) => ['h1', 'h2'].includes(node.tagName)).map((node) => node.textContent);
}

test('P3: la pantalla final renderitza els textos de victòria del nivell', () => {
  assert.deepEqual(pintarFinal('morella', 'victoria'), [
    textos['nivell.morella.victoria.titol'],
    textos['nivell.morella.victoria'],
  ]);
});

test('P3: la pantalla final renderitza els textos de derrota del nivell', () => {
  assert.deepEqual(pintarFinal('morella', 'derrota'), [
    textos['nivell.morella.derrota.titol'],
    textos['nivell.morella.derrota'],
  ]);
});
