/**
 * papa_luna.js — el Papa Luna de Peníscola (joc/src/art/criatures/papa_luna.js)
 * CAIXA · contracte 1.1.0 · R30C · versió 30.2.1 (segona passada: cara, capa, tron)
 *
 * La decisió de la persona (nota `20261030-1200_CLAUDE_R30C…`): a Peníscola el Papa Luna
 * està **assegut al seu tron, com una estàtua de pedra**, dins del cau. A l'onada 2 s'alça i
 * carrega contra els monstres; al tretzé BU torna a seure.
 *
 * Com està fet, i per què:
 *
 *  · **L'ESTÀTUA ÉS UNA CAPA, NO UN ALTRE MODEL.** El cos es pinta sempre amb els seus colors
 *    (ivori, granat, or); damunt porta una **closca de pedra** —la mateixa geometria, un poc
 *    més gran, amb cares planes com una talla— que es va fonent mentre s'alça. Així el pas
 *    d'estàtua a persona és un sol número (`postura`), no dos models que s'amaguen.
 *  · **LA CAPA PLUVIAL, DE SET PANYS.** No és un tub: són set panells de vellut granat que
 *    pengen de les espatles obrint-se cap avall, amb el rivet d'or i el fermall al pit. És el
 *    que fa que el blanc de la barba es veja: la barba no lluita contra la túnica blanca, sinó
 *    contra el granat de la capa.
 *  · **LA CARA.** Crani gran, nas fort, celles bones, ulls foscos i una barba de tres flocs que
 *    cau fins al pit. Sense cara, un Papa és un ninot de fira; amb cara, és el Papa Luna.
 *  · **LA MITRA AMB ARESTA.** Piràmide aplatada (les dos cares planes al davant i al darrere),
 *    cinta d'or, creueta al cim i dos orelleres caient per darrere.
 *  · **EL TRON VA A PART** (`crearTronPapa()`): pedra amb coixí de vellut, escut daurat i potes
 *    de lleó. Es queda a lloc quan ell se'n va a córrer.
 *
 * L'API que mira el motor (no ha canviat res de la 30.1.0):
 *
 *   const papa = crearPapaLuna({ variant: 0 });      // assegut, de pedra
 *   escena.add(papa.objecte);                        // i el tron, a banda
 *   papa.actualitzar(dt, entitat);                   // com qualsevol criatura
 *   papa.alcar({ durada: 1.35 });                    // cinemàtica de l'onada 2
 *   papa.seure({ durada: 1.6 });                     // al tretzé BU
 *
 * `entitat.anim` mana igual que a la resta: `especial`, `caminar`, `correr` i `atacar` el tenen
 * dret; `repos`, `ferit` i `estabornit` el tornen a seure. El comptador «Papa Luna: 7/13» i els
 * textos són d'ELENA i FETS: ací no hi ha cap número de joc.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import { prepararPeca } from '../esquelet.js';

export const VERSIO_PAPA = '30.2.1';

/** Alçada canònica (damunt del sòl, amb la mitra). */
export const ALCADA_PAPA = 1.62;
/** Radi de col·lisió: és ample d'esquena i de capa. */
export const RADI_PAPA = 0.40;
/** Pedra de l'estàtua: la mateixa de la Barraca i de la roca de fora (R23.2). */
export const PEDRA_PAPA = 0x9c968c;

/* ── colors ───────────────────────────────────────────────────────────────── */
const IVORI = 0xf2ede2;        // túnica: blanc d'ivori, no blanc de neu (res de neó)
const IVORI_FOSC = 0xddd3bf;   // plecs i baixos
const GRANAT = 0x8f2b26;       // capa pluvial i casulla
const GRANAT_FOSC = 0x6d1f1b;
const OR = 0xe2ba55;
const OR_FOSC = 0xbc9633;
const PELL = 0xdcb69a;
const PELL_FOSC = 0xc49a7c;
const BARBA = 0xeae4d5;
const ULL = 0x271d16;
const PEDRA_FOSCA = 0x7c766d;

/** Tres papes: canvia el color de la capa i de la casulla; la mitra i la pell, no. */
const VARIANTS_PAPA = [
  { casulla: GRANAT, casullaFosca: GRANAT_FOSC, mitra: IVORI, pell: PELL, barba: BARBA, or: OR },
  { casulla: 0x4f2a63, casullaFosca: 0x3a1e4a, mitra: 0xf1ead9, pell: 0xcf9f7f, barba: 0xe6dfcd, or: 0xd8ae4e },
  { casulla: 0x245049, casullaFosca: 0x183a35, mitra: 0xefe7d2, pell: 0xd8ab8c, barba: 0xeee9dc, or: 0xdcb85e },
];

const _v = new THREE.Vector3();

function mallaDe(peces, material, nom) {
  const llestes = peces.map((p) => (p.index ? p.toNonIndexed() : p));
  const g = mergeGeometries(llestes, false);
  for (const p of peces) p.dispose();
  const malla = new THREE.Mesh(g, material || new THREE.MeshStandardMaterial({ vertexColors: true }));
  malla.name = nom;
  malla.castShadow = true;
  malla.receiveShadow = true;
  return malla;
}

/* ───────────────────────────── el tron ───────────────────────────── */

