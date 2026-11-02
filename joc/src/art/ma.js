/**
 * Model 3D i animacions de la Mà de la Iaia (el cursor 3D del jugador).
 * Pell amb arrugues, puny de bata de flors, rellotge daurat (a les 20:00), anell d'or,
 * insígnies i halos de mode (MODE.TRAMPA / MODE.PORTA / MODE.ENCANTERI) i,
 * en l'estat «bufetada», una espardenya de careta llista per a l'espardenyada.
 */
import * as THREE from 'three';
import { MODE } from '../nucli/contracte.js';
import art from './index.js';
import { CELDA_ATLES, obtenirAtlesCriatures } from './textures.js';
import { PALETA, colorDePaleta, obtenirMaterialCriatura } from './materials.js';
import {
  prepararPeca,
  fusionarGeometries,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
} from './esquelet.js';

const DURADA_TRANSICIO_MA = 0.14;
const COLOR_LLUM_BASE = PALETA.foc_palid;
const _eulerMa = new THREE.Euler();
const _quatMa = new THREE.Quaternion();
const _vecMa = new THREE.Vector3();

const MODES_ESPECIALS = Object.freeze({
  [MODE.TRAMPA]: Object.freeze({ color: PALETA.foc_palid, emissiu: PALETA.brasa, intensitat: 0.42, llum: PALETA.foc }),
  [MODE.PORTA]: Object.freeze({ color: PALETA.paper, emissiu: PALETA.caramel_blau, intensitat: 0.38, llum: PALETA.caramel_blau }),
  [MODE.ENCANTERI]: Object.freeze({ color: PALETA.caramel_rosa, emissiu: PALETA.magia, intensitat: 0.45, llum: PALETA.magia }),
});
const MODES_CONEGUTS = new Set(Object.values(MODE));

// L'origen del model (y = 0) queda arran de les puntes dels dits quan està oberta,
// mirant cap a +Z i inclinada com el cursor clàssic de Dungeon Keeper 2.
const ESPEC_OSSOS_MA = [
  { nom: 'arrel', pare: null, pos: [0, 0.22, -0.06], rot: [0.52, 0, 0] },
  { nom: 'canell', pare: 'arrel', pos: [0, 0, 0] },
  { nom: 'palmell', pare: 'canell', pos: [0, -0.015, 0.085] },
  { nom: 'polze1', pare: 'palmell', pos: [-0.078, -0.012, 0.015], rot: [0.15, -0.55, -0.35] },
  { nom: 'polze2', pare: 'polze1', pos: [-0.018, -0.008, 0.062], rot: [0.22, 0.15, 0] },
  { nom: 'index1', pare: 'palmell', pos: [-0.056, 0.002, 0.095], rot: [0.22, -0.06, 0] },
  { nom: 'index2', pare: 'index1', pos: [0, -0.006, 0.068], rot: [0.28, 0, 0] },
  { nom: 'cor1', pare: 'palmell', pos: [-0.018, 0.005, 0.102], rot: [0.26, 0, 0] },
  { nom: 'cor2', pare: 'cor1', pos: [0, -0.006, 0.074], rot: [0.32, 0, 0] },
  { nom: 'anular1', pare: 'palmell', pos: [0.02, 0.003, 0.096], rot: [0.3, 0.05, 0] },
  { nom: 'anular2', pare: 'anular1', pos: [0, -0.006, 0.068], rot: [0.34, 0, 0] },
  { nom: 'menovell1', pare: 'palmell', pos: [0.055, -0.002, 0.084], rot: [0.34, 0.12, 0] },
  { nom: 'menovell2', pare: 'menovell1', pos: [0, -0.005, 0.054], rot: [0.36, 0, 0] },
];

let plantillaMa = null;
let geomEspardenya = null;
const cacheGeometriesInsignia = new Map();
const cacheGeometriesHalo = new Map();
const cacheMaterialsMode = new Map();

function obtenirCtxCompartit() {
  try {
    return art?.ctx ?? null;
  } catch {
    return null;
  }
}

const normalitzarMode = (mode) => (MODES_CONEGUTS.has(mode) ? mode : MODE.MA);

function obtenirMaterialMode(mode) {
  const cfg = MODES_ESPECIALS[mode];
  if (!cfg) return obtenirMaterialCriatura({ suau: true });
  if (cacheMaterialsMode.has(mode)) return cacheMaterialsMode.get(mode);
  const atles = obtenirAtlesCriatures();
  const mat = new THREE.MeshStandardMaterial({
    color: colorDePaleta(cfg.color),
    vertexColors: true,
    flatShading: false,
    roughness: 0.56,
    metalness: 0.1,
    map: atles.difus,
    emissive: colorDePaleta(cfg.emissiu),
    emissiveMap: atles.emissiu,
    emissiveIntensity: cfg.intensitat,
  });
  cacheMaterialsMode.set(mode, mat);
  return mat;
}

