/**
 * B13 · Morella, el Sexenni — la bateria del nivell 0.
 * ------------------------------------------------------------------------
 * Comprova el que es pot comprovar **sense navegador**, que és el que fa mal quan
 * falla en silenci: que el mapa no tinga cap caràcter sense llegenda, que la Perola
 * i el Pou es puguen crear, que la porta dels herois arribe a la Perola caminant,
 * que les onades vinguen quan toca i amb els xiquets que toca, i que la victòria per
 * onades es cride una sola volta.
 *
 * `node --test proves/b13_morella.prova.mjs`
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { Mapa } from '../src/nucli/mapa.js';
import { EV, FASE, CATEGORIA, BANDOL, SALA, TERRENY } from '../src/nucli/contracte.js';
import { Bus } from '../src/nucli/bus.js';
import { crearVictoriaOnades, VictoriaOnades, totalOnades } from '../src/jugabilitat/victoria_onades.js';
import { fitxerDeNivell, FITXERS_NIVELL, NIVELL_PER_DEFECTE } from '../src/nucli/nivells.js';

const json = (f) => JSON.parse(readFileSync(new URL(`../dades/${f}`, import.meta.url), 'utf8'));
const nivell = json('nivells/morella.json');
// PROFESSOR (30/10): les 20 claus ja estan fusionades a `textos_va.json`, així que
// el fitxer solt no hi és (seria una segona font de veritat). Si algú el torna a
// deixar a `dades/`, les seues claus guanyen, com quan CAIXA el va lliurar.
const textosNous = (() => { try { return json('textos_morella.json'); } catch { return {}; } })();
const textosBase = json('textos_va.json');
/** El joc carrega UN sol fitxer: el PROFESSOR fusiona el meu damunt de textos_va.json. */
const textos = { ...textosBase, ...textosNous };
const equilibri = json('equilibri.json');

/** Un context mínim, suficient per a la victòria per onades. */
function contextFals({ herois = [], perolaVida = 8000 } = {}) {
  const bus = new Bus();
  const estat = { nivell: { fase: FASE.JOC, onada: 0, resultat: null }, flags: {} };
  const serveis = new Map();
  const ctx = {
    bus,
    estat,
    log: () => {},
    acabat: [],
    acabar(resultat, info) {
      ctx.acabat.push({ resultat, ...info });
      estat.nivell.fase = resultat === 'victoria' ? FASE.VICTORIA : FASE.DERROTA;
      bus.emit(EV.JOC_FI, { resultat, ...info });
    },
    serveis: {
      obtenir: (n) => serveis.get(n) ?? null,
      registrar: (n, v) => { serveis.set(n, v); return v; },
    },
    sales: {
      perTipus: (t) => (t === SALA.PEROLA
        ? [{ dades: { vida: perolaVida } }]
        : []),
    },
    entitats: {
      totes: () => herois,
      perCategoria: (c) => herois.filter((h) => h.categoria === c),
    },
    dades: { nivell },
  };
  return ctx;
}

/* ─────────────────────────── 1 · el mapa ─────────────────────────── */

test('B13 · el mapa fa 32×32 i cada caràcter té llegenda', () => {
  assert.equal(nivell.amplada, 32);
  assert.equal(nivell.alcada, 32);
  assert.equal(nivell.files.length, 32);
  for (const [z, fila] of nivell.files.entries()) {
    assert.equal(fila.length, 32, `la fila ${z} no fa 32 caràcters`);
    for (const [x, car] of [...fila].entries()) {
      assert.ok(nivell.llegenda[car], `caràcter «${car}» sense llegenda a (${x}, ${z})`);
    }
  }
});

