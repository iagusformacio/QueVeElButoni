/**
 * Model 3D procedural i animacions del Butoni («l'obrer del cau»).
 * Silueta de pera peluda amb banyes corbes, orelles caigudes, ulls grocs emissius,
 * dentetes, braços llargs fins a terra, espardenyes de careta, pic xicotet i cueta amb borla.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialCriatura } from '../materials.js';
import {
  prepararPeca,
  tubCorbat,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from '../esquelet.js';
import { crearAnimEspantar } from './espant.js';
const ALCADA_CANONICA = 0.35;

/** Tres variants cromàtiques naturals de pèl i panxa per a donar varietat a la colla d'obrers. */
const VARIANTS_BUTONI = [
  { pel: 0x8c512e, pelFosc: 0x5a3e2b, panxa: 0xe3aa64, orella: 0xc36a4c, veta: 0x2a1a12 },
  { pel: 0x7a5437, pelFosc: 0x5f432e, panxa: 0xe7b578, orella: 0xb95d4b, veta: 0x2a1a12 },
  { pel: 0x835a3b, pelFosc: 0x66472f, panxa: 0xf3bd7b, orella: 0xd38158, veta: 0x2a1a12 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.088, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.004, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.122, 0.01] },
  { nom: 'orellaEsq', pare: 'cap', pos: [-0.066, 0.05, 0.004] },
  { nom: 'orellaDreta', pare: 'cap', pos: [0.066, 0.05, 0.004] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.072, 0.098, 0.008], rot: [0.06, 0, 0.16] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.012, -0.050, 0.008], rot: [-0.2, 0, -0.08] },
  { nom: 'bracDret', pare: 'cos', pos: [0.072, 0.098, 0.008], rot: [-0.14, 0, -0.16] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.012, -0.050, 0.008], rot: [-0.30, 0, 0.08] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.048, -0.016, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.048, -0.016, 0] },
  { nom: 'cua', pare: 'maluc', pos: [0, -0.006, -0.074] },
];

const cachePlantilles = new Map();
let materialButoni = null;

/** Material compartit del Butoni: mateix atles, però amb els ulls i les brases més vius (R11.2.3). */
function obtenirMaterialButoni() {
  if (materialButoni) return materialButoni;
  materialButoni = obtenirMaterialCriatura({ suau: true }).clone();
  materialButoni.name = 'material_butoni_r11';
  materialButoni.emissiveIntensity = 1.35;
  return materialButoni;
}

