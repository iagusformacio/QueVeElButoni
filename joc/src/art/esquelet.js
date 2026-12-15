/**
 * Utilitats d'escultura low-poly, pell rígida (SkinnedMesh) i mescla suau d'animacions (~0,15 s).
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ANIM, ANIM_SUBSTITUTA } from '../nucli/contracte.js';
import { CELDA_ATLES } from './textures.js';
import { obtenirMaterialCriatura, obtenirMaterialFlash } from './materials.js';
import { construirGeometriaContorn, obtenirMaterialContorn, alliberarContorns } from './contorn.js';

const DURADA_TRANSICIO = 0.15;
const DURADA_FLASH = 0.14;
/** C13 · respiració i balanceig, en fracció de l'alçada de la criatura. */
const RESPIRACIO = Object.freeze({
  periode: 3.6, periodeDormir: 5.2, puja: 0.008, pit: 0.012, nod: 0.012, balanceig: 0.2,
});
/** C13 · quant es nota la respiració en cada animació (0 = gens). */
const PES_RESPIRACIO = Object.freeze({
  [ANIM.REPOS]: 1, [ANIM.DORMIR]: 1.7, [ANIM.LLEGIR]: 0.6, [ANIM.MENJAR]: 0.5,
  [ANIM.ENTRENAR]: 0.5, [ANIM.PLORAR]: 0.6, [ANIM.TREBALLAR]: 0.4, [ANIM.CAVAR]: 0.4,
  [ANIM.PORTAR]: 0.35, [ANIM.CAMINAR]: 0.35, [ANIM.CORRER]: 0.2, [ANIM.FUGIR]: 0.2,
});
let serialRespir = 0;

const _eulerTmp = new THREE.Euler();
const _quatTmp = new THREE.Quaternion();
const _vecTmp = new THREE.Vector3();
const _colorTmp = new THREE.Color();

let geomSacCaramels = null;
let geomCaixetaItem = null;

