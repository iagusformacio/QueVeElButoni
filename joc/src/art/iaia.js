/**
 * Model 3D de la IAIA AMPARO, des de la seua fitxa (`recursos/iaia/iaia_cos_sencer.png`).
 * V-13 · R16.2 · acte 2 de la introducció cinematogràfica.
 *
 * La fitxa, punt per punt:
 *  - dona gran, uns setanta anys, espatla una mica carregada;
 *  - cabell blanc recollit amb un monyo alt al clatell, dos flocs solts a les orelles;
 *  - arracades de cercle d'or, ulls castanys, celles fines, arrugues de riure;
 *  - somriure càlid, llavis prims;
 *  - **rebequeta de llana malva** oberta, amb canalé i botons; mànigues fins al colze;
 *  - **bata de flors** (blau fosc amb flors roges, grogues i taronges) que arriba a mig tou;
 *  - **faldilla fosca** baix de la bata;
 *  - espardenyes de careta, gastades.
 *
 * Anatomia (unitats del món, 1,02 d'alt — una dona adulta de veritat):
 *   peus 0,00–0,05 · cames 0,04–0,54 · maluc 0,54 · cintura 0,66 · pit 0,78
 *   espatles 0,86 · coll 0,88 · mentó 0,90 · cap 0,90–1,02 (6,8 caps d'alt)
 *
 * No gasta cap textura nova: tot ix de l'atles de criatures (PEL, PELL, TELA, BATA_FLORS,
 * OS, METALL, RELLOTGE) i del material compartit, així que **afig 0 draw calls**.
 *
 * API: `crearIaia({}, equilibri)` torna un Visual del contracte amb les animacions
 * `repos`, `caminar`, `especial` (alça l'espelma) i `celebrar` (saluda).
 * `crearEspelma()` i `crearEscala()` són l'attrezzo de la cinemàtica.
 */
import * as THREE from 'three';
import { ANIM } from '../nucli/contracte.js';
import { CELDA_ATLES } from './textures.js';
import { obtenirMaterialCriatura } from './materials.js';
import {
  prepararPeca,
  tubCorbat,
  compilarPlantillaRigida,
  instanciarPlantillaRigida,
  crearControladorVisual,
} from './esquelet.js';

/** Altura canònica del model (unitats de món). */
const ALCADA_CANONICA = 1.02;
const RADI_CANONIC = 0.24;

/**
 * Paleta de la fitxa. `vestit` i `faldilla` van damunt de cel·les de l'atles que ja tenen
 * dibuix (flors i llana), per això són tan clares: el color de vèrtex MULTIPLICA la textura.
 */
const PALETA_IAIA = Object.freeze({
  pell: 0xe8c4a8,
  pellOmbra: 0xd6ab8c,
  cabell: 0xe8e6e0,
  cabellOmbra: 0xc4c2bc,
  rebequeta: 0x9a6f8e,
  rebequetaFosca: 0x7a5570,
  rebequetaVora: 0xc79bb5,
  vestit: 0xd6cde0,
  faldilla: 0x6d5c72,
  cinta: 0x3d2f45,
  sabata: 0x7a6049,
  sabataSola: 0x3e2f24,
  or: 0xd9b45a,
  llavi: 0xa8586a,
  celles: 0xd8d5cf,
  ull: 0x4a3325,
});

/** Ossos. Les posicions són les anatòmiques dalt descrites. */
const ESPEC_OSSOS = [
  { nom: 'arrel', pare: null, pos: [0, 0, 0] },
  { nom: 'maluc', pare: 'arrel', pos: [0, 0.500, 0] },
  { nom: 'faldilla', pare: 'maluc', pos: [0, 0, 0] },
  { nom: 'cos', pare: 'maluc', pos: [0, 0, 0] },
  { nom: 'pit', pare: 'cos', pos: [0, 0.160, 0] },
  { nom: 'coll', pare: 'pit', pos: [0, 0.140, 0.004] },
  { nom: 'cap', pare: 'coll', pos: [0, 0.030, 0.006] },
  { nom: 'monyo', pare: 'cap', pos: [0, 0.112, -0.056] },
  { nom: 'bracEsq', pare: 'pit', pos: [-0.112, 0.092, 0.002], rot: [0.05, 0, 0.10] },
  { nom: 'avantbracEsq', pare: 'bracEsq', pos: [0, -0.118, 0.004], rot: [-0.44, 0, -0.06] },
  { nom: 'maEsq', pare: 'avantbracEsq', pos: [0, -0.105, 0.008] },
  { nom: 'bracDret', pare: 'pit', pos: [0.112, 0.092, 0.002], rot: [0.02, 0, -0.10] },
  { nom: 'avantbracDret', pare: 'bracDret', pos: [0, -0.118, 0.004], rot: [-0.52, 0, 0.06] },
  { nom: 'maDret', pare: 'avantbracDret', pos: [0, -0.105, 0.008] },
  { nom: 'camaEsq', pare: 'maluc', pos: [-0.052, -0.020, 0] },
  { nom: 'camaDreta', pare: 'maluc', pos: [0.052, -0.020, 0] },
];

/** Cama: de la cuixa (a l'altura del maluc) fins al tou. Local a l'os de la cama. */
const CAMA_PERFIL = [
  new THREE.Vector2(0.001, -0.440),
  new THREE.Vector2(0.029, -0.438),
  new THREE.Vector2(0.032, -0.360),
  new THREE.Vector2(0.035, -0.260),
  new THREE.Vector2(0.040, -0.150),
  new THREE.Vector2(0.047, -0.050),
  new THREE.Vector2(0.052, 0.010),
  new THREE.Vector2(0.001, 0.030),
];

