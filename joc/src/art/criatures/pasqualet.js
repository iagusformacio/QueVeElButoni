/**
 * pasqualet.js — Pasqualet, el gegant de Vila-real (joc/src/art/criatures/pasqualet.js)
 * CAIXA2 · contracte 1.1.0 · R30-GEGANTS-v2 · versió 2.0.0 (substituïx la 1.0.0, que era un home amb cames)
 *
 * L'ENCÀRREC (nota `20261101-1840_CLAUDE_PER_A_PROFE2_I_CAIXA2`): «gegant de festa: cap gran de
 * cartó-pedra, faldó llarg que amaga els portadors; balla; postures: ballar, espantat, fugint».
 * A Vila-real només l'espanten Tombatossals + la pirotècnia (ORDRES).
 *
 * QUI ÉS: el gegant de la Colla Gegantera de Vila-real (parella de Marigracieta; els noms vénen
 * dels patrons, Sant Pasqual i la Mare de Déu de Gràcia). Com el de veritat:
 *   · **cap gran de cartó-pedra**: xicot jove, cabell curt fosc, afaitat, galtes rosades pintades,
 *   · **brusa gris blavosa** abotonada amb coll i punys blancs, **faixa roja** amb la punta caient
 *     pel costat esquerre,
 *   · el **plec** (paper enrotllat daurat) a la mà esquerra,
 *   · **faldó negre** fins a terra que amaga el portador; la **reixeta** per on mira el portador
 *     i, davall de la vora, les **espardenyes blanques del portador** (es veuen caminar i córrer).
 *   · Els braços pengen solts de les espatles (com els gegants de veritat): **volen** quan gira.
 *
 * LES TRES POSTURES DE L'ENCÀRREC (i com les demana el motor):
 *   · `ballar`   — voltes: el faldó s'obri en campana, els braços s'alcen per la força del gir,
 *                  el portador fa passets. `entitat.anim = 'celebrar' | 'atacar' | 'especial'`.
 *   · `espantat` — un bot cap arrere, braços amunt, cap tirat arrere, boca en «O» i tremolor.
 *                  `entitat.anim = 'ferit' | 'atordit' | 'plorar'` (congelat amb `estabornit`).
 *   · `fugint`   — inclinat cap avant, gronxant-se, braços arrere i el portador corrent.
 *                  `entitat.anim = 'fugir' | 'correr'`.
 *   (+ `repos`: balanceig suau · `caminar`: el balanceig de processó.)
 *
 * L'API (la forma de `papa_luna.js` / `tombatossals.js`):
 *
 *   const p = crearPasqualet({ variant: 0 }, equilibri);   // equilibri.monstres.pasqualet.alcada
 *   escena.add(p.objecte);                 // origen als peus del portador, mira cap a +Z
 *   p.actualitzar(dt, entitat);            // entitat.anim mana
 *   p.ballar({ durada });  p.espantar({ durada });  p.fugir({ durada });   // tornen una promesa
 *   p.posar('ballar', 0.3);                // postura congelada (fitxa, proves)
 *   p.alliberar();                         // (= destruir)
 *
 * El gir és intern (grup `gir`): el motor continua manant en `objecte.rotation`. Cap número de joc.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import { prepararPeca } from '../esquelet.js';

export const VERSIO_PASQUALET = '2.0.0';
/** Alçada canònica (sòl → dalt del cabell). Un gegant de festa: més alt que Tombatossals, però prim. */
export const ALCADA_PASQUALET = 2.52;
/** Radi de col·lisió: la vora del faldó (0,44) i un poc de marge. */
export const RADI_PASQUALET = 0.45;
export const POSTURES_PASQUALET = Object.freeze(['ballar', 'espantat', 'fugint']);

/* ── colors ──────────────────────────────────────────────────────────────── */
const PELL = 0xe2b896;            // cartó-pedra pintat
const GALTES = 0xd98a7a;
const CABELL = 0x2a1f19;
const BLANC = 0xeee8dc;
const ULL_BLANC = 0xf4f0e8;
const IRIS = 0x3a2a1e;
const LLAVIS = 0xa8463f;
const BOCA = 0x4a1c1a;
const BOTO = 0x26262c;
const PLEC = 0xd9b45a;            // paper daurat
const PLEC_FOSC = 0xa8853a;
const MITJA = 0xefebe2;
const ESPART = 0xc9ad7a;
const CARETA = 0xe8e2d4;          // espardenya blanca del portador
const VETA = 0x22252c;
const PANTALO = 0x2a2b31;

const VARIANTS = [
  { brusa: 0x5f6b7d, brusaFosca: 0x4b5566, faixa: 0xa3352c, faixaFosca: 0x7f2822, faldo: 0x2a2b31, vora: 0x55575f },
  { brusa: 0x3f5274, brusaFosca: 0x31405c, faixa: 0x7d2a2a, faixaFosca: 0x5f1f1f, faldo: 0x33353c, vora: 0x5a5c66 },
  { brusa: 0x5e6a4a, brusaFosca: 0x4a5439, faixa: 0xb0582f, faixaFosca: 0x8a4424, faldo: 0x2d2620, vora: 0x55483a },
];

