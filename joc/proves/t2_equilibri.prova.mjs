/** T2 · contracte curt del simulador formal (les 200 llavors viuen a mesures/). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERFILS, coberturaNivells, executarMesura, simularPartida,
} from '../eines/simula_equilibri.mjs';

test('T2 · cobertura explícita: Morella i Peníscola es mesuren; B16 queda declarat pendent', () => {
  const cobertura = coberturaNivells();
  assert.deepEqual(cobertura.simulables, ['morella', 'peniscola']);
  assert.deepEqual(cobertura.noSimulables.map(({ id }) => id), ['castello', 'vilareal']);
  assert.ok(cobertura.noSimulables.every(({ motiu }) => motiu.includes('finalitzable()')));
});

test('T2 · una llavor, perfil i límit idèntics donen el mateix resum Node', async () => {
  const entrada = { id: 'morella', llavor: 17, perfil: PERFILS[0], maxSegons: 120 };
  const a = await simularPartida(entrada);
  const b = await simularPartida(entrada);
  assert.deepEqual(a, b);
  assert.equal(a.resultat, 'cap', '120 s només és un límit curt de prova, no una derrota');
  assert.equal(a.motiu, 'temps_maxim');
});

test('T2 · la taula conserva victòries, caramels sobrants i durada per perfil', async () => {
  const mesura = await executarMesura({
    partides: 1,
    maxSegons: 120,
    nivells: ['morella'],
    perfils: [PERFILS[1]],
    verificarDeterminisme: false,
  });
  const resum = mesura.resumPerPerfil['morella/reserva_i_ordre'];
  assert.equal(resum.partides, 1);
  assert.equal(resum.senseFiAlLimit, 1);
  assert.equal(typeof resum.caramelsSobrantsMitjans, 'number');
  assert.equal(resum.duradaMitjanaSimuladaS, 120);
  assert.equal(mesura.motor.navegador, false);
});

test('T2 · Castelló i Vila-real es mesuren desbloquejats amb el gegant requerit', async () => {
  for (const id of ['castello', 'vilareal']) {
    const r = await simularPartida({ id, llavor: 1, perfil: PERFILS[0], maxSegons: 1 });
    assert.equal(r.nivell, id);
    assert.equal(r.resultat, 'cap');
  }
});
