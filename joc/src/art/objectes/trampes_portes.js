/**
 * Objectes visuals de categories TRAMPA i PORTA (joc/src/art/objectes/trampes_portes.js · C5):
 * Siluetes i paletes d'alt contrast pensades per a llegir-se d'un colp d'ull des de la càmera
 * isomètrica del cau (15–25 m), mantenint baix el pressupost de triangles (1.132 en total < 1.169):
 * - masclet: obelisc vertical sobre trípode de ferro amb cartutx verd maragda, faixa escarlata
 *   i estrella daurada al capdamunt (silueta estreta i alta de 0,66 m).
 * - traca: ziga-zaga diagonal d'estaca a estaca de punta a punta de la casella (0,88 m), amb
 *   6 petards vermellons/grocs i un Tro de Bac central ben gros (llamp en S arran de sòl).
 * - socarrat: rajola quadrada gran (0,88 x 0,88 m) de calç blanca de Paterna/Manises emmarcada
 *   en manganés morat, amb 4 pitons cantoners i màscara de brasa (placa quadrada clara).
 * - ponenta: torreta eòlica d'aram verdet turquesa amb 4 veles crema/turquesa en creu (0,78 m) i
 *   penell direccional superior que apunta cap on bufa l'empenta (molinet alt de 0,60 m).
 * - porta_fusta: portalada de fusta de masia amb teuladeta a dues aigües (/\ a 1,14 m) i fulla
 *   massissa de castanyer amb tirants en X i cabota de llautó que gira sobre frontissa.
 * - reixa_ferro: portal gòtic emmerletat de pedra blavosa (3 merlets a 1,28 m) amb reixa calada
 *   de barrots quadrats forjats d'acer fred acabats en punta de llança que s'issa en vertical.
 */
import * as THREE from 'three';
import { ANIM } from '../../nucli/contracte.js';
import { CELDA_ATLES } from '../textures.js';
import { obtenirMaterialMoble } from '../materials.js';
import { prepararPeca, fusionarGeometries } from '../esquelet.js';
import { obtindreGeomCached, crearVisualObjecte } from './items.js';

const cacheLocal = [];

/**
 * Assenta la geometria sobre el pla y = 0 i la registra per a neteja explícita.
 * @param {THREE.BufferGeometry} geom
 * @returns {THREE.BufferGeometry}
 */
function normalitzarBase(geom) {
  geom.computeBoundingBox();
  if (geom.boundingBox && Math.abs(geom.boundingBox.min.y) > 1e-4) {
    geom.translate(0, -geom.boundingBox.min.y, 0);
    geom.computeBoundingBox();
  }
  cacheLocal.push(geom);
  return geom;
}

/** Allibera les geometries locals registrades per aquest mòdul si es reinicia el visor. */
export function alliberarTrampesPortes() {
  while (cacheLocal.length) cacheLocal.pop()?.dispose();
}

// ── 1. QUATRE TRAMPES AMB SILUETA I PALETA INCONFUSIBLES ────────────────────

function construirGeomMascletBase() {
  const p = [];
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
    p.push(prepararPeca(new THREE.BoxGeometry(0.085, 0.05, 0.36), 0x242934, CELDA_ATLES.METALL, {
      rot: [0.16, a, 0], pos: [Math.sin(a) * 0.2, 0.032, Math.cos(a) * 0.2], ombraBaix: 0.22,
    }));
  }
  p.push(prepararPeca(new THREE.CylinderGeometry(0.155, 0.2, 0.1, 6, 1, true), 0x363d4d, CELDA_ATLES.METALL, {
    pos: [0, 0.05, 0], ombraBaix: 0.2,
  }));
  p.push(prepararPeca(new THREE.CylinderGeometry(0.12, 0.132, 0.4, 7), 0x1ed952, CELDA_ATLES.TELA, {
    pos: [0, 0.28, 0], ombraBaix: 0.08,
  }));
  p.push(prepararPeca(new THREE.CylinderGeometry(0.128, 0.128, 0.09, 7, 1, true), 0xf2241f, CELDA_ATLES.SOCARRAT, {
    pos: [0, 0.26, 0],
  }));
  p.push(prepararPeca(new THREE.ConeGeometry(0.132, 0.1, 6), 0x27eb5e, CELDA_ATLES.TELA, { pos: [0, 0.53, 0] }));
  p.push(prepararPeca(new THREE.BoxGeometry(0.028, 0.09, 0.028), 0xf5e0a6, CELDA_ATLES.ESPART, {
    rot: [0, 0, 0.22], pos: [0.014, 0.59, 0],
  }));
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomEspurna() {
  const geom = fusionarGeometries([
    prepararPeca(new THREE.OctahedronGeometry(0.08, 0), 0xfff45c, CELDA_ATLES.ULL_BRASA, { ombraBaix: 0 }),
    prepararPeca(new THREE.OctahedronGeometry(0.062, 0), 0xff941f, CELDA_ATLES.ULL_BRASA, {
      rot: [Math.PI / 4, Math.PI / 4, 0], ombraBaix: 0,
    }),
  ]);
  cacheLocal.push(geom);
  return geom;
}