function construirPlantillaMa() {
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });
  const pell = PALETA.pedra_clara;
  const pellArruga = PALETA.coure;
  const ungla = PALETA.paper;
  const or = PALETA.or;

  // Màniga i puny arrissat de la bata de flors de la Iaia Amparo (14 segments suaus)
  afegir('canell', prepararPeca(new THREE.CylinderGeometry(0.064, 0.078, 0.135, 14), PALETA.bata, CELDA_ATLES.BATA_FLORS, {
    rot: [Math.PI / 2, 0, 0], pos: [0, 0.008, -0.095], modeUV: 'planarY', margeUV: 0.5 / 64, ombraBaix: 0.14,
  }));
  afegir('canell', prepararPeca(new THREE.TorusGeometry(0.064, 0.014, 8, 14), PALETA.fusta_clara, CELDA_ATLES.TELA, { pos: [0, 0.006, -0.03] }));

  // Avantbraç / canell suau
  afegir('canell', prepararPeca(new THREE.CylinderGeometry(0.055, 0.058, 0.118, 12), pell, CELDA_ATLES.PELL, {
    escala: [1.14, 1, 0.78], rot: [Math.PI / 2, 0, 0], pos: [0, -0.002, 0.026],
  }));

  // RELLOTGE DAURAT clàssic de iaia al canell
  afegir('canell', prepararPeca(new THREE.TorusGeometry(0.055, 0.0095, 6, 12), PALETA.fusta_fosca, CELDA_ATLES.PELL, { escala: [1.16, 0.82, 1], pos: [0, 0, 0.014] }));
  afegir('canell', prepararPeca(new THREE.CylinderGeometry(0.028, 0.03, 0.015, 12), or, CELDA_ATLES.METALL, { pos: [0, 0.045, 0.014], ombraBaix: 0.12 }));
  afegir('canell', prepararPeca(new THREE.CylinderGeometry(0.022, 0.022, 0.005, 12), PALETA.fusta_clara, CELDA_ATLES.RELLOTGE, {
    pos: [0, 0.052, 0.014], modeUV: 'planarY', margeUV: 0.5 / 64, ombraBaix: 0.08,
  }));

  // PALMELL I DORS ARREDONITS
  afegir('palmell', prepararPeca(new THREE.CylinderGeometry(0.078, 0.064, 0.128, 14), pell, CELDA_ATLES.PELL, {
    escala: [1.05, 1, 0.38], rot: [Math.PI / 2, 0, 0], pos: [0, -0.002, 0.044], modeUV: 'planarY',
  }));
  afegir('palmell', prepararPeca(new THREE.SphereGeometry(0.042, 10, 8), pellArruga, CELDA_ATLES.PELL, { escala: [0.95, 0.52, 1.15], rot: [0, -0.25, 0], pos: [-0.046, -0.012, 0.028] }));
  for (let i = 0; i < 3; i++) {
    afegir('palmell', prepararPeca(new THREE.CylinderGeometry(0.004, 0.004, 0.068, 6), pellArruga, CELDA_ATLES.PELL, {
      rot: [Math.PI / 2, (i - 1) * 0.08, 0], pos: [(i - 1) * 0.028, 0.021, 0.045],
    }));
  }

  // CINC DITS ARTICULATS ARREDONITS (10 segments suaus + ungla)
  const dits = [
    ['polze1', 'polze2', 0.022, 0.062, 0.05],
    ['index1', 'index2', 0.019, 0.068, 0.056],
    ['cor1', 'cor2', 0.02, 0.074, 0.06],
    ['anular1', 'anular2', 0.019, 0.068, 0.055],
    ['menovell1', 'menovell2', 0.016, 0.054, 0.045],
  ];
  for (const [os1, os2, r, l1, l2] of dits) {
    afegir(os1, prepararPeca(new THREE.SphereGeometry(r * 1.04, 8, 6), pellArruga, CELDA_ATLES.PELL, { escala: [1, 0.82, 1] }));
    afegir(os1, prepararPeca(new THREE.CylinderGeometry(r * 0.88, r, l1, 10), pell, CELDA_ATLES.PELL, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.002, l1 * 0.5] }));
    afegir(os2, prepararPeca(new THREE.CylinderGeometry(r * 0.68, r * 0.88, l2, 10), pell, CELDA_ATLES.PELL, { rot: [Math.PI / 2, 0, 0], pos: [0, -0.001, l2 * 0.5] }));
    afegir(os2, prepararPeca(new THREE.SphereGeometry(r * 0.65, 8, 6), ungla, CELDA_ATLES.PELL, { escala: [0.95, 0.35, 1.25], pos: [0, r * 0.55, l2 * 0.76], ombraBaix: 0.05 }));
  }

  // ANELL D'OR AMB AMETISTA MORADA LLUMINOSA al dit anular
  afegir('anular1', prepararPeca(new THREE.TorusGeometry(0.021, 0.006, 8, 12), or, CELDA_ATLES.METALL, { pos: [0, 0, 0.026], ombraBaix: 0.08 }));
  afegir('anular1', prepararPeca(new THREE.OctahedronGeometry(0.011, 0), PALETA.magia, CELDA_ATLES.LLUM_MAGICA, { escala: [1, 0.8, 1.2], pos: [0, 0.023, 0.026], ombraBaix: 0 }));

  return compilarPlantillaRigida(ESPEC_OSSOS_MA, peces);
}