/** Faldilla: cau de la cintura (0,66) fins mig tou (0,20). Local a l'os de la faldilla. */
const FALDILLA_PERFIL = [
  new THREE.Vector2(0.001, -0.245),
  new THREE.Vector2(0.152, -0.243),
  new THREE.Vector2(0.153, -0.210),
  new THREE.Vector2(0.146, -0.160),
  new THREE.Vector2(0.134, -0.100),
  new THREE.Vector2(0.122, -0.040),
  new THREE.Vector2(0.110, 0.020),
  new THREE.Vector2(0.101, 0.080),
  new THREE.Vector2(0.098, 0.120),
  new THREE.Vector2(0.001, 0.130),
];

/** Tors de la bata, local a l'os `cos` (que naix al maluc, 0,54). */
const TORS_PERFIL = [
  new THREE.Vector2(0.001, 0.020),
  new THREE.Vector2(0.094, 0.024),
  new THREE.Vector2(0.093, 0.070),
  new THREE.Vector2(0.090, 0.120),
  new THREE.Vector2(0.093, 0.170),
  new THREE.Vector2(0.100, 0.230),
  new THREE.Vector2(0.096, 0.280),
  new THREE.Vector2(0.078, 0.315),
  new THREE.Vector2(0.001, 0.325),
];

/* ───────────────────────── atles propi de la Iaia ───────────────────── */

/**
 * L'atles de criatures té cel·les de 16 px: en un cos d'1 m, cada píxel fa dos dits i les
 * flors de la bata es tornen taques. Per això la Iaia es pinta el seu propi atles de 256 px
 * (4×4 cel·les de 64) — mateixa reixeta, així `prepararPeca` no canvia, però amb prou
 * resolució per a la càmera de la cinemàtica.
 */
const CEL = Object.freeze({
  pell: [0, 0],
  pellOmbra: [1, 0],
  llana: [2, 0],
  bata: [3, 0],
  faldilla: [0, 1],
  cabell: [1, 1],
  cabellOmbra: [2, 1],
  espart: [3, 1],
  or: [0, 2],
  ull: [1, 2],
  sabata: [2, 2],
  cinta: [3, 2],
});

const COSTAT_ATLES_IAIA = 256;

function cel·la(canv, col, fila) {
  return { x: col * 64, y: fila * 64 };
}

