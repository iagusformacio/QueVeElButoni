/**
 * proves/r19_4a_avis_onada.prova.mjs — R19-4A · la Iaia avisa ABANS de cada onada
 *
 *   node --test proves/r19_4a_avis_onada.prova.mjs
 *
 * El que passa hui al Micalet: només hi ha un avís, el de les 20:55 per a l'onada de
 * les 21:00, i ve del calendari del nivell. Les onades de les 21:45, 22:30, 23:15 i
 * 23:45 no avisen ningú (el porter d'IAGUS ho va vore com a roig [22] en h6q).
 *
 * El que fa el codi ara: a −8 i −4 minuts de l'onada següent la Iaia parla, una volta
 * per onada i llindar, en minuts de RELLOTGE del joc (pausa i tutorial l'aturen).
 *
 * I el que és igual d'important: **si el nivell ja anuncia eixa onada pel seu propi
 * calendari, el codi calla**. Els texts dels avisos porten el nom del poble (Morella,
 * Peníscola), i dos avisos seguits en el mateix minut no són un avís, són una xarra.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { Onades } from '../src/jugabilitat/onades.js';

const nivell1 = JSON.parse(fs.readFileSync(new URL('../dades/nivell1.json', import.meta.url)));
// Calendari sintètic històric per provar salts i llindars independentment de les dades.
nivell1.onades.forEach((o, i) => { o.hora = ['21:00', '21:45', '22:30', '23:15', '23:45'][i]; });
nivell1.esdeveniments = [{ hora: '20:55', tipus: 'mentora', clau: 'mentora.onada.s_acosten' }];
const morella = JSON.parse(fs.readFileSync(new URL('../dades/nivells/morella.json', import.meta.url)));
const peniscola = JSON.parse(fs.readFileSync(new URL('../dades/nivells/peniscola.json', import.meta.url)));

const TOTS = ['mentora.onada.avis_previ', 'mentora.onada.avis_imminent'];

/** Context de mentida: apunta cada EV.MENTORA que s'emet. */
function situacio({ hora = 20, minut = 0, nivell = nivell1, texts = TOTS, te = true } = {}) {
  const emesos = [];
  const ctx = {
    dades: { nivell: structuredClone(nivell), equilibri: {} },
    estat: { temps: { hora, minut }, nivell: { onada: 0, fase: 'joc' }, flags: {} },
    bus: { emit: (ev, dades) => emesos.push({ ev, ...dades }) },
    // `comprovarCalendari()` passa pels esdeveniments ABANS de l'avís: si un `revelar` és degut
    // i `ctx.mapa` no existix, l'excepció es mengen el torn i l'avís no arriba. En el joc real
    // `ctx.mapa` sempre hi és; ací n'hi ha prou amb un fals.
    mapa: { revelarZona() {}, ocultarZona() {}, zona() { return null; } },
    log() {},
    serveis: { obtenir: () => null },
    t: { te: (k) => (Array.isArray(texts) ? te && texts.includes(k) : te) },
  };
  return { ctx, api: new Onades(ctx), emesos };
}

const claus = (emesos) => emesos.filter((e) => e.clau && e.clau.startsWith('mentora.onada.avis')).map((e) => e.clau);

test('1 · el Micalet: a −8 i −4 minuts de l’onada 2, la Iaia parla dos voltes', () => {
  const { ctx, api, emesos } = situacio({ hora: 21, minut: 36 });
  // 21:36 → falten 9 min: encara res.
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), [], 'a 9 minuts no s’ha de dir res');
  ctx.estat.temps.minut = 37; // −8 per a l'onada de les 21:45
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_previ']);
  ctx.estat.temps.minut = 41; // −4
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_previ', 'mentora.onada.avis_imminent']);
});

test('2 · no es repetix: passar per damunt del mateix minut no fa parlar dos voltes', () => {
  const { ctx, api, emesos } = situacio({ hora: 21, minut: 37 });
  for (let i = 0; i < 5; i++) api.comprovarCalendari();
  ctx.estat.temps.minut = 41;
  for (let i = 0; i < 5; i++) api.comprovarCalendari();
  assert.equal(claus(emesos).length, 2);
});

test('3 · cada onada té el seu avís (les cinc del Micalet, no només la primera)', () => {
  const { ctx, api, emesos } = situacio({ hora: 20, minut: 52 });
  // Recorre la nit minut a minut, com faria el rellotge de debò.
  for (let m = 52; m < 240; m++) {
    ctx.estat.temps.hora = 20 + Math.floor(m / 60);
    ctx.estat.temps.minut = m % 60;
    api.comprovarCalendari();
  }
  const previs = claus(emesos).filter((c) => c === 'mentora.onada.avis_previ').length;
  const imminents = claus(emesos).filter((c) => c === 'mentora.onada.avis_imminent').length;
  // Onada 1: el calendari ja l'anuncia (20:55), així que el codi calla per a ella.
  assert.equal(previs, 4, 'una per a cada onada que el calendari no anuncia');
  assert.equal(imminents, 4);
});

test('4 · si el nivell ja ho anuncia pel seu calendari, el codi calla (Morella i Peníscola)', () => {
  for (const [nom, nivell] of [['morella', morella], ['peníscola', peniscola]]) {
    const { ctx, api, emesos } = situacio({ hora: 20, minut: 0, nivell });
    for (let m = 0; m < 70; m++) {
      ctx.estat.temps.hora = 20 + Math.floor(m / 60);
      ctx.estat.temps.minut = m % 60;
      api.comprovarCalendari();
    }
    assert.deepEqual(claus(emesos), [], `${nom}: el calendari ja avisa, el codi no ha de repetir-ho`);
  }
});