/* ── mides ───────────────────────────────────────────────────────────────── */
const Y_PIVOT = 0.95;             // maluc del portador: ací s'inclina el gegant
const Y_VORA = 0.07;
const Y_CINTURA = 1.52;
const PERFIL_FALDO = [
  [0.440, 0.07], [0.438, 0.10], [0.415, 0.30], [0.375, 0.60], [0.325, 0.90],
  [0.275, 1.15], [0.228, 1.36], [0.205, 1.48], [0.190, 1.52],
];
const PERFIL_BRUSA = [
  [0.190, 1.44], [0.205, 1.52], [0.218, 1.62], [0.232, 1.76], [0.236, 1.88],
  [0.222, 1.97], [0.170, 2.03], [0.090, 2.07], [0.070, 2.09],
];
const ESC_Z = 0.74;
const X_ESPATLA = 0.245;
const Y_ESPATLA = 1.965;
const LL_BRAC = 0.585;            // espatla → centre de la mà (la mà queda a 1,38)
const Y_COLL = 2.06;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const suau = (x) => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const v2 = (pts) => pts.map(([r, y]) => new THREE.Vector2(r, y));
function radiDe(perfil, y) {
  if (y <= perfil[0][1]) return perfil[0][0];
  for (let i = 1; i < perfil.length; i++) {
    const [r1, y1] = perfil[i];
    const [r0, y0] = perfil[i - 1];
    if (y <= y1) return r0 + ((y - y0) / (y1 - y0)) * (r1 - r0);
  }
  return perfil[perfil.length - 1][0];
}

function geometriaDe(peces) {
  const llestes = peces.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(llestes, false);
  for (const p of peces) p.dispose();
  for (const p of llestes) if (!peces.includes(p)) p.dispose();
  return g;
}
function mallaDe(peces, material, nom) {
  const malla = new THREE.Mesh(geometriaDe(peces), material);
  malla.name = nom;
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

/* ───────────────────────────── el faldó ───────────────────────────── */

function construirFaldo(pal, material, llav) {
  const p = [];
  // Els plecs formen part del faldó i seguixen la inèrcia de la tela.
  p.push(prepararPeca(new THREE.LatheGeometry(v2(PERFIL_FALDO), 40), pal.faldo, CELDA_ATLES.TELA,
    { llavor: llav, ombraBaix: 0.24, deformar: (x, y, z) => {
      const angle = Math.atan2(x, z);
      const plec = 1 + 0.058 * Math.sin(10 * angle + y * 0.52) * Math.sin((y - 0.07) * 2.15);
      return [plec * x, y, plec * z];
    } }));
  // Sanefa de rombes en el baix, cosida sobre el galó.
  for (let i = 0; i < 20; i++) {
    const angle = i * Math.PI / 10;
    const r = radiDe(PERFIL_FALDO, 0.164) + 0.004;
    p.push(prepararPeca(new THREE.OctahedronGeometry(0.032), i % 2 ? pal.faixa : BLANC, CELDA_ATLES.TELA,
      { escala: [0.72, 1, 0.28], pos: [Math.sin(angle) * r, 0.164, Math.cos(angle) * r], rot: [0, angle, 0] }));
  }
  // la vora (galó gris) i la reixeta del portador
  p.push(prepararPeca(new THREE.TorusGeometry(0.441, 0.016, 4, 24), pal.vora, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.085, 0] }));
  p.push(prepararPeca(new THREE.TorusGeometry(0.437, 0.007, 3, 24), pal.vora, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.135, 0] }));
  const yR = 1.12;
  const rR = radiDe(PERFIL_FALDO, yR);
  const incR = Math.atan2(radiDe(PERFIL_FALDO, 1.05) - radiDe(PERFIL_FALDO, 1.20), 0.15);
  const reixeta = new THREE.BoxGeometry(0.15, 0.10, 0.012);
  reixeta.rotateX(-incR);
  p.push(prepararPeca(reixeta, 0x0b0b0e, CELDA_ATLES.TELA, { pos: [0, yR, rR + 0.006] }));
  for (let i = -2; i <= 2; i++) {
    const g = new THREE.BoxGeometry(0.005, 0.10, 0.006);
    g.rotateX(-incR);
    p.push(prepararPeca(g, 0x5a5c66, CELDA_ATLES.METALL, { pos: [i * 0.03, yR, rR + 0.014] }));
  }
  for (const dy of [-0.025, 0.025]) {
    const g = new THREE.BoxGeometry(0.15, 0.005, 0.006);
    g.rotateX(-incR);
    p.push(prepararPeca(g, 0x5a5c66, CELDA_ATLES.METALL, { pos: [0, yR + dy, rR + 0.014 - dy * Math.tan(incR)] }));
  }
  const g = geometriaDe(p);
  g.translate(0, -Y_PIVOT, 0);
  const malla = new THREE.Mesh(g, material);
  malla.name = 'pasq_faldo';
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

/* ───────────────────────────── el tors ───────────────────────────── */