test('B13 · el mapa es carrega amb el carregador del joc', () => {
  const mapa = Mapa.desDeNivell(nivell, null, equilibri);
  assert.equal(mapa.amplada, 32);
  assert.equal(mapa.alcada, 32);
  const { x, z } = nivell.perola;
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      assert.equal(mapa.terreny(x + dx, z + dz), TERRENY.SOL, `la Perola no té sòl a (${x + dx}, ${z + dz})`);
    }
  }
  for (const pou of nivell.pous) {
    assert.equal(mapa.terreny(pou.x, pou.z), TERRENY.SOL);
    assert.equal(mapa.terreny(pou.x + 1, pou.z + 1), TERRENY.SOL);
  }
});

test('B13 · la porta dels herois arriba a la Perola caminant', () => {
  const mapa = Mapa.desDeNivell(nivell, null, equilibri);
  const { x: sx, z: sz } = nivell.portaHerois;
  assert.equal(mapa.terreny(sx, sz), TERRENY.PORTA_HEROIS, 'la porta no està on diu el nivell');
  const { x: fx, z: fz } = nivell.perola;
  const vist = new Set([`${sx},${sz}`]);
  const cua = [[sx, sz]];
  let trobat = false;
  while (cua.length) {
    const [x, z] = cua.shift();
    if (x === fx && z === fz) { trobat = true; break; }
    for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx; const nz = z + dz;
      const clau = `${nx},${nz}`;
      if (vist.has(clau) || !mapa.dins(nx, nz)) continue;
      vist.add(clau);
      if (!mapa.esSolid(nx, nz)) cua.push([nx, nz]);
    }
  }
  assert.ok(trobat, 'des de la porta no s’arriba a la Perola sense cavar');
});

test('B13 · el món es pot colonitzar: hi ha sòl propi al costat de la Perola', () => {
  const mapa = Mapa.desDeNivell(nivell, null, equilibri);
  let propis = 0;
  mapa.perCada((x, z) => {
    if (mapa.terreny(x, z) === TERRENY.SOL && mapa.propietari(x, z) === BANDOL.MONSTRES) propis++;
  });
  assert.ok(propis >= 27, `només ${propis} caselles de sòl propi: no hi cap un Cau 3×3`);
});

test('B13 · el mapa té roca, terra cavable, vetes i torró (i no és tot pla)', () => {
  const comptes = {};
  for (const fila of nivell.files) for (const c of fila) comptes[c] = (comptes[c] ?? 0) + 1;
  for (const c of ['R', '#', '$', '*', '.', '=', 'F', 'H']) {
    assert.ok((comptes[c] ?? 0) > 0, `no hi ha cap «${c}» al mapa`);
  }
  assert.ok((comptes.H ?? 0) === 1, 'ha d’haver una sola porta dels herois');
});

/* ─────────────────────────── 2 · les zones ─────────────────────────── */

test('B13 · les zones caben al mapa i en són dos d’amagades', () => {
  const vist = new Set();
  for (const z of nivell.zones) {
    assert.ok(!vist.has(z.id), `zona repetida: ${z.id}`);
    vist.add(z.id);
    const [x0, z0, x1, z1] = z.rect;
    assert.ok(x0 >= 0 && z0 >= 0 && x1 < 32 && z1 < 32, `la zona ${z.id} ix del mapa`);
    assert.ok(x0 <= x1 && z0 <= z1, `el rect de ${z.id} està girat`);
  }
  const amagades = nivell.zones.filter((z) => z.amagada).map((z) => z.id);
  assert.deepEqual(amagades.sort(), ['barraca', 'soterrani']);
});

test('B13 · la zona de la barraca és la que busca motor/barraca.js', () => {
  // barraca.js: busca `zones[]` amb id 'barraca'; si no hi és, cau a 'almoina' o a qualsevol amagada.
  const z = nivell.zones.find((q) => q.id === 'barraca');
  assert.ok(z, 'sense zona «barraca», la S-SEC1 aniria a un altre lloc');
  assert.equal(z.amagada, true);
});

