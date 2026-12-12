/**
 * B11 · La pantalla del mapa de La Terreta — proves.
 * ---------------------------------------------------------------------------
 * `node --test proves/b11_mapa_terreta.prova.mjs`
 *
 * Dues meitats ben separades:
 *   1. **Les dades** (`nodesMapa`, `potEntrar`, `pobleActual`, `progresNormalitzat`):
 *      qui està obert, qui està guanyat, qui encara no es veu. Sense DOM.
 *   2. **La pantalla** (`pintar`, `triar`, `tancar`): amb un DOM de mentida que
 *      apunta els botons i pot fer-los clicar, com vam fer a B12.
 *
 * I la regla de casa: res inventat. Un poble bloquejat no s'obri mai pel seu
 * compte i el que diu la campanya és el que ix a la pantalla.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import modul, {
  POBLES, ESTAT_POBLE, VERSIO_MAPA_TERRETA, COSTA,
  nodesMapa, potEntrar, pobleActual, progresNormalitzat,
} from '../src/contingut/ui/mapa_terreta.js';
import { EV, FASE } from '../src/nucli/contracte.js';

/* ───────────────────────── DOM de mentida ───────────────────────── */

class FalsNode {
  constructor(tag) {
    this.tagName = tag;
    this.children = [];
    this.parent = null;
    this.attributes = {};
    this.style = {};
    this.dataset = {};
    this._classes = new Set();
    this._text = '';
    this._escoltes = {};
    this.disabled = false;
  }

  get className() { return [...this._classes].join(' '); }
  set className(v) {
    this._classes = new Set(String(v).split(/\s+/).filter(Boolean));
  }

  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'class') this.className = v; // al navegador també canvia les classes
  }
  getAttribute(k) { return Object.prototype.hasOwnProperty.call(this.attributes, k) ? this.attributes[k] : null; }
  removeAttribute(k) { delete this.attributes[k]; }
  appendChild(c) { if (c.parent) c.parent.children = c.parent.children.filter((x) => x !== c); c.parent = this; this.children.push(c); return c; }
  removeChild(c) { this.children = this.children.filter((x) => x !== c); if (c) c.parent = null; return c; }
  addEventListener(tipus, fn) { (this._escoltes[tipus] ??= []).push(fn); }
  clicar() { for (const fn of this._escoltes.click ?? []) fn({ type: 'click' }); }
  get textContent() { return this._text; }
  set textContent(v) { this._text = String(v); }
  conté(classe) { return this._classes.has(classe); }
  /** Cerca per classe, com faria querySelectorAll('.x'). */
  tots(classe, out = []) {
    if (this.conté(classe)) out.push(this);
    for (const c of this.children) c.tots?.(classe, out);
    return out;
  }
}

class FalsDocument {
  constructor() {
    this._perId = new Map();
    const ui = new FalsNode('div');
    const pantalles = new FalsNode('div');
    pantalles.setAttribute('id', 'fets-pantalla');
    this._perId.set('ui', ui);
    this._perId.set('fets-pantalla', pantalles);
  }
  createElement(tag) { return new FalsNode(tag); }
  createElementNS(_ns, tag) { const n = new FalsNode(tag); n.ns = _ns; return n; }
  getElementById(id) { return this._perId.get(id) ?? null; }
}

/** Context mínim: el que el mòdul mira de debò. */
function context({ opcions = {}, dades = {}, pantalla = 'mapa', fase = FASE.MENU } = {}) {
  const doc = new FalsDocument();
  const cridats = [];
  const events = [];
  // Les dos funcions són fletxes, com les de `contingut/index.js`: el mòdul les
  // agafa soltes (`const registrar = this.servei.registrarPantalla`), així que
  // no poden dependre de `this`.
  const registrades = new Map();
  const servei = {
    _pantalla: pantalla,
    registrades,
    registrarPantalla: (nom, fn) => { registrades.set(nom, fn); },
    tancar: () => { cridats.push('tancar'); servei._pantalla = null; },
  };
  const ctx = {
    doc,
    dades,
    estat: { flags: {}, nivell: { fase } },
    bus: { emit: (ev, dades) => events.push([ev, dades]) },
    t: (clau) => clau,
    serveis: { obtenir: (nom) => (nom === 'ui' ? servei : null) },
  };
  const m = Object.create(modul);
  m.init(ctx, { enTriar: (id) => cridats.push(`triar:${id}`), ...opcions });
  return { ctx, m, doc, servei, cridats, events, pantalles: doc.getElementById('fets-pantalla') };
}