function pintarAtlesIaia() {
  const L = COSTAT_ATLES_IAIA;
  const canv = document.createElement('canvas');
  canv.width = L; canv.height = L;
  const g = canv.getContext('2d');
  g.imageSmoothingEnabled = true;

  const zona = (col, fila) => ({ x: col * 64, y: fila * 64 });

  /** Ompli una cel·la amb un color base i un gra fi. */
  const base = (col, fila, color, gra = 6, graColor = 'rgba(0,0,0,0.10)') => {
    const { x, y } = zona(col, fila);
    g.fillStyle = color; g.fillRect(x, y, 64, 64);
    if (gra > 0) {
      g.fillStyle = graColor;
      for (let i = 0; i < 64 * 2.2; i++) {
        const px = x + Math.random() * 64;
        const py = y + Math.random() * 64;
        g.fillRect(px, py, gra / 6, gra / 6);
      }
    }
  };

  /* [0,0] PELL: creïlla càlida amb piga i arrugues fines. */
  base(0, 0, '#e8c4a8', 10, 'rgba(196,138,104,0.22)');
  g.strokeStyle = 'rgba(180,120,92,0.20)'; g.lineWidth = 0.9;
  for (let i = 0; i < 16; i++) {
    const { x: x0, y: y0 } = zona(0, 0);
    g.beginPath();
    g.moveTo(x0 + Math.random() * 64, y0 + Math.random() * 64);
    g.lineTo(x0 + Math.random() * 64, y0 + Math.random() * 64);
    g.stroke();
  }

  /* [1,0] PELL A L'OMBRA: cuixes i clatell. */
  base(1, 0, '#d9b192', 10, 'rgba(160,106,80,0.22)');

  /* [2,0] LLANA MALVA: canalé vertical de la rebequeta. */
  {
    const { x, y } = zona(2, 0);
    g.fillStyle = '#9a6f8e'; g.fillRect(x, y, 64, 64);
    for (let px = 0; px < 64; px += 4) {
      g.fillStyle = px % 8 === 0 ? 'rgba(255,235,248,0.12)' : 'rgba(60,32,52,0.16)';
      g.fillRect(x + px, y, 2, 64);
    }
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 90; i++) g.fillRect(x + Math.random() * 64, y + Math.random() * 64, 1, 1);
  }

  /* [3,0] BATA DE FLORS: blau de nit amb un ram menut i espés (la cel·la s'estira per tot el cos). */
  {
    const { x, y } = zona(3, 0);
    g.fillStyle = '#33506e'; g.fillRect(x, y, 64, 64);
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 160; i++) g.fillRect(x + Math.random() * 64, y + Math.random() * 64, 1, 1);
    const paletes = [
      ['#c2453f', '#e8a0a0'],
      ['#d9a03a', '#f6e0a0'],
      ['#c86a35', '#f0c090'],
      ['#a8384a', '#d88f9c'],
    ];
    let k = 0;
    for (let fy = 4; fy < 64; fy += 9) {
      for (let fx = 4; fx < 64; fx += 9) {
        const jx = fx + (k % 3) * 1.2, jy = fy + ((k >> 1) % 3) * 1.1;
        const [c1, c2] = paletes[k % 4];
        // fulles
        g.fillStyle = 'rgba(104,150,110,0.80)';
        g.beginPath(); g.ellipse(x + jx + 1.8, y + jy + 1.8, 2.0, 1.1, 0.8, 0, Math.PI * 2); g.fill();
        // pètals (5)
        g.fillStyle = c1;
        for (let q = 0; q < 5; q++) {
          const a = (q / 5) * Math.PI * 2 + k;
          g.beginPath();
          g.ellipse(x + jx + Math.cos(a) * 1.35, y + jy + Math.sin(a) * 1.35, 1.25, 1.0, a, 0, Math.PI * 2);
          g.fill();
        }
        g.fillStyle = c2;
        g.beginPath(); g.arc(x + jx, y + jy, 0.75, 0, Math.PI * 2); g.fill();
        k++;
      }
    }
  }

  /* [0,1] FALDILLA: sarja fosca amb una vora clara a baix. */
  {
    const { x, y } = zona(0, 1);
    g.fillStyle = '#5d4a63'; g.fillRect(x, y, 64, 64);
    g.strokeStyle = 'rgba(30,18,34,0.30)'; g.lineWidth = 1;
    for (let i = -64; i < 128; i += 6) {
      g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i + 64, y + 64); g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,0.05)';
    for (let i = 0; i < 70; i++) g.fillRect(x + Math.random() * 64, y + Math.random() * 64, 1, 1);
  }

  /* [1,1] CABELL BLANC: metxes fines. */
  {
    const { x, y } = zona(1, 1);
    g.fillStyle = '#e6e4de'; g.fillRect(x, y, 64, 64);
    for (let i = 0; i < 90; i++) {
      const px = x + Math.random() * 64;
      g.strokeStyle = Math.random() > 0.5 ? 'rgba(168,166,160,0.35)' : 'rgba(255,255,255,0.55)';
      g.lineWidth = 0.8;
      g.beginPath();
      g.moveTo(px, y);
      g.bezierCurveTo(px + (Math.random() - 0.5) * 6, y + 20, px + (Math.random() - 0.5) * 6, y + 44, px + (Math.random() - 0.5) * 4, y + 64);
      g.stroke();
    }
  }

  /* [2,1] CABELL A L'OMBRA: la nuca. */
  base(2, 1, '#c9c7c1', 12, 'rgba(120,118,112,0.22)');

  /* [3,1] ESPART: sola d'espardenya. */
  {
    const { x, y } = zona(3, 1);
    g.fillStyle = '#b9a276'; g.fillRect(x, y, 64, 64);
    g.strokeStyle = 'rgba(120,100,66,0.55)'; g.lineWidth = 1.4;
    for (let i = 0; i < 64; i += 5) { g.beginPath(); g.moveTo(x, y + i); g.lineTo(x + 64, y + i); g.stroke(); }
    g.strokeStyle = 'rgba(232,220,190,0.45)'; g.lineWidth = 1;
    for (let i = 0; i < 64; i += 5) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i, y + 64); g.stroke(); }
  }

  /* [0,2] OR: arracades i anell. */
  {
    const { x, y } = zona(0, 2);
    g.fillStyle = '#d9b45a'; g.fillRect(x, y, 64, 64);
    g.fillStyle = 'rgba(255,240,190,0.55)';
    g.beginPath(); g.ellipse(x + 22, y + 20, 9, 5, -0.5, 0, Math.PI * 2); g.fill();
  }

  /* [1,2] ULL / LLUM: castany fosc. */
  base(1, 2, '#3d2a1c', 8, 'rgba(0,0,0,0.35)');

  /* [2,2] SABATA DE ROBA: lona gastada. */
  base(2, 2, '#8a6f52', 14, 'rgba(52,38,24,0.28)');

  /* [0,3] BLANC: escleròtiques i brillantor de l'ull. */
  base(0, 3, '#fbfaf7', 0);
  /* [1,3] LLAVI: rosa apagat de iaia. */
  base(1, 3, '#b5717e', 8, 'rgba(120,58,70,0.20)');
  /* [2,3] CELLA: blanc brut de cabell gran. */
  base(2, 3, '#e9e6df', 10, 'rgba(168,164,156,0.20)');
  /* [3,3] BLANC brut de recanvi. */
  base(3, 3, '#f3f1ec', 6, 'rgba(150,146,138,0.16)');

  /* [3,2] CINTA I CINTURA: gris fosc de dol. */
  {
    const { x, y } = zona(3, 2);
    g.fillStyle = '#3a2f42'; g.fillRect(x, y, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.10)'; g.lineWidth = 1;
    for (let i = 0; i < 64; i += 3) { g.beginPath(); g.moveTo(x + i, y); g.lineTo(x + i, y + 64); g.stroke(); }
  }

  const tex = new THREE.CanvasTexture(canv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 4;
  tex.name = 'atles_iaia_v13';
  return tex;
}

let atlesIaia = null;
let materialIaia = null;
const cachePlantilles = new Map();

/**
 * Material de la Iaia: còpia del de criatura (vertexColors + emissiu de màgia) però amb
 * **l'atles propi**, sense emissiu (la màgia no li escau) i amb una mica més de rugositat
 * perquè la llana i la sarja no facen brillantor de plàstic.
 */
function obtenirMaterialIaia() {
  if (materialIaia) return materialIaia;
  if (!atlesIaia) atlesIaia = pintarAtlesIaia();
  materialIaia = obtenirMaterialCriatura({ suau: true }).clone();
  materialIaia.name = 'material_iaia_v13';
  materialIaia.map = atlesIaia;
  materialIaia.emissiveMap = null;
  materialIaia.emissive = new THREE.Color(0x000000);
  materialIaia.emissiveIntensity = 0;
  materialIaia.roughness = 0.80;
  materialIaia.metalness = 0.02;
  return materialIaia;
}

/**
 * Arc de revolució: com un `LatheGeometry`, però només un tros de volta (per a la rebequeta
 * oberta) i amb UVs 0..1 perquè la textura hi caiga bé.
 */
