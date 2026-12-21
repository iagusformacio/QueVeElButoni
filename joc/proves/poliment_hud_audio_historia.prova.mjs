import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, statSync } from 'node:fs';
import { nouContext } from './arnes.mjs';
import alertes from '../src/contingut/ui/alertes.js';
import musica from '../src/contingut/so/musica.js';
import { register } from 'node:module';
import { EV } from '../src/nucli/contracte.js';
import contingut from '../src/contingut/index.js';
import menus from '../src/contingut/ui/menus.js';
import finalUi from '../src/contingut/ui/final.js';

register('./_resol_three.mjs', import.meta.url);
const { crearMoble, alliberarMobles } = await import('../src/art/mobles/index.js');

const arrel = new URL('../', import.meta.url);
const llig = (ruta) => readFileSync(new URL(ruta, arrel), 'utf8');

function crearNode(tag, id = '') {
  const listeners = {};
  const classes = new Set();
  return {
    tagName: tag.toUpperCase(),
    id,
    type: '',
    className: '',
    textContent: '',
    hidden: false,
    children: [],
    style: {},
    dataset: {},
    attributes: {},
    classList: {
      add: (...xs) => xs.forEach((x) => classes.add(x)),
      remove: (...xs) => xs.forEach((x) => classes.delete(x)),
      toggle: (x, v) => (v ? classes.add(x) : classes.delete(x)),
      contains: (x) => classes.has(x),
    },
    setAttribute(k, v) { this.attributes[k] = v; },
    appendChild(n) { this.children.push(n); n.parentNode = this; return n; },
    replaceChildren(...xs) { this.children = xs; },
    addEventListener(ev, fn) { (listeners[ev] ??= []).push(fn); },
    click() { for (const fn of listeners.click ?? []) fn({ target: this }); },
  };
}

test('CSS · arranjament.css protegeix minimapa i Iaia a tota alçària d’escriptori', () => {
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment HUD v2/);
  assert.match(arr, /@media \(min-width: 901px\)\s*\{\s*#ui \.fets-panell\s*\{\s*width:\s*min\(980px,\s*calc\(100vw - 410px\)\)\s*!important;/);
  assert.match(arr, /#ui \.fets-iaia\s*\{[\s\S]*max-width:\s*min\(22rem,\s*calc\(100vw - 2rem\)\)\s*!important;/);
});

test('Alertes · sac_ple no es duplica encara que arribe des de coordenades distintes', () => {
  const ctx = nouContext();
  const contenidor = crearNode('div', 'fets-alertes');
  ctx.doc = {
    getElementById: (id) => (id === 'fets-alertes' ? contenidor : null),
    createElement: (tag) => crearNode(tag),
  };
  const mod = Object.create(alertes);
  mod.init(ctx);

  mod.rebre({ tipus: 'sac_ple', x: 10, z: 12 });
  mod.rebre({ tipus: 'sac_ple', x: 14, z: 16 });
  assert.equal(mod.actives.length, 1);
  assert.equal(mod.actives[0].vegades, 2);
  assert.equal(mod.actives[0].x, 14);
  assert.equal(mod.actives[0].z, 16);
  assert.equal(contenidor.children.length, 1);
});

test('Música · primer gest desbloqueja servei.so abans de posar la pista i suporta ?jugar', () => {
  const antWindow = globalThis.window;
  const antLocation = globalThis.location;
  const llistes = {};
  globalThis.window = {
    addEventListener(nom, fn) { (llistes[nom] ??= new Set()).add(fn); },
    removeEventListener(nom, fn) { llistes[nom]?.delete(fn); },
  };
  try {
    globalThis.location = { search: '' };
    let desbloquejat = 0;
    const servei = {
      motor: { audio: { state: 'suspended', resume() {} }, ara: () => 0 },
      volum() {},
      desbloquejar() { desbloquejat += 1; },
    };
    const ctx = { bus: { on() {} }, serveis: { obtenir: () => servei } };
    const mod = Object.create(musica);
    mod.init(ctx);
    assert.equal(mod._esperantGest, true);

    for (const fn of [...(llistes.pointerdown ?? [])]) fn({});
    assert.equal(desbloquejat, 1);
    assert.equal(mod._esperantGest, false);
    assert.equal(mod.pista, 'menu');

    // Mode ?jugar: no bloqueja _esperantGest, però enganxa desbloqueig al primer gest.
    for (const k of Object.keys(llistes)) delete llistes[k];
    globalThis.location = { search: '?jugar' };
    let audio = null;
    const serveiJugar = {
      motor: {
        get audio() { return audio; },
        busMusica: {},
        ara: () => 0,
      },
      volum() {},
      desbloquejar() {
        audio = { state: 'running', currentTime: 0, createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {} }, connect() {} }) };
      },
    };
    const modJugar = Object.create(musica);
    modJugar.init({ bus: { on() {} }, serveis: { obtenir: () => serveiJugar } });
    assert.notEqual(modJugar._esperantGest, true);
    modJugar.posar('calma');
    assert.equal(modJugar.pista, 'calma');
    assert.equal(modJugar.capa, null);

    for (const fn of [...(llistes.click ?? [])]) fn({});
    assert.ok(audio, 'ha d’haver desbloquejat l’AudioContext en el primer clic');
    assert.ok(modJugar.capa, 'ha d’activar la pista pendent en desbloquejar');
  } finally {
    globalThis.window = antWindow;
    globalThis.location = antLocation;
  }
});

test('Mode Història · _pobleHistoriaSeguent avança de Morella a Peníscola i final.js mostra botó directe', () => {
  const ctx = nouContext();
  ctx.dades.campanya = {
    nivells: [
      { id: 'morella', nom: 'Morella · el Sexenni', desbloqueja: 'peniscola' },
      { id: 'peniscola', nom: "Peníscola · l'Ermitana", desbloqueja: 'castello' },
    ],
  };
  ctx.dades.progresCampanya = { guanyats: [] };

  const modMenus = Object.create(menus);
  modMenus.ctx = ctx;
  assert.equal(modMenus._pobleHistoriaSeguent()?.id, 'morella');

  ctx.dades.progresCampanya = { guanyats: ['morella'] };
  assert.equal(modMenus._pobleHistoriaSeguent()?.id, 'peniscola');

  // Pantalla final de Morella: ha de mostrar #fets-final-seguent cap a Peníscola.
  const pantalla = crearNode('div', 'fets-pantalla');
  ctx.doc = {
    getElementById: (id) => (id === 'fets-pantalla' ? pantalla : null),
    createElement: (t) => crearNode(t),
  };
  ctx.dades.nivell = { id: 'morella', perola: { x: 24, z: 24 } };
  ctx.estat.nivell.id = 'morella';
  ctx.serveis.registrar('ui', { registrarPantalla: () => {}, mostrar: () => {} });

  finalUi.init(ctx);
  finalUi.pintar({ resultat: 'victoria', bunyols: 3, estrelles: 3 });

  const buscar = (n, fn) => {
    const res = [];
    if (fn(n)) res.push(n);
    for (const f of n.children ?? []) res.push(...buscar(f, fn));
    return res;
  };
  const botoSeguent = buscar(pantalla, (n) => n.id === 'fets-final-seguent')[0];
  assert.ok(botoSeguent, 'ha d’aparéixer el botó cap al poble següent');
  assert.match(botoSeguent.textContent, /Peníscola/);
});