function construirPlantillaButoni(idxVariant) {
  const pal = VARIANTS_BUTONI[idxVariant];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. COS EN FORMA DE PERA PELUDA (LatheGeometry suau + deformació de panxeta, estil DK2 remasteritzat)
  const perfilPera = [
    new THREE.Vector2(0.001, -0.022),
    new THREE.Vector2(0.068, -0.014),
    new THREE.Vector2(0.079, 0.016),
    new THREE.Vector2(0.081, 0.048),
    new THREE.Vector2(0.072, 0.086),
    new THREE.Vector2(0.062, 0.116),
    new THREE.Vector2(0.036, 0.132),
    new THREE.Vector2(0.001, 0.136),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(perfilPera, 24),
    pal.pel,
    CELDA_ATLES.PEL,
    {
      ombraBaix: 0.22,
      deformar: (x, y, z) => {
        const panxaZ = z > 0 ? z * 1.12 + (1 - Math.abs(y - 0.035) * 7) * 0.008 : z * 0.96;
        return [x * 1.04, y, panxaZ];
      },
    }
  ));

  // Panxa clara rodanxona ben visible al davant
  afegir('cos', prepararPeca(
    new THREE.SphereGeometry(0.059, 16, 11),
    pal.panxa,
    CELDA_ATLES.PEL,
    { escala: [1, 1.22, 0.48], pos: [0, 0.047, 0.075], modeUV: 'planarZ', ombraBaix: 0.22 }
  ));

  // Tres flocs de pèl eriçat a l'esquena per a reforçar la silueta peluda
  for (let i = 0; i < 3; i++) {
    afegir('cos', prepararPeca(
      new THREE.ConeGeometry(0.018, 0.038, 14),
      pal.pelFosc,
      CELDA_ATLES.PEL,
      { rot: [-1.15 - i * 0.12, 0, 0], pos: [0, 0.098 - i * 0.028, -0.072 - i * 0.006] }
    ));
  }

  // 2. CAP GRAN, EXPRESSIU I ESCULPIT AMB CORBES SUAUS
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.067, 19, 14),
    pal.pel,
    CELDA_ATLES.PEL,
    { escala: [1.16, 0.92, 1.02], pos: [0, 0.046, 0.004], ombraBaix: 0.16 }
  ));

  // Serrell asimètric, pentinat des de les banyes cap al front.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.013;
    const alt = 0.115 - Math.abs(i) * 0.005;
    const metxa = tubCorbat([[x, alt - 0.023, 0.008], [x, alt - 0.011, 0.036],
      [x + 0.012, alt - 0.024 + (i % 2) * 0.005, 0.062]], [0.009, 0.014, 0.0007], 5, 5);
    afegir('cap', prepararPeca(metxa, i % 2 ? pal.pel : 0xb37237, CELDA_ATLES.PEL));
  }

  // Morret clar i nasset xato
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.038, 13, 9),
    pal.panxa,
    CELDA_ATLES.PELL,
    { escala: [1.28, 0.65, 0.65], pos: [0, 0.022, 0.057], ombraBaix: 0.15 }
  ));
  afegir('cap', prepararPeca(
    new THREE.IcosahedronGeometry(0.013, 1),
    0x2a1a12,
    CELDA_ATLES.PELL,
    { escala: [1.25, 0.85, 0.9], pos: [0, 0.034, 0.085] }
  ));

  // Boca ampla riallera amb dues dentetes blanques eixint cap amunt
  const somriure = tubCorbat([[-0.044, 0.022, 0.074], [-0.025, 0.012, 0.084],
    [0, 0.009, 0.086], [0.024, 0.013, 0.084], [0.044, 0.026, 0.074]],
    [0.002, 0.007, 0.008, 0.007, 0.002], 12, 6);
  afegir('cap', prepararPeca(somriure, 0x250e18, CELDA_ATLES.PELL));
  for (const signe of [-1, 1]) {
    afegir('cap', prepararPeca(new THREE.ConeGeometry(0.006, 0.015, 8),
      0xfff4dc, CELDA_ATLES.OS, { rot: [0, 0, Math.PI + signe * 0.14],
        pos: [signe * 0.026, 0.012, 0.09], ombraBaix: 0.04 }));
    const orbita = new THREE.SphereGeometry(0.029, 12, 8);
    afegir('cap', prepararPeca(orbita, 0x46251d, CELDA_ATLES.PEL,
      { escala: [1, 1.07, 0.59], pos: [signe * 0.032, 0.054, 0.057] }));
  }

  // ULLS GROCS ENORMES QUE BRILLEN + celles peludes amb expressió de malifeta
  for (const signe of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.021, 16, 11),
      0xffffff,
      CELDA_ATLES.ULL_GROC,
      {
        escala: [1.22, 1.3, 0.72],
        rot: [0, signe * 0.16, 0],
        pos: [signe * 0.032, 0.054, 0.066],
        modeUV: 'planarZ',
        margeUV: 0.5 / 64,
        ombraBaix: 0,
      }
    ));
    const cella = tubCorbat([[signe * 0.009, 0.079, 0.069],
      [signe * 0.031, 0.085, 0.067], [signe * 0.062, 0.071, 0.054]],
      [0.004, 0.008, 0.002], 7, 5);
    afegir('cap', prepararPeca(cella, pal.pelFosc, CELDA_ATLES.PEL));
  }

  // DUES BANYETES CORBES DE COLOR OS (coronades fins a l'alçada exacta 0,35)
  for (const signe of [-1, 1]) {
    const banya = tubCorbat(
      [
        [signe * 0.034, 0.084, 0.004],
        [signe * 0.06, 0.104, 0.008],
        [signe * 0.066, 0.122, 0.016],
        [signe * 0.052, 0.136, 0.024],
      ],
      (t) => 0.019 * (1 - t * 0.94),
      9,
      8
    );
    afegir('cap', prepararPeca(banya, 0xede3d1, CELDA_ATLES.OS, { ombraBaix: 0.2 }));
  }

  // 3. ORELLES AMPLES I CAIGUDES, COM LES DE LA FITXA APROVADA (R11.1)
  //
  // La fitxa `1JKSn7fY…` les té amples, eixint del costat alt del cap i caient
  // cap avall amb l'interior rogenc. Ací NO hi ha cap punxa: el con de la versió
  // R10.2.4 és exactament el que Claude va prohibir («no té orelles punxegudes»).
  // Cada orella és una fulla de volum suau (esfera aixafada) girada cap a fora
  // i cap avall, més una segona fulla interior més rossa i un poc per davant.
  // Fer-les amb làmina plana les deixava negres de perfil: així reben llum.
  for (const [nomOs, signe] of [['orellaEsq', -1], ['orellaDreta', 1]]) {
    const gir = [0, signe * 0.22, signe * -0.78];
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.052, 14, 9),
      pal.pel,
      CELDA_ATLES.PEL,
      {
        escala: [1.02, 0.38, 0.64],
        rot: gir,
        pos: [signe * 0.027, -0.019, 0.004],
        ombraBaix: 0.12,
      }
    ));
    // Interior: més rogenc, més menut i un poc per davant, perquè es lligga l'orella.
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.040, 12, 9),
      pal.orella,
      CELDA_ATLES.PELL,
      {
        escala: [1.04, 0.32, 0.48],
        rot: gir,
        pos: [signe * 0.029, -0.022, 0.027],
        ombraBaix: 0.05,
      }
    ));
    // Arrel rodona: tapa el forat entre orella i cap sense fer cantó.
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.025, 10, 7),
      pal.pel,
      CELDA_ATLES.PEL,
      { escala: [1.1, 0.95, 1.0], pos: [signe * 0.004, 0.002, 0.002] }
    ));
  }

  // 4. BRAÇOS LLARGS FINS A TERRA + PIC XICOTET A LA MÀ DRETA
  for (const [osSup, osInf, signe] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    // Espatla arrodonida peluda perquè no faça cantó quadrat
    afegir(osSup, prepararPeca(
      new THREE.IcosahedronGeometry(0.024, 1),
      pal.pel,
      CELDA_ATLES.PEL,
      { escala: [1.05, 0.95, 1.05], pos: [signe * 0.004, -0.004, 0] }
    ));
    afegir(osSup, prepararPeca(
      new THREE.CylinderGeometry(0.021, 0.024, 0.064, 12),
      pal.pel,
      CELDA_ATLES.PEL,
      { pos: [signe * 0.014, -0.027, 0.004], soroll: 0.0025, llavor: 61 }
    ));
    afegir(osInf, prepararPeca(
      new THREE.CylinderGeometry(0.019, 0.022, 0.0572, 16),
      pal.pel,
      CELDA_ATLES.PEL,
      { pos: [0, -0.024, 0.004], soroll: 0.0025, llavor: 67 }
    ));
    // Urpa / grapa peluda grossa quasi arran de terra
    afegir(osInf, prepararPeca(
      new THREE.IcosahedronGeometry(0.025, 1),
      pal.pelFosc,
      CELDA_ATLES.PELL,
      { escala: [1.06, 0.84, 1.18], pos: [0, -0.052, 0.012] }
    ));
  }

  // Pic xicotet d'obrer empunyat a la mà dreta (mànec de fusta + ferro corbat a la punta)
  afegir('avantbracDret', prepararPeca(
    new THREE.CylinderGeometry(0.0068, 0.0082, 0.124, 16),
    0xe3aa64,
    CELDA_ATLES.FUSTA,
    { rot: [1.24, 0, 0], pos: [0, -0.062, 0.040] }
  ));
  const ferroPic = tubCorbat(
    [
      [0, -0.112, 0.086],
      [0, -0.066, 0.104],
      [0, -0.020, 0.092],
    ],
    (t) => 0.0125 * (1 - Math.abs(t - 0.5) * 1.45) + 0.0026,
    4,
    4
  );
  afegir('avantbracDret', prepararPeca(
    ferroPic,
    0x8d8478,
    CELDA_ATLES.METALL,
    { ombraBaix: 0.1 }
  ));

  // 5. CAMES CURTES I ESPARDENYES DE CARETA (origen exacte a y = 0)
  for (const [nomOs, signe] of [['camaEsq', -1], ['camaDreta', 1]]) {
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.026, 0.022, 0.054, 16),
      pal.pel,
      CELDA_ATLES.PEL,
      { pos: [0, -0.028, 0] }
    ));
    // Sola d'espart trenat recolzada exactament a y = -0.072 (món y = 0.000)
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.031, 0.032, 0.016, 16),
      0xb9ad98,
      CELDA_ATLES.ESPART,
      { escala: [0.92, 1, 1.48], pos: [signe * 0.002, -0.064, 0.018], ombraBaix: 0.15 }
    ));
    // Careta blanca de tela a la puntera
    afegir(nomOs, prepararPeca(
      new THREE.SphereGeometry(0.029, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.55),
      0xede3d1,
      CELDA_ATLES.TELA,
      { escala: [0.92, 0.78, 1.22], pos: [signe * 0.002, -0.058, 0.028], ombraBaix: 0.08 }
    ));
    // Talonera i vetes lligades al turmell
    afegir(nomOs, prepararPeca(
      new THREE.CylinderGeometry(0.025, 0.026, 0.018, 16),
      pal.veta,
      CELDA_ATLES.TELA,
      { pos: [0, -0.044, -0.002] }
    ));
  }

  // 6. La fitxa aprovada no té cua: no es dibuixa cap peça (l’os es conserva).

  // El pèl dibuixa la galta i continua sobre el pit i els braços.
  for (const costat of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const x = costat * (0.058 - i * 0.004);
      const y = 0.05 - i * 0.014;
      const floc = tubCorbat([[x, y, 0.034], [x * 1.18, y - 0.008, 0.045],
        [x * 1.3, y - 0.024, 0.051]], [0.013, 0.012, 0.001], 4, 5);
      afegir('cap', prepararPeca(floc, i % 2 ? pal.pel : 0xb37442, CELDA_ATLES.PEL));
    }
    for (let i = 0; i < 5; i++) {
      const x = costat * (0.048 - i * 0.008);
      const y = 0.112 - i * 0.006;
      const floc = tubCorbat([[x, y, 0.05], [x, y - 0.009, 0.086 + i * 0.004],
        [x * 1.28, y - 0.036, 0.092 + i * 0.004]], [0.012, 0.014, 0.001], 4, 5);
      afegir('cos', prepararPeca(floc, i % 2 ? pal.panxa : 0xcc8546, CELDA_ATLES.PEL));
    }
    for (let i = -1; i <= 1; i++) {
      afegir(costat < 0 ? 'avantbracEsq' : 'avantbracDret',
        prepararPeca(new THREE.SphereGeometry(0.008, 7, 5), 0xaa693b, CELDA_ATLES.PELL,
          { escala: [1, 1.75, 1], pos: [i * 0.013, -0.063, 0.031] }));
    }
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.105, 1, 1.105);
  }
  const plantilla = compilarPlantillaRigida(ESPEC_OSSOS, peces);
  // Desplaçament relatiu de l’iris cap al centre de la parpella.
  // El guarda la plantilla i cada individu només anima un pes.
  const g = plantilla.geometria;
  const { position: pos, uv } = g.attributes;
  const tancar = new THREE.BufferAttribute(new Float32Array(pos.count * 3), 3);
  const centre = ESPEC_OSSOS.filter(os => ['maluc', 'cos', 'cap'].includes(os.nom))
    .reduce((y, os) => y + os.pos[1], 0.054);
  for (let i = 0; i < pos.count; i++) {
    if (uv.getX(i) < 0.25 && uv.getY(i) > 0.25 && uv.getY(i) < 0.5) {
      tancar.setXYZ(i, 0, (centre - pos.getY(i)) * 0.99, -0.009);
    }
  }
  tancar.name = 'parpelleig';
  g.morphAttributes.position = [tancar];
  g.morphTargetsRelative = true;
  return plantilla;
}