function construirTors(pal, material, llav) {
  const p = [];
  p.push(prepararPeca(new THREE.LatheGeometry(v2(PERFIL_BRUSA), 14), pal.brusa, CELDA_ATLES.TELA,
    { escala: [1, 1, ESC_Z], soroll: 0.003, llavor: llav, ombraBaix: 0.18 }));
  // botons i tapeta
  for (let i = 0; i < 6; i++) {
    const y = 1.62 + i * 0.068;
    const r = radiDe(PERFIL_BRUSA, y) * ESC_Z;
    p.push(prepararPeca(new THREE.SphereGeometry(0.011, 5, 4), BOTO, CELDA_ATLES.METALL, { pos: [0, y, r + 0.006] }));
  }
  p.push(prepararPeca(new THREE.BoxGeometry(0.035, 0.42, 0.01), pal.brusaFosca, CELDA_ATLES.TELA,
    { pos: [0, 1.80, radiDe(PERFIL_BRUSA, 1.80) * ESC_Z - 0.002] }));
  // coll blanc
  p.push(prepararPeca(new THREE.TorusGeometry(0.078, 0.020, 4, 12), BLANC, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2 + 0.15, 0, 0], escala: [1, 0.85, 1], pos: [0, 2.055, 0.005] }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.07, 0.05, 0.012), BLANC, CELDA_ATLES.TELA,
      { rot: [-0.45, 0, s * 0.55], pos: [s * 0.035, 2.025, 0.075] }));
  }
  // faixa roja, amb el nus a l'esquerra i la punta caient
  // Brodats de la faixa
  for (const costat of [-1, 1]) {
    p.push(prepararPeca(new THREE.OctahedronGeometry(0.027), 0xf4bf5d, CELDA_ATLES.METALL,
      { pos: [costat * 0.093, 1.503, 0.179], escala: [0.8, 1.45, 0.6], ombraBaix: 0.12 }));
  }
  const perfilFaixa = [[0.212, 1.41], [0.228, 1.46], [0.230, 1.53], [0.222, 1.59]];
  p.push(prepararPeca(new THREE.LatheGeometry(v2(perfilFaixa), 14), pal.faixa, CELDA_ATLES.TELA,
    { escala: [1, 1, ESC_Z + 0.06], soroll: 0.003, llavor: llav + 1, ombraBaix: 0.10 }));
  for (const y of [1.46, 1.53]) {
    p.push(prepararPeca(new THREE.TorusGeometry(0.231, 0.004, 3, 18), pal.faixaFosca, CELDA_ATLES.TELA,
      { rot: [Math.PI / 2, 0, 0], escala: [1, ESC_Z + 0.06, 1], pos: [0, y, 0] }));
  }
  const aN = 0.62;
  const rN = 0.245;
  p.push(prepararPeca(new THREE.SphereGeometry(0.045, 7, 5), pal.faixa, CELDA_ATLES.TELA,
    { escala: [1, 0.85, 0.75], pos: [Math.sin(aN) * rN, 1.49, Math.cos(aN) * rN * (ESC_Z + 0.06) + 0.02] }));
  for (const [da, ll, w] of [[-0.05, 0.50, 0.075], [0.10, 0.40, 0.065]]) {
    const a = aN + da;
    const y0 = 1.47;
    const y1 = y0 - ll;
    const r0 = 0.24;
    const r1 = radiDe(PERFIL_FALDO, y1) + 0.03;
    const g = new THREE.BoxGeometry(w, ll, 0.014);
    g.rotateX(-Math.atan2(r1 - r0, ll));
    g.rotateY(a);
    const rm = (r0 + r1) / 2;
    p.push(prepararPeca(g, pal.faixa, CELDA_ATLES.TELA,
      { pos: [Math.sin(a) * rm, (y0 + y1) / 2, Math.cos(a) * rm], ombraBaix: 0.25 }));
    const fr = new THREE.BoxGeometry(w, 0.03, 0.016);
    fr.rotateX(-Math.atan2(r1 - r0, ll));
    fr.rotateY(a);
    p.push(prepararPeca(fr, pal.faixaFosca, CELDA_ATLES.TELA,
      { pos: [Math.sin(a) * (r1 - 0.002), y1 + 0.02, Math.cos(a) * (r1 - 0.002)] }));
  }
  const malla = mallaDe(p, material, 'pasq_tors');
  malla.geometry.translate(0, -Y_PIVOT, 0);
  return malla;
}

/* ───────────────────────────── el cap de cartó-pedra ───────────────────────────── */