test('Crèdits · IAgus Formació, YouTube i contacte apareixen a textos_va.json i a pintarCredits', () => {
  const textos = JSON.parse(llig('dades/textos_va.json'));
  assert.equal(textos['credits.musica_enllac'], 'https://www.youtube.com/@iagusformacio');
  assert.match(textos['credits.contacte'] ?? '', /iagusformacio@gmail\.com/);
  assert.match(textos['credits.impuls'] ?? '', /IAgus Formació/);

  const ctx = nouContext();
  const cos = crearNode('div', 'cos');
  ctx.doc = {
    getElementById: () => null,
    createElement: (tag) => crearNode(tag),
  };
  const mod = Object.create(menus);
  mod.ctx = ctx;
  mod.doc = ctx.doc;
  mod.servei = { mostrar() {}, tancar() {} };
  mod.pintarCredits(cos, (k, p) => ctx.t(k, p));

  const buscar = (n, fn) => {
    const res = [];
    if (fn(n)) res.push(n);
    for (const f of n.children ?? []) res.push(...buscar(f, fn));
    return res;
  };
  const enllacos = buscar(cos, (n) => n.tagName === 'A');
  assert.ok(enllacos.some((a) => a.href === 'https://www.youtube.com/@iagusformacio' && /IAgus Formació/.test(a.textContent)));
  const parafs = buscar(cos, (n) => n.tagName === 'P');
  assert.ok(parafs.some((p) => /iagusformacio@gmail\.com/.test(p.textContent)));
});

test('Analítica · index.html inclou GoatCounter i contingut/index.js registra partides sense trencar en offline', () => {
  const html = llig('index.html');
  assert.match(html, /data-goatcounter="https:\/\/butoni\.goatcounter\.com\/count"/);
  assert.match(html, /https:\/\/gc\.zgo\.at\/count\.js/);
  assert.match(html, /pwa\/installada/);

  const antWindow = globalThis.window;
  const enviats = [];
  globalThis.window = { goatcounter: { count: (d) => enviats.push(d) } };
  try {
    const ctx = nouContext();
    ctx.config.prova = false;
    ctx.dades.nivell = { id: 'morella' };
    ctx.estat.nivell.id = 'morella';
    const baseMod = Object.create(contingut[0]);
    baseMod.ctx = ctx;
    baseMod._desubscriure = [];
    baseMod.servei = { _pantalla: 'menu', _pantalles: new Map(), mostrar() {}, bestiari() {}, tancar() {}, pestanya() {} };
    baseMod.el = {};
    baseMod._escoltar(ctx);

    ctx.bus.emit(EV.JOC_INICI, {});
    ctx.bus.emit(EV.JOC_FI, { resultat: 'victoria' });
    assert.deepEqual(
      enviats.map((e) => [e.path, e.event]),
      [['partida/inici/morella', true], ['partida/victoria/morella', true]],
    );

    // Sense GoatCounter (offline / bloquejat): no ha de llançar mai.
    delete globalThis.window.goatcounter;
    ctx.bus.emit(EV.JOC_FI, { resultat: 'derrota' });
  } finally {
    globalThis.window = antWindow;
  }
});

test('Mobles 3D · tots els mobles de sales tenen base a terra, triangles vàlids i zero NaNs', () => {
  const nomSales = [
    'jac_palla',
    'forn_bunyols',
    'sac_jute',
    'barra_bar',
    'paret_trinquet',
    'prestatgeria',
    'banc_taller',
    'cadira_raco',
  ];
  try {
    for (const nom of nomSales) {
      const malla = crearMoble(nom);
      const geom = malla.geometry;
      geom.computeBoundingBox();
      const bb = geom.boundingBox;
      const pos = geom.attributes.position.array;
      for (let i = 0; i < pos.length; i++) {
        assert.ok(Number.isFinite(pos[i]), `${nom}: vèrtex no finit`);
      }
      assert.ok(Math.abs(bb.min.y) <= 0.02, `${nom}: min.y=${bb.min.y} ha d'estar arran de terra`);
      const alcada = bb.max.y - bb.min.y;
      assert.ok(alcada >= 0.45 && alcada <= 2.0, `${nom}: alçària fora de rang (${alcada})`);
      const triangles = geom.index ? geom.index.count / 3 : geom.attributes.position.count / 3;
      assert.ok(triangles >= 200 && triangles <= 6500, `${nom}: triangles=${triangles}`);
    }
  } finally {
    alliberarMobles();
  }
});

test('Arquitectura i Criatures 3D · geometries finites i esquelets nets', async () => {
  try {
    for (const [nom, minAlt] of [['torxa', 0.4], ['columna_romana', 0.9], ['micalet', 2.4]]) {
      const malla = crearMoble(nom);
      const geom = malla.geometry;
      geom.computeBoundingBox();
      const bb = geom.boundingBox;
      assert.ok(bb.max.y - bb.min.y >= minAlt, `${nom} massa baix`);
      for (const v of geom.attributes.position.array) assert.ok(Number.isFinite(v));
    }
  } finally {
    alliberarMobles();
  }

  const criatures = [
    ['bubota', 'crearBubota', 'alliberarBubota'],
    ['bruixa', 'crearBruixa', 'alliberarBruixa'],
    ['home_del_sac', 'crearHomeDelSac', 'alliberarHomeDelSac'],
    ['xiquet_fantasma', 'crearXiquetFantasma', 'alliberarXiquetFantasma'],
    ['xiquet_carabassa', 'crearXiquetCarabassa', 'alliberarXiquetCarabassa'],
    ['xiqueta_bruixeta', 'crearXiquetaBruixeta', 'alliberarXiquetaBruixeta'],
  ];
  for (const [fitxer, crearNom, alliberarNom] of criatures) {
    const mod = await import(`../src/art/criatures/${fitxer}.js`);
    const inst = mod[crearNom]();
    try {
      const skin = inst.objecte.getObjectByProperty('isSkinnedMesh', true);
      assert.ok(skin, `${fitxer} sense SkinnedMesh`);
      const pos = skin.geometry.attributes.position.array;
      for (let i = 0; i < pos.length; i++) assert.ok(Number.isFinite(pos[i]));
      inst.actualitzar(0.05, { anim: 'repos' });
    } finally {
      inst.destruir();
      mod[alliberarNom]();
    }
  }
});

