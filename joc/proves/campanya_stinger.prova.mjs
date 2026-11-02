import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { nouContext } from './arnes.mjs';
import { Campanya } from '../src/jugabilitat/campanya.js';
import { connectarCampanya } from '../src/jugabilitat/campanya_connexio.js';
import { Recerca } from '../src/jugabilitat/recerca.js';
import { EV } from '../src/nucli/contracte.js';

const index = JSON.parse(readFileSync(new URL('../dades/nivells/index.json', import.meta.url), 'utf8'));
function magatzem() {
  const dades = new Map();
  return { getItem: (k) => dades.get(k) ?? null, setItem: (k, v) => dades.set(k, v) };
}
function connexio(id, magatzemProgres) {
  const ctx = nouContext();
  ctx.estat.nivell.id = id;
  ctx.dades.nivell.id = id;
  ctx.serveis.registrar('joc.recerca', new Recerca(ctx));
  const campanya = new Campanya(index, { magatzem: magatzemProgres });
  const servei = connectarCampanya(ctx, campanya, id);
  return { ctx, campanya, ...servei };
}

test('la victòria fa sonar el stinger una vegada quan obri un nivell nou', () => {
  const a = connexio('morella', magatzem());
  const sons = [];
  a.ctx.bus.on(EV.SO, (d) => sons.push(d?.nom));
  a.ctx.iniciarPartida();
  a.ctx.acabar('victoria');
  assert.equal(a.campanya.disponible('peniscola'), true);
  assert.deepEqual(sons, ['desbloqueig']);
  a.desconnectar();
});

test('reclutar només sona quan la condició desbloqueja un poble', () => {
  const s = magatzem();
  const inicial = new Campanya(index, { magatzem: s });
  inicial.guanyar('morella');
  inicial.guanyar('peniscola');
  inicial.guanyar('castello');
  const a = connexio('castello', s);
  const sons = [];
  a.ctx.bus.on(EV.SO, (d) => sons.push(d?.nom));
  assert.equal(a.api.reclutar('tombatossals'), true);
  assert.equal(a.campanya.disponible('vilareal'), true);
  assert.deepEqual(sons, ['desbloqueig']);
  a.api.reclutar('tombatossals');
  assert.deepEqual(sons, ['desbloqueig'], 'un reclutament repetit no repeteix el stinger');
  a.desconnectar();
});
