/**
 * M-05l · les passades de bellesa vestixen una escena de veritat
 * =============================================================
 *
 *   node --test proves/m05l_bellesa_escena.prova.mjs      (des de l'arrel de `joc/`)
 *
 * **v2 (CAIXA, 02/11 16:10):** el resolutor de `three` ja no depén de
 * `proves/_resol_three.mjs` (de CAIXA2), que h7b v3 no porta. Se'l fabrica.
 *
 * Per què existix esta prova: l'art del joc (9.000 línies: rajola, roca, murs,
 * metalls, contorn) s'aplica **per nom de malla** sobre l'escena que munta el
 * motor. Si un dia el motor canvia un nom, o si una passada es trenca en silenci,
 * el joc no peta: **simplement es veu gris**. Les 441 proves de la casa no tocaven
 * l'art ni una volta (ho vaig comprovar: cap prova importa `bellesa_r23`).
 *
 * Què comprova:
 *   1. les quatre passades troben les malles de debò i les compten;
 *   2. els materials ixen amb `map` (i `bumpMap` on toca), compartint textura;
 *   3. una segona passada no fa res (idempotència: el joc la crida cada volta);
 *   4. `qualitat: 'baixa'` només fa rajola i roca (M-01: memòria de vídeo);
 *   5. una escena sense noms del joc no es toca (cap fals positiu).
 *
 * El navegador no hi és: `document.createElement('canvas')` es substituïx per un
 * llenç de mentida que apunta els usos i no dibuixa. El que es prova és el
 * **cablejat** (qui rep què), no els píxels — eixos ja tenen les seues proves
 * (M-05g compta tons i juntes de la rajola).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { register } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { existsSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';

const arrel = join(dirname(fileURLToPath(import.meta.url)), '..');

/* ── el resolutor de `three` (v2 · autosuficient) ────────────────────────── *
 * Al navegador, l'importmap d'`index.html` fa que `three` siga
 * `vendor/three/three.module.js`. Node no llig importmaps.
 *
 * La v1 d'esta prova demanava `proves/_resol_three.mjs`, que és de **CAIXA2**
 * (R30-GEGANTS-v2). Eixe fitxer viatja a h6z però **no a h7b v3**: el porter
 * el va deixar fora, i la prova es va quedar sense poder arrancar. Des d'ací
 * la prova es fabrica el seu propi ganxo en un directori temporal, amb la ruta
 * absoluta de `vendor/`, i només aprofita el del projecte si algú l'ha posat.
 * Així no depén de cap fitxer que no viatge amb ella. */
const fitxerResol = (() => {
  const delProjecte = join(arrel, 'proves', '_resol_three.mjs');
  if (existsSync(delProjecte)) return delProjecte;
  const vendor = pathToFileURL(join(arrel, 'vendor', 'three') + '/').href;
  const codi = [
    `const VENDOR = new URL(${JSON.stringify(vendor)});`,
    'export async function resolve(especificador, context, seguent) {',
    "  if (especificador === 'three') {",
    "    return { url: new URL('three.module.js', VENDOR).href, shortCircuit: true };",
    '  }',
    "  if (especificador.startsWith('three/addons/')) {",
    "    return { url: new URL('addons/' + especificador.slice('three/addons/'.length), VENDOR).href, shortCircuit: true };",
    '  }',
    '  return seguent(especificador, context);',
    '}',
    '',
  ].join('\n');
  const dir = mkdtempSync(join(tmpdir(), 'm05l-resol-'));
  const fitxer = join(dir, 'resol_three.mjs');
  writeFileSync(fitxer, codi, 'utf8');
  return fitxer;
})();
register(pathToFileURL(fitxerResol).href, import.meta.url);

/* ── el llenç de mentida ─────────────────────────────────────────────────── */

const usos = { canvassos: 0, contextos: 0, imatges: 0 };

function context2D(canvas) {
  const res = () => {};
  const gradient = { addColorStop: res };
  const imageData = (w, h) => {
    usos.imatges += 1;
    const ample = Math.max(1, Math.floor(Number(w) || 1));
    const alt = Math.max(1, Math.floor(Number(h) || 1));
    return { width: ample, height: alt, data: new Uint8ClampedArray(ample * alt * 4) };
  };
  return {
    canvas,
    fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
    globalAlpha: 1, globalCompositeOperation: 'source-over', font: '10px sans-serif',
    textAlign: 'start', textBaseline: 'alphabetic', shadowBlur: 0, shadowColor: 'transparent',
    filter: 'none', imageSmoothingEnabled: true,
    beginPath: res, closePath: res, moveTo: res, lineTo: res, arc: res, arcTo: res,
    ellipse: res, quadraticCurveTo: res, bezierCurveTo: res, rect: res, roundRect: res,
    fill: res, stroke: res, fillRect: res, strokeRect: res, clearRect: res,
    save: res, restore: res, translate: res, rotate: res, scale: res, transform: res,
    setTransform: res, resetTransform: res, clip: res, drawImage: res,
    fillText: res, strokeText: res, measureText: () => ({ width: 10 }),
    createLinearGradient: () => gradient, createRadialGradient: () => gradient,
    createConicGradient: () => gradient, createPattern: () => null,
    getImageData: (x, y, w, h) => imageData(w, h),
    createImageData: (w, h) => imageData(w, h),
    putImageData: res,
  };
}