function hashPos3D(x, y, z, llavor = 1) {
  const qx = Math.round(x * 1000);
  const qy = Math.round(y * 1000);
  const qz = Math.round(z * 1000);
  let h = (qx * 73856093) ^ (qy * 19349663) ^ (qz * 83492791) ^ (llavor * 2654435761);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/**
 * Resol una animació demanada seguint la cadena d'ANIM_SUBSTITUTA fins a trobar-ne una disponible.
 * @param {string} anim Nom d'animació sol·licitat.
 * @param {Record<string, Function>} mapaAnims Diccionari d'animacions disponibles al model.
 * @returns {string}
 */
export function resoldreAnimacio(anim, mapaAnims) {
  let actual = anim || ANIM.REPOS;
  for (let pass = 0; pass < 6; pass++) {
    if (mapaAnims[actual]) return actual;
    actual = ANIM_SUBSTITUTA[actual] || ANIM.REPOS;
  }
  return ANIM.REPOS;
}

/**
 * Construïx un tub corbat i afuat (ideal per a banyes, orelles caigudes, cues i nanses)
 * amb marcs de transport paral·lel perquè no es retorce en les inflexions.
 * @param {Array<[number,number,number]>} punts Punts de control 3D.
 * @param {number[]|((t:number)=>number)} radis Radi en cada tram o funció [0..1].
 * @param {number} [segLlarg=8] Segments longitudinals.
 * @param {number} [segTall=6] Segments circulars.
 * @returns {THREE.BufferGeometry}
 */
export function tubCorbat(punts, radis, segLlarg = 8, segTall = 6) {
  const corba = new THREE.CatmullRomCurve3(punts.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const posicions = [];
  const uvs = [];
  const indexs = [];

  const tangentPrev = new THREE.Vector3();
  const normal = new THREE.Vector3(0, 1, 0);
  const binormal = new THREE.Vector3();
  const eixRot = new THREE.Vector3();

  for (let i = 0; i <= segLlarg; i++) {
    const t = i / segLlarg;
    const punt = corba.getPoint(t);
    const tangent = corba.getTangent(t).normalize();
    if (i === 0) {
      const ref = Math.abs(tangent.y) > 0.9 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0);
      normal.crossVectors(ref, tangent).normalize();
    } else {
      eixRot.crossVectors(tangentPrev, tangent);
      if (eixRot.lengthSq() > 1e-8) {
        const angle = Math.acos(THREE.MathUtils.clamp(tangentPrev.dot(tangent), -1, 1));
        eixRot.normalize();
        normal.applyAxisAngle(eixRot, angle).normalize();
      }
    }
    tangentPrev.copy(tangent);
    binormal.crossVectors(tangent, normal).normalize();

    const r = typeof radis === 'function'
      ? radis(t)
      : radis[Math.min(radis.length - 1, Math.floor(t * (radis.length - 1)))] * (1 - (t * (radis.length - 1)) % 1)
        + radis[Math.min(radis.length - 1, Math.ceil(t * (radis.length - 1)))] * ((t * (radis.length - 1)) % 1);

    for (let j = 0; j <= segTall; j++) {
      const u = j / segTall;
      const a = u * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      posicions.push(
        punt.x + (normal.x * ca + binormal.x * sa) * r,
        punt.y + (normal.y * ca + binormal.y * sa) * r,
        punt.z + (normal.z * ca + binormal.z * sa) * r
      );
      uvs.push(u, t);
    }
  }

  const fila = segTall + 1;
  for (let i = 0; i < segLlarg; i++) {
    for (let j = 0; j < segTall; j++) {
      const a = i * fila + j;
      const b = (i + 1) * fila + j;
      const c = (i + 1) * fila + (j + 1);
      const d = i * fila + (j + 1);
      // El producte vectorial de la volta pel tangent apunta cap a fora.
      indexs.push(a, d, b, b, d, c);
    }
  }

  // Tapa inicial i tapa final
  const pInici = corba.getPoint(0);
  const idxInici = posicions.length / 3;
  posicions.push(pInici.x, pInici.y, pInici.z);
  uvs.push(0.5, 0);
  for (let j = 0; j < segTall; j++) indexs.push(idxInici, j + 1, j);

  const pFi = corba.getPoint(1);
  const idxFi = posicions.length / 3;
  posicions.push(pFi.x, pFi.y, pFi.z);
  uvs.push(0.5, 1);
  const baseFi = segLlarg * fila;
  for (let j = 0; j < segTall; j++) indexs.push(idxFi, baseFi + j, baseFi + j + 1);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(posicions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indexs);
  g.computeVertexNormals();
  return g;
}

/**
 * Prepara una peça geomètrica: deformació orgànica sense obrir costures, mapatge a l'atles 64x64,
 * ombrejat de vèrtexs d'estil 1999 i transformació local a l'os.
 * @param {THREE.BufferGeometry} geom Geometria d'entrada (es modifica i es retorna).
 * @param {number} colorHex Color base en hexadecimal.
 * @param {[number,number]} [celda=CELDA_ATLES.PEL] Cel·la de l'atles 64x64.
 * @param {object} [opcions] Opcions de modelatge.
 * @returns {THREE.BufferGeometry}
 */
export function prepararPeca(geom, colorHex, celda = CELDA_ATLES.PEL, opcions = {}) {
  const {
    escala = null,
    rot = null,
    pos = null,
    deformar = null,
    soroll = 0,
    llavor = 1,
    modeUV = 'uv',
    margeUV = 2 / 64,
    ombraBaix = 0.18,
  } = opcions;

  const posAttr = geom.attributes.position;
  if (!geom.attributes.normal) geom.computeVertexNormals();
  const normAttr = geom.attributes.normal;

  let minX = Infinity, maxX = -Infinity;
  let minY = Infinity, maxY = -Infinity;
  let minZ = Infinity, maxZ = -Infinity;

  for (let i = 0; i < posAttr.count; i++) {
    let x = posAttr.getX(i);
    let y = posAttr.getY(i);
    let z = posAttr.getZ(i);
    if (deformar) {
      const d = deformar(x, y, z);
      x = d[0]; y = d[1]; z = d[2];
    }
    if (soroll > 0) {
      const h = (hashPos3D(x, y, z, llavor) - 0.5) * 2 * soroll;
      x += normAttr.getX(i) * h;
      y += normAttr.getY(i) * h;
      z += normAttr.getZ(i) * h;
    }
    posAttr.setXYZ(i, x, y, z);
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }

  // Mapatge UV dins de la cel·la 16x16 de l'atles 64x64
  const [col, fila] = celda;
  const u0 = col * 0.25 + margeUV;
  const u1 = (col + 1) * 0.25 - margeUV;
  const v0 = 1 - (fila + 1) * 0.25 + margeUV;
  const v1 = 1 - fila * 0.25 - margeUV;

  const uvs = new Float32Array(posAttr.count * 2);
  const uvOrig = geom.attributes.uv;
  const rangX = Math.max(1e-5, maxX - minX);
  const rangY = Math.max(1e-5, maxY - minY);
  const rangZ = Math.max(1e-5, maxZ - minZ);

  for (let i = 0; i < posAttr.count; i++) {
    let su = 0.5;
    let sv = 0.5;
    if (modeUV === 'planarZ') {
      su = (posAttr.getX(i) - minX) / rangX;
      sv = (posAttr.getY(i) - minY) / rangY;
    } else if (modeUV === 'planarY') {
      su = (posAttr.getX(i) - minX) / rangX;
      sv = (posAttr.getZ(i) - minZ) / rangZ;
    } else if (uvOrig) {
      su = uvOrig.getX(i);
      if (su < 0 || su > 1) su %= 1;
      if (su < 0) su += 1;
      sv = uvOrig.getY(i);
      if (sv < 0 || sv > 1) sv %= 1;
      if (sv < 0) sv += 1;
    }
    uvs[i * 2] = u0 + su * (u1 - u0);
    uvs[i * 2 + 1] = v0 + sv * (v1 - v0);
  }
  geom.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));

  // Colors de vèrtex amb lleu oclusió ambiental a la part baixa
  _colorTmp.set(colorHex);
  const colors = new Float32Array(posAttr.count * 3);
  for (let i = 0; i < posAttr.count; i++) {
    const altRel = (posAttr.getY(i) - minY) / rangY;
    // Llum pintada al cantell superior i ombra freda als plecs inferiors.
    const ombra = ombraBaix * (1 - altRel);
    // La selecció del coure per color admet ombra però no sobreexposició.
    const realç = celda === CELDA_ATLES.METALL ? 0 : ombraBaix * altRel * altRel;
    const factor = 1 - 1.24 * ombra + realç;
    colors[i * 3] = Math.min(1, _colorTmp.r * factor);
    colors[i * 3 + 1] = Math.min(1, _colorTmp.g * factor);
    colors[i * 3 + 2] = Math.min(1, _colorTmp.b * (factor + 0.21 * ombra));
  }
  geom.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

  if (escala) geom.scale(escala[0], escala[1], escala[2]);
  if (rot) {
    if (rot[0]) geom.rotateX(rot[0]);
    if (rot[1]) geom.rotateY(rot[1]);
    if (rot[2]) geom.rotateZ(rot[2]);
  }
  if (pos) geom.translate(pos[0], pos[1], pos[2]);
  // Els icosaedres tenen vèrtexs duplicats per cara. Recalcular-los dona
  // facetes planes fins i tot a les galtes. Conservem la normal radial de Three.
  if (geom.type !== 'IcosahedronGeometry' || !geom.parameters.detail || deformar) {
    geom.computeVertexNormals();
  }

  // Eliminar atributs extres perquè mergeGeometries sempre tinga l'esquema exacte
  for (const nomAttr of Object.keys(geom.attributes)) {
    if (nomAttr !== 'position' && nomAttr !== 'normal' && nomAttr !== 'uv' && nomAttr !== 'color') {
      geom.deleteAttribute(nomAttr);
    }
  }
  return geom;
}

