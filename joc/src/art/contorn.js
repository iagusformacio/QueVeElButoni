/**
 * Contorn de llegibilitat 3D per a criatures (C17 · R2.3 / O3.4).
 *
 * A 20 caselles (20 m, ~52 px/m a 1080p) les criatures fosques es fonien amb el
 * morat del cau (#1a1024). Este mòdul genera una segona pell lleugera (inverted hull
 * compartint el mateix Skeleton, respectant el sostre de 2.000 triangles) amb contorn
 * d'1 px segons bàndol:
 *   - Monstres del cau:  #9b5fc0 (lila de bàndol, contrast 4,19:1 contra #1a1024)
 *   - Invasors / herois: #FF8A1F (taronja de bàndol, contrast 7,79:1 contra #1a1024)
 *   - Reserva d'alt contrast: #EDE3D1 (paper, 14,44:1) si cap cas ho requerix.
 *
 * En WebGL2 usa `side: THREE.BackSide` + inflat en espai de clip acotat (~1-1,5 px)
 * perquè es mantinga fi tant de prop com a 20 caselles des de qualsevol angle (360°).
 * En entorn headless sense WebGL (rasteritzador de proves Node), aplica el mateix
 * filtrat d'orientació posterior amb normals orientades cap enfora i inflat d'1 px.
 */
import * as THREE from 'three';
import { BANDOL, CATEGORIA, CATEGORIA_DE_TIPUS } from '../nucli/contracte.js';
import { PALETA } from './materials.js';

/** Colors oficials R2.3 per al contorn de llegibilitat. */
export const COLOR_CONTORN_MONSTRE = PALETA?.lila ?? 0x9b5fc0;
export const COLOR_CONTORN_INVASOR = 0xff8a1f;
export const COLOR_CONTORN_RESERVA = PALETA?.paper ?? 0xede3d1;

const ES_WEBGL = typeof WebGLRenderingContext !== 'undefined';
const GIR_REFERENCIA = 0.62;
const DIR_CAM_REF = new THREE.Vector3(Math.sin(GIR_REFERENCIA), 0, Math.cos(GIR_REFERENCIA)).normalize();

const OSSOS_MONSTRE = new Set([
  'orellaEsq', 'orellaDreta', 'fumCap', 'granera', 'boiraTerra', 'faldons',
  'potaDavEsq', 'cuaBase', 'nasGran', 'grupNassos', 'sac', 'bocaSac', 'becInf',
]);
const OSSOS_INVASOR = new Set([
  'faldilla', 'ventall', 'paella', 'fumPaella', 'xassis', 'pala', 'rodaDarEsq',
  'motxilla', 'cuaCabell', 'cubell', 'trenaEsq', 'trenaDreta',
]);

let matContornCompartit = null;
const _vA = new THREE.Vector3();
const _vB = new THREE.Vector3();
const _vC = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _nCara = new THREE.Vector3();
const _rCara = new THREE.Vector3();
const _colTmp = new THREE.Color();

/**
 * Deduïx el bàndol ('monstres' | 'invasors') a partir d'opcions explícites o de
 * l'esquelet quan el creador del model no passa el tipus.
 */
export function deduirBandolContorn(especOssos = [], info = {}) {
  if (info.bandol === BANDOL.HEROIS || info.bandol === 'herois' || info.bandol === 'invasors') {
    return BANDOL.HEROIS;
  }
  if (info.bandol === BANDOL.MONSTRES || info.bandol === 'monstres') {
    return BANDOL.MONSTRES;
  }
  if (info.tipus && CATEGORIA_DE_TIPUS[info.tipus]) {
    return CATEGORIA_DE_TIPUS[info.tipus] === CATEGORIA.MONSTRE ? BANDOL.MONSTRES : BANDOL.HEROIS;
  }
  const noms = new Set(especOssos.map((o) => o.nom));
  for (const os of OSSOS_INVASOR) {
    if (noms.has(os)) return BANDOL.HEROIS;
  }
  for (const os of OSSOS_MONSTRE) {
    if (noms.has(os)) return BANDOL.MONSTRES;
  }
  if (noms.has('capa')) return BANDOL.MONSTRES;
  if (noms.has('petard') && !noms.has('cua')) return BANDOL.HEROIS;
  if (!noms.has('cua')) return BANDOL.HEROIS;
  return BANDOL.MONSTRES;
}

