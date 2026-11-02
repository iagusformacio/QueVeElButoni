/**
 * Models provisionals amb silueta pròpia per als tipus de L2, L3 i L4 encara no esculpits
 * al detall, així com un substitut segur per a qualsevol tipus desconegut.
 * Tots els mobles retornen un sol THREE.Mesh fusionat (50-400 triangles) llest per a instanciar.
 */
import * as THREE from 'three';
import { ANIM, BANDOL, CATEGORIA, CATEGORIA_DE_TIPUS, COLOR_BANDOL } from '../nucli/contracte.js';
import { CELDA_ATLES } from './textures.js';
import {
  obtenirMaterialCriatura,
  obtenirMaterialMoble,
  obtenirMaterialTranslucent,
  obtenirMaterialFlash,
} from './materials.js';
import {
  prepararPeca,
  fusionarGeometries,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from './esquelet.js';

const cacheCriatures = new Map();
const cacheObjectes = new Map();
const cacheMobles = new Map();

/** Receptes de silueta identificable a 20 caselles per als monstres (L2) i invasors (L3). */
const RECEPTES_CRIATURES = {
  bubota: { cos: 0x7a92a8, cap: 0x8ea6bc, acc: 'boira', translucent: true, ull: CELDA_ATLES.ULL_BRASA },
  quarantamaula: { cos: 0x543828, cap: 0x2c2224, acc: 'cresta', ample: 1.3 },
  home_del_sac: { cos: 0x5c422c, cap: 0xd8bda6, acc: 'sac_gegant' },
  bruixa: { cos: 0x241d29, cap: 0xd8beaa, acc: 'mocador_granera' },
  dimoni_xicotet: { cos: 0xc82e29, cap: 0xd63830, acc: 'forca', ull: CELDA_ATLES.ULL_GROC },
  moro_mussa: { cos: 0x9e1f32, cap: 0xd8ac88, acc: 'turbant_capa', ample: 1.18 },
  home_dels_nassos: { cos: 0x454e5e, cap: 0xe0b296, acc: 'molts_nassos', ample: 1.15 },
  drac_patriarca: { cos: 0x556b45, cap: 0x61784e, acc: 'caiman' },
  xiquet_fantasma: { cos: 0xf4f4f8, cap: 0xf8f8fc, acc: 'cubell_carabassa' },
  xiquet_carabassa: { cos: 0x24242c, cap: 0xff7b18, acc: 'espasa_plastic' },
  xiqueta_bruixeta: { cos: 0x622d86, cap: 0xe6be9e, acc: 'barret_basar' },
  monitora_esplai: { cos: 0x2f8a68, cap: 0xe2b898, acc: 'motxilla' },
  llauro_tractor: { cos: 0x3b5984, cap: 0xd8a47e, acc: 'tractor', ample: 1.3 },
  guiri_paella: { cos: 0xf2ede2, cap: 0xf0786c, acc: 'paella_xorico' },
  president_falla: { cos: 0x283248, cap: 0xdcb090, acc: 'banda_puret' },
  fallera_embutida: { cos: 0xc93b6b, cap: 0xe6be9e, acc: 'espoli_ventall', ample: 1.55 },
};

function construirPlantillaCriatura(tipus, alcada, bandol) {
  const rec = RECEPTES_CRIATURES[tipus] ?? {
    cos: COLOR_BANDOL[bandol] ?? 0x7b3fa0,
    cap: 0xe4c6a8,
    acc: 'cap',
  };
  const h = alcada;
  const amp = (rec.ample ?? 1) * h * 0.22;

  const espec = [
    { nom: 'arrel', pare: null, pos: [0, 0, 0] },
    { nom: 'cos', pare: 'arrel', pos: [0, h * 0.22, 0] },
    { nom: 'cap', pare: 'cos', pos: [0, h * 0.44, 0] },
    { nom: 'bracEsq', pare: 'cos', pos: [-amp * 1.05, h * 0.36, 0] },
    { nom: 'bracDret', pare: 'cos', pos: [amp * 1.05, h * 0.36, 0] },
    { nom: 'camaEsq', pare: 'arrel', pos: [-amp * 0.45, h * 0.22, 0] },
    { nom: 'camaDreta', pare: 'arrel', pos: [amp * 0.45, h * 0.22, 0] },
  ];
  const peces = [];
  const af = (os, geom) => peces.push({ os, geom });

  if (rec.acc === 'caiman') {
    // Silueta baixa i allargada de 4 potes per al Drac del Patriarca (alcada 0,6, llarg ~2 caselles)
    af('cos', prepararPeca(
      new THREE.CylinderGeometry(h * 0.3, h * 0.36, h * 1.65, 10, 3),
      rec.cos, CELDA_ATLES.PELL, { rot: [Math.PI / 2, 0, 0], pos: [0, h * 0.24, -h * 0.05], soroll: 0.008 }
    ));
    af('cap', prepararPeca(
      new THREE.ConeGeometry(h * 0.26, h * 0.82, 8, 2),
      rec.cap, CELDA_ATLES.PELL, { rot: [Math.PI / 2, 0, 0], pos: [0, -h * 0.14, h * 0.85] }
    ));
    for (const s of [-1, 1]) {
      af('cap', prepararPeca(
        new THREE.SphereGeometry(h * 0.05, 6, 5),
        0x72ff88, CELDA_ATLES.LLUM_MAGICA, { pos: [s * h * 0.14, -h * 0.02, h * 0.62], ombraBaix: 0 }
      ));
    }
    af('cos', prepararPeca(
      new THREE.ConeGeometry(h * 0.22, h * 1.05, 8, 2),
      rec.cos, CELDA_ATLES.PELL, { rot: [-Math.PI / 2 + 0.25, 0, 0], pos: [0, h * 0.26, -h * 1.15] }
    ));
    // Cresta d'escates i tros de corda trencada fins a h = 0.6
    for (let i = 0; i < 5; i++) {
      af('cos', prepararPeca(
        new THREE.ConeGeometry(h * 0.08, h * 0.2, 5),
        0x445836, CELDA_ATLES.PELL, { pos: [0, h * 0.64, h * (0.45 - i * 0.28)] }
      ));
    }
    for (const [os, sx, sz] of [['camaEsq', -1, 0.38], ['camaDreta', 1, 0.38], ['bracEsq', -1, -0.38], ['bracDret', 1, -0.38]]) {
      af(os, prepararPeca(
        new THREE.CylinderGeometry(h * 0.09, h * 0.1, h * 0.22, 7),
        rec.cos, CELDA_ATLES.PELL, { pos: [sx * h * 0.22, -h * 0.11, sz * h] }
      ));
    }
    return compilarPlantillaRigida(espec, peces);
  }

  // Cos base i extremitats (garantint >= 300 triangles per criatura)
  const esFalda = rec.acc === 'espoli_ventall' || rec.acc === 'mocador_granera' || rec.acc === 'boira';
  af('cos', prepararPeca(
    new THREE.CylinderGeometry(amp * 0.72, esFalda ? amp * 1.42 : amp * 0.96, h * 0.46, 10, 2),
    rec.cos, CELDA_ATLES.TELA, { pos: [0, h * 0.21, 0], soroll: h * 0.006 }
  ));
  af('cap', prepararPeca(
    new THREE.IcosahedronGeometry(h * 0.16, 1),
    rec.cap, CELDA_ATLES.PELL, { pos: [0, h * 0.14, 0] }
  ));
  for (const s of [-1, 1]) {
    af('cap', prepararPeca(
      new THREE.SphereGeometry(h * 0.032, 6, 5),
      0xffffff, rec.ull ?? CELDA_ATLES.ULL_GROC,
      { pos: [s * h * 0.06, h * 0.15, h * 0.135], modeUV: 'planarZ', margeUV: 1 / 64, ombraBaix: 0 }
    ));
  }
  for (const [os, s] of [['bracEsq', -1], ['bracDret', 1]]) {
    af(os, prepararPeca(
      new THREE.CylinderGeometry(h * 0.055, h * 0.05, h * 0.32, 7),
      rec.cos, CELDA_ATLES.TELA, { pos: [s * h * 0.02, -h * 0.14, 0] }
    ));
  }
  for (const os of ['camaEsq', 'camaDreta']) {
    af(os, prepararPeca(
      new THREE.CylinderGeometry(h * 0.065, h * 0.06, h * 0.22, 7),
      rec.acc === 'boira' ? rec.cos : 0x342824, CELDA_ATLES.PELL, { pos: [0, -h * 0.11, 0] }
    ));
  }

  // Tret distintiu de silueta segons el Bestiari
  if (rec.acc === 'cresta') {
    af('cap', prepararPeca(new THREE.BoxGeometry(h * 0.05, h * 0.16, h * 0.22), 0xd92626, CELDA_ATLES.PELL, { pos: [0, h * 0.28, 0] }));
    af('cap', prepararPeca(new THREE.ConeGeometry(h * 0.06, h * 0.16, 5), 0xf2be24, CELDA_ATLES.OS, { rot: [Math.PI / 2, 0, 0], pos: [0, h * 0.12, h * 0.2] }));
  } else if (rec.acc === 'sac_gegant') {
    af('cos', prepararPeca(new THREE.SphereGeometry(h * 0.28, 8, 6), 0xc49a62, CELDA_ATLES.ESPART, { escala: [1, 1.25, 0.95], pos: [0, h * 0.28, -h * 0.24] }));
  } else if (rec.acc === 'mocador_granera') {
    af('cap', prepararPeca(new THREE.ConeGeometry(h * 0.18, h * 0.16, 6), 0x1c1622, CELDA_ATLES.TELA, { pos: [0, h * 0.22, -h * 0.03] }));
    af('bracDret', prepararPeca(new THREE.CylinderGeometry(h * 0.02, h * 0.04, h * 0.65, 5), 0xc8a456, CELDA_ATLES.PALLA, { rot: [0.4, 0, 0], pos: [0, -h * 0.18, h * 0.1] }));
  } else if (rec.acc === 'forca') {
    for (const s of [-1, 1]) {
      af('cap', prepararPeca(new THREE.ConeGeometry(h * 0.035, h * 0.12, 5), 0xf0e2c4, CELDA_ATLES.OS, { pos: [s * h * 0.08, h * 0.28, 0] }));
    }
    af('bracDret', prepararPeca(new THREE.CylinderGeometry(h * 0.018, h * 0.018, h * 0.68, 5), 0x42281e, CELDA_ATLES.FUSTA, { pos: [0, 0, h * 0.12] }));
  } else if (rec.acc === 'turbant_capa') {
    af('cap', prepararPeca(new THREE.SphereGeometry(h * 0.21, 9, 7), 0xf4eee0, CELDA_ATLES.TELA, { escala: [1.1, 0.85, 1.1], pos: [0, h * 0.22, 0] }));
    af('cos', prepararPeca(new THREE.BoxGeometry(amp * 2.2, h * 0.58, h * 0.05), 0xb01e30, CELDA_ATLES.TELA, { pos: [0, h * 0.16, -amp * 0.85] }));
    af('bracDret', prepararPeca(new THREE.BoxGeometry(h * 0.03, h * 0.42, h * 0.08), 0xe6b83a, CELDA_ATLES.METALL, { rot: [0.7, 0, 0], pos: [0, -h * 0.2, h * 0.18] }));
  } else if (rec.acc === 'molts_nassos') {
    af('cap', prepararPeca(new THREE.CylinderGeometry(h * 0.14, h * 0.16, h * 0.18, 8), 0x26222a, CELDA_ATLES.TELA, { pos: [0, h * 0.28, 0] }));
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      af('cap', prepararPeca(new THREE.ConeGeometry(h * 0.035, h * 0.09, 4), 0xd98a72, CELDA_ATLES.PELL, { rot: [Math.PI / 2, a, 0], pos: [Math.sin(a) * h * 0.15, h * 0.13, Math.cos(a) * h * 0.15] }));
    }
  } else if (rec.acc === 'cubell_carabassa') {
    af('bracDret', prepararPeca(new THREE.SphereGeometry(h * 0.12, 7, 5), 0xff7b18, CELDA_ATLES.TELA, { pos: [0, -h * 0.26, h * 0.12] }));
  } else if (rec.acc === 'espasa_plastic') {
    af('bracDret', prepararPeca(new THREE.BoxGeometry(h * 0.04, h * 0.42, h * 0.06), 0x3ce068, CELDA_ATLES.METALL, { rot: [0.8, 0, 0], pos: [0, -h * 0.18, h * 0.18] }));
  } else if (rec.acc === 'barret_basar') {
    af('cap', prepararPeca(new THREE.ConeGeometry(h * 0.22, h * 0.26, 7), 0x6c2d96, CELDA_ATLES.TELA, { pos: [0, h * 0.3, 0] }));
  } else if (rec.acc === 'motxilla') {
    af('cos', prepararPeca(new THREE.BoxGeometry(amp * 1.4, h * 0.34, h * 0.2), 0xd9682b, CELDA_ATLES.TELA, { pos: [0, h * 0.26, -amp * 0.9] }));
  } else if (rec.acc === 'tractor') {
    af('arrel', prepararPeca(new THREE.BoxGeometry(h * 0.48, h * 0.28, h * 0.62), 0xc92a2a, CELDA_ATLES.METALL, { pos: [0, h * 0.16, 0.04] }));
  } else if (rec.acc === 'paella_xorico') {
    af('bracDret', prepararPeca(new THREE.CylinderGeometry(h * 0.18, h * 0.16, h * 0.04, 8), 0x383840, CELDA_ATLES.METALL, { pos: [0, -h * 0.22, h * 0.2] }));
  } else if (rec.acc === 'banda_puret') {
    af('cos', prepararPeca(new THREE.BoxGeometry(amp * 1.9, h * 0.42, amp * 1.5), 0x3b6ec9, CELDA_ATLES.TELA, { escala: [1.02, 0.22, 1.02], rot: [0, 0, 0.55], pos: [0, h * 0.22, 0] }));
  } else if (rec.acc === 'espoli_ventall') {
    af('cos', prepararPeca(new THREE.CylinderGeometry(amp * 0.85, amp * 1.65, h * 0.28, 10), 0xe298b8, CELDA_ATLES.BATA_FLORS, { pos: [0, h * 0.05, 0] }));
    af('bracDret', prepararPeca(new THREE.CylinderGeometry(h * 0.22, h * 0.02, h * 0.03, 7, 1, false, 0, Math.PI), 0xf5d66b, CELDA_ATLES.TELA, { rot: [0, 0, Math.PI / 2], pos: [h * 0.06, -h * 0.1, h * 0.18] }));
  }

  return compilarPlantillaRigida(espec, peces);
}

