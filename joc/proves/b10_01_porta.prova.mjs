/**
 * B10-01 · La porta del mapa (proves)
 *
 *   node --test proves/b10_01_porta.prova.mjs
 *
 * Què fixa:
 *   1. No s'arranca un nivell si no hi ha dades de veres (Peníscola encara no en té).
 *   2. No s'arranca un nivell bloquejat, ni tan sols si les dades hi són.
 *   3. Quan tot està, la URL és exactament la que el joc ja entén (`?nivell=&jugar`).
 *   4. La porta és opt-in: sense `connectarPorta` el mapa es comporta igual.
 *   5. Cap id pot escapar de `dades/`.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  MOTIU, idValid, resoldreInici, entradaIndex, fitxerDe, comprovarDades, connectarPorta,
} from '../src/contingut/ui/mapa_porta.js';

const json = (f) => JSON.parse(readFileSync(new URL('../dades/' + f, import.meta.url), 'utf8'));
const index = json('nivells/index.json');

/** Un `fetch` de mentida: només existixen els fitxers que li diem. */
const fet = (existents) => async (url) => {
  const net = url.replace(/^\.\/dades\//, '');
  if (net === 'nivells/index.json') return structuredClone(index);
  if (existents.includes(net)) return { id: net.replace(/^nivells\//, '').replace(/\.json$/, '') };
  throw new Error('404');
};

test('id: només lletres, números i guió baix', () => {
  assert.equal(idValid('morella'), true);
  assert.equal(idValid('../nucli/index'), false);
  assert.equal(idValid('Morella'), false);
  assert.equal(idValid(''), false);
  assert.equal(idValid(null), false);
});

test('la porta no ix de dades/: el fitxer ha de ser exactament nivells/<id>.json', () => {
  assert.equal(fitxerDe(index, 'morella'), 'nivells/morella.json');
  assert.equal(fitxerDe({ nivells: [{ id: 'morella', fitxer: '../../etc/passwd' }] }, 'morella'), null);
  assert.equal(fitxerDe({ nivells: [{ id: 'morella', fitxer: 'nivells/altre.json' }] }, 'morella'), null);
  assert.equal(fitxerDe({ nivells: [] }, 'morella'), null);
  assert.equal(fitxerDe(null, 'morella'), null);
  assert.equal(entradaIndex(index, 'peniscola')?.nom.includes('Peníscola'), true);
});

test('resoldreInici: bloquejat no arranca encara que tinga dades', () => {
  assert.deepEqual(resoldreInici({ id: 'peniscola', obert: false, teDades: true }),
    { ok: false, motiu: MOTIU.BLOQUEJAT });
  assert.deepEqual(resoldreInici({ id: 'morella', obert: true, disponible: false, teDades: true }),
    { ok: false, motiu: MOTIU.BLOQUEJAT }, 'la campanya pot bloquejar un poble obert al mapa');
});

test('resoldreInici: obert però sense dades no arranca', () => {
  assert.deepEqual(resoldreInici({ id: 'morella', obert: true, teDades: false }),
    { ok: false, motiu: MOTIU.SENSE_DADES });
});

test('resoldreInici: obert, disponible i amb dades → la URL que el joc ja entén', () => {
  assert.deepEqual(resoldreInici({ id: 'morella', obert: true, teDades: true }),
    { ok: true, motiu: MOTIU.OK, url: './index.html?nivell=morella&jugar' });
  assert.equal(resoldreInici({ id: 'morella', obert: true, disponible: true, teDades: true, ruta: './joc/?a=1' }).url,
    './joc/?a=1&nivell=morella&jugar');
});

test('només Morella té fitxer de nivell; els altres tres no s\'inventen', async () => {
  const r = await comprovarDades({ id: 'morella', fetchJson: fet(['nivells/morella.json']) });
  assert.equal(r.teDades, true);
  for (const id of ['peniscola', 'castello', 'vilareal']) {
    const x = await comprovarDades({ id, fetchJson: fet(['nivells/morella.json']) });
    assert.equal(x.teDades, false, `${id} no pot tindre dades encara`);
    assert.equal(x.motiu, MOTIU.SENSE_DADES);
  }
});

test('un fitxer que diu ser un altre nivell no compta', async () => {
  const trampos = async (url) => {
    if (url.endsWith('index.json')) return structuredClone(index);
    return { id: 'un_altre' };
  };
  const r = await comprovarDades({ id: 'morella', fetchJson: trampos });
  assert.equal(r.teDades, false);
});

test('sense índex llegible no s\'arranca res', async () => {
  const r = await comprovarDades({ id: 'morella', fetchJson: async () => { throw new Error('caigut'); } });
  assert.equal(r.teDades, false);
  assert.equal(r.motiu, MOTIU.INDEX);
});

test('la porta és opt-in: sense connectarPorta, el mapa no navega', async () => {
  let navegat = null;
  const mapa = { opcions: { enTriar: null, tancarEnTriar: true } };
  assert.equal(mapa.opcions.enTriar, null);
  assert.equal(navegat, null);
  const porta = connectarPorta({ mapa, navegar: (u) => { navegat = u; }, fetchJson: fet(['nivells/morella.json']) });
  const r = await mapa.opcions.enTriar('morella', { obert: true });
  assert.equal(r.ok, true);
  assert.equal(navegat, './index.html?nivell=morella&jugar');
  assert.equal(mapa.opcions.tancarEnTriar, false, 'la porta decidix abans de vore si la pantalla s\'amaga');
  porta.desconnectar();
  assert.equal(mapa.opcions.enTriar, null);
  assert.equal(mapa.opcions.tancarEnTriar, true, 'en desconnectar es restaura el comportament del mapa');
});

test('la porta respecta qui ja estava enTriar i no navega si el nivell no té dades', async () => {
  const crides = [];
  const mapa = { opcions: { enTriar: (id) => crides.push(id), tancarEnTriar: true } };
  let navegat = null;
  const ctx = { estat: { flags: {} }, serveis: { obtenir: () => null } };
  connectarPorta({ ctx, mapa, navegar: (u) => { navegat = u; }, fetchJson: fet(['nivells/morella.json']) });
  const r = await mapa.opcions.enTriar('peniscola', { obert: true });
  assert.equal(r.ok, false);
  assert.equal(r.motiu, MOTIU.SENSE_DADES);
  assert.equal(navegat, null, 'no es pot arrancar un nivell sense dades');
  assert.deepEqual(crides, ['peniscola'], 'el que hi havia enTriar continua rebent la tria');
  assert.equal(ctx.estat.flags['campanya.inici']?.motiu, MOTIU.SENSE_DADES);
});

test('si la campanya diu que està disponible, la porta hi va', async () => {
  const mapa = { opcions: { enTriar: null } };
  let navegat = null;
  const ctx = { estat: { flags: {} }, serveis: { obtenir: (n) => (n === 'joc.campanya'
    ? { disponible: () => true, progres: () => ({ versio: 1, guanyats: [], reclutats: [], investigacions: [] }) } : null) } };
  connectarPorta({ ctx, mapa, navegar: (u) => { navegat = u; }, fetchJson: fet(['nivells/morella.json']) });
  const r = await mapa.opcions.enTriar('morella', { obert: true });
  assert.equal(r.ok, true);
  assert.equal(navegat, './index.html?nivell=morella&jugar');
});

test('la porta només es munta si hi ha campanya o algú la demana (opt-in)', async () => {
  const { volsPorta, mapaPorta } = await import('../src/contingut/ui/mapa_porta.js');
  assert.equal(volsPorta({ dades: {} }), false);
  assert.equal(volsPorta({ dades: { campanya: { pobles: [{ id: 'morella' }] } } }), true);
  assert.equal(volsPorta({ dades: { campanya: { nivells: [{ id: 'morella' }] } } }), true);
  assert.equal(volsPorta({ dades: {} }, true), true, '?mapa=1 la demana expressament');
  assert.equal(mapaPorta.id, 'contingut.mapa_porta');
  assert.equal(mapaPorta.contracte, (await import('../src/nucli/contracte.js')).VERSIO_CONTRACTE);
});

test('muntada i desmuntada del mòdul: el mapa torna a quedar-se com estava', async () => {
  const { mapaPorta } = await import('../src/contingut/ui/mapa_porta.js');
  const mapa = await import('../src/contingut/ui/mapa_terreta.js');
  const abans = mapa.default.opcions?.enTriar ?? null;
  const abansTancar = mapa.default.opcions?.tancarEnTriar;
  const ctx = { dades: {}, estat: { flags: {} }, serveis: { obtenir: () => null } };
  mapaPorta.init(ctx, { demana: true, navegar: () => {}, fetchJson: fet(['nivells/morella.json']) });
  assert.equal(typeof mapa.default.opcions.enTriar, 'function');
  assert.equal(mapa.default.opcions.tancarEnTriar, false);
  mapaPorta.dispose();
  assert.equal(mapa.default.opcions.enTriar, abans);
  assert.equal(mapa.default.opcions.tancarEnTriar, abansTancar, 'es restaura el valor que hi havia');
  // I amb les dades de sempre, no es munta res.
  mapaPorta.init({ dades: {}, serveis: { obtenir: () => null } }, { demana: false });
  assert.equal(mapaPorta.porta, null);
  assert.equal(mapa.default.opcions.enTriar, abans);
});

test('al navegar no es mengen els paràmetres de depuració (?debug, ?caramels)', async () => {
  const { rutaAmbNivell } = await import('../src/contingut/ui/mapa_porta.js');
  const loc = { pathname: '/index.html', search: '?debug&caramels=5&nivell=morella&jugar' };
  assert.equal(rutaAmbNivell('morella', loc), '/index.html?debug&caramels=5&nivell=morella&jugar');
  assert.equal(rutaAmbNivell('morella', { pathname: '/index.html', search: '' }), '/index.html?nivell=morella&jugar');
  assert.equal(rutaAmbNivell('morella', { pathname: '/joc/', search: '?debug' }), '/joc/?debug&nivell=morella&jugar');
});
