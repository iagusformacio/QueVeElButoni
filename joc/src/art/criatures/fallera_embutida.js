/**
 * Model 3D procedimental i animacions de la Fallera Embutida (joc/src/art/criatures/fallera_embutida.js).
 * LA CAP FINAL del Nivell 1 (alçada 1,0 m amb el monyo i les pintes, radi 0,5 m):
 * silueta inconfusible de campana monumental ampla com un armari, amb TRES CAPES superposades
 * d'espolí de seda i brocats daurats, manteleta blanca de puntes, mànegues de fanal, tres monyos
 * amb pintes d'or i agulles, arracades enormes i un ventall gegant com a arma devastadora.
 * Personatge de ficció còmica (cap semblança amb cap persona real).
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  maTancada,
  taller,
  membre,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';

const ALCADA_CANONICA = 1.0;

/** Tres espolins de gala reials (Blau Turquesa i Or, Carmesí i Or, Verd Maragda i Or). */
const VARIANTS_FALLERA = [
  { espoliA: 0x4c4292, espoliB: 0x309bc3, or: 0xffd23f, ventall: 0xe8344a, cabell: 0x2a1a12 },
  { espoliA: 0xd0451b, espoliB: 0xe8344a, or: 0xffd23f, ventall: 0xd9a441, cabell: 0x2a1a12 },
  { espoliA: 0x3fd08a, espoliB: 0x4fc86b, or: 0xffd23f, ventall: 0xe8344a, cabell: 0x2e2a33 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.44, 0] },
  { nom: 'faldilla', pare: 'maluc', pos: [0, 0, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.02, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.255, 0.01] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.165, 0.21, 0.01], rot: [-0.25, 0.2, 0.25] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.015, -0.12, 0.015], rot: [-0.75, 0.25, 0.15] },
  { nom: 'bracDret', pare: 'cos', pos: [0.165, 0.21, 0.01], rot: [-0.42, -0.2, -0.22] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.015, -0.12, 0.015], rot: [-0.82, 0, -0.12] },
  { nom: 'ventall', pare: 'avantbracDret', pos: [0, -0.11, 0.035] },
];

const cachePlantilles = new Map();