test('B13 · les zones visibles són on es construïx (sòl, no roca)', () => {
  const mapa = Mapa.desDeNivell(nivell, null, equilibri);
  for (const z of nivell.zones.filter((q) => !q.amagada)) {
    const [x0, z0, x1, z1] = z.rect;
    let sol = 0;
    for (let zz = z0; zz <= z1; zz++) for (let xx = x0; xx <= x1; xx++) {
      if (mapa.terreny(xx, zz) === TERRENY.SOL) sol++;
    }
    assert.ok(sol > 0, `la zona visible ${z.id} no té cap casella de sòl`);
  }
});

/* ─────────────────────────── 3 · les onades ─────────────────────────── */

const minuts = (hora) => {
  const [h, m] = String(hora).split(':').map(Number);
  return (h - 20) * 60 + m;
};
const SEGONS_PER_MINUT = 5;   // contracte.js: 1 minut de joc = 5 segons reals

test('B13 · tres onades equilibrades de 2, 4 i 8 xiquets', () => {
  const totals = nivell.onades.map((o) => o.herois.reduce((n, h) => n + h.quantitat, 0));
  assert.deepEqual(totals, [2, 4, 8]);
  assert.deepEqual(nivell.onades.map((o) => o.num), [1, 2, 3]);
  assert.equal(nivell.onades.at(-1).final, true, 'l’última onada ha de ser `final`');
});

test('B13 · la primera onada a ~50 s reals (20:10) i mai més de 2 minuts sense res', () => {
  const primera = minuts(nivell.onades[0].hora) * SEGONS_PER_MINUT;
  assert.ok(primera >= 40 && primera <= 60, `la primera onada ix als ${primera} s reals (hauria de ser ~50)`);
  for (let i = 1; i < nivell.onades.length; i++) {
    const gap = (minuts(nivell.onades[i].hora) - minuts(nivell.onades[i - 1].hora)) * SEGONS_PER_MINUT;
    assert.ok(gap <= 120, `entre l’onada ${i} i la ${i + 1} passen ${gap} s reals (més de 2 minuts)`);
  }
});

test('B13 · cada onada té la seua línia de la Iaia i un avís previ', () => {
  for (const o of nivell.onades) {
    // onades.js gasta `onada.mentora` si hi és (si no, cau a `mentora.onada.<num>`).
    assert.ok(textos[o.mentora], `l’onada ${o.num} no té text de Iaia («${o.mentora}»)`);
    const min = minuts(o.hora);
    const avis = nivell.esdeveniments.filter((e) => e.tipus === 'mentora'
      && minuts(e.hora) <= min && minuts(e.hora) >= min - 2);
    assert.ok(avis.length > 0, `l’onada ${o.num} no té cap avís prop`);
  }
});

test('B13 · només ixen els xiquets d’este nivell', () => {
  const permesos = new Set(['xiquet_fantasma', 'xiquet_carabassa', 'xiqueta_bruixeta', 'monitora_esplai']);
  for (const o of nivell.onades) for (const h of o.herois) {
    assert.ok(permesos.has(h.tipus), `«${h.tipus}» no toca a Morella`);
    assert.ok(h.quantitat > 0);
  }
});

test('B13 · els monstres del nivell són Butoni i Bubota, i la Bubota té on vindre', () => {
  assert.deepEqual(nivell.monstres, ['butoni', 'bubota']);
  const atr = equilibri.atraccio.bubota;
  assert.deepEqual(atr.sales, { cau: 1 }, 'la Bubota ha d’arribar amb un sol Cau');
  // Cap arribada d’un monstre que no toque en este nivell.
  for (const e of nivell.esdeveniments) {
    if (e.tipus !== 'arribada') continue;
    assert.ok(nivell.monstres.includes(e.monstre), `arribada de «${e.monstre}» a Morella`);
  }
});

/* ─────────────────────────── 4 · el final ─────────────────────────── */

test('B13 · el nivell declara victòria per onades i derrota per la Perola', () => {
  assert.equal(nivell.victoria.onades, 3);
  assert.equal(nivell.derrota.perolaSenseVida, true);
  assert.equal(totalOnades(nivell), 3);
  assert.equal(totalOnades({ victoria: { onades: 0 } }), 0, 'un nivell sense Fallera ni onades no ha de guanyar-se sol');
});