const ANIMS_SUSTITUT = {
  [ANIM.REPOS](t, p) {
    p.pos('cos', 0, Math.abs(Math.sin(t * 2.8)) * 0.01, 0);
    p.rot('cap', Math.sin(t * 2) * 0.05, Math.sin(t * 1.4) * 0.14, 0);
    p.rot('bracEsq', Math.sin(t * 2.4) * 0.08, 0, 0.06);
    p.rot('bracDret', -Math.sin(t * 2.4) * 0.08, 0, -0.06);
  },
  [ANIM.CAMINAR](t, p) {
    const s = Math.sin(t * 9.5);
    p.pos('arrel', 0, Math.abs(s) * 0.028, 0);
    p.rot('cos', 0.08, -s * 0.1, 0);
    p.rot('camaEsq', s * 0.6, 0, 0);
    p.rot('camaDreta', -s * 0.6, 0, 0);
    p.rot('bracEsq', -s * 0.55, 0, 0.08);
    p.rot('bracDret', s * 0.55, 0, -0.08);
  },
  [ANIM.ATACAR](t, p) {
    const colp = Math.sin(((t * 3) % 1) * Math.PI);
    p.rot('cos', colp * 0.32, -colp * 0.2, 0);
    p.rot('bracDret', -1.2 + colp * 1.65, 0, -0.1);
    p.rot('bracEsq', -colp * 0.35, 0, 0.15);
  },
  [ANIM.FERIT](t, p) {
    const d = Math.exp(-t * 3.5);
    p.rot('cos', -0.3 * d, Math.sin(t * 24) * 0.22 * d, 0);
    p.rot('cap', -0.2 * d, Math.sin(t * 24) * 0.35 * d, 0);
  },
  [ANIM.ESTABORNIT](t, p, ent) {
    const h = ent?._alcadaSust ?? 0.5;
    p.pos('arrel', 0, -h * 0.16, 0);
    p.rot('arrel', -1.35, 0, Math.sin(t * 2.5) * 0.08);
    p.rot('cap', 0.25, Math.sin(t * 3.5) * 0.28, 0);
  },
  [ANIM.PENJAT](t, p) {
    const s = Math.sin(t * 17);
    p.rot('cos', 0.12, Math.sin(t * 7) * 0.28, 0);
    p.rot('bracEsq', -1.7 + s * 0.4, 0, 0.35);
    p.rot('bracDret', -1.7 - s * 0.4, 0, -0.35);
    p.rot('camaEsq', s * 0.75, 0, 0);
    p.rot('camaDreta', -s * 0.75, 0, 0);
  },
};