function construirGeomTraca() {
  const p = [];
  for (const [sx, sz] of [[-0.38, 0.32], [0.38, -0.32]]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.055, 0.24, 0.055), 0x8c562b, CELDA_ATLES.FUSTA, {
      pos: [sx, 0.12, sz], ombraBaix: 0.2,
    }));
    p.push(prepararPeca(new THREE.ConeGeometry(0.055, 0.075, 4), 0xff3318, CELDA_ATLES.ULL_BRASA, {
      pos: [sx, 0.26, sz], ombraBaix: 0,
    }));
  }
  const trams = [
    [-0.27, 0.18, 0.34, -0.88],
    [-0.09, -0.02, 0.36, 0.72],
    [0.09, 0.02, 0.36, -0.72],
    [0.27, -0.18, 0.34, 0.88],
  ];
  for (const [tx, tz, lon, ry] of trams) {
    p.push(prepararPeca(new THREE.BoxGeometry(lon, 0.028, 0.044), 0xf5e2a0, CELDA_ATLES.ESPART, {
      rot: [0, ry, 0], pos: [tx, 0.022, tz],
    }));
  }
  const petards = [
    [-0.31, 0.23, 0.55], [-0.19, 0.06, -0.6], [-0.11, -0.13, 0.45],
    [0.11, 0.13, -0.45], [0.2, -0.06, 0.6], [0.31, -0.23, -0.55],
  ];
  petards.forEach(([px, pz, ry], idx) => {
    p.push(prepararPeca(
      new THREE.BoxGeometry(0.078, 0.072, 0.165),
      idx % 2 === 0 ? 0xff3b18 : 0xffc428,
      CELDA_ATLES.SOCARRAT,
      { rot: [0, ry, Math.PI / 4], pos: [px, 0.05, pz], ombraBaix: 0.12 }
    ));
  });
  p.push(prepararPeca(new THREE.CylinderGeometry(0.115, 0.125, 0.17, 6), 0xe61e19, CELDA_ATLES.SOCARRAT, {
    pos: [0, 0.085, 0], ombraBaix: 0.16,
  }));
  p.push(prepararPeca(new THREE.CylinderGeometry(0.122, 0.122, 0.05, 6, 1, true), 0xffe042, CELDA_ATLES.ULL_GROC, {
    pos: [0, 0.09, 0], ombraBaix: 0,
  }));
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomSocarrat() {
  const p = [
    prepararPeca(new THREE.BoxGeometry(0.88, 0.04, 0.88), 0x451d59, CELDA_ATLES.PEDRA, {
      pos: [0, 0.02, 0], ombraBaix: 0.18,
    }),
    prepararPeca(new THREE.BoxGeometry(0.76, 0.028, 0.76, 2, 1, 2), 0xf8f1dc, CELDA_ATLES.OS, {
      pos: [0, 0.048, 0],
    }),
    prepararPeca(new THREE.BoxGeometry(0.42, 0.02, 0.42), 0xc92a1d, CELDA_ATLES.SOCARRAT, {
      rot: [0, Math.PI / 4, 0], pos: [0, 0.064, 0],
    }),
    prepararPeca(new THREE.BoxGeometry(0.28, 0.026, 0.09), 0xff6e14, CELDA_ATLES.ULL_BRASA, {
      pos: [0, 0.08, 0.12], ombraBaix: 0,
    }),
  ];
  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.36, 0.36]) {
      p.push(prepararPeca(new THREE.ConeGeometry(0.06, 0.09, 4), 0x52216b, CELDA_ATLES.PEDRA, {
        rot: [0, Math.PI / 4, 0], pos: [sx, 0.085, sz],
      }));
    }
  }
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.ConeGeometry(0.065, 0.036, 4), 0xff981a, CELDA_ATLES.ULL_BRASA, {
      pos: [s * 0.12, 0.084, -0.05], ombraBaix: 0,
    }));
  }
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomPonentaBase() {
  return normalitzarBase(fusionarGeometries([
    prepararPeca(new THREE.CylinderGeometry(0.25, 0.34, 0.08, 6), 0x1a8c82, CELDA_ATLES.METALL, {
      pos: [0, 0.04, 0], ombraBaix: 0.22,
    }),
    prepararPeca(new THREE.CylinderGeometry(0.105, 0.19, 0.25, 6, 1, true), 0x2ad9c8, CELDA_ATLES.TELA, {
      pos: [0, 0.195, 0], ombraBaix: 0.1,
    }),
    prepararPeca(new THREE.CylinderGeometry(0.13, 0.13, 0.042, 6), 0x34e8d6, CELDA_ATLES.TELA, {
      pos: [0, 0.315, 0],
    }),
  ]));
}

