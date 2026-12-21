/**
 * Model 3D procedimental i animacions de la Bubota (joc/src/art/criatures/bubota.js).
 * Llençol vell i esfilagarsat de boira gris blavosa (no pas blanc de basar!), sense peus,
 * flotant a ~0,1 m sobre un remolí tènue de boira arran de terra, amb ulls de brasa,
 * boca ampla fosca i mans llargues de fum. En «especial» s'infla el doble i fa l'Esglai.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialTranslucent } from '../materials.js';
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

/** Tres variants de boira nocturna valenciana (gris blavós, malva de boira i verd de marjal). */
const VARIANTS_BUBOTA = [
  { boira: 0x7388a6, boiraFosca: 0x3b4963, boiraClara: 0x9fb4cf, gola: 0x161224 },
  { boira: 0x8a6fb0, boiraFosca: 0x4a3468, boiraClara: 0xbfa8dd, gola: 0x181026 },
  { boira: 0x4f8f84, boiraFosca: 0x26544e, boiraClara: 0x86c4b8, gola: 0x121f24 },
];

const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'boiraTerra', pare: 'arrel', pos: [0, 0.012, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.115, 0] },
  { nom: 'faldons', pare: 'maluc', pos: [0, 0.02, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0.06, 0] },
  { nom: 'cap', pare: 'cos', pos: [0, 0.23, 0.015] },
  { nom: 'mandibula', pare: 'cap', pos: [0, 0.02, 0.055] },
  { nom: 'bracEsq', pare: 'cos', pos: [-0.115, 0.19, 0.015], rot: [0.18, 0, 0.28] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [-0.035, -0.105, 0.03], rot: [-0.42, 0, 0.12] },
  { nom: 'bracDret', pare: 'cos', pos: [0.115, 0.19, 0.015], rot: [0.18, 0, -0.28] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0.035, -0.105, 0.03], rot: [-0.42, 0, -0.12] },
];

const cachePlantilles = new Map();

