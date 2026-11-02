/**
 * PROVA · el paquet de contingut no té ids repetits i els mòduls nous hi són
 * ---------------------------------------------------------------------------
 * PROFESSOR, 30/10.
 *
 * Per què existix: `contingut/index.js` l'editen QUATRE mans (CAIXA, IAGUS, ELENA i jo) i
 * registrar dos voltes el mateix mòdul no peta: s'init`a` dues voltes, es dibuixa dos
 * voltes i el joc va a mig gas sense que ningú sàpia per què. Node sí que ho pot vore.
 *
 * Comprovacions:
 *   1. `id` present, de text, i **únic** a tot el paquet.
 *   2. Cada mòdul té `init` (una funció) i, si declara `contracte`, és un text.
 *   3. Els mòduls integrats estos dies hi són, un per un.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import contingut from '../src/contingut/index.js';

const moduls = (Array.isArray(contingut) ? contingut : [contingut]).flat().filter(Boolean);

test('tots els mòduls tenen id de text i init', () => {
  for (const m of moduls) {
    assert.equal(typeof m.id, 'string', `mòdul sense id: ${JSON.stringify(Object.keys(m))}`);
    assert.ok(m.id.length > 0, 'id buit');
    assert.equal(typeof m.init, 'function', `${m.id} no té init()`);
  }
});

test('no hi ha cap id repetit al paquet', () => {
  const vists = new Map();
  for (const m of moduls) vists.set(m.id, (vists.get(m.id) ?? 0) + 1);
  const repetits = [...vists].filter(([, n]) => n > 1);
  assert.deepEqual(repetits, [], `ids repetits: ${repetits.map(([id, n]) => `${id} ×${n}`).join(', ')}`);
});

test('el contracte declarat és un text (no un número ni undefined)', () => {
  for (const m of moduls) {
    if (m.contracte === undefined) continue;
    assert.equal(typeof m.contracte, 'string', `${m.id} declara contracte ${JSON.stringify(m.contracte)}`);
  }
});

test('els mòduls integrats estos dies són al paquet, una sola volta', () => {
  const ids = moduls.map((m) => m.id);
  const esperats = [
    'contingut.ui.onada_hud', // R19-4B (IAGUS) — IAGUS fa servir el prefix `contingut.`
                              // i CAIXA `ui.`; és una convenció, no un defecte, però
                              // queda anotat per si algun dia s'unifica
    'ui.onada_cares',      // R19-5C (CAIXA)
    'ui.comptador_sala',   // R21.2  (CAIXA)
    'ui.porta_marcador',   // R19-4C (CAIXA)
    'ui.iaia_reserva',     //        (CAIXA)
    'ui.recerca_hud',      // R19-3C (CAIXA)
  ];
  for (const id of esperats) {
    const n = ids.filter((x) => x === id).length;
    assert.equal(n, 1, `${id} ha d'estar exactament una volta (n'hi ha ${n})`);
  }
});

test('el paquet té almenys 20 mòduls (si baixa, algú ha esborrat una línia de més)', () => {
  assert.ok(moduls.length >= 20, `només ${moduls.length} mòduls`);
});

test('la targeta de presentació (R22.1) s’inicia sense navegador i sense petar', async () => {
  const m = moduls.find((x) => x.id === 'ui.targeta_presentacio');
  assert.ok(m, 'falta ui.targeta_presentacio al paquet');
  const ctx = { config: {}, bus: { on: () => () => {} }, serveis: { registrar: () => {} }, dades: {} };
  const r = await m.init?.(ctx);
  assert.equal(r, null, 'sense `document` ha de tornar null, no una instància a mitges');
  m.dispose?.();
});

test('la cua de targetes (R19-30A) s’inicia, fa tick i es desmunta sense navegador', async () => {
  const { default: cua } = await import('../src/contingut/ui/targetes_cua.js');
  const { Bus } = await import('../src/nucli/bus.js');
  const { FASE } = await import('../src/nucli/contracte.js');
  const d = new Map();
  const ctx = {
    bus: new Bus(),
    config: {},
    estat: { temps: { segons: 0, pausat: false }, nivell: { fase: FASE.JOC, onada: 0 } },
    emmagatzematge: { getItem: (k) => d.get(k) ?? null, setItem: (k, v) => d.set(k, String(v)), removeItem: (k) => d.delete(k) },
    serveis: { registrar: () => {} },
  };
  const api = cua.init(ctx);
  assert.equal(typeof api.demanar, 'function', 'ui.targetes ha de publicar demanar()');
  cua.tick(0.016);
  cua.frame();
  cua.dispose();
});