/**
 * El tron de pedra del Papa Luna: graons, seient amb coixí, respatler acabat en punta, escut,
 * potes de lleó i creu d'or.
 * @returns {THREE.Group} grup amb `userData.tronPapa`, origen al sòl.
 */
export function crearTronPapa({ variant = 0 } = {}) {
  const pal = VARIANTS_PAPA[Math.abs(Math.round(variant)) % VARIANTS_PAPA.length];
  const pedraMat = new THREE.MeshStandardMaterial({ color: PEDRA_PAPA, roughness: 0.94, metalness: 0.02 });
  const peces = [];

  // ── graons (la peanya): tres lloses, la de baix més ampla
  peces.push(prepararPeca(new THREE.BoxGeometry(0.78, 0.10, 0.72), PEDRA_PAPA, CELDA_ATLES.PEDRA,
    { pos: [0, 0.05, 0], soroll: 0.003, llavor: 2 }));
  peces.push(prepararPeca(new THREE.BoxGeometry(0.66, 0.09, 0.62), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
    { pos: [0, 0.145, 0], soroll: 0.003, llavor: 3 }));
  peces.push(prepararPeca(new THREE.BoxGeometry(0.56, 0.17, 0.53), PEDRA_PAPA, CELDA_ATLES.PEDRA,
    { pos: [0, 0.275, -0.02], soroll: 0.004, llavor: 5 }));

  // ── seient: llosa que ix un poc per davant
  peces.push(prepararPeca(new THREE.BoxGeometry(0.55, 0.07, 0.55), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
    { pos: [0, 0.395, 0.02], soroll: 0.003, llavor: 7 }));

  // ── coixí de vellut al seient: quan ell s'alça, el tron queda viu
  peces.push(prepararPeca(new THREE.BoxGeometry(0.44, 0.085, 0.42), pal.casulla, CELDA_ATLES.TELA,
    { pos: [0, 0.472, 0.03], ombraBaix: 0.30, llavor: 9 }));
  peces.push(prepararPeca(new THREE.TorusGeometry(0.20, 0.012, 4, 7), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 1.05, 1], pos: [0, 0.445, 0.03] }));

  // ── respatler: dos muntants, el panell i el remat en punta
  for (const s of [-1, 1]) {
    peces.push(prepararPeca(new THREE.BoxGeometry(0.078, 0.82, 0.115), PEDRA_PAPA, CELDA_ATLES.PEDRA,
      { pos: [s * 0.218, 0.82, -0.235], soroll: 0.004, llavor: 11 + s }));
    // capitell: un poc més ample, com una columna
    peces.push(prepararPeca(new THREE.BoxGeometry(0.105, 0.07, 0.14), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
      { pos: [s * 0.218, 1.245, -0.235], soroll: 0.003, llavor: 13 + s }));
  }
  peces.push(prepararPeca(new THREE.BoxGeometry(0.345, 0.75, 0.09), PEDRA_PAPA, CELDA_ATLES.PEDRA,
    { pos: [0, 0.80, -0.245], soroll: 0.004, llavor: 17 }));
  peces.push(prepararPeca(new THREE.ConeGeometry(0.198, 0.30, 4), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
    { rot: [0, Math.PI / 4, 0], pos: [0, 1.325, -0.245], soroll: 0.003, llavor: 19 }));

  // ── entapissat de vellut al respatler: quan s'alça, el tron queda amb color
  peces.push(prepararPeca(new THREE.BoxGeometry(0.255, 0.52, 0.020), pal.casullaFosca, CELDA_ATLES.TELA,
    { pos: [0, 0.83, -0.192], ombraBaix: 0.30, llavor: 21 }));
  for (let i = 0; i < 4; i++) {
    peces.push(prepararPeca(new THREE.SphereGeometry(0.010, 4, 3), pal.or, CELDA_ATLES.METALL,
      { pos: [-0.108 + i * 0.072, 1.075, -0.180] }));
  }

  // ── escut daurat al respatler (la marca del Papa, no d'un rei qualsevol)
  peces.push(prepararPeca(new THREE.BoxGeometry(0.175, 0.195, 0.022), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.975, -0.196] }));
  peces.push(prepararPeca(new THREE.ConeGeometry(0.124, 0.12, 4), pal.or, CELDA_ATLES.METALL,
    { rot: [0, Math.PI / 4, Math.PI], pos: [0, 0.860, -0.196] }));
  peces.push(prepararPeca(new THREE.BoxGeometry(0.055, 0.10, 0.012), pal.casulla, CELDA_ATLES.TELA,
    { pos: [0, 0.99, -0.182] }));
  peces.push(prepararPeca(new THREE.BoxGeometry(0.10, 0.022, 0.012), pal.casulla, CELDA_ATLES.TELA,
    { pos: [0, 1.00, -0.182] }));

  // ── braços del tron: mènsula, pota de lleó i bola
  for (const s of [-1, 1]) {
    peces.push(prepararPeca(new THREE.BoxGeometry(0.088, 0.085, 0.44), PEDRA_PAPA, CELDA_ATLES.PEDRA,
      { pos: [s * 0.238, 0.475, 0.05], soroll: 0.003, llavor: 23 + s }));
    // pota de lleó: palmell i tres dits davant
    peces.push(prepararPeca(new THREE.SphereGeometry(0.062, 7, 5), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
      { escala: [1, 0.9, 1.15], pos: [s * 0.238, 0.445, 0.265] }));
    for (let i = 0; i < 3; i++) {
      peces.push(prepararPeca(new THREE.CapsuleGeometry(0.014, 0.045, 3, 5), PEDRA_FOSCA, CELDA_ATLES.PEDRA,
        { rot: [Math.PI / 2, 0, (i - 1) * 0.36], pos: [s * 0.238 + (i - 1) * 0.024, 0.428, 0.305] }));
    }
    peces.push(prepararPeca(new THREE.SphereGeometry(0.05, 7, 5), PEDRA_PAPA, CELDA_ATLES.PEDRA,
      { pos: [s * 0.238, 0.535, 0.245] }));
  }

  const grup = new THREE.Group();
  grup.name = 'tron_papa';
  grup.userData.tronPapa = { variant, alcada: 1.48 };
  grup.add(mallaDe(peces, pedraMat, 'tron_papa_pedra'));
  grup.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  return grup;
}