function obtenirGeometriaEspardenya() {
  if (geomEspardenya) return geomEspardenya;
  const sola = prepararPeca(new THREE.CylinderGeometry(0.058, 0.06, 0.022, 7), 0xd6b174, CELDA_ATLES.ESPART, {
    escala: [0.88, 1, 2.05], pos: [0, 0, 0.095], deformar: (x, y, z) => [x * (z > 0 ? 1.06 : 0.88), y, z],
  });
  const careta = prepararPeca(new THREE.SphereGeometry(0.054, 6, 4, 0, Math.PI * 2, 0, Math.PI * 0.52), 0xf0e9da, CELDA_ATLES.TELA, {
    escala: [0.9, 0.72, 1.35], pos: [0, 0.008, 0.145], ombraBaix: 0.1,
  });
  const talonera = prepararPeca(new THREE.CylinderGeometry(0.046, 0.048, 0.036, 5, 1, true, Math.PI * 0.65, Math.PI * 1.7), 0xeee6d6, CELDA_ATLES.TELA, {
    escala: [0.92, 1, 1.15], pos: [0, 0.024, 0.015],
  });
  const vetes1 = prepararPeca(new THREE.BoxGeometry(0.095, 0.012, 0.018), 0x261a2c, CELDA_ATLES.TELA, { rot: [0, 0.35, 0], pos: [0, 0.024, 0.068] });
  const vetes2 = prepararPeca(new THREE.BoxGeometry(0.095, 0.012, 0.018), 0x261a2c, CELDA_ATLES.TELA, { rot: [0, -0.35, 0], pos: [0, 0.026, 0.068] });
  geomEspardenya = fusionarGeometries([sola, careta, talonera, vetes1, vetes2]);
  return geomEspardenya;
}

/**
 * Insígnia 3D suspesa davant dels dits per a distingir la silueta del mode actiu:
 * - MODE.TRAMPA: engranatge dentat de bronze + masclet roig amb espurna de pólvora.
 * - MODE.PORTA: portalada d'arc amb barrots de ferro forjat i pany brillant.
 * - MODE.ENCANTERI: orbe cristal·lí flotant envoltat d'anells rúnics creuats.
 */
