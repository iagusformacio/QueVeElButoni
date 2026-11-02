import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EV } from '../src/nucli/contracte.js';
import { crearTextos } from '../src/nucli/textos.js';
import b14Peniscola from '../src/contingut/ui/b14_peniscola.js';

const textos = JSON.parse(readFileSync(new URL('../dades/textos_va.json', import.meta.url), 'utf8'));

class ElementFals {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.style = {};
    this.attributes = {};
    this.handlers = {};
    this.textContent = '';
    this.innerHTML = '';
  }
  appendChild(node) { node.parentNode = this; this.children.push(node); return node; }
  setAttribute(clau, valor) { this.attributes[clau] = String(valor); }
  addEventListener(nom, fn) { this.handlers[nom] = fn; }
  remove() {
    this.removed = true;
    const germans = this.parentNode?.children;
    if (germans) this.parentNode.children = germans.filter((x) => x !== this);
  }
}

test('Peníscola té i mostra el títol propi de victòria en la capa B14 visible', () => {
  assert.equal(textos['nivell.peniscola.victoria.titol'], 'El Papa Luna torna al tron!');
  assert.ok(textos['nivell.peniscola.victoria'], 'ha de conservar també el cos de victòria propi');

  // B14 dibuixa un diàleg propi per damunt de la pantalla final genèrica;
  // comprovem el DOM que veu la persona, no només que la clau existisca al JSON.
  const documentFals = { body: new ElementFals('body'), createElement: (tag) => new ElementFals(tag) };
  const esdeveniments = new Map();
  const serveis = new Map();
  const ctx = {
    dades: { nivell: { id: 'peniscola' } },
    estat: { flags: {} },
    t: crearTextos(textos),
    bus: {
      on(nom, fn) {
        if (!esdeveniments.has(nom)) esdeveniments.set(nom, []);
        esdeveniments.get(nom).push(fn);
        return () => {};
      },
      emit(nom, dades) { for (const fn of esdeveniments.get(nom) ?? []) fn(dades); },
    },
    serveis: {
      obtenir: (nom) => serveis.get(nom) ?? null,
      registrar: (nom, valor) => serveis.set(nom, valor),
    },
  };
  const anterior = globalThis.document;
  globalThis.document = documentFals;
  try {
    const ui = Object.create(b14Peniscola);
    ui.init(ctx);
    ctx.bus.emit(EV.JOC_FI, { resultat: 'victoria', estrelles: 2 });

    const dialeg = documentFals.body.children[0]?.children[0];
    assert.equal(dialeg?.children[0]?.textContent, textos['nivell.peniscola.victoria.titol']);
    assert.equal(dialeg?.children[2]?.textContent, textos['nivell.peniscola.victoria']);
  } finally {
    if (anterior === undefined) delete globalThis.document;
    else globalThis.document = anterior;
  }
});