/* ───────────────────────────── el cos ───────────────────────────── */

function construirCos(pal, { variant = 0, material = null } = {}) {
  const llav = 3 + variant * 7;
  const cos = new THREE.Group();
  cos.name = 'papa_cos';
  const cap = new THREE.Group();
  cap.name = 'papa_cap';
  const bracEsq = new THREE.Group();
  bracEsq.name = 'papa_brac_esq';
  const bracDret = new THREE.Group();
  bracDret.name = 'papa_brac_dret';

  /* ══ 1 · LA TÚNICA: un con llarg fins al sòl (ací no hi ha cames) ══ */
  const cosPeces = [];
  const perfil = [
    new THREE.Vector2(0.300, 0.00),
    new THREE.Vector2(0.292, 0.07),
    new THREE.Vector2(0.263, 0.26),
    new THREE.Vector2(0.232, 0.50),
    new THREE.Vector2(0.208, 0.72),
    new THREE.Vector2(0.190, 0.90),
    new THREE.Vector2(0.158, 0.99),
    new THREE.Vector2(0.100, 1.045),
  ];
  cosPeces.push(prepararPeca(new THREE.LatheGeometry(perfil, 14), IVORI, CELDA_ATLES.TELA,
    { escala: [1, 1, 0.95], soroll: 0.004, llavor: llav, ombraBaix: 0.24 }));

  // baix de la túnica i rivet d'or: dos cercles que lliguen el con a terra
  cosPeces.push(prepararPeca(new THREE.TorusGeometry(0.298, 0.016, 4, 16), IVORI_FOSC, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 0.95, 1], pos: [0, 0.035, 0] }));
  cosPeces.push(prepararPeca(new THREE.TorusGeometry(0.288, 0.010, 4, 16), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 0.95, 1], pos: [0, 0.105, 0] }));

  // plecs: sis crestes verticals, primetes, perquè el con no semble un embut
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2 + 0.24;
    const x = Math.cos(a) * 0.246;
    const z = Math.sin(a) * 0.234;
    cosPeces.push(prepararPeca(new THREE.CylinderGeometry(0.010, 0.026, 0.62, 4), IVORI_FOSC, CELDA_ATLES.TELA,
      { rot: [-0.06, -a, 0], pos: [x, 0.34, z], llavor: llav + 20 + i }));
  }

  /* ══ 2 · LA CAPA PLUVIAL: set panys de vellut granat ══ */
  const PANYS = 9;
  for (let i = 0; i < PANYS; i++) {
    const a = Math.PI + (-1.55 + (i / (PANYS - 1)) * 3.10);   // arc de l'esquena, obert pel davant
    const radi = 0.262;
    const x = Math.sin(a) * radi;
    const z = Math.cos(a) * radi * 0.94;
    const to = i % 2 === 0 ? pal.casulla : pal.casullaFosca;
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.082, 0.68, 0.022), to, CELDA_ATLES.TELA,
      {
        rot: [0.16, a, 0], pos: [x, 0.690, z],
        llavor: llav + 30 + i, ombraBaix: 0.36,
      }));
    // rivet d'or al baix de cada pany
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.084, 0.024, 0.026), pal.or, CELDA_ATLES.METALL,
      { rot: [0.16, a, 0], pos: [x * 1.05, 0.362, z * 1.05] }));
    // faula d'or vertical als dos panys de la vora: la capa té «mà»
    if (i === 0 || i === PANYS - 1) {
      cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.020, 0.68, 0.026), pal.or, CELDA_ATLES.METALL,
        { rot: [0.16, a, 0], pos: [x * 1.01, 0.690, z * 1.01] }));
    }
  }
  // coll alt: el panell que puja per darrere el clatell i fa la silueta de pluvial
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.295, 0.235, 0.034), pal.casulla, CELDA_ATLES.TELA,
    { rot: [-0.40, 0, 0], pos: [0, 1.090, -0.198], llavor: llav + 80, ombraBaix: 0.30 }));
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.315, 0.030, 0.040), pal.or, CELDA_ATLES.METALL,
    { rot: [-0.40, 0, 0], pos: [0, 1.185, -0.222] }));
  for (const s of [-1, 1]) {
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.075, 0.215, 0.030), pal.casullaFosca, CELDA_ATLES.TELA,
      { rot: [-0.40, s * 0.42, 0], pos: [s * 0.165, 1.075, -0.155], llavor: llav + 81 + s }));
  }

  // coll de la capa i rivet de les espatles
  cosPeces.push(prepararPeca(new THREE.TorusGeometry(0.168, 0.030, 5, 14), pal.casullaFosca, CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 0.94, 1], pos: [0, 1.005, 0] }));

  // fermall: disc d'or amb pedra granat al pit
  cosPeces.push(prepararPeca(new THREE.CylinderGeometry(0.052, 0.052, 0.016, 10), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.965, 0.215] }));
  cosPeces.push(prepararPeca(new THREE.SphereGeometry(0.026, 6, 5), pal.casulla, CELDA_ATLES.METALL,
    { escala: [1, 1, 0.7], pos: [0, 0.965, 0.228] }));

  /* ══ 3 · LA CASULLA I LA FAULA D'OR DEL DAVANT ══ */
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.205, 0.52, 0.062), pal.casulla, CELDA_ATLES.TELA,
    { rot: [-0.05, 0, 0], pos: [0, 0.735, 0.238], llavor: llav + 40, ombraBaix: 0.30 }));
  for (const s of [-1, 1]) {
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.024, 0.52, 0.066), pal.or, CELDA_ATLES.METALL,
      { rot: [-0.05, 0, 0], pos: [s * 0.102, 0.735, 0.242] }));
  }
  // faula ampla al mig de la casulla, amb tres pedres de colors
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.036, 0.50, 0.026), pal.or, CELDA_ATLES.METALL,
    { rot: [-0.05, 0, 0], pos: [0, 0.735, 0.268] }));
  for (let i = 0; i < 3; i++) {
    cosPeces.push(prepararPeca(new THREE.SphereGeometry(0.017, 5, 4), i === 1 ? 0x2f5c93 : 0x8f2b26,
      CELDA_ATLES.METALL, { escala: [1, 1, 0.7], pos: [0, 0.60 + i * 0.13, 0.281] }));
  }
  // faixa ampla a la cintura
  cosPeces.push(prepararPeca(new THREE.TorusGeometry(0.238, 0.026, 5, 14), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 0.96, 1], pos: [0, 0.575, 0] }));

  // estola: dos basts que pengen del pit fins a la faixa, amb rivet
  for (const s of [-1, 1]) {
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.048, 0.40, 0.020), pal.casullaFosca, CELDA_ATLES.TELA,
      { rot: [0.02, 0, s * 0.05], pos: [s * 0.058, 0.79, 0.276], llavor: llav + 50 + s }));
    cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.052, 0.022, 0.022), pal.or, CELDA_ATLES.METALL,
      { rot: [0.02, 0, s * 0.05], pos: [s * 0.058, 0.605, 0.278] }));
  }

  // creu pectoral d'or, penjada del coll
  cosPeces.push(prepararPeca(new THREE.TorusGeometry(0.075, 0.008, 4, 12, Math.PI), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 1.040, 0.150] }));
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.026, 0.105, 0.014), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.975, 0.262] }));
  cosPeces.push(prepararPeca(new THREE.BoxGeometry(0.068, 0.024, 0.014), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.998, 0.262] }));

  // sabates: dos puntes fosques que asomen davall el baix de la túnica (quan s'alça, es veuen)
  for (const s of [-1, 1]) {
    cosPeces.push(prepararPeca(new THREE.CapsuleGeometry(0.038, 0.075, 3, 6), 0x3a2b26, CELDA_ATLES.PELL,
      { rot: [Math.PI / 2, 0, s * 0.18], escala: [1, 1, 0.72], pos: [s * 0.075, 0.030, 0.235] }));
  }

  cos.add(mallaDe(cosPeces, material, 'papa_tunica'));

  /* ══ 4 · EL CAP: crani, nas fort, celles bones, barba de tres flocs ══ */
  const crani = [];
  crani.push(prepararPeca(new THREE.IcosahedronGeometry(0.138, 1), pal.pell, CELDA_ATLES.PELL,
    { escala: [1.0, 1.06, 0.99], soroll: 0.003, llavor: llav + 3, ombraBaix: 0.22 }));

  // galtes buides: dos plans foscos als costats (el Papa era magre)
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.SphereGeometry(0.052, 5, 4), PELL_FOSC, CELDA_ATLES.PELL,
      { escala: [0.55, 0.8, 0.6], pos: [s * 0.082, -0.028, 0.072], ombraBaix: 0.3 }));
  }

  // nas fort, amb os propi per a la respiració
  crani.push(prepararPeca(new THREE.ConeGeometry(0.033, 0.090, 5), pal.pell, CELDA_ATLES.PELL,
    { rot: [Math.PI / 2 + 0.10, 0, 0], pos: [0, 0.014, 0.130] }));
  // el ganxo del nas: el tret que fa que siga ell i no un vell qualsevol
  crani.push(prepararPeca(new THREE.ConeGeometry(0.030, 0.062, 5), pal.pell, CELDA_ATLES.PELL,
    { rot: [Math.PI / 2 + 0.62, 0, 0], pos: [0, -0.012, 0.158] }));
  crani.push(prepararPeca(new THREE.SphereGeometry(0.028, 6, 5), pal.pell, CELDA_ATLES.PELL,
    { escala: [1, 0.88, 0.9], pos: [0, -0.028, 0.166] }));
  // os de la cella, una cresta que dona ombra als ulls
  crani.push(prepararPeca(new THREE.BoxGeometry(0.150, 0.026, 0.050), pal.pell, CELDA_ATLES.PELL,
    { rot: [0.22, 0, 0], pos: [0, 0.080, 0.112], ombraBaix: 0.34 }));

  // ulls fondos, amb parpella i celles que baixen cap al nas (caràcter)
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.SphereGeometry(0.0155, 6, 5), ULL, CELDA_ATLES.PELL,
      { pos: [s * 0.050, 0.044, 0.116] }));
    crani.push(prepararPeca(new THREE.BoxGeometry(0.058, 0.012, 0.020), PELL_FOSC, CELDA_ATLES.PELL,
      { rot: [0.18, 0, s * 0.06], pos: [s * 0.050, 0.062, 0.124] }));
    crani.push(prepararPeca(new THREE.BoxGeometry(0.068, 0.016, 0.024), pal.barba, CELDA_ATLES.PEL,
      { rot: [-0.10, 0, s * 0.28], pos: [s * 0.054, 0.083, 0.118] }));
  }

  // orelles
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.SphereGeometry(0.030, 5, 4), pal.pell, CELDA_ATLES.PELL,
      { escala: [0.55, 1, 0.8], pos: [s * 0.134, 0.006, 0.002] }));
  }

  // bigoti i barba de tres flocs
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.CylinderGeometry(0.016, 0.011, 0.10, 5), pal.barba, CELDA_ATLES.PEL,
      { rot: [0, 0, Math.PI / 2 + s * 0.42], pos: [s * 0.040, -0.030, 0.135] }));
  }
  crani.push(prepararPeca(new THREE.ConeGeometry(0.088, 0.40, 7), pal.barba, CELDA_ATLES.PEL,
    { rot: [Math.PI, 0, 0], escala: [1, 1, 0.78], pos: [0, -0.185, 0.070], llavor: llav + 4, ombraBaix: 0.34 }));
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.ConeGeometry(0.056, 0.27, 6), pal.barba, CELDA_ATLES.PEL,
      { rot: [Math.PI, 0, s * 0.12], escala: [1, 1, 0.72], pos: [s * 0.072, -0.130, 0.082], llavor: llav + 5 + s }));
  }

  // la mitra: dos panells amb aresta al davant, cinta d'or, creu i orelleres
  crani.push(prepararPeca(new THREE.CylinderGeometry(0.092, 0.136, 0.275, 4), pal.mitra, CELDA_ATLES.TELA,
    { escala: [1, 1, 0.44], rot: [0, Math.PI / 4, 0], pos: [0, 0.255, -0.014], llavor: llav + 6 }));
  crani.push(prepararPeca(new THREE.BoxGeometry(0.015, 0.276, 0.088), pal.mitra, CELDA_ATLES.TELA,
    { pos: [0, 0.256, -0.014] }));
  crani.push(prepararPeca(new THREE.TorusGeometry(0.130, 0.017, 5, 12), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], escala: [1, 0.46, 1], pos: [0, 0.110, -0.014] }));
  // Granats de la mitra
  for (const costat of [-1, 1]) {
    crani.push(prepararPeca(new THREE.OctahedronGeometry(0.027), 0x9c233a, CELDA_ATLES.METALL,
      { pos: [costat * 0.051, 0.233, 0.053], escala: [0.8, 1.45, 0.6], ombraBaix: 0.12 }));
  }
  // dos galons d'or al davant de la mitra
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.BoxGeometry(0.012, 0.28, 0.010), pal.or, CELDA_ATLES.METALL,
      { rot: [0, 0, s * 0.055], pos: [s * 0.052, 0.250, 0.040] }));
  }
  for (let i = 0; i < 3; i++) {
    crani.push(prepararPeca(new THREE.SphereGeometry(0.011, 5, 4), i === 1 ? 0x2f5c93 : 0x8f2b26,
      CELDA_ATLES.METALL, { escala: [1, 1, 0.65], pos: [(i - 1) * 0.062, 0.128, 0.056] }));
  }
  crani.push(prepararPeca(new THREE.BoxGeometry(0.018, 0.078, 0.016), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.300, 0.052] }));
  crani.push(prepararPeca(new THREE.BoxGeometry(0.050, 0.018, 0.016), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.312, 0.052] }));
  crani.push(prepararPeca(new THREE.SphereGeometry(0.019, 6, 5), pal.or, CELDA_ATLES.METALL,
    { pos: [0, 0.398, -0.014] }));
  // orelleres de la mitra, caient per darrere
  for (const s of [-1, 1]) {
    crani.push(prepararPeca(new THREE.BoxGeometry(0.040, 0.20, 0.020), pal.mitra, CELDA_ATLES.TELA,
      { rot: [0.18, 0, s * 0.07], pos: [s * 0.082, 0.010, -0.092] }));
    crani.push(prepararPeca(new THREE.BoxGeometry(0.042, 0.022, 0.022), pal.or, CELDA_ATLES.METALL,
      { rot: [0.18, 0, s * 0.07], pos: [s * 0.084, -0.082, -0.108] }));
  }

  cap.position.set(0, 1.215, 0.016);
  cap.add(mallaDe(crani, material, 'papa_cap_malla'));

  /* ══ 5 · ELS BRAÇOS: màniga de campana i mà de tres dits ══ */
  const braç = (s) => {
    const p = [];
    // espatla
    p.push(prepararPeca(new THREE.SphereGeometry(0.072, 7, 5), pal.casulla, CELDA_ATLES.TELA,
      { escala: [1, 1.05, 1], pos: [0, -0.02, 0], ombraBaix: 0.28 }));
    // braç
    p.push(prepararPeca(new THREE.CylinderGeometry(0.058, 0.050, 0.22, 7), pal.casulla, CELDA_ATLES.TELA,
      { pos: [0, -0.145, 0], llavor: llav + 60 + s }));
    // màniga de campana (el detall litúrgic)
    p.push(prepararPeca(new THREE.CylinderGeometry(0.048, 0.098, 0.19, 7), pal.casulla, CELDA_ATLES.TELA,
      { pos: [0, -0.300, 0], llavor: llav + 70 + s, ombraBaix: 0.26 }));
    p.push(prepararPeca(new THREE.TorusGeometry(0.096, 0.011, 4, 10), pal.or, CELDA_ATLES.METALL,
      { rot: [Math.PI / 2, 0, 0], pos: [0, -0.394, 0] }));
    // canell i mà
    p.push(prepararPeca(new THREE.CylinderGeometry(0.030, 0.026, 0.055, 6), pal.pell, CELDA_ATLES.PELL,
      { pos: [0, -0.428, 0] }));
    p.push(prepararPeca(new THREE.SphereGeometry(0.042, 6, 5), pal.pell, CELDA_ATLES.PELL,
      { escala: [1, 0.92, 0.92], pos: [0, -0.470, 0.008] }));
    for (let i = 0; i < 3; i++) {
      p.push(prepararPeca(new THREE.CapsuleGeometry(0.011, 0.042, 2, 4), pal.pell, CELDA_ATLES.PELL,
        { rot: [0.55, 0, (i - 1) * 0.30], pos: [(i - 1) * 0.021, -0.500, 0.043] }));
    }
    // l'anell del pescador: un cercle d'or primet al dit de dalt
    p.push(prepararPeca(new THREE.TorusGeometry(0.014, 0.005, 4, 8), pal.or, CELDA_ATLES.METALL,
      { rot: [0.55, 0, 0], pos: [-0.021, -0.484, 0.050] }));
    return p;
  };
  bracEsq.position.set(-0.245, 0.985, 0.02);
  bracEsq.add(mallaDe(braç(-1), material, 'papa_brac_esq_malla'));
  bracDret.position.set(0.245, 0.985, 0.02);
  bracDret.add(mallaDe(braç(1), material, 'papa_brac_dret_malla'));

  /* ══ 6 · EL BÀCUL: cosit al cos, no a la mà ══ */
  const bacul = [];
  bacul.push(prepararPeca(new THREE.CylinderGeometry(0.014, 0.018, 1.02, 6), pal.or, CELDA_ATLES.METALL,
    { pos: [0.330, 0.585, 0.135] }));
  bacul.push(prepararPeca(new THREE.TorusGeometry(0.080, 0.015, 5, 12, Math.PI * 1.4), pal.or, CELDA_ATLES.METALL,
    { rot: [0, Math.PI / 2, 0.55], pos: [0.330, 1.115, 0.135] }));
  bacul.push(prepararPeca(new THREE.SphereGeometry(0.028, 6, 5), pal.or, CELDA_ATLES.METALL,
    { pos: [0.330, 0.075, 0.135] }));
  bacul.push(prepararPeca(new THREE.TorusGeometry(0.030, 0.009, 4, 10), pal.or, CELDA_ATLES.METALL,
    { rot: [Math.PI / 2, 0, 0], pos: [0.330, 0.585, 0.135] }));
  cos.add(mallaDe(bacul, material, 'papa_bacul'));

  cos.add(cap, bracEsq, bracDret);
  return { cos, cap, bracEsq, bracDret };
}