function construirGeometriaObjecte(tipus) {
  if (cacheObjectes.has(tipus)) return cacheObjectes.get(tipus);
  const p = [];
  if (tipus === 'pila_caramels') {
    p.push(prepararPeca(new THREE.ConeGeometry(0.24, 0.18, 8), 0xffffff, CELDA_ATLES.CARAMELS, { pos: [0, 0.09, 0] }));
  } else if (tipus === 'bunyol') {
    p.push(prepararPeca(new THREE.TorusGeometry(0.11, 0.05, 6, 10), 0xd48832, CELDA_ATLES.PALLA, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.05, 0] }));
  } else if (tipus === 'planol') {
    p.push(prepararPeca(new THREE.BoxGeometry(0.32, 0.24, 0.32), 0x9c6e42, CELDA_ATLES.FUSTA, { pos: [0, 0.12, 0] }));
  } else if (tipus === 'paella_bruta') {
    p.push(prepararPeca(new THREE.CylinderGeometry(0.26, 0.22, 0.06, 10), 0x3a3a42, CELDA_ATLES.METALL, { pos: [0, 0.03, 0] }));
    p.push(prepararPeca(new THREE.CylinderGeometry(0.22, 0.22, 0.02, 8), 0xd9482b, CELDA_ATLES.SOCARRAT, { pos: [0, 0.055, 0] }));
  } else if (tipus === 'porta_fusta' || tipus === 'reixa_ferro') {
    const col = tipus === 'porta_fusta' ? 0x7c502e : 0x5c6470;
    const cel = tipus === 'porta_fusta' ? CELDA_ATLES.FUSTA : CELDA_ATLES.METALL;
    p.push(prepararPeca(new THREE.BoxGeometry(0.92, 0.92, 0.14), col, cel, { pos: [0, 0.46, 0] }));
  } else if (tipus === 'porta_apostols') {
    p.push(prepararPeca(new THREE.BoxGeometry(0.22, 0.95, 0.26), 0x8d8478, CELDA_ATLES.PEDRA, { pos: [-0.36, 0.475, 0] }));
    p.push(prepararPeca(new THREE.BoxGeometry(0.22, 0.95, 0.26), 0x8d8478, CELDA_ATLES.PEDRA, { pos: [0.36, 0.475, 0] }));
    p.push(prepararPeca(new THREE.ConeGeometry(0.55, 0.38, 4), 0x9e9486, CELDA_ATLES.PEDRA, { rot: [0, Math.PI / 4, 0], pos: [0, 0.88, 0] }));
    p.push(prepararPeca(new THREE.BoxGeometry(0.5, 0.78, 0.08), 0xff8a1f, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.39, 0] }));
  } else if (tipus === 'drac_penjat') {
    p.push(prepararPeca(new THREE.CylinderGeometry(0.14, 0.18, 0.82, 7), 0x5d7049, CELDA_ATLES.PELL, { pos: [0, 0.44, 0] }));
    p.push(prepararPeca(new THREE.CylinderGeometry(0.02, 0.02, 0.2, 5), 0xc8ad78, CELDA_ATLES.ESPART, { pos: [0, 0.88, 0] }));
  } else if (CATEGORIA_DE_TIPUS[tipus] === CATEGORIA.TRAMPA) {
    p.push(prepararPeca(new THREE.CylinderGeometry(0.32, 0.36, 0.06, 8), 0x524c56, CELDA_ATLES.METALL, { pos: [0, 0.03, 0] }));
    p.push(prepararPeca(new THREE.CylinderGeometry(0.09, 0.11, 0.22, 7), 0xd43228, CELDA_ATLES.SOCARRAT, { pos: [0, 0.14, 0] }));
  } else if (CATEGORIA_DE_TIPUS[tipus] === CATEGORIA.PROJECTIL) {
    const col = tipus === 'projectil_mal_ull' ? 0x48ff6a : tipus === 'projectil_caramel' ? 0xff5ca8 : 0xd8a868;
    p.push(prepararPeca(new THREE.IcosahedronGeometry(0.1, 0), col, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.1, 0] }));
  } else {
    p.push(prepararPeca(new THREE.OctahedronGeometry(0.18, 0), 0xb873f0, CELDA_ATLES.PEDRA, { pos: [0, 0.18, 0] }));
  }
  const fusio = fusionarGeometries(p);
  cacheObjectes.set(tipus, fusio);
  return fusio;
}