function nouCanvas() {
  usos.canvassos += 1;
  const c = {
    tagName: 'CANVAS', width: 300, height: 150, style: {},
    toDataURL: () => 'data:image/png;base64,',
    addEventListener: () => {}, removeEventListener: () => {},
  };
  c.getContext = (tipus) => {
    if (tipus !== '2d') return null;
    usos.contextos += 1;
    return context2D(c);
  };
  return c;
}

if (typeof globalThis.document === 'undefined') {
  globalThis.document = {
    createElement: (tag) => (String(tag).toLowerCase() === 'canvas' ? nouCanvas() : { style: {}, appendChild() {} }),
    createElementNS: () => nouCanvas(),
    body: { appendChild() {}, removeChild() {} },
    documentElement: { style: {} },
    getElementById: () => null,
    querySelector: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
  };
  globalThis.window = globalThis;
}

const THREE = await import('three');
const { aplicarBellesaR23 } = await import(pathToFileURL(join(arrel, 'src/art/bellesa_r23.js')).href);

/* ── l'escena ────────────────────────────────────────────────────────────── */

const SOLS = ['sols_sol_cau', 'sols_sol_forn', 'sols_sol', 'sols_sol_monstres', 'sols_sol_herois'];
const ROCA = ['roca_a', 'roca_b', 'terra_a', 'vora_penya'];
const MURS = ['mur_fort_1', 'mur_fort_2', 'flama_torxa_1', 'cera_espelma_1'];
const METALLS = ['moble_perola', 'moble_pou'];

function escenaDelJoc() {
  const escena = new THREE.Scene();
  const std = () => new THREE.MeshStandardMaterial({ color: 0x8a7a68, roughness: 0.9, metalness: 0 });
  const posar = (nom) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), std());
    m.name = nom;
    escena.add(m);
    return m;
  };
  const malles = {};
  for (const n of SOLS) (malles[n] ??= []).push(posar(n));
  for (const n of ROCA) (malles[n] ??= []).push(posar(n));
  for (const n of MURS) (malles[n] ??= []).push(posar(n));
  for (const n of METALLS) (malles[n] ??= []).push(posar(n));
  return { escena, malles };
}

const textura = (m) => m?.material?.map ?? null;

/* ══════════════════════════════════════════════════════════════════════════ */

test('L1 · les quatre passades troben les malles del joc (cap passada muda)', () => {
  const { escena } = escenaDelJoc();
  const r = aplicarBellesaR23(escena, { qualitat: 'alta' });
  assert.ok(r, 'la bellesa ha de tornar comptadors');
  assert.equal(r.lleuger, false);
  assert.ok(r.rajoles >= 5, `rajoles: ${r.rajoles}`);
  assert.ok(r.roca >= 4, `roca: ${r.roca}`);
  assert.ok(r.murs >= 4, `murs: ${r.murs}`);
  assert.ok(r.metalls >= 2, `metalls: ${r.metalls}`);
  assert.equal(r.nomsMetalls.length, r.metalls, 'un nom per metall');
});

test('L2 · els sòls de sala ixen amb map i els de dalt amb bumpMap', () => {
  const { escena, malles } = escenaDelJoc();
  aplicarBellesaR23(escena, { qualitat: 'alta' });
  const cau = malles['sols_sol_cau'][0];
  assert.ok(textura(cau), 'el sòl del Cau ha de tindre textura');
  assert.equal(cau.material.userData.r23Rajola, true, 'i marcada');
  assert.ok(cau.material.roughness >= 0.9,
    `mat, com demana R10.2.1 (res de discoteca): ${cau.material.roughness}`);
  assert.equal(cau.material.metalness, 0, 'i gens de metall');
  assert.ok(malles['sols_sol_herois'][0].material.roughness >= 0.9);
});

test('L3 · roca i terra ixen amb map, i el relleu on toca', () => {
  const { escena, malles } = escenaDelJoc();
  aplicarBellesaR23(escena, { qualitat: 'alta' });
  for (const n of ROCA) {
    const mat = malles[n][0].material;
    assert.ok(mat.map, `${n} sense map`);
    assert.ok(mat.userData.r23Roca || mat.userData.r23Rajola, `${n} sense marca`);
  }
  const ambRelleu = ROCA.filter((n) => malles[n][0].material.bumpMap);
  assert.ok(ambRelleu.length >= 2, `relleu només en ${ambRelleu.join(', ') || 'cap'}`);
});

test('L4 · murs, flama i cera: cada cosa al seu patró', () => {
  const { escena, malles } = escenaDelJoc();
  aplicarBellesaR23(escena, { qualitat: 'alta' });
  const mur = malles['mur_fort_1'][0].material;
  const flama = malles['flama_torxa_1'][0].material;
  const cera = malles['cera_espelma_1'][0].material;
  assert.ok(mur.map, 'el mur sense pedra');
  assert.ok(flama.map || flama.emissiveMap || flama.emissive?.getHex?.() !== 0, 'la flama no brilla');
  assert.ok(cera.map, 'la cera sense textura');
  assert.notEqual(mur.map, cera.map, 'mur i cera no poden compartir textura');
});

