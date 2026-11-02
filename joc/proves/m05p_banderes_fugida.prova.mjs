/**
 * M-05p · les banderes de la fugida han de dir la veritat
 * =======================================================
 *
 *   node --test proves/m05p_banderes_fugida.prova.mjs        (des de l'arrel de `joc/`)
 *
 * El que va passar (CAIXA2, 02/11 13:18, amb el mòdul d'herois de veres): el
 * gegant es queda **0,000 caselles en 18 s** i, des de fora, pareix penjat.
 * I tenia raó de pareixer-ho, perquè les banderes que qualsevol sonda mira
 * estaven així:
 *
 *   · `dades.fugint`            → **no existia** (undefined)
 *   · `dades.fugidaPerValentia` → **no existia** (undefined)
 *   · `dades.estat`             → `'fugint'`... mentres no es movia ni un píxel
 *
 * `undefined` és el pitjor valor possible per a una bandera: no és ni cert ni
 * fals, i qui la llig amb `if (x)` cau al ram fals i conclou «no fuig».
 *
 * La v3.3 (M-05p) no canvia cap transició: `estat` continua dient `'fugint'`
 * perquè així ho mana el contracte, però ara hi ha tres banderes coherents i
 * sempre definides, i `banderes(ent)` les torna totes juntes.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { Camins } from '../src/jugabilitat/cami.js';
import { Tombatossals, ESPERA_ESPANT, TRANSICIONS } from '../src/jugabilitat/tombatossals.js';
import { FASE, SALA, BANDOL, TERRENY } from '../src/nucli/contracte.js';

const GEGANT = 'tombatossals';
const DT = 1 / 32;

/**
 * L'escenari de la revisió: esplanada, camins de veritat i **sense porta ni Cau**,
 * que és exactament on va mesurar ELENA2.
 */
function escenari({ ambPorta = false, ambCamins = true } = {}) {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  ctx.dades.equilibri.herois[GEGANT] = { vida: 100, valentia: 100, atac: 0, velocitat: 1.6 };
  for (let z = 14; z <= 32; z++) for (let x = 12; x <= 32; x++) ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  // Un muralla aïlla la porta si n'hi ha: l'únic camí serà el Cau (o cap).
  if (ambPorta) {
    ctx.mapa.posarTerreny(22, 29, TERRENY.PORTA_HEROIS);
    ctx.dades.nivell.portaHerois = { x: 22, z: 29 };
  }
  const camins = ambCamins ? new Camins(ctx) : null;
  if (camins) ctx.serveis.registrar('joc.camins', camins);
  const cap = new Tombatossals(ctx);
  ctx.serveis.registrar('joc.tombatossals', cap);
  const g = cap.crearAlNivell(18.5, 20.5);
  return { ctx, camins, cap, g };
}

function avancar(esc, segons, dt = DT) {
  const ticks = Math.round(segons / dt);
  for (let i = 0; i < ticks; i++) {
    esc.ctx.estat.temps.sim = (esc.ctx.estat.temps.sim ?? 0) + dt;
    esc.cap.tick(dt);
  }
}

const buidar = (esc, id = 'masclet#1') => esc.cap.aplicarImpacte(esc.g, { id, potencia: 100 });

/* ══════════════════════════════════════════════════════════════════════════
   A · les banderes existixen, i sempre
   ══════════════════════════════════════════════════════════════════════════ */

test('P1 · abans de cap colp les banderes ja existixen i estan en fals (mai undefined)', () => {
  const esc = escenari();
  assert.equal(esc.g.dades.fugint, false, '`dades.fugint` sense colp ha de ser false, no undefined');
  assert.notEqual(esc.g.dades.fugidaPerValentia, true);
  const b = esc.cap.banderes(esc.g);
  for (const [k, v] of Object.entries(b)) assert.notEqual(v, undefined, `bandera ${k} és undefined`);
  assert.equal(b.estat, 'dret');
  assert.equal(b.fugint, false);
  assert.equal(b.fugidaPerValentia, false);
  assert.equal(b.senseRuta, false);
  assert.equal(b.aturat, null, 'quiet perquè no ha començat, no perquè estiga aturat');
});