const estatDe = (nodes, id) => nodes.find((n) => n.id === id)?.estat;

/* ───────────────────────── 1 · les dades ───────────────────────── */

test('B11 · el mòdul diu qui és i a quina versió del contracte parla', () => {
  assert.equal(modul.id, 'ui.mapa_terreta');
  assert.equal(VERSIO_MAPA_TERRETA, '1.1.0');
  assert.equal(modul.contracte, '1.1.0');
  assert.equal(POBLES.length, 5, 'quatre pobles i un d’ocult');
  assert.equal(POBLES.filter((p) => p.ocult).length, 1);
});

test('B11 · partida nova: Morella oberta, la resta tancada i el «?» amagat', () => {
  const nodes = nodesMapa({ progres: null });
  assert.equal(nodes.length, 5);
  assert.equal(estatDe(nodes, 'morella'), ESTAT_POBLE.OBERT);
  for (const id of ['peniscola', 'castello', 'vilareal']) {
    assert.equal(estatDe(nodes, id), ESTAT_POBLE.BLOQUEJAT, `${id} no pot estar obert al principi`);
  }
  assert.equal(estatDe(nodes, 'barraca'), ESTAT_POBLE.OCULT);
  assert.equal(nodes.find((n) => n.id === 'barraca').nom, '?', 'el poble ocult no ensenya el nom');
  assert.equal(pobleActual(nodes).id, 'morella');
});

test('B11 · l’índex real de campanya conserva punts separats i subtítols al mapa', () => {
  // `dades/nivells/index.json` descriu la progressió, no la làmina. No pot
  // fer que quatre botons caiguen tots a 50 %, 50 % i el bloquejat tape Morella.
  const index = [
    { id: 'morella', nom: 'Morella · el Sexenni', ordre: 0 },
    { id: 'peniscola', nom: "Peníscola · l'Ermitana", ordre: 1 },
    { id: 'castello', nom: 'Castelló · la Magdalena', ordre: 2 },
    { id: 'vilareal', nom: 'Vila-real · nit de Reis', ordre: 3 },
  ];
  const nodes = nodesMapa({ pobles: index, progres: null });
  assert.equal(nodes.find((n) => n.id === 'morella').nom, 'Morella');
  assert.equal(nodes.find((n) => n.id === 'morella').subtitol, 'el Sexenni');
  assert.deepEqual(
    nodes.map(({ x, y }) => [x, y]),
    POBLES.slice(0, 4).map(({ x, y }) => [x, y]),
    'cada poble del catàleg ha de conservar la seua posició pintada',
  );
  assert.equal(new Set(nodes.map((n) => `${n.x},${n.y}`)).size, 4, 'els punts no se solapen');
});

test('B11 · guanyar Morella obri Peníscola i només Peníscola', () => {
  const nodes = nodesMapa({ progres: { guanyats: ['morella'] } });
  assert.equal(estatDe(nodes, 'morella'), ESTAT_POBLE.GUANYAT);
  assert.equal(estatDe(nodes, 'peniscola'), ESTAT_POBLE.OBERT);
  assert.equal(estatDe(nodes, 'castello'), ESTAT_POBLE.BLOQUEJAT);
  assert.equal(pobleActual(nodes).id, 'peniscola');
  assert.equal(potEntrar(nodes.find((n) => n.id === 'morella')), true, 'un poble guanyat es pot tornar a jugar');
});

