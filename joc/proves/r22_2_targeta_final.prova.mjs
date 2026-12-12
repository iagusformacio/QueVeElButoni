import test from 'node:test';
import assert from 'node:assert/strict';
import { EV } from '../src/nucli/contracte.js';
import { Bus } from '../src/nucli/bus.js';
import cuaModule from '../src/contingut/ui/targetes_cua.js';
import targetaModule from '../src/contingut/ui/targeta_presentacio_modul.js';

function elementFals() {
  return {
    style: {}, dataset: {}, hidden: true, className: '', innerHTML: '', textContent: '',
    children: [], classList: { add() {}, remove() {}, contains() { return false; } },
    appendChild(e) { this.children.push(e); return e; },
    addEventListener() {}, removeEventListener() {}, remove() {}, focus() {}, closest() { return null; },
    querySelector() { return null; }, querySelectorAll() { return []; },
  };
}

function partida() {
  const bus = new Bus();
  const serveis = new Map();
  const ctx = {
    bus, doc: { createElement: elementFals, getElementById: () => null, head: elementFals(), body: elementFals(), defaultView: { addEventListener() {}, removeEventListener() {} } },
    config: { debug: false }, log() {},
    estat: { temps: { segons: 0, pausat: false }, nivell: { fase: 'joc', onada: 0 }, flags: {} },
    dades: { equilibri: { atraccio: { bubota: {} } } }, t: () => '',
    serveis: { registrar(n, v) { serveis.set(n, v); return v; }, obtenir(n) { return serveis.get(n) ?? null; } },
  };
  cuaModule.init(ctx);
  targetaModule.init(ctx);
  return { ctx, cua: serveis.get('ui.targetes'), targeta: targetaModule.api };
}

test('JOC_FI amaga una targeta oberta i buida les targetes pendents', () => {
  const { ctx, cua, targeta } = partida();
  // Simula la capa ja oberta: el document fals no implementa el parser HTML.
  targeta._oberta = { tipus: 'bubota' };
  targeta.capa.hidden = false;
  assert.equal(targeta.estat().oberta, true, 'la capa visual s’ha d’haver obert');
  cua.demanar('V1', {}); // pot quedar pendent entre demanar i el tick següent

  ctx.estat.nivell.fase = 'victoria';
  ctx.bus.emit(EV.JOC_FI, { resultat: 'victoria' });

  assert.equal(targeta.estat().oberta, false, 'la capa de presentació s’ha d’amagar en acabar');
  assert.equal(cua.estaOberta(), false, 'la cua també s’ha de tancar');
  assert.deepEqual(cua.pendents(), [], 'no han de quedar targetes per a obrir damunt del resultat');
});
