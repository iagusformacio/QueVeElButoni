/**
 * Model 3D procedimental i animacions del Drac del Patriarca (joc/src/art/criatures/drac_patriarca.js).
 * Unitat llegendària: el caiman dissecat de 1606 del Col·legi del Patriarca de València
 * (alçada 0,6 m, quasi 2 caselles de llargada, quatre potes). Mostra costures de taxidèrmia,
 * flocs de palla eixint per les juntes, corda de cànem trencada al coll i una llum verda
 * sobrenatural als ulls de vidre i a les escletxes del dors en despertar.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  tubCorbat,
  prepararPeca,
  taller,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.6;

const VARIANTS_DRAC = [
  { pell: 0x4b5738, ventre: 0x998c66, cresta: 0x353d28, costura: 0x241b16 },
  { pell: 0x574c36, ventre: 0xa3926c, cresta: 0x3d3424, costura: 0x211815 },
  { pell: 0x3f5444, ventre: 0x8f8764, cresta: 0x2b3b30, costura: 0x1f1916 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.24, -0.05] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.02, 0.05] },
  { nom: 'coll', pare: 'cos', pos: [0, 0.07, 0.28], rot: [-0.22, 0, 0] },
  { nom: 'cap', pare: 'coll', pos: [0, 0.06, 0.14], rot: [0.16, 0, 0] },
  { nom: 'mandibula', pare: 'cap', pos: [0, -0.032, 0.04] },
  { nom: 'cuaBase', pare: 'maluc', pos: [0, 0.02, -0.28] },
  { nom: 'cuaPunta', pare: 'cuaBase', pos: [0, -0.03, -0.34] },
  { nom: 'potaDavEsq', pare: 'cos', pos: [-0.19, -0.04, 0.18] },
  { nom: 'potaDavDreta', pare: 'cos', pos: [0.19, -0.04, 0.18] },
  { nom: 'potaDarEsq', pare: 'maluc', pos: [-0.18, -0.02, -0.14] },
  { nom: 'potaDarDreta', pare: 'maluc', pos: [0.18, -0.02, -0.14] },
];

const cachePlantilles = new Map();

function construirPlantillaDrac(variantIdx) {
  const pal = VARIANTS_DRAC[variantIdx % VARIANTS_DRAC.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });
  // V-10: l'atles del joc no té cel·la verda; ULL_GROC és la que duu el mapa
  // emissiu ple, i el tint verd el posa el color de la peça.
  const celdaVerda = CELDA_ATLES.ULL_GROC;

  // 1. COS DE CAIMAN DISSECAT ARQUEJAT (costures vistes, palla que ix i llum verda dorsal)
  const cosTub = tubCorbat(
    [
      [0, -0.01, -0.32],
      [0, 0.065, -0.05],
      [0, 0.085, 0.16],
      [0, 0.045, 0.32],
    ],
    (t) => 0.145 + Math.sin(t * Math.PI) * 0.065,
    12,
    14
  );
  afegir('cos', prepararPeca(
    cosTub,
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.18, 0.92, 1], soroll: 0.006, llavor: 19 + variantIdx, ombraBaix: 0.25 }
  ));

  // Ventre clar pergaminat
  afegir('cos', prepararPeca(
    new THREE.SphereGeometry(0.16, 12, 8),
    pal.ventre,
    CELDA_ATLES.ESPART,
    { escala: [1.12, 0.45, 1.85], pos: [0, -0.045, 0.02], ombraBaix: 0.2 }
  ));

  // Costures gruixudes creuades als flancs + flocs de palla d'espart eixint per les juntes!
  for (let i = -2; i <= 2; i++) {
    const zPos = i * 0.11;
    for (const s of [-1, 1]) {
      afegir('cos', prepararPeca(
        new THREE.BoxGeometry(0.016, 0.055, 0.014),
        pal.costura,
        CELDA_ATLES.FUSTA,
        { rot: [0.55 * (i % 2 === 0 ? 1 : -1), 0, s * 0.25], pos: [s * 0.205, 0.02, zPos] }
      ));
    }
    if (Math.abs(i) === 1 || i === 0) {
      const costat = i === 0 ? 1 : i;
      afegir('cos', prepararPeca(
        new THREE.ConeGeometry(0.026, 0.075, 14),
        0xe3c45f,
        CELDA_ATLES.PALLA,
        {
          rot: [0.25, 0, -costat * 1.35],
          pos: [costat * 0.225, 0.035, zPos + 0.02],
          ombraBaix: 0.06,
        }
      ));
    }
  }

  // Crestes dorsals d'osteoderms + escletxes de llum verda tènuement emissiva (cim a y ≈ 0,60 m)
  for (let i = 0; i < 6; i++) {
    const t = i / 5;
    const zC = -0.26 + t * 0.54;
    const yC = 0.16 + Math.sin(t * Math.PI) * 0.105;
    afegir('cos', prepararPeca(
      new THREE.ConeGeometry(0.036, 0.095, 14),
      pal.cresta,
      CELDA_ATLES.OS,
      { escala: [0.55, 1, 1.15], pos: [0, yC, zC] }
    ));
    if (i % 2 === 1) {
      afegir('cos', prepararPeca(
        new THREE.OctahedronGeometry(0.024, 0),
        0x36ff78,
        celdaVerda,
        { escala: [0.6, 0.5, 1.3], pos: [0, yC - 0.04, zC], ombraBaix: 0 }
      ));
    }
  }

  // 2. COLL AMB LA CORDA TRENCADA DE QUAN PENJAVA AL PATRIARCA + CAP LLARG DENTAT
  afegir('coll', prepararPeca(
    new THREE.CylinderGeometry(0.115, 0.145, 0.18, 18),
    pal.pell,
    CELDA_ATLES.PELL,
    { escala: [1.1, 1, 0.9], rot: [Math.PI / 2, 0, 0], pos: [0, 0.03, 0.07] }
  ));
  // Anella de corda de cànem al coll + cap de corda esfilagarsat penjant
  afegir('coll', prepararPeca(
    new THREE.TorusGeometry(0.128, 0.022, 10, 13),
    0xb89358,
    CELDA_ATLES.ESPART,
    { pos: [0, 0.035, 0.075] }
  ));
  const capCorda = tubCorbat(
    [
      [0.09, -0.02, 0.08],
      [0.14, -0.09, 0.06],
      [0.16, -0.16, 0.09],
    ],
    (t) => 0.018 * (1 + t * 0.4),
    4,
    4
  );
  afegir('coll', prepararPeca(capCorda, 0xc9a366, CELDA_ATLES.PALLA));

  // Crani i morro superior allargat de caiman (arriba a y ≈ 0,60 m a les crestes oculars)
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(1, 12, 8).scale(0.109, 0.074, 0.123),
    pal.pell,
    CELDA_ATLES.PELL,
    { pos: [0, 0.035, 0.05], soroll: 0.004, llavor: 53 }
  ));
  const morroSup = tubCorbat(
    [
      [0, 0.028, 0.11],
      [0, 0.024, 0.25],
      [0, 0.032, 0.37],
    ],
    (t) => 0.088 * (1 - t * 0.28),
    4,
    6
  );
  afegir('cap', prepararPeca(morroSup, pal.pell, CELDA_ATLES.PELL, { escala: [1.12, 0.52, 1] }));

  // Ulls de vidre antics il·luminats de verd espectral + arcs supraciliars alts
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.ConeGeometry(0.038, 0.075, 14),
      pal.cresta,
      CELDA_ATLES.OS,
      { rot: [-0.2, 0, -s * 0.25], pos: [s * 0.068, 0.115, 0.055] }
    ));
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.026, 12, 8),
      0x38ff7a,
      celdaVerda,
      { pos: [s * 0.082, 0.078, 0.062], ombraBaix: 0 }
    ));
  }

  // Dents superiors i mandíbula inferior articulada amb dents blanques d'os
  for (let d = 0; d < 4; d++) {
    const zD = 0.15 + d * 0.055;
    for (const s of [-1, 1]) {
      afegir('cap', prepararPeca(
        new THREE.ConeGeometry(0.009, 0.034, 14),
        0xf0e6cc,
        CELDA_ATLES.OS,
        { rot: [Math.PI, 0, 0], pos: [s * (0.068 - d * 0.006), -0.008, zD], ombraBaix: 0.05 }
      ));
    }
  }

  const morroInf = tubCorbat(
    [
      [0, 0, 0.02],
      [0, -0.008, 0.17],
      [0, 0.002, 0.31],
    ],
    (t) => 0.076 * (1 - t * 0.32),
    4,
    6
  );
  afegir('mandibula', prepararPeca(morroInf, pal.ventre, CELDA_ATLES.PELL, { escala: [1.05, 0.45, 1] }));
  for (let d = 0; d < 3; d++) {
    const zD = 0.11 + d * 0.065;
    for (const s of [-1, 1]) {
      afegir('mandibula', prepararPeca(
        new THREE.ConeGeometry(0.008, 0.03, 14),
        0xf0e6cc,
        CELDA_ATLES.OS,
        { pos: [s * (0.058 - d * 0.005), 0.024, zD], ombraBaix: 0.05 }
      ));
    }
  }

  // 3. CUA SEGMENTADA LLARGA EN DOS TRAMS AMB CRESTES
  const cua1 = tubCorbat(
    [
      [0, 0, 0],
      [0, -0.02, -0.18],
      [0, -0.035, -0.35],
    ],
    (t) => 0.125 * (1 - t * 0.38),
    4,
    6
  );
  afegir('cuaBase', prepararPeca(cua1, pal.pell, CELDA_ATLES.PELL, { escala: [0.95, 0.85, 1] }));

  const cua2 = tubCorbat(
    [
      [0, 0, 0],
      [0, -0.035, -0.22],
      [0, -0.02, -0.44],
    ],
    (t) => 0.078 * (1 - t * 0.82) + 0.006,
    4,
    5
  );
  afegir('cuaPunta', prepararPeca(cua2, pal.pell, CELDA_ATLES.PELL, { escala: [0.85, 0.85, 1] }));
  for (let c = 0; c < 3; c++) {
    afegir('cuaPunta', prepararPeca(
      new THREE.ConeGeometry(0.024, 0.062, 14),
      pal.cresta,
      CELDA_ATLES.OS,
      { escala: [0.45, 1, 1.1], pos: [0, 0.035 - c * 0.01, -0.08 - c * 0.12] }
    ));
  }

  // 4. QUATRE POTES DE RÈPTIL EIXANCADES AMB URPES ARRAN DE TERRA (y = 0)
  const configPotes = [
    ['potaDavEsq', -1, 0.22],
    ['potaDavDreta', 1, 0.22],
    ['potaDarEsq', -1, 0.22],
    ['potaDarDreta', 1, 0.22],
  ];
  for (const [nomOs, s, altOs] of configPotes) {
    const pota = tubCorbat(
      [
        [0, 0, 0],
        [s * 0.075, -altOs * 0.45, 0.01],
        [s * 0.085, -altOs + 0.022, 0.035],
      ],
      (t) => 0.048 * (1 - t * 0.28),
      3,
      4
    );
    afegir(nomOs, prepararPeca(pota, pal.pell, CELDA_ATLES.PELL));
    afegir(nomOs, prepararPeca(
      new THREE.BoxGeometry(0.085, 0.032, 0.11),
      pal.cresta,
      CELDA_ATLES.PELL,
      { pos: [s * 0.088, -altOs + 0.016, 0.055], ombraBaix: 0.24 }
    ));
    for (let u = -1; u <= 1; u++) {
      afegir(nomOs, prepararPeca(
        new THREE.ConeGeometry(0.01, 0.042, 14),
        0xe8dec5,
        CELDA_ATLES.OS,
        { rot: [Math.PI / 2, 0, 0], pos: [s * 0.088 + u * 0.024, -altOs + 0.012, 0.12] }
      ));
    }
  }

  // Escates de bronze sobre els arcs dels ulls i banyes laterals.
  for (const costat of [-1, 1]) {
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.025), 0xbb9047, CELDA_ATLES.METALL,
      { pos: [costat * 0.074, 0.105, 0.071], ombraBaix: 0.13, escala: [1.4, 0.74, 1] }));
    afegir('cap', prepararPeca(new THREE.ConeGeometry(0.029, 0.156, 6), 0xf6dfaa, CELDA_ATLES.OS,
      { pos: [costat * 0.09, 0.109, -0.024], ombraBaix: 0.13, rot: [-0.91, 0, -costat * 0.58] }));
  }

  const { relleu, traç } = taller(afegir);
  // Plaques dorsals amb un nervi central que arreplega la llum lateral.
  for (let i = 0; i < 7; i++) {
    const t = (i + 1) / 8;
    const centre = 0.07 + 0.015 * Math.sin(t * Math.PI) - 0.07 * (1 - t) ** 4;
    const radi = 0.148 + 0.065 * Math.sin(t * Math.PI);
    for (const costat of [-1, 1]) {
      for (const angle of [0.54, 1.06, 1.49]) {
        const placa = new THREE.OctahedronGeometry(1);
        placa.userData.senseContorn = true;
        afegir('cos', prepararPeca(placa, i % 2 ? pal.pell : pal.cresta, CELDA_ATLES.PELL, {
          escala: [0.068, 0.024, 0.066], rot: [0.18, 0, -costat * angle],
          pos: [costat * 1.16 * radi * Math.sin(angle), centre + 0.9 * radi * Math.cos(angle),
            -0.30 + 0.60 * t], ombraBaix: 0.34,
        }));
      }
    }
  }
  // Narius sobre el musell.
  for (const s of [-1, 1]) {
    relleu('cap', [s * 0.035, 0.043, 0.336], [0.024, 0.016, 0.031], pal.cresta);
    relleu('cap', [s * 0.035, 0.055, 0.345], [0.012, 0.007, 0.016], 0x281e18);
    traç('cap', [[s * 0.042, 0.076, 0.12], [s * 0.082, 0.108, 0.071],
      [s * 0.115, 0.135, -0.02]], [0.009, 0.021, 0.002], pal.cresta, CELDA_ATLES.OS);
    for (let i = 0; i < 5; i++) {
      const z = i * 0.042 + 0.114;
      relleu('cap', [s * (0.069 - i * 0.005), 0.036, z], [0.023, 0.015, 0.025],
        i % 2 ? pal.pell : pal.cresta);
    }
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.18, 1, 1.18);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_DRAC = {
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 1.7);
    const onaCua = Math.sin(t * 2.1);
    p.pos('maluc', 0, resp * 0.008, 0);
    p.escala('cos', 1 + resp * 0.025, 1 + resp * 0.02, 1);
    p.rot('coll', resp * 0.04, Math.sin(t * 0.9) * 0.08, 0);
    p.rot('mandibula', 0.08 + Math.max(0, Math.sin(t * 1.4)) * 0.14, 0, 0);
    p.rot('cuaBase', 0, onaCua * 0.14, 0);
    p.rot('cuaPunta', 0, Math.sin(t * 2.1 - 0.8) * 0.24, 0);
  },

  // Pas reptilià quadrúpede sinuós (parells diagonals de potes + ondulació d'espina i cua)
  [ANIM.CAMINAR](t, p) {
    const f = t * 4.8;
    const s = Math.sin(f);
    p.pos('maluc', s * 0.02, Math.abs(Math.cos(f)) * 0.016, 0);
    p.rot('maluc', 0, s * 0.1, 0);
    p.rot('cos', 0, -s * 0.08, s * 0.04);
    p.rot('coll', 0, s * 0.12, 0);
    p.rot('cuaBase', 0, -s * 0.24, 0);
    p.rot('cuaPunta', 0, Math.sin(f + 1.1) * 0.34, 0);
    p.rot('potaDavEsq', s * 0.48, 0, 0);
    p.rot('potaDarDreta', s * 0.48, 0, 0);
    p.rot('potaDavDreta', -s * 0.48, 0, 0);
    p.rot('potaDarEsq', -s * 0.48, 0, 0);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_DRAC[ANIM.CAMINAR](t * 1.65, p);
  },

  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: 'mandibula', coll: 'coll', cua: 'cuaBase', bracs: ['potaDavEsq','potaDavDreta'], avantbracs: [], inflat: 0.14, salt: 0.055 }),

  [ANIM.ESPECIAL](t, p) {
    const f = t * 5.0;
    p.pos('maluc', 0, 0.03, 0);
    p.rot('coll', -0.32, Math.sin(f) * 0.18, 0);
    p.rot('cap', -0.25, 0, Math.sin(f * 1.5) * 0.22);
    p.rot('mandibula', 0.62, 0, 0);
    p.rot('cuaBase', 0.12, Math.sin(f) * 0.42, 0);
    p.rot('cuaPunta', 0, Math.cos(f) * 0.52, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 5.5);
    p.pos('maluc', 0, 0, -0.06 * x);
    p.rot('coll', -0.25 * x, Math.sin(t * 22) * 0.2 * x, 0);
    p.rot('mandibula', 0.45 * x, 0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.1, 0);
    p.rot('potaDavEsq', 0, 0, -0.65);
    p.rot('potaDavDreta', 0, 0, 0.65);
    p.rot('potaDarEsq', 0, 0, -0.65);
    p.rot('potaDarDreta', 0, 0, 0.65);
    p.rot('cap', 0.15, Math.sin(t * 2.5) * 0.12, 0.22);
    p.rot('mandibula', 0.32, 0, 0);
  },

  [ANIM.DORMIR](t, p) {
    const r = Math.sin(t * 1.2);
    p.pos('maluc', 0, -0.09, 0);
    p.escala('cos', 1 + r * 0.03, 1 + r * 0.02, 1);
    p.rot('potaDavEsq', 0, 0, -0.55);
    p.rot('potaDavDreta', 0, 0, 0.55);
    p.rot('potaDarEsq', 0, 0, -0.55);
    p.rot('potaDarDreta', 0, 0, 0.55);
  },

  // Quan l'agafa la Mà, penja com quan estava clavat al mur del Patriarca!
  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 7.5);
    p.rot('maluc', 0.45, f * 0.14, 0);
    p.rot('cuaBase', 0.28, -f * 0.28, 0);
    p.rot('cuaPunta', 0.2, f * 0.38, 0);
    p.rot('mandibula', 0.38, 0, 0);
    p.rot('potaDavEsq', 0.4 + f * 0.35, 0, 0);
    p.rot('potaDavDreta', 0.4 - f * 0.35, 0, 0);
  },

  [ANIM.CELEBRAR](t, p) {
    ANIMS_DRAC[ANIM.ESPECIAL](t, p);
  },
};

/**
 * Crea una instància Visual completa del Drac del Patriarca.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearDracPatriarca({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.drac_patriarca;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.45;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_DRAC.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaDrac(idx));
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
    anims: ANIMS_DRAC,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.22, -0.05],
    escalaPortar: 1.15,
  });
}

/** Allibera les plantilles en memòria cau del Drac del Patriarca. */
export function alliberarDracPatriarca() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
