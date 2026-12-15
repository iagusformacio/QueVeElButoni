/** T2 · contracte curt del simulador formal (les llavors llargues viuen a mesures/). */
import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PERFILS, coberturaNivells, executarMesura, simularPartida,
} from '../eines/simula_equilibri.mjs';

test('T2 · cobertura explícita: Micalet, Morella, Peníscola, Castelló i Vila-real són simulables', () => {
  const cobertura = coberturaNivells();
  assert.deepEqual(cobertura.simulables, ['micalet', 'morella', 'peniscola', 'castello', 'vilareal']);
  assert.deepEqual(cobertura.noSimulables, []);
  assert.ok(PERFILS.some((p) => p.id === 'taller_pirotecnia' && p.pirotecnia === true));
  const b16 = PERFILS.find((p) => p.id === 'taller_pirotecnia');
  assert.deepEqual(b16.nivells, ['castello', 'vilareal']);
  assert.deepEqual(b16.recerca, ['taller']);
});

test('T2 · una llavor, perfil i límit idèntics donen el mateix resum Node', async () => {
  const entrada = { id: 'morella', llavor: 17, perfil: PERFILS[0], maxSegons: 120 };
  const a = await simularPartida(entrada);
  const b = await simularPartida(entrada);
  assert.deepEqual(a, b);
  assert.equal(a.resultat, 'cap', '120 s només és un límit curt de prova, no una derrota');
  assert.equal(a.motiu, 'temps_maxim');
});

test('T2 · B16: la mateixa llavor dona el mateix resum (taller + pirotècnia real)', async () => {
  const perfil = PERFILS.find((p) => p.id === 'taller_pirotecnia');
  const entrada = { id: 'castello', llavor: 1, perfil, maxSegons: 120 };
  const a = await simularPartida(entrada);
  const b = await simularPartida(entrada);
  assert.deepEqual(a, b);
  assert.equal(a.nivell, 'castello');
  assert.equal(a.perfil, 'taller_pirotecnia');
});

test('T2 · l’API de mesura empaqueta llavors, resum per perfil/nivell i comprovació curta', async () => {
  const mesura = await executarMesura({
    partides: 2,
    maxSegons: 1,
    nivells: ['morella'],
    perfils: [PERFILS[0]],
    verificarDeterminisme: true,
  });
  assert.equal(mesura.esquema, 'que-ve-el-butoni/equilibri-v1');
  assert.equal(mesura.motor.navegador, false);
  assert.equal(mesura.motor.llavors, '1..2');
  assert.equal(mesura.resumPerPerfil['morella/cau_forn'].partides, 2);
  assert.equal(mesura.resumPerNivell.morella.partides, 2);
  assert.equal(mesura.determinisme.correcte, true);
  assert.equal(mesura.registres.length, 2);
  assert.deepEqual(mesura.cobertura.noSimulables, []);
});