function construirCap(material, llav) {
  const cap = new THREE.Group();
  cap.name = 'pasq_cap';
  cap.position.set(0, Y_COLL - Y_PIVOT, 0);
  const C = [0, 0.25, 0.01];
  const p = [];
  p.push(prepararPeca(new THREE.CylinderGeometry(0.062, 0.070, 0.12, 9), PELL, CELDA_ATLES.PELL,
    { pos: [0, 0.04, 0], ombraBaix: 0.30 }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.165, 14, 10), PELL, CELDA_ATLES.PELL,
    { escala: [0.94, 1.12, 0.97], pos: C, soroll: 0.002, llavor: llav, ombraBaix: 0.12 }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.10, 9, 7), PELL, CELDA_ATLES.PELL,
    { escala: [1.05, 0.85, 1.0], pos: [0, 0.145, 0.05] }));
  // cabell curt fosc, amb serrell
  p.push(prepararPeca(new THREE.SphereGeometry(0.172, 14, 7, 0, Math.PI * 2, 0, Math.PI * 0.40), CABELL, CELDA_ATLES.PEL,
    { escala: [0.95, 1.12, 0.99], pos: [0, 0.255, 0.0], soroll: 0.004, llavor: llav + 1 }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.168, 12, 6, Math.PI * 1.5 - 1.6, 3.2, Math.PI * 0.30, Math.PI * 0.30),
    CABELL, CELDA_ATLES.PEL, { escala: [0.95, 1.12, 0.99], pos: [0, 0.25, -0.004] }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.06, 7, 5), CABELL, CELDA_ATLES.PEL,
    { escala: [1.6, 0.45, 0.8], rot: [0, 0, 0.18], pos: [0.03, 0.385, 0.105] }));
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.SphereGeometry(0.042, 6, 5), PELL, CELDA_ATLES.PELL,
      { escala: [0.40, 0.95, 0.65], pos: [s * 0.156, 0.235, 0.0] }));
    p.push(prepararPeca(new THREE.SphereGeometry(0.036, 7, 5), GALTES, CELDA_ATLES.PELL,
      { escala: [1, 0.75, 0.4], pos: [s * 0.088, 0.195, 0.140] }));
  }
  p.push(prepararPeca(new THREE.SphereGeometry(0.026, 7, 5), PELL, CELDA_ATLES.PELL,
    { escala: [0.8, 1.1, 1.15], pos: [0, 0.222, 0.165] }));
  p.push(prepararPeca(new THREE.CapsuleGeometry(0.014, 0.05, 3, 5), PELL, CELDA_ATLES.PELL,
    { rot: [0.25, 0, 0], pos: [0, 0.255, 0.160] }));
  cap.add(mallaDe(p, material, 'pasq_cap_carto'));

  const ulls = {};
  const zU = 0.150;
  const pN = [];
  for (const s of [-1, 1]) {
    pN.push(prepararPeca(new THREE.SphereGeometry(0.028, 8, 5), ULL_BLANC, CELDA_ATLES.PELL,
      { escala: [1.25, 0.80, 0.45], pos: [s * 0.058, 0.270, zU] }));
    pN.push(prepararPeca(new THREE.SphereGeometry(0.016, 6, 4), IRIS, CELDA_ATLES.PELL,
      { escala: [1, 1, 0.5], pos: [s * 0.056, 0.268, zU + 0.011] }));
    pN.push(prepararPeca(new THREE.SphereGeometry(0.005, 4, 3), ULL_BLANC, CELDA_ATLES.PELL,
      { pos: [s * 0.051, 0.274, zU + 0.018] }));
  }
  ulls.normal = mallaDe(pN, material, 'pasq_ulls');
  const pE = [];
  for (const s of [-1, 1]) {
    pE.push(prepararPeca(new THREE.SphereGeometry(0.034, 8, 6), ULL_BLANC, CELDA_ATLES.PELL,
      { escala: [1.1, 1.1, 0.45], pos: [s * 0.058, 0.274, zU] }));
    pE.push(prepararPeca(new THREE.SphereGeometry(0.010, 5, 4), IRIS, CELDA_ATLES.PELL,
      { escala: [1, 1, 0.5], pos: [s * 0.058, 0.274, zU + 0.015] }));
  }
  ulls.espant = mallaDe(pE, material, 'pasq_ulls_espant');

  const boques = {};
  boques.riu = mallaDe([prepararPeca(new THREE.TorusGeometry(0.030, 0.009, 3, 10, Math.PI), LLAVIS, CELDA_ATLES.PELL,
    { rot: [0, 0, Math.PI], pos: [0, 0.178, 0.156] })], material, 'pasq_boca_riu');
  boques.o = mallaDe([
    prepararPeca(new THREE.TorusGeometry(0.022, 0.009, 4, 12), LLAVIS, CELDA_ATLES.PELL,
      { escala: [0.85, 1.1, 1], pos: [0, 0.160, 0.155] }),
    prepararPeca(new THREE.SphereGeometry(0.020, 7, 5), BOCA, CELDA_ATLES.PELL,
      { escala: [0.85, 1.1, 0.3], pos: [0, 0.160, 0.150] }),
  ], material, 'pasq_boca_o');

  const celles = mallaDe([-1, 1].map((s) => prepararPeca(new THREE.CapsuleGeometry(0.0075, 0.045, 2, 5), CABELL,
    CELDA_ATLES.PEL, { rot: [0, 0, Math.PI / 2 - s * 0.12], pos: [s * 0.058, 0.312, 0.150] })), material, 'pasq_celles');

  for (const m of [...Object.values(ulls), ...Object.values(boques), celles]) cap.add(m);
  return { cap, ulls, boques, celles };
}

/* ───────────────────────────── els braços (solts) ───────────────────────────── */