function obtenirGeometriaInsigniaMode(mode) {
  if (cacheGeometriesInsignia.has(mode)) return cacheGeometriesInsignia.get(mode);
  const peces = [];
  if (mode === MODE.TRAMPA) {
    peces.push(prepararPeca(new THREE.CylinderGeometry(0.068, 0.068, 0.022, 8), 0xd98a2b, CELDA_ATLES.METALL, { ombraBaix: 0.12 }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      peces.push(prepararPeca(new THREE.BoxGeometry(0.026, 0.024, 0.036), 0xf0a83a, CELDA_ATLES.METALL, {
        rot: [0, -a, 0], pos: [Math.sin(a) * 0.074, 0, Math.cos(a) * 0.074],
      }));
    }
    peces.push(prepararPeca(new THREE.CylinderGeometry(0.024, 0.027, 0.105, 6), 0xd92e20, CELDA_ATLES.TELA, { rot: [0, 0, -0.22], pos: [0, 0.048, 0] }));
    peces.push(prepararPeca(new THREE.OctahedronGeometry(0.024, 0), 0xffdd55, CELDA_ATLES.ULL_BRASA, { pos: [0.016, 0.112, 0], ombraBaix: 0 }));
  } else if (mode === MODE.PORTA) {
    peces.push(prepararPeca(new THREE.BoxGeometry(0.028, 0.135, 0.03), 0x4e6478, CELDA_ATLES.METALL, { pos: [-0.062, 0.03, 0] }));
    peces.push(prepararPeca(new THREE.BoxGeometry(0.028, 0.135, 0.03), 0x4e6478, CELDA_ATLES.METALL, { pos: [0.062, 0.03, 0] }));
    peces.push(prepararPeca(new THREE.TorusGeometry(0.062, 0.016, 4, 7, Math.PI), 0x6488a8, CELDA_ATLES.METALL, { pos: [0, 0.095, 0] }));
    for (let i = -1; i <= 1; i++) {
      peces.push(prepararPeca(new THREE.CylinderGeometry(0.008, 0.008, 0.135, 5), 0x8fd8ff, CELDA_ATLES.METALL, { pos: [i * 0.028, 0.036, 0], ombraBaix: 0.05 }));
    }
    peces.push(prepararPeca(new THREE.OctahedronGeometry(0.022, 0), 0x6ee2ff, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.04, 0.018], ombraBaix: 0 }));
  } else if (mode === MODE.ENCANTERI) {
    peces.push(prepararPeca(new THREE.OctahedronGeometry(0.056, 0), 0xd46bff, CELDA_ATLES.LLUM_MAGICA, { escala: [1, 1.22, 1], pos: [0, 0.042, 0], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.TorusGeometry(0.088, 0.011, 4, 8), 0xffdf66, CELDA_ATLES.LLUM_MAGICA, { rot: [0.68, 0.25, 0], pos: [0, 0.042, 0], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.TorusGeometry(0.082, 0.01, 4, 8), 0xb654ff, CELDA_ATLES.LLUM_MAGICA, { rot: [-0.68, -0.35, 0.4], pos: [0, 0.042, 0], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.OctahedronGeometry(0.018, 0), 0xffe885, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.125, 0], ombraBaix: 0 }));
  } else {
    return null;
  }
  const geom = fusionarGeometries(peces);
  cacheGeometriesInsignia.set(mode, geom);
  return geom;
}

/**
 * Halo de cursor sota les puntes dels dits amb silueta i color propis per mode:
 * - MODE.TRAMPA: corona dentada taronja d'enginy mecànic.
 * - MODE.PORTA: marc rectangular cian de llinda i brancals.
 * - MODE.ENCANTERI: estrela arcana de sis puntes violeta i or.
 */
function obtenirGeometriaHaloMode(mode) {
  if (cacheGeometriesHalo.has(mode)) return cacheGeometriesHalo.get(mode);
  const peces = [];
  if (mode === MODE.TRAMPA) {
    peces.push(prepararPeca(new THREE.TorusGeometry(0.185, 0.014, 4, 8), 0xff7722, CELDA_ATLES.ULL_BRASA, { rot: [Math.PI / 2, 0, 0], ombraBaix: 0 }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      peces.push(prepararPeca(new THREE.BoxGeometry(0.032, 0.016, 0.048), 0xffaa33, CELDA_ATLES.ULL_BRASA, {
        rot: [0, -a, 0], pos: [Math.sin(a) * 0.205, 0, Math.cos(a) * 0.205], ombraBaix: 0,
      }));
    }
  } else if (mode === MODE.PORTA) {
    peces.push(prepararPeca(new THREE.BoxGeometry(0.38, 0.018, 0.028), 0x4dc8ff, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0, -0.14], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.BoxGeometry(0.38, 0.018, 0.028), 0x4dc8ff, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0, 0.14], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.BoxGeometry(0.028, 0.032, 0.308), 0x7fe0ff, CELDA_ATLES.METALL, { pos: [-0.176, 0.008, 0], ombraBaix: 0 }));
    peces.push(prepararPeca(new THREE.BoxGeometry(0.028, 0.032, 0.308), 0x7fe0ff, CELDA_ATLES.METALL, { pos: [0.176, 0.008, 0], ombraBaix: 0 }));
  } else if (mode === MODE.ENCANTERI) {
    peces.push(prepararPeca(new THREE.TorusGeometry(0.21, 0.011, 4, 12), 0xc95cff, CELDA_ATLES.LLUM_MAGICA, { rot: [Math.PI / 2, 0, 0], ombraBaix: 0 }));
    for (let t = 0; t < 2; t++) {
      const desfas = t * (Math.PI / 3);
      for (let i = 0; i < 3; i++) {
        const a = desfas + (i / 3) * Math.PI * 2;
        peces.push(prepararPeca(new THREE.BoxGeometry(0.31, 0.014, 0.018), t === 0 ? 0xffdf66 : 0xd66eff, CELDA_ATLES.LLUM_MAGICA, {
          rot: [0, -a, 0], pos: [Math.sin(a) * 0.09, 0.004 * t, Math.cos(a) * 0.09], ombraBaix: 0,
        }));
      }
    }
  } else {
    return null;
  }
  const geom = fusionarGeometries(peces);
  cacheGeometriesHalo.set(mode, geom);
  return geom;
}