/* ── utilitats dels clips d'una tirada (acte 2) ────────────────────────── */

/** Suavitza 0..1 (smoothstep): eixida i arribada sense xafades. */
const suau = (x) => { const c = Math.max(0, Math.min(1, x)); return c * c * (3 - 2 * c); };

/** Tros de temps clavat dins d'una finestra [a,b] → 0..1. */
const tram = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : Math.max(0, Math.min(1, (t - a) / (b - a))));

/** Durades (s) dels quatre clips d'una tirada de l'acte 2. */
export const DURACIO_ACTE2 = Object.freeze({ desperta: 2.0, estira: 2.4, bada: 1.8, somriu: 1.6 });

/** Orde del despertar del Butoni a la cinemàtica (IAGUS encadena estos noms). */
export const SEQ_ACTE2 = Object.freeze(['desperta', 'estira', 'bada', 'somriu']);

const ANIMS_BUTONI = {
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 3.2);
    const curios = Math.sin(t * 1.5);
    p.pos('maluc', 0, Math.abs(resp) * 0.006, 0);
    p.rot('cos', 0.04 + resp * 0.03, curios * 0.08, 0);
    p.rot('cap', -0.17 + Math.sin(t * 2.4) * 0.06, curios * 0.18, Math.sin(t * 1.9) * 0.07);
    // Para l’orella un instant i la deixa tornar a caure amb retard.
    const alerta = Math.pow(Math.max(0, Math.cos(t * 1.51)), 18);
    p.rot('orellaEsq', 0, alerta * 0.18, Math.sin(t * 3.2 - 0.6) * 0.08 - alerta * 0.48);
    p.rot('orellaDreta', 0, -alerta * 0.12, -Math.sin(t * 3.2 - 0.9) * 0.08 + alerta * 0.26);
    p.rot('bracEsq', Math.sin(t * 2.5) * 0.08, 0, 0.06);
    p.rot('bracDret', -0.08 + Math.sin(t * 2.5 + 1) * 0.08, 0, -0.06);
    p.rot('cua', Math.sin(t * 4.2) * 0.1, Math.cos(t * 3.6) * 0.28, 0);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 11;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.034, 0);
    p.rot('maluc', 0.1, s * 0.12, s * 0.06);
    p.rot('cos', 0.14 - bot * 0.06, -s * 0.1, 0);
    p.rot('cap', -0.1 + bot * 0.08, s * 0.12, -s * 0.06);
    p.rot('orellaEsq', 0, 0, -bot * 0.25);
    p.rot('orellaDreta', 0, 0, bot * 0.25);
    p.rot('camaEsq', s * 0.68, 0, 0);
    p.rot('camaDreta', -s * 0.68, 0, 0);
    p.rot('bracEsq', -s * 0.62, 0, 0.14);
    p.rot('avantbracEsq', -0.25 - Math.max(0, s) * 0.25, 0, 0);
    p.rot('bracDret', s * 0.55 - 0.15, 0, -0.14);
    p.rot('avantbracDret', -0.35, 0, 0);
    p.rot('cua', 0.12 + bot * 0.18, Math.cos(f) * 0.35, 0);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 16;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.048, 0);
    p.rot('cos', 0.28, -s * 0.16, s * 0.08);
    p.rot('cap', -0.18, s * 0.14, 0);
    p.rot('orellaEsq', -0.2, 0, -bot * 0.36);
    p.rot('orellaDreta', -0.2, 0, bot * 0.36);
    p.rot('camaEsq', s * 0.92, 0, 0);
    p.rot('camaDreta', -s * 0.92, 0, 0);
    p.rot('bracEsq', -s * 0.85, 0, 0.22);
    p.rot('bracDret', s * 0.85 - 0.2, 0, -0.22);
    p.rot('cua', -0.25, Math.cos(f) * 0.45, 0);
  },

  [ANIM.FUGIR](t, p) {
    const f = t * 17;
    const s = Math.sin(f);
    p.pos('arrel', 0, Math.abs(s) * 0.05, 0);
    p.rot('cos', 0.22, s * 0.18, s * 0.1);
    p.rot('cap', -0.15, Math.sin(t * 22) * 0.28, 0);
    p.rot('bracEsq', -2.35 + Math.sin(f * 1.3) * 0.3, 0, 0.3);
    p.rot('bracDret', -2.35 - Math.sin(f * 1.3) * 0.3, 0, -0.3);
    p.rot('camaEsq', s * 0.95, 0, 0);
    p.rot('camaDreta', -s * 0.95, 0, 0);
    p.rot('orellaEsq', 0, 0, -0.35);
    p.rot('orellaDreta', 0, 0, 0.35);
    p.rot('cua', -0.4, s * 0.4, 0);
  },

  [ANIM.CAVAR](t, p) {
    const cicle = (t * 3.4) % 1;
    // Pujada carregant el colp (0..0.62) i picada seca cap avall (0.62..1)
    const colp = cicle < 0.62
      ? -Math.sin((cicle / 0.62) * Math.PI * 0.5)
      : Math.sin(((cicle - 0.62) / 0.38) * Math.PI);
    p.pos('maluc', 0, colp < 0 ? -colp * 0.016 : -colp * 0.018, 0);
    p.rot('cos', colp * 0.42 + 0.12, colp * -0.12, 0);
    p.rot('cap', -colp * 0.22, 0, 0);
    p.rot('bracDret', -1.05 + colp * 1.55, -0.15, -0.08);
    p.rot('avantbracDret', -0.45 + Math.max(0, colp) * 0.55, 0, 0);
    p.rot('bracEsq', -0.35 + colp * 0.45, 0.15, 0.18);
    p.rot('camaEsq', -0.18, 0, 0);
    p.rot('camaDreta', 0.22, 0, 0);
    p.rot('orellaEsq', 0, 0, -Math.max(0, colp) * 0.35);
    p.rot('orellaDreta', 0, 0, Math.max(0, colp) * 0.35);
    p.rot('cua', -colp * 0.3, Math.sin(t * 9) * 0.2, 0);
  },

  [ANIM.PORTAR](t, p) {
    const f = t * 9.5;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.022, 0);
    p.rot('cos', 0.36 + bot * 0.05, s * 0.08, s * 0.08);
    p.rot('cap', -0.28, s * 0.08, 0);
    p.rot('bracEsq', -1.25, 0.35, 0.45);
    p.rot('avantbracEsq', -0.85, 0, 0);
    p.rot('bracDret', s * 0.4 - 0.2, 0, -0.15);
    p.rot('camaEsq', s * 0.58, 0, 0);
    p.rot('camaDreta', -s * 0.58, 0, 0);
    p.rot('cua', -0.2, s * 0.25, 0);
  },

  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: null, cua: 'cua', orelles: true, inflat: 0.15, salt: 0.045 }),

  [ANIM.TREBALLAR](t, p) {
    const martell = Math.sin(t * 16);
    p.rot('cos', 0.22 + martell * 0.1, Math.sin(t * 5) * 0.1, 0);
    p.rot('cap', 0.15, Math.sin(t * 5) * 0.12, 0);
    p.rot('bracDret', -0.75 + martell * 0.65, -0.18, 0);
    p.rot('bracEsq', -0.65 - martell * 0.55, 0.18, 0);
    p.rot('cua', 0.1, Math.sin(t * 10) * 0.3, 0);
  },

  [ANIM.FERIT](t, p) {
    const sacseig = Math.exp(-t * 3.5);
    const trem = Math.sin(t * 28) * sacseig;
    p.pos('arrel', 0, sacseig * 0.02, -sacseig * 0.035);
    p.rot('cos', -0.32 * sacseig, trem * 0.25, trem * 0.12);
    p.rot('cap', -0.25 * sacseig, trem * 0.45, 0);
    p.rot('bracEsq', -0.9 * sacseig, 0, 0.55);
    p.rot('bracDret', -0.9 * sacseig, 0, -0.55);
    p.rot('orellaEsq', 0, 0, 0.35);
    p.rot('orellaDreta', 0, 0, -0.35);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.052, 0);
    p.rot('maluc', -1.38, 0, Math.sin(t * 2.2) * 0.08);
    p.rot('cap', 0.35, Math.sin(t * 3.2) * 0.32, Math.cos(t * 3.2) * 0.22);
    p.rot('bracEsq', -0.4, 0, 1.05);
    p.rot('bracDret', -0.4, 0, -1.05);
    p.rot('camaEsq', 0.35, 0, -0.25);
    p.rot('camaDreta', 0.2 + Math.sin(t * 5) * 0.12, 0, 0.25);
    p.rot('cua', -0.4, Math.sin(t * 2) * 0.15, 0);
  },

  [ANIM.DORMIR](t, p) {
    const son = Math.sin(t * 1.8);
    p.pos('maluc', 0, -0.046, 0);
    p.rot('maluc', 0.95, 0, 0.35);
    p.rot('cos', 0.25 + son * 0.05, 0, 0);
    p.rot('cap', 0.32 + son * 0.06, 0.25, 0);
    p.rot('bracEsq', -0.75, 0.3, 0.2);
    p.rot('bracDret', -0.65, -0.3, -0.2);
    p.rot('camaEsq', -0.7, 0, 0);
    p.rot('camaDreta', -0.65, 0, 0);
  },

  [ANIM.MENJAR](t, p) {
    const mos = Math.abs(Math.sin(t * 10));
    p.rot('cos', 0.2 + mos * 0.08, 0, 0);
    p.rot('cap', 0.25 - mos * 0.18, Math.sin(t * 4) * 0.08, 0);
    p.rot('bracEsq', -1.15, 0.42, 0.15);
    p.rot('avantbracEsq', -0.95 + mos * 0.25, 0, 0);
    p.rot('bracDret', -0.95, -0.35, -0.15);
    p.rot('cua', 0.2, Math.sin(t * 9) * 0.38, 0);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 8.5;
    const bot = Math.max(0, Math.sin(f));
    p.pos('arrel', 0, bot * 0.075, 0);
    p.rot('maluc', 0, Math.sin(f * 0.5) * 0.32, Math.cos(f) * 0.1);
    p.rot('cos', -0.12 * bot, 0, 0);
    p.rot('cap', -0.22 * bot, Math.sin(f * 0.5) * 0.2, 0);
    p.rot('bracEsq', -2.55 + Math.sin(f * 2) * 0.22, 0, 0.28);
    p.rot('bracDret', -2.55 - Math.sin(f * 2) * 0.22, 0, -0.28);
    p.rot('camaEsq', -bot * 0.55, 0, -0.12);
    p.rot('camaDreta', bot * 0.35 - 0.2, 0, 0.12);
    p.rot('orellaEsq', 0, 0, -bot * 0.35);
    p.rot('orellaDreta', 0, 0, bot * 0.35);
    p.rot('cua', 0.3, Math.sin(f * 2) * 0.5, 0);
  },

  [ANIM.PENJAT](t, p) {
    const pataleig = Math.sin(t * 19);
    const retorc = Math.sin(t * 7.5);
    p.pos('maluc', 0, 0.025, 0);
    p.rot('maluc', 0.18, retorc * 0.35, retorc * 0.18);
    p.rot('cos', -0.12, 0, -retorc * 0.15);
    p.rot('cap', -0.45, -retorc * 0.25, Math.sin(t * 11) * 0.15);
    p.rot('bracEsq', -1.85 + pataleig * 0.45, 0, 0.45);
    p.rot('bracDret', -1.85 - pataleig * 0.45, 0, -0.45);
    p.rot('camaEsq', pataleig * 0.85 - 0.2, 0, -0.12);
    p.rot('camaDreta', -pataleig * 0.85 - 0.2, 0, 0.12);
    p.rot('orellaEsq', 0, 0, 0.28 + pataleig * 0.15);
    p.rot('orellaDreta', 0, 0, -0.28 - pataleig * 0.15);
    p.rot('cua', -0.35, pataleig * 0.5, 0);
  },

  /* ─────────────────────── ACTE 2 DE LA INTRODUCCIÓ ───────────────────────
   * Quatre clips d'una tirada (es queden en la pose final) per a la cinemàtica
   * `motor/cinematica.js` d'IAGUS: el Butoni desperta a les fosques, s'estira,
   * bada i somriu a càmera. El controlador ja els coneix: `entitat.anim = 'estira'`.
   * Durades a DURACIO_ACTE2 i l'orde a SEQ_ACTE2.
   */

  /** Desperta: mig adormit, alça el cap, mou les orelles i es frega la cara. */
  desperta(t, p) {
    const D = 2.0;
    const k = suau(tram(t, 0.0, D));
    const desvetllat = suau(tram(t, 0.55, 1.35));
    const frega = Math.sin(tram(t, 1.15, 1.95) * Math.PI);
    const alè = Math.sin(t * 3.0);

    p.pos('maluc', 0, -0.012 * (1 - k) + alè * 0.0018, 0);
    p.rot('maluc', 0.16 * (1 - k), 0, 0);
    p.rot('cos', 0.30 * (1 - k) - 0.05 * k, Math.sin(t * 1.7) * 0.04 * k, 0);
    // El cap puja de mica en mica i gira cap a la llum.
    p.rot('cap', 0.55 * (1 - k) - 0.10 * desvetllat + alè * 0.012 * (1 - k),
      -0.22 * desvetllat + Math.sin(t * 2.2) * 0.06, 0.10 * Math.sin(t * 1.9) * k);
    // Orelles: adormides caigudes → de colp estirades.
    p.rot('orellaEsq', 0, 0, -0.55 * (1 - k) + 0.10 * Math.sin(t * 9.0) * desvetllat);
    p.rot('orellaDreta', 0, 0, 0.55 * (1 - k) - 0.10 * Math.sin(t * 9.0) * desvetllat);
    // Es frega els ulls amb les dos mans.
    p.rot('bracEsq', -0.30 - frega * 1.62, 0.10, 0.20 + frega * 0.24);
    p.rot('avantbracEsq', -0.30 - frega * 1.05, -0.15, 0);
    p.rot('bracDret', -0.30 - frega * 1.58, -0.10, -0.20 - frega * 0.24);
    p.rot('avantbracDret', -0.35 - frega * 1.02, 0.15, 0);
    p.rot('camaEsq', 0.30 * (1 - k), 0, 0);
    p.rot('camaDreta', 0.26 * (1 - k), 0, 0);
    p.rot('cua', -0.20 + 0.28 * k + Math.sin(t * 5.0) * 0.10 * k, 0.12 * Math.sin(t * 2.6), 0);
  },

  /** Estira: s'alça de poques, arqueja l'esquena i estira els braços ben amunt. */
  estira(t, p) {
    const D = 2.4;
    const puja = suau(tram(t, 0.0, 0.75));
    const estir = suau(tram(t, 0.55, 1.45)) * (1 - suau(tram(t, 1.95, D)) * 0.55);
    const repòs = suau(tram(t, 1.95, D));
    const tremolor = Math.sin(t * 15) * 0.02 * estir;

    p.pos('arrel', 0, 0.018 * puja - 0.006 * repòs, 0);
    p.rot('maluc', -0.10 * estir, 0, 0);
    p.rot('cos', -0.24 * estir + 0.06 * repòs, Math.sin(t * 1.3) * 0.05, tremolor);
    p.rot('cap', -0.42 * estir + 0.10 * repòs, 0.10 * Math.sin(t * 1.1), tremolor * 0.6);
    p.rot('orellaEsq', 0, 0, -0.20 - 0.35 * estir);
    p.rot('orellaDreta', 0, 0, 0.20 + 0.35 * estir);
    // Braços amunt, gairebé tocant-se els dits.
    p.rot('bracEsq', -2.55 * estir - 0.12, 0, 0.30 - 0.34 * estir);
    p.rot('avantbracEsq', -0.15 - 0.28 * estir, 0, -0.10 * estir);
    p.rot('bracDret', -2.50 * estir - 0.12, 0, -0.30 + 0.34 * estir);
    p.rot('avantbracDret', -0.18 - 0.26 * estir, 0, 0.10 * estir);
    p.rot('camaEsq', -0.10 * estir, 0, -0.05 * estir);
    p.rot('camaDreta', -0.10 * estir, 0, 0.05 * estir);
    p.rot('cua', -0.55 * estir, Math.sin(t * 6.5) * 0.30 * estir, 0);
  },

  /** Bada: obri molt la boca (el cap s'allarga i bascula arrere), ulls clucs. */
  bada(t, p) {
    const D = 1.8;
    const obri = suau(tram(t, 0.18, 0.80)) * (1 - suau(tram(t, 1.30, D)));
    const tens = Math.sin(t * 18) * 0.008 * obri;

    p.rot('maluc', 0.06 * obri, 0, 0);
    p.rot('cos', -0.16 * obri, 0, 0);
    p.rot('cap', -0.58 * obri - 0.04, Math.sin(t * 1.4) * 0.05, tens);
    // La boca s'obri: el cap s'allarga de dalt a baix i el cos puja amb el badall.
    p.escala('cap', 1 + 0.05 * obri, 1 + 0.20 * obri, 1 + 0.05 * obri);
    p.pos('cap', 0, 0.014 * obri, 0.004 * obri);
    p.rot('orellaEsq', 0, 0, -0.30 - 0.55 * obri);
    p.rot('orellaDreta', 0, 0, 0.30 + 0.55 * obri);
    // Les mans s'arronsen cap a la panxa (gest de badall).
    p.rot('bracEsq', -0.55 - 1.55 * obri, 0.15, 0.18 + 0.30 * obri);
    p.rot('avantbracEsq', -0.55 - 0.85 * obri, -0.20, 0);
    p.rot('bracDret', -0.60 - 1.50 * obri, -0.15, -0.18 - 0.30 * obri);
    p.rot('avantbracDret', -0.60 - 0.82 * obri, 0.20, 0);
    p.rot('camaEsq', 0.10 * obri, 0, 0);
    p.rot('camaDreta', 0.08 * obri, 0, 0);
    p.rot('cua', -0.30 * obri, Math.sin(t * 3.2) * 0.25 * obri, 0);
  },

  /** Somriu a càmera: inclina el cap, arrufa els ulls i belluga la cua. */
  somriu(t, p) {
    const D = 1.6;
    const k = suau(tram(t, 0.10, 0.75));
    const coqueteig = Math.sin(t * 2.6) * 0.06 * k;
    const saltiró = Math.max(0, Math.sin(tram(t, 0.70, 1.30) * Math.PI)) * 0.010;

    p.pos('arrel', 0, saltiró, 0);
    p.rot('maluc', -0.04 * k, 0, 0.03 * k);
    p.rot('cos', -0.06 * k, coqueteig, 0.05 * k);
    // El cap s'inclina cap a un costat i mira la càmera.
    p.rot('cap', -0.10 * k, 0.16 * k + coqueteig, 0.24 * k);
    // Els ulls s'arrufen (el cap s'aixafa un pèl) i les galtes s'inflen de riure.
    p.escala('cap', 1 + 0.03 * k, 1 - 0.055 * k, 1 + 0.02 * k);
    p.rot('orellaEsq', 0, 0, -0.10 - 0.22 * k + Math.sin(t * 8.5) * 0.05 * k);
    p.rot('orellaDreta', 0, 0, 0.10 + 0.22 * k - Math.sin(t * 8.5) * 0.05 * k);
    // Les mans a la panxa, satisfet.
    p.rot('bracEsq', -0.25 - 0.35 * k, 0.20, 0.16 + 0.10 * k);
    p.rot('avantbracEsq', -0.45 - 0.35 * k, -0.30, 0);
    p.rot('bracDret', -0.28 - 0.32 * k, -0.20, -0.16 - 0.10 * k);
    p.rot('avantbracDret', -0.48 - 0.32 * k, 0.30, 0);
    p.rot('camaEsq', 0, 0, -0.04 * k);
    p.rot('camaDreta', 0, 0, 0.04 * k);
    p.rot('cua', -0.18 * k, Math.sin(t * 9.0) * 0.55 * k, 0);
  },
};

/**
 * Crea una instància Visual completa del Butoni.
 * @param {object} opcions Opcions ({ variant }).
 * @param {object} equilibri Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearButoni({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.butoni;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.15;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_BUTONI.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaButoni(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialButoni();
  const inst = instanciarPlantillaRigida(plantilla, mat);

  // Només escala visual (R11.2.3): el Butoni ha de llegar-se més gran en pantalla.
  const factorEscala = 1.22 * alcada / ALCADA_CANONICA;
  if (Math.abs(factorEscala - 1) > 1e-4) {
    inst.malla.scale.setScalar(factorEscala);
    inst.grup.userData.mallaContorn?.scale.setScalar(factorEscala);
    inst.grup.updateMatrixWorld(true);
  }

  return crearControladorVisual({
    grup: inst.grup,
    malla: inst.malla,
    esquelet: inst.esquelet,
    ossos: inst.ossos,
    especOssos: ESPEC_OSSOS,
    anims: ANIMS_BUTONI,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.055, -0.088],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles de geometria del Butoni. */
export function alliberarButoni() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