function construirBrac(pal, s, material, llav) {
  const brac = new THREE.Group();
  brac.name = s > 0 ? 'pasq_brac_esq' : 'pasq_brac_dret';
  brac.position.set(s * X_ESPATLA, Y_ESPATLA - Y_PIVOT, 0);
  const p = [];
  p.push(prepararPeca(new THREE.SphereGeometry(0.075, 8, 6), pal.brusa, CELDA_ATLES.TELA, { soroll: 0.003, llavor: llav }));
  p.push(prepararPeca(new THREE.CapsuleGeometry(0.060, 0.40, 3, 8), pal.brusa, CELDA_ATLES.TELA,
    { pos: [0, -0.25, 0], soroll: 0.004, llavor: llav + 1, ombraBaix: 0.2 }));
  p.push(prepararPeca(new THREE.CylinderGeometry(0.058, 0.058, 0.05, 9), BLANC, CELDA_ATLES.TELA, { pos: [0, -0.50, 0] }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.052, 8, 6), PELL, CELDA_ATLES.PELL,
    { escala: [0.82, 1.18, 0.72], pos: [0, -LL_BRAC, 0.004] }));
  p.push(prepararPeca(new THREE.CapsuleGeometry(0.016, 0.035, 2, 5), PELL, CELDA_ATLES.PELL,
    { rot: [0.4, 0, -s * 0.3], pos: [-s * 0.030, -LL_BRAC + 0.022, 0.032] }));
  if (s > 0) {
    // el plec: paper enrotllat daurat, en diagonal
    const plec = new THREE.CylinderGeometry(0.024, 0.024, 0.32, 8);
    plec.rotateX(Math.PI / 2 - 0.55);
    plec.rotateY(-0.5);
    p.push(prepararPeca(plec, PLEC, CELDA_ATLES.TELA, { pos: [0, -LL_BRAC + 0.01, 0.03], ombraBaix: 0.05 }));
    for (const d of [-0.155, 0.155]) {
      const anell = new THREE.CylinderGeometry(0.027, 0.027, 0.012, 8);
      anell.rotateX(Math.PI / 2 - 0.55);
      anell.rotateY(-0.5);
      const dir = new THREE.Vector3(0, 1, 0).applyAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI / 2 - 0.55)
        .applyAxisAngle(new THREE.Vector3(0, 1, 0), -0.5);
      p.push(prepararPeca(anell, PLEC_FOSC, CELDA_ATLES.TELA,
        { pos: [dir.x * d, -LL_BRAC + 0.01 + dir.y * d, 0.03 + dir.z * d] }));
    }
  }
  brac.add(mallaDe(p, material, `${brac.name}_malla`));
  return brac;
}

/* ───────────────────────────── el portador (els peus de davall) ───────────────────────────── */

function construirPeu(s, material, llav) {
  const peu = new THREE.Group();
  peu.name = s > 0 ? 'pasq_portador_peu_esq' : 'pasq_portador_peu_dret';
  peu.position.set(s * 0.095, 0, 0.04);
  const p = [];
  p.push(prepararPeca(new THREE.CylinderGeometry(0.050, 0.046, 0.42, 8), PANTALO, CELDA_ATLES.TELA,
    { pos: [0, 0.40, -0.01] }));
  p.push(prepararPeca(new THREE.CylinderGeometry(0.042, 0.040, 0.16, 8), MITJA, CELDA_ATLES.TELA,
    { pos: [0, 0.12, -0.01] }));
  p.push(prepararPeca(new THREE.BoxGeometry(0.10, 0.035, 0.25), ESPART, CELDA_ATLES.ESPART,
    { pos: [0, 0.0175, 0.035], soroll: 0.002, llavor: llav }));
  p.push(prepararPeca(new THREE.SphereGeometry(0.052, 7, 5, 0, Math.PI * 2, 0, Math.PI / 2), CARETA, CELDA_ATLES.TELA,
    { escala: [0.95, 0.9, 1.5], pos: [0, 0.03, 0.075] }));
  p.push(prepararPeca(new THREE.TorusGeometry(0.044, 0.007, 3, 9), VETA, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.07, -0.01] }));
  p.push(prepararPeca(new THREE.BoxGeometry(0.10, 0.009, 0.012), VETA, CELDA_ATLES.TELA,
    { rot: [0, 0.5, 0], pos: [0, 0.058, 0.05] }));
  peu.add(mallaDe(p, material, `${peu.name}_malla`));
  return peu;
}

/* ───────────────────────────── postures ───────────────────────────── */

const CLAUS = ['girVel', 'figRx', 'figRz', 'figY', 'capRx', 'capRz', 'bEsqRx', 'bEsqRz', 'bDretRx', 'bDretRz',
  'flare', 'lagX', 'lagZ', 'peuEsqZ', 'peuEsqY', 'peuDretZ', 'peuDretY', 'cellesY'];
function poseBuida() { const p = { expr: 'riu' }; for (const k of CLAUS) p[k] = 0; return p; }