function construirPlantillaFallera(variantIdx) {
  const pal = VARIANTS_FALLERA[variantIdx % VARIANTS_FALLERA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. TRES CAPES MONUMENTALS D'ESPOLÍ DE SEDA («ampla com un armari», diàmetre ~0,95 m, base a y = 0!)
  // L’espolí cau en plecs. Cada pany rep el dibuix complet, amb un bordó
  // que segueix la mateixa ondulació per no travessar el teixit.
  for (const [dalt, baix, alt, y, color] of [
    [0.38, 0.52, 0.20, -0.34, pal.espoliA],
    [0.27, 0.44, 0.18, -0.19, pal.espoliB],
    [0.14, 0.335, 0.17, -0.055, pal.espoliA],
  ]) {
    const plecs = (x, h, z) => {
      const angle = Math.atan2(x, z);
      const ample = 1 + 0.033 * Math.cos(angle * 12);
      return [x * ample, h, z * ample];
    };
    for (let i = 0; i < 8; i++) {
      afegir('faldilla', prepararPeca(
        new THREE.CylinderGeometry(dalt, baix, alt, 8, 1, true, i * Math.PI / 4, Math.PI / 4),
        color, CELDA_ATLES.BATA_FLORS,
        { escala: [1.02, 1, 0.96], pos: [0, y, 0], deformar: plecs, ombraBaix: 0.25 }));
    }
    afegir('faldilla', prepararPeca(new THREE.CylinderGeometry(baix - 0.011, baix + 0.005, 0.023, 64, 1, true),
      pal.or, CELDA_ATLES.METALL, { escala: [1.02, 1, 0.96], pos: [0, y - alt / 2 + 0.011, 0], deformar: plecs }));
  }
  // Davantal ajustat a la campana, amb puntes d’ivori.
  const davantal = [[0.155, 0.015], [0.366, -0.14], [0.477, -0.283], [0.531, -0.391]];
  afegir('faldilla', prepararPeca(
    new THREE.LatheGeometry(davantal.reverse().map(([r, y]) => new THREE.Vector2(r, y)), 16, -0.4, 0.8),
    0xfff4dc, CELDA_ATLES.BATA_FLORS, { pos: [0, 0, 0.012], ombraBaix: 0.13 }));

  // Vora ondulada del baix de la campana: huit puntes d'or que trenquen la
  // línia recta de l'hem. De lluny, la faldilla no acaba en un tall net: acaba
  // en «ones», que és el tret que cap altra criatura del joc té.
  for (let k = 0; k < 8; k++) {
    const angle = (k / 8) * Math.PI * 2;
    afegir('faldilla', prepararPeca(
      new THREE.OctahedronGeometry(0.046, 0),
      pal.or,
      CELDA_ATLES.METALL,
      {
        escala: [1.32, 0.76, 0.45], rot: [0, Math.PI / 2 - angle, 0],
        pos: [Math.cos(angle) * 0.506, -0.395, Math.sin(angle) * 0.476],
        ombraBaix: 0.12,
      }
    ));
  }

  // Sabatetes folrades que guaiten tot just per sota de la campana a y = 0
  for (const s of [-1, 1]) {
    afegir('faldilla', prepararPeca(
      new THREE.BoxGeometry(0.064, 0.028, 0.095),
      pal.or,
      CELDA_ATLES.METALL,
      { pos: [s * 0.095, -0.426, 0.34], ombraBaix: 0.2 }
    ));
  }

  // Cinturó d'or ben marcat: la banda horitzontal que fa llegir «campana de tres
  // pisos» a qualsevol distància (una cintura fosca no es veu de lluny).
  afegir('faldilla', prepararPeca(
    new THREE.CylinderGeometry(0.152, 0.158, 0.034, 21, 1, true),
    pal.or,
    CELDA_ATLES.METALL,
    { escala: [1.02, 1, 0.96], pos: [0, -0.012, 0], ombraBaix: 0 }
  ));

  // 2. COSSET ENTALLAT, MANTELETA DE PUNTES BLANCA I JOIA D'OR AL PIT
  const perfilCosset = [
    new THREE.Vector2(0.115, -0.01),
    new THREE.Vector2(0.108, 0.08),
    new THREE.Vector2(0.135, 0.18),
    new THREE.Vector2(0.105, 0.24),
    new THREE.Vector2(0.042, 0.255),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilCosset, 29),
    pal.espoliA,
    CELDA_ATLES.TELA,
    { escala: [1.06, 1, 0.9], ombraBaix: 0.16 }
  ));

  // Manteleta de puntes blanca creuada sobre espatles i pit + joia daurada central
  afegir('cos', prepararPeca(
    new THREE.ConeGeometry(0.165, 0.185, 26),
    0xfff4dc,
    CELDA_ATLES.TELA,
    { escala: [1.14, 1, 0.86], rot: [Math.PI, 0, 0], pos: [0, 0.175, 0.012], ombraBaix: 0.08 }
  ));
  afegir('cos', prepararPeca(
    new THREE.OctahedronGeometry(0.028, 0),
    pal.or,
    CELDA_ATLES.METALL,
    { escala: [0.9, 1.35, 0.55], pos: [0, 0.155, 0.132], ombraBaix: 0 }
  ));

  // Mànegues de fanal abullonades a les espatles
  for (const s of [-1, 1]) {
    afegir('cos', prepararPeca(
      new THREE.SphereGeometry(0.06, 22, 16),
      0xfff4dc,
      CELDA_ATLES.TELA,
      { pos: [s * 0.158, 0.205, 0.01] }
    ));
  }

  // 3. ROSTRE ALTIVA, TRES MONYOS (RODETES + MONYO ALT), PINTES D'OR (y = 1,00 m!) I ARRACADES ENORMES
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.084, 12, 8),
    0xffb060,
    CELDA_ATLES.PELL,
    { escala: [0.96, 1.06, 0.96], pos: [0, 0.085, 0.01], ombraBaix: 0.12 }
  ));
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.088, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6),
    pal.cabell,
    CELDA_ATLES.PEL,
    { rot: [-0.2, 0, 0], pos: [0, 0.095, -0.005] }
  ));

  // Els dos monyos laterals trenats («rodetes» als polsos) + agulles/rascamonyos daurats
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.CylinderGeometry(0.044, 0.044, 0.026, 16),
      pal.cabell,
      CELDA_ATLES.PEL,
      { rot: [0, 0, Math.PI / 2], pos: [s * 0.088, 0.088, 0.005] }
    ));
    afegir('cap', prepararPeca(
      new THREE.OctahedronGeometry(0.016, 0),
      pal.or,
      CELDA_ATLES.METALL,
      { pos: [s * 0.104, 0.088, 0.005], ombraBaix: 0 }
    ));
    // Arracades enormes de raïm d'or i perles!
    afegir('cap', prepararPeca(
      new THREE.OctahedronGeometry(0.026, 0),
      pal.or,
      CELDA_ATLES.METALL,
      { escala: [0.8, 1.45, 0.7], pos: [s * 0.086, 0.036, 0.016], ombraBaix: 0 }
    ));
    // Pinta lateral («rascamonyos»)
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.045, 0.042, 0.008),
      pal.or,
      CELDA_ATLES.METALL,
      { rot: [0, s * 0.45, -s * 0.3], pos: [s * 0.072, 0.155, -0.005], ombraBaix: 0 }
    ));
  }

  // Monyo gran alt i PINTA MAJOR D'OR CINCEL·LADA que corona exactament a y = 1,00 m!
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.068, 1),
    pal.cabell,
    CELDA_ATLES.PEL,
    { escala: [1.05, 0.95, 0.85], pos: [0, 0.155, -0.055] }
  ));
  afegir('cap', prepararPeca(
    new THREE.CylinderGeometry(0.088, 0.065, 0.012, 18, 1, false, 0, Math.PI),
    pal.or,
    CELDA_ATLES.METALL,
    { rot: [Math.PI / 2 - 0.1, 0, 0], pos: [0, 0.215, -0.035], ombraBaix: 0 }
  ));
  // Corona-pinta: un con de set cares en compte d'una caixa plana. De lluny és
  // el «pic» que corona la silueta i la separa de qualsevol altra criatura.
  afegir('cap', prepararPeca(
    new THREE.ConeGeometry(0.085, 0.105, 19),
    pal.or,
    CELDA_ATLES.METALL,
    { rot: [0.12, 0, 0], pos: [0, 0.245, -0.038], ombraBaix: 0 }
  ));

  // Ulls implacables, celles altives i llavis rojos.
  // V-10: escleròtica clara + iris bru + brillantet, perquè la cara es llija a zoom 8.
  for (const s of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.019, 12, 8),
      0xf7f0e4,
      CELDA_ATLES.OS,
      { escala: [1.05, 1, 0.9], pos: [s * 0.028, 0.092, 0.076], ombraBaix: 0.04 }
    ));
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0105, 12, 8),
      0x5a3a1e,
      CELDA_ATLES.PELL,
      { pos: [s * 0.028, 0.0915, 0.0875], ombraBaix: 0 }
    ));
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0034, 10, 8),
      0xffffff,
      CELDA_ATLES.LLUM_MAGICA,
      { pos: [s * 0.0315, 0.0945, 0.0935], ombraBaix: 0 }
    ));
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.028, 0.008, 0.014),
      pal.cabell,
      CELDA_ATLES.PEL,
      { rot: [0, 0, s * 0.18], pos: [s * 0.028, 0.108, 0.08] }
    ));
  }


  // 4. BRAÇOS I EL VENTALL GEGANT DE COMBAT!
  for (const [osSup, osInf, s] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    afegir(osSup, prepararPeca(
      membre(0.028, [s * 0.015, -0.12, 0.015], 'muscle'),
      0xffb060, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      membre(0.024, [0, -0.11, 0.016], 'puny'),
      0xffb060, CELDA_ATLES.PELL, { ombraBaix: 0.24 }
    ));
    afegir(osInf, prepararPeca(
      maTancada(0.024, s),
      0xffb060,
      CELDA_ATLES.PELL,
      { pos: [0, -0.11, 0.018] }
    ));
  }

  // Ventall gegant desplegat en semicercle de cara avant (varilles d'or + país roig/blau brodat!)
  // El ventall és **l'ala** de la silueta: prou gran i prou fora del cos perquè
  // de lluny la Fallera no es confonga amb un tap de campana.
  // Barnilles, plecs i rivet del ventall giren junts amb la mà.
  const girVentall = new THREE.Euler(0.66, -0.12, -1.08);
  const vestirVentall = (geom, color, celda) => {
    const peca = prepararPeca(geom, color, celda, { ombraBaix: 0.12 });
    peca.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(girVentall)).translate(0.003, -0.002, 0.003);
    afegir('ventall', peca);
  };
  for (let i = 0; i <= 12; i++) {
    const angle = 0.16 + i * (Math.PI - 0.32) / 12;
    if (i < 12) {
      const sector = new THREE.CircleGeometry(0.354, 4, angle, (Math.PI - 0.32) / 12);
      vestirVentall(sector, i % 2 ? pal.ventall : 0xffaa78, CELDA_ATLES.BATA_FLORS);
    }
    const vareta = new THREE.BoxGeometry(0.011, 0.357, 0.014);
    vareta.translate(0, 0.178, 0).rotateZ(angle - Math.PI / 2);
    vestirVentall(vareta, pal.or, CELDA_ATLES.METALL);
  }
  const rivet = new THREE.TorusGeometry(0.348, 0.009, 4, 24, Math.PI - 0.32);
  vestirVentall(rivet.rotateZ(0.16), pal.or, CELDA_ATLES.METALL);

  // El revers també es veu quan saluda.
  const revers = new THREE.CircleGeometry(0.352, 24, 0.16, Math.PI - 0.32);
  vestirVentall(revers.rotateY(Math.PI).translate(0, 0, -0.003), pal.ventall, CELDA_ATLES.BATA_FLORS);

  // Brodat de fulles d’or sobre la segona falda.
  for (let i = 0; i < Math.PI * 2; i += Math.PI / 8) {
    afegir('faldilla', prepararPeca(new THREE.OctahedronGeometry(0.027), pal.or, CELDA_ATLES.METALL,
      { pos: [Math.sin(i) * 0.39, -0.222, Math.cos(i) * 0.37], ombraBaix: 0.13, escala: [1, 1.8, 1] }));
  }

  const { relleu, traç } = taller(afegir);
  relleu('cap', [0, 0.074, 0.091], [0.011, 0.016, 0.012], 0xe48952);
  traç('cap', [[-0.022, 0.049, 0.081], [0, 0.055, 0.089], [0.021, 0.047, 0.081]],
    [0.001, 0.007, 0.001], 0xb22539);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const radi = 0.016 + i * 0.011;
      afegir('cap', prepararPeca(new THREE.TorusGeometry(radi, 0.005, 4, 12),
        i === 1 ? pal.or : 0x633827, CELDA_ATLES.METALL,
        { rot: [0, Math.PI / 2, 0], pos: [s * 0.102, 0.088, 0.005] }));
    }
    traç('cos', [[s * 0.105, 0.23, 0.035], [s * 0.072, 0.183, 0.109], [0, 0.144, 0.13]],
      [0.009, 0.007, 0.009], pal.or, CELDA_ATLES.METALL);
  }
  relleu('cos', [0, 0.143, 0.137], [0.018, 0.026, 0.008], 0xc3223e);

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.16, 1, 1.16);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_FALLERA = {
  // S'abaneja altiva i impàvida amb el ventall gegant!
  [ANIM.REPOS](t, p) {
    const aban = Math.sin(t * 4.8);
    p.pos('maluc', 0, Math.sin(t * 1.8) * 0.006, 0);
    p.rot('cos', -0.04, Math.sin(t * 1.1) * 0.06, 0);
    p.rot('faldilla', 0, -Math.sin(t * 1.1) * 0.04, 0);
    p.rot('cap', -0.05, Math.sin(t * 1.3) * 0.1, 0);
    p.rot('ventall', aban * 0.35, aban * 0.2, 0);
  },

  // Avança a passets menuts i ràpids fent *fru-fru* amb les tres capes d'espolí!
  [ANIM.CAMINAR](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    p.pos('maluc', s * 0.014, Math.abs(Math.cos(f)) * 0.014, 0);
    p.rot('faldilla', Math.cos(f) * 0.03, s * 0.14, -s * 0.055);
    p.rot('cos', -0.04, -s * 0.08, s * 0.03);
    p.rot('cap', -0.06, s * 0.05, 0);
    p.rot('ventall', Math.sin(t * 6) * 0.3, 0, 0);
  },

  [ANIM.CORRER](t, p) {
    ANIMS_FALLERA[ANIM.CAMINAR](t * 1.5, p);
  },

  // Ventallada: escombrada violenta en con amb el ventall gegant!
  [ANIM.ATACAR](t, p) {
    const cicle = (t * 1.35) % 1;
    const prep = cicle < 0.38 ? Math.sin((cicle / 0.38) * (Math.PI / 2)) : 0;
    const colp = cicle >= 0.38 ? Math.sin(((cicle - 0.38) / 0.62) * Math.PI) : 0;
    p.pos('maluc', 0, 0, colp * 0.06);
    p.rot('cos', -0.1 * prep + 0.18 * colp, 0.42 * prep - 0.58 * colp, 0);
    p.rot('faldilla', 0, -0.25 * prep + 0.35 * colp, 0);
    p.rot('bracDret', -1.25 * prep - 0.55 * colp, -0.45 * prep + 0.75 * colp, -0.3 * prep + 0.45 * colp);
    p.escala('ventall', 1 + colp * 0.35);
  },

  // Mascletà / Ventallada suprema: gir reial de 360 graus d'espolí i ventall en alt!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.0) % 1;
    const ona = Math.sin(cicle * Math.PI);
    p.pos('maluc', 0, ona * 0.04, 0);
    p.rot('maluc', 0, cicle * Math.PI * 2, 0);
    p.escala('faldilla', 1 + ona * 0.14, 1, 1 + ona * 0.14);
    p.rot('bracDret', -2.05 * ona, 0, -0.25);
    p.rot('bracEsq', -1.85 * ona, 0, 0.25);
    p.escala('ventall', 1.35);
  },

  // Immune a la por, però per contracte/visor té animació digna de retirada indignada!
  [ANIM.FUGIR](t, p) {
    ANIMS_FALLERA[ANIM.CAMINAR](t * 1.6, p);
    p.rot('bracDret', -1.2, 0, -0.2);
  },

  [ANIM.PLORAR](t, p) {
    const sg = Math.abs(Math.sin(t * 5.5));
    p.rot('cos', 0.18 + sg * 0.06, 0, 0);
    p.rot('cap', 0.24 + sg * 0.08, Math.sin(t * 7) * 0.12, 0);
    p.rot('bracDret', -1.35, 0.35, 0);
  },

  [ANIM.FERIT](t, p) {
    const x = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.04 * x);
    p.rot('cos', -0.22 * x, 0, 0);
    p.rot('faldilla', 0.14 * x, 0, 0);
  },

  [ANIM.ATORDIT](t, p) {
    p.rot('cos', Math.sin(t * 4) * 0.12, 0, Math.cos(t * 4) * 0.12);
    p.rot('faldilla', 0, 0, -Math.cos(t * 4) * 0.08);
    p.rot('cap', 0.12, Math.sin(t * 5) * 0.2, 0);
  },

  // Quan cau derrotada s'esfondra dins de la campana d'espolí com un merengue!
  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.1, 0);
    p.escala('faldilla', 1.15, 0.78, 1.15);
    p.rot('cos', 0.38, Math.sin(t * 2.5) * 0.1, 0.15);
    p.rot('cap', 0.3, Math.sin(t * 3) * 0.18, 0);
  },

  [ANIM.PENJAT](t, p) {
    const f = Math.sin(t * 8.0);
    p.rot('maluc', 0.08, f * 0.12, f * 0.08);
    p.rot('faldilla', 0, -f * 0.18, -f * 0.1);
    p.rot('bracDret', -1.5, 0, -0.25 + f * 0.15);
    p.rot('bracEsq', -1.5, 0, 0.25 + f * 0.15);
  },

  [ANIM.CELEBRAR](t, p) {
    ANIMS_FALLERA[ANIM.ESPECIAL](t * 0.85, p);
  },
};

/**
 * Crea una instància Visual completa de la Fallera Embutida.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearFalleraEmbutida({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.herois?.fallera_embutida;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.5;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_FALLERA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaFallera(idx));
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
    anims: ANIMS_FALLERA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.14, -0.22],
    escalaPortar: 1.1,
  });
}

/** Allibera les plantilles en memòria cau de la Fallera Embutida. */
export function alliberarFalleraEmbutida() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
