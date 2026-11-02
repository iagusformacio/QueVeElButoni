/**
 * Objectes visuals de categories PROJECTIL i DECORAT (joc/src/art/objectes/projectils_decorats.js):
 * - projectil_cudol, projectil_mal_ull, projectil_caramel, projectil_petard.
 * - porta_apostols: portada gòtica ogival de la Seu amb arquivoltes, rosetó i portal taronja Halloween.
 * - drac_penjat: el caiman dissecat de 1606 penjant de la corda a la volta del Patriarca abans de despertar!
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialMoble } from '../materials.js';
import { prepararPeca, fusionarGeometries, tubCorbat } from '../esquelet.js';
import { obtindreGeomCached, crearVisualObjecte } from './items.js';

function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  return geom;
}

// ── 1. QUATRE PROJECTILS AMB SILUETA CLARA I GIR PROCEDURAL ──────────────────

function construirGeomProjectil(tipus) {
  const p = [];
  if (tipus === 'projectil_cudol') {
    // Còdol grisenc-ocre del riu Túria amb deixant de pols al voltant
    p.push(prepararPeca(
      new THREE.DodecahedronGeometry(0.11, 0),
      0xa89b88,
      CELDA_ATLES.PEDRA,
      { escala: [1.15, 0.85, 1.0], soroll: 0.012, ombraBaix: 0.16 }
    ));
    p.push(prepararPeca(
      new THREE.TorusGeometry(0.135, 0.015, 4, 8),
      0xd9ccb4,
      CELDA_ATLES.PALLA,
      { rot: [Math.PI / 2, 0.25, 0], ombraBaix: 0 }
    ));
  } else if (tipus === 'projectil_mal_ull') {
    // Globus ocular verd-morat de la Quarantamaula amb pupil·la vertical i halo màgic!
    p.push(prepararPeca(
      new THREE.IcosahedronGeometry(0.105, 1),
      0x4cff7c,
      CELDA_ATLES.LLUM_MAGICA,
      { ombraBaix: 0 }
    ));
    p.push(prepararPeca(
      new THREE.BoxGeometry(0.032, 0.14, 0.05),
      0x2c0e3d,
      CELDA_ATLES.METALL,
      { pos: [0, 0, 0.085] }
    ));
    p.push(prepararPeca(
      new THREE.TorusGeometry(0.145, 0.018, 4, 9),
      0xb64cff,
      CELDA_ATLES.LLUM_MAGICA,
      { rot: [0.6, 0.4, 0], ombraBaix: 0 }
    ));
  } else if (tipus === 'projectil_caramel') {
    // Caramel dur fúcsia i daurat del Xiquet amb dos llacets blancs de cel·lofana!
    p.push(prepararPeca(
      new THREE.OctahedronGeometry(0.095, 1),
      0xff4499,
      CELDA_ATLES.CARAMELS,
      { escala: [1.2, 0.9, 0.9], ombraBaix: 0 }
    ));
    for (const s of [-1, 1]) {
      p.push(prepararPeca(
        new THREE.ConeGeometry(0.06, 0.085, 5),
        0xfffaf2,
        CELDA_ATLES.OS,
        { rot: [0, 0, s * (Math.PI / 2)], pos: [s * 0.14, 0, 0], ombraBaix: 0 }
      ));
    }
  } else {
    // projectil_petard: mascletet roig volant amb cua d'espurnes grogues!
    p.push(prepararPeca(
      new THREE.CylinderGeometry(0.052, 0.055, 0.19, 7),
      0xe02824,
      CELDA_ATLES.SOCARRAT,
      { rot: [Math.PI / 2, 0, 0], ombraBaix: 0.12 }
    ));
    p.push(prepararPeca(
      new THREE.TorusGeometry(0.056, 0.014, 4, 7),
      0xd8be82,
      CELDA_ATLES.ESPART,
      { pos: [0, 0, 0] }
    ));
    p.push(prepararPeca(
      new THREE.OctahedronGeometry(0.068, 0),
      0xffe448,
      CELDA_ATLES.ULL_BRASA,
      { pos: [0, 0, -0.13], ombraBaix: 0 }
    ));
  }
  return fusionarGeometries(p);
}

// ── 2. DECORATS ICÒNICS (porta_apostols i drac_penjat) ───────────────────────

function construirGeomPortaApostols() {
  const p = [];
  const af = (g) => p.push(g);

  // Escaló gòtic i brancals escalonats amb fornícules dels apòstols a banda i banda
  af(prepararPeca(
    new THREE.BoxGeometry(1.12, 0.08, 0.42),
    0x948874,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.04, 0], ombraBaix: 0.24 }
  ));
  for (const s of [-1, 1]) {
    af(prepararPeca(
      new THREE.BoxGeometry(0.24, 0.92, 0.34),
      0xb5a68e,
      CELDA_ATLES.PEDRA,
      { pos: [s * 0.4, 0.5, 0], ombraBaix: 0.2 }
    ));
    // Petites estàtues dels apòstols als brancals gòtics!
    af(prepararPeca(
      new THREE.CylinderGeometry(0.04, 0.046, 0.26, 6),
      0xd8ccb2,
      CELDA_ATLES.OS,
      { pos: [s * 0.34, 0.48, 0.16], ombraBaix: 0.1 }
    ));
  }

  // Arquivoltes gòtiques apuntades + gablet triangular i rosetó calat de Santa Maria!
  const arquivolta = tubCorbat(
    [
      [-0.4, 0.88, 0.02],
      [-0.3, 1.12, 0.02],
      [0, 1.28, 0.02],
      [0.3, 1.12, 0.02],
      [0.4, 0.88, 0.02],
    ],
    () => 0.095,
    6,
    5
  );
  af(prepararPeca(arquivolta, 0xc4b59b, CELDA_ATLES.PEDRA, { ombraBaix: 0.08 }));
  af(prepararPeca(
    new THREE.CylinderGeometry(0.15, 0.15, 0.06, 8),
    0xffb038,
    CELDA_ATLES.LLUM_MAGICA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 1.06, 0.08], ombraBaix: 0 }
  ));

  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomVortexHalloween() {
  const p = [];
  // Cortina d'energia taronja carabassa de Halloween per on entren els invasors!
  p.push(prepararPeca(
    new THREE.BoxGeometry(0.56, 0.84, 0.07),
    0xff7818,
    CELDA_ATLES.ULL_BRASA,
    { pos: [0, 0.48, 0], ombraBaix: 0 }
  ));
  p.push(prepararPeca(
    new THREE.OctahedronGeometry(0.2, 1),
    0xffcf48,
    CELDA_ATLES.ULL_GROC,
    { escala: [1.0, 1.5, 0.3], pos: [0, 0.5, 0.03], ombraBaix: 0 }
  ));
  return fusionarGeometries(p);
}

function construirGeomSuportPatriarca() {
  const p = [];
  // Lloses i basament discret del claustre del Patriarca a y = 0 + mènsula alta amb ganxo a y = 1.42
  p.push(prepararPeca(
    new THREE.CylinderGeometry(0.32, 0.36, 0.04, 8),
    0x6e665c,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.02, 0], ombraBaix: 0.25 }
  ));
  p.push(prepararPeca(
    new THREE.BoxGeometry(0.14, 1.42, 0.14),
    0x857b6f,
    CELDA_ATLES.PEDRA,
    { pos: [0, 0.71, -0.34], ombraBaix: 0.22 }
  ));
  p.push(prepararPeca(
    new THREE.BoxGeometry(0.14, 0.1, 0.44),
    0x786f64,
    CELDA_ATLES.PEDRA,
    { pos: [0, 1.4, -0.16] }
  ));
  p.push(prepararPeca(
    new THREE.TorusGeometry(0.05, 0.016, 4, 7),
    0x2c2f38,
    CELDA_ATLES.METALL,
    { pos: [0, 1.33, 0] }
  ));
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomCaimanPenjat() {
  // Pivotat dalt al ganxo (y = 0 dins del grup pèndol) i penjant cap avall fins a y = -1.16!
  const p = [];
  const af = (g) => p.push(g);

  // Corda d'espart tensa i llaç al morro/coll del caiman dissecat de 1606
  af(prepararPeca(
    new THREE.CylinderGeometry(0.018, 0.018, 0.26, 5),
    0xcfb37c,
    CELDA_ATLES.ESPART,
    { pos: [0, -0.13, 0] }
  ));
  af(prepararPeca(
    new THREE.TorusGeometry(0.095, 0.022, 4, 8),
    0xc4a46a,
    CELDA_ATLES.ESPART,
    { rot: [Math.PI / 2, 0, 0], pos: [0, -0.36, 0] }
  ));

  // Morro allargat cap amunt, tronc escamós oliva-bronze polsegós i cua encorbada avall!
  af(prepararPeca(
    new THREE.ConeGeometry(0.095, 0.28, 6),
    0x687548,
    CELDA_ATLES.PELL,
    { pos: [0, -0.22, 0.02], ombraBaix: 0.1 }
  ));
  const cosCaiman = tubCorbat(
    [
      [0, -0.34, 0],
      [0, -0.58, -0.02],
      [0, -0.84, 0.02],
      [0.04, -1.06, 0.1],
      [0.12, -1.16, 0.22],
    ],
    [0.11, 0.155, 0.115, 0.065, 0.025],
    7,
    7
  );
  af(prepararPeca(cosCaiman, 0x5c6940, CELDA_ATLES.PELL, { soroll: 0.008, ombraBaix: 0.18 }));

  // Quatre potes curtes obertes rígides de rèptil dissecat + ulls tancats groguencs
  for (const s of [-1, 1]) {
    for (const [yy, rotZ] of [[-0.48, 0.75], [-0.78, 0.85]]) {
      af(prepararPeca(
        new THREE.CylinderGeometry(0.032, 0.024, 0.2, 5),
        0x515d38,
        CELDA_ATLES.PELL,
        { rot: [0.25, 0, s * rotZ], pos: [s * 0.16, yy, 0.03] }
      ));
    }
  }
  return fusionarGeometries(p);
}

export function crearProjectilODecoratVisual(tipus) {
  const mat = obtenirMaterialMoble();
  const arrel = new THREE.Group();

  if (tipus.startsWith('projectil_')) {
    const nucli = new THREE.Mesh(
      obtindreGeomCached(`proj_${tipus}`, () => construirGeomProjectil(tipus)),
      mat
    );
    nucli.geometry.computeBoundingBox();
    const minYGeom = nucli.geometry.boundingBox ? nucli.geometry.boundingBox.min.y : -0.11;
    const yBase = Math.max(0.01, -minYGeom + 0.005);
    nucli.position.y = yBase;
    arrel.add(nucli);

    return crearVisualObjecte({
      tipus,
      arrel,
      alcada: yBase * 2,
      radi: 0.15,
      animar(t, _dt, ent) {
        const volAlt = ent?.pos !== undefined && (ent.pos.y ?? 0) < 0.06 ? 0.36 : yBase;
        nucli.position.y = volAlt + Math.sin(t * 12) * 0.018;
        if (tipus === 'projectil_cudol') {
          nucli.rotation.set(t * 9.5, t * 6.2, 0);
        } else if (tipus === 'projectil_mal_ull') {
          nucli.rotation.z = Math.sin(t * 10) * 0.25;
          nucli.scale.setScalar(1 + Math.sin(t * 14) * 0.12);
        } else if (tipus === 'projectil_caramel') {
          nucli.rotation.y = t * 14;
          nucli.rotation.x = Math.sin(t * 8) * 0.35;
        } else {
          nucli.rotation.z = t * 15;
          nucli.scale.setScalar(1 + Math.sin(t * 24) * 0.09);
        }
      },
    });
  }

  if (tipus === 'porta_apostols') {
    const pedra = new THREE.Mesh(obtindreGeomCached('dec_apostols_pedra', construirGeomPortaApostols), mat);
    const vortex = new THREE.Mesh(obtindreGeomCached('dec_apostols_vortex', construirGeomVortexHalloween), mat);
    arrel.add(pedra, vortex);
    return crearVisualObjecte({
      tipus,
      arrel,
      alcada: 1.32,
      radi: 0.56,
      animar(t, _dt, ent) {
        const intens = ent?.anim === ANIM.ESPECIAL || ent?.anim === ANIM.ATACAR ? 0.16 : 0.06;
        const sx = 1 + Math.sin(t * 4.2) * intens;
        const sy = 1 + Math.cos(t * 3.3) * (intens * 0.6);
        vortex.scale.set(sx, sy, 1);
      },
    });
  }

  // drac_penjat: suport al claustre + caiman dissecat penjant que oscil·la amb les espardenyades!
  const suport = new THREE.Mesh(obtindreGeomCached('dec_drac_suport', construirGeomSuportPatriarca), mat);
  const pendol = new THREE.Group();
  pendol.position.set(0, 1.33, 0);
  const caiman = new THREE.Mesh(obtindreGeomCached('dec_drac_caiman', construirGeomCaimanPenjat), mat);
  pendol.add(caiman);
  arrel.add(suport, pendol);

  return crearVisualObjecte({
    tipus,
    arrel,
    alcada: 1.42,
    radi: 0.38,
    animar(t, _dt, ent) {
      const colpejat = ent?.anim === ANIM.FERIT || ent?.anim === ANIM.ESPECIAL;
      const amp = colpejat ? 0.34 : 0.055;
      const vel = colpejat ? 14 : 1.7;
      pendol.rotation.z = Math.sin(t * vel) * amp;
      pendol.rotation.x = Math.cos(t * vel * 0.8) * amp * 0.55;
      caiman.rotation.y = Math.sin(t * (colpejat ? 9 : 0.9)) * (colpejat ? 0.45 : 0.12);
    },
  });
}