test('L5 · el coure i el pou reben l’entorn (M-05j) i el material ric', () => {
  const { escena, malles } = escenaDelJoc();
  aplicarBellesaR23(escena, { qualitat: 'alta' });
  const perola = malles['moble_perola'][0].material;
  assert.ok(perola.map || perola.vertexColors || perola.envMap, 'la Perola no ha rebut res');
  assert.ok(perola.envMap, 'la Perola sense entorn: es veuria negra (M-05j)');
  assert.equal(perola.envMap.mapping, THREE.EquirectangularReflectionMapping,
    'l’entorn ha de ser equirectangular (r170 el passa sol a CubeUV/PMREM)');
  assert.equal(perola.envMap.image.width, 64, 'la textura d’entorn és menuda a posta');
  assert.equal(perola.envMap, malles['moble_pou'][0].material.envMap ?? perola.envMap,
    'Perola i Pou compartixen la mateixa textura d’entorn');
  const pou = malles['moble_pou'][0].material;
  assert.ok(pou.map || pou.envMap, 'el Pou no ha rebut res');
});

test('L6 · una segona passada no fa res (el joc la crida moltes voltes)', () => {
  const { escena } = escenaDelJoc();
  const primera = aplicarBellesaR23(escena, { qualitat: 'alta' });
  const segona = aplicarBellesaR23(escena, { qualitat: 'alta' });
  assert.deepEqual(
    { rajoles: segona.rajoles, roca: segona.roca, murs: segona.murs, metalls: segona.metalls },
    { rajoles: 0, roca: 0, murs: 0, metalls: 0 },
    `la segona volta ha tornat a treballar: ${JSON.stringify(segona)}`);
  assert.ok(primera.rajoles > 0, 'però la primera sí que ha fet faena');
});

test('L7 · una textura per tipus, compartida (no una per malla)', () => {
  const { escena, malles } = escenaDelJoc();
  // Dos murs del mateix tipus han de compartir la mateixa instància de textura.
  const escena2 = new THREE.Scene();
  const std = () => new THREE.MeshStandardMaterial({ color: 0x888888 });
  const a = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), std()); a.name = 'mur_fort_a';
  const b = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), std()); b.name = 'mur_fort_b';
  escena2.add(a, b);
  const r = aplicarBellesaR23(escena2, { qualitat: 'alta' });
  aplicarBellesaR23(escena, { qualitat: 'alta' });
  assert.ok(r.murs >= 2, `els dos murs: ${r.murs}`);
  assert.ok(a.material.map, 'el primer mur sense textura');
  assert.equal(a.material.map, b.material.map, 'dos murs, dos textures: es gasta memòria de vídeo');
  const cau = malles['sols_sol_cau'][0].material.map;
  const forn = malles['sols_sol_forn'][0].material.map;
  assert.ok(cau && forn, 'les dos sales han de tindre rajola');
  assert.notEqual(cau, forn, 'sales distintes han de tindre rajola distinta');
});

test('L8 · qualitat baixa: només rajola i roca (M-01)', () => {
  const { escena } = escenaDelJoc();
  const r = aplicarBellesaR23(escena, { qualitat: 'baixa' });
  assert.equal(r.lleuger, true);
  assert.ok(r.rajoles > 0 && r.roca > 0, 'les dos barates sí');
  assert.equal(r.murs, 0, 'els murs costen i no es fan');
  assert.equal(r.metalls, 0, 'els metalls tampoc');
  const { escena: e2 } = escenaDelJoc();
  const rr = aplicarBellesaR23(e2, { qualitat: 'retro' });
  assert.equal(rr.lleuger, true, 'retro també és lleuger');
});

test('L9 · una escena sense noms del joc no es toca (cap fals positiu)', () => {
  const escena = new THREE.Scene();
  const std = () => new THREE.MeshStandardMaterial({ color: 0x8899aa });
  for (const n of ['cub_1', 'cilindre_2', 'Malla', '']) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), std());
    m.name = n;
    escena.add(m);
  }
  const r = aplicarBellesaR23(escena, { qualitat: 'alta' });
  assert.deepEqual([r.rajoles, r.roca, r.murs, r.metalls], [0, 0, 0, 0]);
  escena.traverse((o) => { if (o.isMesh) assert.equal(o.material.map ?? null, null, `${o.name} ha sigut tocat`); });
});

test('L10 · sense escena no peta (el motor pot cridar-ho abans de muntar res)', () => {
  assert.equal(aplicarBellesaR23(null), null);
  assert.equal(aplicarBellesaR23(undefined, { qualitat: 'alta' }), null);
  assert.equal(aplicarBellesaR23({}), null);
});

test('L11 · el llenç de mentida s’ha usat (la prova no és buida)', () => {
  assert.ok(usos.canvassos > 10, `canvassos: ${usos.canvassos}`);
  assert.ok(usos.contextos > 10, `contextos: ${usos.contextos}`);
});
