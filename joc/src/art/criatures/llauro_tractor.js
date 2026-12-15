/**
 * Model 3D procedimental i animacions del Llauro del Tractor (joc/src/art/criatures/llauro_tractor.js).
 * Excavador implacable de l'horta (alçada 0,8 m amb gorra, radi 0,35 m):
 * llaurador amb gorra de visera, bigot, camisa de quadres i faixa negra assegut damunt
 * d'un tractor roig xicotet amb tub d'escapament fumejant i pala excavadora davantera articulada,
 * capaç de rebentar fins i tot els murs fortificats!
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  tubCorbat,
  taller,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';

const ALCADA_CANONICA = 0.8;

const VARIANTS_LLAURO = [
  { tractor: 0xd92b24, llandes: 0xf0be2e, camisa: 0x4592e6, gorra: 0x5c4936 },
  { tractor: 0xc43c1d, llandes: 0xebe3cc, camisa: 0x4cb866, gorra: 0x474e5c },
  { tractor: 0xb8222e, llandes: 0xe8a828, camisa: 0xe07838, gorra: 0x69533e },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'xassis', pare: 'arrel', pos: [0, 0.2, 0] },
  { nom: 'rodaDarEsq', pare: 'xassis', pos: [-0.21, -0.02, -0.14] },
  { nom: 'rodaDarDreta', pare: 'xassis', pos: [0.21, -0.02, -0.14] },
  { nom: 'rodaDavEsq', pare: 'xassis', pos: [-0.17, -0.08, 0.19] },
  { nom: 'rodaDavDreta', pare: 'xassis', pos: [0.17, -0.08, 0.19] },
  { nom: 'bracPala', pare: 'xassis', pos: [0, 0.04, 0.22] },
  { nom: 'pala', pare: 'bracPala', pos: [0, -0.14, 0.2] },
  { nom: 'cos', pare: 'xassis', pos: [0, 0.16, -0.08] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.24, 0.01] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.11, 0.19, 0.02], rot: [-0.75, 0.18, 0.12] },
  { nom: 'bracDret', pare: 'cos', pos: [0.11, 0.19, 0.02], rot: [-0.75, -0.18, -0.12] },
];

const cachePlantilles = new Map();

function construirPlantillaLlauro(variantIdx) {
  const pal = VARIANTS_LLAURO[variantIdx % VARIANTS_LLAURO.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. XASSÍS DEL TRACTORET ROIG DE L'HORTA, CAPÓ, FARS, VOLANT I TUB D'ESCAPAMENT
  afegir('xassis', prepararPeca(
    new THREE.BoxGeometry(0.28, 0.16, 0.48),
    pal.tractor,
    CELDA_ATLES.METALL,
    { pos: [0, 0.03, 0.02], ombraBaix: 0.24 }
  ));
  // Capó davanter arrodonit i reixeta del radiador
  afegir('xassis', prepararPeca(
    new THREE.BoxGeometry(0.22, 0.15, 0.24),
    pal.tractor,
    CELDA_ATLES.METALL,
    { pos: [0, 0.12, 0.13], ombraBaix: 0.12 }
  ));
  afegir('xassis', prepararPeca(
    new THREE.BoxGeometry(0.16, 0.11, 0.02),
    0x2c2e36,
    CELDA_ATLES.METALL,
    { pos: [0, 0.11, 0.252] }
  ));

  // Parafangs posteriors rojos i seient de ferro
  for (const s of [-1, 1]) {
    afegir('xassis', prepararPeca(
      new THREE.BoxGeometry(0.09, 0.04, 0.26),
      pal.tractor,
      CELDA_ATLES.METALL,
      { rot: [0.1, 0, 0], pos: [s * 0.18, 0.17, -0.14] }
    ));
    // Dos fars davanters grocs brillants
    afegir('xassis', prepararPeca(
      new THREE.CylinderGeometry(0.026, 0.022, 0.028, 6),
      0xfff08a,
      CELDA_ATLES.ULL_GROC,
      { rot: [Math.PI / 2, 0, 0], pos: [s * 0.11, 0.14, 0.245], ombraBaix: 0 }
    ));
  }

  // Tub d'escapament vertical negre al costat esquerre del capó + volant
  afegir('xassis', prepararPeca(
    new THREE.CylinderGeometry(0.018, 0.022, 0.26, 5),
    0x242229,
    CELDA_ATLES.METALL,
    { pos: [-0.095, 0.28, 0.16] }
  ));
  afegir('xassis', prepararPeca(
    new THREE.TorusGeometry(0.055, 0.01, 4, 7),
    0x1e1c24,
    CELDA_ATLES.METALL,
    { rot: [0.85, 0, 0], pos: [0, 0.23, 0.045] }
  ));

  // 2. QUATRE RODES DE PNEUMÀTIC TOCANT TERRA EXACTAMENT A y = 0!
  for (const [nomOs, rPneu, rLlanda, gruix] of [
    ['rodaDarEsq', 0.18, 0.095, 0.1],
    ['rodaDarDreta', 0.18, 0.095, 0.1],
    ['rodaDavEsq', 0.12, 0.062, 0.075],
    ['rodaDavDreta', 0.12, 0.062, 0.075],
  ]) {
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(rPneu - 0.007, rPneu - 0.007, gruix, 16),
      0x222026,
      CELDA_ATLES.PELL,
      { rot: [0, 0, Math.PI / 2], ombraBaix: 0.25 }
    ));
    for (let i = 0; i < 12; i++) {
      const angle = i * Math.PI / 6;
      afegir(nomOs, prepararPeca(new THREE.BoxGeometry(gruix * 1.04, 0.014, rPneu * 0.21),
        0x353039, CELDA_ATLES.PELL, { pos: [0, (rPneu - 0.008) * Math.cos(angle),
          (rPneu - 0.008) * Math.sin(angle)], rot: [angle, 0, 0] }));
    }
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(rLlanda, rLlanda, gruix + 0.012, 7),
      pal.llandes,
      CELDA_ATLES.METALL,
      { rot: [0, 0, Math.PI / 2] }
    ));
  }

  // 3. BRAÇOS I PALA EXCAVADORA DAVANTERA DE FERRO (articulada!)
  for (const s of [-1, 1]) {
    afegir('bracPala', prepararPeca(
      new THREE.BoxGeometry(0.026, 0.032, 0.24),
      0x454954,
      CELDA_ATLES.METALL,
      { rot: [0.52, 0, 0], pos: [s * 0.125, -0.065, 0.1] }
    ));
  }
  // Cullerot dentat de la pala davantera (queda a y ≈ 0,04 m en repòs)
  afegir('pala', prepararPeca(
    new THREE.CylinderGeometry(0.075, 0.075, 0.34, 5, 1, false, 0, Math.PI * 1.15),
    0x646b78,
    CELDA_ATLES.METALL,
    { rot: [0.2, 0, Math.PI / 2], pos: [0, 0.03, 0.03], ombraBaix: 0.2 }
  ));

  // 4. EL LLAURO ASSEGUT AL TRACTOR: CAMISA DE QUADRES, FAIXA NEGRA, BIGOT I GORRA (cim a y ≈ 0,80 m)
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.088, 0.098, 0.22, 7),
    pal.camisa,
    CELDA_ATLES.SOCARRAT,
    { escala: [1.08, 1, 0.88], pos: [0, 0.12, 0], ombraBaix: 0.16 }
  ));
  // Faixa tradicional valenciana negra a la cintura
  afegir('cos', prepararPeca(
    new THREE.CylinderGeometry(0.098, 0.102, 0.055, 7),
    0x1c1822,
    CELDA_ATLES.TELA,
    { escala: [1.08, 1, 0.9], pos: [0, 0.03, 0] }
  ));

  // Cap bru pel sol de l'horta, bigot espés i gorra de visera (arriba a y ≈ 0,80 m)
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.078, 1),
    0xd19872,
    CELDA_ATLES.PELL,
    { escala: [1.02, 1.0, 0.98], pos: [0, 0.075, 0.01] }
  ));

  // Boina / gorra de llaurador amb visera cap avant
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.088, 7, 5),
    pal.gorra,
    CELDA_ATLES.TELA,
    { escala: [1.08, 0.55, 1.12], pos: [0, 0.145, 0.005] }
  ));
  afegir('cap', prepararPeca(
    new THREE.BoxGeometry(0.11, 0.014, 0.068),
    pal.gorra,
    CELDA_ATLES.TELA,
    { rot: [0.15, 0, 0], pos: [0, 0.125, 0.072] }
  ));

  // Braços arromangats agafant el volant
  for (const [nomOs, s] of [['bracEsq', -1], ['bracDret', 1]]) {
    afegir(nomOs, prepararPeca(
      tubCorbat([[0, 0, 0], [s * 0.013, -0.084, -0.024], [-s * 0.036, -0.159, 0.024]],
        [0.033, 0.027, 0.02], 6, 8),
      0xd19872,
      CELDA_ATLES.PELL,
      { ombraBaix: 0.21 }
    ));
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.028, 8, 5), 0xd19872, CELDA_ATLES.PELL,
      { pos: [-s * 0.036, -0.159, 0.024] }
    ));
  }

  // Reixeta vertical d’acer del tractor.
  for (let i = -3; i <= 3; i++) {
    afegir('xassis', prepararPeca(new THREE.BoxGeometry(0.009, 0.091, 0.008), 0xc8c9bf, CELDA_ATLES.METALL,
      { pos: [i * 0.023, 0.11, 0.264], ombraBaix: 0.13, rot: [0, 0, 0] }));
  }

  const { relleu, traç, faccions } = taller(afegir);
  faccions(0.028, 0.082, 0.078, 0.011, 0xcd885c, 0x472722, -0.18);
  for (const s of [-1, 1]) {
    traç('cap', [[0, 0.058, 0.09], [s * 0.018, 0.056, 0.088],
      [s * 0.041, 0.06, 0.074]], [0.009, 0.011, 0.001], 0x472722, CELDA_ATLES.PEL);
  }
  relleu('cap', [0, -0.003, 0], [0.046, 0.051, 0.044], 0xc07d51);
  for (const s of [-1, 1]) {
    traç('cos', [[s * 0.085, 0.224, -0.05], [s * 0.074, 0.251, 0.024],
      [s * 0.058, 0.17, 0.09], [s * 0.064, 0.067, 0.089]], [0.012, 0.016, 0.013], 0x563526);
    relleu('cos', [s * 0.06, 0.145, 0.1], [0.013, 0.014, 0.005], 0xf6b850, CELDA_ATLES.METALL);
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_LLAURO = {
  // Vibració constant del motor dièsel del tractoret!
  [ANIM.REPOS](t, p) {
    const vib = Math.sin(t * 28.0) * 0.005;
    p.pos('xassis', 0, vib, 0);
    p.rot('xassis', vib * 1.5, 0, Math.cos(t * 24) * 0.012);
    p.rot('cos', 0.04, Math.sin(t * 1.4) * 0.06, 0);
    p.rot('cap', 0, Math.sin(t * 1.7) * 0.14, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const girRoda = t * 6.5;
    const sotrac = Math.abs(Math.sin(t * 11)) * 0.016;
    p.pos('xassis', 0, sotrac, 0);
    p.rot('xassis', Math.sin(t * 11) * 0.03, 0, Math.cos(t * 5.5) * 0.03);
    p.rot('rodaDarEsq', girRoda, 0, 0);
    p.rot('rodaDarDreta', girRoda, 0, 0);
    p.rot('rodaDavEsq', girRoda * 1.4, 0, 0);
    p.rot('rodaDavDreta', girRoda * 1.4, 0, 0);
    p.rot('cos', 0.08 - sotrac, 0, 0);
    p.rot('bracPala', -0.12 + Math.sin(t * 5.5) * 0.06, 0, 0);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_LLAURO[ANIM.CAMINAR](t * 1.65, p);
  },

  // Excavació pesada amb la pala davantera contra murs i roques!
  [ANIM.CAVAR](t, p) {
    const cicle = (t * 1.5) % 1;
    const clavar = cicle < 0.45 ? Math.sin((cicle / 0.45) * Math.PI) : 0;
    const alcar = cicle >= 0.45 ? Math.sin(((cicle - 0.45) / 0.55) * Math.PI) : 0;
    p.pos('xassis', 0, 0.015 * alcar, 0.065 * clavar - 0.025 * alcar);
    p.rot('xassis', 0.08 * clavar - 0.1 * alcar, 0, 0);
    p.rot('bracPala', 0.22 * clavar - 0.78 * alcar, 0, 0);
    p.rot('pala', 0.45 * clavar - 0.65 * alcar, 0, 0);
    p.rot('rodaDarEsq', t * 4, 0, 0);
    p.rot('rodaDarDreta', t * 4, 0, 0);
    p.rot('cos', 0.18 * clavar - 0.12 * alcar, 0, 0);
  },

  [ANIM.ATACAR](t, p) {
    ANIMS_LLAURO[ANIM.CAVAR](t * 1.25, p);
  },

  [ANIM.FUGIR](t, p) {
    const gir = -t * 11.0;
    p.pos('xassis', 0, Math.abs(Math.sin(t * 18)) * 0.024, 0);
    p.rot('xassis', -0.06, Math.sin(t * 9) * 0.1, 0);
    p.rot('rodaDarEsq', gir, 0, 0);
    p.rot('rodaDarDreta', gir, 0, 0);
    p.rot('rodaDavEsq', gir * 1.4, 0, 0);
    p.rot('rodaDavDreta', gir * 1.4, 0, 0);
    p.rot('bracPala', -0.55, 0, 0);
    p.rot('bracEsq', -1.45, 0, 0.35);
    p.rot('bracDret', -1.45, 0, -0.35);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 6.0));
    p.rot('cos', 0.42 + sg * 0.08, 0, 0);
    p.rot('cap', 0.38 + sg * 0.1, Math.sin(t * 7) * 0.12, 0);
    p.rot('bracPala', 0.15, 0, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('xassis', 0, 0.03 * x, -0.06 * x);
    p.rot('xassis', -0.22 * x, 0, Math.sin(t * 24) * 0.14 * x);
    p.rot('cos', -0.3 * x, 0, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('xassis', 0, 0, Math.sin(t * 5) * 0.08);
    p.rot('cap', 0.18, t * 4.0, 0);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.rot('xassis', 0.08, 0, 0.26);
    p.rot('cos', 0.48, 0, 0.15);
    p.rot('cap', 0.35, Math.sin(t * 2.5) * 0.15, 0);
    p.rot('bracPala', 0.18, 0, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 9);
    p.rot('xassis', 0.16, f * 0.14, f * 0.1);
    p.rot('rodaDarEsq', t * 8, 0, 0);
    p.rot('rodaDarDreta', -t * 8, 0, 0);
    p.rot('bracEsq', -1.5, 0, 0.3 + f * 0.2);
    p.rot('bracDret', -1.5, 0, -0.3 + f * 0.2);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 7.0;
    p.pos('xassis', 0, Math.abs(Math.sin(f)) * 0.045, 0);
    p.rot('bracPala', -0.85, 0, 0);
    p.rot('bracEsq', -1.65, 0, 0.3);
    p.rot('bracDret', -1.65, 0, -0.3);
  },
};

/**
 * Crea una instància Visual completa del Llauro del Tractor.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearLlauroTractor({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.llauro_tractor;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.35;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_LLAURO.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaLlauro(idx));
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
    anims: ANIMS_LLAURO,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'xassis',
    offsetPortar: [0, 0.22, -0.26],
    escalaPortar: 1.0,
  });
}

/** Allibera les plantilles en memòria cau del Llauro del Tractor. */
export function alliberarLlauroTractor() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