function poseDe(nom, t) {
  const P = poseBuida();
  switch (nom) {
    case 'caminar': {
      const fi = t * Math.PI * 2 * 0.9;
      const s = Math.sin(fi);
      P.figRz = 0.06 * s;
      P.figRx = 0.03;
      P.figY = 0.012 * Math.abs(s);
      P.peuEsqZ = 0.08 * s; P.peuEsqY = 0.03 * Math.max(0, Math.cos(fi));
      P.peuDretZ = -0.08 * s; P.peuDretY = 0.03 * Math.max(0, -Math.cos(fi));
      P.bEsqRx = 0.06; P.bEsqRz = 0.07 - 0.10 * s;
      P.bDretRx = 0.06; P.bDretRz = -0.07 - 0.10 * s;
      P.lagX = -0.05 * s;
      P.capRz = -0.03 * s;
      break;
    }
    case 'ballar': {
      const pas = Math.sin(t * Math.PI * 2 * 1.8);
      P.girVel = 4.2 * (0.78 + 0.22 * Math.sin(t * 0.9));
      P.figRz = 0.06;
      P.figY = 0.026 * Math.abs(pas);
      P.peuEsqY = 0.035 * Math.max(0, pas); P.peuDretY = 0.035 * Math.max(0, -pas);
      P.peuEsqZ = 0.03 * pas; P.peuDretZ = -0.03 * pas;
      P.flare = 0.26;
      P.bEsqRx = 0.25; P.bEsqRz = 0.35;
      P.bDretRx = 0.25; P.bDretRz = -0.35;
      P.capRz = 0.07;
      P.capRx = -0.05;
      break;
    }
    case 'espantat':
    case 'congelat': {
      const tr = nom === 'congelat' ? 0 : Math.sin(t * 37);
      P.figRx = -0.24 + tr * 0.012;
      P.figRz = 0.025 * tr;
      P.figY = 0.02;
      P.capRx = -0.18;
      P.bEsqRx = -2.1; P.bEsqRz = 0.55;
      P.bDretRx = -2.1; P.bDretRz = -0.55;
      P.flare = 0.08;
      P.lagZ = 0.04;
      P.peuEsqZ = -0.05 + 0.02 * tr; P.peuDretZ = -0.03 - 0.02 * tr;
      P.peuEsqY = 0.012 * Math.max(0, tr);
      P.expr = 'espant';
      P.cellesY = 0.018;
      break;
    }
    case 'fugint': {
      const fi = t * Math.PI * 2 * 2.6;
      const s = Math.sin(fi);
      P.figRx = 0.20;
      P.figRz = 0.09 * Math.sin(fi * 0.5);
      P.figY = 0.03 * Math.abs(s);
      P.peuEsqZ = 0.13 * s; P.peuEsqY = 0.06 * Math.max(0, Math.cos(fi));
      P.peuDretZ = -0.13 * s; P.peuDretY = 0.06 * Math.max(0, -Math.cos(fi));
      P.bEsqRx = 0.95; P.bEsqRz = 0.30;
      P.bDretRx = 0.95; P.bDretRz = -0.30;
      P.flare = 0.12;
      P.lagZ = -0.10;
      P.lagX = 0.03 * Math.sin(fi * 0.5);
      P.capRx = -0.10;
      P.expr = 'espant';
      P.cellesY = 0.014;
      break;
    }
    default: {   // repos
      P.figRz = 0.02 * Math.sin(t * 0.8);
      P.figY = 0.005 * Math.sin(t * 1.6);
      P.bEsqRx = 0.03; P.bEsqRz = 0.06;
      P.bDretRx = 0.03; P.bDretRz = -0.06;
      P.capRz = 0.02 * Math.sin(t * 0.5);
      break;
    }
  }
  return P;
}

function posturaDeAnim(anim) {
  switch (anim) {
    case ANIM.CAMINAR: case ANIM.PORTAR: return 'caminar';
    case ANIM.CORRER: case ANIM.FUGIR: return 'fugint';
    case ANIM.ATACAR: case ANIM.ESPECIAL: case ANIM.CELEBRAR: case ANIM.TREBALLAR:
    case ANIM.DISPARAR: case ANIM.ENTRENAR: return 'ballar';
    case ANIM.FERIT: case ANIM.ATORDIT: case ANIM.PLORAR: return 'espantat';
    case ANIM.ESTABORNIT: case ANIM.PENJAT: return 'congelat';
    default: return 'repos';
  }
}

const K_PENDOL = 38;
const C_PENDOL = 5.5;
/** Els braços solts: la força del gir els alça (ω² r), com als gegants de veritat. */
function objectiuBrac(P, s, girVel) {
  const cf = Math.min(1.25, 0.055 * girVel * girVel);
  return {
    rx: s > 0 ? P.bEsqRx : P.bDretRx,
    rz: (s > 0 ? P.bEsqRz : P.bDretRz) + s * cf,
  };
}

/**
 * Crea Pasqualet.
 * @param {object} [opcions]
 * @param {number} [opcions.variant=0] 0 brusa gris blavosa (el de Vila-real) · 1 blava · 2 verda
 * @param {object} [equilibri] `equilibri.monstres.pasqualet = { alcada, radi }` (opcional)
 */