function construirPlantillaBubota(variantIdx) {
  const pal = VARIANTS_BUBOTA[variantIdx % VARIANTS_BUBOTA.length];
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  // 1. REMOLÍ TÈNUE DE BOIRA ARRAN DE TERRA (marca l'origen y ≈ 0 mentre el llençol flota a ~0,1 m)
  // L’espiral arranca a terra i puja fins al cos sense un pedestal sòlid.
  for (let i = 0; i < 3; i++) {
    const punts = [];
    for (let j = 0; j <= 6; j++) {
      const angle = i * Math.PI * 2 / 3 + j * 0.64;
      const radi = 0.134 - j * 0.015;
      punts.push([Math.cos(angle) * radi, 0.003 + j * j * 0.0043, Math.sin(angle) * radi]);
    }
    afegir('boiraTerra', prepararPeca(tubCorbat(punts, [0.002, 0.013, 0.022, 0.03], 11, 5),
      i === 1 ? pal.boira : pal.boiraClara, CELDA_ATLES.TELA));
  }

  // 2. COS DE LLENÇOL VELL I ESFILAGARSAT (flota a ~0,11 m del sòl, sense peus!)
  const puntsCos = [
    new THREE.Vector2(0.067, -0.024),
    new THREE.Vector2(0.117, 0.055),
    new THREE.Vector2(0.132, 0.135),
    new THREE.Vector2(0.14, 0.205),
    new THREE.Vector2(0.086, 0.255),
    new THREE.Vector2(0.015, 0.275),
  ];
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(puntsCos, 19),
    pal.boira,
    CELDA_ATLES.TELA,
    {
      soroll: 0.006,
      llavor: 17 + variantIdx,
      ombraBaix: 0.28,
      deformar: (x, y, z) => {
        const plec = Math.sin(Math.atan2(z, x) * 5) * 0.012 * (1 - y / 0.28);
        const encorb = y * 0.08;
        return [x + plec, y, z * 0.94 - encorb * 0.15];
      },
    }
  ));

  // Cintes de boira enrotllades al voltant del tors. Cada volta té un gruix diferent.
  for (let i = 0; i < 7; i++) {
    const punts = [];
    for (let j = 0; j <= 6; j++) {
      const angle = i * Math.PI * 2 / 7 + j * 0.36;
      const radi = [0.064, 0.113, 0.145, 0.137, 0.155, 0.141, 0.084][j];
      punts.push([Math.cos(angle) * radi, -0.051 + j * 0.055 + Math.sin(i + j) * 0.013,
        Math.sin(angle) * radi]);
    }
    const cinta = tubCorbat(punts, [0.001, 0.022, 0.037, 0.016, 0.002], 10, 5);
    afegir('faldons', prepararPeca(cinta, i % 2 ? pal.boira : pal.boiraClara, CELDA_ATLES.TELA));
  }

  // 4. CAPUTXA ESPECTRAL, ULLS DE BRASA EMISSIUS I BOCA AMPLA FOSCA
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.105, 18, 14),
    pal.boira,
    CELDA_ATLES.TELA,
    {
      escala: [0.98, 1.08, 0.96],
      pos: [0, 0.068, -0.005],
      soroll: 0.004,
      llavor: 31,
      ombraBaix: 0.2,
    }
  ));
  // Remolins asimètrics en lloc d’una punta rígida.
  for (const costat of [-1, 1]) {
    const floc = tubCorbat([[0, 0.106, 0.041], [costat * 0.061, 0.153, 0.046],
      [costat * 0.094, 0.134, 0.01], [costat * 0.134, 0.153, -0.028],
      [costat * 0.141, 0.19, -0.045]], [0.032, 0.036, 0.024, 0.012, 0.002], 12, 8);
    afegir('cap', prepararPeca(floc, pal.boiraClara, CELDA_ATLES.TELA));
  }

  // Cavitat fosca de la cara i celles espectrals
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.068, 14, 10),
    pal.gola,
    CELDA_ATLES.TELA,
    { escala: [1.08, 0.92, 0.45], pos: [0, 0.062, 0.074], ombraBaix: 0.35 }
  ));

  // Dos ulls de brasa rogent que brillen en la foscor + celles corbes
  for (const signe of [-1, 1]) {
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.022, 14, 10),
      0xffffff,
      CELDA_ATLES.ULL_BRASA,
      {
        escala: [1.12, 0.95, 0.55],
        rot: [0, signe * 0.14, signe * -0.12],
        pos: [signe * 0.033, 0.082, 0.099],
        modeUV: 'planarZ',
        margeUV: 1 / 64,
        ombraBaix: 0,
      }
    ));
    afegir('cap', prepararPeca(
      tubCorbat([[signe * 0.014, 0.104, 0.094], [signe * 0.036, 0.114, 0.092], [signe * 0.058, 0.101, 0.082]],
        [0.004, 0.007, 0.002], 6, 6),
      pal.boiraClara,
      CELDA_ATLES.TELA
    ));
  }

  // Mandíbula inferior orgànica de boira (s'obri de bat a bat en l'Esglai)
  afegir('mandibula', prepararPeca(
    new THREE.SphereGeometry(0.044, 12, 8),
    pal.gola,
    CELDA_ATLES.TELA,
    { escala: [1.15, 0.42, 0.72], pos: [0, -0.008, 0.018], ombraBaix: 0.3 }
  ));
  afegir('mandibula', prepararPeca(
    new THREE.TorusGeometry(0.044, 0.012, 8, 14, Math.PI),
    pal.boiraFosca,
    CELDA_ATLES.TELA,
    { rot: [Math.PI / 2, 0, 0], pos: [0, -0.014, 0.022] }
  ));

  // 5. MANS LLARGUES DE FUM AMB DITS AFILATS
  for (const [osSup, osInf, signe] of [
    ['bracEsq', 'avantbracEsq', -1],
    ['bracDret', 'avantbracDret', 1],
  ]) {
    const maniga = tubCorbat(
      [
        [0, 0, 0],
        [signe * 0.022, -0.055, 0.012],
        [signe * 0.036, -0.108, 0.028],
      ],
      (t) => 0.036 * (1 - t * 0.25),
      6,
      8
    );
    afegir(osSup, prepararPeca(maniga, pal.boira, CELDA_ATLES.TELA, { ombraBaix: 0.2 }));

    const avant = tubCorbat(
      [
        [0, 0, 0],
        [signe * 0.012, -0.048, 0.026],
        [signe * 0.018, -0.092, 0.056],
      ],
      (t) => 0.028 * (1 - t * 0.35),
      6,
      8
    );
    afegir(osInf, prepararPeca(avant, pal.boiraClara, CELDA_ATLES.TELA));

    // Tres dits llargs de fum per mà
    for (let d = -1; d <= 1; d++) {
      afegir(osInf, prepararPeca(
        new THREE.ConeGeometry(0.009, 0.058, 7),
        pal.boiraClara,
        CELDA_ATLES.TELA,
        {
          rot: [2.25, 0, d * 0.26],
          pos: [signe * 0.018 + d * 0.014, -0.108, 0.078],
          ombraBaix: 0.1,
        }
      ));
    }
  }

  for (const costat of [-1, 1]) {
    const galta = tubCorbat([[0, 0.021, 0.092], [costat * 0.067, 0.042, 0.084],
      [costat * 0.088, 0.085, 0.066], [costat * 0.064, 0.128, 0.064],
      [costat * 0.018, 0.111, 0.096]], [0.006, 0.024, 0.033, 0.027, 0.002], 12, 6);
    afegir('cap', prepararPeca(galta, pal.boiraClara, CELDA_ATLES.TELA));
  }

  const { relleu, traç } = taller(afegir);
  // Rínxols de boira oberts, amb la punta cada vegada més fina.
  for (const s of [-1, 1]) {
    for (let i = 0; i < 3; i++) {
      const y = 0.03 + i * 0.042;
      traç('cap', [[s * 0.067, y, 0.056], [s * 0.106, y + 0.01, 0.042],
        [s * (0.155 - i * 0.007), y + 0.044, 0.023], [s * 0.109, y + 0.067, 0],
        [s * 0.083, y + 0.053, 0.018]], [0.018, 0.025, 0.014, 0.008, 0.001], pal.boiraClara);
    }
    relleu('cap', [s * 0.033, 0.084, 0.111], [0.006, 0.009, 0.004], 0xffedb5, CELDA_ATLES.ULL_GROC);
  }

  // Reforcem el perfil des de dalt sense moure l’os ni variar l’alçada.
  for (const { os, geom } of peces) {
    if (os === 'cap') geom.scale(1.095, 1, 1.095);
  }
  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

