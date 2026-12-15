/**
 * Model 3D procedimental i animacions del Dimoni Xicotet (joc/src/art/criatures/dimoni_xicotet.js).
 * Dimoniet roig de festa popular i correfoc (alçada 0,4 m), viu i trapella, mai tètric:
 * banyetes, cua acabada en punta de fletxa, jupetí festiu, forca xicoteta de tres pues a la dreta,
 * petard encés amb espurna a l'esquerra i un floc de fum eixint-li de la coroneta.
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
  calcer,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.4;

const VARIANTS_DIMONI = [
  { pell: 0xd93426, pellFosca: 0x8f1d18, jupeti: 0x2b1d28, banya: 0xebe0c5 },
  { pell: 0xf0781a, pellFosca: 0xa8440c, jupeti: 0x1f2a26, banya: 0xe3d6b8 },
  { pell: 0x8a1f52, pellFosca: 0x52102f, jupeti: 0x2d2318, banya: 0xf2e8d0 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.125, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.01, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.135, 0.01] },
  { nom: 'fumCap', pare: 'cap', pos: [0, 0.105, -0.01] },
  { nom: 'cua', pare: 'maluc', pos: [0, 0.005, -0.065] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.072, 0.115, 0.01], rot: [-0.45, 0.15, 0.2] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.068, 0.015], rot: [-0.65, 0, 0.1] },
  { nom: 'petard', pare: 'avantbracEsq', pos: [0, -0.068, 0.025] },
  { nom: 'bracDret', pare: 'cos', pos: [0.072, 0.115, 0.01], rot: [-0.28, -0.1, -0.2] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.068, 0.015], rot: [-0.52, 0, -0.1] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.042, -0.015, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.042, -0.015, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaDimoni(variantIdx) {
  const pal = VARIANTS_DIMONI[variantIdx % VARIANTS_DIMONI.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. COS MENUT I NERVIÓS AMB JUPETÍ DE CORREFOC I FAIXA GROGA/NEGRA
  const perfilCos = [
    new THREE.Vector2(0.062, -0.015),
    new THREE.Vector2(0.078, 0.045),
    new THREE.Vector2(0.074, 0.105),
    new THREE.Vector2(0.048, 0.14),
    new THREE.Vector2(0.018, 0.148),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilCos, 8),
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.02, 1, 0.92], soroll: 0.0025, llavor: 11 + variantIdx, ombraBaix: 0.2 }
  ));

  // Jupetí fosc obert pel davant, coll picat de correfoc i faixa de festa popular
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.076, 0.08, 0.078, 10, 1, false, 0.65, Math.PI * 2 - 1.3),
    pal.jupeti,
    CELDA_ATLES.TELA,
    { rot: [0, Math.PI, 0], pos: [0, 0.085, 0] }
  ));
  for (let p = 0; p < 6; p++) {
    const a = (p / 6) * Math.PI * 2;
    afegir('cos', prepararPeca(
      new THREE.ConeGeometry(0.022, 0.048, 4),
      p % 2 === 0 ? 0xe6a822 : pal.jupeti,
      CELDA_ATLES.TELA,
      {
        rot: [Math.cos(a) * 1.15, 0, -Math.sin(a) * 1.15],
        pos: [Math.sin(a) * 0.068, 0.122, Math.cos(a) * 0.064],
      }
    ));
  }
  afegir('maluc', prepararPeca(
    new THREE.CylinderGeometry(0.072, 0.068, 0.036, 10),
    0xe6a822,
    CELDA_ATLES.TELA,
    { pos: [0, 0.01, 0] }
  ));

  // 2. CAP DE MALIFETA, BANYETES AGUDES I FLOC DE FUM AL CAP
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.074, 1),
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.08, 0.94, 0.98], pos: [0, 0.052, 0.008], soroll: 0.0025, llavor: 23 }
  ));

  // Orelles punxegudes obertes cap als costats
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.ConeGeometry(0.018, 0.058, 4),
      pal.pell,
      CELDA_ATLES.PELL,
      { escala: [1, 1, 0.5], rot: [0, -s * 0.2, -s * 1.28], pos: [s * 0.082, 0.055, 0.005] }
    ));
  }

  // Banyetes corbades cap amunt (arriben a y ≈ 0,40 m)
  for (const s of [-1, 1]) {
    const banya = tubCorbat(
      [
        [s * 0.036, 0.095, 0.008],
        [s * 0.054, 0.122, 0.004],
        [s * 0.044, 0.132, 0.018],
      ],
      (t) => 0.016 * (1 - t * 0.8) + 0.002,
      4,
      5
    );
    afegir('cap', prepararPeca(banya, pal.banya, CELDA_ATLES.OS, { ombraBaix: 0.08 }));
  }

  // Ulls vius de brasa + celles arquejades de trapella + somriure ample amb ullalets
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.021, 6, 5),
      0xffffff,
      CELDA_ATLES.ULL_BRASA,
      {
        escala: [1.08, 0.95, 0.55],
        rot: [0, s * 0.18, s * 0.15],
        pos: [s * 0.032, 0.058, 0.068],
        modeUV: 'planarZ',
        margeUV: 1 / 64,
        ombraBaix: 0,
      }
    ));

    afegir('cap', prepararPeca(
      new THREE.ConeGeometry(0.006, 0.018, 4),
      0xfff6dc,
      CELDA_ATLES.OS,
      { rot: [Math.PI, 0, 0], pos: [s * 0.022, 0.024, 0.074], ombraBaix: 0 }
    ));
  }


  // Bafarada xicoteta de fum gris al cap («a vegades li ix fum del cap»)
  afegir('fumCap', prepararPeca(
    new THREE.IcosahedronGeometry(0.016, 0),
    0x8e8896,
    CELDA_ATLES.TELA,
    { pos: [0, 0.008, 0], ombraBaix: 0.1 }
  ));
  afegir('fumCap', prepararPeca(
    new THREE.IcosahedronGeometry(0.011, 0),
    0xb2acb8,
    CELDA_ATLES.TELA,
    { pos: [0.01, 0.022, -0.008], ombraBaix: 0.05 }
  ));

  // 3. CUA LLARGA ACABADA EN PUNTA DE FLETXA
  const tubCua = tubCorbat(
    [
      [0, 0, 0],
      [0, -0.025, -0.065],
      [0.015, 0.015, -0.125],
      [0, 0.065, -0.165],
    ],
    (t) => 0.012 * (1 - t * 0.35),
    5,
    4
  );
  afegir('cua', prepararPeca(tubCua, pal.pellFosca, CELDA_ATLES.PELL));
  afegir('cua', prepararPeca(
    new THREE.ConeGeometry(0.024, 0.048, 4),
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.15, 1, 0.35], rot: [-0.85, 0, 0], pos: [0, 0.08, -0.18] }
  ));

  // 4. BRAÇOS + FORCA XICOTETA DE TRES PUES (DRETA) + PETARD ENCÉS (ESQUERRA)
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.018, [s * 0.012, -0.068, 0.015], 'muscle'),
      pal.pell, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.016, [0, -0.068, 0.016], 'puny'),
      pal.pell, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.02, s),
      pal.pellFosca,
      CELDA_ATLES.PELL,
      { pos: [0, -0.068, 0.018] }
    ));
  }

  // Forca xicoteta de tres pues a la mà dreta
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.007, 0.008, 0.24, 5),
    0x6e4226,
    CELDA_ATLES.FUSTA,
    { rot: [0.95, 0, 0], pos: [0, -0.048, 0.058] }
  ));
  afegir('avantbracDret', prepararPeca(
    new THREE.BoxGeometry(0.056, 0.01, 0.012),
    0x7c8490,
    CELDA_ATLES.METALL,
    { rot: [0.95, 0, 0], pos: [0, 0.018, 0.152] }
  ));
  for (const puaX of [-0.022, 0, 0.022]) {
    afegir('avantbracDret', prepararPeca(
      new THREE.ConeGeometry(0.006, 0.046, 4),
      0x9aa4b2,
      CELDA_ATLES.METALL,
      { rot: [0.95, 0, 0], pos: [puaX, 0.034, 0.174] }
    ));
  }

  // Petard valencià encés a la mà esquerra (cartutx verd/roig + metxa + espurna brillant!)
  afegir('petard', prepararPeca(
    new THREE.CylinderGeometry(0.014, 0.014, 0.052, 6),
    0x2fa84f,
    CELDA_ATLES.TELA,
    { rot: [0.35, 0, 0.2], pos: [0, 0.01, 0.01] }
  ));
  afegir('petard', prepararPeca(
    new THREE.CylinderGeometry(0.0145, 0.0145, 0.016, 6),
    0xe62e2e,
    CELDA_ATLES.TELA,
    { rot: [0.35, 0, 0.2], pos: [0, 0.01, 0.01] }
  ));
  afegir('petard', prepararPeca(
    new THREE.IcosahedronGeometry(0.016, 0),
    0xffe856,
    CELDA_ATLES.ULL_BRASA,
    { pos: [-0.006, 0.044, 0.024], ombraBaix: 0 }
  ));

  // 5. CAMES CURTES I PEÜLLES / BOTINS ARRAN DE TERRA (y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.021, [0, -0.089, 0], 'cama'),
      pal.pell, CELDA_ATLES.PELL, { ombraBaix: 0.25 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.042, 0.032, 0.068),
      pal.jupeti,
      CELDA_ATLES.PELL,
      { pos: [0, -0.094, 0.012], ombraBaix: 0.22 }
    ));
  }

  // Solapes de festa i arracades de brasa.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.BoxGeometry(0.015, 0.074, 0.009), 0xfab543, CELDA_ATLES.METALL,
      { pos: [costat * 0.031, 0.099, 0.074], ombraBaix: 0.13, rot: [0, 0, -costat * 0.47] }));
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.011), 0xffcf70, CELDA_ATLES.METALL,
      { pos: [costat * 0.085, 0.041, 0.011], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
  }

  const { relleu, traç } = taller(afegir);
  traç('cap', [[-0.045, 0.041, 0.066], [0, 0.024, 0.077], [0.043, 0.044, 0.066]],
    [0.002, 0.011, 0.002], 0x330f1a);
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.03, 0.058, 0.079], [0.005, 0.009, 0.003], 0x351223);
    traç('cap', [[s * 0.012, 0.074, 0.078], [s * 0.034, 0.084, 0.068],
      [s * 0.061, 0.088, 0.045]], [0.006, 0.009, 0.001], 0x551928, CELDA_ATLES.PEL);
    relleu('cap', [s * 0.008, 0.03, 0.086], [0.005, 0.005, 0.002], 0xffe6ad, CELDA_ATLES.OS);
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_DIMONI = {
  [ANIM.REPOS](t, p) {
    const bot = Math.abs(Math.sin(t * 4.6));
    const espurna = 0.88 + Math.sin(t * 28) * 0.22;
    p.pos('maluc', 0, bot * 0.012, 0);
    p.rot('cos', 0.05, Math.sin(t * 2.3) * 0.08, 0);
    p.rot('cap', -0.04, Math.sin(t * 3.1) * 0.14, Math.cos(t * 2.3) * 0.06);
    p.pos('fumCap', 0, ((t * 0.8) % 1) * 0.022, 0);
    p.escala('fumCap', 1 - ((t * 0.8) % 1) * 0.45);
    p.escala('petard', espurna, 1, espurna);
    p.rot('cua', Math.sin(t * 5.2) * 0.18, Math.cos(t * 4.4) * 0.32, 0);
    p.rot('bracEsq', -0.15 + Math.sin(t * 4.6) * 0.1, 0, 0);
    p.rot('bracDret', -0.1 - Math.sin(t * 4.6) * 0.1, 0, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.024, 0);
    p.rot('cos', 0.16, -s * 0.14, s * 0.06);
    p.rot('cap', -0.08, s * 0.12, 0);
    p.rot('camaEsq', s * 0.68, 0, 0);
    p.rot('camaDreta', -s * 0.68, 0, 0);
    p.rot('bracEsq', -0.25 - s * 0.4, 0, 0.1);
    p.rot('bracDret', -0.15 + s * 0.45, 0, -0.1);
    p.rot('cua', 0.15, -s * 0.42, 0);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 14.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.036, 0);
    p.rot('cos', 0.3, -s * 0.18, 0);
    p.rot('cap', -0.2, 0, 0);
    p.rot('camaEsq', s * 0.92, 0, 0);
    p.rot('camaDreta', -s * 0.92, 0, 0);
    p.rot('bracEsq', -0.45 - s * 0.55, 0, 0.15);
    p.rot('bracDret', -0.35 + s * 0.55, 0, -0.15);
    p.rot('cua', -0.25, -s * 0.5, 0);
  },

  // Punxades ràpides amb la forca de tres pues
  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ cua: 'cua', inflat: 0.20, salt: 0.050 }),

  // Petardet: bufa la metxa i llança el petard fent una paràbola mentre es tapa una orella!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.35) % 1;
    let carregar = 0;
    let llancar = 0;
    if (cicle < 0.4) {
      carregar = Math.sin((cicle / 0.4) * (Math.PI / 2));
    } else {
      llancar = Math.sin(((cicle - 0.4) / 0.6) * Math.PI);
    }
    p.pos('maluc', 0, llancar * 0.035, llancar * 0.04);
    p.rot('cos', -0.22 * carregar + 0.34 * llancar, 0.38 * carregar - 0.42 * llancar, 0);
    p.rot('cap', -0.18 * llancar, 0.2 * carregar, 0);
    p.rot('bracEsq', -0.6 * carregar - 1.95 * llancar, 0, -0.25 * carregar);
    p.escala('petard', cicle > 0.62 ? 0.01 : 1.25);
    // Es tapa l'orella dreta amb gràcia esperant el BUM!
    p.rot('bracDret', -1.85 * llancar, 0, 0.45 * llancar);
  },

  // Pirotècnic al Taller
  [ANIM.TREBALLAR](t, p) {
    const f = t * 9.0;
    p.rot('cos', 0.24, Math.sin(f * 0.5) * 0.12, 0);
    p.rot('cap', 0.28 + Math.sin(f) * 0.08, 0, 0);
    p.rot('bracEsq', -0.75 + Math.sin(f) * 0.22, 0.25, -0.15);
    p.rot('bracDret', -0.75 - Math.sin(f) * 0.22, -0.25, 0.15);
    p.escala('fumCap', 1.25 + Math.sin(f * 2) * 0.25);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6.5);
    p.pos('maluc', 0, 0.02 * x, -0.04 * x);
    p.rot('cos', -0.4 * x, 0, Math.sin(t * 28) * 0.16 * x);
    p.rot('cua', -0.5 * x, 0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.075, 0);
    p.rot('maluc', -1.25, 0, 0.15);
    p.rot('cap', 0.2, Math.sin(t * 4) * 0.28, 0);
    p.escala('fumCap', 1.4);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.8);
    p.pos('maluc', 0, -0.065, 0);
    p.rot('maluc', 0, 0, 1.28);
    p.rot('cos', 0.25 + r * 0.04, 0, 0);
    p.rot('cua', 0.35, r * 0.15, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 14);
    p.rot('maluc', 0.12, f * 0.24, f * 0.16);
    p.rot('camaEsq', 0.4 + f * 0.65, 0, 0);
    p.rot('camaDreta', 0.4 - f * 0.65, 0, 0);
    p.rot('bracEsq', -1.9, 0, 0.3 + f * 0.25);
    p.rot('bracDret', -1.9, 0, -0.3 + f * 0.25);
    p.rot('cua', -0.3, -f * 0.55, 0);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 8.0;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.075, 0);
    p.rot('cos', 0, t * 5.5, 0);
    p.rot('bracEsq', -2.35, 0, 0.3);
    p.rot('bracDret', -2.35, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa del Dimoni Xicotet.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearDimoniXicotet({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.dimoni_xicotet;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.15;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_DIMONI.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaDimoni(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialCriatura();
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
    anims: ANIMS_DIMONI,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.08, -0.085],
    escalaPortar: 0.85,
  });
}

/** Allibera les plantilles en memòria cau del Dimoni Xicotet. */
export function alliberarDimoniXicotet() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