test('5 · una onada que el calendari no anuncia sí que rep avís encara que el nivell en tinga', () => {
  // Peníscola amb el calendari buit: les tres onades han d'avisar-se pel codi.
  const buit = { ...structuredClone(peniscola), esdeveniments: [] };
  const { ctx, api, emesos } = situacio({ hora: 20, minut: 0, nivell: buit });
  for (let m = 0; m < 70; m++) {
    ctx.estat.temps.hora = 20 + Math.floor(m / 60);
    ctx.estat.temps.minut = m % 60;
    api.comprovarCalendari();
  }
  assert.equal(claus(emesos).filter((c) => c === 'mentora.onada.avis_previ').length, 3);
});

test('6 · si el text no existix, no s’emet res (mai una clau en brut a la pantalla)', () => {
  // Sense calendari d'avisos, perquè el que es mesura açò és la falta de text.
  const buit = { ...structuredClone(nivell1), esdeveniments: [] };
  const { ctx, api, emesos } = situacio({ hora: 20, minut: 52, nivell: buit, texts: [] });
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), []);
  // i no es queda «cremada» la marca: si el text apareix, encara pot avisar.
  api._avisades.clear();
  ctx.t.te = (k) => k === 'mentora.onada.avis_previ';
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_previ']);
});

test('7 · l’avís no inicia cap onada ni toca la cua', () => {
  const buit = { ...structuredClone(nivell1), esdeveniments: [] };
  const { ctx, api } = situacio({ hora: 20, minut: 52, nivell: buit });
  api.comprovarCalendari();
  assert.equal(api._cua.length, 0);
  assert.equal(ctx.estat.nivell.onada, 0);
});

test('8 · fora de la fase de joc (menú, victòria) no parla ningú', () => {
  const { ctx, api, emesos } = situacio({ hora: 20, minut: 52 });
  ctx.estat.nivell.fase = 'menu';
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), []);
});

test('9 · el rellotge del joc (no el real): la pausa atura també l’avís', async () => {
  const { nouContext } = await import('./arnes.mjs');
  const { Bucle, DT_FIX } = await import('../src/nucli/index.js');
  const { default: mod } = await import('../src/jugabilitat/onades.js');
  const { EV } = await import('../src/nucli/index.js');
  const ctx = nouContext();
  // Un nivell sense calendari d'avisos, per no dependre de les dades del Micalet.
  ctx.dades.nivell.esdeveniments = [];
  ctx.dades.nivell.onades = structuredClone(nivell1.onades);
  ctx.dades.nivell.excavadors = [];
  mod.init(ctx);
  ctx.iniciarPartida();
  const api = ctx.serveis.obtenir('joc.onades');
  const b = new Bucle(ctx, [mod]);
  const sent = [];
  // EV.MENTORA val 'mentora:dir' (el nom de l'esdeveniment no és el de la clau: no em
  // fie del nom, sinó de la constant del contracte).
  ctx.bus.on(EV.MENTORA, (d) => sent.push(d.clau));
  // 20:51 → 9 minuts per a les 21:00: res encara.
  ctx.estat.temps.segons = 51 * 5;
  b.pas(DT_FIX);
  assert.equal(sent.length, 0, 'a 9 minuts encara no');
  // 20:52 → −8: parla.
  ctx.estat.temps.segons = 52 * 5;
  b.pas(DT_FIX);
  assert.deepEqual(sent, ['mentora.onada.avis_previ']);
  // Pausa: el rellotge no es mou i no torna a parlar.
  ctx.pausar(true);
  for (let i = 0; i < 200; i++) b.pas(DT_FIX);
  assert.equal(sent.length, 1);
  ctx.pausar(false);
  ctx.estat.temps.segons = 56 * 5; // −4
  b.pas(DT_FIX);
  assert.deepEqual(sent, ['mentora.onada.avis_previ', 'mentora.onada.avis_imminent']);
});

// ── El salt del rellotge ─────────────────────────────────────────────────────────────────────
// Si la nit es reprén a mitjan camí (B10-03 guarda partida, o una prova forja `temps.segons`),
// el minut pot caure de colp dins dels dos llindars. Dir les dos bafarades seguides és pitjor
// que no dir-ne cap: el jugador llig dos voltes el mateix. Mana l'avís més urgent.
test('10 · un salt del rellotge a −4 minuts fa parlar UNA volta, la de −4', () => {
  const { api, emesos } = situacio({ hora: 21, minut: 30 });
  // L'onada de les 21:00 ja ha passat (si no, `comprovarCalendari` la voldria iniciar i no
  // és això el que es prova ací).
  api._onadesFetes.add(1);
  api.ctx.estat.nivell.onada = 1;
  // Del minut 30 al 41 dins de la mateixa onada (21:45): els dos llindars queden vençuts.
  api.ctx.estat.temps.minut = 41;
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_imminent'], 'només la de −4');
  // I no es repetix en els minuts que vénen.
  api.ctx.estat.temps.minut = 42;
  api.comprovarCalendari();
  api.ctx.estat.temps.minut = 43;
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_imminent']);
});

test('11 · el salt no impedix l’avís de la onada SEGÜENT (una volta per onada)', () => {
  const { api, emesos } = situacio({ hora: 21, minut: 41 });
  api._onadesFetes.add(1);
  api.ctx.estat.nivell.onada = 1;
  // Onada 2 (21:45) a −4: un avís.
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_imminent']);
  // Es tanca l'onada 2 i ve la 3 (22:30): el seu avís de −8 ha d'eixir igualment.
  api._onadesFetes.add(2);
  api.ctx.estat.nivell.onada = 2;
  api.ctx.estat.temps.hora = 22;
  api.ctx.estat.temps.minut = 22;
  api.comprovarCalendari();
  assert.deepEqual(claus(emesos), ['mentora.onada.avis_imminent', 'mentora.onada.avis_previ']);
});