function construirGeomPonentaRotor() {
  const p = [];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    const dx = Math.cos(a);
    const dz = Math.sin(a);
    p.push(prepararPeca(new THREE.BoxGeometry(0.36, 0.024, 0.034), 0x2ad9c8, CELDA_ATLES.METALL, {
      rot: [0, -a, 0], pos: [dx * 0.19, 0, dz * 0.19],
    }));
    p.push(prepararPeca(
      new THREE.BoxGeometry(0.27, 0.02, 0.155),
      i % 2 === 0 ? 0xfff5cc : 0x7ef7eb,
      CELDA_ATLES.OS,
      { rot: [0.42, -a, 0], pos: [dx * 0.24, 0.015, dz * 0.24], ombraBaix: 0 }
    ));
  }
  const geom = fusionarGeometries(p);
  cacheLocal.push(geom);
  return geom;
}

function construirGeomPonentaPenell() {
  const geom = fusionarGeometries([
    prepararPeca(new THREE.BoxGeometry(0.032, 0.15, 0.032), 0xe6a832, CELDA_ATLES.METALL, { pos: [0, 0.075, 0] }),
    prepararPeca(new THREE.BoxGeometry(0.032, 0.052, 0.28), 0x2ad9c8, CELDA_ATLES.TELA, {
      pos: [0, 0.145, 0.01], ombraBaix: 0,
    }),
    prepararPeca(new THREE.ConeGeometry(0.072, 0.14, 4), 0xffe45e, CELDA_ATLES.ULL_GROC, {
      rot: [Math.PI / 2, 0, 0], pos: [0, 0.145, 0.21], ombraBaix: 0,
    }),
  ]);
  cacheLocal.push(geom);
  return geom;
}

// ── 2. DUES PORTES AMB CORONAMENT I COLOR RADICALMENT DIFERENTS ─────────────