const POSES_MA = {
  oberta(t, p, mode) {
    const flot = Math.sin(t * 2.6);
    p.pos('arrel', Math.sin(t * 1.3) * 0.008, flot * 0.012, 0);
    p.rot('canell', flot * 0.04, Math.sin(t * 1.5) * 0.07, Math.cos(t * 1.9) * 0.04);

    if (mode === MODE.TRAMPA) {
      p.rot('polze1', 0.36, 0.26, 0.15); p.rot('polze2', 0.34, 0.12, 0);
      p.rot('index1', 0.32 + Math.sin(t * 4.2) * 0.05, 0.06, 0); p.rot('index2', 0.42, 0, 0);
      p.rot('cor1', 0.44 + Math.sin(t * 4.2 + 0.6) * 0.05, 0, 0); p.rot('cor2', 0.5, 0, 0);
      p.rot('anular1', 0.62, -0.05, 0); p.rot('anular2', 0.68, 0, 0);
      p.rot('menovell1', 0.72, -0.1, 0); p.rot('menovell2', 0.76, 0, 0);
      return;
    }
    if (mode === MODE.PORTA) {
      p.rot('palmell', -0.08, 0, 0);
      p.rot('polze1', 0.22, 0.18, 0.08); p.rot('polze2', 0.2, 0, 0);
      p.rot('index1', 0.12, 0.03, 0); p.rot('index2', 0.18, 0, 0);
      p.rot('cor1', 0.14, 0, 0); p.rot('cor2', 0.2, 0, 0);
      p.rot('anular1', 0.18, -0.03, 0); p.rot('anular2', 0.22, 0, 0);
      p.rot('menovell1', 0.24, -0.06, 0); p.rot('menovell2', 0.26, 0, 0);
      return;
    }
    if (mode === MODE.ENCANTERI) {
      p.rot('canell', -0.08 + flot * 0.05, Math.sin(t * 2.2) * 0.1, Math.cos(t * 2.4) * 0.06);
      p.rot('polze1', 0.45, 0.35, 0.18); p.rot('polze2', 0.38, 0.1, 0);
      p.rot('index1', -0.22 + Math.sin(t * 4.6) * 0.06, -0.06, 0); p.rot('index2', -0.08, 0, 0);
      p.rot('cor1', 0.76, 0, 0); p.rot('cor2', 0.84, 0, 0);
      p.rot('anular1', 0.8, 0, 0); p.rot('anular2', 0.86, 0, 0);
      p.rot('menovell1', -0.18 + Math.cos(t * 4.6) * 0.06, 0.1, 0); p.rot('menovell2', -0.05, 0, 0);
      return;
    }

    p.rot('polze1', 0.05 + Math.sin(t * 2.8) * 0.06, -0.05, 0); p.rot('polze2', 0.1, 0, 0);
    p.rot('index1', -0.08 + Math.sin(t * 3.1) * 0.08, 0, 0); p.rot('index2', 0.05 + Math.sin(t * 3.1) * 0.08, 0, 0);
    p.rot('cor1', 0.02 + Math.sin(t * 3.1 + 0.5) * 0.08, 0, 0); p.rot('cor2', 0.1, 0, 0);
    p.rot('anular1', 0.08 + Math.sin(t * 3.1 + 1.0) * 0.08, 0, 0); p.rot('anular2', 0.14, 0, 0);
    p.rot('menovell1', 0.12 + Math.sin(t * 3.1 + 1.5) * 0.08, 0, 0); p.rot('menovell2', 0.16, 0, 0);
  },

  agafant(t, p) {
    const balanc = Math.sin(t * 5.5);
    p.pos('arrel', 0, 0.02 + Math.abs(balanc) * 0.01, 0);
    p.rot('canell', 0.22, balanc * 0.08, balanc * 0.06);
    p.rot('palmell', 0.12, 0, 0);
    p.rot('polze1', 0.58, 0.45, 0.25); p.rot('polze2', 0.52, 0.2, 0);
    p.rot('index1', 0.72, 0.08, 0); p.rot('index2', 0.78, 0, 0);
    p.rot('cor1', 0.78, 0, 0); p.rot('cor2', 0.85, 0, 0);
    p.rot('anular1', 0.82, -0.06, 0); p.rot('anular2', 0.86, 0, 0);
    p.rot('menovell1', 0.86, -0.12, 0); p.rot('menovell2', 0.88, 0, 0);
  },

  bufetada(t, p) {
    const cicle = (t * 2.4) % 1;
    let colp;
    if (cicle < 0.38) colp = -Math.sin((cicle / 0.38) * Math.PI * 0.5);
    else if (cicle < 0.62) colp = Math.sin(((cicle - 0.38) / 0.24) * Math.PI * 0.5);
    else colp = Math.cos(((cicle - 0.62) / 0.38) * Math.PI * 0.5);
    p.pos('arrel', -colp * 0.04, 0.04 - Math.max(0, colp) * 0.03, colp * 0.06);
    p.rot('canell', -0.55 + colp * 1.05, -0.28 + colp * 0.55, -0.25 + colp * 0.35);
    p.rot('palmell', 0.08, 0, 0);
    p.rot('polze1', 0.65, 0.55, 0.3); p.rot('polze2', 0.55, 0, 0);
    p.rot('index1', 1.05, 0, 0); p.rot('index2', 1.1, 0, 0);
    p.rot('cor1', 1.12, 0, 0); p.rot('cor2', 1.15, 0, 0);
    p.rot('anular1', 1.15, 0, 0); p.rot('anular2', 1.15, 0, 0);
    p.rot('menovell1', 1.18, 0, 0); p.rot('menovell2', 1.15, 0, 0);
  },
};