/**
 * Crea un Visual substitut per a qualsevol tipus del contracte (o desconegut).
 */
export function crearSustitutVisual(tipus, { bandol = BANDOL.MONSTRES } = {}, equilibri = {}) {
  const cat = CATEGORIA_DE_TIPUS[tipus];
  if (cat === CATEGORIA.MONSTRE || cat === CATEGORIA.HEROI) {
    const taula = cat === CATEGORIA.HEROI ? equilibri?.herois : equilibri?.monstres;
    const alcada = taula?.[tipus]?.alcada ?? (cat === CATEGORIA.HEROI ? 0.55 : 0.6);
    const radi = taula?.[tipus]?.radi ?? alcada * 0.3;
    const clau = `${tipus}:${alcada.toFixed(2)}:${bandol}`;
    if (!cacheCriatures.has(clau)) {
      cacheCriatures.set(clau, construirPlantillaCriatura(tipus, alcada, bandol));
    }
    const rec = RECEPTES_CRIATURES[tipus];
    const mat = rec?.translucent ? obtenirMaterialTranslucent() : obtenirMaterialCriatura();
    const inst = instanciarPlantillaRigida(cacheCriatures.get(clau), mat);
    const ctrl = crearControladorVisual({
      grup: inst.grup,
      malla: inst.malla,
      esquelet: inst.esquelet,
      ossos: inst.ossos,
      especOssos: cacheCriatures.get(clau).especOssos,
      anims: ANIMS_SUSTITUT,
      alcada,
      radi,
      materialBase: mat,
      osPortar: 'cos',
      offsetPortar: [0, alcada * 0.25, -radi * 0.85],
    });
    const actBase = ctrl.actualitzar;
    ctrl.actualitzar = (dt, ent = {}) => {
      ent._alcadaSust = alcada;
      actBase(dt, ent);
    };
    return ctrl;
  }

  // Objectes, trampes, portes, projectils, decorat o tipus desconegut
  const geom = construirGeometriaObjecte(tipus);
  const matBase = obtenirMaterialCriatura();
  const malla = new THREE.Mesh(geom, matBase);
  const grup = new THREE.Group();
  grup.add(malla);
  const caixa = geom.boundingBox;
  const alcada = caixa ? Math.max(0.15, caixa.max.y - caixa.min.y) : 0.3;
  let t = 0;
  let flashT = 0;

  return {
    objecte: grup,
    alcada,
    radi: 0.22,
    actualitzar(dt, ent = {}) {
      const d = Math.max(0, Math.min(0.2, dt || 0));
      t += d * (ent?.animVel ?? 1);
      if (CATEGORIA_DE_TIPUS[tipus] === CATEGORIA.PROJECTIL) {
        malla.rotation.y = t * 6;
      }
      if (flashT > 0) {
        flashT -= d;
        if (flashT <= 0) malla.material = matBase;
      }
    },
    flash(color = 0xfff0c8) {
      flashT = 0.14;
      malla.material = obtenirMaterialFlash(color);
    },
    destruir() {
      malla.material = matBase;
    },
  };
}