test('B11 · l’avanç es pot donar en tres formats distints i diu el mateix', () => {
  const a = nodesMapa({ progres: { guanyats: ['morella'] } });
  const b = nodesMapa({ progres: { nivells: [{ id: 'morella' }] } });
  const c = nodesMapa({ progres: ['morella'] });
  const resum = (nodes) => nodes.map((n) => `${n.id}:${n.estat}`).join(',');
  assert.equal(resum(a), resum(b));
  assert.equal(resum(a), resum(c));
  const buit = progresNormalitzat(null);
  assert.equal(buit.guanyats.size, 0);
  assert.equal(buit.reclutats.size, 0);
  assert.equal(progresNormalitzat({ guanyats: 'morella' }).guanyats.has('morella'), true, 'un sol id també val');
  assert.equal(progresNormalitzat({ escombraries: 3 }).guanyats.size, 0, 'dades roïnes no peten');
});

test('G01 · les estreles accepten 1–3 i només es mostren en pobles superats', () => {
  const nodes = nodesMapa({ progres: {
    guanyats: ['morella'], estrelles: { morella: 3, peniscola: 2, castello: 4, inventat: 1 },
  } });
  assert.equal(nodes.find((n) => n.id === 'morella').estrelles, 3);
  assert.equal(nodes.find((n) => n.id === 'peniscola').estrelles, 0, 'un poble bloquejat no mostra estreles');
  assert.equal(nodes.find((n) => n.id === 'castello').estrelles, 0, 'una marca invàlida es descarta');
});

test('B11 · un desbloqueig exprés obri el poble sense haver guanyat l’anterior', () => {
  const nodes = nodesMapa({ progres: { guanyats: [], desbloquejats: ['castello'] } });
  assert.equal(estatDe(nodes, 'castello'), ESTAT_POBLE.OBERT);
  assert.equal(estatDe(nodes, 'peniscola'), ESTAT_POBLE.BLOQUEJAT);
});

test('B11 · el poble ocult no ix del «?» fins que la campanya el descobrix', () => {
  const tancat = nodesMapa({ progres: { guanyats: ['morella'] } });
  assert.equal(estatDe(tancat, 'barraca'), ESTAT_POBLE.OCULT);
  const obert = nodesMapa({ progres: { guanyats: ['morella', 'peniscola', 'castello', 'vilareal'] } });
  const barraca = obert.find((n) => n.id === 'barraca');
  assert.notEqual(barraca.estat, ESTAT_POBLE.OCULT, 'amb els quatre guanyats el cinquè ja no pot estar amagat');
  assert.equal(potEntrar(barraca), true);
});

test('B11 · potEntrar i pobleActual no s’inventen portes', () => {
  assert.equal(potEntrar(null), false);
  assert.equal(potEntrar({ estat: ESTAT_POBLE.BLOQUEJAT }), false);
  assert.equal(potEntrar({ estat: ESTAT_POBLE.OCULT }), false);
  assert.equal(potEntrar({ estat: ESTAT_POBLE.OBERT }), true);
  assert.equal(pobleActual([]), null);
  assert.equal(pobleActual([{ id: 'x', estat: ESTAT_POBLE.OBERT }]).id, 'x');
});

test('B11 · tots els pobles tenen coordenades dins la costa provisional', () => {
  for (const p of POBLES) {
    assert.ok(p.x >= 0 && p.x <= 100, `${p.id} x`);
    assert.ok(p.y >= 0 && p.y <= 100, `${p.id} y`);
    assert.ok(p.nom);
  }
  assert.ok(COSTA.cami.startsWith('M 0 360'), 'la costa ha d’arrancar en cantonada ferma');
  assert.ok(COSTA.mar.length > 100);
});

/* ───────────────────────── 2 · la pantalla ───────────────────────── */