function arcPerfil(perfil, thetaInici, thetaLlarg, segments = 26) {
  const pos = [];
  const uv = [];
  const idx = [];
  const n = perfil.length;
  for (let j = 0; j <= segments; j++) {
    const a = thetaInici + (j / segments) * thetaLlarg;
    const sa = Math.sin(a);
    const ca = Math.cos(a);
    for (let i = 0; i < n; i++) {
      pos.push(perfil[i].x * sa, perfil[i].y, perfil[i].x * ca);
      uv.push(j / segments, i / (n - 1));
    }
  }
  for (let j = 0; j < segments; j++) {
    for (let i = 0; i < n - 1; i++) {
      const a0 = j * n + i;
      const a1 = (j + 1) * n + i;
      idx.push(a0, a0 + 1, a1, a0 + 1, a1 + 1, a1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

/* ─────────────────────────────── peces ─────────────────────────────── */

function construirPlantillaIaia() {
  const peces = [];
  const afegir = (os, geom) => peces.push({ os, geom });

  /* Tints: casi blancs. El COLOR viu a l'atles; els vèrtexs només matisen. */
  const T = {
    pell: 0xfff8f2,
    pellOmbra: 0xf0e2da,
    cabell: 0xfffefc,
    cabellOmbra: 0xe6e2dc,
    llana: 0xfffbff,
    llanaVora: 0xf6e8f2,
    bata: 0xffffff,
    faldilla: 0xfbf8fc,
    cinta: 0xf4f0f6,
    sabata: 0xfff6ea,
    sola: 0xd9cdb6,
    or: 0xfff4d2,
    llavi: 0xffffff,
    cella: 0xf2f0eb,
    blanc: 0xffffff,
  };

  /* ── 1 · CAMES I ESPARDENYES ─────────────────────────────────────────── */
  for (const [os, signe] of [['camaEsq', -1], ['camaDreta', 1]]) {
    afegir(os, prepararPeca(
      new THREE.LatheGeometry(CAMA_PERFIL, 16),
      T.pellOmbra,
      CEL.pellOmbra,
      { pos: [signe * 0.001, 0, 0], ombraBaix: 0.26 },
    ));
    // Espardenya: sola d'espart, empenya de lona, punta rodona.
    afegir(os, prepararPeca(
      new THREE.BoxGeometry(0.066, 0.016, 0.122),
      T.sola,
      CEL.espart,
      { pos: [signe * 0.003, -0.452, 0.022], soroll: 0.0010, llavor: 41 + signe, ombraBaix: 0.08 },
    ));
    afegir(os, prepararPeca(
      new THREE.SphereGeometry(0.033, 16, 11),
      T.sabata,
      CEL.sabata,
      { escala: [0.98, 0.40, 1.66], pos: [signe * 0.003, -0.441, 0.034], ombraBaix: 0.14 },
    ));
    // Careta: la cinta que subjecta l'espardenya (detall de la fitxa).
    afegir(os, prepararPeca(
      new THREE.TorusGeometry(0.028, 0.0038, 6, 14, Math.PI),
      T.cinta,
      CEL.cinta,
      { pos: [signe * 0.003, -0.432, 0.030], rot: [0.15, 0, 0], ombraBaix: 0.04 },
    ));
  }

  /* ── 2 · FALDILLA ────────────────────────────────────────────────────── */
  afegir('faldilla', prepararPeca(
    new THREE.LatheGeometry(FALDILLA_PERFIL, 38),
    T.faldilla,
    CEL.faldilla,
    { ombraBaix: 0.30, deformar: (x, y, z) => [x * 1.02, y, z * 0.80] },
  ));
  // Vora del baix una mica més ampla i enfosquida.
  afegir('faldilla', prepararPeca(
    new THREE.CylinderGeometry(0.1530, 0.1552, 0.016, 38, 1, true),
    T.cinta,
    CEL.faldilla,
    { pos: [0, -0.238, 0], escala: [1.02, 1, 0.80], ombraBaix: 0.06 },
  ));
  // Cintura on va subjecta la bata.
  afegir('faldilla', prepararPeca(
    new THREE.CylinderGeometry(0.0995, 0.1035, 0.026, 32, 1, true),
    T.cinta,
    CEL.cinta,
    { pos: [0, 0.118, 0], escala: [1.02, 1, 0.80], ombraBaix: 0.05 },
  ));

  /* ── 3 · BATA DE FLORS ───────────────────────────────────────────────── */
  afegir('cos', prepararPeca(
    new THREE.LatheGeometry(TORS_PERFIL, 34),
    T.bata,
    CEL.bata,
    {
      ombraBaix: 0.20,
      deformar: (x, y, z) => [x * (y > 0.22 ? 1.02 : 0.99), y, z * 0.74],
    },
  ));

  /* ── 4 · REBEQUETA MALVA, OBERTA DAVANT ──────────────────────────────── */
  // Perfil de la rebequeta: folgada, tancada a la cintura i oberta a dalt.
  const PERFIL_REBEQUETA = [
    new THREE.Vector2(0.001, 0.318),
    new THREE.Vector2(0.082, 0.300),
    new THREE.Vector2(0.104, 0.250),
    new THREE.Vector2(0.110, 0.190),
    new THREE.Vector2(0.104, 0.130),
    new THREE.Vector2(0.106, 0.060),
    new THREE.Vector2(0.108, 0.010),
  ];
  const obertura = 0.54; // el tall del davant, en radians
  afegir('cos', prepararPeca(
    arcPerfil(PERFIL_REBEQUETA, obertura / 2, Math.PI * 2 - obertura, 40),
    T.llana,
    CEL.llana,
    { escala: [1.05, 1, 0.86], ombraBaix: 0.14 },
  ));
  // Les dues solapes del davant, una mica més clares, amb la vora de canalé.
  for (const signe of [-1, 1]) {
    const inici = signe > 0 ? obertura / 2 : Math.PI * 2 - obertura / 2 - 0.60;
    afegir('cos', prepararPeca(
      arcPerfil(PERFIL_REBEQUETA, inici, 0.60, 16),
      T.llanaVora,
      CEL.llana,
      { escala: [1.035, 1, 0.855], ombraBaix: 0.10 },
    ));
  }
  // Espatles: el volum que tanca la peça per dalt (dona l'esquena ampla de la fitxa).
  afegir('pit', prepararPeca(
    new THREE.SphereGeometry(0.084, 22, 15),
    T.llana,
    CEL.llana,
    { escala: [1.12, 0.54, 0.82], pos: [0, 0.070, -0.006], ombraBaix: 0.10 },
  ));
  // Coll de canalé, obert davant.
  afegir('pit', prepararPeca(
    new THREE.TorusGeometry(0.060, 0.0125, 8, 28, Math.PI * 1.46),
    T.llanaVora,
    CEL.llana,
    { rot: [Math.PI / 2, 0, Math.PI * 0.27], pos: [0, 0.078, 0.000], escala: [1.18, 1, 1], ombraBaix: 0.04 },
  ));
  // Tres botons de banya al davanter dret.
  for (let i = 0; i < 3; i++) {
    afegir('cos', prepararPeca(
      new THREE.SphereGeometry(0.0085, 8, 6),
      T.cinta,
      CEL.cinta,
      { escala: [1, 1, 0.55], pos: [0.062, 0.245 - i * 0.075, 0.070 - i * 0.001], ombraBaix: 0.02 },
    ));
  }

  /* ── 5 · BRAÇOS ──────────────────────────────────────────────────────── */
  for (const [osBrac, osAvant, osMa, signe] of [
    ['bracEsq', 'avantbracEsq', 'maEsq', -1],
    ['bracDret', 'avantbracDret', 'maDret', 1],
  ]) {
    // Màniga de llana fins al colze, folgada.
    afegir(osBrac, prepararPeca(
      tubCorbat(
        [[0, 0.036, -0.004], [signe * 0.006, -0.046, 0.002], [signe * 0.003, -0.122, 0.004]],
        [0.040, 0.038, 0.029],
        7, 12,
      ),
      T.llana,
      CEL.llana,
      { ombraBaix: 0.12 },
    ));
    afegir(osBrac, prepararPeca(
      new THREE.TorusGeometry(0.0292, 0.0060, 6, 16),
      T.llanaVora,
      CEL.llana,
      { rot: [Math.PI / 2, 0, 0], pos: [signe * 0.003, -0.122, 0.004], ombraBaix: 0.03 },
    ));
    // Avantbraç despullat.
    afegir(osAvant, prepararPeca(
      tubCorbat(
        [[0, 0.010, 0], [0, -0.048, 0.003], [0, -0.098, 0.006]],
        [0.0225, 0.0200, 0.0175],
        5, 10,
      ),
      T.pell,
      CEL.pell,
      { ombraBaix: 0.10 },
    ));
    // Mà de iaia: palmell ample, dits junts.
    afegir(osMa, prepararPeca(
      new THREE.SphereGeometry(0.0245, 12, 9),
      T.pell,
      CEL.pell,
      { escala: [1.00, 1.26, 0.68], pos: [0, -0.012, 0.004], rot: [0.18, 0, 0], ombraBaix: 0.08 },
    ));
    for (let d = 0; d < 4; d++) {
      afegir(osMa, prepararPeca(
        new THREE.CylinderGeometry(0.0052, 0.0044, 0.030, 6),
        T.pell,
        CEL.pell,
        {
          pos: [signe * (-0.0130 + d * 0.0078), -0.030, 0.009 + d * 0.0008],
          rot: [0.78, 0, signe * (d - 1.5) * 0.05],
          ombraBaix: 0.04,
        },
      ));
    }
    afegir(osMa, prepararPeca(
      new THREE.CylinderGeometry(0.0062, 0.0052, 0.026, 6),
      T.pell,
      CEL.pell,
      { pos: [signe * 0.019, -0.014, 0.010], rot: [0.55, 0, -signe * 0.95], ombraBaix: 0.04 },
    ));
    // Rellotge de corda al canell esquerre.
    if (signe < 0) {
      afegir(osAvant, prepararPeca(
        new THREE.CylinderGeometry(0.0205, 0.0205, 0.009, 14),
        T.or,
        CEL.or,
        { rot: [Math.PI / 2, 0, 0], pos: [0, -0.076, 0.005], ombraBaix: 0.02 },
      ));
    }
  }

  /* ── 6 · COLL I CAP ──────────────────────────────────────────────────── */
  afegir('coll', prepararPeca(
    new THREE.CylinderGeometry(0.0305, 0.0360, 0.060, 16),
    T.pell,
    CEL.pellOmbra,
    { pos: [0, 0.012, 0], ombraBaix: 0.14 },
  ));

  const CY = 0.093;   // centre del crani, local a l'os del cap (món 0,923)
  // Crani i mentó en una sola peça: la cara s'estreta cap al mentó i el fa eixir un poc.
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.0762, 32, 26),
    T.pell,
    CEL.pell,
    {
      escala: [0.99, 1.04, 0.97],
      pos: [0, CY, 0.002],
      ombraBaix: 0.10,
      deformar: (x, y, z) => {
        const n = Math.max(0, -y / 0.0762);        // 0 al mig del crani, 1 al fons
        const esment = 1 - 0.30 * n * n;           // s'estreta cap al mentó
        const mento = z > 0 ? 1 + 0.12 * n * n : 1; // el mentó ix cap avant
        return [x * esment, y, z * esment * mento];
      },
    },
  ));
  // Nas.
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.0150, 10, 8),
    T.pell,
    CEL.pell,
    { escala: [0.88, 0.86, 1.20], pos: [0, CY - 0.004, 0.0705], ombraBaix: 0.03 },
  ));
  for (const signe of [-1, 1]) {
    // Escleròtica.
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0150, 16, 12),
      T.blanc,
      CEL.blanc,
      { escala: [1.0, 0.94, 0.58], pos: [signe * 0.0295, CY + 0.014, 0.0620], ombraBaix: 0 },
    ));
    // Iris castany i pupil·la.
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0082, 14, 10),
      T.blanc,
      CEL.ull,
      { escala: [1.0, 1.0, 0.44], pos: [signe * 0.0292, CY + 0.014, 0.0715], ombraBaix: 0 },
    ));
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0024, 6, 5),
      T.blanc,
      CEL.blanc,
      { pos: [signe * 0.0268, CY + 0.018, 0.0742], ombraBaix: 0 },
    ));
    // Parpella: pestanya fina damunt de l'ull.
    afegir('cap', prepararPeca(
      new THREE.TorusGeometry(0.0150, 0.0034, 5, 16, Math.PI * 0.95),
      T.pell,
      CEL.pell,
      { rot: [0, 0, 0.10], pos: [signe * 0.0292, CY + 0.0155, 0.0655], escala: [1.0, 0.60, 1], ombraBaix: 0.02 },
    ));
    // Cella blanca, fina i una mica caiguda cap als costats.
    afegir('cap', prepararPeca(
      new THREE.BoxGeometry(0.026, 0.0044, 0.005),
      T.cella,
      CEL.cella,
      { pos: [signe * 0.0300, CY + 0.0330, 0.0625], rot: [0, signe * -0.12, signe * 0.13], ombraBaix: 0 },
    ));
    // Orella i arracada de cercle.
    afegir('cap', prepararPeca(
      new THREE.SphereGeometry(0.0155, 11, 9),
      T.pellOmbra,
      CEL.pellOmbra,
      { escala: [0.42, 1.05, 0.78], pos: [signe * 0.0715, CY - 0.006, 0.004], ombraBaix: 0.04 },
    ));
    afegir('cap', prepararPeca(
      new THREE.TorusGeometry(0.0135, 0.0032, 6, 14),
      T.or,
      CEL.or,
      { pos: [signe * 0.0725, CY - 0.030, 0.010], rot: [0, signe * 0.22, 0], ombraBaix: 0 },
    ));
  }
  // Llavis: somriure càlid.
  afegir('cap', prepararPeca(
    new THREE.TorusGeometry(0.0175, 0.0042, 6, 16, Math.PI * 0.74),
    T.llavi,
    CEL.llavi,
    { rot: [-0.14, 0, Math.PI + 0.22], pos: [0, CY - 0.030, 0.0685], escala: [1.0, 1.0, 0.7], ombraBaix: 0 },
  ));

  /* CABELL: monyo alt, casc ample, línia del front i dos flocs. */
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.0862, 30, 24, 0, Math.PI * 2, 0, Math.PI * 0.60),
    T.cabell,
    CEL.cabell,
    {
      escala: [1.0, 1.02, 1.0],
      pos: [0, CY + 0.004, -0.002],
      ombraBaix: 0.04,
      // La línia del cabell puja al front i la vora s'amaga davall del crani.
      deformar: (x, y, z) => {
        const yy = y + Math.max(0, z) * 0.16;
        const k = Math.min(1, Math.max(0, (yy - 0.010) / 0.042));
        const esc = 0.855 + 0.145 * k;
        return [x * esc, yy, z * esc];
      },
    },
  ));
  // Nuca: cabell darrere fins al coll.
  afegir('cap', prepararPeca(
    new THREE.SphereGeometry(0.0840, 24, 18, Math.PI * 0.50, Math.PI * 0.99, Math.PI * 0.20, Math.PI * 0.58),
    T.cabellOmbra,
    CEL.cabellOmbra,
    { escala: [1.0, 1.10, 1.0], pos: [0, CY + 0.002, -0.002], ombraBaix: 0.06 },
  ));
  // Monyo alt al clatell.
  afegir('monyo', prepararPeca(
    new THREE.SphereGeometry(0.040, 18, 14),
    T.cabell,
    CEL.cabell,
    { escala: [1.04, 0.96, 1.00], pos: [0, 0, -0.004], soroll: 0.0022, llavor: 7, ombraBaix: 0.08 },
  ));
  afegir('monyo', prepararPeca(
    new THREE.TorusGeometry(0.0365, 0.0078, 7, 18),
    T.cabellOmbra,
    CEL.cabellOmbra,
    { rot: [0.22, 0, 0.12], pos: [0, -0.004, -0.004], ombraBaix: 0.04 },
  ));
  // Dos flocs solts davant de les orelles.
  for (const signe of [-1, 1]) {
    afegir('cap', prepararPeca(
      tubCorbat(
        [
          [signe * 0.060, CY + 0.030, 0.016],
          [signe * 0.0715, CY - 0.004, 0.026],
          [signe * 0.066, CY - 0.032, 0.024],
        ],
        [0.0082, 0.0095, 0.0058],
        5, 8,
      ),
      T.cabell,
      CEL.cabell,
      { ombraBaix: 0.03 },
    ));
  }

  return compilarPlantillaRigida(ESPEC_OSSOS, peces);
}