function construirGeomMarcPortaFusta() {
  const p = [
    prepararPeca(new THREE.BoxGeometry(0.2, 0.09, 0.32), 0xcc8236, CELDA_ATLES.FUSTA, { pos: [0, 1.08, 0] }),
  ];
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.15, 0.96, 0.24), 0x75411b, CELDA_ATLES.FUSTA, {
      pos: [s * 0.425, 0.48, 0], ombraBaix: 0.24,
    }));
    p.push(prepararPeca(new THREE.BoxGeometry(0.56, 0.095, 0.3), 0xa86128, CELDA_ATLES.FUSTA, {
      rot: [0, 0, -s * 0.28], pos: [s * 0.24, 1.01, 0], ombraBaix: 0.06,
    }));
    p.push(prepararPeca(new THREE.BoxGeometry(0.17, 0.058, 0.26), 0xedba3a, CELDA_ATLES.METALL, {
      pos: [s * 0.425, 0.88, 0],
    }));
  }
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomFullaPortaFusta() {
  const p = [
    prepararPeca(new THREE.BoxGeometry(0.72, 0.88, 0.095), 0x945526, CELDA_ATLES.FUSTA, {
      pos: [0.36, 0.44, 0], ombraBaix: 0.18,
    }),
    prepararPeca(new THREE.BoxGeometry(0.11, 0.11, 0.155), 0xf5c23e, CELDA_ATLES.ULL_GROC, {
      rot: [0, 0, Math.PI / 4], pos: [0.56, 0.45, 0], ombraBaix: 0,
    }),
  ];
  for (const rz of [0.68, -0.68]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.78, 0.062, 0.118), 0xc9843c, CELDA_ATLES.FUSTA, {
      rot: [0, 0, rz], pos: [0.36, 0.44, 0],
    }));
  }
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomMarcReixaFerro() {
  const p = [
    prepararPeca(new THREE.BoxGeometry(1.02, 0.12, 0.27), 0x61738a, CELDA_ATLES.PEDRA, {
      pos: [0, 1.04, 0], ombraBaix: 0.08,
    }),
  ];
  for (const s of [-1, 1]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.16, 1.04, 0.25), 0x4f5d70, CELDA_ATLES.PEDRA, {
      pos: [s * 0.43, 0.52, 0], ombraBaix: 0.26,
    }));
    p.push(prepararPeca(new THREE.BoxGeometry(0.08, 0.15, 0.15), 0x94aecf, CELDA_ATLES.METALL, {
      rot: [Math.PI / 4, 0, 0], pos: [s * 0.35, 1.09, 0],
    }));
  }
  for (const mx of [-0.38, 0, 0.38]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.22, 0.18, 0.27), 0x788ea8, CELDA_ATLES.PEDRA, {
      pos: [mx, 1.19, 0],
    }));
  }
  return normalitzarBase(fusionarGeometries(p));
}

function construirGeomReixaBarrots() {
  const p = [];
  for (const yy of [0.24, 0.62, 0.92]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.74, 0.048, 0.065), 0x39485e, CELDA_ATLES.METALL, {
      pos: [0, yy, 0],
    }));
  }
  for (const xx of [-0.28, -0.14, 0, 0.14, 0.28]) {
    p.push(prepararPeca(new THREE.BoxGeometry(0.042, 0.88, 0.042), 0x9eb8d9, CELDA_ATLES.METALL, {
      rot: [0, Math.PI / 4, 0], pos: [xx, 0.52, 0], ombraBaix: 0.12,
    }));
    p.push(prepararPeca(new THREE.ConeGeometry(0.04, 0.095, 4), 0xcbe0fa, CELDA_ATLES.METALL, {
      rot: [Math.PI, 0, 0], pos: [xx, 0.048, 0],
    }));
    p.push(prepararPeca(new THREE.ConeGeometry(0.042, 0.105, 4), 0xcbe0fa, CELDA_ATLES.METALL, {
      pos: [xx, 1.01, 0],
    }));
  }
  return normalitzarBase(fusionarGeometries(p));
}

// ── 3. CONSTRUCTORS I ANIMACIÓ D'ESTAT L4 (E1 + E2) ─────────────────────────

const NODES_ZIGZAG_TRACA = [
  [-0.36, 0.3], [-0.18, 0.06], [-0.08, -0.14], [0.08, 0.14], [0.2, -0.06], [0.36, -0.3],
];

function posicioEspurnaTraca(u) {
  const trams = NODES_ZIGZAG_TRACA.length - 1;
  const s = Math.max(0, Math.min(0.9999, u)) * trams;
  const idx = Math.floor(s);
  const f = s - idx;
  const [x0, z0] = NODES_ZIGZAG_TRACA[idx];
  const [x1, z1] = NODES_ZIGZAG_TRACA[idx + 1];
  return [x0 + (x1 - x0) * f, z0 + (z1 - z0) * f];
}