/**
 * Fusiona una llista de geometries estàtiques en una sola BufferGeometry neta.
 * @param {THREE.BufferGeometry[]} llista Geometries preparades amb prepararPeca.
 * @returns {THREE.BufferGeometry}
 */
export function fusionarGeometries(llista) {
  const convertides = llista.map((g) => (g.index ? g.toNonIndexed() : g));
  const fusio = mergeGeometries(convertides, false);
  for (let i = 0; i < llista.length; i++) {
    if (convertides[i] !== llista[i]) convertides[i].dispose();
    llista[i].dispose();
  }
  fusio.computeBoundingBox();
  fusio.computeBoundingSphere();
  return fusio;
}

function construirOssos(especOssos) {
  const llista = [];
  const mapa = {};
  for (const esp of especOssos) {
    const os = new THREE.Bone();
    os.name = esp.nom;
    os.position.set(esp.pos[0], esp.pos[1], esp.pos[2]);
    if (esp.rot) os.rotation.set(esp.rot[0], esp.rot[1], esp.rot[2]);
    llista.push(os);
    mapa[esp.nom] = os;
  }
  for (const esp of especOssos) {
    if (esp.pare && mapa[esp.pare]) {
      mapa[esp.pare].add(mapa[esp.nom]);
    }
  }
  return { llista, mapa, arrel: llista[0] };
}