/* ───────────────────────────── animacions ──────────────────────────── */

const ANIMS_IAIA = {
  /** Quieta, respira i mou el cap lleugerament cap a qui li parla. */
  [ANIM.REPOS](t, p) {
    const resp = Math.sin(t * 1.55);
    p.pos('arrel', 0, resp * 0.0018, 0);
    p.rot('cos', 0.035 + resp * 0.010, Math.sin(t * 0.6) * 0.035, 0);
    p.rot('pit', resp * 0.008, 0, 0);
    p.rot('cap', -0.03 + Math.sin(t * 1.1) * 0.016, Math.sin(t * 0.72) * 0.09, Math.sin(t * 0.9) * 0.025);
    p.rot('bracEsq', 0.02 + resp * 0.008, 0, 0.08);
    p.rot('bracDret', 0.02 + resp * 0.008, 0, -0.08);
    p.rot('avantbracEsq', -0.50, 0.22, -0.08);
    p.rot('avantbracDret', -0.58, -0.24, 0.10);
    p.rot('maEsq', 0.10, 0.22, 0);
    p.rot('maDret', 0.10, -0.22, 0);
  },

  /** Baixa l'escala: passa curt, es balanceja poc i mira on posa el peu. */
  [ANIM.CAMINAR](t, p) {
    const f = t * 4.4;
    const s = Math.sin(f);
    const bot = Math.abs(s);
    p.pos('arrel', 0, bot * 0.010, 0);
    p.rot('cos', 0.085, -s * 0.040, s * 0.025);
    p.rot('maluc', 0.02, s * 0.05, 0);
    p.rot('cap', -0.09, s * 0.045, 0);
    p.rot('camaEsq', s * 0.38, 0, 0);
    p.rot('camaDreta', -s * 0.38, 0, 0);
    p.rot('bracEsq', -0.18 + s * 0.14, 0, 0.12);
    p.rot('avantbracEsq', -0.62, 0.20, -0.10);
    p.rot('bracDret', -0.50 - s * 0.07, 0, -0.30);
    p.rot('avantbracDret', -0.44, -0.48, 0.16);
    p.rot('maDret', 0.18, -0.38, 0);
    p.rot('faldilla', -s * 0.045, s * 0.025, s * 0.018);
  },

  /** El gest de la cinemàtica: alça l'espelma i mira el Butoni. */
  [ANIM.ESPECIAL](t, p) {
    const alça = Math.min(1, Math.max(0, (t - 0.15) * 0.9));
    const suau = alça * alça * (3 - 2 * alça);
    p.pos('arrel', 0, Math.sin(t * 1.4) * 0.0016, 0);
    p.rot('cos', 0.03 - suau * 0.03, 0, 0);
    p.rot('cap', -0.12 + Math.sin(t * 0.9) * 0.018, -0.20 * suau, 0);
    p.rot('bracDret', -0.08 - suau * 0.90, 0, -0.10 - suau * 0.06);
    p.rot('avantbracDret', -0.86 - suau * 0.66, -0.18, 0.18);
    p.rot('maDret', 0.28 * suau, -0.08, 0);
    p.rot('bracEsq', 0.02, 0, 0.08);
    p.rot('avantbracEsq', -0.50, 0.22, -0.08);
  },

  /** Saluda amb la mà esquerra (final de la intro). */
  [ANIM.CELEBRAR](t, p) {
    const ona = Math.sin(t * 6.2);
    p.rot('cos', 0.02, 0, 0);
    p.rot('cap', -0.05 + Math.sin(t * 2.1) * 0.018, -0.10, 0);
    p.rot('bracEsq', -1.50 + Math.sin(t * 3.1) * 0.09, 0, 0.40 + ona * 0.14);
    p.rot('avantbracEsq', -0.32, 0.28, -0.18);
    p.rot('maEsq', 0.10, 0.28 + ona * 0.32, 0);
    p.rot('bracDret', -0.08, 0, -0.10);
    p.rot('avantbracDret', -0.92, -0.18, 0.14);
  },
};