test('B11 · pintar fa una pantalla amb cinc botons i el seu estat', () => {
  const { m, pantalles } = context({ dades: {} });
  m.pintar();
  const botons = pantalles.tots('fets-mapa-poble');
  assert.equal(botons.length, 5);
  const morella = botons.find((b) => b.dataset.nivell === 'morella');
  assert.equal(morella.getAttribute('aria-label'), 'Morella · el Sexenni');
  assert.equal(morella.style.left, `${POBLES[0].x}%`);
  assert.equal(morella.style.top, `${POBLES[0].y}%`);
  const peniscola = botons.find((b) => b.dataset.nivell === 'peniscola');
  assert.equal(peniscola.disabled, true);
  assert.equal(peniscola.getAttribute('aria-disabled'), 'true');
  assert.match(peniscola.getAttribute('aria-label'), /Encara no hi pots anar/);
  assert.ok(pantalles.tots('fets-mapa-costa').length === 1, 'hi ha d’haver un sol fons');
  assert.equal(m.estat().muntat, true);
});

test('B11 · clicar un poble obert entra; clicar un de tancat no fa res', () => {
  const { m, pantalles, cridats, ctx } = context();
  m.pintar();
  const botons = () => pantalles.tots('fets-mapa-poble');
  botons().find((b) => b.dataset.nivell === 'peniscola').clicar();
  assert.deepEqual(cridats, [], 'un poble tancat no pot disparar res');
  assert.equal(m.triar('peniscola').ok, false);
  assert.equal(m.triar('peniscola').motiu, ESTAT_POBLE.BLOQUEJAT);
  botons().find((b) => b.dataset.nivell === 'morella').clicar();
  assert.deepEqual(cridats, ['triar:morella']);
  assert.equal(ctx.estat.flags['campanya.triada'], 'morella');
  assert.equal(m.estat().visible, false, 'en triar, la pantalla es lleva del mig');
});

test('B11 · el botó Tornar crida el servei i no tria cap poble', () => {
  const { m, pantalles, cridats, servei } = context({ pantalla: 'mapa' });
  m.pintar();
  pantalles.tots('fets-mapa-tornar')[0].clicar();
  assert.deepEqual(cridats, ['tancar']);
  assert.equal(servei._pantalla, null);
  assert.equal(m.estat().triat, null);
});

test('B11 · el mòdul es registra com a pantalla «mapa» del contingut', () => {
  const { servei, pantalles, m } = context();
  assert.equal(typeof servei.registrades.get('mapa'), 'function');
  servei.registrades.get('mapa')({});
  assert.equal(m.estat().muntat, true);
  assert.equal(pantalles.tots('fets-mapa').length, 1);
});

test('B11 · pintar dos voltes no apila dues pantalles', () => {
  const { m, pantalles } = context();
  m.pintar();
  m.pintar();
  assert.equal(pantalles.tots('fets-mapa').length, 1, 'ha de quedar una sola pantalla al DOM');
  assert.equal(pantalles.children.length, 1);
});

test('B11 · un enTriar que explota no trenca el mapa', () => {
  const { m, pantalles } = context({ opcions: { enTriar: () => { throw new Error('booom'); } } });
  m.pintar();
  pantalles.tots('fets-mapa-poble').find((b) => b.dataset.nivell === 'morella').clicar();
  assert.equal(m.estat().triat, 'morella', 'la tria es guarda encara que el que escolta falle');
});

test('B11 · sense DOM el mòdul no peta i ho diu', () => {
  const m = Object.create(modul);
  m.init({ serveis: { obtenir: () => null }, estat: { flags: {} }, t: () => 'x' });
  assert.equal(m.estat().muntat, false);
  assert.equal(m.pintar().estat().muntat, false);
  assert.equal(m.triar('morella').ok, false);
  assert.equal(m.tancar().estat().visible, false);
});

