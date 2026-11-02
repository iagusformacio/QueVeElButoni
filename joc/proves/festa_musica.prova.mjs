import test from 'node:test';
import assert from 'node:assert/strict';
import { Final } from '../src/jugabilitat/final.js';
import { EV } from '../src/nucli/contracte.js';

function acabarAmbPista(nivell, finalNivell = {}) {
  const esdeveniments = [];
  const t = () => '';
  t.te = () => false;
  const ctx = {
    dades: { nivell: { id: nivell, final: finalNivell }, equilibri: {} },
    estat: { flags: {}, estadistiques: {}, jugador: { possessio: null }, nivell: { fase: 'joc' } },
    bus: { emit: (ev, dades) => esdeveniments.push({ ev, dades }) },
    serveis: { obtenir: () => null },
    entitats: { get: () => null },
    t,
    acabar: () => true,
    log: () => {},
  };
  new Final(ctx)._tancar('victoria', 'prova');
  return esdeveniments.findLast((e) => e.ev === EV.MUSICA)?.dades?.pista;
}

test('la festa MP3 substitueix crema fora del Micalet, però no l’override calma de Morella', () => {
  assert.equal(acabarAmbPista('nivell1'), 'crema');
  assert.equal(acabarAmbPista('peniscola'), 'festa');
  assert.equal(acabarAmbPista('morella', { pista: 'calma' }), 'calma');
  assert.equal(acabarAmbPista('castello', { pista: 'crema' }), 'festa');
});
