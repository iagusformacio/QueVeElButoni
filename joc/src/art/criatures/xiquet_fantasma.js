/**
 * Model 3D procedimental i animacions del Xiquet Fantasma (joc/src/art/criatures/xiquet_fantasma.js).
 * Lladre de caramels de la colla del «truc o tracte» (alçada 0,45 m):
 * llençol blanc i net de basar/casa (en contrast directe amb la Bubota!) amb dos forats negres
 * per als ulls i boca pintada amb retolador, sabatilles esportives fluorescents per baix
 * i un cubell de carabassa taronja de plàstic a la mà per a furtar caramels.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  taller,
  membre,
  calcer,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';

const ALCADA_CANONICA = 0.45;

const VARIANTS_FANTASMA = [
  { llencol: 0xf7f8fc, vora: 0xe3e6f2, sabatilla: 0x39ff14, cubell: 0xff7b14 },
  { llencol: 0xfaf7f2, vora: 0xe8e1d5, sabatilla: 0xff2ea6, cubell: 0xff8c1a },
  { llencol: 0xf2f7fc, vora: 0xd9e5f2, sabatilla: 0x00e5ff, cubell: 0xff6a14 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.14, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.01, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.16, 0] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.095, 0.135, 0.01], rot: [-0.15, 0, 0.25] },
  { nom: 'bracDret', pare: 'cos', pos: [0.095, 0.135, 0.01], rot: [-0.45, -0.1, -0.2] },
  { nom: 'cubell', pare: 'bracDret', pos: [0.025, -0.095, 0.045] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.052, -0.02, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.052, -0.02, 0] },
];

const cachePlantilles = new Map();

function construirPlantillaXiquetFantasma(variantIdx) {
  const pal = VARIANTS_FANTASMA[variantIdx % VARIANTS_FANTASMA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. COS DE LLENÇOL BLANC I NET AMB PLECS DE ROBA PLANXADA (arriba fins a y ≈ 0,08 m)
  const perfilLlencol = [
    new THREE.Vector2(0.155, -0.065),
    new THREE.Vector2(0.142, 0.02),
    new THREE.Vector2(0.125, 0.105),
    new THREE.Vector2(0.102, 0.165),
    new THREE.Vector2(0.04, 0.18),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilLlencol, 30),
    pal.llencol,
    CELDA_ATLES.TELA,
    {
      ombraBaix: 0.14,
      deformar: (x, y, z) => {
        const t = Math.max(0, (0.15 - y) / 0.22);
        const ona = Math.sin(Math.atan2(z, x) * 6) * 0.014 * t;
        const plec = 1 + ona * 7;
        return [x * plec, y + Math.cos(Math.atan2(z, x) * 6) * 0.012 * t, z * plec];
      },
    }
  ));

  // Voraviu net de costura a la part baixa del llençol
  afegir('cos', prepararPeca(
    new THREE.TorusGeometry(0.15, 0.006, 4, 18),
    pal.vora,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, -0.06, 0], ombraBaix: 0.1 }
  ));

  // 2. CAP RODÓ SOTA EL LLENÇOL BLANC (fins a y = 0,45 m) + FORATS D'ULLS + BOCA DE RETOLADOR
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.106, 18, 12),
    pal.llencol,
    CELDA_ATLES.TELA,
    { escala: [1.02, 1.06, 1.0], pos: [0, 0.032, 0], ombraBaix: 0.1 }
  ));

  // Dos forats retallats amb tisores als ulls (amb puntet curiós dins)
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.CylinderGeometry(0.022, 0.022, 0.014, 14),
      0x140e1a,
      CELDA_ATLES.TELA,
      { escala: [0.92, 1.18, 1], rot: [Math.PI / 2 - 0.12, s * 0.22, 0], pos: [s * 0.036, 0.052, 0.098], ombraBaix: 0 }
    ));
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.007, 8, 6),
      0xffffff,
      CELDA_ATLES.PELL,
      { pos: [s * 0.034, 0.056, 0.104], ombraBaix: 0 }
    ));
  }

  // Boca d'esglai retallada en forma d'O ondulada al llençol («Uuuuuh!»)
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.017, 0.014, 0.014, 14),
    0x140e1a,
    CELDA_ATLES.TELA,
    { escala: [0.95, 1.35, 1], rot: [Math.PI / 2, 0, 0], pos: [0, 0.008, 0.1], ombraBaix: 0 }
  ));

  // 3. MÀNIGUES CURTES DEL LLENÇOL + CUBELL DE CARABASSA TARONJA PER ALS CARAMELS
  for (const [nomOs, s] of [['bracEsq', -1], ['bracDret', 1]]) {
    afegir(nomOs, prepararPeca(
      new THREE.ConeGeometry(0.044, 0.115, 14),
      pal.llencol,
      CELDA_ATLES.TELA,
      { rot: [0, 0, s * 0.18], pos: [s * 0.018, -0.05, 0.01], ombraBaix: 0.12 }
    ));
  }

  // Cubell de carabassa taronja amb nansa negra, careta tallada i caramels al capdamunt
  afegir('cubell', prepararPeca(
    new THREE.SphereGeometry(0.058, 24, 10),
    pal.cubell,
    CELDA_ATLES.PELL,
    { escala: [1.06, 0.88, 1.06], deformar: (x, y, z) => {
      const r = 1 + 0.073 * Math.cos(8 * Math.atan2(x, z));
      return [x * r, y, z * r];
    }, pos: [0, -0.035, 0], ombraBaix: 0.18 }
  ));
  afegir('cubell', prepararPeca(
    new THREE.TorusGeometry(0.046, 0.006, 8, 14, Math.PI),
    0x1c1620,
    CELDA_ATLES.METALL,
    { pos: [0, -0.005, 0] }
  ));
  afegir('cubell', prepararPeca(
    new THREE.SphereGeometry(0.036, 12, 8),
    0xffffff,
    CELDA_ATLES.CARAMELS,
    { escala: [1.1, 0.55, 1.1], pos: [0, 0.008, 0], ombraBaix: 0.04 }
  ));
  afegir('cubell', prepararPeca(
    new THREE.BoxGeometry(0.042, 0.014, 0.012),
    0x1a1118,
    CELDA_ATLES.TELA,
    { pos: [0, -0.052, 0.058], ombraBaix: 0 }
  ));

  // 4. SABATILLES ESPORTIVES FLUORESCENTS BEN VISIBLES DAVALL DEL LLENÇOL (sola a y = 0)
  for (const nomOs of ['camaEsq', 'camaDreta']) {
    afegir(nomOs, prepararPeca(
      membre(0.022, [0, -0.094, 0], 'cama'),
      0x28324a, CELDA_ATLES.TELA, { ombraBaix: 0.25 }
    ));
    // Cos fluorescent de la sabatilla esportiva + sola blanca grossa
    afegir(nomOs, prepararPeca(
      calcer(0.056, 0.032, 0.1),
      pal.sabatilla,
      CELDA_ATLES.LLUM_MAGICA,
      { pos: [0, -0.096, 0.018], ombraBaix: 0.05 }
    ));
    afegir(nomOs, prepararPeca(
      calcer(0.06, 0.014, 0.106),
      0xf5f5fa,
      CELDA_ATLES.TELA,
      { pos: [0, -0.113, 0.018], ombraBaix: 0.15 }
    ));
  }

  // Plecs laterals del llençol i reflex de lluna als ulls.
  for (const costat of [-1, 1]) {
    afegir('cap', prepararPeca(new THREE.OctahedronGeometry(0.006), 0xf9f4d8, CELDA_ATLES.OS,
      { pos: [costat * 0.037, 0.049, 0.114], ombraBaix: 0.13, escala: [1, 1.4, 0.68] }));
  }

  const { relleu, traç } = taller(afegir);
  for (const s of [-1, 1]) {
    relleu('cubell', [s * 0.022, -0.026, 0.056], [0.01, 0.012, 0.006], 0x321427);
  }
  for (const s of [-1, 1]) {
    traç('cap', [[s * 0.014, 0.077, 0.1], [s * 0.034, 0.086, 0.096],
      [s * 0.062, 0.07, 0.084]], [0.002, 0.007, 0.001], 0xab8983);
    traç('cos', [[s * 0.043, 0.147, 0.093], [s * 0.053, 0.078, 0.127],
      [s * 0.089, -0.048, 0.122]], [0.003, 0.011, 0.002], pal.llencol);
  }

  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_FANTASMA = {
  [ANIM.REPOS](t, p) {
    const b = Math.sin(t * 3.2);
    p.pos('maluc', 0, Math.abs(b) * 0.01, 0);
    p.rot('cos', 0.03, Math.sin(t * 1.6) * 0.1, 0);
    p.rot('cap', b * 0.05, Math.sin(t * 2.1) * 0.16, Math.cos(t * 1.8) * 0.05);
    p.rot('bracEsq', -0.25 + b * 0.12, 0, 0.15);
    p.rot('bracDret', -0.15 - b * 0.1, 0, -0.1);
    p.rot('cubell', b * 0.14, 0, Math.cos(t * 3.2) * 0.1);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 8.2;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.024, 0);
    p.rot('cos', 0.12, -s * 0.12, s * 0.06);
    p.rot('cap', -0.06, s * 0.1, 0);
    p.rot('camaEsq', s * 0.65, 0, 0);
    p.rot('camaDreta', -s * 0.65, 0, 0);
    p.rot('bracEsq', -0.3 - s * 0.45, 0, 0.18);
    p.rot('bracDret', -0.2 + s * 0.35, 0, -0.12);
    p.rot('cubell', -s * 0.25, 0, 0.08);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 12.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.034, 0);
    p.rot('cos', 0.26, -s * 0.15, 0);
    p.rot('cap', -0.18, 0, 0);
    p.rot('camaEsq', s * 0.88, 0, 0);
    p.rot('camaDreta', -s * 0.88, 0, 0);
    p.rot('bracEsq', -0.5 - s * 0.55, 0, 0.2);
    p.rot('bracDret', -0.45 + s * 0.4, 0, -0.15);
  },

  // Abraçada al botí quan porta els caramels furtats
  [ANIM.PORTAR](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.024, 0);
    p.rot('cos', 0.18, -s * 0.08, 0);
    p.rot('camaEsq', s * 0.72, 0, 0);
    p.rot('camaDreta', -s * 0.72, 0, 0);
    p.rot('bracDret', -0.65, 0.35, 0.1);
    p.rot('bracEsq', -0.75, -0.35, -0.1);
  },

  // Colpet amb el cubell de carabassa / grapat ràpid per furtar caramels
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 2.0) % 1;
    const colp = cicle < 0.45 ? Math.sin((cicle / 0.45) * Math.PI) : 0;
    p.pos('maluc', 0, 0, colp * 0.05);
    p.rot('cos', 0.28 * colp, -0.25 * colp, 0);
    p.rot('bracDret', -1.25 * colp, 0.2 * colp, 0);
    p.rot('cubell', 0.45 * colp, 0, 0);
  },

  // Fugir espantat per l'Esglai: braços en alt tremolant i cames a tota pastilla!
  [ANIM.FUGIR](t, p) {
    const f = t * 15.0;
    const s = Math.sin(f);
    p.pos('maluc', 0, Math.abs(Math.cos(f)) * 0.04, 0);
    p.rot('cos', -0.14, s * 0.2, Math.sin(f * 0.5) * 0.12);
    p.rot('cap', -0.15, Math.sin(t * 22) * 0.24, 0);
    p.rot('camaEsq', s * 0.98, 0, 0);
    p.rot('camaDreta', -s * 0.98, 0, 0);
    p.rot('bracEsq', -2.35 + s * 0.35, 0, 0.35);
    p.rot('bracDret', -2.15 - s * 0.35, 0, -0.35);
  },

  // Plorar derrotat tornant cap a casa fregant-se els ulls del llençol
  [ANIM.PLORAR](t, p) {
    const sanglot = Math.abs(Math.sin(t * 7.5));
    const pas = Math.sin(t * 4.5);
    p.pos('maluc', 0, sanglot * 0.014, 0);
    p.rot('cos', 0.28 + sanglot * 0.08, 0, pas * 0.06);
    p.rot('cap', 0.34 + sanglot * 0.12, Math.sin(t * 9) * 0.12, 0);
    p.rot('bracEsq', -1.85, 0.45, -0.25);
    p.rot('bracDret', -1.35, -0.35, 0.2);
    p.rot('camaEsq', pas * 0.32, 0, 0);
    p.rot('camaDreta', -pas * 0.32, 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6.5);
    p.pos('maluc', 0, 0.02 * x, -0.05 * x);
    p.rot('cos', -0.4 * x, 0, Math.sin(t * 26) * 0.18 * x);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.16, 0, Math.cos(t * 4) * 0.16);
    p.rot('cap', Math.cos(t * 5) * 0.22, t * 2.5, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.08, 0);
    p.rot('maluc', -1.18, 0, 0.12);
    p.rot('cap', 0.2, Math.sin(t * 3.5) * 0.24, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 13);
    p.rot('maluc', 0.1, f * 0.22, f * 0.14);
    p.rot('camaEsq', 0.35 + f * 0.65, 0, 0);
    p.rot('camaDreta', 0.35 - f * 0.65, 0, 0);
    p.rot('bracEsq', -1.9, 0, 0.3 + f * 0.22);
    p.rot('bracDret', -1.7, 0, -0.3 + f * 0.22);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.5;
    p.pos('maluc', 0, Math.abs(Math.sin(f)) * 0.07, 0);
    p.rot('bracEsq', -2.3, 0, 0.3);
    p.rot('bracDret', -2.1, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa del Xiquet Fantasma.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearXiquetFantasma({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.xiquet_fantasma;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.18;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_FANTASMA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaXiquetFantasma(idx));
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
    anims: ANIMS_FANTASMA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.08, -0.12],
    escalaPortar: 0.9,
  });
}

/** Allibera les plantilles en memòria cau del Xiquet Fantasma. */
export function alliberarXiquetFantasma() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