/**
 * Compila una plantilla de pell rígida: fusiona totes les peces en una sola BufferGeometry
 * amb skinIndex i skinWeight al 100 % sobre cada os.
 * @param {Array<{nom:string, pare:string|null, pos:[number,number,number], rot?:[number,number,number]}>} especOssos
 * @param {Array<{os:string, geom:THREE.BufferGeometry}>} peces
 * @param {boolean} conservarIndex Manté els índexs de les peces en la pell.
 * @returns {{ geometria: THREE.BufferGeometry, especOssos: Array }}
 */
export function compilarPlantillaRigida(especOssos, peces, conservarIndex = false) {
  const { llista, mapa, arrel } = construirOssos(especOssos);
  arrel.updateMatrixWorld(true);

  const indexDelsOssos = {};
  especOssos.forEach((e, idx) => { indexDelsOssos[e.nom] = idx; });

  const geomsPreparades = [];
  for (const p of peces) {
    const idxOs = indexDelsOssos[p.os] ?? 0;
    const osRef = mapa[p.os] ?? llista[0];
    const g = conservarIndex ? p.geom : (p.geom.index ? p.geom.toNonIndexed() : p.geom.clone());
    if (conservarIndex && !g.index) {
      g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i));
    }
    if (g !== p.geom) p.geom.dispose();
    g.applyMatrix4(osRef.matrixWorld);

    const nVerts = g.attributes.position.count;
    const skinIdx = new Uint16Array(nVerts * 4);
    const skinWgt = new Float32Array(nVerts * 4);
    for (let i = 0; i < nVerts; i++) {
      skinIdx[i * 4] = idxOs;
      skinWgt[i * 4] = 1;
    }
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIdx, 4));
    g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWgt, 4));
    geomsPreparades.push(g);
  }

  const geometria = mergeGeometries(geomsPreparades, false);
  geometria.computeBoundingBox();
  geometria.computeBoundingSphere();
  if (geometria.boundingSphere) geometria.boundingSphere.radius *= 1.8;

  // El contorn recorre triangles consecutius. La pell pot conservar els vèrtexs
  // compartits i estalviar memòria d'ossos, normals, colors i parpelleig.
  let baseContorn = geometria;
  if (conservarIndex) {
    // Els flocs fins no projecten una segona silueta per damunt del pèl.
    const index = geometria.index;
    const visibles = [];
    let inici = 0;
    for (const g of geomsPreparades) {
      const fi = inici + g.index.count;
      if (!g.userData.senseContorn) {
        for (let i = inici; i < fi; i++) visibles.push(index.getX(i));
      }
      inici = fi;
    }
    geometria.setIndex(visibles);
    baseContorn = geometria.toNonIndexed();
    geometria.setIndex(index);
  }
  for (const g of geomsPreparades) g.dispose();
  const geometriaContorn = construirGeometriaContorn(baseContorn, especOssos, { conservarIndex });
  if (conservarIndex) baseContorn.dispose();
  if (geometriaContorn) {
    const disposeOrig = geometria.dispose.bind(geometria);
    geometria.dispose = () => {
      disposeOrig();
      geometriaContorn.dispose();
    };
  }
  return { geometria, geometriaContorn, especOssos };
}