const ANIMS_BUBOTA = {
  [ANIM.REPOS](t, p) {
    const ona = Math.sin(t * 2.6);
    const gir = Math.sin(t * 1.5);
    p.pos('maluc', 0, ona * 0.022, 0);
    p.rot('boiraTerra', 0, t * 0.9, 0);
    p.rot('faldons', Math.sin(t * 3.1) * 0.08, t * 0.44, Math.cos(t * 2.4) * 0.07);
    p.escala('faldons', 1 + ona * 0.054, 1 - ona * 0.045, 1 + ona * 0.054);
    p.rot('cos', 0.05 + ona * 0.04, gir * 0.1, Math.cos(t * 1.9) * 0.05);
    p.rot('cap', -0.04 - ona * 0.05, gir * 0.16, 0);
    p.rot('mandibula', 0.08 + Math.max(0, Math.sin(t * 2.2)) * 0.12, 0, 0);
    p.rot('bracEsq', -0.35 + ona * 0.14, 0.12, 0.18 + Math.cos(t * 2.1) * 0.1);
    p.rot('avantbracEsq', -0.32, 0, 0.1);
    p.rot('bracDret', -0.35 - ona * 0.14, -0.12, -0.18 - Math.cos(t * 2.1) * 0.1);
    p.rot('avantbracDret', -0.32, 0, -0.1);
  },

  [ANIM.CAMINAR](t, p) {
    const f = t * 5.2;
    p.pos('maluc', Math.sin(f * 0.5) * 0.018, 0.015 + Math.sin(f) * 0.024, 0);
    p.rot('boiraTerra', 0, t * 1.8, 0);
    p.rot('cos', 0.24 + Math.sin(f) * 0.05, Math.sin(f * 0.5) * 0.12, 0);
    p.rot('faldons', -0.28 + Math.cos(f) * 0.1, 0, Math.sin(f * 0.5) * 0.1);
    p.rot('cap', -0.16, Math.sin(f * 0.5) * 0.12, 0);
    p.rot('bracEsq', -0.68 + Math.sin(f) * 0.22, 0.15, 0.22);
    p.rot('bracDret', -0.68 - Math.sin(f) * 0.22, -0.15, -0.22);
  },

  [ANIM.CORRER](t, p) {
    const f = t * 8.0;
    p.pos('maluc', 0, 0.028 + Math.sin(f) * 0.026, 0);
    p.rot('cos', 0.42, Math.sin(f * 0.5) * 0.14, 0);
    p.rot('faldons', -0.45 + Math.sin(f) * 0.12, 0, 0);
    p.rot('cap', -0.28, 0, 0);
    p.rot('bracEsq', -0.95 + Math.sin(f) * 0.25, 0.2, 0.25);
    p.rot('bracDret', -0.95 - Math.sin(f) * 0.25, -0.2, -0.25);
  },

  /** R19.2 · no pega: ESPANTA. «BU!» compartit (art/criatures/espant.js). */
  [ANIM.ATACAR]: crearAnimEspantar({ boca: 'mandibula', inflat: 0.22, salt: 0.030 }),

  // L'Esglai: s'infla quasi el doble, alça les mans de fum i obri la boca de bat a bat!
  [ANIM.ESPECIAL](t, p) {
    const cicle = (t * 1.1) % 1;
    const inflat = Math.sin(cicle * Math.PI);
    const trem = Math.sin(t * 26) * 0.05 * inflat;
    const escXY = 1 + inflat * 0.88;
    const escY = 1 + inflat * 0.68;
    p.pos('maluc', 0, inflat * 0.06, 0);
    p.escala('cos', escXY, escY, escXY);
    p.escala('faldons', 1 + inflat * 0.72, 1, 1 + inflat * 0.72);
    p.rot('cap', -0.22 * inflat, trem, 0);
    p.pos('mandibula', 0, -0.028 * inflat, 0);
    p.rot('mandibula', 0.78 * inflat, 0, 0);
    p.rot('bracEsq', -2.1 * inflat - 0.3, 0, 0.55 + trem);
    p.rot('bracDret', -2.1 * inflat - 0.3, 0, -0.55 - trem);
  },

  [ANIM.FERIT](t, p) {
    const xoc = Math.exp(-t * 6);
    p.pos('maluc', 0, 0, -0.05 * xoc);
    p.rot('cos', -0.38 * xoc, Math.sin(t * 28) * 0.2 * xoc, 0);
    p.rot('mandibula', 0.45 * xoc, 0, 0);
    p.rot('bracEsq', -0.8 * xoc, 0, 0.65 * xoc);
    p.rot('bracDret', -0.8 * xoc, 0, -0.65 * xoc);
  },

  [ANIM.ESTABORNIT](t, p) {
    p.pos('maluc', 0, -0.075, 0);
    p.escala('cos', 1.25, 0.42, 1.25);
    p.rot('cos', 0.35, t * 1.4, 0);
    p.rot('cap', 0.28, Math.sin(t * 3) * 0.25, 0.2);
    p.rot('bracEsq', 0.2, 0, 0.85);
    p.rot('bracDret', 0.2, 0, -0.85);
  },

  [ANIM.DORMIR](t, p) {
    const resp = Math.sin(t * 2.0);
    p.pos('maluc', 0, -0.03 + resp * 0.012, 0.05);
    p.rot('cos', -1.12, 0, 0.14 + resp * 0.05);
    p.escala('cos', 1.12 + resp * 0.05, 0.72 - resp * 0.04, 1.12 + resp * 0.05);
    p.rot('cap', 0.38 + resp * 0.04, 0, 0.12);
    p.rot('bracEsq', -0.2, 0.35, 0.5);
    p.rot('bracDret', -0.2, -0.35, -0.5);
  },

  [ANIM.PENJAT](t, p) {
    const osc = Math.sin(t * 9.5);
    p.pos('maluc', 0, 0.02, 0);
    p.escala('cos', 0.88, 1.16, 0.88);
    p.rot('cos', 0.1, osc * 0.24, osc * 0.14);
    p.rot('faldons', 0.18, -osc * 0.3, -osc * 0.22);
    p.rot('mandibula', 0.38, 0, 0);
    p.rot('bracEsq', -2.35, 0, 0.28 + osc * 0.22);
    p.rot('bracDret', -2.35, 0, -0.28 + osc * 0.22);
  },

  [ANIM.CELEBRAR](t, p) {
    const f = t * 6.5;
    p.pos('maluc', 0, 0.04 + Math.abs(Math.sin(f)) * 0.06, 0);
    p.rot('cos', 0, Math.sin(f * 0.5) * 0.45, 0);
    p.rot('mandibula', 0.32, 0, 0);
    p.rot('bracEsq', -2.4, 0, 0.38 + Math.sin(f) * 0.2);
    p.rot('bracDret', -2.4, 0, -0.38 - Math.sin(f) * 0.2);
  },
};

/**
 * Crea una instància Visual completa de la Bubota.
 * @param {object} [opcions] Opcions ({ variant }).
 * @param {object} [equilibri] Dades d'equilibri del joc.
 * @returns {object} Interfície Visual del contracte.
 */
export function crearBubota({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.monstres?.bubota;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? 0.2;
  const idx = ((Math.abs(Math.round(variant)) || 0) % VARIANTS_BUBOTA.length);

  if (!cachePlantilles.has(idx)) {
    cachePlantilles.set(idx, construirPlantillaBubota(idx));
  }
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialTranslucent();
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
    anims: ANIMS_BUBOTA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'cos',
    offsetPortar: [0, 0.12, -0.12],
    escalaPortar: 0.95,
  });
}

/** Allibera les plantilles en memòria cau de la Bubota. */
export function alliberarBubota() {
  for (const p of cachePlantilles.values()) p.geometria.dispose();
  cachePlantilles.clear();
}
