/**
 * M-05m · el masclet i el gegant: per què X1 no reproduïx en h6z
 * =============================================================
 *
 *   node --test proves/m05m_pont_trampes.prova.mjs     (des de l'arrel de `joc/`)
 *
 * ELENA2 (02/11 12:30, QA de B15-02 v3.1 sobre h6y) va obrir **X1, bloquejant**:
 *
 *   «Masclet real (dany 90, radi 1,8) activat per un heroi de control damunt del
 *    gegant: la trampa explota i es consumix, i la valentia es queda 100 → 100.
 *    Amb impacteA() directe sí que baixa.»
 *
 * Ací es reproduïx, es localitza i es deixa un control permanent.
 *
 * **La causa no era el pont d'ELENA ni l'actor: era que el mòdul no estava
 * cablejat.** Les dos línies d'`index.js` (import + array) de la recepta de
 * B15-02 no hi eren en el retall que es va provar, així que `init()` no s'executava
 * mai, `joc.tombatossals` no existia, i el pont —que el busca en el moment del
 * colp i no peta si no el troba— **feia exactament el que havia de fer: res**.
 *
 * Estes proves necessiten el pont de trampes (`_impactarGegants`). Si no hi és,
 * les que el toquen es salten amb un missatge clar en compte de fallar.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { nouContext } from './arnes.mjs';
import { FASE, HEROI, TERRENY, CATEGORIA, BANDOL, SALA } from '../src/nucli/contracte.js';
import { Trampes } from '../src/jugabilitat/trampes.js';
import { Tombatossals } from '../src/jugabilitat/tombatossals.js';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');
const fontTrampes = readFileSync(join(arrel, 'src/jugabilitat/trampes.js'), 'utf8');
const tePont = /_impactarGegants\s*\(/.test(fontTrampes);

const GEGANT = 'tombatossals';
const DT = 1 / 32;

/** Esplanada + gegant + trapa de masclet + un Butoni damunt (tot de debò). */
function escenari({ registrar = true, ambTrampa = true, heroiDamunt = true } = {}) {
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  for (let z = 16; z <= 30; z++) for (let x = 14; x <= 30; x++) ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  ctx.dades.equilibri.herois[GEGANT] = { vida: 100, valentia: 100, atac: 0, velocitat: 1.6 };
  const actor = new Tombatossals(ctx);
  if (registrar) ctx.serveis.registrar('joc.tombatossals', actor);
  const gegant = actor.crearAlNivell(18.5, 20.5);
  const trampes = new Trampes(ctx);
  ctx.serveis.registrar('joc.trampes', trampes);
  const trapa = ambTrampa ? trampes._crearTrampa('masclet', 18, 20) : null;
  const heroi = heroiDamunt
    ? ctx.entitats.crear(HEROI.BUTONI ?? 'butoni', {
      x: 18.5, z: 20.5, categoria: CATEGORIA.HEROI, bandol: BANDOL.HEROIS,
    }) : null;
  return { ctx, actor, gegant, trampes, trapa, heroi };
}

/* ══════════════════════════════════════════════════════════════════════════ */

test('M1 · instal·lació: index.js importa I registra el mòdul (la causa d’X1)', () => {
  const index = readFileSync(join(arrel, 'src/jugabilitat/index.js'), 'utf8');
  assert.match(index, /import\s+tombatossals\s+from\s+'\.\/tombatossals\.js'/,
    'falta l\'import: init() no s\'executarà i el pont no trobarà res');
  assert.match(index, /^\s*tombatossals,\s*$/m,
    'el mòdul no és a l\'array de mòduls: és exactament la meua recepta de 2 línies');
});

test('M2 · masclet real damunt del gegant: 100 → 60, amb id d’activació', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes (_impactarGegants): no aplica');
  const esc = escenari();
  assert.equal(esc.gegant.dades.valentia, 100);
  esc.trampes.tick(DT);
  assert.equal(esc.gegant.dades.valentia, 60, 'el masclet val 40 per a un gegant');
  assert.deepEqual(esc.gegant.dades.impactes, [`trampa:${esc.trapa.id}:0`]);
  assert.equal(esc.gegant.dades.estat, 'dret', 'un colp no el fa fugir si no arriba a 0');
});

test('M3 · tres mamplets del mateix artefacte: tres ids distints, tres colps', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const esc = escenari({ ambTrampa: false });
  const trampes = esc.trampes;
  const trapa = trampes._crearTrampa('masclet', 18, 20);
  trapa.dades.usosRestants = 3;
  // El mateix heroi, tres voltes amb la recàrrega a zero.
  for (let i = 0; i < 3; i++) {
    trapa.dades.recarregaFins = 0;
    trampes.tick(DT);
  }
  const ids = esc.gegant.dades.impactes;
  assert.equal(new Set(ids).size, ids.length, `ids repetits: ${JSON.stringify(ids)}`);
  assert.equal(esc.gegant.dades.valentia, 0, `tres mamplets de 40 sobre 100 haurien de buidar-lo: ${esc.gegant.dades.valentia}`);
});

test('M4 · el tercer masclet el fa fugir (valentia 0 → estat fugint)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const esc = escenari({ ambTrampa: false });
  const trapa = esc.trampes._crearTrampa('masclet', 18, 20);
  trapa.dades.usosRestants = 3;
  for (let i = 0; i < 3; i++) { trapa.dades.recarregaFins = 0; esc.trampes.tick(DT); }
  assert.equal(esc.gegant.dades.valentia, 0);
  assert.equal(esc.actor.estat(esc.gegant), 'fugint');
  assert.ok(esc.actor.espantRestant(esc.gegant) > 0, 'i s’espanta 1,2 s abans d’arrancar (M-05k)');
});