/* ───────────────────────────── constructor ─────────────────────────── */

/**
 * Crea el visual de la Iaia Amparo.
 * @param {{ variant?: number }} [opcions]
 * @param {object} [equilibri]
 */
export function crearIaia({ variant = 0 } = {}, equilibri = {}) {
  const conf = equilibri?.protagonistes?.iaia;
  const alcada = conf?.alcada ?? ALCADA_CANONICA;
  const radi = conf?.radi ?? RADI_CANONIC;
  const idx = ((Math.abs(Math.round(variant)) || 0) % 2);

  if (!cachePlantilles.has(idx)) cachePlantilles.set(idx, construirPlantillaIaia());
  const plantilla = cachePlantilles.get(idx);
  const mat = obtenirMaterialIaia();
  const inst = instanciarPlantillaRigida(plantilla, mat);

  const factor = alcada / ALCADA_CANONICA;
  if (Math.abs(factor - 1) > 1e-4) {
    inst.malla.scale.setScalar(factor);
    inst.grup.userData.mallaContorn?.scale.setScalar(factor);
    inst.grup.updateMatrixWorld(true);
  }

  return crearControladorVisual({
    grup: inst.grup,
    malla: inst.malla,
    esquelet: inst.esquelet,
    ossos: inst.ossos,
    especOssos: ESPEC_OSSOS,
    anims: ANIMS_IAIA,
    alcada,
    radi,
    materialBase: mat,
    osPortar: 'pit',
    offsetPortar: [0, 0.04, -0.09],
    escalaPortar: 0.9,
  });
}