export function crearPasqualet({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.pasqualet || equilibri?.herois?.pasqualet;
  const alcada = conf?.alcada ?? ALCADA_PASQUALET;
  const radi = conf?.radi ?? RADI_PASQUALET;
  const idx = Math.abs(Math.round(Number(variant) || 0)) % VARIANTS.length;
  const pal = VARIANTS[idx];
  const llav = 101 + idx * 13;

  const material = obtenirMaterialCriatura().clone();
  material.name = 'mat_pasqualet';

  const grup = new THREE.Group();
  grup.name = 'pasqualet';
  grup.userData.pasqualet = { versio: VERSIO_PASQUALET, variant: idx };
  const gir = new THREE.Group();
  gir.name = 'pasq_gir';
  grup.add(gir);

  const peuEsq = construirPeu(1, material, llav);
  const peuDret = construirPeu(-1, material, llav + 1);
  const portador = new THREE.Group();
  portador.name = 'pasq_portador';
  portador.add(peuEsq, peuDret);
  gir.add(portador);

  const figura = new THREE.Group();
  figura.name = 'pasq_figura';
  figura.position.y = Y_PIVOT;
  gir.add(figura);
  const faldo = construirFaldo(pal, material, llav + 2);
  figura.add(faldo);
  figura.add(construirTors(pal, material, llav + 3));
  const caps = construirCap(material, llav + 4);
  figura.add(caps.cap);
  const bracEsq = construirBrac(pal, 1, material, llav + 5);
  const bracDret = construirBrac(pal, -1, material, llav + 6);
  figura.add(bracEsq, bracDret);

  const posFaldo = faldo.geometry.attributes.position;
  const baseFaldo = posFaldo.array.slice();

  const escala = alcada / ALCADA_PASQUALET;
  if (Math.abs(escala - 1) > 1e-4) grup.scale.setScalar(escala);

  /* ── estat ── */
  let temps = 0;
  let postura = 'repos';
  let tPostura = 10;
  let instantania = null;
  let poseActual = poseDe('repos', 0);
  const brac = { e: { rx: 0, rz: 0.06, vx: 0, vz: 0 }, d: { rx: 0, rz: -0.06, vx: 0, vz: 0 } };
  const faldoEstat = { flare: 0, lagX: 0, lagZ: 0 };
  let ultimFaldo = { flare: -1, lagX: 0, lagZ: 0 };
  let forcada = null;
  let flashTemps = 0;
  let expressio = 'riu';

  function deformarFaldo(flare, lagX, lagZ) {
    if (Math.abs(flare - ultimFaldo.flare) < 1e-4 && Math.abs(lagX - ultimFaldo.lagX) < 1e-4
      && Math.abs(lagZ - ultimFaldo.lagZ) < 1e-4) return;
    ultimFaldo = { flare, lagX, lagZ };
    const a = posFaldo.array;
    for (let i = 0; i < a.length; i += 3) {
      const y = baseFaldo[i + 1];
      const h = clamp((y + Y_PIVOT - Y_VORA) / (Y_CINTURA - Y_VORA), 0, 1);
      const k = (1 - h) * (1 - h);
      const e = 1 + flare * k;
      a[i] = baseFaldo[i] * e + lagX * k;
      a[i + 1] = y + flare * k * 0.30;
      a[i + 2] = baseFaldo[i + 2] * e + lagZ * k;
    }
    posFaldo.needsUpdate = true;
    faldo.geometry.computeBoundingSphere();
    faldo.geometry.computeBoundingBox();
  }

  function posarExpressio(nom) {
    caps.ulls.normal.visible = nom !== 'espant';
    caps.ulls.espant.visible = nom === 'espant';
    caps.boques.riu.visible = nom !== 'espant';
    caps.boques.o.visible = nom === 'espant';
    expressio = nom;
  }

  function aplicar(P) {
    figura.position.y = Y_PIVOT + P.figY;
    figura.rotation.set(P.figRx, 0, P.figRz);
    caps.cap.rotation.set(P.capRx, 0, P.capRz);
    caps.celles.position.y = P.cellesY;
    bracEsq.rotation.set(brac.e.rx, 0, brac.e.rz);
    bracDret.rotation.set(brac.d.rx, 0, brac.d.rz);
    peuEsq.position.set(0.095, P.peuEsqY, 0.04 + P.peuEsqZ);
    peuDret.position.set(-0.095, P.peuDretY, 0.04 + P.peuDretZ);
    peuEsq.rotation.x = -P.peuEsqY * 3;
    peuDret.rotation.x = -P.peuDretY * 3;
    deformarFaldo(faldoEstat.flare, faldoEstat.lagX, faldoEstat.lagZ);
    posarExpressio(P.expr);
  }

  function mesclar(a, b, w) {
    const r = { expr: w < 0.35 ? a.expr : b.expr };
    for (const k of CLAUS) r[k] = a[k] + (b[k] - a[k]) * w;
    return r;
  }

  function pendol(e, obj, h) {
    const ax = K_PENDOL * (obj.rx - e.rx) - C_PENDOL * e.vx;
    const az = K_PENDOL * (obj.rz - e.rz) - C_PENDOL * e.vz;
    e.vx += ax * h; e.vz += az * h;
    e.rx = clamp(e.rx + e.vx * h, -2.8, 2.0);
    e.rz = clamp(e.rz + e.vz * h, -1.6, 1.6);
  }

  function actualitzar(dt = 0, entitat = null) {
    const pas = clamp(Number(dt) || 0, 0, 0.25);
    temps += pas;
    tPostura += pas;
    let nova;
    if (forcada) {
      forcada.resta -= pas;
      nova = forcada.postura;
      if (forcada.resta <= 0) { const f = forcada; forcada = null; f.resoldre?.(); }
    }
    if (!nova) nova = posturaDeAnim(entitat?.anim || ANIM.REPOS);
    if (nova !== postura) { instantania = { ...poseActual }; postura = nova; tPostura = 0; }

    const objectiu = poseDe(postura, temps);
    const w = instantania ? suau(tPostura / (postura === 'espantat' ? 0.12 : 0.30)) : 1;
    poseActual = instantania && w < 1 ? mesclar(instantania, objectiu, w) : objectiu;
    if (w >= 1) instantania = null;

    // el gir: si balla, voltes; si no, torna a mirar al davant pel camí curt
    if (poseActual.girVel > 0.05) gir.rotation.y = (gir.rotation.y + poseActual.girVel * pas) % (Math.PI * 2);
    else {
      const a = Math.atan2(Math.sin(gir.rotation.y), Math.cos(gir.rotation.y));
      gir.rotation.y = a * Math.exp(-pas * 6);
    }
    // braços solts (subpassos estables)
    const oE = objectiuBrac(poseActual, 1, poseActual.girVel);
    const oD = objectiuBrac(poseActual, -1, poseActual.girVel);
    let resta = pas;
    while (resta > 1e-6) {
      const h = Math.min(resta, 1 / 90);
      resta -= h;
      pendol(brac.e, oE, h);
      pendol(brac.d, oD, h);
    }
    // el faldó: s'obri amb el gir i arrossega amb el moviment (suavitzat)
    const kf = 1 - Math.exp(-pas * 7);
    const flareObj = Math.min(0.45, poseActual.flare + 0.012 * poseActual.girVel * poseActual.girVel);
    faldoEstat.flare += (flareObj - faldoEstat.flare) * kf;
    faldoEstat.lagX += (poseActual.lagX - faldoEstat.lagX) * kf;
    faldoEstat.lagZ += (poseActual.lagZ - faldoEstat.lagZ) * kf;
    aplicar(poseActual);

    if (flashTemps > 0) {
      flashTemps -= pas;
      material.emissiveIntensity = 0.4 + 1.2 * Math.max(0, flashTemps / 0.18);
      if (flashTemps <= 0) { material.emissive.setHex(0x000000); material.emissiveIntensity = 0; }
    }
    return { postura, gir: gir.rotation.y, expressio };
  }

  /** Postura congelada (sense física): els braços i el faldó van directes a l'objectiu. */
  function posar(nom = 'repos', fase = 0, { gir: girFix = null } = {}) {
    const periodes = { caminar: 1 / 0.9, ballar: 1 / 1.8, fugint: 1 / 2.6, espantat: 0.17, congelat: 1, repos: 8 };
    temps = (Number(fase) || 0) * (periodes[nom] ?? 1);
    postura = nom;
    tPostura = 10;
    instantania = null;
    poseActual = poseDe(nom, temps);
    const oE = objectiuBrac(poseActual, 1, poseActual.girVel);
    const oD = objectiuBrac(poseActual, -1, poseActual.girVel);
    Object.assign(brac.e, { rx: oE.rx, rz: oE.rz, vx: 0, vz: 0 });
    Object.assign(brac.d, { rx: oD.rx, rz: oD.rz, vx: 0, vz: 0 });
    faldoEstat.flare = Math.min(0.45, poseActual.flare + 0.012 * poseActual.girVel * poseActual.girVel);
    faldoEstat.lagX = poseActual.lagX;
    faldoEstat.lagZ = poseActual.lagZ;
    gir.rotation.y = girFix ?? 0;
    aplicar(poseActual);
    grup.updateMatrixWorld(true);
    return { postura, expressio };
  }

  function forcarDurant(nom, durada) {
    if (forcada) forcada.resoldre?.();
    return new Promise((resoldre) => {
      forcada = { postura: nom, resta: Number.isFinite(durada) ? Math.max(0.05, durada) : Infinity, resoldre };
    });
  }
  const ballar = ({ durada = 3.0 } = {}) => forcarDurant('ballar', durada);
  const espantar = ({ durada = 1.2 } = {}) => forcarDurant('espantat', durada);
  const fugir = ({ durada = 2.5 } = {}) => forcarDurant('fugint', durada);
  function forcar(nom = null) {
    if (!nom) { const f = forcada; forcada = null; f?.resoldre?.(); return Promise.resolve(); }
    return forcarDurant(nom, Infinity);
  }

  function flash(color = 0xfff0c8) {
    material.emissive = new THREE.Color(color);
    material.emissiveIntensity = 1.4;
    flashTemps = 0.18;
  }

  function destruir() {
    const vistes = new Set();
    grup.traverse((o) => {
      if (o.isMesh && o.geometry && !vistes.has(o.geometry)) { vistes.add(o.geometry); o.geometry.dispose(); }
    });
    material.dispose();
  }

  posar('repos', 0);

  return {
    objecte: grup,
    alcada,
    radi,
    actualitzar,
    posar,
    ballar,
    espantar,
    fugir,
    forcar,
    flash,
    destruir,
    alliberar: destruir,
    get postura() { return postura; },
    get expressio() { return expressio; },
    get faldo() { return { ...faldoEstat }; },
    get estat() {
      return { postura, expressio, gir: gir.rotation.y, faldo: { ...faldoEstat }, bracos: { esq: { ...brac.e }, dret: { ...brac.d } },
        forcada: forcada?.postura ?? null };
    },
    parts: { gir, figura, faldo, cap: caps.cap, ulls: caps.ulls, boques: caps.boques, bracEsq, bracDret, portador, peuEsq, peuDret },
    materials: { cos: material },
  };
}

export function alliberarPasqualet() {}

export default { crearPasqualet, alliberarPasqualet, ALCADA_PASQUALET, RADI_PASQUALET, VERSIO_PASQUALET, POSTURES_PASQUALET };
