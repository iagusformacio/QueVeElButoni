/**
 * PROVA · la targeta de presentació (R22.1) passa per la cua de CAIXA (R19-30A)
 * ---------------------------------------------------------------------------
 * PROFESSOR, 30/10. Node, sense navegador.
 *
 * Què ha de passar, i és el que ací es comprova:
 *   1. Quan ix un monstre, la targeta **no s'obri al moment**: s'encua. Així dos
 *      senyals del mateix fotograma no es trepitgen i l'orde el decidix la cua.
 *   2. Si la cua obri una targeta de monstre i el dibuix no pot pintar-se, la
 *      cua **es tanca igualment**: el rellotge no es pot quedar clavat amb una
 *      targeta invisible.
 *   3. Les targetes que no són de monstre (V1…V9) no les toca este mòdul.
 *   4. Sense servei `ui.targetes`, la targeta s'intenta mostrar directament i
 *      no peta.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Bus } from '../src/nucli/bus.js';
import { EV, FASE } from '../src/nucli/contracte.js';
import cuaModule from '../src/contingut/ui/targetes_cua.js';
import targetaModule from '../src/contingut/ui/targeta_presentacio_modul.js';

/** Un `document` de joguina: prou perquè els mòduls es munten sense petar. */
function docFals() {
  const el = () => ({
    style: {}, dataset: {}, hidden: true, className: '', innerHTML: '', textContent: '',
    children: [],
    appendChild(c) { this.children.push(c); return c; },
    addEventListener() {}, removeEventListener() {},
    querySelector() { return null; },
    querySelectorAll() { return []; },
    remove() {}, focus() {}, closest() { return null; },
    classList: { add() {}, remove() {}, contains() { return false; } },
  });
  return {
    createElement: el,
    getElementById: () => null,
    head: el(),
    body: el(),
    defaultView: { addEventListener() {}, removeEventListener() {} },
    activeElement: null,
  };
}

function context(ambCua = true) {
  const bus = new Bus();
  const serveis = new Map();
  const mag = new Map();
  const ctx = {
    bus,
    doc: docFals(),
    config: { debug: false },
    log() {},
    estat: { temps: { segons: 0, pausat: false }, nivell: { fase: FASE.JOC, onada: 0 } },
    dades: { equilibri: { atraccio: { bubota: {}, bruixa: {} } } },
    emmagatzematge: {
      getItem: (k) => (mag.has(k) ? mag.get(k) : null),
      setItem: (k, v) => mag.set(k, String(v)),
      removeItem: (k) => mag.delete(k),
    },
    serveis: {
      registrar: (n, o) => { serveis.set(n, o); return o; },
      obtenir: (n) => serveis.get(n) ?? null,
    },
    t: () => null,
  };
  if (ambCua) cuaModule.init(ctx);
  targetaModule.init(ctx);
  return { ctx, cua: serveis.get('ui.targetes') };
}

test('un monstre nou s’encua; no s’obri al moment del senyal', () => {
  const { ctx, cua } = context();
  assert.ok(cua, 'el servei ui.targetes ha d’estar registrat');
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 1, tipus: 'bubota' });
  assert.deepEqual(cua.pendents(), ['monstre:bubota'], 'ha d’esperar en cua');
  assert.equal(cua.estaOberta(), false, 'encara no s’ha obert');
});

test('el mateix monstre dos voltes no s’encua dos voltes', () => {
  const { ctx, cua } = context();
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 1, tipus: 'bubota' });
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 2, tipus: 'bubota' });
  assert.deepEqual(cua.pendents(), ['monstre:bubota']);
});

test('els xiquets i el que no és monstre no encuen res', () => {
  const { ctx, cua } = context();
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 3, tipus: 'xiquet_fantasma' });
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 4, tipus: 'caramels' });
  ctx.bus.emit(EV.ENTITAT_CREADA, {});
  assert.deepEqual(cua.pendents(), []);
});

test('si el dibuix no pot pintar-se, la cua es tanca: el rellotge no es queda clavat', () => {
  const { ctx, cua } = context();
  ctx.bus.emit(EV.ENTITAT_CREADA, { id: 1, tipus: 'bubota' });
  cua.tick(0.016);                     // la cua decidix obrir-la
  assert.equal(cua.estaOberta(), false, 'la cua ha de quedar tancada, no congelada');
  assert.deepEqual(cua.pendents(), []);
});

test('una targeta V1 de la cua no la dibuixa este mòdul', () => {
  const { ctx, cua } = context();
  cua.demanar('V1', {});
  cua.tick(0.016);
  assert.equal(cua.estaOberta(), true, 'la cua la deixa oberta: no és del mòdul de monstres');
  cua.tancar();
});

test('sense ui.targetes la targeta funciona igual i no peta', () => {
  const { ctx } = context(false);
  assert.doesNotThrow(() => ctx.bus.emit(EV.ENTITAT_CREADA, { id: 9, tipus: 'bruixa' }));
});