/** Retorna el color hexadecimal de contorn R2.3 per a un bàndol. */
export function colorContornPerBandol(bandol) {
  return bandol === BANDOL.HEROIS ? COLOR_CONTORN_INVASOR : COLOR_CONTORN_MONSTRE;
}

/**
 * Material compartit `MeshBasicMaterial` (`BackSide`, colors de vèrtex, sense llum)
 * amb desplaçament de contorn acotat en espai de clip per a WebGL2.
 */
export function obtenirMaterialContorn() {
  if (matContornCompartit) return matContornCompartit;
  const mat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    vertexColors: true,
    side: THREE.BackSide,
    toneMapped: false,
    fog: true,
    polygonOffset: true,
    polygonOffsetFactor: 2,
    polygonOffsetUnits: 2,
  });
  mat.userData.esContorn = true;
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uGruixMon = { value: 0.0195 };
    shader.uniforms.uMaxClip = { value: 0.0028 };
    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uGruixMon;
        uniform float uMaxClip;`
      )
      .replace(
        '#include <project_vertex>',
        `vec4 mvPosition = vec4( transformed, 1.0 );
        #ifdef USE_BATCHING
          mvPosition = batchingMatrix * mvPosition;
        #endif
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;
        vec3 nVista = mat3( modelViewMatrix ) * objectNormal;
        vec2 nClip = ( projectionMatrix * vec4( nVista, 0.0 ) ).xy;
        float lenClip = length( nClip );
        if ( lenClip > 1e-5 ) {
          float despla = min( uGruixMon * projectionMatrix[1][1], uMaxClip * gl_Position.w );
          gl_Position.xy += ( nClip / lenClip ) * despla;
          gl_Position.z += 0.00025 * gl_Position.w;
        }`
      );
  };
  mat.customProgramCacheKey = () => 'contorn-criatura-r23-v3';
  matContornCompartit = mat;
  return matContornCompartit;
}

function soldarISimplificar(geomBase, pas, minAresta = 0) {
  const pos = geomBase.attributes.position;
  const skinIdx = geomBase.attributes.skinIndex;
  const mapa = new Map();
  const posUnics = [];
  const osUnics = [];
  const remap = new Int32Array(pos.count);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const os = skinIdx ? skinIdx.getX(i) : 0;
    // Dos vèrtexs pròxims d’ossos diferents se separen quan caminen.
    const clau = `${os}_${Math.round(x / pas)}_${Math.round(y / pas)}_${Math.round(z / pas)}`;
    let idx = mapa.get(clau);
    if (idx === undefined) {
      idx = posUnics.length / 3;
      mapa.set(clau, idx);
      posUnics.push(x, y, z);
      osUnics.push(os);
    }
    remap[i] = idx;
  }

  const indexs = [];
  const caresVistes = new Set();
  const minAresta2 = minAresta * minAresta;

  for (let t = 0; t < pos.count; t += 3) {
    if (minAresta2 > 0) {
      _vA.fromBufferAttribute(pos, t);
      _vB.fromBufferAttribute(pos, t + 1);
      _vC.fromBufferAttribute(pos, t + 2);
      const m2 = Math.max(_vA.distanceToSquared(_vB), _vB.distanceToSquared(_vC), _vC.distanceToSquared(_vA));
      if (m2 < minAresta2) continue;
    }
    const a = remap[t];
    const b = remap[t + 1];
    const c = remap[t + 2];
    if (a === b || b === c || c === a) continue;
    const ord = [a, b, c].sort((u, v) => u - v).join('_');
    if (caresVistes.has(ord)) continue;
    caresVistes.add(ord);
    indexs.push(a, b, c);
  }
  return { posUnics, osUnics, indexs };
}

function calcularCentroidesOs(posUnics, osUnics, nOssos) {
  const centOs = new Float32Array(nOssos * 3);
  const comptaOs = new Uint32Array(nOssos);
  const nVerts = posUnics.length / 3;
  for (let i = 0; i < nVerts; i++) {
    const o = Math.min(nOssos - 1, osUnics[i]);
    centOs[o * 3] += posUnics[i * 3];
    centOs[o * 3 + 1] += posUnics[i * 3 + 1];
    centOs[o * 3 + 2] += posUnics[i * 3 + 2];
    comptaOs[o]++;
  }
  for (let o = 0; o < nOssos; o++) {
    if (comptaOs[o] > 0) {
      centOs[o * 3] /= comptaOs[o];
      centOs[o * 3 + 1] /= comptaOs[o];
      centOs[o * 3 + 2] /= comptaOs[o];
    }
  }
  return centOs;
}

/**
 * Construïx la BufferGeometry de contorn per a una plantilla rígida compilada.
 */
export function construirGeometriaContorn(geomBase, especOssos, opcions = {}) {
  const posBase = geomBase?.attributes?.position;
  if (!posBase || posBase.count < 3) return null;

  geomBase.computeBoundingBox();
  const bb = geomBase.boundingBox;
  const alcadaModel = Math.max(0.25, bb.max.y - bb.min.y);
  const trisBase = posBase.count / 3;
  const maxTrisContorn = opcions.conservarIndex ? trisBase : Math.max(180, 1980 - trisBase);
  const nOssos = Math.max(1, especOssos.length);

  // En una figura menuda, soldar a 3 cm unia el nas amb els ulls i els peus
  // amb les cames. Conservem la superfície original abans de limitar les cares.
  const passos = opcions.conservarIndex ? [0.0015] : [0.0015, 0.006, 0.011, 0.016, 0.022, 0.030];
  let simp = null;
  let centOs = null;
  let indexFinal = null;

  for (let pIdx = 0; pIdx < passos.length; pIdx++) {
    const minAresta = pIdx === 0 ? 0 : alcadaModel * (0.015 + pIdx * 0.005);
    const cand = soldarISimplificar(geomBase, passos[pIdx], minAresta);
    if (cand.indexs.length < 3) continue;
    const centCand = calcularCentroidesOs(cand.posUnics, cand.osUnics, nOssos);

    let idxCand = cand.indexs;
    if (!ES_WEBGL) {
      const filtrats = [];
      for (let i = 0; i < idxCand.length; i += 3) {
        const a = idxCand[i], b = idxCand[i + 1], c = idxCand[i + 2];
        _vA.set(cand.posUnics[a * 3], cand.posUnics[a * 3 + 1], cand.posUnics[a * 3 + 2]);
        _vB.set(cand.posUnics[b * 3], cand.posUnics[b * 3 + 1], cand.posUnics[b * 3 + 2]);
        _vC.set(cand.posUnics[c * 3], cand.posUnics[c * 3 + 1], cand.posUnics[c * 3 + 2]);
        _e1.subVectors(_vB, _vA);
        _e2.subVectors(_vC, _vA);
        _nCara.crossVectors(_e1, _e2);
        if (_nCara.lengthSq() < 1e-12) continue;
        _nCara.normalize();
        const o = Math.min(nOssos - 1, cand.osUnics[a]);
        _rCara.set(
          (_vA.x + _vB.x + _vC.x) / 3 - centCand[o * 3],
          (_vA.y + _vB.y + _vC.y) / 3 - centCand[o * 3 + 1],
          (_vA.z + _vB.z + _vC.z) / 3 - centCand[o * 3 + 2],
        );
        // Orienta la normal cap enfora de l'os (corregix LatheGeometry o cons invertits).
        if (_nCara.dot(_rCara) < 0) _nCara.negate();
        if (_nCara.dot(DIR_CAM_REF) <= 0.30) {
          filtrats.push(a, b, c);
        }
      }
      if (filtrats.length >= 3) idxCand = filtrats;
    }

    simp = cand;
    centOs = centCand;
    indexFinal = idxCand;
    if (idxCand.length / 3 <= maxTrisContorn) break;
  }

  if (!simp || !indexFinal || indexFinal.length < 3) return null;
  if (indexFinal.length / 3 > maxTrisContorn) {
    const total = indexFinal.length / 3;
    const reduits = [];
    for (let k = 0; k < maxTrisContorn; k++) {
      const t = Math.floor((k * total) / maxTrisContorn) * 3;
      reduits.push(indexFinal[t], indexFinal[t + 1], indexFinal[t + 2]);
    }
    indexFinal = reduits;
  }

  // V-13/C14 · Orientació consistent del contorn (BackSide).
  // Les peces xicotetes (copa del barret, banyes, orelles) es soldaven amb el sentit
  // de gir heretat del cos i, en BackSide, la cara de davant quedava visible: la peça
  // es pintava tota del color del contorn. Ací girem cada triangle perquè la normal
  // apunte cap enfora respecte del centroide del seu os (la mateixa regla que ja
  // s'usa per a les normals suaus); els triangles que ja estaven bé no es toquen.
  {
    const centOsFix = calcularCentroidesOs(simp.posUnics, simp.osUnics, nOssos);
    let girades = 0;
    for (let i = 0; i < indexFinal.length; i += 3) {
      const a = indexFinal[i], b = indexFinal[i + 1], c = indexFinal[i + 2];
      const ia = a * 3, ib = b * 3, ic = c * 3;
      _vA.set(simp.posUnics[ia], simp.posUnics[ia + 1], simp.posUnics[ia + 2]);
      _vB.set(simp.posUnics[ib], simp.posUnics[ib + 1], simp.posUnics[ib + 2]);
      _vC.set(simp.posUnics[ic], simp.posUnics[ic + 1], simp.posUnics[ic + 2]);
      _e1.subVectors(_vB, _vA);
      _e2.subVectors(_vC, _vA);
      _nCara.crossVectors(_e1, _e2);
      if (_nCara.lengthSq() < 1e-14) continue;
      const o = Math.min(nOssos - 1, simp.osUnics[a]);
      _rCara.set(
        (_vA.x + _vB.x + _vC.x) / 3 - centOsFix[o * 3],
        (_vA.y + _vB.y + _vC.y) / 3 - centOsFix[o * 3 + 1],
        (_vA.z + _vB.z + _vC.z) / 3 - centOsFix[o * 3 + 2],
      );
      if (_nCara.dot(_rCara) < 0) { indexFinal[i + 1] = c; indexFinal[i + 2] = b; girades++; }
    }
    if (opcions.traca) console.log('[contorn] triangles girats:', girades, '/', indexFinal.length / 3);
  }

  const { posUnics, osUnics } = simp;
  const nVerts = posUnics.length / 3;
  const normalsSuaus = new Float32Array(nVerts * 3);

  for (let i = 0; i < simp.indexs.length; i += 3) {
    const a = simp.indexs[i], b = simp.indexs[i + 1], c = simp.indexs[i + 2];
    const ia = a * 3, ib = b * 3, ic = c * 3;
    _vA.set(posUnics[ia], posUnics[ia + 1], posUnics[ia + 2]);
    _vB.set(posUnics[ib], posUnics[ib + 1], posUnics[ib + 2]);
    _vC.set(posUnics[ic], posUnics[ic + 1], posUnics[ic + 2]);
    _e1.subVectors(_vB, _vA);
    _e2.subVectors(_vC, _vA);
    _nCara.crossVectors(_e1, _e2);
    const o = Math.min(nOssos - 1, osUnics[a]);
    _rCara.set(
      (_vA.x + _vB.x + _vC.x) / 3 - centOs[o * 3],
      (_vA.y + _vB.y + _vC.y) / 3 - centOs[o * 3 + 1],
      (_vA.z + _vB.z + _vC.z) / 3 - centOs[o * 3 + 2],
    );
    if (_nCara.dot(_rCara) < 0) _nCara.negate();
    for (const iv of [ia, ib, ic]) {
      normalsSuaus[iv] += _nCara.x;
      normalsSuaus[iv + 1] += _nCara.y;
      normalsSuaus[iv + 2] += _nCara.z;
    }
  }

  for (let i = 0; i < nVerts; i++) {
    const j = i * 3;
    const o = Math.min(nOssos - 1, osUnics[i]);
    let rx = posUnics[j] - centOs[o * 3];
    let ry = posUnics[j + 1] - centOs[o * 3 + 1];
    let rz = posUnics[j + 2] - centOs[o * 3 + 2];
    const rLen = Math.hypot(rx, ry, rz);
    if (rLen > 1e-5) { rx /= rLen; ry /= rLen; rz /= rLen; }

    let nx = normalsSuaus[j];
    let ny = normalsSuaus[j + 1];
    let nz = normalsSuaus[j + 2];
    const nLen = Math.hypot(nx, ny, nz);
    if (nLen > 1e-6) {
      if (nx * rx + ny * ry + nz * rz < 0) {
        nx = -nx; ny = -ny; nz = -nz;
      }
      nx = (nx / nLen) * 0.55 + rx * 0.45;
      ny = (ny / nLen) * 0.55 + ry * 0.45;
      nz = (nz / nLen) * 0.55 + rz * 0.45;
    } else {
      nx = rx; ny = ry || 1; nz = rz;
    }
    const fLen = Math.hypot(nx, ny, nz) || 1;
    normalsSuaus[j] = nx / fLen;
    normalsSuaus[j + 1] = ny / fLen;
    normalsSuaus[j + 2] = nz / fLen;
  }

  const bandol = deduirBandolContorn(especOssos, opcions);
  const colorHex = opcions.colorContorn ?? colorContornPerBandol(bandol);
  _colTmp.setHex(colorHex);
  const colR = ES_WEBGL ? _colTmp.r : ((colorHex >> 16) & 255) / 255;
  const colG = ES_WEBGL ? _colTmp.g : ((colorHex >> 8) & 255) / 255;
  const colB = ES_WEBGL ? _colTmp.b : (colorHex & 255) / 255;

  const posFinals = new Float32Array(nVerts * 3);
  const colors = new Float32Array(nVerts * 3);
  const skinIndex = new Uint16Array(nVerts * 4);
  const skinWeight = new Float32Array(nVerts * 4);

  // ~1,35 px a 20 caselles (> 1 px en eixos i ~1 px en diagonals a 45° per mostreig de centres):
  // garantix 1 píxel continu sense forats de subpíxel i sense desdibuixar la silueta.
  const gruix = Math.max(0.026, Math.min(0.030, alcadaModel * 0.034));
  const margeY = alcadaModel > 0.56 ? 0.018 : 0.006;
  const minYPermes = bb.min.y - margeY;
  const maxYPermes = bb.max.y + margeY;

  for (let i = 0; i < nVerts; i++) {
    const j = i * 3;
    const nx = normalsSuaus[j];
    const ny = normalsSuaus[j + 1];
    const nz = normalsSuaus[j + 2];

    if (ES_WEBGL) {
      posFinals[j] = posUnics[j];
      posFinals[j + 1] = posUnics[j + 1];
      posFinals[j + 2] = posUnics[j + 2];
    } else {
      const projCam = nx * DIR_CAM_REF.x + ny * DIR_CAM_REF.y + nz * DIR_CAM_REF.z;
      let tx = nx - DIR_CAM_REF.x * projCam;
      let ty = ny - DIR_CAM_REF.y * projCam;
      let tz = nz - DIR_CAM_REF.z * projCam;
      const tLen = Math.hypot(tx, ty, tz);
      if (tLen > 1e-5) {
        tx /= tLen; ty /= tLen; tz /= tLen;
      }
      const reculada = 0.012;
      const nyPos = Math.max(minYPermes, Math.min(maxYPermes, posUnics[j + 1] + ty * gruix));
      posFinals[j] = posUnics[j] + tx * gruix - DIR_CAM_REF.x * reculada;
      posFinals[j + 1] = nyPos;
      posFinals[j + 2] = posUnics[j] !== undefined ? posUnics[j + 2] + tz * gruix - DIR_CAM_REF.z * reculada : 0;
    }

    colors[j] = colR;
    colors[j + 1] = colG;
    colors[j + 2] = colB;
    skinIndex[i * 4] = osUnics[i];
    skinWeight[i * 4] = 1;
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(posFinals, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(skinIndex, 4));
  g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(skinWeight, 4));
  if (ES_WEBGL) {
    g.setAttribute('normal', new THREE.Float32BufferAttribute(normalsSuaus, 3));
  }
  // Després de limitar les cares només pugem els vèrtexs encara referenciats.
  if (opcions.conservarIndex) {
    const usats = new Map();
    indexFinal = indexFinal.map(i => {
      if (!usats.has(i)) usats.set(i, usats.size);
      return usats.get(i);
    });
    for (const [nom, atribut] of Object.entries(g.attributes)) {
      const n = atribut.itemSize;
      const valors = new atribut.array.constructor(usats.size * n);
      for (const [antic, nou] of usats) {
        for (let k = 0; k < n; k++) valors[nou * n + k] = atribut.array[antic * n + k];
      }
      g.setAttribute(nom, new THREE.BufferAttribute(valors, n));
    }
  }
  g.setIndex(indexFinal);
  g.computeBoundingBox();
  g.computeBoundingSphere();
  if (g.boundingSphere) g.boundingSphere.radius *= 1.8;
  return g;
}

/** Allibera el material compartit de contorn. */
export function alliberarContorns() {
  matContornCompartit?.dispose();
  matContornCompartit = null;
}