/**
 * Instància un SkinnedMesh amb el seu propi Skeleton (més pell de contorn R2.3) a partir d'una plantilla.
 */
export function instanciarPlantillaRigida(plantilla, material = obtenirMaterialCriatura()) {
  const { llista, mapa, arrel } = construirOssos(plantilla.especOssos);
  const grup = new THREE.Group();
  const malla = new THREE.SkinnedMesh(plantilla.geometria, material);
  malla.frustumCulled = false;
  malla.add(arrel);
  arrel.updateMatrixWorld(true);
  const esquelet = new THREE.Skeleton(llista);
  malla.bind(esquelet);
  esquelet.update();
  grup.add(malla);
  if (plantilla.geometriaContorn) {
    const mallaContorn = new THREE.SkinnedMesh(plantilla.geometriaContorn, obtenirMaterialContorn());
    mallaContorn.name = 'contornSilueta';
    mallaContorn.frustumCulled = false;
    mallaContorn.bind(esquelet, malla.bindMatrix);
    grup.add(mallaContorn);
    grup.userData.mallaContorn = mallaContorn;
  }
  grup.updateMatrixWorld(true);
  return { grup, malla, esquelet, ossos: mapa, llistaOssos: llista };
}

function obtenirGeometriaProp(tipus) {
  if (tipus === 'caramels') {
    if (!geomSacCaramels) {
      const cosSac = prepararPeca(new THREE.SphereGeometry(0.068, 7, 6), 0xc89f68, CELDA_ATLES.ESPART, { escala: [1.05, 1.18, 0.95], soroll: 0.006, llavor: 71 });
      const collSac = prepararPeca(new THREE.CylinderGeometry(0.042, 0.022, 0.036, 6), 0xd6b07a, CELDA_ATLES.ESPART, { pos: [0, 0.082, 0] });
      const cordill = prepararPeca(new THREE.TorusGeometry(0.026, 0.007, 5, 7), 0x7b3fa0, CELDA_ATLES.TELA, { rot: [Math.PI / 2, 0, 0], pos: [0, 0.068, 0] });
      const dolcos = prepararPeca(new THREE.IcosahedronGeometry(0.026, 0), 0xffffff, CELDA_ATLES.CARAMELS, { escala: [1.1, 0.7, 1.1], pos: [0, 0.098, 0], ombraBaix: 0.05 });
      geomSacCaramels = fusionarGeometries([cosSac, collSac, cordill, dolcos]);
    }
    return geomSacCaramels;
  }
  if (!geomCaixetaItem) {
    const caixa = prepararPeca(new THREE.BoxGeometry(0.11, 0.09, 0.1), 0x9e6f42, CELDA_ATLES.FUSTA);
    const ferratge = prepararPeca(new THREE.BoxGeometry(0.116, 0.018, 0.106), 0x50545c, CELDA_ATLES.METALL, { pos: [0, 0.026, 0] });
    geomCaixetaItem = fusionarGeometries([caixa, ferratge]);
  }
  return geomCaixetaItem;
}

/**
 * Crea el controlador Visual complet amb interpolació suau d'animacions (~0,15 s),
 * suport de portant (sac de caramels o caixeta) i flash de dany sense mutar materials.
 */