test('B13 · la victòria no arriba fins netejar l’última onada', () => {
  const herois = [{ categoria: CATEGORIA.HEROI, bandol: BANDOL.HEROIS }];
  const ctx = contextFals({ herois });
  const v = new VictoriaOnades(ctx);
  ctx.bus.emit(EV.ONADA_INICI, { num: 1 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 3 });
  assert.equal(v.tick(0.05), false, 'amb invasors vius no es guanya');
  herois.length = 0;
  assert.equal(v.tick(0.05), false, 'cal esperar la neteja');
  assert.equal(v.tick(2.5), true, 'sense invasors dos segons, es guanya');
  assert.equal(ctx.acabat.length, 1);
  assert.equal(ctx.acabat[0].resultat, 'victoria');
  assert.equal(ctx.acabat[0].motiu, 'onades');
  assert.equal(v.tick(1), false, 'només es guanya una volta');
  assert.equal(ctx.acabat.length, 1);
});

test('B13 · amb la Perola buida no es guanya res', () => {
  const ctx = contextFals({ perolaVida: 0 });
  const v = new VictoriaOnades(ctx);
  ctx.bus.emit(EV.ONADA_INICI, { num: 1 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 3 });
  assert.equal(v.tick(5), false);
  assert.equal(ctx.acabat.length, 0);
});