test('P2 · en el moment del colp: fugidaPerValentia cert, fugint fals, aturat per l’espant', () => {
  const esc = escenari();
  const r = buidar(esc);
  assert.equal(r.nouZero, true);
  const b = esc.cap.banderes(esc.g);
  assert.equal(b.fugidaPerValentia, true, 'ha arribat a 0 per una activació identificada');
  assert.equal(b.fugint, false, 'encara no s’ha mogut ni un píxel');
  assert.equal(b.estat, 'fugint', 'el contracte no canvia');
  assert.ok(b.espant > 0);
  assert.equal(b.aturat, 'espant');
});

test('P3 · mentres dura l’espant, fugint seguix fals i la posició no es mou', () => {
  const esc = escenari();
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  let algunCert = false;
  for (let i = 0; i < Math.round((ESPERA_ESPANT - 2 * DT) / DT); i++) {
    esc.ctx.estat.temps.sim += DT;
    esc.cap.tick(DT);
    if (esc.g.dades.fugint === true) algunCert = true;
  }
  assert.equal(algunCert, false, 'durant el sobresalt cap tic pot dir que fuig');
  assert.equal(esc.g.x, x0);
  assert.equal(esc.g.z, z0);
});

/* ══════════════════════════════════════════════════════════════════════════
   B · el cas que va mesurar ELENA2: sense porta ni Cau
   ══════════════════════════════════════════════════════════════════════════ */

test('P4 · sense porta ni Cau: 18 s, 0,000 caselles, i ara ho diu (senseRuta)', () => {
  const esc = escenari({ ambPorta: false });
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  avancar(esc, 18);
  const recorregut = Math.hypot(esc.g.x - x0, esc.g.z - z0);
  assert.equal(recorregut.toFixed(3), '0.000', `no s’ha de moure: ${recorregut.toFixed(3)}`);

  const b = esc.cap.banderes(esc.g);
  assert.equal(b.estat, 'fugint', 'l’estat del contracte no canvia');
  assert.equal(b.fugidaPerValentia, true, 'va fugir per valentia encara que no haja pogut anar enlloc');
  assert.equal(b.fugint, false, 'i NO està fugint: està plantat');
  assert.equal(b.senseRuta, true, 'i ara ho diu amb una bandera, no amb un forat');
  assert.equal(b.aturat, 'sense-ruta');
});

test('P5 · els reintents es compten: no és un penjament silenciós', () => {
  const esc = escenari({ ambPorta: false });
  buidar(esc);
  avancar(esc, 18);
  const b = esc.cap.banderes(esc.g);
  // Un reintent cada 2 s des de dins de l'espant: almanco 8 en 18 s.
  assert.ok(b.reintents >= 8, `només ${b.reintents} reintents en 18 s: algú ha deixat de provar`);
});

test('P6 · els comptadors separen «intents» de «fugides que arranquen»', () => {
  const esc = escenari({ ambPorta: false });
  buidar(esc);
  avancar(esc, 3);
  assert.equal(esc.cap.fugides, 1, 'un intent (compatibilitat: B15-02 ho compta així)');
  assert.equal(esc.cap.fugidesAmbRuta, 0, 'cap que haja arrancat');
  assert.equal(esc.cap.bloquejats, 1, 'un bloquejat, comptat una sola volta');
  avancar(esc, 10);
  assert.equal(esc.cap.bloquejats, 1, 'i no se suma a cada reintent');
});

/* ══════════════════════════════════════════════════════════════════════════
   C · la promesa del reintent: si apareix una ruta, arranca
   ══════════════════════════════════════════════════════════════════════════ */