/** Allibera la plantilla i el material compartit de la Iaia. */
export function alliberarIaia() {
  cachePlantilles.clear();
  materialIaia?.dispose();
  materialIaia = null;
}

/* ───────────────────────────── attrezzo ────────────────────────────── */

let materialCera = null;

/**
 * Espelma d'oli de la Iaia: cilindre de cera, metxa i flama viva. Es penja d'una mà amb
 * `ancorarA(ma)`, i `actualitzar(dt)` fa respirar la flama i parpellejar la llum.
 */
export function crearEspelma({ escala = 1, ambLlum = true } = {}) {
  const grup = new THREE.Group();
  grup.name = 'espelma_iaia';

  if (!materialCera) {
    materialCera = new THREE.MeshLambertMaterial({
      color: 0xf3e8cf,
      emissive: 0x120c06,
      emissiveIntensity: 1,
      flatShading: true,
    });
    materialCera.name = 'material_cera_v13';
  }
  const metall = new THREE.MeshLambertMaterial({ color: 0x8a7350, emissive: 0x0b0804 });
  const flamaMat = new THREE.MeshBasicMaterial({ color: 0xffd27a, toneMapped: false, fog: false });
  const nucliMat = new THREE.MeshBasicMaterial({ color: 0xfff8de, toneMapped: false, fog: false });
  const metxaMat = new THREE.MeshBasicMaterial({ color: 0x241a12 });

  const cos = new THREE.Mesh(new THREE.CylinderGeometry(0.0155, 0.0175, 0.082, 12, 1), materialCera);
  cos.position.y = 0.050;
  grup.add(cos);
  const gota = new THREE.Mesh(new THREE.SphereGeometry(0.0072, 8, 6), materialCera);
  gota.position.set(0.0135, 0.036, 0.004);
  gota.scale.set(0.8, 1.9, 0.8);
  grup.add(gota);
  const metxa = new THREE.Mesh(new THREE.CylinderGeometry(0.0017, 0.0021, 0.013, 5), metxaMat);
  metxa.position.y = 0.096;
  grup.add(metxa);
  const flama = new THREE.Mesh(new THREE.ConeGeometry(0.0100, 0.032, 8), flamaMat);
  flama.position.y = 0.116;
  grup.add(flama);
  const nucli = new THREE.Mesh(new THREE.ConeGeometry(0.0050, 0.018, 7), nucliMat);
  nucli.position.y = 0.111;
  grup.add(nucli);
  const plat = new THREE.Mesh(new THREE.CylinderGeometry(0.029, 0.025, 0.006, 14), metall);
  plat.position.y = 0.004;
  grup.add(plat);

  let llum = null;
  if (ambLlum) {
    llum = new THREE.PointLight(0xffb463, 0.55, 3.4, 2);
    llum.position.y = 0.125;
    grup.add(llum);
  }
  grup.scale.setScalar(escala);
  grup.updateMatrixWorld(true);

  let t = 0;
  let objectiu = null;
  let desplacamentDret = null;
  const _p = new THREE.Vector3();
  return {
    grup,
    /** Penja l'espelma d'una peça del model (una mà), en coordenades del pare. */
    ancorarA(pare, desplacament = [0, -0.02, 0.03], rotacio = [0, 0, 0]) {
      if (!pare) return;
      objectiu = null;
      pare.add(grup);
      grup.position.set(desplacament[0], desplacament[1], desplacament[2]);
      grup.rotation.set(rotacio[0], rotacio[1], rotacio[2]);
      grup.scale.setScalar(escala);
      grup.updateMatrixWorld(true);
    },
    /**
     * Fa que l'espelma seguisca una peça del model (una mà) **sense girar-se**: es queda
     * dreta al món encara que la mà bascule. És el que cal en una cinemàtica, perquè la
     * cera no es decanta. La Iaia l'ha d'afegir a l'escena, no a la mà.
     */
    seguir(pare, desplacament = [0, -0.02, 0.02]) {
      if (!pare) return;
      objectiu = pare;
      desplacamentDret = desplacament;
      grup.rotation.set(0, 0, 0);
      grup.scale.setScalar(escala);
    },
    actualitzar(dt = 0.016) {
      t += dt;
      if (objectiu) {
        objectiu.updateWorldMatrix(true, false);
        objectiu.getWorldPosition(_p);
        const m = objectiu.matrixWorld.elements;
        // Seguix la posició de la mà, però es queda dreta (només gira amb el cos).
        grup.position.set(
          _p.x + desplacamentDret[0],
          _p.y + desplacamentDret[1],
          _p.z + desplacamentDret[2],
        );
        grup.rotation.set(0, Math.atan2(m[8], m[10]), 0);
      }
      const resp = 0.86 + Math.sin(t * 11.3) * 0.09 + Math.sin(t * 23.7 + 1.3) * 0.05;
      flama.scale.set(0.94 + Math.sin(t * 9.1) * 0.07, resp, 0.94 + Math.cos(t * 8.3) * 0.06);
      flama.rotation.z = Math.sin(t * 3.7) * 0.09;
      flama.position.y = 0.116 + Math.sin(t * 7.7) * 0.0012;
      nucli.scale.setScalar(0.92 + Math.sin(t * 13.7) * 0.08);
      if (llum) llum.intensity = 0.48 + Math.sin(t * 12.9) * 0.07 + Math.sin(t * 27.1) * 0.035;
    },
    destruir() {
      grup.removeFromParent();
      grup.traverse?.((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    },
    get llum() { return llum; },
  };
}

/**
 * Escala de fusta del cau: graons, muntants i barana. La cinemàtica la col·loca al cau;
 * `grup.userData.cim` diu on acaba la pujada perquè la Iaia isca per dalt.
 */
export function crearEscala({ graons = 7, ampla = 1.00, altGrao = 0.19, fons = 0.30 } = {}) {
  const grup = new THREE.Group();
  grup.name = 'escala_cau';

  const fusta = new THREE.MeshLambertMaterial({ color: 0x6d4c34, flatShading: true });
  const fustaFosca = new THREE.MeshLambertMaterial({ color: 0x4a3322, flatShading: true });
  const ferro = new THREE.MeshLambertMaterial({ color: 0x2e2620, flatShading: true });

  // Graons massissos: cada escaló baixa fins al sòl, així l'escala llegix com un bloc
  // i no com una pila de posts.
  for (let i = 0; i < graons; i++) {
    const alt = (i + 1) * altGrao;
    const g = new THREE.Mesh(new THREE.BoxGeometry(ampla, alt, fons), i % 2 ? fusta : fustaFosca);
    g.position.set(0, alt / 2, i * fons);
    g.castShadow = true; g.receiveShadow = true;
    grup.add(g);
  }
  // Barana d'un costat: poc, prim i metàl·lic.
  const alcada = graons * altGrao;
  const llarg = Math.hypot(alcada, graons * fons);
  const angle = Math.atan2(alcada, graons * fons);
  const passamà = new THREE.Mesh(new THREE.CylinderGeometry(0.020, 0.020, llarg, 8), ferro);
  passamà.position.set(ampla / 2 + 0.03, alcada / 2 + 0.42, (graons - 1) * fons / 2);
  passamà.rotation.x = Math.PI / 2 - angle;
  grup.add(passamà);
  for (let i = 0; i < graons; i += 2) {
    const alt = (i + 1) * altGrao;
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.44, 6), ferro);
    pot.position.set(ampla / 2 + 0.03, alt + 0.22, i * fons);
    grup.add(pot);
  }
  grup.userData.cim = { x: 0, y: alcada, z: (graons - 1) * fons };
  grup.userData.grao = (k) => ({ x: 0, y: (k + 1) * altGrao, z: k * fons });
  return {
    grup,
    destruir() {
      grup.removeFromParent();
      grup.traverse?.((o) => { if (o.isMesh) o.geometry?.dispose?.(); });
    },
  };
}
