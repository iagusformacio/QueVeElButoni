/**
 * Model 3D procedimental i animacions de la Bruixa (joc/src/art/criatures/bruixa.js).
 * Bruixa de rondalla valenciana (alçada 0,6 m), gens de Halloween: mocador negre lligat al cap
 * (sense cap barret punxegut!), manteleta, davantal, faldes negres, mitges de ratlles,
 * nas corbat amb berruga, ull verd de mal d'ull i granera d'espart amb què vola arran de terra.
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
const ALCADA_CANONICA = 0.6;

const VARIANTS_BRUIXA = [
  { mocador: 0xbc7745, falda: 0x492552, davantal: 0x6e3b62, mitjaA: 0xc84b31, mitjaB: 0xebe0c8 },
  { mocador: 0x1a1e24, falda: 0x222630, davantal: 0x4b6340, mitjaA: 0x7b3fa0, mitjaB: 0xe6dec8 },
  { mocador: 0x241a1d, falda: 0x2b2024, davantal: 0x8c5a32, mitjaA: 0x3b6e5c, mitjaB: 0xf0e4cc },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.21, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.02, 0], rot: [0.14, 0, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.22, 0.025], rot: [-0.1, 0, 0] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.105, 0.18, 0.01], rot: [-0.25, 0, 0.2] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.015, -0.1, 0.02], rot: [-0.55, 0, 0.1] },
  { nom: 'bracDret', pare: 'cos', pos: [0.105, 0.18, 0.01], rot: [-0.32, 0, -0.18] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.015, -0.1, 0.02], rot: [-0.62, 0, -0.1] },
  { nom: 'granera', pare: 'maluc', pos: [0.115, 0.06, 0.155] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.052, -0.05, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.052, -0.05, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaBruixa(variantIdx) {
  const pal = VARIANTS_BRUIXA[variantIdx % VARIANTS_BRUIXA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. FALDES NEGRES ACAMPANADES (deixen veure les mitges de ratlles per baix) + DAVANTAL
  const perfilFalda = [
    new THREE.Vector2(0.155, -0.115),
    new THREE.Vector2(0.142, -0.045),
    new THREE.Vector2(0.108, 0.025),
    new THREE.Vector2(0.04, 0.035),
  ];
  afegir('maluc', prepararPeca(
    new THREE.LatheGeometry(perfilFalda, 16),
    pal.falda,
    CELDA_ATLES.TELA,
    { soroll: 0.004, llavor: 17 + variantIdx, ombraBaix: 0.26 }
  ));

  // Davantal de poble lligat al davant
  afegir('maluc', prepararPeca(
    new THREE.BoxGeometry(0.135, 0.13, 0.024),
    pal.davantal,
    CELDA_ATLES.TELA,
    { rot: [-0.22, 0, 0], pos: [0, -0.042, 0.122] }
  ));

  // Cosset negre i manteleta tradicional creuada al pit
  const perfilCos = [
    new THREE.Vector2(0.098, 0),
    new THREE.Vector2(0.112, 0.11),
    new THREE.Vector2(0.096, 0.2),
    new THREE.Vector2(0.035, 0.225),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilCos, 12),
    pal.falda,
    CELDA_ATLES.TELA,
    { escala: [1.02, 1, 0.92], ombraBaix: 0.2 }
  ));
  afegir('cos', prepararPeca(
    new THREE.ConeGeometry(0.128, 0.135, 7),
    0x3b3145,
    CELDA_ATLES.TELA,
    { rot: [Math.PI, 0, 0], pos: [0, 0.165, 0.005] }
  ));

  // 2. CAP DE RONDALLA: MOCADOR NEGRE (SENSE BARRET PUNXEGUT!), NAS AMB BERRUGA I ULL VERD
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.074, 1),
    0xdab092,
    CELDA_ATLES.PELL,
    { escala: [0.94, 1.02, 0.98], pos: [0, 0.068, 0.012], soroll: 0.0025, llavor: 29 }
  ));

  // Flocs de cabell blanc assomant sota el mocador
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.024, 5, 4),
      0xe6e4ea,
      CELDA_ATLES.PEL,
      { escala: [0.75, 1.15, 0.9], pos: [s * 0.058, 0.072, 0.048] }
    ));
  }

  // Mocador negre de cap lligat sota la barbeta i caient en triangle per l'esquena (arriba a y ≈ 0,60 m)
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.084, 14, 10),
    pal.mocador,
    CELDA_ATLES.BATA_FLORS,
    {
      escala: [1.04, 1.06, 1.08],
      pos: [0, 0.076, -0.008],
      soroll: 0.003,
      llavor: 37,
      deformar: (x, y, z) => {
        // Obertura frontal per deixar la cara descoberta
        if (z > 0.032 && y < 0.035) return [x * 0.92, y, 0.028];
        return [x, y, z];
      },
    }
  ));
  // Nus sota la barbeta + punta posterior del mocador
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.026, 0),
    pal.mocador,
    CELDA_ATLES.BATA_FLORS,
    { escala: [1.3, 0.75, 0.9], pos: [0, -0.006, 0.042] }
  ));
  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.056, 0.13, 5),
    pal.mocador,
    CELDA_ATLES.BATA_FLORS,
    { escala: [1.1, 1, 0.45], rot: [2.65, 0, 0], pos: [0, 0.025, -0.085] }
  ));

  // Nas corbat llarg amb berruga ben visible!
  const nasCorbat = tubCorbat(
    [
      [0, 0.074, 0.072],
      [0, 0.068, 0.118],
      [0, 0.044, 0.138],
    ],
    (t) => 0.021 * (1 - t * 0.72) + 0.004,
    4,
    5
  );
  afegir('cap', prepararPeca(nasCorbat, 0xd49c7e, CELDA_ATLES.PELL));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.009, 5, 4),
    0x8c5848,
    CELDA_ATLES.PELL,
    { pos: [0.011, 0.064, 0.116] }
  ));

  // Barbeta aguda i somriure socarró
  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.022, 0.042, 5),
    0xdab092,
    CELDA_ATLES.PELL,
    { rot: [2.1, 0, 0], pos: [0, 0.018, 0.078] }
  ));

  // Ull dret normal astut + ull esquerre brillant VERD de mal d'ull!
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.016, 6, 5),
    0x241822,
    CELDA_ATLES.PELL,
    { pos: [0.028, 0.084, 0.074] }
  ));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.021, 6, 5),
    0x2eff6e,
    CELDA_ATLES.ULL_VERD ?? CELDA_ATLES.LLUM_MAGICA,
    { pos: [-0.028, 0.085, 0.076], modeUV: 'planarZ', margeUV: 1 / 64, ombraBaix: 0 }
  ));

  // Celles de plata i mig somriure sota el nas.
  for (const costat of [-1, 1]) {
    const arc = tubCorbat([[costat * 0.009, 0.106, 0.078], [costat * 0.03, 0.113, 0.069],
      [costat * 0.052, 0.105, 0.055]], [0.004, 0.007, 0.002], 5, 4);
    afegir('cap', prepararPeca(arc, 0xefdfc8, CELDA_ATLES.PEL));
  }
  afegir('cap', prepararPeca(tubCorbat([[-0.029, 0.046, 0.073], [0, 0.034, 0.093],
    [0.026, 0.041, 0.075]], [0.002, 0.005, 0.002], 6, 4), 0x512527, CELDA_ATLES.PELL));

  // 3. BRAÇOS I GRANERA D'ESPART VALENCIANA
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.028, [s * 0.015, -0.1, 0.02], 'muscle'),
      pal.falda, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.023, [0, -0.095, 0.016], 'puny'),
      0xdab092, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.024, s),
      0xdab092,
      CELDA_ATLES.PELL,
      { escala: [0.9, 0.85, 1.2], pos: [0, -0.095, 0.02] }
    ));
  }
  // Dit índex esquerre estirat per assenyalar el mal d'ull
  afegir('avantbracEsq', prepararPeca(
    new THREE.ConeGeometry(0.007, 0.042, 4),
    0xdab092,
    CELDA_ATLES.PELL,
    { rot: [Math.PI / 2 + 0.3, 0, 0], pos: [0, -0.105, 0.046] }
  ));

  // Granera d'espart: mànec de canya/fusta + feix d'espart lligat amb cordill (dins y >= 0.02)
  afegir('granera', prepararPeca(
    new THREE.CylinderGeometry(0.011, 0.013, 0.45, 5),
    0x8f5e36,
    CELDA_ATLES.FUSTA,
    { rot: [-0.28, 0, -0.26], pos: [-0.02, 0.04, -0.01] }
  ));
  afegir('granera', prepararPeca(
    new THREE.ConeGeometry(0.062, 0.18, 7),
    0xd9b85f,
    CELDA_ATLES.PALLA,
    {
      escala: [1.08, 1, 0.82],
      rot: [-0.28, 0, -0.26],
      pos: [-0.065, -0.13, 0.042],
      soroll: 0.005,
      llavor: 61,
    }
  ));
  afegir('granera', prepararPeca(
    new THREE.TorusGeometry(0.033, 0.008, 4, 6),
    0x7b3fa0,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2 - 0.28, 0, -0.26], pos: [-0.05, -0.075, 0.025] }
  ));

  // 4. MITGES DE RATLLES I ESPARDENYES FOSQUES (base exacta a y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    for (let r = 0; r < 4; r++) {
      afegir(nomOs, prepararPeca(
        new THREE.CylinderGeometry(0.024, 0.022, 0.028, 6),
        r % 2 === 0 ? pal.mitjaA : pal.mitjaB,
        CELDA_ATLES.TELA,
        { pos: [0, -0.045 - r * 0.026, 0], ombraBaix: 0.08 }
      ));
    }
    afegir(nomOs, prepararPeca(
      calcer(0.052, 0.032, 0.096),
      0x241d26,
      CELDA_ATLES.TELA,
      { pos: [0, -0.144, 0.018], ombraBaix: 0.25 }
    ));
  }

  // Manteleta amb galó de coure i agulles de malaquita.
  for (const costat of [-1, 1]) {
    afegir('cos', prepararPeca(new THREE.BoxGeometry(0.012, 0.126, 0.012), 0xd89855, CELDA_ATLES.METALL,
      { pos: [costat * 0.042, 0.166, 0.102], ombraBaix: 0.13, rot: [0, 0, -costat * 0.7] }));
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.012), 0x51d5ab, CELDA_ATLES.METALL,
      { pos: [costat * 0.069, 0.042, 0.055], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
  }

  const { relleu, traç } = taller(afegir);
  // Manolls d'espart que s'obrin a la punta de la granera.
  for (let i = -3; i <= 3; i++) {
    traç('granera', [[-0.049, -0.07, 0.042], [-0.062 + i * 0.009, -0.149, 0.079],
      [-0.084 + i * 0.02, -0.215 - i * 0.005, 0.09 - i * i * 0.003]],
      [0.005, 0.009, 0.007], i % 2 ? 0xb47b38 : 0xe9bb61, CELDA_ATLES.PALLA);
  }
  relleu('cap', [-0.028, 0.085, 0.095], [0.006, 0.011, 0.004], 0x142522);
  relleu('cap', [0.024, 0.089, 0.089], [0.004, 0.004, 0.003], 0xffebbe);
  for (const s of [-1, 1]) {
    traç('cap', [[s * 0.01, 0.057, 0.088], [s * 0.03, 0.056, 0.078],
      [s * 0.052, 0.069, 0.061]], [0.001, 0.004, 0.001], 0xa2654b);
    traç('cos', [[s * 0.09, 0.206, 0.044], [s * 0.078, 0.155, 0.081],
      [0, 0.098, 0.11]], [0.015, 0.012, 0.006], 0x714773);
  }
  relleu('cos', [0, 0.098, 0.112], [0.016, 0.021, 0.009], 0xe7ab46, CELDA_ATLES.METALL);

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_BRUIXA = {
  [ANIM.REPOS](t, p) {
    const r = Math.sin(t * 2.3);
    p.pos('maluc', 0, r * 0.006, 0);
    p.rot('cos', r * 0.04, Math.sin(t * 1.4) * 0.07, 0);
    p.rot('cap', -r * 0.04, Math.sin(t * 1.8) * 0.12, Math.cos(t * 1.5) * 0.05);
    p.rot('bracEsq', -0.22 + r * 0.08, 0.1, 0.08);
    p.rot('bracDret', -0.1, 0, -0.05);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 6.4;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.02, 0);
    p.rot('cos', 0.1 + Math.abs(s) * 0.04, -s * 0.1, 0);
    p.rot('cap', -0.06, s * 0.1, 0);
    p.rot('camaEsq', s * 0.52, 0, 0);
    p.rot('camaDreta', -s * 0.52, 0, 0);
    p.rot('bracEsq', -s * 0.42, 0, 0.12);
    p.rot('bracDret', s * 0.25, 0, -0.08);
  },

  // Quan corre, puja a la granera d'espart horitzontal i vola a un pam de terra!
  [ANIM.CORRER](t, p) {
    const ona = Math.sin(t * 7.5);
    p.pos('maluc', 0, 0.075 + ona * 0.024, 0);
    p.rot('cos', 0.36 + ona * 0.05, Math.sin(t * 3.8) * 0.08, 0);
    p.rot('cap', -0.28, 0, 0);
    p.rot('camaEsq', -0.75, 0, 0.24);
    p.rot('camaDreta', -0.75, 0, -0.24);
    p.pos('granera', -0.115, -0.09, -0.18);
    p.rot('granera', 1.82, 0, 0.26);
    p.rot('bracDret', -0.52, 0.28, 0.22);
    p.rot('avantbracDret', -0.35, 0, 0);
    p.rot('bracEsq', -0.62, -0.28, -0.22);
  },

  // El Mal d'Ull: assenyala amb la mà esquerra i encén la mirada verda!
  [ANIM.DISPARAR](t, p) {
    const cicle = (t * 1.4) % 1;
    const raig = cicle < 0.5 ? Math.sin((cicle / 0.5) * Math.PI) : 0;
    p.pos('maluc', 0, 0, 0.03 * raig);
    p.rot('cos', 0.18 * raig, 0.24 * raig, 0);
    p.rot('cap', -0.12 * raig, -0.18 * raig, -0.08 * raig);
    p.rot('bracEsq', -1.25 * raig - 0.25, -0.15 * raig, -0.1 * raig);
    p.rot('avantbracEsq', 0.45 * raig, 0, 0);
    p.rot('bracDret', 0.35 * raig, 0, -0.25 * raig);
  },

  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ inflat: 0.15, salt: 0.030 }),

  [ANIM.ESPECIAL](t, p) {
    const f = t * 5.0;
    p.pos('maluc', 0, 0.03 + Math.sin(f) * 0.02, 0);
    p.rot('cos', -0.12, Math.sin(f * 0.5) * 0.3, 0);
    p.rot('bracEsq', -1.55, 0, 0.25 + Math.sin(f) * 0.18);
    p.rot('bracDret', -1.45, 0, -0.25 - Math.sin(f) * 0.18);
  },

  // Investigant a la Sala de Rondalles: fulleja i assenteix llegint rondalles
  [ANIM.LLEGIR](t, p) {
    const f = t * 3.0;
    p.rot('cos', 0.22, Math.sin(f * 0.5) * 0.08, 0);
    p.rot('cap', 0.32 + Math.sin(f * 1.4) * 0.08, Math.sin(f * 0.9) * 0.16, 0);
    p.rot('bracEsq', -0.88, 0.32, -0.15);
    p.rot('avantbracEsq', -0.55 + Math.sin(f * 2.2) * 0.18, 0, 0);
    p.rot('bracDret', -0.25, 0, -0.1);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.04 * x);
    p.rot('cos', -0.35 * x, 0, Math.sin(t * 25) * 0.14 * x);
    p.rot('cap', -0.3 * x, 0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.11, 0);
    p.rot('maluc', -1.18, 0, 0.16);
    p.rot('cap', 0.2, Math.sin(t * 3.5) * 0.22, 0);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.5);
    p.pos('maluc', 0, -0.09, 0);
    p.rot('cos', 0.48 + r * 0.04, 0, 0);
    p.rot('cap', 0.38, 0.15, 0);
    p.rot('camaEsq', -0.75, 0, 0);
    p.rot('camaDreta', -0.75, 0, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 11);
    p.rot('maluc', 0.12, f * 0.18, f * 0.12);
    p.rot('camaEsq', 0.35 + f * 0.55, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.55, 0, 0);
    p.rot('bracEsq', -1.85, 0, 0.28 + f * 0.2);
    p.rot('bracDret', -1.45, 0, -0.28 + f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 6.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.055, 0);
    p.rot('cos', 0, Math.sin(f * 0.5) * 0.3, 0);
    p.rot('bracEsq', -2.2, 0, 0.3);
    p.rot('bracDret', -1.85, 0, -0.35 - Math.sin(f) * 0.22);
  },
};

/**
 * Crea una instància Visual completa de la Bruixa.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearBruixa({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.bruixa;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.2;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_BRUIXA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaBruixa(idx));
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
    anims: ANIMS_BRUIXA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.11, -0.11],
    escalaPortar: 0.9,
  });
}

/** Allibera les plantilles en memòria cau de la Bruixa. */
export function alliberarBruixa() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