test('Cançó completa i calma instrumental · pistes d’atac encadenen 4 parts i calma usa MP3 instrumental', async () => {
  const { PISTES, urlAudioMusica } = await import('../src/contingut/so/musica.js');
  for (const clau of ['intro_joc', 'combat']) {
    assert.equal(PISTES[clau].llista.length, 4, `${clau} ha d'incloure les 4 parts`);
  }
  assert.equal(PISTES.calma.fitxer, 'butoni_calma_instrumental.mp3');
  assert.equal(PISTES.calma.bucle, true);
  assert.equal(PISTES.calma.llista, undefined);
  const infoCalma = statSync(new URL(urlAudioMusica(PISTES.calma.fitxer)));
  assert.ok(infoCalma.size > 100_000 && infoCalma.size < 5_000_000, `mida fora de rang: ${infoCalma.size}`);
  const fonsCreats = [];
  const audio = {
    currentTime: 0,
    decodeAudioData: async () => ({}),
    createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => {
      const f = { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
      fonsCreats.push(f);
      return f;
    },
  };
  const mod = Object.create(musica);
  mod._esperantGest = false;
  mod.pista = 'intro_joc';
  mod._canvi = 1;
  mod.ctx = { log() {} };
  mod.motor = { audio, busMusica: {} };
  mod._fitxersActius = new Set();
  mod._buffers = new Map(PISTES.intro_joc.llista.map((f, i) => [urlAudioMusica(f), { id: i }]));
  mod._buffersPendents = new Map();

  mod._reproduirFitxer('intro_joc', mod._buffers.get(urlAudioMusica(PISTES.intro_joc.llista[0])), 1, 0);
  assert.equal(fonsCreats.length, 1);
  assert.equal(fonsCreats[0].loop, false);
  fonsCreats[0].onended();
  await new Promise((r) => setTimeout(r, 15));
  assert.equal(fonsCreats.length, 2, 'onended ha de passar automàticament a la segona part');
  assert.equal(fonsCreats[1].buffer.id, 1);
});

test('Pou de Morella · Bubota ix pel costat de la Perola i camina cap dins', async () => {
  const { crearContext, Bucle } = await import('../src/nucli/index.js');
  const { default: jugabilitat } = await import('../src/jugabilitat/index.js');
  const { BANDOL, MONSTRE, SALA } = await import('../src/nucli/contracte.js');
  const equilibri = JSON.parse(llig('dades/equilibri.json'));
  const textos = JSON.parse(llig('dades/textos_va.json'));
  const bestiari = JSON.parse(llig('dades/bestiari.json'));
  const nivell = JSON.parse(llig('dades/nivells/morella.json'));

  const ctx = crearContext({ equilibri, nivell, textos, bestiari }, { prova: true, llavor: 11 });
  for (const m of jugabilitat) await m.init?.(ctx);
  const boucle = new Bucle(ctx, jugabilitat);
  ctx.iniciarPartida();

  const pouSala = ctx.sales.perTipus(SALA.POU)[0];
  ctx.mapa.posarPropietari(12, 17, BANDOL.MONSTRES);
  pouSala.propietari = BANDOL.MONSTRES;
  for (const c of pouSala.caselles) ctx.mapa.posarPropietari(c.x, c.z, BANDOL.MONSTRES);

  const pou = ctx.serveis.obtenir('joc.pou');
  const ent = pou.arribar(MONSTRE.BUBOTA);
  assert.ok(ent, 'la Bubota ha d’arribar pel Pou');
  assert.ok(Math.floor(ent.x) >= 12, `ha d’eixir mirant cap a la Perola (x=${ent.x}), mai darrere del Pou`);
  assert.ok(ent.dades.destiArribada, 'ha de tindre destí inicial per a eixir del Pou');

  const xInicial = ent.x;
  for (let i = 0; i < 60; i++) boucle.pas(0.05);
  assert.ok(ent.x > xInicial + 0.8, `la Bubota ha d’avançar cap a la sala (x0=${xInicial}, x=${ent.x})`);
});

test('Poliment HUD v3 · fitxa dreta sense xocar amb Iaia ni tutorial', () => {
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment HUD v3/);
  assert.match(arr, /#ui \.fets-iaia\s*\{[\s\S]*bottom:\s*0\.75rem\s*!important;/);
  assert.match(arr, /#ui:has\(\.fets-tut-objectiu\.visible\) \.fets-info\s*\{[\s\S]*right:\s*290px\s*!important;/);
  assert.match(arr, /#ui \.fets-iaia\.es-monstre \.fets-iaia-nom/);
});

test('Frases dels monstres · textos_va.json inclou el bunyol i tots els monstres', () => {
  const textos = JSON.parse(llig('dades/textos_va.json'));
  assert.ok(Array.isArray(textos['monstre.frase.gana']));
  assert.ok(textos['monstre.frase.gana'].includes('Tinc un buit que sols pot omplir un bon bunyol.'));
  for (const tipus of ['butoni', 'bubota', 'quarantamaula', 'bruixa', 'home_del_sac', 'dimoni_xicotet', 'moro_mussa']) {
    const clau = `monstre.frase.${tipus}`;
    assert.ok(Array.isArray(textos[clau]) && textos[clau].length >= 3, `falta ${clau}`);
  }
});

test('Iaia + Monstres · iaia.js mostra retrat i nom del monstre i restaura la Iaia en amagar', async () => {
  const { default: iaia } = await import('../src/contingut/ui/iaia.js');
  const antDoc = globalThis.document;
  const ui = crearNode('div', 'ui');
  const sub = {
    '#fets-iaia-bafarada': crearNode('div', 'fets-iaia-bafarada'),
    '#fets-iaia-text': crearNode('span', 'fets-iaia-text'),
    '#fets-iaia-cursor': crearNode('span', 'fets-iaia-cursor'),
    '.fets-iaia-nom': crearNode('div'),
    '#fets-iaia-retrat': Object.assign(crearNode('img', 'fets-iaia-retrat'), {
      src: '',
      alt: '',
      getAttribute(k) { return k === 'src' ? this.src : this.attributes[k]; },
    }),
  };
  globalThis.document = {
    getElementById: (id) => (id === 'ui' ? ui : null),
    createElement: (tag) => {
      const n = crearNode(tag);
      n.querySelector = (sel) => sub[sel] ?? null;
      return n;
    },
  };
  try {
    const ctx = nouContext();
    const mod = Object.create(iaia);
    mod.init(ctx);
    mod.mostrar({
      text: 'Tinc un buit que sols pot omplir un bon bunyol.',
      parlant: { tipus: 'quarantamaula', nom: 'Quarantamaula' },
    });
    assert.ok(mod.el.contenidor.classList.contains('es-monstre'));
    assert.equal(mod.el.nom.textContent, 'Quarantamaula');
    assert.match(mod.el.retrat.src, /retrat_quarantamaula\.webp$/);

    mod.amagar();
    assert.ok(!mod.el.contenidor.classList.contains('es-monstre'));
    assert.equal(mod.el.nom.textContent, ctx.t('mentora.nom'));
    assert.match(mod.el.retrat.src, /iaia_normal\.webp$/);
  } finally {
    globalThis.document = antDoc;
  }
});

test('Director · _fraseMonstre emet EV.MENTORA amb parlant i prioritza la gana', async () => {
  const { default: director } = await import('../src/contingut/mentora/director.js');
  const { BANDOL, CATEGORIA } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  const textos = JSON.parse(llig('dades/textos_va.json'));
  ctx.t = (clau) => (Array.isArray(textos[clau]) ? textos[clau][0] : (textos[clau] ?? clau));
  ctx.t.te = (clau) => clau in textos;
  ctx.t.llista = (clau) => (Array.isArray(textos[clau]) ? textos[clau] : (textos[clau] ? [textos[clau]] : []));

  const emesos = [];
  ctx.bus.on(EV.MENTORA, (d) => emesos.push(d));
  ctx.entitats.crear('quarantamaula', {
    categoria: CATEGORIA.MONSTRE, bandol: BANDOL.MONSTRES, x: 15, z: 15, dades: { gana: 60, son: 0 },
  });

  const mod = Object.create(director);
  mod.init(ctx);
  const ok = mod._fraseMonstre(ctx);
  assert.equal(ok, true);
  assert.equal(emesos.length, 1);
  assert.equal(emesos[0].clau, 'monstre.frase.gana');
  assert.deepEqual(emesos[0].parlant, { tipus: 'quarantamaula', nom: 'Quarantamaula' });
  assert.equal(emesos[0].text, 'Tinc un buit que sols pot omplir un bon bunyol.');
});

test('Precàrrega oficial · main.js precàrrega imatges i àudios principals abans d’obrir el menú', () => {
  const mainJs = llig('src/main.js');
  assert.match(mainJs, /const GOS_MS = 35000;/);
  assert.match(mainJs, /async function precarregarActiusOficials/);
  assert.match(mainJs, /pant_menu_fons_a\.webp/);
  assert.match(mainJs, /retrat_quarantamaula\.webp/);
  assert.match(mainJs, /butoni_calma_instrumental\.mp3/);
  assert.match(mainJs, /await precarregarActiusOficials\(/);
});

test('Menú principal · botó «Escoltar el tema del Butoni» reprodueix i atura el tema sencer', async () => {
  const { PISTES, urlAudioMusica } = await import('../src/contingut/so/musica.js');
  const textos = JSON.parse(llig('dades/textos_va.json'));
  assert.ok(textos['menu.tema_butoni']);
  assert.ok(textos['menu.tema_butoni.aturar']);

  // Comprovació de musica.js: reproduirTemaSencer / aturarTema / onFi
  const fonsCreats = [];
  const audio = {
    state: 'running',
    currentTime: 0,
    resume() {},
    decodeAudioData: async () => ({}),
    createGain: () => ({ gain: { setValueAtTime() {}, linearRampToValueAtTime() {}, cancelScheduledValues() {} }, connect() {}, disconnect() {} }),
    createBufferSource: () => {
      const f = { buffer: null, loop: false, connect() {}, disconnect() {}, start() {}, stop() {}, onended: null };
      fonsCreats.push(f);
      return f;
    },
  };
  const modMusica = Object.create(musica);
  modMusica.init({ bus: { on() {} }, log() {}, serveis: { obtenir: () => ({ motor: { audio, busMusica: {}, ara: () => 0 }, volum() {}, desbloquejar() {} }) } });
  modMusica._buffers = new Map(PISTES.intro_joc.llista.map((f, i) => [urlAudioMusica(f), { id: i }]));

  let acabat = 0;
  modMusica.reproduirTemaSencer(() => { acabat++; });
  assert.equal(modMusica.pista, 'intro_joc');
  assert.equal(modMusica.temaActiu(), true);
  modMusica.posar('menu');
  assert.equal(acabat, 1, 'canviar de pista ha de disparar el retorn onFi del botó');
  assert.equal(modMusica.temaActiu(), false);

  // Comprovació de menus.js: botó #fets-menu-tema
  const ctx = nouContext();
  ctx.t = (k) => textos[k] ?? k;
  let soActiu = false;
  let cridesPlay = 0;
  let cridesStop = 0;
  let cbGuardada = null;
  const serveiSo = {
    desbloquejar() {},
    temaActiu: () => soActiu,
    reproduirTemaSencer: (cb) => { cridesPlay++; soActiu = true; cbGuardada = cb; return true; },
    aturarTema: () => { cridesStop++; soActiu = false; },
  };
  ctx.serveis.registrar('so', serveiSo);
  const cap = crearNode('div');
  const ac = crearNode('div');
  const modMenus = Object.create(menus);
  modMenus.ctx = ctx;
  modMenus.doc = { getElementById: () => bTema, createElement: (tag) => crearNode(tag) };
  modMenus.servei = { mostrar() {}, tancar() {} };
  modMenus._estatImatges = new Map();
  modMenus._pintarMenuBlocs(cap, ac, (k) => ctx.t(k));

  const buscar = (n, fn) => {
    const res = [];
    if (fn(n)) res.push(n);
    for (const f of n.children ?? []) res.push(...buscar(f, fn));
    return res;
  };
  const bTema = buscar(ac, (n) => n.id === 'fets-menu-tema')[0];
  assert.ok(bTema, 'el botó del tema ha d’aparéixer al menú principal');
  assert.equal(bTema.textContent, textos['menu.tema_butoni']);
  bTema.click();
  assert.equal(cridesPlay, 1);
  assert.equal(bTema.textContent, textos['menu.tema_butoni.aturar']);
  bTema.click();
  assert.equal(cridesStop, 1);
  assert.equal(bTema.textContent, textos['menu.tema_butoni']);
  cbGuardada?.();
  assert.equal(bTema.textContent, textos['menu.tema_butoni']);
});

test('Pantalla completa · botoPantalla alterna fullscreen i apareix al menú principal i a la pausa', async () => {
  const { botoPantalla } = await import('../src/contingut/ui/hud.js');
  let entrat = 0;
  let eixit = 0;
  const doc = {
    fullscreenEnabled: true,
    fullscreenElement: null,
    documentElement: {
      async requestFullscreen(opts) {
        entrat++;
        assert.equal(opts?.navigationUI, 'hide');
        doc.fullscreenElement = doc.documentElement;
      },
    },
    async exitFullscreen() {
      eixit++;
      doc.fullscreenElement = null;
    },
    getElementById: () => null,
    createElement: (tag) => crearNode(tag),
  };
  const pare = crearNode('div');
  const boto = botoPantalla(doc, pare, false);
  assert.ok(boto, 'ha de crear el botó de pantalla completa');
  assert.equal(boto.textContent, 'Pantalla completa');
  boto.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(entrat, 1);
  assert.equal(boto.textContent, 'Eixir de pantalla completa');
  boto.click();
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(eixit, 1);
  assert.equal(boto.textContent, 'Pantalla completa');

  const ctx = nouContext();
  const cap = crearNode('div');
  const ac = crearNode('div');
  const pausaCos = crearNode('div');
  const modMenus = Object.create(menus);
  modMenus.ctx = ctx;
  modMenus.doc = doc;
  modMenus.servei = { mostrar() {}, tancar() {} };
  modMenus._estatImatges = new Map();
  modMenus._pintarMenuBlocs(cap, ac, (k) => ctx.t(k));
  modMenus.pintarPausa(pausaCos, (k) => ctx.t(k));
  const buscar = (n, fn) => [
    ...(fn(n) ? [n] : []),
    ...(n.children ?? []).flatMap((f) => buscar(f, fn)),
  ];
  assert.ok(buscar(ac, (n) => n.dataset?.butoniPantalla === 'text').length >= 1, 'menú principal ha de tindre Pantalla completa');
  assert.ok(buscar(pausaCos, (n) => n.dataset?.butoniPantalla === 'text').length >= 1, 'pausa ha de tindre Pantalla completa');
});

test('Minimapa · obert per defecte en primera visita i respecta preferència amagada', async () => {
  const { default: minimapa } = await import('../src/contingut/ui/minimapa.js');
  const antLS = globalThis.localStorage;
  const mapaLS = new Map();
  globalThis.localStorage = {
    getItem: (k) => (mapaLS.has(k) ? mapaLS.get(k) : null),
    setItem: (k, v) => mapaLS.set(k, String(v)),
  };
  const crearMock = () => {
    const amfit = crearNode('div', 'fets-minimapa');
    const boto = crearNode('button', 'fets-mapa-alterna');
    boto.querySelector = () => crearNode('span');
    const llenc = Object.assign(crearNode('canvas', 'fets-minimapa-llenc'), { getContext: () => null });
    const ctx = nouContext();
    ctx.doc = {
      getElementById: (id) => (id === 'fets-minimapa' ? amfit : id === 'fets-mapa-alterna' ? boto : id === 'fets-minimapa-llenc' ? llenc : null),
      createElement: (t) => crearNode(t),
    };
    return { ctx, amfit };
  };
  try {
    const primer = crearMock();
    minimapa.init(primer.ctx);
    assert.equal(primer.amfit.classList.contains('obert'), true, 'obert per defecte sense localStorage previ');

    mapaLS.set('butoni.minimapa.obert', '0');
    const segon = crearMock();
    minimapa.init(segon.ctx);
    assert.equal(segon.amfit.classList.contains('obert'), false, 'respecta preferència tancada');
  } finally {
    globalThis.localStorage = antLS;
  }
});

test('Poliment mòbil v2 · arranjament.css mostra botó de pantalla completa i nom parlant en mòbil', () => {
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment mòbil i pantalla completa v2/);
  assert.match(arr, /#ui\[data-mobil\]:not\(\.fets-menu-obert\) #fets-hud \.fets-hud-item\.interactiu > \[data-butoni-pantalla\]/);
  assert.match(arr, /#ui\[data-mobil\] \.fets-iaia \.fets-iaia-nom/);
});

test('Poliment v4 · tooltips ancorats, #fets-previsio, desselecció i selecció de criatures', async () => {
  const { default: panells } = await import('../src/contingut/ui/panells.js');
  const { MODE, MONSTRE, SALA } = await import('../src/nucli/contracte.js');
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment HUD i jugabilitat v4/);
  assert.match(arr, /#ui:not\(\[data-mobil\]\) #fets-panell\s*\{\s*transform:\s*translateZ\(0\);/);
  assert.match(arr, /left:\s*var\(--tip-x,\s*50%\)\s*!important;/);
  assert.match(arr, /#ui #fets-previsio/);

  const ctx = nouContext();
  ctx.estat.recursos.caramels = 200;
  ctx.estat.jugador.mode = MODE.SALA;
  ctx.estat.jugador.modeTipus = SALA.RONDALLES;
  const previsioEl = crearNode('div', 'fets-previsio');
  previsioEl.hidden = true;
  const cameres = [];
  const seleccionats = [];
  const modes = [];
  ctx.bus.on(EV.CAMERA_ANAR, (d) => cameres.push(d));
  ctx.serveis.registrar('motor', {
    casellaSotaCursor: () => ({ x: 5, z: 5 }),
    rectangleActual: () => ({ x0: 5, z0: 5, x1: 6, z1: 5 }),
  });
  const mod = Object.create(panells);
  mod.ctx = ctx;
  mod.doc = { createElement: (t) => crearNode(t) };
  mod.previsioEl = previsioEl;
  mod.cicleCriatura = new Map();
  mod.so = () => {};
  mod.servei = {
    posarMode: (m, t) => { modes.push({ m, t }); ctx.estat.jugador.mode = m; ctx.estat.jugador.modeTipus = t; },
    seleccionarInfo: (id) => seleccionats.push(id),
  };

  mod._pintarPrevisio();
  assert.equal(previsioEl.hidden, false);
  const txtPrevisio = (previsioEl.children ?? []).map((n) => n.textContent || (n.children ?? []).map((c) => c.textContent).join(' ')).join(' ');
  assert.match(txtPrevisio, /2 cas\./);
  assert.match(txtPrevisio, /Et falten/);
  assert.equal(previsioEl.classList.contains('sense-fons'), true);

  // Tornar a clicar l'eina activa torna a MODE.MA
  mod.clic({ categoria: 'sala', mode: MODE.SALA, tipus: SALA.RONDALLES }, false);
  assert.equal(modes[0]?.m, MODE.MA);
  assert.equal(modes[0]?.t, null);

  // Clicar una criatura va a la posició exacta i selecciona la fitxa .fets-info
  const ent = ctx.entitats.crear(MONSTRE.BUTONI, { x: 12.25, z: 14.75 });
  mod.clic({ categoria: 'monstre', tipus: MONSTRE.BUTONI }, false);
  assert.equal(cameres[0]?.x, 12.25);
  assert.equal(cameres[0]?.z, 14.75);
  assert.equal(seleccionats[0], ent.id);
});

test('Poliment v4 · comptador_sala amaga píndoles amb menú obert i evita solapament', async () => {
  const { ComptadorSala } = await import('../src/contingut/ui/comptador_sala.js');
  const { SALA, BANDOL } = await import('../src/nucli/contracte.js');
  const crearEl = (tag = 'div', id = '') => Object.assign(crearNode(tag, id), {
    offsetWidth: 160,
    offsetHeight: 28,
    _rect: { left: 0, right: 0, top: 0, bottom: 0, width: 0, height: 0 },
    getBoundingClientRect() { return this._rect; },
    querySelector() { return this._sub ??= crearEl('span'); },
  });
  const capa = crearEl('div', 'fets-comptador-sales');
  const ui = crearEl('div', 'ui');
  const pantalla = crearEl('div', 'fets-pantalla');
  const ctx = nouContext();
  ctx.doc = {
    documentElement: { clientWidth: 1280, clientHeight: 720 },
    body: { clientWidth: 1280, clientHeight: 720, appendChild() {} },
    head: { appendChild() {} },
    getElementById: (id) => (id === 'ui' ? ui : id === 'fets-pantalla' ? pantalla : null),
    querySelector: () => null,
    createElement: (t) => crearEl(t),
  };
  ctx.serveis.registrar('motor', {
    monAPantalla: () => ({ x: 500, y: 300, visible: true }),
  });
  const s1 = ctx.sales.crear(SALA.SAC, [{ x: 10, z: 10 }], BANDOL.MONSTRES);
  const s2 = ctx.sales.crear(SALA.RONDALLES, [{ x: 11, z: 10 }], BANDOL.MONSTRES);
  assert.ok(s1 && s2);
  const api = new ComptadorSala(ctx, { panell: false });
  api.capa = capa;
  const r1 = api.actualitzar(0);
  assert.equal(r1.projeccions.length, 2);
  const dy = Math.abs(r1.projeccions[0].y - r1.projeccions[1].y);
  assert.ok(dy >= 30, `les píndoles veïnes s'han d'apilar sense encavalcar-se (dy=${dy})`);

  ui.classList.add('fets-menu-obert');
  const r2 = api.actualitzar(0);
  assert.equal(r2.projeccions.length, 0, 'amb menú obert les píndoles han d’amagar-se');
  for (const el of api._pills.values()) assert.equal(el.hidden, true);
});

test('Poliment v4 · onada_cares és clicable cap a la porta, KeyG hi va i bestiari prioritza retrats nets', async () => {
  const { default: onadaCares } = await import('../src/contingut/ui/onada_cares.js');
  const { default: bestiari } = await import('../src/contingut/ui/bestiari.js');
  const ctx = nouContext();
  const cameres = [];
  ctx.bus.on(EV.CAMERA_ANAR, (d) => cameres.push(d));
  const porta = ctx.dades.nivell.portaHerois;

  const baseMod = contingut[0];
  baseMod.ctx = ctx;
  baseMod.servei = { _pantalla: 'joc' };
  baseMod._tecla('KeyG');
  assert.equal(cameres.length, 1);
  assert.equal(cameres[0].x, porta.x + 0.5);
  assert.equal(cameres[0].z, porta.z + 0.5);

  const oc = onadaCares.init(ctx);
  assert.equal(oc.anarALaPorta(), true);
  assert.equal(cameres.length, 2);
  assert.equal(cameres[1].x, porta.x + 0.5);
  assert.equal(cameres[1].z, porta.z + 0.5);

  const modB = Object.create(bestiari);
  modB.ctx = ctx;
  modB.doc = { createElement: (t) => crearNode(t) };
  modB._estatImatges = new Map();
  const article = crearNode('article');
  const silueta = crearNode('div');
  modB.muntarIlustracioISegell(article, silueta, { id: 'bubota', grup: 'monstres', monstre: true, vist: true });
  const img = silueta.children[0];
  assert.match(img.src, /recursos\/retrats\/retrat_bubota\.webp/);

  const article2 = crearNode('article');
  const silueta2 = crearNode('div');
  modB.muntarIlustracioISegell(article2, silueta2, { id: 'papa_luna', grup: 'invasors', monstre: false, vist: true });
  const img2 = silueta2.children[0];
  assert.match(img2.src, /recursos_v1\/retrats\/retrat_papa_luna\.webp/);

  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /\.fets-ajuda-graella/);
  const textos = JSON.parse(llig('dades/textos_va.json'));
  assert.match(textos['ajuda.tecles'], /G porta/);
  assert.match(textos['ajuda.tecles'], /F pantalla completa/);
});

test('Poliment v5 · fitxa dreta sense xocar amb la Iaia i botó Pantalla completa destacat', () => {
  const arr = llig('src/contingut/ui/arranjament.css');
  const menusJs = llig('src/contingut/ui/menus.js');
  const hudJs = llig('src/contingut/ui/hud.js');
  const mainJs = llig('src/main.js');
  assert.match(arr, /Poliment HUD i càrrega v5/);
  assert.match(arr, /right:\s*238px\s*!important;/);
  assert.match(arr, /content:\s*"Pantalla completa";/);
  assert.match(arr, /content:\s*"⛶ ";/);
  assert.match(hudJs, /boto\.dataset\.plena\s*=/);
  assert.match(menusJs, /botoPantalla\(this\.doc,\s*g\);[\s\S]{0,120}mapa\.entrar/);
  assert.match(mainJs, /preescalfarPartida/);
});

test('Poliment v5 · intro amb delegarInici emet INTRO_ACABADA sense iniciar el nivell de fons', async () => {
  const { crearIntro } = await import('../src/motor/intro.js');
  const antDoc = globalThis.document;
  const antWin = globalThis.window;
  const body = crearNode('body');
  const docEl = crearNode('html');
  globalThis.document = {
    body,
    head: crearNode('head'),
    documentElement: docEl,
    hidden: false,
    getElementById: () => null,
    createElement: (t) => Object.assign(crearNode(t), { remove() {} }),
    addEventListener() {},
    removeEventListener() {},
  };
  globalThis.window = { addEventListener() {}, removeEventListener() {} };
  try {
    const ctx = nouContext();
    let iniciades = 0;
    let acabades = 0;
    ctx.iniciarPartida = () => { iniciades += 1; };
    ctx.bus.on(EV.INTRO_ACABADA, () => { acabades += 1; });
    const intro = crearIntro(ctx, {});
    const ok = await intro.reproduir({ delegarInici: true });
    assert.equal(ok, true);
    assert.equal(intro.saltar('salt'), true);
    assert.equal(acabades, 1);
    assert.equal(iniciades, 0, 'delegarInici no ha de cridar iniciarPartida() sobre el Micalet de fons');
    intro.destruir();
  } finally {
    globalThis.document = antDoc;
    globalThis.window = antWin;
  }
});

test('Migdiada al Cau · deixar un monstre gran ferit el dorm, el cura i desperta amb espardenyada', async () => {
  const { default: jugabilitat } = await import('../src/jugabilitat/index.js');
  const { SALA, BANDOL, MONSTRE, HEROI, ANIM, ICONA, TERRENY } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  for (const m of jugabilitat) await m.init?.(ctx);
  ctx.iniciarPartida();
  const x = 22, z = 22;
  ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  ctx.mapa.posarPropietari(x, z, BANDOL.MONSTRES);
  ctx.mapa.posarRevelat(x, z, true);
  ctx.sales.crear(SALA.CAU, [{ x, z }], BANDOL.MONSTRES);

  const ma = ctx.serveis.obtenir('joc.ma');
  const cri = ctx.serveis.obtenir('joc.criatures');
  const nec = ctx.serveis.obtenir('joc.necessitats');
  const m = ctx.entitats.crear(MONSTRE.BUBOTA, {
    x: x + 0.5, z: z + 0.5, vida: 15, vidaMax: 50,
    dades: { gana: 0, son: 0, humor: 60 },
  });
  const mentora = [];
  ctx.bus.on(EV.MENTORA, (e) => mentora.push(e));
  assert.equal(ma.agafar(m), true);
  assert.equal(ma.deixar(m, x, z), true);
  assert.equal(m.anim, ANIM.DORMIR);
  assert.equal(m.dades.atordit, 0);
  assert.equal(m.dades.estatText, 'estat.dormint');
  assert.equal(m.dades.migdiadaActiva, true);
  assert.ok(m.icones.includes(ICONA.SON));
  assert.ok(m.icones.includes(ICONA.CURA));
  assert.ok(mentora.some((e) => e.clau === 'mentora.cau_cura'));

  // 4 segons dormint al Cau: continua dormint i ha recuperat força vida.
  for (let i = 0; i < 40; i++) {
    ctx.estat.temps.sim += 0.1;
    cri.tick(0.1);
    nec.tick(0.1);
  }
  assert.equal(m.dades.migdiadaActiva, true);
  assert.equal(m.anim, ANIM.DORMIR);
  assert.ok(m.vida > 28, `esperava vida > 28, tinc ${m.vida}`);

  // 12 segons més: vida completa i acaba despertant-se sol.
  for (let i = 0; i < 120; i++) {
    ctx.estat.temps.sim += 0.1;
    cri.tick(0.1);
    nec.tick(0.1);
  }
  assert.equal(m.vida, 50);
  assert.equal(m.dades.migdiadaActiva, false);

  // Espardenyada desperta a l'instant si estava fent migdiada.
  m.vida = 20;
  assert.equal(ma.agafar(m), true);
  assert.equal(ma.deixar(m, x, z), true);
  assert.equal(m.dades.migdiadaActiva, true);
  assert.equal(ma.espardenyada(m), true);
  assert.equal(m.dades.migdiadaActiva, false);
  assert.equal(m.dades.dormint, false);

  // Un invasor proper desperta immediatament el monstre i neteja d.dormint per a poder fer BU.
  assert.equal(ma.agafar(m), true);
  assert.equal(ma.deixar(m, x, z), true);
  assert.equal(m.dades.migdiadaActiva, true);
  assert.equal(m.dades.dormint, true);
  ctx.entitats.crear(HEROI.FANTASMA, { x: x + 1.5, z: z + 0.5, vida: 20, vidaMax: 20 });
  cri.tick(0.1);
  assert.equal(m.dades.migdiadaActiva, false);
  assert.equal(m.dades.dormint, false);
  assert.equal(m.dades.lluitant, true);
});

test('Migdiada al Cau · deixar un Butoni ferit al Cau el manté dormint i li cura la vida', async () => {
  const { default: jugabilitat } = await import('../src/jugabilitat/index.js');
  const { SALA, BANDOL, MONSTRE, ANIM, ICONA, TERRENY } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  for (const m of jugabilitat) await m.init?.(ctx);
  ctx.iniciarPartida();
  const x = 22, z = 22;
  ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
  ctx.mapa.posarPropietari(x, z, BANDOL.MONSTRES);
  ctx.mapa.posarRevelat(x, z, true);
  ctx.sales.crear(SALA.CAU, [{ x, z }], BANDOL.MONSTRES);

  const ma = ctx.serveis.obtenir('joc.ma');
  const buts = ctx.serveis.obtenir('joc.butonis');
  const b = ctx.entitats.perTipus(MONSTRE.BUTONI)[0];
  b.vidaMax = 60;
  b.vida = 20;
  assert.equal(ma.agafar(b), true);
  assert.equal(ma.deixar(b, x, z), true);
  assert.equal(b.anim, ANIM.DORMIR);
  assert.equal(b.dades.migdiadaActiva, true);
  assert.ok(b.icones.includes(ICONA.SON));
  assert.ok(b.icones.includes(ICONA.CURA));

  for (let i = 0; i < 40; i++) {
    ctx.estat.temps.sim += 0.1;
    buts.tick(0.1);
  }
  assert.equal(b.dades.migdiadaActiva, true);
  assert.equal(b.anim, ANIM.DORMIR);
  assert.ok(b.vida > 35, `esperava vida > 35, tinc ${b.vida}`);

  for (let i = 0; i < 120; i++) {
    ctx.estat.temps.sim += 0.1;
    buts.tick(0.1);
  }
  assert.equal(b.vida, 60);
  assert.equal(b.dades.migdiadaActiva, false);
});

test('Migdiada al Cau · textos en valencià expliquen la curació al Cau', () => {
  const textos = JSON.parse(llig('dades/textos_va.json'));
  assert.ok(textos['mentora.cau_cura'], 'falta mentora.cau_cura');
  assert.match(textos['sala.cau.desc'], /Mà|becadeta|curen/);
});

test('Poliment Web v6 · menú lateral dret, segell 3×3 i cridar onada ja', async () => {
  const { default: jugabilitat } = await import('../src/jugabilitat/index.js');
  const { MODE, SALA, BANDOL, TERRENY } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  for (const m of jugabilitat) await m.init?.(ctx);
  ctx.iniciarPartida();

  // Preparem un bloc 3x3 de sòl propi i provem segell 3x3 via CLIC_CASELLA.
  for (let z = 19; z <= 21; z++) {
    for (let x = 19; x <= 21; x++) {
      ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
      ctx.mapa.posarPropietari(x, z, BANDOL.MONSTRES);
      ctx.mapa.posarRevelat(x, z, true);
    }
  }
  ctx.estat.recursos.caramels = 5000;
  ctx.estat.jugador.mode = MODE.SALA;
  ctx.estat.jugador.modeTipus = SALA.SAC;
  ctx.estat.jugador.segell3x3 = true;
  ctx.bus.emit(EV.CLIC_CASELLA, { x: 20, z: 20, boto: 0, mods: {} });
  const salaSac = ctx.sales.aCasella(20, 20);
  assert.ok(salaSac && salaSac.tipus === SALA.SAC, 'ha de crear el Sac amb el segell 3×3');
  assert.equal(salaSac.caselles.length, 9, 'el segell 3×3 ha de col·locar 9 caselles');

  // Cridar onada ja: avança el rellotge, regala +100 caramels i inicia la 1a onada.
  const onades = ctx.serveis.obtenir('joc.onades');
  assert.equal(onades.potCridarProperaOnada(), true);
  const caramelsAbans = ctx.estat.recursos.caramels;
  const ok = onades.cridarProperaOnada();
  assert.equal(ok, true);
  assert.ok(ctx.estat.recursos.caramels >= caramelsAbans + 100, 'ha de sumar +100 caramels');
  assert.ok(ctx.estat.nivell.onada >= 1, 'ha d’iniciar la primera onada');

  // Regles del menú lateral dret i Iaia a l'esquerra a arranjament.css.
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment Web v6 \(v29\)/);
  assert.match(arr, /width:\s*300px\s*!important;/);
  assert.match(arr, /left:\s*12px\s*!important;\s*right:\s*auto\s*!important;\s*bottom:\s*58px\s*!important;/);
  const panellsJs = llig('src/contingut/ui/panells.js');
  assert.match(panellsJs, /fets-ma-boto/);
  assert.match(panellsJs, /fets-segell3x3/);
  assert.match(panellsJs, /fets-safata-ma/);
  assert.match(panellsJs, /fets-pista-cursor/);
  assert.match(panellsJs, /fets-pista-veta/);
});

test('Poliment Web v6 · comptador_sala esquiva el menú lateral dret sense amagar el centre', async () => {
  const { ComptadorSala } = await import('../src/contingut/ui/comptador_sala.js');
  const { SALA, BANDOL, TERRENY } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  for (let z = 19; z <= 20; z++) {
    for (let x = 19; x <= 20; x++) {
      ctx.mapa.posarTerreny(x, z, TERRENY.SOL);
      ctx.mapa.posarPropietari(x, z, BANDOL.MONSTRES);
      ctx.mapa.posarRevelat(x, z, true);
    }
  }
  ctx.sales.crear(SALA.SAC, [{ x: 19, z: 19 }, { x: 20, z: 19 }], BANDOL.MONSTRES);
  const nodes = new Map();
  const crear = (t, id = '') => {
    const n = crearNode(t, id);
    n.offsetWidth = 140;
    n.offsetHeight = 28;
    n.querySelector = (s) => n.children.find((c) => `.${c.className}`.includes(s)) ?? crearNode('span');
    n.appendChild = (c) => { n.children.push(c); c.parentNode = n; return c; };
    return n;
  };
  const panell = crear('div', 'fets-panell');
  panell.getBoundingClientRect = () => ({ left: 970, right: 1270, top: 62, bottom: 710, width: 300, height: 648 });
  nodes.set('fets-panell', panell);
  const ui = crear('div', 'ui');
  nodes.set('ui', ui);
  ctx.doc = {
    body: crear('body'),
    head: crear('head'),
    defaultView: { innerWidth: 1280, innerHeight: 720, getComputedStyle: () => ({ display: 'flex' }) },
    getElementById: (id) => nodes.get(id) ?? null,
    querySelector: () => null,
    createElement: (t) => crear(t),
  };
  ctx.serveis.registrar('motor', { monAPantalla: () => ({ x: 900, y: 420, visible: true }) });
  const c = new ComptadorSala(ctx, { panell: false });
  const res = c.actualitzar(0.05);
  const proj = res.projeccions ?? [];
  assert.equal(proj.length, 1, 'la píndola del Sac ha de continuar visible al costat del menú dret');
  assert.ok(proj[0].x + 70 <= 970, `esperava que s’empenyera a l’esquerra del menú dret (970), tinc dreta=${proj[0].x + 70}`);
});

test('Poliment Pantalla Neta v7 · fitxa auto-tancable i regles netes d’escriptori', async () => {
  const { default: infoUi } = await import('../src/contingut/ui/info.js');
  const { CATEGORIA, BANDOL, MONSTRE } = await import('../src/nucli/contracte.js');
  const ctx = nouContext();
  const nodes = new Map();
  const amfit = crearNode('div', 'fets-info');
  nodes.set('fets-info', amfit);
  nodes.set('fets-panell', crearNode('div', 'fets-panell'));
  ctx.doc = {
    getElementById: (id) => nodes.get(id) ?? null,
    createElement: (t) => crearNode(t),
  };
  const m = ctx.entitats.crear(MONSTRE.BUTONI, { x: 24.5, z: 24.5, vida: 50, vidaMax: 50, bandol: BANDOL.MONSTRES });
  infoUi.init(ctx);
  infoUi.seleccionat = m.id;
  infoUi.pintar();
  assert.equal(amfit.classList.contains('visible'), true);
  // Agafar el monstre o canviar a mode sala ha de tancar la fitxa sola.
  ctx.bus.emit(EV.MA_AGAFAT, { id: m.id });
  assert.equal(amfit.classList.contains('visible'), false);
  infoUi.seleccionat = m.id;
  infoUi.pintar();
  assert.equal(amfit.classList.contains('visible'), true);
  ctx.bus.emit(EV.MODE_CANVI, { mode: 'sala', tipus: 'cau' });
  assert.equal(amfit.classList.contains('visible'), false);
  assert.equal(infoUi.objectiu({ ...ctx, entitats: ctx.entitats }), null);
  assert.ok(m.categoria === CATEGORIA.MONSTRE);

  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(arr, /Poliment Pantalla Neta v7 \(v30\)/);
  assert.match(arr, /width:\s*268px\s*!important;/);
  assert.match(arr, /fets-iaia:not\(:has\(\.fets-iaia-bafarada\.visible\)\)/);
  assert.match(arr, /data-estat="en-curs"/);
});

test('Poliment v8 · barra de vida visible en dormir, descripció clara dalt del menú i onada sempre accessible', () => {
  const barresJs = llig('src/motor/barres.js');
  const sincJs = llig('src/motor/sincronitzador.js');
  const panellsJs = llig('src/contingut/ui/panells.js');
  const arr = llig('src/contingut/ui/arranjament.css');
  assert.match(barresJs, /const dormint = ent\.anim === 'dormir';/);
  assert.match(barresJs, /g\.fillText\(numVida,/);
  assert.match(sincJs, /ent\.anim === 'dormir' \? 0\.23 : 0/);
  assert.doesNotMatch(panellsJs, /clic dret cancel·la/);
  assert.match(arr, /Poliment v8 \(v31\)/);
});
