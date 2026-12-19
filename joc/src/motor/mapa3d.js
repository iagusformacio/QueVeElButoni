/**
 * mapa3d.js — El mapa de 48×48 caselles, pintat amb instàncies i actualitzat
 * a trossos (cost constant per casella via `PilaInstancies`, pressupost 4 ms).
 */

import * as THREE from 'three';
import { EV, TERRENY, ALT_MUR, BANDOL, COLOR_SALA } from '../nucli/contracte.js';
import { texturaTerreny, actualitzarTextures, alliberarTextures, COLOR_TERRENY } from './textures_basiques.js';
import { PilaInstancies } from './instancies.js';

/** Nom de textura de cada terreny sòlid. */
const NOM_SOLID = Object.freeze({
  [TERRENY.ROCA]: 'roca',
  [TERRENY.TERRA]: 'terra',
  [TERRENY.VETA]: 'veta',
  [TERRENY.TORRO]: 'torro',
  [TERRENY.MUR_FORT]: 'mur_fort',
});

/** Tints i ajustos. */
const COLOR_MARCAT = 0xffd24a;
const COLOR_RUINA = 0xb9ad98;
const MAX_CASELLES_PER_FOTOGRAMA = 800;
const PRESSUPOST_MS = 4;

const _color = new THREE.Color();

/* ───────────── R11.2-2b · PEDRA AMB VOLUM (IAGUS) ─────────────
 * La roca del cau no és un pla morat: cada bloc té cantells arrodonits, un
 * mapa de normals pintat amb codi i un to de pedra que la llum de les torxes
 * pot tocar. Tot és UNA geometria i UN material per clau, compartits per les
 * instàncies: el cost en draw calls no es mou.
 */

const acota = (v, a, b) => (v < a ? a : (v > b ? b : v));

/**
 * Interruptor de les arestes arrodonides (R11.2-2b). Amb `true` cada bloc de
 * roca són ~48 triangles en compte de 12 (mesurat: 157k → 291k en la càmera
 * inicial); els draw calls NO canvien. Si algun dia cal tornar arrere en una
 * màquina molt fluixa, posar-ho a `false` i tot el mòdul continua funcionant.
 */
export const ARESTES_RODES = true;

/**
 * Caixa amb les arestes arrodonides (pedra tallada a mà).
 * @param {number} ample
 * @param {number} alt
 * @param {number} fons
 * @param {number} [radi] radi del cantell
 * @param {number} [seg] subdivisions per cara
 * @returns {THREE.BufferGeometry}
 */
export function caixaPedra(ample, alt, fons, radi = 0.11, seg = 2) {
  const g = new THREE.BoxGeometry(ample, alt, fons, seg, seg, seg);
  const pos = g.attributes.position;
  const hw = ample / 2;
  const hh = alt / 2;
  const hd = fons / 2;
  const r = Math.min(radi, hw * 0.45, hh * 0.45, hd * 0.45);
  const v = new THREE.Vector3();
  const q = new THREE.Vector3();
  const n = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    q.set(acota(v.x, -hw + r, hw - r), acota(v.y, -hh + r, hh - r), acota(v.z, -hd + r, hd - r));
    n.copy(v).sub(q);
    const l = n.length();
    if (l > 1e-6) v.copy(q).addScaledVector(n.multiplyScalar(1 / l), r);
    pos.setXYZ(i, v.x, v.y, v.z);
  }
  pos.needsUpdate = true;
  g.computeVertexNormals();
  g.computeBoundingSphere();
  return g;
}