/**
 * Crea la representació 3D per a qualsevol de les 4 trampes o 2 portes del contracte.
 * @param {string} tipus
 * @returns {import('../../nucli/contracte.js').Visual}
 */
export function crearTrampaOPortaVisual(tipus) {
  const mat = obtenirMaterialMoble();
  const arrel = new THREE.Group();
  arrel.name = tipus;

  if (tipus === 'masclet') {
    const cos = new THREE.Mesh(obtindreGeomCached('c5_masclet_base', construirGeomMascletBase), mat);
    const espurna = new THREE.Mesh(obtindreGeomCached('c5_espurna', construirGeomEspurna), mat);
    espurna.position.set(0.02, 0.62, 0);
    arrel.add(cos, espurna);
    let ultimUsos = null;
    let polsDispar = 0;
    return crearVisualObjecte({
      tipus, arrel, alcada: 0.66, radi: 0.34,
      animar(t, pas, ent) {
        const usos = ent?.dades?.usosRestants;
        if (typeof usos === 'number' && ultimUsos !== null && usos < ultimUsos) polsDispar = 0.45;
        if (typeof usos === 'number') ultimUsos = usos;
        if (polsDispar > 0) polsDispar = Math.max(0, polsDispar - pas);
        const disparant = polsDispar > 0 || ent?.anim === ANIM.ATACAR || ent?.anim === ANIM.ESPECIAL;
        espurna.scale.setScalar((disparant ? 1.65 : 0.95) + Math.sin(t * (disparant ? 28 : 11)) * 0.3);
        espurna.rotation.y = t * 8;
        const inflar = disparant ? 1 + Math.abs(Math.sin(t * 24)) * 0.24 : 1;
        cos.scale.set(inflar, 2 - inflar * 0.92, inflar);
      },
    });
  }

  if (tipus === 'traca') {
    const cos = new THREE.Mesh(obtindreGeomCached('c5_traca_base', construirGeomTraca), mat);
    const espurna = new THREE.Mesh(obtindreGeomCached('c5_espurna', construirGeomEspurna), mat);
    espurna.position.set(-0.36, 0.14, 0.3);
    arrel.add(cos, espurna);
    let ultimUsos = null;
    let polsDispar = 0;
    return crearVisualObjecte({
      tipus, arrel, alcada: 0.28, radi: 0.45,
      animar(t, pas, ent) {
        const usos = ent?.dades?.usosRestants;
        if (typeof usos === 'number' && ultimUsos !== null && usos < ultimUsos) polsDispar = 0.7;
        if (typeof usos === 'number') ultimUsos = usos;
        if (polsDispar > 0) polsDispar = Math.max(0, polsDispar - pas);
        const disparant = polsDispar > 0 || ent?.anim === ANIM.ATACAR || ent?.anim === ANIM.ESPECIAL;
        if (disparant) {
          const [ex, ez] = posicioEspurnaTraca((t * 2.2) % 1);
          espurna.position.set(ex, 0.15, ez);
          espurna.scale.setScalar(1.45 + Math.sin(t * 32) * 0.35);
        } else {
          espurna.position.set(-0.36, 0.14, 0.3);
          espurna.scale.setScalar(0.82 + Math.sin(t * 10) * 0.2);
        }
        espurna.rotation.y = t * 7;
      },
    });
  }

  if (tipus === 'socarrat') {
    const llosa = new THREE.Mesh(obtindreGeomCached('c5_socarrat', construirGeomSocarrat), mat);
    arrel.add(llosa);
    let ultimUsos = null;
    let polsActiu = 0;
    return crearVisualObjecte({
      tipus, arrel, alcada: 0.14, radi: 0.44,
      animar(t, pas, ent) {
        const usos = ent?.dades?.usosRestants;
        if (typeof usos === 'number' && ultimUsos !== null && usos < ultimUsos) polsActiu = 0.6;
        if (typeof usos === 'number') ultimUsos = usos;
        if (polsActiu > 0) polsActiu = Math.max(0, polsActiu - pas);
        const actiu = polsActiu > 0 || ent?.anim === ANIM.ATACAR || ent?.anim === ANIM.ESPECIAL;
        llosa.position.y = actiu ? -0.012 + Math.abs(Math.sin(t * 20)) * 0.028 : 0;
        const s = actiu ? 1.045 : 1 + Math.sin(t * 2.6) * 0.008;
        llosa.scale.set(s, 1, s);
      },
    });
  }

  if (tipus === 'ponenta') {
    const base = new THREE.Mesh(obtindreGeomCached('c5_ponenta_base', construirGeomPonentaBase), mat);
    const rotor = new THREE.Mesh(obtindreGeomCached('c5_ponenta_rotor', construirGeomPonentaRotor), mat);
    const penell = new THREE.Mesh(obtindreGeomCached('c5_ponenta_penell', construirGeomPonentaPenell), mat);
    rotor.position.y = 0.35;
    penell.position.y = 0.37;
    arrel.add(base, rotor, penell);
    let ultimaActivaFins = 0;
    let polsBufada = 0;
    return crearVisualObjecte({
      tipus, arrel, alcada: 0.6, radi: 0.42,
      animar(t, pas, ent) {
        const af = ent?.dades?.activaFins ?? 0;
        if (af > ultimaActivaFins) polsBufada = Math.min(4, af - ultimaActivaFins);
        if (af > 0) ultimaActivaFins = af;
        if (polsBufada > 0) polsBufada = Math.max(0, polsBufada - pas);
        const bufant = polsBufada > 0 || ent?.anim === ANIM.ATACAR || ent?.anim === ANIM.ESPECIAL;
        rotor.rotation.y = t * (bufant ? 16 : 3.4);
        rotor.scale.setScalar(bufant ? 1.18 : 1.0);
        const dir = ent?.dades?.direccio;
        penell.rotation.y = dir && (dir.dx || dir.dz)
          ? Math.atan2(dir.dx, dir.dz)
          : Math.sin(t * 1.4) * 0.35;
      },
    });
  }

  if (tipus === 'porta_fusta') {
    const marc = new THREE.Mesh(obtindreGeomCached('c5_porta_fusta_marc', construirGeomMarcPortaFusta), mat);
    const pivotFulla = new THREE.Group();
    pivotFulla.position.set(-0.36, 0, 0);
    const fulla = new THREE.Mesh(obtindreGeomCached('c5_porta_fusta_fulla', construirGeomFullaPortaFusta), mat);
    pivotFulla.add(fulla);
    arrel.add(marc, pivotFulla);
    return crearVisualObjecte({
      tipus, arrel, alcada: 1.14, radi: 0.5,
      animar(t, pas, ent) {
        const oberta = Boolean(ent?.oberta || ent?.dades?.oberta || ent?.anim === ANIM.ESPECIAL);
        pivotFulla.rotation.y += ((oberta ? -1.44 : 0) - pivotFulla.rotation.y) * Math.min(1, pas * 9);
        pivotFulla.rotation.z = ent?.anim === ANIM.FERIT ? Math.sin(t * 36) * 0.05 : 0;
      },
    });
  }

  // reixa_ferro
  const marc = new THREE.Mesh(obtindreGeomCached('c5_reixa_marc', construirGeomMarcReixaFerro), mat);
  const reixa = new THREE.Mesh(obtindreGeomCached('c5_reixa_barrots', construirGeomReixaBarrots), mat);
  arrel.add(marc, reixa);
  return crearVisualObjecte({
    tipus, arrel, alcada: 1.28, radi: 0.51,
    animar(t, pas, ent) {
      const oberta = Boolean(ent?.oberta || ent?.dades?.oberta || ent?.anim === ANIM.ESPECIAL);
      reixa.position.y += ((oberta ? 0.72 : 0) - reixa.position.y) * Math.min(1, pas * 8);
      reixa.position.x = ent?.anim === ANIM.FERIT ? Math.sin(t * 40) * 0.028 : 0;
    },
  });
}