/** La closca de pedra: la mateixa forma, un poc més gran, i opaca mentre és estàtua. */
function ferClosques(grups, material) {
  // primer es recullen: si es creen dins del traverse, el fill acabat de nàixer
  // també es recorre i es pixa dalt de si mateix fins a trencar la pila
  const malles = [];
  for (const g of grups) g.traverse((o) => { if (o.isMesh) malles.push(o); });
  const closques = [];
  for (const o of malles) {
    // el bàcul es queda sense closca: ja és d'or i no s'ha de tornar pedra
    if (/bacul/i.test(o.name)) continue;
    const pedra = new THREE.Mesh(o.geometry, material);
    pedra.name = `${o.name}_pedra`;
    pedra.castShadow = true;
    pedra.receiveShadow = true;
    pedra.scale.setScalar(1.014);
    pedra.userData.esClosca = true;
    o.add(pedra);
    closques.push(pedra);
  }
  return closques;
}

/* ───────────────────────────── el Papa ───────────────────────────── */

/**
 * Crea el Papa Luna.
 * @param {object} [opcions]
 * @param {number} [opcions.variant=0] 0 granat · 1 morat · 2 verd
 * @param {boolean} [opcions.ambTron=false] munta el tron davall (si el motor el vol junt)
 * @param {boolean} [opcions.estatua=true] comença de pedra (estàtua)
 * @returns {object} Visual: `{ objecte, alcada, radi, actualitzar, flash, destruir, alcar, seure, postura, tron }`
 */