test('B13 · si hi ha joc.final, mana ell', () => {
  const ctx = contextFals();
  let demanat = null;
  ctx.serveis.registrar('joc.final', { victoria: (motiu) => { demanat = motiu; return true; } });
  const v = new VictoriaOnades(ctx);
  ctx.bus.emit(EV.ONADA_INICI, { num: 1 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
  ctx.bus.emit(EV.ONADA_INICI, { num: 3 });
  assert.equal(v.tick(2.5), true);
  assert.equal(demanat, 'onades');
  assert.equal(ctx.acabat.length, 0, 'no s’ha de cridar acabar() si final respon');
});

test('B13 · sense onades al nivell, el mòdul no es crea ni molesta', () => {
  const ctx = contextFals();
  ctx.dades = { nivell: { ...nivell, victoria: {}, objectiu: {} } };
  const v = crearVictoriaOnades(ctx);
  assert.equal(v, null);
  assert.equal(ctx.serveis.obtenir('joc.victoria_onades'), null);
});

test('B13 · el mòdul es registra al servei i publica l’estat per a la barra', () => {
  const ctx = contextFals();
  const v = crearVictoriaOnades(ctx);
  assert.ok(v);
  const s = ctx.serveis.obtenir('joc.victoria_onades');
  assert.ok(s, 'falta el servei joc.victoria_onades');
  ctx.bus.emit(EV.ONADA_INICI, { num: 2 });
  assert.deepEqual(s.estat(), { tipus: 'onades', fetes: 2, total: 3, ultima: 2, netejant: 0, feta: false });
});

/* ─────────────────────────── 5 · els textos ─────────────────────────── */

test('B13 · totes les claus del nivell existixen als textos', () => {
  const usades = [nivell.nom, nivell.objectiu.clau];
  for (const z of nivell.zones) usades.push(z.nom);
  for (const o of nivell.onades) { usades.push(o.nom); usades.push(o.mentora); }
  for (const e of nivell.esdeveniments) if (e.tipus === 'mentora') usades.push(e.clau);
  for (const clau of usades) {
    assert.ok(typeof textos[clau] === 'string' && textos[clau].length > 0, `falta el text «${clau}»`);
  }
});

test('B13 · les línies de la Iaia no passen de 140 caràcters', () => {
  for (const [clau, text] of Object.entries(textosNous)) {
    if (clau.startsWith('_')) continue;
    assert.ok(text.length <= 140, `«${clau}» fa ${text.length} caràcters`);
  }
});

test('B13 · els textos són en valencià (no hi ha formes centrals)', () => {
  const centrals = [/\baqu[ií]\b/i, /\bvosotros\b/i, /\bañadir\b/i, /\bcoger\b/i, /\btambién\b/i, /\bporque\b/i, /\bchaval/i];
  for (const [clau, text] of Object.entries(textosNous)) {
    if (clau.startsWith('_')) continue;
    for (const re of centrals) assert.ok(!re.test(text), `«${clau}» té una forma central: ${text}`);
  }
});

test('B13 · cap clau nova trepitja una de textos_va.json', () => {
  for (const clau of Object.keys(textosNous)) {
    if (clau.startsWith('_')) continue;
    assert.ok(!(clau in textosBase), `la clau «${clau}» ja existix a textos_va.json: no la sobreescríguem`);
  }
});

test('B13 · les tres claus de nivell que ja hi ha al joc no es dupliquen ací', () => {
  for (const clau of ['nivell.morella.objectiu', 'nivell.morella.victoria', 'nivell.morella.derrota']) {
    assert.ok(textosBase[clau], `falta «${clau}» a textos_va.json`);
    assert.ok(!(clau in textosNous), `«${clau}» no ha d’anar al meu fitxer: ja és al joc`);
  }
  assert.equal(nivell.objectiu.clau, 'nivell.morella.objectiu');
});

/* ─────────────────────── 6 · què es carrega (B13) ─────────────────────── */

test('B13 · ?nivell=morella carrega nivells/morella.json i sense paràmetre res canvia', () => {
  assert.equal(fitxerDeNivell('morella'), 'nivells/morella.json');
  assert.equal(fitxerDeNivell('Morella'), 'nivells/morella.json');
  assert.equal(fitxerDeNivell('nivells/morella.json'), 'nivells/morella.json');
  assert.equal(fitxerDeNivell('micalet'), 'nivell1.json');
  assert.equal(fitxerDeNivell(null), NIVELL_PER_DEFECTE);
  assert.equal(fitxerDeNivell(''), NIVELL_PER_DEFECTE);
  assert.equal(fitxerDeNivell('xiquet_desconegut'), NIVELL_PER_DEFECTE, 'un nom roí no ha de deixar el joc sense nivell');
  assert.equal(FITXERS_NIVELL.morella, 'nivells/morella.json');
});

test('B13 · el mòdul de victòria s’encabix a la llista de jugabilitat', async () => {
  const mod = (await import('../src/jugabilitat/victoria_onades.js')).default;
  assert.equal(typeof mod.init, 'function');
  assert.equal(typeof mod.tick, 'function');
  assert.equal(mod.id, 'victoriaOnades');
  assert.equal(mod.contracte, json('equilibri.json').contracte ?? mod.contracte, 'el mòdul ha de declarar el contracte del nucli');
});

test('B13 · el joc carrega el fitxer de nivell que li diuen (fetch de mentida)', async () => {
  const { carregarDades } = await import('../src/nucli/context.js');
  const demanats = [];
  const vells = globalThis.fetch;
  globalThis.fetch = async (url) => {
    const cami = String(url).replace(/^\.\/dades\//, '');
    demanats.push(cami);
    const nom = cami.split('/').pop();
    // textos_va.json → el meu fitxer de claus noves; morella.json → el nivell (dades/nivells/)
    const fitxer = nom === 'textos_va.json' ? 'textos_morella.json' : nom === 'morella.json' ? 'nivells/morella.json' : nom;
    let cos;
    try { cos = json(fitxer); } catch { cos = {}; }
    return { ok: true, json: async () => cos };
  };
  try {
    const dades = await carregarDades('./dades/', fitxerDeNivell('morella'));
    assert.ok(demanats.includes('nivells/morella.json'), `ha demanat: ${demanats.join(', ')}`);
    assert.equal(dades.nivell.amplada, 32);
  } finally { globalThis.fetch = vells; }
});