test('P7 · si algú construïx un Cau mentres està bloquejat, arranca i deixa de dir senseRuta', () => {
  const esc = escenari({ ambPorta: false });
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  avancar(esc, 6);
  assert.equal(esc.cap.banderes(esc.g).senseRuta, true, 'primer està bloquejat de veritat');

  // Un Cau al costat: les caselles de davall es fan caminables i es crea la sala.
  const caselles = [{ x: 16, z: 24 }, { x: 17, z: 24 }, { x: 16, z: 25 }, { x: 17, z: 25 }];
  for (const c of caselles) esc.ctx.mapa.posarTerreny(c.x, c.z, TERRENY.SOL);
  esc.ctx.sales.crear(SALA.CAU, caselles, BANDOL.MONSTRES, {});

  avancar(esc, 6);   // prou per a dos reintents (cada 2 s)
  const b = esc.cap.banderes(esc.g);
  assert.equal(b.senseRuta, false, 'ja té a on anar');
  assert.equal(b.fugidaPerValentia, true);
  const recorregut = Math.hypot(esc.g.x - x0, esc.g.z - z0);
  assert.ok(recorregut > 0.5, `s’hauria d’haver posat en marxa: ${recorregut.toFixed(2)} caselles`);
});

/* ══════════════════════════════════════════════════════════════════════════
   D · amb ruta: fugint és cert quan de veritat avança, i deix de ser-ho en arribar
   ══════════════════════════════════════════════════════════════════════════ */

test('P8 · amb camí, hi ha tics en què fugint és cert (i cap moment d’undefined)', () => {
  const esc = escenari({ ambPorta: true });
  buidar(esc);
  let certs = 0, indefinits = 0;
  for (let i = 0; i < Math.round(5 / DT); i++) {
    esc.ctx.estat.temps.sim += DT;
    esc.cap.tick(DT);
    if (esc.g.dades.fugint === true) certs++;
    else if (esc.g.dades.fugint === undefined) indefinits++;
  }
  assert.equal(indefinits, 0);
  assert.ok(certs > 20, `només ${certs} tics en moviment en 5 s: alguna cosa el reté`);
});

test('P9 · en arribar a la porta, fugint torna a fals i aturat és null', () => {
  const esc = escenari({ ambPorta: true });
  buidar(esc);
  avancar(esc, 40);
  const b = esc.cap.banderes(esc.g);
  assert.equal(b.estat, 'fora', 'ha eixit per la porta');
  assert.equal(b.confirmada, true);
  assert.equal(b.fugint, false);
  assert.equal(b.senseRuta, false);
  assert.equal(b.aturat, null, 'ja no està aturat: està fora');
  assert.equal(b.fugidaPerValentia, true, 'i el motiu continua sent la valentia');
});

/* ══════════════════════════════════════════════════════════════════════════
   E · res del contracte no es toca
   ══════════════════════════════════════════════════════════════════════════ */

test('P10 · les transicions de B15-01 són exactament les mateixes', () => {
  assert.deepEqual({ ...TRANSICIONS }, {
    dret: ['fugint'], fugint: ['alCau', 'fora', 'dret'], alCau: ['reclutat'], fora: ['reclutat'], reclutat: [],
  });
});

test('P11 · banderes() mai no torna undefined, ni sense colp ni en cap dels estats', () => {
  const esc = escenari({ ambPorta: true });
  const mira = () => {
    const b = esc.cap.banderes(esc.g);
    for (const [k, v] of Object.entries(b)) assert.notEqual(v, undefined, `${k} és undefined`);
    assert.ok(['dret', 'fugint', 'alCau', 'fora', 'reclutat'].includes(b.estat), `estat rar: ${b.estat}`);
    return b;
  };
  mira();                        // dret
  buidar(esc); mira();           // fugint (espant)
  avancar(esc, ESPERA_ESPANT + 0.1); mira();   // fugint (movent-se)
  avancar(esc, 40); mira();      // fora
});

test('P12 · un gegant sense servei de camins també deixa banderes coherents', () => {
  const esc = escenari({ ambPorta: true, ambCamins: false });
  buidar(esc);
  avancar(esc, 4);
  const b = esc.cap.banderes(esc.g);
  for (const [k, v] of Object.entries(b)) assert.notEqual(v, undefined, `${k} és undefined`);
  assert.equal(b.fugidaPerValentia, true);
  assert.equal(typeof b.fugint, 'boolean');
});
