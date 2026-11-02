/**
 * M-05k · l'espant que ningú no veia
 * ==================================
 *
 *   node --test proves/m05k_espant.prova.mjs      (des de l'arrel de `joc/`)
 *
 * El que va passar (CAIXA2, 02/11 09:40, en Chromium): amb l'actor B15-02 v3.1,
 * el gegant arrancava a fugir el mateix tic que li queia la valentia. L'art del
 * Tombatossals (R30) pinta un sobresalt de 1,6 s, i eixe gest es veia mentres el
 * gegant ja lliscava: **1,66 caselles de lliscament a ×1 i 8,2 a ×5**.
 *
 * El que fa la v3.2: el gegant es queda plantat `ESPERA_ESPANT` segons de
 * simulació després del colp, i arranca quan l'art ja ha contat el «ai».
 * La ruta es decidix igual; si no n'hi ha, es queda quiet igualment.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { nouContext } from './arnes.mjs';
import { Camins } from '../src/jugabilitat/cami.js';
import { Tombatossals, ESPERA_ESPANT, VELOCITAT_FUGIDA } from '../src/jugabilitat/tombatossals.js';
import { FASE, SALA, BANDOL, TERRENY } from '../src/nucli/contracte.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const GEGANT = 'tombatossals';
const DT = 1 / 32;

/** La mateixa esplanada que la prova de B15-02, per a poder comparar. */
function escenari({ ambCamins = true, opcions = {}, ambPorta = true } = {}) {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  ctx.dades.equilibri.herois[GEGANT] = { vida: 100, valentia: 100, atac: 0, velocitat: 1.6 };
  for (let z = 16; z <= 30; z++) for (let x = 14; x <= 30; x++) ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  if (ambPorta) {
    ctx.mapa.posarTerreny(22, 29, TERRENY.PORTA_HEROIS);
    ctx.dades.nivell.portaHerois = { x: 22, z: 29 };
  }
  const camins = ambCamins ? new Camins(ctx) : null;
  if (camins) ctx.serveis.registrar('joc.camins', camins);
  const cap = new Tombatossals(ctx, opcions);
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

/** El colp que el buida: masclet de −40 i una traca de −25 dos voltes? No: −100 d'un colp. */
function buidar(esc, id = 'traca#1') {
  return esc.cap.aplicarImpacte(esc.g, { id, potencia: 100 });
}

/* ══════════════════════════════════════════════════════════════════════════ */

test('K1 · la pausa és més curta que el sobresalt de l’art (1,6 s) i es pot vore', () => {
  assert.ok(ESPERA_ESPANT > 0.8, `massa curta per a vore's: ${ESPERA_ESPANT}`);
  assert.ok(ESPERA_ESPANT < 1.6, `no pot durar més que el sobresalt: ${ESPERA_ESPANT}`);
  assert.equal(typeof ESPERA_ESPANT, 'number');
});

test('K2 · després del colp, el gegant NO es mou mentres dura l’espant', () => {
  const esc = escenari();
  const x0 = esc.g.x, z0 = esc.g.z;
  const r = buidar(esc);
  assert.equal(r.nouZero, true, 'la valentia ha arribat a 0');
  assert.equal(esc.cap.estat(esc.g), 'fugint', 'i ya està fugint (el contracte no canvia)');
  avancar(esc, ESPERA_ESPANT - 2 * DT);
  assert.equal(esc.g.x, x0, 'x intacta durant l’espant');
  assert.equal(esc.g.z, z0, 'z intacta durant l’espant');
});

test('K3 · quan acaba l’espant, arranca a fugir (i seguix fugint)', () => {
  const esc = escenari();
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  avancar(esc, ESPERA_ESPANT + 0.5);
  const d = Math.hypot(esc.g.x - x0, esc.g.z - z0);
  assert.ok(d > 0.3, `s’hauria d’haver mogut: ${d.toFixed(3)} caselles`);
  assert.equal(esc.cap.estat(esc.g), 'fugint');
});

test('K4 · el rellotge de l’espant baixa i arriba a 0', () => {
  const esc = escenari();
  buidar(esc);
  assert.ok(Math.abs(esc.cap.espantRestant(esc.g) - ESPERA_ESPANT) < 1e-9, 'comença ple');
  avancar(esc, 0.5);
  assert.ok(Math.abs(esc.cap.espantRestant(esc.g) - (ESPERA_ESPANT - 0.5)) < 0.05,
    `a 0,5 s ha de quedar ≈${(ESPERA_ESPANT - 0.5).toFixed(2)}: ${esc.cap.espantRestant(esc.g).toFixed(3)}`);
  avancar(esc, ESPERA_ESPANT);
  assert.equal(esc.cap.espantRestant(esc.g), 0, 'després ja no en queda');
});

test('K5 · la ruta es decidix de seguida: l’espant no endarrereix el contracte', () => {
  const esc = escenari();
  buidar(esc);
  avancar(esc, DT);
  const f = esc.g.dades.fugida;
  assert.ok(f.desti, 'ya té destí durant l’espant');
  assert.equal(f.tipus, 'porta', 'i és la porta (camí lliure)');
  assert.equal(f.confirmada, false);
});

test('K6 · `esperaEspant: 0` torna al comportament v3.1 (arranca en el mateix tic)', () => {
  const esc = escenari({ opcions: { esperaEspant: 0 } });
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  avancar(esc, 3 * DT);
  assert.ok(Math.hypot(esc.g.x - x0, esc.g.z - z0) > 0, 's’ha mogut al primer tic');
  assert.equal(esc.cap.espantRestant(esc.g), 0);
});

test('K7 · la pausa és configurable (0,5 s es nota i s’acaba abans)', () => {
  const esc = escenari({ opcions: { esperaEspant: 0.5 } });
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  avancar(esc, 0.4);
  assert.equal(esc.g.x, x0, 'a 0,4 s encara està plantat');
  avancar(esc, 0.4);
  assert.ok(Math.hypot(esc.g.x - x0, esc.g.z - z0) > 0, 'a 0,8 s ya camina');
});

test('K8 · un colp de criatura (terra del 5%) no espanta ningú: no hi ha fugida', () => {
  const esc = escenari();
  const x0 = esc.g.x, z0 = esc.g.z;
  const r = esc.cap.aplicarImpacte(esc.g, { id: 'urpa#1', potencia: 100, deCriatura: true });
  assert.equal(r.despres, 5, 'la Regla del 5% el deixa en 5');
  assert.equal(esc.cap.estat(esc.g), 'dret', 'no fuig');
  avancar(esc, 2);
  assert.equal(esc.g.x, x0, 'ni es mou');
  assert.equal(esc.g.z, z0);
  assert.equal(esc.cap.espantRestant(esc.g), 0, 'no hi ha espant');
});

test('K9 · el mateix colp repetit no torna a espantar-lo', () => {
  const esc = escenari();
  buidar(esc, 'masclet#7');
  avancar(esc, ESPERA_ESPANT + 0.2);
  assert.equal(esc.cap.espantRestant(esc.g), 0);
  const r = esc.cap.aplicarImpacte(esc.g, { id: 'masclet#7', potencia: 100 });
  assert.equal(r.aplicat, false, 'id repetit');
  assert.equal(esc.cap.espantRestant(esc.g), 0, 'i no reinicia la pausa');
});

test('K10 · si no hi ha camí, s’espanta i es queda quiet (ni paret ni salt)', () => {
  const esc = escenari({ ambPorta: false });
  const x0 = esc.g.x, z0 = esc.g.z;
  buidar(esc);
  assert.equal(esc.g.dades.fugida.bloquejada, true, 'sense porta ni Cau');
  avancar(esc, ESPERA_ESPANT * 3);
  assert.equal(esc.g.x, x0, 'segueix quiet després de l’espant');
  assert.equal(esc.g.z, z0);
  assert.equal(esc.cap.estat(esc.g), 'fugint', 'i no canvia d’estat tot sol');
});

test('K11 · l’espant va amb el temps de la simulació, no amb els fotogrames', () => {
  const esc = escenari();
  buidar(esc);
  for (let i = 0; i < 100; i++) esc.cap.tick(0);        // 100 fotogrames sense temps
  assert.ok(Math.abs(esc.cap.espantRestant(esc.g) - ESPERA_ESPANT) < 1e-9, 'no s’ha consumit');
  avancar(esc, ESPERA_ESPANT * 0.5, 1 / 8);              // ticks grossos
  assert.ok(esc.cap.espantRestant(esc.g) < ESPERA_ESPANT * 0.55, 'i sí que baixa amb el temps');
});

test('K12 · amb espant, el viatge sencer continua acabant a la porta', () => {
  const esc = escenari();
  buidar(esc);
  // Esplanada de 12 caselles: a 1,6 c/s són 7,5 s; amb 1,2 d'espant, 9.
  avancar(esc, 14);
  assert.equal(esc.cap.estat(esc.g), 'fora', 'ha eixit per la porta');
  assert.equal(esc.g.dades.fugida.confirmada, true, 'i l’arribada està confirmada');
  assert.equal(esc.cap.reclutar(esc.g, { victoria: true }).fet, true, 'i es pot reclutar en victòria');
});

test('K13 · la velocitat de fugida no canvia (l’espant no és un fre disfressat)', () => {
  const esc = escenari();
  buidar(esc);
  avancar(esc, ESPERA_ESPANT);                  // ya ha acabat (o casi)
  const x0 = esc.g.x, z0 = esc.g.z;
  avancar(esc, 1);
  const d = Math.hypot(esc.g.x - x0, esc.g.z - z0);
  assert.ok(Math.abs(d - VELOCITAT_FUGIDA) < 0.25,
    `en 1 s ha de fer ≈${VELOCITAT_FUGIDA} caselles i en fa ${d.toFixed(2)}`);
});

test('K14 · el fitxer instal·lat porta les tres marques de la v3.2 (pedaç sencer, no a mitges)', () => {
  // Lliçó del 02/11: un pedaç aplicat «a mitges» deixa el mòdul sense pausa i les
  // proves de dalt passen igual si el camp existeix però el tick no el mira.
  const arrelProva = join(dirname(fileURLToPath(import.meta.url)), '..');
  const font = readFileSync(join(arrelProva, 'src/jugabilitat/tombatossals.js'), 'utf8');
  const marques = [
    ['constant', /export const ESPERA_ESPANT = 1\.2;/],
    ['constructor', /esperaEspant = ESPERA_ESPANT/],
    ['rellotge al tick', /if \(f\.espant > 0\) \{/],
    ['accessor', /espantRestant\(ent\)/],
  ];
  for (const [nom, patro] of marques) {
    assert.match(font, patro, `falta la marca «${nom}»: el pedaç no està sencer`);
  }
});