export function crearControladorVisual({
  grup,
  malla,
  esquelet,
  ossos,
  especOssos,
  anims,
  alcada,
  radi,
  materialBase = obtenirMaterialCriatura(),
  osPortar = 'cos',
  offsetPortar = [0, 0.04, -0.085],
  escalaPortar = 1,
}) {
  const estatOssos = especOssos.map((esp) => {
    const os = ossos[esp.nom];
    const basePos = new THREE.Vector3(esp.pos[0], esp.pos[1], esp.pos[2]);
    const baseQuat = new THREE.Quaternion().setFromEuler(
      new THREE.Euler(esp.rot?.[0] ?? 0, esp.rot?.[1] ?? 0, esp.rot?.[2] ?? 0)
    );
    return {
      nom: esp.nom,
      os,
      basePos,
      baseQuat,
      origenPos: basePos.clone(),
      origenQuat: baseQuat.clone(),
      rx: 0, ry: 0, rz: 0,
      dx: 0, dy: 0, dz: 0,
      sx: 1, sy: 1, sz: 1,
    };
  });
  const mapaEstat = Object.fromEntries(estatOssos.map((e) => [e.nom, e]));
  let tempsVida = 0;
  const parpelleig = malla?.morphTargetDictionary?.parpelleig;
  const faseRespir = hashPos3D(serialRespir++, 0, 0, 13) * Math.PI * 2;
  if (grup?.userData?.mallaContorn && malla) {
    grup.userData.mallaContorn.scale.copy(malla.scale);
    grup.updateMatrixWorld(true);
  }

  const posador = {
    rot(nom, rx = 0, ry = 0, rz = 0) {
      const e = mapaEstat[nom];
      if (!e) return;
      e.rx = rx; e.ry = ry; e.rz = rz;
    },
    pos(nom, dx = 0, dy = 0, dz = 0) {
      const e = mapaEstat[nom];
      if (!e) return;
      e.dx = dx; e.dy = dy; e.dz = dz;
    },
    escala(nom, sx = 1, sy = sx, sz = sx) {
      const e = mapaEstat[nom];
      if (!e) return;
      e.sx = sx; e.sy = sy; e.sz = sz;
    },
  };

  let animActual = ANIM.REPOS;
  let tempsAnim = 0;
  let transicio = 1;
  let tempsFlash = 0;
  let tipusPortat = null;
  let mallaPortada = null;

  function sincronitzarPortant(portant) {
    const t = typeof portant === 'string' ? portant : portant?.tipus;
    const nouTipus = t === 'caramels' || t === 'item' ? t : null;
    if (nouTipus === tipusPortat) return;
    const pare = ossos[osPortar] || grup;
    if (mallaPortada) {
      pare.remove(mallaPortada);
      mallaPortada = null;
    }
    tipusPortat = nouTipus;
    if (nouTipus) {
      mallaPortada = new THREE.Mesh(obtenirGeometriaProp(nouTipus), obtenirMaterialCriatura());
      mallaPortada.position.set(offsetPortar[0], offsetPortar[1], offsetPortar[2]);
      mallaPortada.scale.setScalar(escalaPortar);
      pare.add(mallaPortada);
    }
  }

  /** C13 · Se suma damunt de l'animació: pit que batega, cap que acompanya, maluc que es balanceja. */
  function respirar(dt, demanada) {
    tempsVida += dt;
    // Mana la demanada: qui dorm respira encara que caiga a la pose d'estabornit.
    const pes = PES_RESPIRACIO[demanada] ?? PES_RESPIRACIO[animActual] ?? 0;
    if (pes <= 0) return;
    const dorm = demanada === ANIM.DORMIR || animActual === ANIM.DORMIR;
    const periode = dorm ? RESPIRACIO.periodeDormir : RESPIRACIO.periode;
    const angle = faseRespir + (tempsVida / periode) * Math.PI * 2;
    const onada = Math.sin(angle);
    const puja = onada * RESPIRACIO.puja * alcada * pes;
    const pit = mapaEstat.cos;
    if (pit) {
      pit.dy += puja;
      const inflat = onada * RESPIRACIO.pit * pes;
      pit.sx += inflat * 0.5; pit.sz += inflat * 0.5; pit.sy += inflat;
    }
    if (mapaEstat.cap) mapaEstat.cap.rx += -onada * RESPIRACIO.nod * pes;
    if (mapaEstat.maluc) mapaEstat.maluc.dx += Math.sin(angle * 0.5 + 1.1) * RESPIRACIO.balanceig * puja;
  }

  return {
    objecte: grup,
    alcada,
    radi,
    actualitzar(dt, entitat = {}) {
      const dtSegur = Math.max(0, Math.min(0.2, dt || 0));
      const vel = entitat?.animVel ?? 1;
      const demanada = entitat?.enMa ? ANIM.PENJAT : (entitat?.anim || ANIM.REPOS);
      const resolta = resoldreAnimacio(demanada, anims);

      if (resolta !== animActual) {
        for (const e of estatOssos) {
          e.origenPos.copy(e.os.position);
          e.origenQuat.copy(e.os.quaternion);
        }
        animActual = resolta;
        transicio = 0;
        if (resolta === ANIM.ATACAR || resolta === ANIM.FERIT || resolta === ANIM.CELEBRAR) {
          tempsAnim = 0;
        }
      }

      tempsAnim += dtSegur * vel;
      sincronitzarPortant(entitat?.portant);

      for (const e of estatOssos) {
        e.rx = 0; e.ry = 0; e.rz = 0;
        e.dx = 0; e.dy = 0; e.dz = 0;
        e.sx = 1; e.sy = 1; e.sz = 1;
      }

      const fn = anims[animActual] || anims[ANIM.REPOS];
      if (fn) fn(tempsAnim, posador, entitat);
      respirar(dtSegur, demanada);
      if (parpelleig !== undefined) {
        const fase = (tempsVida + faseRespir) % 4.7;
        const tancar = demanada === ANIM.DORMIR ? 1 : Math.max(0, 1 - Math.abs(fase - 0.11) / 0.11);
        malla.morphTargetInfluences[parpelleig] = tancar * tancar * (3 - 2 * tancar);
      }

      if (transicio < 1) {
        transicio = Math.min(1, transicio + dtSegur / DURADA_TRANSICIO);
      }
      const s = transicio * transicio * (3 - 2 * transicio);

      for (const e of estatOssos) {
        _vecTmp.set(e.basePos.x + e.dx, e.basePos.y + e.dy, e.basePos.z + e.dz);
        _eulerTmp.set(e.rx, e.ry, e.rz);
        _quatTmp.setFromEuler(_eulerTmp);
        _quatTmp.premultiply(e.baseQuat);

        if (s < 1) {
          e.os.position.lerpVectors(e.origenPos, _vecTmp, s);
          e.os.quaternion.slerpQuaternions(e.origenQuat, _quatTmp, s);
        } else {
          e.os.position.copy(_vecTmp);
          e.os.quaternion.copy(_quatTmp);
        }
        e.os.scale.set(e.sx, e.sy, e.sz);
      }

      if (tempsFlash > 0) {
        tempsFlash -= dtSegur;
        if (tempsFlash <= 0) {
          malla.material = materialBase;
          if (mallaPortada) mallaPortada.material = obtenirMaterialCriatura();
        }
      }
    },
    flash(color = 0xfff0c8) {
      tempsFlash = DURADA_FLASH;
      const matF = obtenirMaterialFlash(color);
      malla.material = matF;
      if (mallaPortada) mallaPortada.material = matF;
    },
    destruir() {
      malla.material = materialBase;
      if (mallaPortada && mallaPortada.parent) {
        mallaPortada.parent.remove(mallaPortada);
        mallaPortada = null;
      }
      esquelet?.dispose();
    },
  };
}

/** Allibera les geometries compartides dels accessoris portats. */
export function alliberarEsquelets() {
  geomSacCaramels?.dispose();
  geomCaixetaItem?.dispose();
  geomSacCaramels = null;
  geomCaixetaItem = null;
  alliberarContorns();
}