/**
 * Crea el VisualMa de la Mà de la Iaia complint l'API exacta del contracte.
 * Distingeix visualment MODE.TRAMPA, MODE.PORTA i MODE.ENCANTERI tant per color com per silueta.
 * @param {object|string|null} [ctxOOpcions] Context opcional o opcions ({ ctx, mode, tipus }).
 * @returns {{ objecte: THREE.Object3D, posarEstat: (e:string)=>void, posarMode: (m:string|null, tipus?:string|null)=>void, actualitzar: (dt:number)=>void, destruir: ()=>void, mode: string }}
 */
export function crearMa(ctxOOpcions = null) {
  if (!plantillaMa) plantillaMa = construirPlantillaMa();
  const mat = obtenirMaterialCriatura({ suau: true });
  const inst = instanciarPlantillaRigida(plantillaMa, mat);
  inst.grup.name = 'ma_art';
  inst.grup.scale.setScalar(1.85);
  inst.grup.traverse((n) => {
    if (n.isMesh) {
      n.castShadow = true;
      n.receiveShadow = true;
    }
  });

  const ctxPropi = ctxOOpcions?.estat ? ctxOOpcions : (ctxOOpcions?.ctx ?? null);
  const modeInicialOpcions = typeof ctxOOpcions === 'string'
    ? ctxOOpcions
    : (ctxOOpcions?.mode ?? null);

  const estatOssos = ESPEC_OSSOS_MA.map((esp) => {
    const os = inst.ossos[esp.nom];
    const basePos = new THREE.Vector3(esp.pos[0], esp.pos[1], esp.pos[2]);
    const baseQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(esp.rot?.[0] ?? 0, esp.rot?.[1] ?? 0, esp.rot?.[2] ?? 0)
    );
    return {
      nom: esp.nom, os, basePos, baseQuat,
      origenPos: basePos.clone(), origenQuat: baseQuat.clone(),
      rx: 0, ry: 0, rz: 0, dx: 0, dy: 0, dz: 0,
    };
  });
  const mapaEstat = Object.fromEntries(estatOssos.map((e) => [e.nom, e]));

  const posador = {
    rot(nom, rx = 0, ry = 0, rz = 0) {
      const e = mapaEstat[nom];
      if (e) { e.rx = rx; e.ry = ry; e.rz = rz; }
    },
    pos(nom, dx = 0, dy = 0, dz = 0) {
      const e = mapaEstat[nom];
      if (e) { e.dx = dx; e.dy = dy; e.dz = dz; }
    },
  };

  let estatActual = 'oberta';
  let modeManual = modeInicialOpcions != null ? normalitzarMode(modeInicialOpcions) : null;
  let ultimModeCtx;
  let modeActual = modeManual ?? MODE.MA;
  let tipusModeActual = ctxOOpcions?.tipus ?? null;
  let temps = 0;
  let transicio = 1;
  let mallaEspardenya = null;
  let mallaInsignia = null;
  let mallaHalo = null;
  let modeMuntat = null;

  function sincronitzarLlumPare(restaurar = false) {
    const llum = inst.grup.parent?.getObjectByName?.('llum_ma') ?? null;
    if (!llum?.color) return;
    llum.color.setHex(restaurar ? COLOR_LLUM_BASE : (MODES_ESPECIALS[modeActual]?.llum ?? COLOR_LLUM_BASE));
    // V-06: motor/ma.js fixa intensity≈15 cada fotograma; situem la bombeta davall el palmell (y=-0.52, decay=2.85)
    if ('intensity' in llum) llum.intensity = restaurar ? 16 : 2.2;
    if ('distance' in llum) llum.distance = restaurar ? 9 : 6.0;
    if ('decay' in llum) llum.decay = restaurar ? 1.7 : 2.85;
    if (llum.position) llum.position.set(0, restaurar ? 0.18 : -0.52, restaurar ? 0 : 0.28);
  }

  function desmuntarVisualsMode() {
    if (mallaInsignia?.parent) mallaInsignia.parent.remove(mallaInsignia);
    if (mallaHalo?.parent) mallaHalo.parent.remove(mallaHalo);
    mallaInsignia = null;
    mallaHalo = null;
    modeMuntat = null;
  }

  function sincronitzarVisualsMode() {
    inst.grup.userData.mode = modeActual;
    inst.grup.userData.modeTipus = tipusModeActual;
    const calMode = estatActual !== 'bufetada' && Boolean(MODES_ESPECIALS[modeActual]);
    if (!calMode) {
      if (modeMuntat !== null) desmuntarVisualsMode();
      sincronitzarLlumPare();
      return;
    }
    if (modeMuntat !== modeActual) {
      desmuntarVisualsMode();
      const matMode = obtenirMaterialMode(modeActual);
      const geomIns = obtenirGeometriaInsigniaMode(modeActual);
      const geomHalo = obtenirGeometriaHaloMode(modeActual);
      if (geomIns) {
        mallaInsignia = new THREE.Mesh(geomIns, matMode);
        mallaInsignia.name = `insignia_${modeActual}`;
        mallaInsignia.position.set(0, -0.01, 0.165);
        mallaInsignia.rotation.set(-0.48, 0, 0);
        inst.ossos.palmell.add(mallaInsignia);
      }
      if (geomHalo) {
        mallaHalo = new THREE.Mesh(geomHalo, matMode);
        mallaHalo.name = `halo_${modeActual}`;
        mallaHalo.position.set(0, -0.025, 0.08);
        inst.grup.add(mallaHalo);
      }
      modeMuntat = modeActual;
    }
    sincronitzarLlumPare();
  }

  function llegirModeContext() {
    const jugador = (ctxPropi ?? obtenirCtxCompartit())?.estat?.jugador;
    if (!jugador) return;
    const modeCtx = normalitzarMode(jugador.mode);
    if (modeManual !== null) {
      if (ultimModeCtx !== undefined && modeCtx !== ultimModeCtx) {
        modeManual = null;
      } else {
        ultimModeCtx = modeCtx;
        return;
      }
    }
    ultimModeCtx = modeCtx;
    const tipusCtx = jugador.modeTipus ?? null;
    if (modeCtx !== modeActual || tipusCtx !== tipusModeActual) {
      modeActual = modeCtx;
      tipusModeActual = tipusCtx;
      transicio = 0;
      for (const e of estatOssos) {
        e.origenPos.copy(e.os.position);
        e.origenQuat.copy(e.os.quaternion);
      }
      sincronitzarVisualsMode();
    }
  }

  function sincronitzarEspardenya() {
    const calEspardenya = estatActual === 'bufetada';
    if (calEspardenya && !mallaEspardenya) {
      mallaEspardenya = new THREE.Mesh(obtenirGeometriaEspardenya(), mat);
      mallaEspardenya.name = 'espardenya_bufetada';
      mallaEspardenya.position.set(-0.055, 0.015, 0.055);
      mallaEspardenya.rotation.set(-0.65, -0.55, 0.35);
      inst.ossos.palmell.add(mallaEspardenya);
    } else if (!calEspardenya && mallaEspardenya) {
      inst.ossos.palmell.remove(mallaEspardenya);
      mallaEspardenya = null;
    }
    sincronitzarVisualsMode();
  }

  function posarMode(nouMode, nouTipus = null) {
    if (nouMode == null) {
      modeManual = null;
      ultimModeCtx = undefined;
      modeActual = MODE.MA;
      tipusModeActual = null;
      llegirModeContext();
      sincronitzarVisualsMode();
      return;
    }
    modeManual = normalitzarMode(nouMode);
    modeActual = modeManual;
    tipusModeActual = nouTipus;
    sincronitzarVisualsMode();
  }

  llegirModeContext();
  sincronitzarVisualsMode();

  return {
    objecte: inst.grup,
    get mode() {
      return modeActual;
    },
    posarMode,
    posarEstat(nouEstat) {
      if (MODES_CONEGUTS.has(nouEstat)) {
        posarMode(nouEstat);
        return;
      }
      const valid = POSES_MA[nouEstat] ? nouEstat : 'oberta';
      if (valid === estatActual) return;
      for (const e of estatOssos) {
        e.origenPos.copy(e.os.position);
        e.origenQuat.copy(e.os.quaternion);
      }
      estatActual = valid;
      transicio = 0;
      if (valid === 'bufetada') temps = 0;
      sincronitzarEspardenya();
    },
    actualitzar(dt) {
      const dtSegur = Math.max(0, Math.min(0.2, dt || 0));
      temps += dtSegur;
      llegirModeContext();
      sincronitzarLlumPare();

      for (const e of estatOssos) {
        e.rx = 0; e.ry = 0; e.rz = 0;
        e.dx = 0; e.dy = 0; e.dz = 0;
      }
      POSES_MA[estatActual](temps, posador, modeActual);

      if (mallaInsignia) {
        mallaInsignia.position.y = -0.01 + Math.sin(temps * 3.8) * 0.008;
        if (modeActual === MODE.TRAMPA) {
          mallaInsignia.rotation.set(-0.48, temps * 1.6, 0);
        } else if (modeActual === MODE.PORTA) {
          mallaInsignia.rotation.set(-0.48, Math.sin(temps * 2.1) * 0.22, 0);
        } else if (modeActual === MODE.ENCANTERI) {
          mallaInsignia.rotation.set(-0.48 + Math.sin(temps * 2.7) * 0.16, temps * 2.4, Math.cos(temps * 2.1) * 0.18);
        }
      }
      if (mallaHalo) {
        if (modeActual === MODE.TRAMPA) {
          mallaHalo.rotation.y = temps * 1.25;
          mallaHalo.scale.setScalar(1 + Math.sin(temps * 5.0) * 0.04);
        } else if (modeActual === MODE.PORTA) {
          mallaHalo.rotation.y = 0;
          mallaHalo.scale.setScalar(1 + Math.sin(temps * 3.2) * 0.05);
        } else if (modeActual === MODE.ENCANTERI) {
          mallaHalo.rotation.y = -temps * 1.85;
          mallaHalo.scale.setScalar(1 + Math.sin(temps * 4.4) * 0.06);
        }
      }

      if (transicio < 1) {
        transicio = Math.min(1, transicio + dtSegur / DURADA_TRANSICIO_MA);
      }
      const s = transicio * transicio * (3 - 2 * transicio);
      for (const e of estatOssos) {
        _vecMa.set(e.basePos.x + e.dx, e.basePos.y + e.dy, e.basePos.z + e.dz);
        _eulerMa.set(e.rx, e.ry, e.rz);
        _quatMa.setFromEuler(_eulerMa);
        _quatMa.premultiply(e.baseQuat);
        if (s < 1) {
          e.os.position.lerpVectors(e.origenPos, _vecMa, s);
          e.os.quaternion.slerpQuaternions(e.origenQuat, _quatMa, s);
        } else {
          e.os.position.copy(_vecMa);
          e.os.quaternion.copy(_quatMa);
        }
      }
    },
    destruir() {
      if (mallaEspardenya?.parent) {
        mallaEspardenya.parent.remove(mallaEspardenya);
        mallaEspardenya = null;
      }
      desmuntarVisualsMode();
      sincronitzarLlumPare(true);
      inst.esquelet?.dispose();
    },
  };
}

/** Allibera les geometries i materials compartits de la Mà de la Iaia. */
export function alliberarMa() {
  plantillaMa?.geometria?.dispose();
  geomEspardenya?.dispose();
  plantillaMa = null;
  geomEspardenya = null;
  for (const g of cacheGeometriesInsignia.values()) g.dispose();
  cacheGeometriesInsignia.clear();
  for (const g of cacheGeometriesHalo.values()) g.dispose();
  cacheGeometriesHalo.clear();
  for (const m of cacheMaterialsMode.values()) m.dispose();
  cacheMaterialsMode.clear();
}

export default crearMa;