export function crearPapaLuna({ variant = 0, ambTron = false, estatua = true } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.papa_luna || equilibri?.herois?.papa_luna;
  const alcada = conf?.alcada ?? ALCADA_PAPA;
  const radi = conf?.radi ?? RADI_PAPA;
  const idx = Math.abs(Math.round(variant)) % VARIANTS_PAPA.length;
  const pal = VARIANTS_PAPA[idx];

  const materialBase = obtenirMaterialCriatura().clone();
  materialBase.name = 'mat_papa_luna';
  const materialPedra = new THREE.MeshStandardMaterial({
    color: PEDRA_PAPA, roughness: 0.97, metalness: 0.0,
    flatShading: true,                // cares planes: sembla tallat, no fos
    transparent: true, opacity: 1,
  });
  materialPedra.name = 'mat_papa_pedra';

  const grup = new THREE.Group();
  grup.name = 'papa_luna';
  grup.userData.papaLuna = { versio: VERSIO_PAPA, variant: idx };

  const parts = construirCos(pal, { variant: idx, material: materialBase });
  parts.cos.position.y = 0;
  grup.add(parts.cos);
  const closques = ferClosques([parts.cos], materialPedra);

  let tron = null;
  if (ambTron) {
    tron = crearTronPapa({ variant: idx });
    tron.position.set(0, 0, -0.06);
    grup.add(tron);
  }

  const escala = alcada / ALCADA_PAPA;
  if (Math.abs(escala - 1) > 1e-4) grup.scale.setScalar(escala);

  /* ── estat intern ── */
  let temps = 0;
  let postura = estatua ? 0 : 1;   // 0 = assegut de pedra · 1 = dret
  let objectiu = postura;
  let velocitat = 1 / 1.35;        // postures per segon (1,35 s per alçar-se)
  let animActual = estatua ? ANIM.REPOS : ANIM.CAMINAR;
  let flashTemps = 0;
  const esperes = [];

  function aplicarPostura(dt, anim) {
    const pas = Math.max(0, dt) * velocitat;
    if (postura < objectiu) postura = Math.min(objectiu, postura + pas);
    else if (postura > objectiu) postura = Math.max(objectiu, postura - pas);

    const p = postura;
    const e = p * p * (3 - 2 * p);           // suavitza el pas
    const t = temps;

    // el cos puja, s'estira i s'endrecega
    parts.cos.position.y = -0.26 * (1 - e);
    parts.cos.position.z = 0.05 * (1 - e);
    parts.cos.rotation.x = -0.115 * (1 - e);
    parts.cos.scale.set(1 + 0.015 * (1 - e), 0.895 + 0.105 * e, 1 + 0.02 * (1 - e));

    // el cap: ajupit quan és estàtua, alt quan és persona; sempre vigilant
    const respira = Math.sin(t * 1.55) * 0.012;
    parts.cap.rotation.x = 0.16 * (1 - e) - 0.05 * e + respira * (0.4 + 0.6 * e);
    parts.cap.rotation.y = Math.sin(t * 0.47) * 0.16 * (0.25 + 0.75 * e);

    // braços: descansant als braços del tron → caiguts → alçats per a carregar
    let maEsq = -0.62 * (1 - e) - 0.06;
    let maDret = -0.66 * (1 - e) - 0.04;
    let obrir = 0.30 * (1 - e) + 0.10;

    if (anim === ANIM.CAMINAR || anim === ANIM.CORRER) {
      const f = t * (anim === ANIM.CORRER ? 8.4 : 5.6);
      const s = Math.sin(f);
      maEsq = -s * (anim === ANIM.CORRER ? 0.85 : 0.5) - 0.05;
      maDret = s * (anim === ANIM.CORRER ? 0.85 : 0.5) - 0.05;
      obrir = 0.16;
      parts.cos.position.y += Math.abs(Math.cos(f)) * 0.028 * e;
      parts.cos.rotation.z = s * 0.03 * e;
      parts.cap.rotation.x += -0.06 * e;
    } else if (anim === ANIM.ATACAR) {
      const cicle = (t * 1.6) % 1;
      const colp = Math.sin(Math.min(1, cicle / 0.55) * Math.PI);
      maDret = -1.9 * colp - 0.1;
      maEsq = -0.9 * colp - 0.2;
      obrir = 0.25 + 0.35 * colp;
      parts.cos.rotation.x = -0.30 * colp;
      parts.cap.rotation.x = -0.22 * colp;
    } else if (anim === ANIM.FERIT) {
      const x = Math.exp(-t * 5);
      parts.cos.rotation.x = 0.22 * x;
      parts.cos.rotation.z = Math.sin(t * 20) * 0.06 * x;
    } else if (anim === ANIM.ESTABORNIT) {
      parts.cos.rotation.z = 0.20;
      parts.cap.rotation.z = 0.28;
    } else if (anim === ANIM.CELEBRAR) {
      maEsq = -2.1;
      maDret = -2.1;
      obrir = 0.36;
    } else if (anim === ANIM.ESPECIAL) {
      // el gest d'alçar-se: un espent arrere i la mitra cap amunt
      const impuls = Math.max(0, Math.sin(e * Math.PI)) * (1 - e);
      parts.cos.rotation.x = -0.18 - 0.22 * impuls;
      maEsq = -1.35 - 0.5 * impuls;
      maDret = -1.55 - 0.4 * impuls;
      obrir = 0.34;
    }

    // tremolor de pedra que es trenca, només en el primer terç de l'alçada
    if (p > 0.02 && p < 0.42) {
      const tr = Math.sin(t * 46) * 0.006 * (1 - p / 0.42);
      parts.cos.position.x = tr;
      parts.cap.rotation.z = tr * 2.2;
    } else {
      parts.cos.position.x = 0;
      parts.cap.rotation.z = 0;
    }

    parts.bracEsq.rotation.set(maEsq, 0, obrir);
    parts.bracDret.rotation.set(maDret, 0, -obrir);
    parts.bracEsq.position.y = 0.985 + (1 - e) * 0.01;
    parts.bracDret.position.y = 0.985 + (1 - e) * 0.01;
  }

  function pintarPedra() {
    // 1 = pedra opaca · 0 = sense pedra
    const op = 1 - postura;
    materialPedra.opacity = op;
    materialPedra.transparent = op < 0.995;
    materialPedra.depthWrite = op > 0.9;
    const visible = op > 0.012;
    for (const c of closques) c.visible = visible;
  }

  /* ── l'animació es resol com la resta del bestiari ── */
  function resoldre(anim) {
    if (anim === ANIM.PENJAT) return ANIM.ESTABORNIT;
    return anim;
  }

  function actualitzar(dt = 0, entitat = {}) {
    const pas = Math.max(0, Math.min(0.25, dt || 0));
    temps += pas;
    const anim = resoldre(entitat?.anim || ANIM.REPOS);
    if (anim !== animActual) animActual = anim;
    objectiu = (anim === ANIM.REPOS || anim === ANIM.FERIT || anim === ANIM.ESTABORNIT) ? 0 : 1;
    aplicarPostura(pas, animActual);
    pintarPedra();

    if (flashTemps > 0) {
      flashTemps -= pas;
      const k = Math.max(0, flashTemps / 0.18);
      materialBase.emissiveIntensity = 0.5 + 1.4 * k;
      if (flashTemps <= 0) {
        materialBase.emissive.setHex(0x000000);
        materialBase.emissiveIntensity = 0;
      }
    }

    if (esperes.length) {
      for (let i = esperes.length - 1; i >= 0; i--) {
        const e = esperes[i];
        e.resta -= pas;
        if (e.resta <= 0 || (e.destí === 1 ? postura >= 0.999 : postura <= 0.001)) {
          esperes.splice(i, 1);
          e.resoldre();
        }
      }
    }
    return { postura, anim: animActual };
  }

  function esperarPostura(destí, durada = null) {
    if (destí === 1 && postura >= 0.999) return Promise.resolve();
    if (destí === 0 && postura <= 0.001) return Promise.resolve();
    velocitat = durada ? 1 / Math.max(0.05, durada) : velocitat;
    objectiu = destí;
    return new Promise((resoldre) => {
      esperes.push({ destí, resta: (durada ?? 1.4) + 0.6, resoldre });
    });
  }

  function alcar({ durada = 1.35 } = {}) {
    return esperarPostura(1, durada);
  }

  function seure({ durada = 1.6 } = {}) {
    return esperarPostura(0, durada);
  }

  /** Postura fixa (per a una prova o una escena congelada): 0 assegut, 1 dret. */
  function posarPostura(v) {
    postura = Math.max(0, Math.min(1, Number(v) || 0));
    objectiu = postura;
    aplicarPostura(0, animActual);
    pintarPedra();
  }

  function flash(color = 0xfff0c8) {
    materialBase.emissive = new THREE.Color(color);
    materialBase.emissiveIntensity = 1.6;
    flashTemps = 0.18;
  }

  function destruir() {
    grup.traverse((o) => {
      if (!o.isMesh) return;
      o.geometry?.dispose();
    });
    materialBase.dispose();
    materialPedra.dispose();
  }

  aplicarPostura(0, animActual);
  pintarPedra();

  return {
    objecte: grup,
    alcada,
    radi,
    actualitzar,
    flash,
    destruir,
    alcar,
    seure,
    posarPostura,
    get postura() { return postura; },
    get anim() { return animActual; },
    get dePedra() { return postura < 0.5; },
    set postura(v) { postura = Math.max(0, Math.min(1, Number(v) || 0)); pintarPedra(); },
    tron,
    parts,
    materials: { cos: materialBase, pedra: materialPedra },
  };
}

/** Allibera res compartit (este model no usa plantilles en cau: no hi ha res a fer). */
export function alliberarPapaLuna() {}

export default { crearPapaLuna, crearTronPapa, alliberarPapaLuna, VERSIO_PAPA, ALCADA_PAPA, PEDRA_PAPA };