test('B11 · si el joc no té els textos, ixen igualment en valencià', () => {
  const { m, pantalles } = context();
  m.pintar();
  const titol = pantalles.tots('fets-mapa-cap')[0].children[0].textContent;
  assert.equal(titol, 'La Terreta', 'no pot eixir cap clau en brut');
  const peu = pantalles.tots('fets-mapa-peu')[0].textContent;
  assert.equal(peu, 'Tria un poble per a començar');
});

test('G01 · el mapa mostra segells d’estreles i els descriu per accessibilitat', () => {
  const { m, pantalles, ctx } = context({ dades: { progres: {
    guanyats: ['morella'], estrelles: { morella: 2 },
  } } });
  m.pintar(ctx.dades);
  const boto = pantalles.tots('fets-mapa-poble').find((b) => b.dataset.nivell === 'morella');
  const segell = boto.children.find((n) => n.conté?.('fets-mapa-estrelles'));
  assert.equal(segell?.textContent, '★★☆');
  assert.equal(segell.getAttribute('aria-hidden'), 'true');
  assert.equal(boto.getAttribute('aria-label'), 'Morella · el Sexenni · Ja el tens · 2 de 3 estreles');
});

test('B11 · el poble que toca ara va marcat i el guanyat duu el segell', () => {
  const { m, pantalles, ctx } = context({ dades: { progres: { guanyats: ['morella'] } } });
  m.pintar(ctx.dades); // així ho fa el servei: `mostrar('mapa', dades)`

  const botons = pantalles.tots('fets-mapa-poble');
  const morella = botons.find((b) => b.dataset.nivell === 'morella');
  const peniscola = botons.find((b) => b.dataset.nivell === 'peniscola');
  assert.ok(morella.conté('fets-mapa-poble--guanyat'));
  assert.ok(peniscola.conté('fets-mapa-poble--obert'));
  assert.ok(peniscola.conté('ara'), 'el poble que toca ara ha de brillar');
  assert.equal(peniscola.disabled, false);
  assert.equal(ctx.estat.flags['campanya.triada'], undefined);
});

test('B11 · el poble amagat, una volta obert, diu «Algú t’espera» sense dir el nom', () => {
  const { m, pantalles, ctx } = context({ dades: { progres: { guanyats: ['morella', 'peniscola', 'castello', 'vilareal'] } } });
  m.pintar(ctx.dades);
  const boto = pantalles.tots('fets-mapa-poble').find((b) => b.dataset.nivell === 'barraca');
  assert.equal(boto.disabled, false, 'el cinquè ja s’ha obert');
  const nom = pantalles.tots('fets-mapa-poble__nom').find((n) => n.parent === boto);
  const sub = pantalles.tots('fets-mapa-poble__sub').find((n) => n.parent === boto);
  assert.equal(nom.textContent, '?', 'el nom encara no es pot dir');
  assert.equal(sub.textContent, 'Algú t’espera');
});

test('B11 · destruir lleva la pantalla i buida l’estat', () => {
  const { m, pantalles } = context();
  m.pintar();
  m.destruir();
  assert.equal(pantalles.tots('fets-mapa').length, 0);
  assert.deepEqual(m.estat().nodes, []);
  assert.equal(m.estat().muntat, false);
});

test('B11 · només es pot triar un poble que existix de veritat', () => {
  const { m, cridats } = context();
  m.pintar();
  assert.equal(m.triar('atlantis').ok, false);
  assert.equal(m.triar('atlantis').motiu, 'desconegut');
  assert.deepEqual(cridats, []);
});

test('B11 · tornar al mapa després de victòria o derrota demana la pista mapa', () => {
  for (const fase of [FASE.VICTORIA, FASE.DERROTA]) {
    const { m, events } = context({ fase });
    m.pintar();
    assert.deepEqual(events, [[EV.MUSICA, { pista: 'mapa' }]]);
  }
  const menu = context({ fase: FASE.MENU });
  menu.m.pintar();
  assert.deepEqual(menu.events, [], 'el mapa inicial no és el retorn entre nivells');
});