test('M5 · sense el servei registrat no peta i no toca res (el símptoma X1)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const esc = escenari({ registrar: false });
  assert.doesNotThrow(() => esc.trampes.tick(DT), 'el pont no ha de peta si falta el servei');
  assert.equal(esc.gegant.dades.valentia, 100, 'símptoma d’X1: 100 → 100');
  assert.ok(!esc.ctx.entitats.get(esc.trapa.id), 'i la trampa es consumix igual');
});

test('M6 · el gegant que ya se n’ha anat no rep masclet (porta, Cau o reclutat)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  // Les dos bandes han de parlar el mateix idioma: el pont filtra per `dades.fora`,
  // `dades.alCau` i `estat === 'reclutat'`. Fins a M-05m el meu actor escrivia `fora`
  // però **mai** `alCau`; eixa era la segona meitat del forat.
  const casos = [
    ['a la porta', { estat: 'fora', fora: true }],
    ['al Cau', { estat: 'alCau', alCau: true }],
    ['reclutat', { estat: 'reclutat' }],
  ];
  for (const [nom, marques] of casos) {
    const esc = escenari();
    Object.assign(esc.gegant.dades, marques);
    esc.trampes.tick(DT);
    assert.equal(esc.gegant.dades.valentia, 100, `${nom}: no hauria de rebre res`);
    assert.deepEqual(esc.gegant.dades.impactes, [], `${nom}: cap impacte`);
  }
});

test('M7 · un gegant fora del radi no rep res (i la trampa sí que s’ha gastat)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const esc = escenari({ heroiDamunt: false });
  esc.ctx.entitats.moure?.(esc.gegant, 24.5, 26.5);
  esc.gegant.x = 24.5; esc.gegant.z = 26.5;
  esc.ctx.entitats.crear(HEROI.BUTONI ?? 'butoni', {
    x: 18.5, z: 20.5, categoria: CATEGORIA.HEROI, bandol: BANDOL.HEROIS,
  });
  esc.trampes.tick(DT);
  assert.equal(esc.gegant.dades.valentia, 100);
  assert.ok(!esc.ctx.entitats.get(esc.trapa.id), 'la trampa es gasta amb l’heroi');
});

test('M8 · la xarxa de seguretat de M-05k no depén del pont (impacteA directe seguix valent)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const esc = escenari({ ambTrampa: false });
  const r = esc.actor.impacteA(18.5, 20.5, { id: 'prova#1', potencia: 100 });
  assert.equal(r.aplicat, true);
  assert.equal(r.despres, 0);
  assert.equal(esc.actor.estat(esc.gegant), 'fugint');
});

test('M9 · arribar al Cau deixa la marca `dades.alCau` (el forat que arregla M-05m)', (t) => {
  if (!tePont) return t.skip('sense el pont de trampes: no aplica');
  const ctx = nouContext();
  ctx.estat.nivell.fase = FASE.JOC;
  for (let z = 16; z <= 30; z++) for (let x = 14; x <= 30; x++) ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  ctx.dades.equilibri.herois[GEGANT] = { vida: 100, valentia: 100, atac: 0, velocitat: 1.6 };
  // Un Cau a prop i CAP porta: el destí només pot ser el Cau.
  const caselles = [{ x: 20, z: 22 }, { x: 21, z: 22 }, { x: 20, z: 23 }, { x: 21, z: 23 }];
  for (const c of caselles) ctx.mapa.posarTerreny(c.x, c.z, TERRENY.SOL);
  ctx.sales.crear(SALA.CAU, caselles, BANDOL.MONSTRES, {});
  delete ctx.dades.nivell.portaHerois;
  const actor = new Tombatossals(ctx);
  ctx.serveis.registrar('joc.tombatossals', actor);
  const gegant = actor.crearAlNivell(18.5, 20.5);
  actor.aplicarImpacte(gegant, { id: 'masclet#1', potencia: 100 });
  assert.equal(actor.estat(gegant), 'fugint');
  // 1,2 s d'espant + el camí: 10 s de simulació van de sobres.
  for (let i = 0; i < Math.round(12 / DT); i++) {
    ctx.estat.temps.sim = (ctx.estat.temps.sim ?? 0) + DT;
    actor.tick(DT);
  }
  assert.equal(actor.estat(gegant), 'alCau', 'hauria d\'haver arribat al Cau');
  assert.equal(gegant.dades.alCau, true, 'la marca del Cau no s\'escriu: el pont no el filtrarà');
  // I ara un masclet damunt d'ell: no li ha de fer res.
  const trampes = new Trampes(ctx);
  ctx.serveis.registrar('joc.trampes', trampes);
  const trapa = trampes._crearTrampa('masclet', Math.floor(gegant.x), Math.floor(gegant.z));
  ctx.entitats.crear(HEROI.BUTONI ?? 'butoni', {
    x: trapa.x, z: trapa.z, categoria: CATEGORIA.HEROI, bandol: BANDOL.HEROIS,
  });
  trampes.tick(DT);
  assert.equal(gegant.dades.valentia, 0, 'ya estava a 0');
  assert.ok(!gegant.dades.impactes.includes(`trampa:${trapa.id}:0`), 'no ha de rebre un impacte nou');
});
