/** T5 · Làmines pròpies de Castelló/Vila-real i crèdits amb fonts accessibles. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { crearTextos } from '../src/nucli/textos.js';
import finalUI, { clauFonsFinal } from '../src/contingut/ui/final.js';
import menusUI from '../src/contingut/ui/menus.js';

const dades = (ruta) => JSON.parse(readFileSync(new URL(`../dades/${ruta}`, import.meta.url), 'utf8'));
const textos = dades('textos_va.json');
const bestiari = dades('bestiari.json');
const nivells = [dades('nivells/castello.json'), dades('nivells/vilareal.json')];

class ElementFals {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.style = {};
    this.dataset = {};
    this.handlers = {};
    this.attributes = {};
    this.className = '';
    this.textContent = '';
    const classes = new Set();
    this.classList = {
      add: (...xs) => xs.forEach((x) => classes.add(x)),
      remove: (...xs) => xs.forEach((x) => classes.delete(x)),
      toggle: (x, on) => on ? classes.add(x) : classes.delete(x),
      contains: (x) => classes.has(x),
    };
  }
  appendChild(node) { this.children.push(node); node.parentNode = this; return node; }
  replaceChildren(...nodes) { this.children = nodes; }
  addEventListener(nom, fn) { this.handlers[nom] = fn; }
  setAttribute(nom, valor) { this.attributes[nom] = valor; }
  click() { this.handlers.click?.({ target: this }); }
}

function arbre() {
  const root = new ElementFals('main');
  const ui = new ElementFals('div');
  const doc = {
    createElement: (tag) => new ElementFals(tag),
    getElementById: (id) => id === 'fets-pantalla' ? root : id === 'ui' ? ui : null,
  };
  return { root, doc };
}

function recorrer(node, trobat = []) {
  trobat.push(node);
  for (const fill of node.children ?? []) recorrer(fill, trobat);
  return trobat;
}

function crearServei() {
  const pintors = new Map();
  const mostrades = [];
  return {
    pintors, mostrades,
    _pantalla: 'menu',
    registrarPantalla(nom, pintar) { pintors.set(nom, pintar); },
    mostrar(nom, dades) { mostrades.push({ nom, dades }); },
    tancar() { mostrades.push({ nom: 'tancar' }); },
  };
}

function ferTextos() { return crearTextos(textos, () => 0); }

for (const nivell of nivells) {
  test(`T5 · ${nivell.id}: la victòria usa la làmina declarada i el fitxer existeix`, () => {
    const clau = `pant_${nivell.id}`;
    const recurs = new URL(`../recursos/pantalles/${clau}.webp`, import.meta.url);
    assert.equal(nivell.final?.pantalla, clau);
    assert.equal(clauFonsFinal({ dades: { nivell } }, true), clau);
    assert.equal(clauFonsFinal({ dades: { nivell } }, false), 'pant_derrota');
    const info = statSync(fileURLToPath(recurs));
    assert.ok(info.isFile() && info.size > 10_000, `${clau}.webp ha de ser una làmina real`);
    assert.ok(info.size < 5 * 1024 * 1024, `${clau}.webp no pot superar 5 MB`);
  });
}

test('T5 · el final real pinta les làmines pròpies i ofereix accés als crèdits', () => {
  for (const nivell of nivells) {
    const { root, doc } = arbre();
    const servei = crearServei();
    const ctx = {
      doc,
      dades: { nivell, textos, bestiari },
      estat: { nivell: { id: nivell.id, onada: 3 }, temps: { hora: 21, minut: 15 }, estadistiques: {} },
      t: ferTextos(),
      bus: { emit() {} },
      sales: { totes: () => [] },
      serveis: { obtenir: (nom) => nom === 'ui' ? servei : null },
    };
    const ui = Object.assign(Object.create(finalUI), finalUI);
    ui.init(ctx);
    servei.pintors.get('final')({ resultat: 'victoria', bunyols: 2 });
    assert.equal(root.dataset.pantallaPintada, `pant_${nivell.id}`);
    assert.ok(root.style.backgroundImage.includes(`pant_${nivell.id}.webp`), root.style.backgroundImage);
    const nodes = recorrer(root);
    const botó = nodes.find((el) => el.tagName === 'button' && el.textContent === textos['fi.credit']);
    assert.ok(botó, 'la pantalla de victòria ha de mostrar el botó de crèdits');
    botó.click();
    assert.equal(servei.mostrades.at(-1)?.nom, 'credits');
  }
});

test('T5 · el menú obri crèdits, identifica la cançó i mostra autoria i fonts enllaçades', () => {
  const { root, doc } = arbre();
  const servei = crearServei();
  const ctx = {
    doc,
    dades: { textos, bestiari, nivell: { id: 'micalet' } },
    estat: { flags: {} },
    t: ferTextos(),
    serveis: { obtenir: (nom) => nom === 'ui' ? servei : null },
    iniciarPartida() {},
  };
  const ui = Object.assign(Object.create(menusUI), menusUI);
  ui.init(ctx);

  ui.pintar('menu');
  const botóMenu = recorrer(root).find((el) => el.tagName === 'button' && el.textContent === textos['menu.credits']);
  assert.ok(botóMenu, 'els crèdits han d’estar accessibles des del menú principal');
  botóMenu.click();
  assert.equal(servei.mostrades.at(-1)?.nom, 'credits');

  ui.pintar('credits');
  const nodes = recorrer(root);
  const textVisible = nodes.map((el) => el.textContent).join('\n');
  assert.ok(textVisible.includes('«Que ve el Butoni!»'), 'el crèdit ha d’anomenar la cançó');
  assert.ok(textVisible.includes('Il·lustracions originals: CAIXA'), 'cal atribuir l’art del projecte');
  const enllaços = nodes.filter((el) => el.tagName === 'a');
  assert.ok(enllaços.length > 0, 'les fonts del folklore han de ser consultables des dels crèdits');
  for (const a of enllaços) {
    assert.match(a.href, /^https?:\/\//);
    assert.equal(a.rel, 'noopener noreferrer');
  }
});
