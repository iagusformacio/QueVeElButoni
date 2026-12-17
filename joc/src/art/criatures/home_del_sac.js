/**
 * Model 3D procedimental i animacions de l'Home del Sac (joc/src/art/criatures/home_del_sac.js).
 * Silueta alta i encorbada (alçada 0,85 m) amb abric llarg apedaçat, barret d'ala ampla foradat,
 * barba grisa embolicada, nas gros, botes gastades i un sac de jute descomunal a l'esquena
 * que de tant en tant es belluga tot sol.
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
const ALCADA_CANONICA = 0.85;

const VARIANTS_HOME_SAC = [
  { abric: 0x593d2b, pedac: 0x856648, barret: 0x3b2a20, barba: 0x99989e, sac: 0xb89058 },
  { abric: 0x39424f, pedac: 0x74839a, barret: 0x222831, barba: 0xc6ccd4, sac: 0xc09a72 },
  { abric: 0x2b5c26, pedac: 0xb0a154, barret: 0x1d2618, barba: 0xd7d8c9, sac: 0xdbb457 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.25, 0.01] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.02, 0], rot: [0.24, 0, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.34, 0.055], rot: [-0.2, 0, 0] },
  { nom: 'sac', pare: 'cos', pos: [0, 0.15, -0.14], rot: [-0.15, 0, 0] },
  { nom: 'bocaSac', pare: 'sac', pos: [0, 0.21, 0.02] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.16, 0.28, 0.02], rot: [-0.35, 0.18, 0.14] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.02, -0.15, 0.03], rot: [-0.85, 0, 0.22] },
  { nom: 'bracDret', pare: 'cos', pos: [0.16, 0.28, 0.02], rot: [-0.2, -0.15, -0.14] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.02, -0.15, 0.03], rot: [-0.55, 0, -0.15] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.085, -0.02, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.085, -0.02, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaHomeSac(variantIdx) {
  const pal = VARIANTS_HOME_SAC[variantIdx % VARIANTS_HOME_SAC.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. FALDÓ I COS DE L'ABRIC LLARG MARRÓ AMB PEDAÇOS
  const perfilFaldons = [
    new THREE.Vector2(0.195, -0.17),
    new THREE.Vector2(0.175, -0.06),
    new THREE.Vector2(0.152, 0.04),
    new THREE.Vector2(0.05, 0.055),
  ];
  afegir('maluc', prepararPeca(
    new THREE.LatheGeometry(perfilFaldons, 18),
    pal.abric,
    CELDA_ATLES.TELA,
    { escala: [1.02, 1, 0.94], soroll: 0.003, llavor: 13 + variantIdx, ombraBaix: 0.28 }
  ));

  const perfilTors = [
    new THREE.Vector2(0.145, -0.01),
    new THREE.Vector2(0.168, 0.12),
    new THREE.Vector2(0.175, 0.25),
    new THREE.Vector2(0.125, 0.34),
    new THREE.Vector2(0.04, 0.36),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilTors, 18),
    pal.abric,
    CELDA_ATLES.TELA,
    { escala: [1.04, 1, 0.92], soroll: 0.004, llavor: 23, ombraBaix: 0.22 }
  ));

  // Solapes de l'abric, corda de cànem a la cintura i pedaços cosits
  afegir('cos', prepararPeca(
    new THREE.TorusGeometry(0.148, 0.014, 8, 16),
    0xa88454,
    CELDA_ATLES.ESPART,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.02, 0] }
  ));
  afegir('maluc', prepararPeca(
    new THREE.BoxGeometry(0.068, 0.062, 0.014),
    pal.pedac,
    CELDA_ATLES.ESPART,
    { rot: [0.14, 0.42, -0.12], pos: [0.095, -0.08, 0.142] }
  ));
  afegir('cos', prepararPeca(
    new THREE.BoxGeometry(0.062, 0.056, 0.014),
    pal.pedac,
    CELDA_ATLES.ESPART,
    { rot: [-0.1, -0.5, 0.18], pos: [-0.115, 0.16, 0.11] }
  ));

  // 2. CAP, BARBA GRISA EMBOLICADA, NAS GROS I BARRET D'ALA AMPLA FORADAT
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.088, 16, 12),
    0xd6a583,
    CELDA_ATLES.PELL,
    { escala: [0.95, 1.05, 0.98], pos: [0, 0.08, 0.01], soroll: 0.0025, llavor: 37 }
  ));

  // Nas gros prominent i vermellós pel fred de la nit
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.036, 12, 10),
    0xc97b63,
    CELDA_ATLES.PELL,
    { escala: [0.92, 0.88, 1.32], pos: [0, 0.078, 0.098] }
  ));

  // Celles espesses grises i ulls profunds que brillen tènuement
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.019, 12, 8),
      0xffffff,
      CELDA_ATLES.ULL_GROC,
      { pos: [s * 0.034, 0.098, 0.089], modeUV: 'planarZ', margeUV: 1 / 64, ombraBaix: 0 }
    ));
    afegir('cap', prepararPeca(
      tubCorbat([[s * 0.014, 0.112, 0.084], [s * 0.034, 0.118, 0.082], [s * 0.056, 0.109, 0.070]],
        [0.007, 0.010, 0.004], 6, 6),
      pal.barba,
      CELDA_ATLES.PEL
    ));
  }

  // Barba grisa llarga i embolicada en flocs suaus
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.084, 14, 10),
    pal.barba,
    CELDA_ATLES.PEL,
    {
      escala: [1.04, 1.22, 0.92],
      pos: [0, 0.012, 0.048],
      soroll: 0.007,
      llavor: 43,
      ombraBaix: 0.22,
    }
  ));

  for (let i = -3; i <= 3; i++) {
    const x = 0.019 * i;
    const barba = tubCorbat([[x, 0.048, 0.084], [x, 0.003, 0.122 - Math.abs(x) * 0.41],
      [x * 0.76, -0.095 + Math.abs(x), 0.114]], [0.009, 0.018, 0.002], 7, 7);
    afegir('cap', prepararPeca(barba, i % 2 ? pal.barba : 0xd5c4a8, CELDA_ATLES.PEL));
  }

  // Barret d'ala ampla vell, tort i amb un forat oscat a l'ala i la copa (arriba a y ≈ 0,85 m)
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.146, 0.156, 0.016, 16),
    pal.barret,
    CELDA_ATLES.TELA,
    {
      pos: [0, 0.142, 0.005],
      deformar: (x, y, z) => {
        // Osca d'ala trencada al costat dret i ondulació gastada
        const osca = (x > 0.08 && z > 0.04) ? 0.68 : 1;
        const ona = Math.sin(Math.atan2(z, x) * 3) * 0.014;
        return [x * osca, y + ona + Math.max(0, z) * 0.27, z * osca];
      },
    }
  ));
  const copaBarret = tubCorbat(
    [
      [0, 0.142, 0.005],
      [-0.012, 0.215, -0.005],
      [0.018, 0.268, -0.022],
    ],
    (t) => 0.095 * (1 - t * 0.42),
    7,
    12
  );
  afegir('cap', prepararPeca(copaBarret, pal.barret, CELDA_ATLES.TELA, { ombraBaix: 0.18 }));
  // Forat fosc visibile a la copa del barret
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.034, 0.026, 0.022),
    0x120d16,
    CELDA_ATLES.TELA,
    { rot: [0.1, 0.35, 0], pos: [0.055, 0.205, 0.052], ombraBaix: 0.4 }
  ));

  // 3. EL SAC DE JUTE ENORME A L'ESQUENA (més gran que el tors, amb os propi!)
  afegir('sac', prepararPeca(
    new THREE.SphereGeometry(0.225, 16, 12),
    pal.sac,
    CELDA_ATLES.ESPART,
    {
      escala: [1.06, 1.24, 0.98],
      pos: [0, 0.02, -0.04],
      soroll: 0.010,
      llavor: 79 + variantIdx,
      ombraBaix: 0.26,
    }
  ));
  // Bony asimètric dins del sac (com si hi portara trastos o algú bellugant!)
  afegir('sac', prepararPeca(
    new THREE.SphereGeometry(0.11, 12, 9),
    pal.sac,
    CELDA_ATLES.ESPART,
    { pos: [-0.085, 0.06, -0.12], soroll: 0.006, llavor: 83 }
  ));
  afegir('sac', prepararPeca(
    new THREE.BoxGeometry(0.082, 0.074, 0.016),
    pal.pedac,
    CELDA_ATLES.TELA,
    { rot: [0.2, -0.4, 0.15], pos: [0.11, -0.02, -0.19] }
  ));

  // Coll nuat i boca frunzida del sac (s'obri en «especial»)
  afegir('bocaSac', prepararPeca(
    new THREE.TorusGeometry(0.068, 0.016, 8, 14),
    0x6e4226,
    CELDA_ATLES.ESPART,
    { rot: [Math.PI / 2, 0, 0], pos: [0, 0.02, -0.02] }
  ));
  afegir('bocaSac', prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.058, 0.095, 14),
    pal.sac,
    CELDA_ATLES.ESPART,
    { pos: [0, 0.068, -0.02], soroll: 0.005, llavor: 89 }
  ));

  // Corda gruixuda que passa per damunt de l'espatla esquerra per subjectar el sac
  const cordaEspatla = tubCorbat(
    [
      [-0.08, 0.33, -0.08],
      [-0.12, 0.31, 0.06],
      [-0.09, 0.18, 0.12],
    ],
    () => 0.016,
    8,
    8
  );
  afegir('cos', prepararPeca(cordaEspatla, 0x9c7a4c, CELDA_ATLES.ESPART));

  // 4. BRAÇOS D'ABRIC I MANS NUDOSES
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.048, [s * 0.02, -0.15, 0.03], 'muscle'),
      pal.abric, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.044, [0, -0.16, 0.016], 'puny'),
      pal.abric, CELDA_ATLES.TELA, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.042, s),
      0xd6a583,
      CELDA_ATLES.PELL,
      { escala: [0.95, 0.85, 1.15], pos: [0, -0.165, 0.022] }
    ));
  }

  // 5. BOTES DE PELL GASTADES (soles exactament a y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.046, [0, -0.18, 0], 'cama'),
      0x2f2622, CELDA_ATLES.TELA, { ombraBaix: 0.25 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.082, 0.062, 0.145),
      0x3d271c,
      CELDA_ATLES.PELL,
      { pos: [0, -0.199, 0.028], soroll: 0.002, llavor: 97, ombraBaix: 0.25 }
    ));
  }

  // Cabells blancs als costats de la barba i sivelles dels tirants.
  for (const costat of [-1, 1]) {
    afegir('cap', prepararPeca(new THREE.ConeGeometry(0.029, 0.113, 6), 0xb9ad9c, CELDA_ATLES.PEL,
      { pos: [costat * 0.045, 0.023, 0.077], ombraBaix: 0.13, rot: [-0.28, 0, -costat * 2.94] }));
    afegir('cos', prepararPeca(new THREE.BoxGeometry(0.045, 0.026, 0.018), 0xf6c364, CELDA_ATLES.METALL,
      { pos: [costat * 0.081, 0.211, 0.094], ombraBaix: 0.13, rot: [0, 0, 0] }));
  }

  const { relleu, traç } = taller(afegir);
  for (const s of [-1, 1]) {
    traç('cap', [[0, 0.059, 0.122], [s * 0.035, 0.051, 0.126],
      [s * 0.067, 0.023, 0.085]], [0.012, 0.02, 0.002], 0xc7ae8d, CELDA_ATLES.PEL);
    traç('cos', [[s * 0.115, 0.29, -0.085], [s * 0.104, 0.334, 0.016],
      [s * 0.103, 0.217, 0.133], [s * 0.139, 0.076, 0.084]],
      [0.022, 0.024, 0.019], 0xb48a52, CELDA_ATLES.ESPART);
    relleu('cos', [s * 0.104, 0.214, 0.148], [0.018, 0.023, 0.007], 0x886035, CELDA_ATLES.METALL);
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_HOME_SAC = {
  // En repòs respira pesadament i, de tant en tant, el sac es belluga tot sol!
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 1.9);
    const bellugor = Math.pow(Math.max(0, Math.sin(t * 2.1)), 8) * Math.sin(t * 22);
    p.pos('maluc', 0, resp * 0.007, 0);
    p.rot('cos', resp * 0.035, Math.sin(t * 0.9) * 0.04, 0);
    p.rot('cap', -resp * 0.03, Math.sin(t * 1.1) * 0.08, 0);
    p.rot('sac', bellugor * 0.14, bellugor * 0.18, bellugor * 0.16);
    p.escala('sac', 1 + Math.abs(bellugor) * 0.08, 1 - Math.abs(bellugor) * 0.05, 1 + Math.abs(bellugor) * 0.08);
    p.rot('bracEsq', -0.1 + resp * 0.03, 0, 0);
    p.rot('bracDret', 0.08 - resp * 0.04, 0, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 4.2;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.022, 0);
    p.rot('maluc', 0, s * 0.08, s * 0.05);
    p.rot('cos', 0.12 + Math.abs(s) * 0.04, -s * 0.08, -s * 0.04);
    p.rot('cap', -0.08, s * 0.06, 0);
    p.rot('sac', -0.08 + Math.abs(s) * 0.1, s * 0.12, s * 0.08);
    p.rot('camaEsq', s * 0.48, 0, 0);
    p.rot('camaDreta', -s * 0.48, 0, 0);
    p.rot('bracEsq', -0.15, 0, 0.05);
    p.rot('bracDret', s * 0.38, 0, -0.05);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 6.8;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.034, 0);
    p.rot('cos', 0.24, -s * 0.12, 0);
    p.rot('sac', -0.14 + Math.sin(f * 2) * 0.14, s * 0.16, 0);
    p.rot('camaEsq', s * 0.68, 0, 0);
    p.rot('camaDreta', -s * 0.68, 0, 0);
    p.rot('bracDret', s * 0.55, 0, 0);
  },

  // Colp contundent fent girar el sac gegant com una maça!
  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: 'bocaSac', inflat: 0.19, salt: 0.032 }),

  // Ensacar: despenja el sac davant del ventre, n'eixampla la boca de bat a bat i engolix l'invasor!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 0.9) % 1;
    const obrir = Math.sin(Math.min(1, cicle * 1.25) * Math.PI);
    p.pos('maluc', 0, -0.02 * obrir, 0.02 * obrir);
    p.rot('cos', 0.04 * obrir, 0, 0);
    p.rot('cap', -0.12 * obrir, 0, 0);
    p.pos('sac', 0, -0.16 * obrir, 0.36 * obrir);
    p.rot('sac', 0.28 * obrir, 0, 0);
    p.escala('bocaSac', 1 + obrir * 1.4, 1 + obrir * 0.4, 1 + obrir * 1.4);
    p.rot('bracEsq', -0.72 * obrir, 0.32 * obrir, -0.22 * obrir);
    p.rot('bracDret', -0.72 * obrir, -0.32 * obrir, 0.22 * obrir);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 5.5);
    p.pos('maluc', 0, 0, -0.045 * x);
    p.rot('cos', -0.32 * x, 0, Math.sin(t * 20) * 0.1 * x);
    p.rot('sac', -0.35 * x, 0, 0);
    p.rot('cap', -0.28 * x, 0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.14, 0);
    p.rot('maluc', 1.15, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3) * 0.2, 0);
    p.rot('sac', -0.25, Math.sin(t * 4) * 0.12, 0);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.3);
    p.pos('maluc', 0, -0.14, 0);
    p.rot('maluc', 0, 0, 1.22);
    p.rot('cos', 0.22 + r * 0.04, 0, 0);
    p.escala('sac', 1 + r * 0.04, 1 - r * 0.03, 1 + r * 0.04);
  },

  [ANIM.MENJAR](t, p) {
    const m = Math.abs(Math.sin(t * 6.5));
    p.rot('cos', 0.18, 0, 0);
    p.rot('cap', 0.22 + m * 0.14, 0, 0);
    p.rot('bracDret', -1.15, 0.35, 0.2);
    p.rot('avantbracDret', -0.75 - m * 0.25, 0, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 9.5);
    p.rot('maluc', 0.12, f * 0.15, f * 0.1);
    p.rot('sac', -0.22, -f * 0.22, 0);
    p.rot('camaEsq', 0.35 + f * 0.45, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.45, 0, 0);
    p.rot('bracEsq', -1.65, 0, 0.3 + f * 0.18);
    p.rot('bracDret', -1.65, 0, -0.3 + f * 0.18);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 5.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.05, 0);
    p.rot('cos', -0.05, Math.sin(f * 0.5) * 0.22, 0);
    p.rot('sac', Math.sin(f) * 0.18, 0, 0);
    p.rot('bracDret', -2.25, 0, -0.25 - Math.sin(f) * 0.2);
  },
};

/**
 * Crea una instància Visual completa de l'Home del Sac.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearHomeDelSac({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.home_del_sac;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.3;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_HOME_SAC.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaHomeSac(idx));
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
    anims: ANIMS_HOME_SAC,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'sac',
    offsetPortar: [0, 0.16, -0.22],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau de l'Home del Sac. */
export function alliberarHomeDelSac() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