/** Mapa de normals de pedra (relleu fi) pintat amb codi, 64×64, periòdic. */
const cacheNormals = new Map();
export function normalsPedra(nom, forca = 2.2) {
  if (cacheNormals.has(nom)) return cacheNormals.get(nom);
  const M = 64;
  let s = 0;
  for (let i = 0; i < nom.length; i++) s = (s * 131 + nom.charCodeAt(i)) >>> 0;
  const atzar = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const h = new Float32Array(M * M);
  const octava = (freq, pes) => {
    const graella = new Float32Array(freq * freq);
    for (let i = 0; i < graella.length; i++) graella[i] = atzar();
    for (let y = 0; y < M; y++) {
      for (let x = 0; x < M; x++) {
        const gx = (x / M) * freq;
        const gy = (y / M) * freq;
        const x0 = Math.floor(gx);
        const y0 = Math.floor(gy);
        const fx = gx - x0;
        const fy = gy - y0;
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const a = graella[(y0 % freq) * freq + (x0 % freq)];
        const b = graella[(y0 % freq) * freq + ((x0 + 1) % freq)];
        const c = graella[((y0 + 1) % freq) * freq + (x0 % freq)];
        const d = graella[((y0 + 1) % freq) * freq + ((x0 + 1) % freq)];
        h[y * M + x] += pes * ((a * (1 - sx) + b * sx) * (1 - sy) + (c * (1 - sx) + d * sx) * sy);
      }
    }
  };
  octava(4, 1);
  octava(8, 0.55);
  octava(16, 0.3);
  const dades = new Uint8Array(M * M * 4);
  for (let y = 0; y < M; y++) {
    for (let x = 0; x < M; x++) {
      const hl = h[y * M + ((x + M - 1) % M)];
      const hr = h[y * M + ((x + 1) % M)];
      const hu = h[((y + M - 1) % M) * M + x];
      const hd = h[((y + 1) % M) * M + x];
      let nx = (hl - hr) * forca;
      let ny = (hu - hd) * forca;
      let nz = 1;
      const l = Math.hypot(nx, ny, nz);
      nx /= l; ny /= l; nz /= l;
      const i = (y * M + x) * 4;
      dades[i] = Math.round((nx * 0.5 + 0.5) * 255);
      dades[i + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      dades[i + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      dades[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(dades, M, M, THREE.RGBAFormat);
  tex.name = `normals_${nom}`;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.needsUpdate = true;
  cacheNormals.set(nom, tex);
  return tex;
}

// El perfil del cau es forma amb mòduls d'una casella. L'eix Z positiu
// mira al corredor i l'origen coincidix amb la junta entre les dos caselles.
const PERFILS = {
  morella:   { pedra: 0xad8069, vora: 0xe9b57a, esmalt: 0x952e28, fulla: 0x648649, llum: 0xff892d },
  peniscola: { pedra: 0xb9afa1, vora: 0xffe6bc, esmalt: 0x12688e, fulla: 0x418779, llum: 0x5de9ff },
  castello:  { pedra: 0x988577, vora: 0xe5cc85, esmalt: 0x267651, fulla: 0x7ca844, llum: 0xc3ff61 },
  vilareal:  { pedra: 0xb4784f, vora: 0xffda87, esmalt: 0x215898, fulla: 0x438542, llum: 0xffb835 },
};
const COSTATS = [[0, 1, 0], [1, 0, Math.PI / 2], [0, -1, Math.PI], [-1, 0, -Math.PI / 2]];

function esculpirVora(tipus, lloc, lleuger) {
  const pal = PERFILS[lloc] ?? PERFILS.morella;
  const pos = [], colors = [], index = [], uv = [];
  const to = new THREE.Color();

  // Cantells de pedra amb cares planes i ombra pintada a les juntes.
  function cara(punts, color, intensitat = 1) {
    const inici = pos.length / 3;
    to.setHex(color);
    for (const [x, y, z] of punts) {
      pos.push(x, y, z);
      const llum = (color === pal.llum ? 6.2 : intensitat) * (0.63 + 0.37 * Math.min(1, y + 0.12));
      colors.push(to.r * llum, to.g * llum, to.b * llum);
      uv.push(x + 0.64 * z, y - z * 0.83);
    }
    index.push(inici, inici + 1, inici + 2);
    if (punts.length === 4) index.push(inici, inici + 2, inici + 3);
  }

  function carreu(x, y, z, ample, alt, fons, color, biaix = 0) {
    const a = x - ample / 2, b = x + ample / 2;
    const c = z - fons / 2, d = z + fons / 2;
    const h = y + alt, e = Math.min(0.026, alt * 0.26, ample / 6, fons / 5);
    const baix = [[a, y, d], [b, y, d], [b, y, c], [a, y, c]];
    const mig = baix.map(([u, , v]) => [u, h - e + biaix * (u - x), v]);
    const dalt = mig.map(([u, v, w]) => [u + (u < x ? e : -e), v + e, w + (w < z ? e : -e)]);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      if (i !== 2 || c > 0 || h > 1) cara([baix[i], baix[j], mig[j], mig[i]], color, 0.8);
      cara([mig[i], mig[j], dalt[j], dalt[i]], color, 1.14);
    }
    cara(dalt, color);
  }

  // Penyes asimètriques, amb el pla de fractura inclinat cap a la llum.
  function penya(x, y, z, r, alt, color, gir) {
    const base = [], cim = [];
    for (let i = 0; i < 5; i++) {
      const a = gir + i * Math.PI * 0.4;
      const dx = Math.cos(a) * r, dz = Math.sin(a) * r * 0.77;
      base.push([x + dx, y, z - dz]);
      cim.push([x + dx * 0.73 + r * 0.11, y + alt * (1 + 0.27 * Math.cos(a)), z - dz * 0.68]);
    }
    for (let i = 0; i < 5; i++) {
      const j = (i + 1) % 5;
      cara([base[i], base[j], cim[j], cim[i]], color, 0.66 + i * 0.066);
    }
    for (let i = 1; i < 4; i++) cara([cim[0], cim[i], cim[i + 1]], color, 1.21);
  }

  function mata(x, y, z, mida) {
    for (let i = 0; i < (lleuger ? 4 : 9); i++) {
      const a = i * 2.4, r = mida * (0.5 + (i % 3) * 0.26);
      const dx = r * Math.cos(a), dz = r * Math.sin(a);
      const h = mida * (0.34 + (i % 5) * 0.18);
      const arrel = [x, y, z], punta = [x + dx, y + h, z + dz];
      const nervi = [x + dx * 0.46, y + h * 0.88, z + dz * 0.46];
      for (const signe of [-1, 1]) {
        const costat = [nervi[0] + signe * dz * 0.24, nervi[1] - r * 0.19, nervi[2] - signe * dx * 0.24];
        const fulla = signe === 1 ? [arrel, costat, punta, nervi] : [arrel, nervi, punta, costat];
        cara(fulla, pal.fulla, signe === 1 ? 1.54 : 0.76);
        cara(fulla.reverse(), pal.fulla, 0.66);
      }
    }
  }

  // El perfil es reconeix des de dalt: merlets i penó, torre blanca,
  // gaiata de llum o taronger. Tot queda dins de la instància del mur.
  function coronament() {
    if (lloc === 'peniscola') {
      for (let i = 0; i < 8; i++) {
        const a = i * Math.PI / 4;
        const punt = (angle, r, h) => [Math.cos(angle) * r, h, -0.19 - Math.sin(angle) * r];
        const b = a + Math.PI / 4;
        cara([punt(a, 0.294, 1.07), punt(b, 0.294, 1.07),
          punt(b, 0.238, 1.45), punt(a, 0.238, 1.45)], i % 2 ? 0xfbe4c1 : 0xe7d2ab);
        cara([punt(a, 0.29, 1.43), punt(b, 0.29, 1.43), [0, 1.75, -0.19]],
          i % 2 ? 0x25708c : 0x15436e);
        if (i % 2) cara([punt(a + 0.28, 0.286, 1.236), punt(a + 0.49, 0.286, 1.236),
          punt(a + 0.49, 0.264, 1.376), punt(a + 0.28, 0.264, 1.376)], pal.llum);
      }
    } else if (lloc === 'castello') {
      carreu(0, 1.075, -0.11, 0.238, 0.107, 0.216, pal.esmalt);
      for (const x of [-0.223, 0, 0.223]) {
        const h = x === 0 ? 1.55 : 1.342;
        carreu(x, 1.086, -0.105, 0.044, h - 1.08, 0.044, pal.vora);
        const fanal = [[x, h - 0.092, -0.1], [x + 0.106, h + 0.055, -0.1],
          [x, h + 0.234, -0.1], [x - 0.106, h + 0.055, -0.1]];
        for (let i = 0; i < 4; i++) {
          const inici = fanal[i], fi = fanal[(i + 1) % 4];
          cara([inici, fi, [x, h + 0.052, 0]], i % 2 ? pal.llum : 0x49b556);
          cara([fi, inici, [x, h + 0.052, -0.2]], i % 2 ? pal.llum : 0x49b556);
        }
      }
    } else if (lloc === 'vilareal') {
      carreu(0, 1.07, -0.14, 0.102, 0.36, 0.092, 0x764126);
      for (const [x, y, z, r] of [[-0.21, 1.23, -0.09, 0.253], [0.21, 1.24, -0.15, 0.269],
        [0, 1.37, -0.19, 0.281], [0.04, 1.23, 0.03, 0.216]]) {
        penya(x, y, z, r, r * 0.83, y > 1.32 ? 0x82aa37 : 0x488544, 2.8 + y * 4);
        penya(x, y + 0.043, z + r * 0.67, 0.065, 0.104, 0xff820e, 0.5);
        if (!lleuger) mata(x, y + r * 0.61, z, r * 0.83);
      }
    } else {
      for (const s of [-1, 1]) carreu(s * 0.301, 1.085, -0.05, 0.25, 0.196, 0.31, pal.vora);
      carreu(-0.26, 1.241, -0.094, 0.038, 0.547, 0.038, 0x965328);
      const plec = (i, baix) => [-0.25 + 0.117 * i, 1.728 - 0.02 * i - baix * (0.25 - 0.01 * i * i),
        -0.092 + Math.sin(i * 1.65) * 0.058];
      for (let i = 0; i < 5; i++) {
        for (const [alt, baix, color] of [[0, 0.13, pal.vora], [0.13, 0.87, pal.esmalt], [0.87, 1, pal.vora]]) {
          const pany = [plec(i, baix), plec(i + 1, baix), plec(i + 1, alt), plec(i, alt)];
          cara(pany, color, 1.6);
          cara(pany.reverse(), color);
        }
      }
    }
  }

  if (tipus !== 'crestes' && tipus !== 'sequia') {
    // Fons de la junta entre carreus, visible des del corredor.
    cara([[-0.5, 0, 0.002], [0.5, 0, 0.002], [0.5, 1, 0.002], [-0.5, 1, 0.002]], 0x644757);
  }
  if (tipus === 'crestes') {
    penya(-0.15, 0.997, 0.05, 0.35, 0.24, 0x544157, 0.4);
    penya(0.17, 0.998, -0.07, 0.29, 0.17, 0x604855, 1.7);
    penya(0.19, 1, 0.18, 0.167, 0.09, 0x865f5c, 0.7);
  } else if (tipus === 'sequia') {
    carreu(-0.206, -0.02, 0, 0.58, 0.104, 0.149, pal.pedra, -0.027);
    carreu(0.294, -0.02, 0, 0.396, 0.091, 0.149, pal.vora, 0.042);
    if (!lleuger) {
      carreu(-0.18, 0.078, 0, 0.31, 0.014, 0.063, pal.esmalt);
      penya(0.04, -0.012, 0.108, 0.072, 0.048, pal.pedra, 0.2);
    }
  } else if (tipus === 'tartera') {
    penya(0.23, -0.04, -0.18, 0.392, 0.64, 0x806579, 2.1);
    penya(-0.22, -0.012, 0.018, 0.228, 0.275, pal.pedra, 1.35);
    penya(-0.034, 0.01, 0.184, 0.12, 0.09, 0xa58476, 0.7);
    penya(0.085, 0.89, -0.226, 0.45, 0.344, 0x826772, 1.84);
    penya(-0.3, 0.965, -0.1, 0.276, 0.17, 0xb49178, 4.7);
    if (!lleuger) mata(-0.28, 1.032, -0.066, 0.19);
  } else if (tipus === 'arc') {
    // L'arc apuntat de Morella i el de mig punt de la costa es dibuixen amb la mateixa quantitat de peces.
    const punt = (i, r, z) => {
      const a = i * Math.PI / 7;
      const pujada = lloc === 'morella' ? 0.14 * (1 - Math.abs(Math.cos(a))) : 0;
      return [r * Math.cos(a), 0.49 + r * Math.sin(a) + pujada, z];
    };
    carreu(0, 0, 0.018, 0.56, 0.51, 0.06, 0x241d32);
    for (let i = 0; i < 7; i++) {
      const a = i + 0.016, b = i + 0.984;
      const r = i === 3 ? 0.449 : 0.407;
      const f = i === 3 ? 0.19 : 0.153;
      cara([[0, 0.48, 0.046], punt(i, 0.31, 0.046), punt(i + 1, 0.31, 0.046)], 0x261d30);
      cara([punt(a, 0.265, f), punt(a, r, f), punt(b, r, f), punt(b, 0.265, f)], i % 2 ? pal.pedra : pal.vora);
      cara([punt(a, r, f), punt(a, r, 0), punt(b, r, 0), punt(b, r, f)], pal.pedra);
      cara([punt(a, 0.265, 0), punt(a, 0.265, f), punt(b, 0.265, f), punt(b, 0.265, 0)], pal.pedra, 0.52);
    }
    for (const s of [-1, 1]) {
      carreu(s * 0.337, 0, 0.059, 0.148, 0.47, 0.18, pal.pedra);
      carreu(s * 0.337, 0.416, 0.074, 0.19, 0.084, 0.195, pal.vora);
    }
    carreu(0, 0, 0.09, 0.9, 0.11, 0.21, pal.pedra);
    carreu(0, 0.108, 0.074, 0.36, 0.442, 0.052, pal.esmalt);
    for (const x of [-0.096, 0, 0.096]) {
      carreu(x, 0.165, 0.102, 0.047, x === 0 ? 0.44 : 0.321, 0.018, pal.llum);
    }
    carreu(0, 0.97, -0.047, 0.94, 0.13, 0.42, pal.pedra);
    coronament();
  } else {
    penya(-0.231, -0.028, -0.127, 0.331, tipus === 'jardi' ? 0.48 : 0.79, pal.pedra, 0.54);
    penya(0.147, -0.015, -0.1, 0.282, 0.59, 0x6a5563, 0.1);
    penya(0.349, -0.01, 0.044, 0.16, 0.148, pal.pedra, 1.3);
    penya(-0.16, 0.923, -0.083, 0.374, 0.175, 0x956e68, 0.04);
    penya(0.245, 0.941, -0.132, 0.28, 0.136, 0x80626a, 1.8);
    if (tipus === 'jardi') {
      mata(0.11, 1.042, -0.054, 0.379);
      if (!lleuger) {
        for (let i = 0; i < 8; i++) {
          const x = -0.08 + 0.034 * Math.sin(i);
          const y = 1.06 - i * 0.074, costat = i % 2 ? 1 : -1;
          const z = i < 2 ? 0.189 : 0.116;
          const fulla = [[x, y, z], [x + costat * 0.098, y + 0.038, z + 0.014],
            [x + costat * 0.145, y - 0.105, z + 0.051], [x, y - 0.08, z + 0.02]];
          cara(fulla, pal.fulla, 1.28);
          cara(fulla.reverse(), pal.fulla);
        }
      }
      mata(-0.036, 0.01, 0.129, 0.159);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

const _color2 = new THREE.Color();

/**
 * Crea la capa 3D del mapa.
 */
export function crearMapa3d(ctx, escenaCtl) {
  // Si el nucli encara no ha posat el mapa, es treballa amb un objecte buit:
  // les caselles ixen en roca i el motor no peta (es repinta quan arribe).
  const mapa = ctx.mapa ?? {};
  const AMPLADA = mapa?.amplada ?? 48;
  const ALCADA = mapa?.alcada ?? 48;
  const N = AMPLADA * ALCADA;
  const arrel = escenaCtl.arrel ?? escenaCtl.escena;

  // D2: cada grup arrel del mapa porta el seu mòdul a `userData.modul`, que és
  // el que llig F3 per a dir qui gasta els draw calls. El nom de sempre es
  // conserva i no es depén de cap altre fitxer.
  const grupTerreny = new THREE.Group();
  grupTerreny.name = 'terreny';
  grupTerreny.userData.modul = 'mapa';
  const grupMarques = new THREE.Group();
  grupMarques.name = 'marques';
  grupMarques.userData.modul = 'mapa';
  arrel.add(grupTerreny, grupMarques);

  /* ───────────────────── geometries compartides ───────────────────── */

  // R11.2-2b · la roca té cantells: una sola geometria compartida (0 crides de més).
  const geoCaixa = ARESTES_RODES
    ? caixaPedra(1, ALT_MUR, 1, 0.1, 2)
    : new THREE.BoxGeometry(1, ALT_MUR, 1);
  const geoPla = new THREE.PlaneGeometry(1, 1);
  geoPla.rotateX(-Math.PI / 2);
  const geoCilindre = new THREE.CylinderGeometry(0.24, 0.31, ALT_MUR, 8, 1, false);
  const geoPic = new THREE.ConeGeometry(0.16, 0.34, 4, 1);
  geoPic.rotateX(Math.PI);

  /** @type {Map<string, THREE.Material>} */
  const materials = new Map();
  const maxAniso = escenaCtl?.renderer?.capabilities?.getMaxAnisotropy?.() ?? 16;

  // Una sola superfície òptica per a totes les instàncies. El Pou conserva el seu vòrtex.
  const tempsAigua = { value: 0 };
  function crearAigua() {
    const mat = new THREE.MeshStandardMaterial({ roughness: 0.26, metalness: 0.04 });
    mat.name = 'mat_aigua_canal';
    mat.onBeforeCompile = (programa) => {
      programa.uniforms.tempsAigua = tempsAigua;
      programa.uniforms.contactes = { value: contactes };
      programa.vertexShader = 'uniform sampler2D contactes; varying vec2 puntCanal; varying vec4 marges; varying vec2 localCanal;\n' + programa.vertexShader.replace(
        '#include <project_vertex>', `
          vec4 punt = vec4(transformed, 1.0);
          #ifdef USE_INSTANCING
            punt = instanceMatrix * punt;
            localCanal = position.xz + 0.5;
            marges = texelFetch(contactes, ivec2(instanceMatrix[3].xz), 0);
          #endif
          puntCanal = (modelMatrix * punt).xz;
          #include <project_vertex>`);
      programa.fragmentShader = 'varying vec2 puntCanal; varying vec4 marges; varying vec2 localCanal; uniform float tempsAigua;\n' + programa.fragmentShader
        .replace('#include <map_fragment>', `
          vec2 p = puntCanal;
          float t = tempsAigua;
          float corrent = sin(dot(p, vec2(2.4, 1.3)) - t * 0.83);
          float deriva = sin(p.y * 3.2 + p.x * 4.8 + corrent - t * 0.67);
          float ona = sin(p.y * 11.6 + corrent * 1.8 + p.x * 2.2 - t * 1.7);
          float arrissada = sin(p.x * 8.1 - p.y * 6.8 + deriva * 2.0 + t * 1.13);
          float fil = sin(p.y * 29.0 + p.x * 5.3 + arrissada * 1.5 + ona - t * 2.5);
          float reflex = smoothstep(0.56, 1.0, fil) * smoothstep(0.3, 1.8, ona + deriva);
          vec3 fons = mix(vec3(0.009, 0.048, 0.092), vec3(0.023, 0.27, 0.24),
            0.49 + 0.23 * corrent + 0.12 * ona + 0.09 * arrissada + 0.065 * fil);
          vec4 vora = mix(vec4(1.0), vec4(1.0 - localCanal.y, 1.0 - localCanal.x,
            localCanal.y, localCanal.x), marges);
          float distancia = min(min(vora.x, vora.y), min(vora.z, vora.w));
          float espuma = 1.0 - smoothstep(0.006, 0.044, abs(distancia - 0.104 - 0.018 * fil - 0.017 * deriva));
          fons *= 0.38 + 0.62 * smoothstep(0.03, 0.32, distancia);
          fons += vec3(0.084, 0.24, 0.2) * espuma * (0.54 + 0.35 * ona);
          diffuseColor.rgb *= fons + vec3(0.15, 0.32, 0.31) * reflex;
          totalEmissiveRadiance += fons * 0.19 + vec3(0.04, 0.11, 0.12) * reflex;`)
        .replace('#include <normal_fragment_maps>', `
          normal = normalize(normal + mat3(viewMatrix) * vec3(0.095 * arrissada, 0.0, 0.13 * ona));`);
    };
    return mat;
  }

  /**
   * Material amb filtratge trilineal, mipmaps i anisotropia màxima (V-02b).
   */
  function material(nom) {
    const cache = materials.get(nom);
    if (cache) return cache;
    if (nom === 'aigua') {
      const canal = crearAigua();
      materials.set(nom, canal);
      return canal;
    }
    const tex = texturaTerreny(nom, ctx);
    let mat;
    if (tex) {
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.repeat.set(1, 1);
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.anisotropy = maxAniso;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.needsUpdate = true;
      const esVeta = nom === 'veta' || nom === 'torro';
      mat = new THREE.MeshStandardMaterial({
        map: tex,
        roughness: esVeta ? 0.52 : 0.86,
        metalness: esVeta ? 0.16 : 0.03,
      });
      // R11.2-2b · relleu fi de pedra: la llum de les torxes el fa parlar.
      if (!nom.startsWith('sol') && !['roca', 'terra', 'terra_dalt'].includes(nom)) {
        mat.normalMap = normalsPedra(nom, nom === 'mur_fort' ? 2.8 : 2.2);
        mat.normalScale.set(1.35, 1.35);
      }
    } else {
      mat = new THREE.MeshStandardMaterial({
        color: COLOR_TERRENY[nom] ?? 0x555555,
        roughness: 0.8,
        metalness: 0.04,
      });
    }
    if (nom.startsWith('sol') || nom === 'porta_herois') ombrejarTerra(mat);
    mat.name = `mat_${nom}`;
    materials.set(nom, mat);
    return mat;
  }

  /* ───────────────────── piles d'instàncies ───────────────────── */

  /** @type {{caixes: Map<string, PilaInstancies>, sostres: Map<string, PilaInstancies>, sols: Map<string, PilaInstancies>}} */
  const piles = { caixes: new Map(), sostres: new Map(), sols: new Map() };
  /** @type {PilaInstancies|null} */
  let pilaMarques = null;
  /** @type {PilaInstancies|null} */
  let pilaRuines = null;

  /**
   * Pila per a una clau (la crea si cal).
   */
  function pilaDe(familia, clau) {
    const map = piles[familia];
    const vella = map.get(clau);
    if (vella) return vella;
    const geometria = (familia === 'sols' || familia === 'sostres') ? geoPla : geoCaixa;
    const pila = new PilaInstancies({
      retall: true,
      geometria,
      material: material(clau),
      capacitat: familia === 'sostres' ? 96 : 128,
      pare: grupTerreny,
      nom: `${familia}_${clau}`,
    });
    if (pila.malla) {
      pila.malla.receiveShadow = familia === 'sols' || familia === 'caixes';
      pila.malla.castShadow = familia === 'caixes';
    }
    map.set(clau, pila);
    return pila;
  }

  /** Crea la pila dels pics daurats de les caselles marcades. */
  function crearPilaMarques() {
    const mat = new THREE.MeshBasicMaterial({
      color: COLOR_MARCAT,
      transparent: true,
      opacity: 0.9,
      depthWrite: false,
      fog: false,
    });
    mat.name = 'mat_marca';
    materials.set('marca', mat);
    return new PilaInstancies({
      retall: true,
      geometria: geoPic,
      material: mat,
      capacitat: 64,
      pare: grupMarques,
      colors: false,
      nom: 'marques',
    });
  }

  /* ───────────────────── estat per casella ───────────────────── */

  /** @type {Array<null|{caixa?: [string, number], dalt?: [string, number], sol?: [string, number], ruina?: number, objecte?: THREE.Object3D, marca?: number}>} */
  const cellules = new Array(N).fill(null);
  /** Índexs de les caselles que tenen una ruïna dibuixada amb cilindre (per si després apareix l'ART). */
  const ruinesAmbCilindre = new Set();

  const indexDe = (x, z) => z * AMPLADA + x;
  const dins = (x, z) => x >= 0 && z >= 0 && x < AMPLADA && z < ALCADA;

  const indret = ctx.dades?.nivell?.id ?? ctx.estat?.nivell?.id ?? 'morella';
  const toTerra = new THREE.Color(({
    morella: 0xffe6d3, peniscola: 0xc5eaff, castello: 0xd5f6db, vilareal: 0xffdeb1,
  })[indret] ?? 0xffffff);
  const lleuger = ['baixa', 'retro'].includes(escenaCtl.qualitat ?? ctx.config?.qualitat);
  const paisatge = new Map();
  const matPaisatge = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  matPaisatge.name = 'relleu_del_cau';

  // Un tèxel per casella. Cada canal guarda la proximitat d'una paret,
  // d'una fornícula il·luminada o de la vora de la séquia en una direcció.
  const veins = new Uint8Array(N * 4);
  const contactes = new THREE.DataTexture(veins, AMPLADA, ALCADA);
  contactes.name = 'contactes_del_cau';
  contactes.needsUpdate = true;
  const llumLocal = new THREE.Color((PERFILS[indret] ?? PERFILS.morella).llum);

  function ombrejarTerra(mat) {
    const abans = mat.onBeforeCompile;
    const clau = mat.customProgramCacheKey();
    mat.customProgramCacheKey = () => 'contactes:' + clau;
    mat.onBeforeCompile = function (programa, renderer) {
      abans.call(this, programa, renderer);
      programa.uniforms.contactes = { value: contactes };
      programa.uniforms.llumLocal = { value: llumLocal };
      const variables = 'varying vec4 contacte; varying vec2 puntSol;\n';
      programa.vertexShader = variables + 'uniform sampler2D contactes;\n' + programa.vertexShader.replace(
        '#include <begin_vertex>', `
          #include <begin_vertex>
          puntSol = position.xz + 0.5;
          contacte = texelFetch(contactes, ivec2(instanceMatrix[3].xz), 0);`);
      programa.fragmentShader = variables + 'uniform vec3 llumLocal;\n' + programa.fragmentShader.replace(
        '#include <emissivemap_fragment>', `
          #include <emissivemap_fragment>
          vec4 distancies = vec4(1.0 - puntSol.y, 1.0 - puntSol.x, puntSol.y, puntSol.x);
          vec4 junta = (1.0 - smoothstep(vec4(0.0), vec4(0.42), distancies)) * step(0.2, contacte);
          diffuseColor.rgb *= 1.0 - 0.62 * max(max(junta.x, junta.y), max(junta.z, junta.w));
          vec2 ample = abs(puntSol - 0.5);
          vec4 raig = (1.0 - smoothstep(vec4(0.0), vec4(1.0), distancies))
            * (1.0 - smoothstep(vec4(0.0), vec4(0.48), ample.xyxy));
          float caliu = dot(raig, step(0.9, contacte));
          totalEmissiveRadiance += llumLocal * caliu * (0.22 + 0.86 * diffuseColor.rgb);`);
    };
  }

  function teArc(x, z, dx, dz) {
    const llarg = dx ? z : x;
    const fila = dx ? x : z;
    const t = mapa.revelat?.(x, z) === false ? TERRENY.TERRA : mapa.terreny?.(x, z);
    return (t === TERRENY.ROCA || t === TERRENY.TERRA) &&
      (llarg + fila * 3) % 4 === 1 && esParet(x + dz, z + dx) && esParet(x - dz, z - dx);
  }

  function detall(cel, tipus, x, z, gir, to) {
    let pila = paisatge.get(tipus);
    if (!pila) {
      pila = new PilaInstancies({
        retall: true,
        geometria: esculpirVora(tipus, indret, lleuger), material: matPaisatge,
        capacitat: 64, pare: grupTerreny, nom: 'paisatge_' + tipus,
      });
      paisatge.set(tipus, pila);
    }
    const idx = pila.afegir();
    pila.posar(idx, x, 0, z, 1, gir);
    pila.color(idx, _color.setScalar(to));
    pila.malla.receiveShadow = !lleuger;
    (cel.detalls ??= []).push([pila, idx]);
  }

  function esParet(x, z) {
    return dins(x, z) && mapa.esSolid?.(x, z) && mapa.terreny?.(x, z) !== TERRENY.RUINA;
  }

  // Només la pell del massís necessita laterals. La coberta amaga els blocs
  // interiors fins que s'obri una galeria i s'actualitzen els quatre veïns.
  function perfilar(cel, x, z, t, vist) {
    let exposat = false;
    const llavor = ((x * 73856093) ^ (z * 19349663)) >>> 0;
    for (const [dx, dz, gir] of COSTATS) {
      const u = x + dx, v = z + dz;
      if (esParet(u, v)) continue;
      exposat = true;
      if (!dins(u, v) || mapa.revelat?.(u, v) === false) continue;
      if (t === TERRENY.TORRO || t === TERRENY.VETA || t === TERRENY.MUR_FORT) continue;
      const portal = teArc(x, z, dx, dz);
      const tipus = portal ? 'arc' : llavor % 3 === 1 ? 'jardi' : llavor % 5 < 2 ? 'tartera' : 'cingle';
      detall(cel, tipus, x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5, gir, 0.73 + llavor % 7 * 0.064);
    }
    if (!exposat && !lleuger && llavor % 6 === 2 && (t === TERRENY.ROCA || t === TERRENY.TERRA)) {
      detall(cel, 'crestes', x + 0.5, z + 0.5, llavor % 23, vist ? 0.69 : 0.44);
    }
    return exposat;
  }

  function ribera(cel, x, z) {
    const inici = indexDe(x, z) * 4;
    for (let i = 0; i < COSTATS.length; i++) {
      const [dx, dz, gir] = COSTATS[i];
      const u = x + dx, v = z + dz;
      if (!dins(u, v) || mapa.revelat?.(u, v) === false || mapa.terreny?.(u, v) === TERRENY.AIGUA) continue;
      veins[inici + i] = 255;
      if (!esParet(u, v)) detall(cel, 'sequia', x + 0.5 + dx * 0.5, z + 0.5 + dz * 0.5,
        gir + Math.PI, 0.69 + ((x + 3 * z) % 5) * 0.067);
    }
  }

  /* ───────────────────── colors ───────────────────── */

  function relleuCasella(x, z) {
    const h = ((x * 73856093) ^ (z * 19349663)) >>> 0;
    return 0.88 + ((h % 19) / 18) * 0.24;
  }

  /**
   * Color (tint) d'un bloc sòlid: la casella marcada brilla i les ferides
   * s'enfosquixen a poc a poc mentre es cava. La roca no excavada/no revelada
   * mostra relleu 3D entre cara superior i penya-segat lateral (V-02c / R8.5).
   */
  function colorSolid(t, x, z, vist, esCaraDalt = false) {
    // R11.2.2 · cara de dalt 70 % més clara; relleu ±22 % (IAGUS).
    const variacio = relleuCasella(x, z);
    if (!vist) {
      // Roca per descobrir: pedra fosca (no un pla morat) però amb gra, que la
      // cara de dalt i el flanc no siguen el mateix to.
      _color.setHex(esCaraDalt ? 0xa699ab : 0x83748b).multiplyScalar(0.91 + (variacio - 1) * 0.68);
      return _color;
    }
    if (t === TERRENY.VETA || t === TERRENY.TORRO) {
      _color.setHex(esCaraDalt ? 0xf6eefb : 0xe9dcf3).multiplyScalar(variacio);
    } else if (t === TERRENY.MUR_FORT) {
      // Mur fort: pedra picada, més grisa i més dura que la roca del cau.
      _color.setHex(esCaraDalt ? 0xd3c7b9 : 0xa59a90).multiplyScalar(variacio);
    } else {
      // R11.2-2b · pedra càlida: la cara de dalt més clara (rep la llum), els
      // flancs més foscos (fan volum) i un pèl de violeta per a la paleta.
      _color.setHex(esCaraDalt ? 0xead8ca : 0xb9a7a5).multiplyScalar(variacio);
    }
    if (typeof mapa.marcat === 'function' && mapa.marcat(x, z)) _color.lerp(_color2.setHex(COLOR_MARCAT), 0.45);
    const salut = typeof mapa.salut === 'function' ? mapa.salut(x, z) : 1;
    if (typeof salut === 'number' && salut >= 0 && salut < 1) _color.multiplyScalar(0.4 + 0.6 * salut);
    return _color;
  }

  /** Sales que tenen rajola pintada pròpia en C12 (`sol_<sala>`). */
  const SALES_AMB_SOL_PINTAT = new Set([
    'cau', 'forn', 'sac', 'trinquet', 'rondalles', 'raco', 'taller', 'bar', 'perola',
  ]);

  /**
   * Quina pell de sòl toca segons el terreny, la sala, el propietari i si està revelat.
   */
  function clauSol(t, x, z, vist) {
    if (!vist) return 'sol';
    if (t === TERRENY.AIGUA) return 'aigua';
    if (t === TERRENY.PORTA_HEROIS) return 'porta_herois';
    const sala = ctx.sales?.aCasella?.(x, z) ?? null;
    if (sala && SALES_AMB_SOL_PINTAT.has(sala.tipus)) return `sol_${sala.tipus}`;
    const prop = typeof mapa.propietari === 'function' ? mapa.propietari(x, z) : BANDOL.NEUTRAL;
    if (prop === BANDOL.MONSTRES) return 'sol_monstres';
    if (prop === BANDOL.HEROIS) return 'sol_herois';
    return 'sol';
  }

  /**
   * Tint del sòl: el de la sala acompanya suaument la rajola pintada i els
   * passadissos excavats queden en penombra visible (V-02).
   */
  function colorSol(clau, x, z, vist = true) {
    const variacio = relleuCasella(x, z);
    if (!vist) {
      _color.setHex(0x2c213a).multiplyScalar(variacio);
      return _color;
    }
    if (clau === 'sol') {
      // Passadís excavat: en penombra però clarament visible.
      _color.setHex(0xc5b9c9).multiply(toTerra).multiplyScalar(0.8 + 0.2 * variacio);
      return _color;
    }
    _color.setHex(0xf2edf8);
    if (!clau.startsWith('sol_')) return _color;
    const sala = ctx.sales?.aCasella?.(x, z) ?? null;
    const hex = sala ? COLOR_SALA[sala.tipus] : undefined;
    if (typeof hex === 'number') {
      const pes = SALES_AMB_SOL_PINTAT.has(sala?.tipus) ? 0.10 : 0.35;
      _color.lerp(_color2.setHex(hex), pes);
    }
    if (clau === 'sol_monstres' || clau === 'sol_perola') _color.multiply(toTerra);
    return _color;
  }

  /* ───────────────────── col·locació d'una casella ───────────────────── */

  /**
   * Deixa anar els índexs d'instància d'una casella.
   */
  function alliberarCella(i) {
    const cel = cellules[i];
    if (!cel) return;
    if (cel.detalls) for (const [pila, idx] of cel.detalls) pila.alliberar(idx);
    if (cel.caixa) piles.caixes.get(cel.caixa[0])?.alliberar(cel.caixa[1]);
    if (cel.dalt) piles.sostres.get(cel.dalt[0])?.alliberar(cel.dalt[1]);
    if (cel.sol) piles.sols.get(cel.sol[0])?.alliberar(cel.sol[1]);
    if (cel.ruina != null) {
      pilaRuines?.alliberar(cel.ruina);
      ruinesAmbCilindre.delete(i);
    }
    if (cel.objecte) grupTerreny.remove(cel.objecte);
    if (cel.marca != null) pilaMarques?.alliberar(cel.marca);
    cellules[i] = null;
  }

  /** Plantilla de la columna romana de l'ART (es busca una sola vegada). */
  let plantillaRuina = null;
  let ruinaBuscada = false;

  /**
   * Demana a l'ART el moble `columna_romana`. Si encara no hi és, es queda
   * pendent de reintent (l'ART s'inicialitza després del motor).
   */
  function obtenirPlantillaRuina() {
    if (ruinaBuscada) return plantillaRuina;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.crearMoble !== 'function') return null;
    try {
      plantillaRuina = art.crearMoble('columna_romana') ?? null;
    } catch (err) {
      plantillaRuina = null;
    }
    ruinaBuscada = true;
    return plantillaRuina;
  }

  function posarPaviment(t, x, z, cel, vist) {
    const clau = clauSol(t, x, z, vist);
    const pila = pilaDe('sols', clau);
    const slot = pila.afegir();
    pila.posar(slot, x + 0.5, 0, z + 0.5);
    pila.color(slot, colorSol(clau, x, z, vist));
    cel.sol = [clau, slot];
    const inici = indexDe(x, z) * 4;
    veins.fill(0, inici, inici + 4);
    if (clau === 'aigua') ribera(cel, x, z);
    else if (vist) {
      for (let i = 0; i < COSTATS.length; i++) {
        const [dx, dz] = COSTATS[i];
        const u = x + dx, v = z + dz;
        if (esParet(u, v)) veins[inici + i] = teArc(u, v, dx, dz) ? 255 : 128;
        else if (dins(u, v) && mapa.revelat?.(u, v) !== false && mapa.terreny?.(u, v) === TERRENY.AIGUA) {
          veins[inici + i] = 64;
        }
      }
    }
  }

  /**
   * Una ruïna: columna de l'ART si n'hi ha; si no, un cilindre instanciat.
   */
  function colLocarRuina(x, z, cel, vist) {
    const plantilla = obtenirPlantillaRuina();
    if (plantilla) {
      const obj = plantilla.clone(true);
      obj.position.set(x + 0.5, 0, z + 0.5);
      obj.rotation.y = (((x * 7 + z * 13) % 8) * Math.PI) / 4; // gir determinista
      obj.visible = vist;
      grupTerreny.add(obj);
      cel.objecte = obj;
      return;
    }
    if (!pilaRuines) {
      pilaRuines = new PilaInstancies({
        retall: true,
        geometria: geoCilindre,
        material: material('roca'),
        capacitat: 24,
        pare: grupTerreny,
        nom: 'ruines',
      });
    }
    const slot = pilaRuines.afegir();
    pilaRuines.posar(slot, x + 0.5, ALT_MUR / 2, z + 0.5);
    pilaRuines.color(slot, vist ? COLOR_RUINA : 0x15101a);
    cel.ruina = slot;
    ruinesAmbCilindre.add(indexDe(x, z));
  }

  /**
   * Col·loca (o recol·loca) una casella sencera.
   */
  function colLocarCasella(x, z) {
    if (!dins(x, z)) return;
    const i = indexDe(x, z);
    alliberarCella(i);
    // Si el nucli encara no ha posat `ctx.mapa` (o l'ha llevat en canviar de
    // nivell), el motor no ha de petar: es pinta el sòl per defecte i avant.
    const vist = mapa && typeof mapa.revelat === 'function' ? !!mapa.revelat(x, z) : true;
    const t = mapa && typeof mapa.terreny === 'function' ? mapa.terreny(x, z) : TERRENY.SOL;
    const solid = mapa && typeof mapa.esSolid === 'function' ? !!mapa.esSolid(x, z) : false;
    /** @type {object} */
    const cel = {};

    if (solid) {
      if (t === TERRENY.RUINA) {
        // La columna és més estreta que la casella. El paviment tapa el buit.
        posarPaviment(t, x, z, cel, vist);
        colLocarRuina(x, z, cel, vist);
      } else {
        const clau = vist
          ? (NOM_SOLID[t] ?? 'roca')
          : (t === TERRENY.ROCA ? 'roca' : 'terra');
        if (perfilar(cel, x, z, vist ? t : TERRENY.TERRA, vist)) {
          const pila = pilaDe('caixes', clau);
          const slot = pila.afegir();
          pila.posar(slot, x + 0.5, ALT_MUR / 2, z + 0.5);
          pila.color(slot, colorSolid(t, x, z, vist, false));
          cel.caixa = [clau, slot];
        }
        // V-02: la roca, la veta i el torró ja porten la seua textura pròpia a les 6 cares;
        // la terra posa `terra_dalt` a la cara superior (tant revelada com no excavada).
        if (t === TERRENY.TERRA || (!vist && t !== TERRENY.ROCA)) {
          const pilaDalt = pilaDe('sostres', 'terra_dalt');
          const sd = pilaDalt.afegir();
          pilaDalt.posar(sd, x + 0.5, ALT_MUR + 0.004, z + 0.5);
          pilaDalt.color(sd, colorSolid(t, x, z, vist, true));
          cel.dalt = ['terra_dalt', sd];
        } else {
          // R11.2.2 · la roca també té cara de dalt pròpia.
          const pilaDalt = pilaDe('sostres', 'roca');
          const sd = pilaDalt.afegir();
          pilaDalt.posar(sd, x + 0.5, ALT_MUR + 0.004, z + 0.5);
          pilaDalt.color(sd, colorSolid(t, x, z, vist, true));
          cel.dalt = ['roca', sd];
        }
      }
    } else {
      posarPaviment(t, x, z, cel, vist);
    }

    if (vist && mapa && typeof mapa.marcat === 'function' && mapa.marcat(x, z)) {
      if (!pilaMarques) pilaMarques = crearPilaMarques();
      const slot = pilaMarques.afegir();
      pilaMarques.posar(slot, x + 0.5, solid ? ALT_MUR + 0.5 : 0.42, z + 0.5);
      cel.marca = slot;
    }

    cellules[i] = cel;
  }

  /* ───────────────────── cua de caselles brutes ───────────────────── */

  /** @type {number[]} */
  const cua = [];
  const enCua = new Uint8Array(N);

  /**
   * Encua una casella (i, si cal, les seues veïnes).
   */
  function refrescarCasella(x, z, veins = true) {
    if (!dins(x, z)) return;
    encua(x, z);
    if (veins) {
      encua(x + 1, z);
      encua(x - 1, z);
      encua(x, z + 1);
      encua(x, z - 1);
      // La dovella de la paret veïna també pot canviar la llum en diagonal.
      for (const dx of [-1, 1]) for (const dz of [-1, 1]) encua(x + dx, z + dz);
    }
  }

  function encua(x, z) {
    if (!dins(x, z)) return;
    const i = indexDe(x, z);
    if (enCua[i]) return;
    enCua[i] = 1;
    cua.push(i);
  }

  /** Encua el mapa sencer (càrrega inicial o canvi de qualitat). */
  function refrescarTot() {
    for (let z = 0; z < ALCADA; z++) for (let x = 0; x < AMPLADA; x++) encua(x, z);
  }

  /** Refresca les caselles d'una sala (tint del sòl). */
  function refrescarSala(id) {
    const sala = ctx.sales?.get?.(id) ?? null;
    if (!sala || !Array.isArray(sala.caselles)) return;
    for (const c of sala.caselles) refrescarCasella(c.x, c.z, false);
  }

  /** Buidar la cua respectant el pressupost de temps. */
  function processarCua() {
    if (!cua.length) return;
    const ara = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
    const inici = ara();
    let fets = 0;
    while (cua.length && fets < MAX_CASELLES_PER_FOTOGRAMA) {
      const i = cua.pop();
      enCua[i] = 0;
      colLocarCasella(i % AMPLADA, (i / AMPLADA) | 0);
      fets++;
      if ((fets & 31) === 0 && ara() - inici > PRESSUPOST_MS) break;
    }
    marcarPiles();
  }

  /** Envia a la GPU les piles que han canviat. */
  function marcarPiles() {
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) pila.marcar();
    }
    for (const pila of paisatge.values()) pila.marcar();
    contactes.needsUpdate = true;
    pilaMarques?.marcar();
    pilaRuines?.marcar();
  }

  /* ───────────────────── bucle ───────────────────── */

  let temps = 0;
  let reintentArt = 0;
  let materialsAmbArt = false;

  /**
   * Si l'ART arriba després del motor, les textures dels materials es canvien
   * per les seues (una sola vegada). Si no n'hi ha, no passa res.
   */
  function provarMaterialsArt() {
    if (materialsAmbArt) return;
    const art = ctx.serveis?.obtenir?.('art') ?? null;
    if (!art || typeof art.texturaTerreny !== 'function') return;
    materialsAmbArt = true;
    for (const [nom, mat] of materials) {
      if (nom === 'marca' || nom === 'aigua' || mat?.userData?.r23Rajola || !mat?.isMaterial) continue;
      const nova = texturaTerreny(nom, ctx);
      if (nova && nova !== mat.map) {
        mat.map = nova;
        mat.needsUpdate = true;
      }
    }
  }

  function actualitzar(dt) {
    const d = Number.isFinite(dt) ? dt : 0;
    temps += d;
    tempsAigua.value = temps;
    actualitzarTextures(d);
    provarMaterialsArt();
    processarCua();

    // Els pics de les caselles marcades suren un poc.
    grupMarques.position.y = 0.05 * Math.sin(temps * 2.1);

    // Si l'ART arriba més tard, les ruïnes que són cilindres es refan.
    if (!ruinaBuscada && ruinesAmbCilindre.size) {
      reintentArt += d;
      if (reintentArt > 1) {
        reintentArt = 0;
        if (obtenirPlantillaRuina()) {
          for (const i of ruinesAmbCilindre) encua(i % AMPLADA, (i / AMPLADA) | 0);
          ruinesAmbCilindre.clear();
        }
      }
    }
  }

  /* ───────────────────── esdeveniments ───────────────────── */

  const desubscriure = [
    ctx.bus.on(EV.MAPA_CANVI, ({ x, z } = {}) => {
      if (typeof x === 'number' && typeof z === 'number') refrescarCasella(x, z, true);
    }),
    ctx.bus.on(EV.MAPA_CANVI_LOT, ({ caselles } = {}) => {
      if (Array.isArray(caselles)) for (const c of caselles) refrescarCasella(c.x, c.z, true);
    }),
    ctx.bus.on(EV.SALA_CREADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_CANVIADA, ({ id } = {}) => refrescarSala(id)),
    ctx.bus.on(EV.SALA_ELIMINADA, ({ id, caselles } = {}) => {
      if (Array.isArray(caselles)) {
        for (const c of caselles) refrescarCasella(c.x, c.z, false);
      } else {
        refrescarSala(id);
      }
    }),
    ctx.bus.on(EV.JOC_INICI, () => refrescarTot()),
  ];

  /* ───────────────────── estadístiques i neteja ───────────────────── */

  /**
   * Xifres per al mode de depuració.
   */
  function estadistiques() {
    let malles = paisatge.size;
    let instancies = 0;
    for (const pila of paisatge.values()) instancies += pila.comptar();
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) {
        malles++;
        instancies += pila.comptar();
      }
    }
    if (pilaMarques) {
      malles++;
      instancies += pilaMarques.comptar();
    }
    if (pilaRuines) {
      malles++;
      instancies += pilaRuines.comptar();
    }
    return {
      malles, instancies, caselles: N, pendents: cua.length,
    };
  }

  /** Allibera tot el que ha creat el mapa. */
  function destruir() {
    for (const treu of desubscriure) treu?.();
    desubscriure.length = 0;
    for (let i = 0; i < N; i++) alliberarCella(i);
    cua.length = 0;
    enCua.fill(0);
    for (const familia of [piles.caixes, piles.sostres, piles.sols]) {
      for (const pila of familia.values()) pila.destruir(false);
      familia.clear();
    }
    for (const pila of paisatge.values()) {
      pila.geometria.dispose();
      pila.destruir(false);
    }
    paisatge.clear();
    matPaisatge.dispose();
    contactes.dispose();
    pilaMarques?.destruir(false);
    pilaRuines?.destruir(false);
    for (const mat of materials.values()) {
      mat.map = null;
      mat.dispose();
    }
    materials.clear();
    geoCaixa.dispose();
    geoPla.dispose();
    geoCilindre.dispose();
    geoPic.dispose();
    arrel.remove(grupTerreny, grupMarques);
    alliberarTextures();
  }

  // Primera càrrega: tot el mapa a la cua (es pinta en un o dos fotogrames).
  refrescarTot();

  return {
    grupTerreny,
    grupMarques,
    amplada: AMPLADA,
    alcada: ALCADA,
    actualitzar,
    refrescarCasella,
    prepararTros: () => { processarCua(); return cua.length; },
    refrescarTot,
    refrescarSala,
    estadistiques,
    colLocarCasella,
    destruir,
  };
}

export default crearMapa3d;