function construirGeometriaMoble(nom) {
  const p = [];
  const cil = (rt, rb, h, seg, col, cel, pos, rot) =>
    p.push(prepararPeca(new THREE.CylinderGeometry(rt, rb, h, seg), col, cel, { pos, rot }));
  const cax = (w, h, d, col, cel, pos, rot) =>
    p.push(prepararPeca(new THREE.BoxGeometry(w, h, d), col, cel, { pos, rot }));

  if (nom === 'perola') {
    // Cor del cau (3x3): perol de coure gegant ple de caramels i llum morada
    cil(0.95, 1.08, 0.14, 12, 0x3b2a34, CELDA_ATLES.PEDRA, [0, 0.07, 0]);
    cil(1.08, 0.78, 0.76, 14, 0xb8733a, CELDA_ATLES.METALL, [0, 0.5, 0]);
    p.push(prepararPeca(new THREE.TorusGeometry(1.06, 0.07, 6, 14), 0xc98448, CELDA_ATLES.METALL, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.86, 0] }));
    p.push(prepararPeca(new THREE.ConeGeometry(0.96, 0.34, 12), 0xd8a8ff, CELDA_ATLES.CARAMELS, { pos: [0, 0.96, 0], ombraBaix: 0.05 }));
  } else if (nom === 'pou') {
    // Portal de monstres (3x3): pou antic de pedra amb corriola, galleda i llum verda
    cil(1.02, 1.08, 0.56, 12, 0x7c7670, CELDA_ATLES.PEDRA, [0, 0.28, 0]);
    cil(0.82, 0.82, 0.06, 12, 0x48ff92, CELDA_ATLES.LLUM_MAGICA, [0, 0.48, 0]);
    cax(0.12, 0.95, 0.12, 0x6e4a2c, CELDA_ATLES.FUSTA, [-0.88, 0.98, 0]);
    cax(0.12, 0.95, 0.12, 0x6e4a2c, CELDA_ATLES.FUSTA, [0.88, 0.98, 0]);
    cax(1.96, 0.12, 0.16, 0x6e4a2c, CELDA_ATLES.FUSTA, [0, 1.44, 0]);
    cil(0.14, 0.11, 0.22, 8, 0x855a34, CELDA_ATLES.FUSTA, [0, 0.96, 0]);
  } else if (nom === 'jac_palla') {
    cax(0.76, 0.08, 0.58, 0x7a5430, CELDA_ATLES.ESPART, [0, 0.04, 0]);
    cil(0.32, 0.38, 0.1, 8, 0xdfc05e, CELDA_ATLES.PALLA, [0, 0.11, 0]);
    cax(0.28, 0.09, 0.18, 0xe8dec8, CELDA_ATLES.TELA, [0, 0.14, -0.16]);
  } else if (nom === 'forn_bunyols') {
    cil(0.38, 0.42, 0.36, 10, 0x9e5236, CELDA_ATLES.SOCARRAT, [0, 0.18, 0]);
    cil(0.4, 0.32, 0.18, 10, 0x34343c, CELDA_ATLES.METALL, [0, 0.42, 0]);
    cil(0.34, 0.34, 0.04, 10, 0xe6a832, CELDA_ATLES.PALLA, [0, 0.5, 0]);
  } else if (nom === 'sac_jute') {
    p.push(prepararPeca(new THREE.SphereGeometry(0.26, 9, 7), 0xc69c63, CELDA_ATLES.ESPART, { escala: [1.05, 1.15, 1.05], pos: [0, 0.26, 0] }));
    cil(0.14, 0.08, 0.12, 8, 0xd4ad74, CELDA_ATLES.ESPART, [0, 0.52, 0]);
    cil(0.11, 0.11, 0.05, 7, 0xffffff, CELDA_ATLES.CARAMELS, [0, 0.58, 0]);
  } else if (nom === 'paret_trinquet') {
    cax(0.86, 0.82, 0.16, 0xdcd6ca, CELDA_ATLES.PEDRA, [0, 0.41, -0.25]);
    cax(0.88, 0.05, 0.18, 0xc93028, CELDA_ATLES.SOCARRAT, [0, 0.44, -0.25]);
    p.push(prepararPeca(new THREE.SphereGeometry(0.06, 7, 6), 0xf4efe4, CELDA_ATLES.PELL, { pos: [0.1, 0.06, 0.1] }));
  } else if (nom === 'prestatgeria') {
    cax(0.76, 0.86, 0.28, 0x6e4828, CELDA_ATLES.FUSTA, [0, 0.43, 0]);
    cax(0.66, 0.16, 0.22, 0xb53c32, CELDA_ATLES.TELA, [0, 0.26, 0.04]);
    cax(0.64, 0.16, 0.22, 0x3b629b, CELDA_ATLES.TELA, [0, 0.52, 0.04]);
    cax(0.62, 0.15, 0.22, 0x428a58, CELDA_ATLES.TELA, [0, 0.74, 0.04]);
    cil(0.06, 0.08, 0.14, 7, 0xe8dec6, CELDA_ATLES.OS, [0.22, 0.93, 0]);
  } else if (nom === 'banc_taller') {
    cax(0.82, 0.08, 0.52, 0x8a5b34, CELDA_ATLES.FUSTA, [0, 0.44, 0]);
    for (const [lx, lz] of [[-0.34, -0.2], [0.34, -0.2], [-0.34, 0.2], [0.34, 0.2]]) {
      cax(0.08, 0.42, 0.08, 0x684324, CELDA_ATLES.FUSTA, [lx, 0.21, lz]);
    }
    cil(0.08, 0.1, 0.18, 7, 0xd43228, CELDA_ATLES.SOCARRAT, [0.18, 0.56, 0]);
  } else if (nom === 'cadira_raco') {
    cil(0.22, 0.22, 0.05, 8, 0xd8b862, CELDA_ATLES.PALLA, [0, 0.28, 0]);
    for (const [lx, lz] of [[-0.14, -0.14], [0.14, -0.14], [-0.14, 0.14], [0.14, 0.14]]) {
      cil(0.025, 0.025, 0.28, 5, 0x7c522c, CELDA_ATLES.FUSTA, [lx, 0.14, lz]);
    }
    cax(0.32, 0.34, 0.04, 0x7c522c, CELDA_ATLES.FUSTA, [0, 0.46, -0.15]);
  } else if (nom === 'barra_bar') {
    cax(0.86, 0.56, 0.38, 0x784a28, CELDA_ATLES.FUSTA, [0, 0.28, 0]);
    cax(0.92, 0.06, 0.44, 0xb88652, CELDA_ATLES.FUSTA, [0, 0.58, 0]);
    cil(0.06, 0.09, 0.16, 7, 0xd8ecff, CELDA_ATLES.METALL, [-0.18, 0.68, 0]);
    cil(0.05, 0.04, 0.1, 7, 0x4b2b18, CELDA_ATLES.SOCARRAT, [0.18, 0.65, 0]);
  } else if (nom === 'torxa') {
    cax(0.08, 0.16, 0.14, 0x3b3d44, CELDA_ATLES.METALL, [0, 0.08, -0.04]);
    cil(0.045, 0.025, 0.34, 7, 0x6e4828, CELDA_ATLES.FUSTA, [0, 0.22, 0.04], [0.28, 0, 0]);
    p.push(prepararPeca(new THREE.ConeGeometry(0.075, 0.18, 7), 0xffb048, CELDA_ATLES.LLUM_MAGICA, { pos: [0, 0.44, 0.09], ombraBaix: 0 }));
  } else if (nom === 'columna_romana') {
    cax(0.52, 0.12, 0.52, 0xbab0a0, CELDA_ATLES.PEDRA, [0, 0.06, 0]);
    cil(0.19, 0.22, 0.72, 10, 0xcac0b0, CELDA_ATLES.PEDRA, [0, 0.48, 0]);
    cax(0.48, 0.1, 0.48, 0xbab0a0, CELDA_ATLES.PEDRA, [0, 0.89, 0]);
  } else if (nom === 'micalet') {
    // Campanar octogonal gòtic de València
    cil(0.38, 0.44, 0.9, 8, 0x9b9080, CELDA_ATLES.PEDRA, [0, 0.45, 0]);
    cil(0.34, 0.38, 0.55, 8, 0xa89d8c, CELDA_ATLES.PEDRA, [0, 1.18, 0]);
    cil(0.16, 0.18, 0.28, 8, 0x7c7468, CELDA_ATLES.METALL, [0, 1.58, 0]);
  } else {
    cil(0.24, 0.26, 0.36, 12, 0x8a6a4a, CELDA_ATLES.FUSTA, [0, 0.18, 0]);
    cil(0.26, 0.26, 0.05, 10, 0x6e5034, CELDA_ATLES.METALL, [0, 0.38, 0]);
  }

  const fusio = fusionarGeometries(p);
  // Assegurar que la base repose exactament a y = 0
  if (fusio.boundingBox && Math.abs(fusio.boundingBox.min.y) > 1e-4) {
    fusio.translate(0, -fusio.boundingBox.min.y, 0);
    fusio.computeBoundingBox();
  }
  return fusio;
}

/**
 * Crea un moble estàtic com un sol THREE.Mesh fusionat amb un sol material compartit.
 * @param {string} nom Nom del moble dins de MOBLE.
 * @returns {THREE.Mesh}
 */
export function crearSustitutMoble(nom) {
  const clau = nom || 'generic';
  if (!cacheMobles.has(clau)) {
    cacheMobles.set(clau, construirGeometriaMoble(clau));
  }
  return new THREE.Mesh(cacheMobles.get(clau), obtenirMaterialMoble());
}

/** Allibera totes les geometries de substituts en memòria cau. */
export function alliberarSustituts() {
  for (const p of cacheCriatures.values()) p.geometria.dispose();
  cacheCriatures.clear();
  for (const g of cacheObjectes.values()) g.dispose();
  cacheObjectes.clear();
  for (const g of cacheMobles.values()) g.dispose();
  cacheMobles.clear();
}
