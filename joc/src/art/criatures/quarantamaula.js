/**
 * Model 3D procedimental i animacions de la Quarantamaula (joc/src/art/criatures/quarantamaula.js).
 * Meitat gallina gegant i meitat home fornit i gepat (alçada 0,9 m): cresta roja enorme,
 * bec groc ganxut, plomatge negre i rogenc al coll, gepa i cua, potes escamoses d'au
 * i braços musculosos acabats en urpes grans per a fer la cudolada.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  tubCorbat,
  prepararPeca,
  maTancada,
  taller,
  membre,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.9;

const VARIANTS_QUARANTAMAULA = [
  { plomaFosca: 0x241d26, plomaRoja: 0x7d291e, pell: 0xb88262, cresta: 0xd92626, bec: 0xe6b422 },
  { plomaFosca: 0x1d2229, plomaRoja: 0x8f3b1b, pell: 0xa87556, cresta: 0xc91e2e, bec: 0xdca41c },
  { plomaFosca: 0x2b201c, plomaRoja: 0x692128, pell: 0xc28d6c, cresta: 0xe33022, bec: 0xf0be2e },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.31, -0.02] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.02, 0], rot: [0.22, 0, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.34, 0.08], rot: [-0.18, 0, 0] },
  { nom: 'becInf', pare: 'cap', pos: [0, 0.032, 0.095] },
  { nom: 'cua', pare: 'maluc', pos: [0, 0.04, -0.14] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.21, 0.25, 0.03], rot: [0.1, 0, 0.22] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.04, -0.17, 0.03], rot: [-0.48, 0, -0.08] },
  { nom: 'bracDret', pare: 'cos', pos: [0.21, 0.25, 0.03], rot: [0.1, 0, -0.22] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.04, -0.17, 0.03], rot: [-0.48, 0, 0.08] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.115, -0.02, 0.01] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.115, -0.02, 0.01] },
];

const cachePlantilles = new Map();

function construirPlantillaQuarantamaula(variantIdx) {
  const pal = VARIANTS_QUARANTAMAULA[variantIdx % VARIANTS_QUARANTAMAULA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. TORS FORNIT I GEPAT + MANTELL DE PLOMES NEGRES I ROGENQUES
  const perfilTors = [
    new THREE.Vector2(0.135, -0.02),
    new THREE.Vector2(0.175, 0.08),
    new THREE.Vector2(0.215, 0.2),
    new THREE.Vector2(0.195, 0.31),
    new THREE.Vector2(0.115, 0.36),
    new THREE.Vector2(0.03, 0.375),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilTors, 21),
    pal.pell,
    CELDA_ATLES.PELL,
    {
      escala: [1.08, 1, 0.92],
      soroll: 0.005,
      llavor: 19 + variantIdx,
      ombraBaix: 0.24,
    }
  ));

  // Faixa fosca esfilagarsada a la cintura
  afegir('maluc', prepararPeca(
    new THREE.CylinderGeometry(0.16, 0.145, 0.11, 21),
    0x3b2c38,
    CELDA_ATLES.TELA,
    { escala: [1.08, 1, 0.95], pos: [0, 0.01, 0] }
  ));

  // Gepa gran de plomes negres i rogenques a l'esquena i al coll
  afegir('cos', prepararPeca(
    new THREE.IcosahedronGeometry(0.165, 1),
    pal.plomaFosca,
    CELDA_ATLES.PEL,
    {
      escala: [1.14, 1.05, 0.95],
      pos: [0, 0.24, -0.085],
      soroll: 0.008,
      llavor: 41,
      ombraBaix: 0.26,
    }
  ));
  // Collaret de plomes eriçades rogenques al voltant de les espatles
  for (let i = 0; i < 7; i++) {
    const a = -2.2 + (i / 6) * 4.4;
    afegir('cos', prepararPeca(
      new THREE.ConeGeometry(0.048, 0.14, 14),
      i % 2 === 0 ? pal.plomaRoja : pal.plomaFosca,
      CELDA_ATLES.PEL,
      {
        escala: [1, 1, 0.45],
        rot: [-0.65, a, 0],
        pos: [Math.sin(a) * 0.145, 0.31, Math.cos(a) * 0.11 - 0.02],
      }
    ));
  }

  // 2. CAP DE GALLINA GEGANT AMB CRESTA ROJA ENORME I BEC GROC
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.115, 1),
    pal.plomaRoja,
    CELDA_ATLES.PEL,
    {
      escala: [0.92, 1.05, 1.14],
      pos: [0, 0.08, 0.01],
      soroll: 0.005,
      llavor: 53,
    }
  ));

  // Cresta roja dentada enorme (5 puntes que arriben a y ≈ 0,90 m)
  const perfilCresta = [
    [0, 0.19, 0.075, 0.042, 0.095],
    [0, 0.215, 0.035, 0.048, 0.125],
    [0, 0.222, -0.012, 0.052, 0.135],
    [0, 0.205, -0.058, 0.045, 0.11],
    [0, 0.175, -0.095, 0.036, 0.085],
  ];
  for (const [cx, cy, cz, r, h] of perfilCresta) {
    afegir('cap', prepararPeca(
      new THREE.ConeGeometry(r, h, 14),
      pal.cresta,
      CELDA_ATLES.PELL,
      { escala: [0.36, 1, 1.1], rot: [-0.12, 0, 0], pos: [cx, cy, cz], ombraBaix: 0.1 }
    ));
  }

  // Bec superior ganxut i bec inferior articulat + barbons rojos penjant
  const becSup = tubCorbat(
    [
      [0, 0.072, 0.095],
      [0, 0.068, 0.165],
      [0, 0.036, 0.215],
    ],
    (t) => 0.046 * (1 - t * 0.82) + 0.004,
    4,
    4
  );
  afegir('cap', prepararPeca(becSup, pal.bec, CELDA_ATLES.OS, { escala: [0.85, 0.9, 1], ombraBaix: 0.12 }));

  afegir('becInf', prepararPeca(
    new THREE.ConeGeometry(0.032, 0.095, 14),
    pal.bec,
    CELDA_ATLES.OS,
    { escala: [0.82, 0.65, 1], rot: [Math.PI / 2 + 0.15, 0, 0], pos: [0, 0.004, 0.042] }
  ));
  for (const s of [-1, 1]) {
    afegir('becInf', prepararPeca(
      new THREE.SphereGeometry(0.024, 12, 8),
      pal.cresta,
      CELDA_ATLES.PELL,
      { escala: [0.65, 1.45, 0.85], pos: [s * 0.022, -0.034, 0.015] }
    ));
  }

  // Ulls ferotges d'au nocturna (emissius grocs amb cella fosca)
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.026, 12, 8),
      0xffffff,
      CELDA_ATLES.ULL_GROC,
      {
        escala: [0.7, 1, 1],
        rot: [0, s * 0.55, 0],
        pos: [s * 0.078, 0.096, 0.058],
        modeUV: 'planarZ',
        margeUV: 1 / 64,
        ombraBaix: 0,
      }
    ));
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.036, 0.014, 0.052),
      pal.plomaFosca,
      CELDA_ATLES.PEL,
      { rot: [0.22, s * 0.3, s * -0.25], pos: [s * 0.078, 0.122, 0.058] }
    ));
  }

  // 3. CUA DE PLOMES NEGRES I ROGENQUES EN VENTALL
  for (let i = -2; i <= 2; i++) {
    const ploma = tubCorbat(
      [
        [i * 0.024, 0, 0],
        [i * 0.048, 0.085 - Math.abs(i) * 0.015, -0.11],
        [i * 0.068, 0.045 - Math.abs(i) * 0.02, -0.22],
      ],
      (t) => 0.032 * (1 - t * 0.65),
      4,
      4
    );
    afegir('cua', prepararPeca(
      ploma,
      Math.abs(i) % 2 === 0 ? pal.plomaFosca : pal.plomaRoja,
      CELDA_ATLES.PEL,
      { escala: [0.65, 1.15, 1] }
    ));
  }

  // 4. BRAÇOS MUSCULOSOS AMB URPES GRANS D'OS
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      new THREE.IcosahedronGeometry(0.068, 1),
      pal.plomaFosca,
      CELDA_ATLES.PEL,
      { escala: [1.1, 0.95, 1.05], pos: [s * 0.01, -0.015, 0] }
    ));
    afegir(osSup, prepararPeca(
      membre(0.054, [s * 0.04, -0.17, 0.03], 'muscle'),
      pal.pell, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.048, [0, -0.185, 0.035], 'puny'),
      pal.pell, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.058, s),
      pal.pell,
      CELDA_ATLES.PELL,
      { escala: [1.12, 0.85, 1.15], pos: [0, -0.18, 0.035] }
    ));
    // Tres urpes corbades grans a cada mà
    for (let u = -1; u <= 1; u++) {
      afegir(osInf, prepararPeca(
        new THREE.ConeGeometry(0.016, 0.088, 14),
        0xe8dec5,
        CELDA_ATLES.OS,
        {
          rot: [2.35, 0, u * 0.25],
          pos: [u * 0.028, -0.215, 0.078],
          ombraBaix: 0.1,
        }
      ));
    }
  }

  // 5. POTES ESCAMOSES DE GALLINA GEGANT (plantades exactament a y = 0)
  for (const [nomOs, s] of [['camaEsq', -1], ['camaDreta', 1]]) {
    // Cuixa emplomada
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.072, 12, 8),
      pal.plomaFosca,
      CELDA_ATLES.PEL,
      { escala: [0.95, 1.25, 1.05], pos: [0, -0.075, 0] }
    ));
    // Tars escamós groc-ocre
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.026, 0.022, 0.18, 16),
      pal.bec,
      CELDA_ATLES.OS,
      { pos: [0, -0.195, -0.005] }
    ));
    // Tres dits davanters + esperó posterior a y = 0..0.026
    for (const d of [-0.38, 0, 0.38]) {
      afegir(nomOs, prepararPeca(
        new THREE.ConeGeometry(0.015, 0.11, 14),
        pal.bec,
        CELDA_ATLES.OS,
        {
          escala: [1, 1, 0.72],
          rot: [Math.PI / 2, 0, -d],
          pos: [Math.sin(d) * 0.038, 0.013 - 0.29, 0.045],
        }
      ));
    }
    afegir(nomOs, prepararPeca(
      new THREE.ConeGeometry(0.013, 0.065, 14),
      0xe8dec5,
      CELDA_ATLES.OS,
      { rot: [-Math.PI / 2 + 0.2, 0, 0], pos: [0, 0.022 - 0.29, -0.038] }
    ));
    void s;
  }

  // Plomes roges i negres que emmarquen el coll.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.ConeGeometry(0.049, 0.173, 6), pal.plomaRoja, CELDA_ATLES.PEL,
      { pos: [costat * 0.132, 0.281, 0.087], ombraBaix: 0.13, rot: [-0.25, 0, costat * 2.5] }));
    afegir('cos', prepararPeca(new THREE.ConeGeometry(0.049, 0.173, 6), pal.plomaFosca, CELDA_ATLES.PEL,
      { pos: [costat * 0.161, 0.281, 0.037], ombraBaix: 0.13, rot: [-0.25, 0, costat * 2.5] }));
    afegir('cos', prepararPeca(new THREE.ConeGeometry(0.049, 0.173, 6), pal.plomaRoja, CELDA_ATLES.PEL,
      { pos: [costat * 0.177, 0.281, -0.019], ombraBaix: 0.13, rot: [-0.25, 0, costat * 2.5] }));
  }

  const { relleu } = taller(afegir);
  // Tres filades de plomes solapades seguint la panxa.
  for (let fila = 0; fila < 3; fila++) {
    for (let i = -3; i <= 3; i++) {
      const angle = i * 0.37 + (fila % 2) * 0.15;
      const r = [0.177, 0.205, 0.183][fila];
      const ploma = new THREE.SphereGeometry(1, 6, 4);
      afegir('cos', prepararPeca(ploma, (i + fila) % 2 ? 0xb46332 : 0x894327, CELDA_ATLES.PEL, {
        escala: [0.052, 0.081, 0.023], rot: [-0.38, angle, 0],
        pos: [1.1 * r * Math.sin(angle), 0.119 + fila * 0.074, 0.99 * r * Math.cos(angle)],
        deformar: (x, y, z) => [x * (1 + y * 0.42), y, z], ombraBaix: 0.44,
      }));
    }
  }
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.078, 0.095, 0.082], [0.008, 0.014, 0.006], 0x2d161e);
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.14, 1, 1.14);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_QUARANTAMAULA = {
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 2.4);
    const tic = Math.pow(Math.max(0, Math.sin(t * 3.8)), 6);
    p.pos('maluc', 0, resp * 0.008, 0);
    p.rot('cos', resp * 0.03, Math.sin(t * 1.3) * 0.05, 0);
    p.rot('cap', tic * 0.22 - resp * 0.04, Math.sin(t * 1.9) * 0.12, tic * 0.08);
    p.rot('becInf', tic * 0.28, 0, 0);
    p.rot('cua', Math.sin(t * 2.4) * 0.08, Math.cos(t * 1.7) * 0.1, 0);
    p.rot('bracEsq', -0.12 + resp * 0.05, 0, 0.06);
    p.rot('bracDret', -0.12 - resp * 0.05, 0, -0.06);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 5.6;
    const s = Math.sin(f);
    const pic = Math.sin(f * 2);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.028, 0);
    p.rot('maluc', 0, s * 0.1, s * 0.06);
    p.rot('cos', 0.1 + Math.abs(s) * 0.05, -s * 0.1, 0);
    p.pos('cap', 0, 0, Math.max(0, pic) * 0.035);
    p.rot('cap', pic * 0.16, s * 0.08, 0);
    p.rot('camaEsq', s * 0.58, 0, 0);
    p.rot('camaDreta', -s * 0.58, 0, 0);
    p.rot('bracEsq', -s * 0.48, 0, 0.1);
    p.rot('bracDret', s * 0.48, 0, -0.1);
    p.rot('cua', Math.cos(f * 2) * 0.12, -s * 0.16, 0);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 8.8;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.045, 0);
    p.rot('cos', 0.24, -s * 0.14, 0);
    p.rot('cap', -0.12 + Math.sin(f * 2) * 0.18, 0, 0);
    p.rot('becInf', 0.25, 0, 0);
    p.rot('camaEsq', s * 0.85, 0, 0);
    p.rot('camaDreta', -s * 0.85, 0, 0);
    p.rot('bracEsq', -0.35 - s * 0.65, 0, 0.22);
    p.rot('bracDret', -0.35 + s * 0.65, 0, -0.22);
  },

  // Picotada ferotge seguida d'urpada ampla
  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: 'becInf', cua: 'cua', inflat: 0.17, salt: 0.040 }),

  // La Cudolada: s'ajup fins a terra, arranca un còdol i el llança amb tot el cos!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 0.95) % 1;
    let ajupir = 0;
    let alcar = 0;
    let llancar = 0;
    if (cicle < 0.38) {
      ajupir = Math.sin((cicle / 0.38) * (Math.PI / 2));
    } else if (cicle < 0.68) {
      const u = (cicle - 0.38) / 0.3;
      ajupir = 1 - u;
      alcar = Math.sin(u * (Math.PI / 2));
    } else {
      const u = (cicle - 0.68) / 0.32;
      alcar = 1 - u;
      llancar = Math.sin(u * Math.PI);
    }
    p.pos('maluc', 0, -0.11 * ajupir + 0.03 * alcar, 0.05 * llancar);
    p.rot('camaEsq', -0.45 * ajupir, 0, 0);
    p.rot('camaDreta', -0.45 * ajupir, 0, 0);
    p.rot('cos', 0.55 * ajupir - 0.32 * alcar + 0.48 * llancar, 0, 0);
    p.rot('cap', -0.25 * ajupir + 0.2 * alcar, 0, 0);
    p.rot('becInf', 0.5 * llancar, 0, 0);
    const bracRx = 0.65 * ajupir - 2.25 * alcar - 0.95 * llancar;
    p.rot('bracEsq', bracRx, 0.2 * ajupir, -0.18 * (ajupir + alcar));
    p.rot('bracDret', bracRx, -0.2 * ajupir, 0.18 * (ajupir + alcar));
  },

  // Fabricant al Taller de Pirotècnia
  [ANIM.TREBALLAR](t, p) {
    const f = t * 6.2;
    const colp = Math.max(0, Math.sin(f));
    p.rot('cos', 0.2 + colp * 0.14, Math.sin(f * 0.5) * 0.08, 0);
    p.rot('cap', 0.22 + colp * 0.1, 0, 0);
    p.rot('bracDret', -1.05 + colp * 0.75, 0, 0.1);
    p.rot('bracEsq', -0.65, 0.22, -0.15);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * x);
    p.rot('cos', -0.36 * x, 0, Math.sin(t * 24) * 0.12 * x);
    p.rot('cap', -0.42 * x, 0, 0);
    p.rot('becInf', 0.6 * x, 0, 0);
    p.rot('bracEsq', -0.7 * x, 0, 0.5 * x);
    p.rot('bracDret', -0.7 * x, 0, -0.5 * x);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.18, 0);
    p.rot('maluc', -1.25, 0, 0.15);
    p.rot('cap', 0.25, Math.sin(t * 3.5) * 0.28, 0);
    p.rot('becInf', 0.35, 0, 0);
    p.rot('bracEsq', -0.3, 0, 0.75);
    p.rot('bracDret', -0.3, 0, -0.75);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.5);
    p.pos('maluc', 0, -0.15, 0);
    p.rot('cos', 0.55 + r * 0.04, 0, 0);
    p.rot('cap', 0.48, 0.35, 0);
    p.rot('camaEsq', -0.95, 0, 0);
    p.rot('camaDreta', -0.95, 0, 0);
  },

  [ANIM.MENJAR](t, p) {
    const pic = Math.abs(Math.sin(t * 9.0));
    p.rot('cos', 0.32 + pic * 0.12, 0, 0);
    p.rot('cap', 0.38 + pic * 0.28, 0, 0);
    p.rot('becInf', pic * 0.45, 0, 0);
    p.rot('bracEsq', -0.85, 0.3, -0.2);
    p.rot('bracDret', -0.85, -0.3, 0.2);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 11);
    p.rot('maluc', 0.1, f * 0.16, f * 0.1);
    p.rot('cap', -0.25, -f * 0.2, 0);
    p.rot('becInf', 0.48, 0, 0);
    p.rot('camaEsq', 0.45 + f * 0.55, 0, 0.1);
    p.rot('camaDreta', 0.45 - f * 0.55, 0, -0.1);
    p.rot('bracEsq', -1.85, 0, 0.35 + f * 0.2);
    p.rot('bracDret', -1.85, 0, -0.35 + f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 6.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.075, 0);
    p.rot('cap', -0.28 + Math.sin(f * 2) * 0.2, 0, 0);
    p.rot('becInf', 0.45, 0, 0);
    p.rot('bracEsq', -2.35, 0, 0.3 + Math.sin(f) * 0.22);
    p.rot('bracDret', -2.35, 0, -0.3 - Math.sin(f) * 0.22);
    p.rot('cua', 0.25, Math.sin(f) * 0.25, 0);
  },
};

/**
 * Crea una instància Visual completa de la Quarantamaula.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearQuarantamaula({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.quarantamaula;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.35;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_QUARANTAMAULA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaQuarantamaula(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialCriatura({ suau: true });
  const inst = instanciarPlantillaRigida(plantilla, mat);

  const factorEscala = alcada / ALCADA_CANONICA;
  if (Math.abs(factorEscala - 1) > 1e-4) {
    inst.malla.scale.setScalar(factorEscala);
    inst.grup.updateMatrixWorld(true);
  }

  return crearControladorVisual({
    grup: inst.grup,
    malla: inst.malla,
    esquelet: inst.esquelet,
    ossos: inst.ossos,
    especOssos: ESPEC_OSSOS,
    anims: ANIMS_QUARANTAMAULA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.18, -0.18],
    escalaPortar: 1.15,
  });
}

/** Allibera les plantilles en memòria cau de la Quarantamaula. */
export function alliberarQuarantamaula() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
