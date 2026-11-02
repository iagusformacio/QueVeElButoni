/**
 * Pool d'efectes visuals d'alta qualitat per a «Que ve el Butoni!» (joc/src/art/efectes.js · V-05 + V-05b).
 * Escolta EV.FX al bus i renderitza els 17 tipus de FX del contracte 1.1.0 amb:
 * - Pool persistent de 360 ranures O(1) sense assignacions en calent.
 * - Atles pintat RGBA 512×512 (16 cel·les de 128 px, 112 px útils + 8 px de marge) amb LinearFilter i anisotropia.
 * - Dos lots dinàmics (`fx_lot_normal` amb vora tova + `fx_lot_additiu` amb `fog: false`, `toneMapped: false`
 *   i rampa tèrmica pròpia carmesí→taronja→or incandescent per a les flames del foc!).
 */
import * as THREE from 'three';
import { FX } from '../nucli/contracte.js';

export const MAX_PARTICULES_ACTIVES = 360;

const MIDA_CELDA = 128, MIDA_MARGE = 8, MIDA_ICONA = MIDA_CELDA - MIDA_MARGE * 2;
const COLUMNES_ATLES = 4, MIDA_ATLES = MIDA_CELDA * COLUMNES_ATLES;

const PATRONS_SPRITE = Object.freeze({
  nuvol: ['....####....','..########..','.##########.','.##########.','############','############','############','.##########.','.+########+.','..+######+..','....++++....','............'],
  espurna: ['.....##.....','.....##.....','....####....','....####....','..########..','############','############','..########..','....####....','....####....','.....##.....','.....##.....'],
  flama: ['.....##.....','....###.....','....####....','...######...','..########..','..########..','.##########.','.##########.','..########..','...######...','....####....','............'],
  caramel: ['............','#........##.','##..####.###','###.######..','.##########.','..########..','..########..','.##########.','..######.###','###.####..##','.##........#','............'],
  cor: ['............','.###....###.','#####..#####','############','############','############','.##########.','..########..','...######...','....####....','.....##.....','............'],
  creu: ['....####....','....####....','....####....','....####....','############','############','############','############','....####....','....####....','....####....','....####....'],
  esglai: ['....####....','....####....','....####....','....####....','.....##.....','.....##.....','.....##.....','............','....####....','....####....','.....##.....','............'],
  estrella: ['.....##.....','.....##.....','....####....','############','.##########.','..########..','..########..','.####..####.','.###....###.','##........##','............','............'],
  nota: ['.....######.','.....######.','.....##...##','.....##...##','.....##...##','.....##..###','..#####.###.','.#####..##..','.#####......','..###.......','............','............'],
  fletxa: ['.....##.....','....####....','...######...','..########..','.###.##.###.','##...##...##','.....##.....','....####....','...##..##...','..##....##..','............','............'],
  confeti: ['............','...######...','..#######...','..######....','.#######....','.######.....','............','.....######.','....#######.','....######..','...#######..','............'],
  gota: ['.....##.....','....####....','....####....','...######...','..########..','..########..','.##########.','.##########.','..########..','...######...','............','............'],
  anell: ['...######...','.##########.','###++..++###','##+......+##','##........##','##........##','##........##','##........##','##+......+##','###++..++###','.##########.','...######...'],
});

const NOMS_FORMES = Object.freeze(Object.keys(PATRONS_SPRITE));

const UV_FORMES = (() => {
  const mapa = Object.create(null);
  NOMS_FORMES.forEach((nom, idx) => {
    const col = idx % COLUMNES_ATLES, fila = Math.floor(idx / COLUMNES_ATLES);
    const u0 = (col * MIDA_CELDA + MIDA_MARGE) / MIDA_ATLES;
    const v0 = (fila * MIDA_CELDA + MIDA_MARGE) / MIDA_ATLES;
    mapa[nom] = Object.freeze([u0, v0, u0 + MIDA_ICONA / MIDA_ATLES, v0 + MIDA_ICONA / MIDA_ATLES]);
  });
  return Object.freeze(mapa);
})();

export const RECEPTES_FX = Object.freeze({
  pols: { n: 10, formes: ['nuvol', 'nuvol', 'confeti'], colors: [0xcbb18a, 0xa88d68, 0xe0cfb2], additiu: false, mode: 'radial', vHor: [0.55, 1.35], vVer: [0.35, 0.95], grav: 2.3, vida: [0.36, 0.62], mida: [0.23, 0.42], creix: 0.45, rebots: 0 },
  espurnes: { n: 22, formes: ['espurna'], colors: [0xffe878, 0xffa628, 0xff5e14], additiu: true, gananc: 0.60, mode: 'radial', vHor: [0.9, 2.2], vVer: [1.1, 2.5], grav: 5.4, vida: [0.38, 0.74], mida: [0.32, 0.60], creix: -0.42, rebots: 1 },
  caramels: { n: 12, formes: ['caramel'], colors: [0xff4d94, 0xffe042, 0x46f092, 0xc56bff, 0xff8c28], additiu: false, mode: 'radial', vHor: [0.75, 1.75], vVer: [1.45, 2.55], grav: 5.2, vida: [0.55, 0.88], mida: [0.26, 0.39], creix: -0.2, rebots: 2 },
  fum: { n: 13, formes: ['nuvol'], colors: [0x584d66, 0x433952, 0x726682], additiu: false, mode: 'columna', vHor: [0.18, 0.50], vVer: [0.65, 1.25], grav: -0.48, vida: [0.85, 1.38], mida: [0.28, 0.50], creix: 0.75, rebots: 0 },
  foc: { n: 19, formes: ['flama', 'flama', 'flama', 'espurna'], colors: [0xffe888, 0xff9422, 0xec3c0e], additiu: true, gananc: 0.54, mode: 'columna', vHor: [0.18, 0.55], vVer: [0.90, 1.95], grav: -0.58, vida: [0.50, 0.90], mida: [0.52, 0.90], creix: -0.15, rebots: 0 },
  explosio: { n: 23, formes: ['flama', 'espurna', 'flama', 'estrella'], colors: [0xffe884, 0xff881c, 0xe43010, 0xffb22c], additiu: true, gananc: 0.49, mode: 'explosio', vHor: [1.3, 3.1], vVer: [0.85, 2.7], grav: 4.1, vida: [0.36, 0.78], mida: [0.48, 0.92], creix: 0.14, rebots: 1 },
  traca: { n: 18, formes: ['espurna', 'flama', 'confeti'], colors: [0xffe048, 0xff4c18, 0x38d058, 0xffa424], additiu: true, gananc: 0.65, mode: 'traca', vHor: [0.85, 2.1], vVer: [0.9, 2.1], grav: 4.8, vida: [0.26, 0.54], mida: [0.28, 0.54], creix: -0.3, rebots: 1 },
  cor: { n: 6, formes: ['cor'], colors: [0xff3b6b, 0xff7ca4, 0xffcf68], additiu: false, mode: 'oscil', vHor: [0.42, 0.85], vVer: [0.75, 1.35], grav: -0.15, vida: [0.68, 1.05], mida: [0.26, 0.36], creix: 0.08, rebots: 0 },
  cura: { n: 12, formes: ['creu', 'espurna'], colors: [0x48f080, 0x92f8bc, 0x26d49e], additiu: true, gananc: 0.58, mode: 'espiral', vHor: [0.22, 0.36], vVer: [0.75, 1.35], grav: -0.2, vida: [0.55, 0.88], mida: [0.25, 0.39], creix: -0.2, rebots: 0, velAng: 5.8 },
  esglai: { n: 10, formes: ['esglai', 'gota', 'espurna'], colors: [0x70ceff, 0xcff0ff, 0xbe7aff], additiu: true, gananc: 0.58, mode: 'radial', vHor: [0.65, 1.45], vVer: [0.95, 1.75], grav: 3.4, vida: [0.34, 0.58], mida: [0.30, 0.48], creix: -0.25, rebots: 0, altExtra: 0.28 },
  portal: { n: 16, formes: ['anell', 'espurna'], colors: [0x3ef08e, 0xb054ff, 0x74f4c2], additiu: true, gananc: 0.56, mode: 'espiral', vHor: [0.28, 0.58], vVer: [0.65, 1.45], grav: -0.35, vida: [0.55, 0.92], mida: [0.30, 0.52], creix: -0.15, rebots: 0, velAng: 7.2 },
  confeti: { n: 18, formes: ['confeti'], colors: [0xffd828, 0xe62e28, 0x3898ff, 0x46e078, 0xff62b8], additiu: false, mode: 'oscil', vHor: [0.55, 1.45], vVer: [1.35, 2.35], grav: 2.1, vida: [0.75, 1.25], mida: [0.22, 0.36], creix: 0.0, rebots: 1 },
  estrelles: { n: 8, formes: ['estrella'], colors: [0xffe038, 0xffac24, 0xffec92], additiu: true, gananc: 0.62, mode: 'halo', vHor: [0.28, 0.36], vVer: [0.04, 0.14], grav: 0.0, vida: [0.68, 0.96], mida: [0.28, 0.40], creix: -0.1, rebots: 0, velAng: 6.5, altExtra: 0.34 },
  notes_musica: { n: 6, formes: ['nota'], colors: [0xffcf38, 0xff6888, 0x6cd8ff], additiu: false, mode: 'oscil', vHor: [0.45, 0.9], vVer: [0.72, 1.28], grav: -0.1, vida: [0.72, 1.12], mida: [0.29, 0.39], creix: 0.08, rebots: 0, altExtra: 0.18 },
  nivell: { n: 16, formes: ['fletxa', 'estrella', 'espurna'], colors: [0xffe048, 0xffbe34, 0xbe6eff], additiu: true, gananc: 0.58, mode: 'espiral', vHor: [0.25, 0.48], vVer: [1.1, 2.1], grav: -0.35, vida: [0.55, 0.92], mida: [0.28, 0.45], creix: 0.15, rebots: 0, velAng: 5.2 },
  boira_aigua: { n: 12, formes: ['nuvol', 'gota'], colors: [0x58cfc2, 0x9ceee6, 0x3ba09c], additiu: false, mode: 'radial', vHor: [0.32, 0.88], vVer: [0.28, 0.78], grav: 0.85, vida: [0.55, 0.95], mida: [0.36, 0.65], creix: 0.55, rebots: 0 },
  // R19.2 · la bufada del «BU!»: un floc blanc que ix de la boca del monstre i s'escampa.
  // No fa mal, només espanta: cap taca roja, cap gota, cap tros de res.
  bu: { n: 13, formes: ['nuvol', 'nuvol', 'estrella', 'espurna'], colors: [0xfff8e0, 0xffd858, 0xfff0b8], additiu: true, gananc: 0.52, mode: 'radial', vHor: [0.85, 1.95], vVer: [0.55, 1.45], grav: 1.15, vida: [0.30, 0.58], mida: [0.34, 0.62], creix: 0.68, rebots: 0, altExtra: 0.30 },
  enganxos: { n: 11, formes: ['gota', 'anell'], colors: [0xe07420, 0xffa834, 0xb84c9e], additiu: false, mode: 'radial', vHor: [0.35, 0.92], vVer: [0.55, 1.25], grav: 3.8, vida: [0.58, 0.98], mida: [0.25, 0.42], creix: 0.25, rebots: 0 },
});

const _colorTmp = new THREE.Color();
const cacheColorsLineals = new Map();
let poolCompartit = null;

function normalitzarHex(col, defecte = 0xffffff) {
  if (typeof col === 'number' && Number.isFinite(col)) return col & 0xffffff;
  if (typeof col === 'string') {
    const net = col.startsWith('#') ? col.slice(1) : col.startsWith('0x') ? col.slice(2) : col;
    const v = Number.parseInt(net, 16);
    if (Number.isFinite(v)) return v & 0xffffff;
  }
  return defecte;
}

function obtenirRGBLineal(colorHex) {
  const hex = normalitzarHex(colorHex, 0xffffff);
  let rgb = cacheColorsLineals.get(hex);
  if (rgb) return rgb;
  if (cacheColorsLineals.size >= 256) cacheColorsLineals.delete(cacheColorsLineals.keys().next().value);
  _colorTmp.setHex(hex);
  rgb = Float32Array.of(_colorTmp.r, _colorTmp.g, _colorTmp.b);
  cacheColorsLineals.set(hex, rgb);
  return rgb;
}

function preescalfarColorsFX() {
  for (const rec of Object.values(RECEPTES_FX)) {
    for (const c of rec.colors) obtenirRGBLineal(c);
  }
}

function soroll2(x, y, salt) {
  const ix = Math.floor(x), iy = Math.floor(y);
  const fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const h = (a, b) => {
    let v = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263) ^ Math.imul((salt * 9973) | 0, 1274126177);
    v = Math.imul(v ^ (v >>> 13), 1274126177);
    return ((v ^ (v >>> 16)) >>> 0) / 4294967296;
  };
  return (h(ix, iy) * (1 - ux) + h(ix + 1, iy) * ux) * (1 - uy)
    + (h(ix, iy + 1) * (1 - ux) + h(ix + 1, iy + 1) * ux) * uy;
}

function llindar(v, a, b) {
  const t = Math.max(0, Math.min(1, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

function valorMascara(mask, u, v) {
  const x = u < 0 ? 0 : u > 11.999 ? 11.999 : u, y = v < 0 ? 0 : v > 11.999 ? 11.999 : v;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  const pes = (xx, yy) => { const c = (mask[yy] || '')[xx]; return c === '#' ? 1 : c === '+' ? 0.62 : 0; };
  return (pes(x0, y0) * (1 - fx) + pes(x0 + 1, y0) * fx) * (1 - fy)
    + (pes(x0, y0 + 1) * (1 - fx) + pes(x0 + 1, y0 + 1) * fx) * fy;
}

function desenfocarCamp(camp, n, r) {
  if (r < 1) return;
  const tmp = new Float32Array(camp.length), ample = 2 * r + 1;
  for (let p = 0; p < 2; p++) {
    for (let y = 0; y < n; y++) {
      const base = y * n;
      let acc = 0;
      for (let x = -r; x <= r; x++) acc += camp[base + Math.min(n - 1, Math.max(0, x))];
      for (let x = 0; x < n; x++) {
        tmp[base + x] = acc / ample;
        acc += camp[base + Math.min(n - 1, x + r + 1)] - camp[base + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < n; x++) {
      let acc = 0;
      for (let y = -r; y <= r; y++) acc += tmp[Math.min(n - 1, Math.max(0, y)) * n + x];
      for (let y = 0; y < n; y++) {
        camp[y * n + x] = acc / ample;
        acc += tmp[Math.min(n - 1, y + r + 1) * n + x] - tmp[Math.max(0, y - r) * n + x];
      }
    }
  }
}

const PINTURA = Object.freeze({
  flama: { warp: 0.34, dur: 0.48, glow: 0.16, nucli: 0.48, salt: 0.11 },
  nuvol: { warp: 0.42, dur: 0.78, glow: 0.14, nucli: 0.10, salt: 0.29 },
  espurna: { warp: 0.10, dur: 0.26, glow: 0.48, nucli: 0.62, salt: 0.47 },
  gota: { warp: 0.22, dur: 0.18, glow: 0.22, nucli: 0.30, salt: 0.63 },
  anell: { warp: 0.10, dur: 0.14, glow: 0.16, nucli: 0.05, salt: 0.71 },
  esglai: { warp: 0.06, dur: 0.08, glow: 0.12, nucli: 0.12, salt: 0.83 },
  estrella: { warp: 0.06, dur: 0.09, glow: 0.34, nucli: 0.42, salt: 0.19 },
  cor: { warp: 0.06, dur: 0.09, glow: 0.16, nucli: 0.20, salt: 0.37 },
  creu: { warp: 0.05, dur: 0.08, glow: 0.26, nucli: 0.25, salt: 0.53 },
  caramel: { warp: 0.06, dur: 0.08, glow: 0.08, nucli: 0.10, salt: 0.67 },
  confeti: { warp: 0.12, dur: 0.10, glow: 0.06, nucli: 0.08, salt: 0.79 },
  nota: { warp: 0.05, dur: 0.08, glow: 0.10, nucli: 0.10, salt: 0.89 },
  fletxa: { warp: 0.05, dur: 0.08, glow: 0.22, nucli: 0.18, salt: 0.97 },
});

/**
 * V-05b · Pinta la cel·la `flama` com una llengua de foc orgànica real amb rampa tèrmica
 * sRGB pròpia (corona vermell-brasa → cos taronja incandescent → cor ambre-daurat brillant).
 */
function pintarCelaFlama(dades, col, fila) {
  const n = MIDA_ICONA;
  for (let y = 0; y < n; y++) {
    const vy = (y + 0.5) / n;
    const py = fila * MIDA_CELDA + MIDA_MARGE + (n - 1 - y);
    for (let x = 0; x < n; x++) {
      const nx = ((x + 0.5) / n - 0.5) * 2;
      const osc = (soroll2(nx * 2.8 + 3.1, vy * 4.6, 0.17) - 0.5) * 0.42 * (1 - vy * 0.55)
        + (soroll2(nx * 5.6 + 11.4, vy * 7.8, 0.63) - 0.5) * 0.22 * (1 - vy * 0.35);
      const xDef = nx + osc;
      const perfilAlt = Math.pow(Math.max(0, Math.min(1, vy * 1.16)), 0.72);
      const perfilBase = vy > 0.76 ? Math.max(0, 1 - Math.pow((vy - 0.76) / 0.24, 1.85)) : 1;
      const ample = Math.max(0.04, 0.74 * perfilAlt * perfilBase);
      const dRad = Math.abs(xDef) / ample;
      const tallPunta = soroll2(nx * 4.2 + 7.7, vy * 3.4, 0.41) * 0.25 * (1 - vy);
      let calor = Math.max(0, 1 - dRad * dRad - tallPunta);
      calor *= Math.min(1, Math.min(x, n - 1 - x, y, n - 1 - y) / 10);
      if (calor <= 0.008) continue;

      const alfa = Math.min(1, Math.pow(calor, 0.76) * 0.96);
      const dyNucli = (vy - 0.65) / 0.30;
      const nucli = Math.max(0, 1 - (xDef * xDef) / 0.18 - dyNucli * dyNucli) * calor;
      const r = Math.min(255, Math.round(238 + 17 * Math.min(1, calor * 1.4)));
      const g = Math.min(255, Math.round(46 + 146 * Math.pow(calor, 0.96) + 60 * nucli));
      const b = Math.min(255, Math.round(5 + 20 * Math.pow(calor, 1.9) + 74 * Math.pow(nucli, 1.65)));

      const off = (py * MIDA_ATLES + col * MIDA_CELDA + MIDA_MARGE + x) * 4;
      dades[off] = r; dades[off + 1] = g; dades[off + 2] = b; dades[off + 3] = Math.round(alfa * 255);
    }
  }
}

function pintarForma(nom) {
  const par = PINTURA[nom] ?? { warp: 0.1, dur: 0.15, glow: 0.12, nucli: 0.15, salt: 0.5 };
  const mask = PATRONS_SPRITE[nom], n = MIDA_ICONA, camp = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const u = ((x + 0.5) / n) * 12, v = ((y + 0.5) / n) * 12;
      const du = par.warp > 0 ? (soroll2(u * 0.85, v * 0.85, par.salt) - 0.5) * 2 * par.warp : 0;
      const dv = par.warp > 0 ? (soroll2(u * 0.85 + 41.7, v * 0.85 + 13.3, par.salt + 0.5) - 0.5) * 2 * par.warp : 0;
      camp[y * n + x] = valorMascara(mask, u + du, v + dv);
    }
  }
  if (par.dur > 0.25) desenfocarCamp(camp, n, 2);
  const out = new Float32Array(n * n);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const i = y * n + x, lb = 0.5 - par.dur * 0.5;
      let a = llindar(camp[i], lb, lb + par.dur);
      const dx = (x + 0.5) / n - 0.5, dy = (y + 0.5) / n - 0.5, r2 = (dx * dx + dy * dy) * 4;
      a *= 1 - par.nucli + par.nucli * Math.exp(-1.9 * r2);
      if (par.glow > 0) a = Math.max(a, par.glow * Math.exp(-3.6 * r2));
      out[i] = a * Math.min(1, Math.min(x, n - 1 - x, y, n - 1 - y) / 8);
    }
  }
  return out;
}

function construirAtlesFX() {
  const dades = new Uint8Array(MIDA_ATLES * MIDA_ATLES * 4);
  NOMS_FORMES.forEach((nom, idx) => {
    const col = idx % COLUMNES_ATLES, fila = Math.floor(idx / COLUMNES_ATLES);
    if (nom === 'flama') { pintarCelaFlama(dades, col, fila); return; }
    const alfa = pintarForma(nom);
    for (let y = 0; y < MIDA_ICONA; y++) {
      const py = fila * MIDA_CELDA + MIDA_MARGE + (MIDA_ICONA - 1 - y);
      for (let x = 0; x < MIDA_ICONA; x++) {
        const a = alfa[y * MIDA_ICONA + x];
        if (a < 0.004) continue;
        const off = (py * MIDA_ATLES + col * MIDA_CELDA + MIDA_MARGE + x) * 4;
        dades[off] = 255; dades[off + 1] = 255; dades[off + 2] = 255;
        dades[off + 3] = Math.round(Math.min(1, a) * 255);
      }
    }
  });
  const tex = new THREE.DataTexture(dades, MIDA_ATLES, MIDA_ATLES, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearFilter;
  tex.generateMipmaps = false;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

function crearLotQuads(nom, material, capacitat) {
  const pos = new Float32Array(capacitat * 12), uv = new Float32Array(capacitat * 8);
  const col = new Float32Array(capacitat * 12), idx = new Uint16Array(capacitat * 6);
  for (let i = 0; i < capacitat; i++) {
    const v = i * 4, k = i * 6;
    idx[k] = v; idx[k + 1] = v + 1; idx[k + 2] = v + 2;
    idx[k + 3] = v; idx[k + 4] = v + 2; idx[k + 5] = v + 3;
  }
  const geom = new THREE.BufferGeometry();
  const attrPos = new THREE.BufferAttribute(pos, 3), attrUV = new THREE.BufferAttribute(uv, 2), attrCol = new THREE.BufferAttribute(col, 3);
  attrPos.setUsage(THREE.DynamicDrawUsage); attrUV.setUsage(THREE.DynamicDrawUsage); attrCol.setUsage(THREE.DynamicDrawUsage);
  geom.setAttribute('position', attrPos); geom.setAttribute('uv', attrUV); geom.setAttribute('color', attrCol);
  geom.setIndex(new THREE.BufferAttribute(idx, 1));
  geom.setDrawRange(0, 0);

  const malla = new THREE.Mesh(geom, material);
  malla.name = nom; malla.visible = false; malla.frustumCulled = false;
  malla.renderOrder = material.blending === THREE.AdditiveBlending ? 12 : 11;
  return { pos, uv, col, attrPos, attrUV, attrCol, geom, malla, nVius: 0 };
}

function escriureQuadLot(lot, q, p, rx, ry, rz, ux, uy, uz, r, g, b) {
  const m = p.mida * 0.5, my = m * (p.estiraY || 1);
  const dxR = rx * m, dyR = ry * m, dzR = rz * m, dxU = ux * my, dyU = uy * my, dzU = uz * my;
  const x = p.x, y = p.y, z = p.z, po = q * 12, pos = lot.pos;
  pos[po] = x - dxR - dxU; pos[po + 1] = y - dyR - dyU; pos[po + 2] = z - dzR - dzU;
  pos[po + 3] = x + dxR - dxU; pos[po + 4] = y + dyR - dyU; pos[po + 5] = z + dzR - dzU;
  pos[po + 6] = x + dxR + dxU; pos[po + 7] = y + dyR + dyU; pos[po + 8] = z + dzR + dzU;
  pos[po + 9] = x - dxR + dxU; pos[po + 10] = y - dyR + dyU; pos[po + 11] = z - dzR + dzU;

  const uo = q * 8, uv = lot.uv, uvs = p.uv;
  uv[uo] = uvs[0]; uv[uo + 1] = uvs[1]; uv[uo + 2] = uvs[2]; uv[uo + 3] = uvs[1];
  uv[uo + 4] = uvs[2]; uv[uo + 5] = uvs[3]; uv[uo + 6] = uvs[0]; uv[uo + 7] = uvs[3];

  const co = q * 12, col = lot.col;
  col[co] = r; col[co + 1] = g; col[co + 2] = b; col[co + 3] = r; col[co + 4] = g; col[co + 5] = b;
  col[co + 6] = r; col[co + 7] = g; col[co + 8] = b; col[co + 9] = r; col[co + 10] = g; col[co + 11] = b;
}

function tancarLot(lot, nQuads) {
  lot.nVius = nQuads;
  if (nQuads <= 0) { lot.geom.setDrawRange(0, 0); lot.malla.visible = false; return; }
  lot.geom.setDrawRange(0, nQuads * 6);
  lot.attrPos.needsUpdate = true; lot.attrUV.needsUpdate = true; lot.attrCol.needsUpdate = true;
  lot.malla.visible = true;
}

function obtenirPoolCompartit() {
  if (poolCompartit) return poolCompartit;
  preescalfarColorsFX();
  const atles = construirAtlesFX();
  const matNormal = new THREE.MeshBasicMaterial({
    map: atles, vertexColors: true, transparent: true, alphaTest: 0.06,
    opacity: 0.72, depthWrite: false, side: THREE.DoubleSide,
  });
  const matAdditiu = new THREE.MeshBasicMaterial({
    map: atles, vertexColors: true, transparent: true, alphaTest: 0.012,
    opacity: 0.98, blending: THREE.AdditiveBlending, depthWrite: false,
    fog: false, toneMapped: false, side: THREE.DoubleSide,
  });

  const lotNormal = crearLotQuads('fx_lot_normal', matNormal, MAX_PARTICULES_ACTIVES);
  const lotAdditiu = crearLotQuads('fx_lot_additiu', matAdditiu, MAX_PARTICULES_ACTIVES);
  const grup = new THREE.Group();
  grup.name = 'art_efectes_fx';
  grup.add(lotNormal.malla, lotAdditiu.malla);

  const slots = new Array(MAX_PARTICULES_ACTIVES);
  const pilaLliures = new Int16Array(MAX_PARTICULES_ACTIVES);
  for (let i = 0; i < MAX_PARTICULES_ACTIVES; i++) {
    pilaLliures[i] = MAX_PARTICULES_ACTIVES - 1 - i;
    slots[i] = {
      viu: false, additiu: false, esFlama: false, mode: 'radial', usos: 0, edat: 0, vida: 0.5,
      x: 0, y: 0, z: 0, cx: 0, cz: 0, vx: 0, vy: 0, vz: 0, gravetat: 0,
      mida0: 0.1, mida: 0.1, creix: 0, rebots: 0, radi0: 0, angle0: 0, velAng: 0, fase: 0,
      gananc: 1, estiraY: 1, r: 1, g: 1, b: 1, uv: UV_FORMES.nuvol,
    };
  }
  poolCompartit = {
    atles, matNormal, matAdditiu, lotNormal, lotAdditiu, grup, slots, pilaLliures,
    cimLliures: MAX_PARTICULES_ACTIVES, cursor: 0, actives: 0, reutilitzades: 0, llavor: 0x51f2a9c3,
  };
  return poolCompartit;
}

function buidarSlotsPool(pool) {
  for (let i = 0; i < MAX_PARTICULES_ACTIVES; i++) {
    pool.slots[i].viu = false;
    pool.pilaLliures[i] = MAX_PARTICULES_ACTIVES - 1 - i;
  }
  pool.cimLliures = MAX_PARTICULES_ACTIVES; pool.cursor = 0; pool.actives = 0;
  tancarLot(pool.lotNormal, 0); tancarLot(pool.lotAdditiu, 0);
}

function bolcarLotsPool(pool, ctx) {
  let rx = 1, ry = 0, rz = 0, ux = 0, uy = 1, uz = 0;
  const e = ctx?.serveis?.obtenir?.('motor')?.camera?.matrixWorld?.elements;
  if (e) { rx = e[0]; ry = e[1]; rz = e[2]; ux = e[4]; uy = e[5]; uz = e[6]; }
  let nNorm = 0, nAdd = 0;
  const { slots, lotNormal, lotAdditiu } = pool;
  for (let i = 0; i < MAX_PARTICULES_ACTIVES; i++) {
    const p = slots[i];
    if (!p.viu) continue;
    const u = p.edat / p.vida;
    if (p.additiu) {
      const env = (u < 0.10 ? (0.55 + (u / 0.10) * 0.45) : 1.0)
        * (u > 0.48 ? Math.max(0.06, Math.pow(1 - (u - 0.48) / 0.52, 1.25)) : 1.0)
        * p.gananc;
      const refrG = p.esFlama ? Math.max(0.42, 1 - u * 0.48) : 1;
      const refrB = p.esFlama ? Math.max(0.18, 1 - u * 0.72) : 1;
      escriureQuadLot(lotAdditiu, nAdd++, p, rx, ry, rz, ux, uy, uz, p.r * env, p.g * env * refrG, p.b * env * refrB);
    } else {
      const env = u > 0.72 ? Math.max(0.22, 1 - (u - 0.72) * 2.6) : 1.0;
      escriureQuadLot(lotNormal, nNorm++, p, rx, ry, rz, ux, uy, uz, p.r * env, p.g * env, p.b * env);
    }
  }
  tancarLot(lotNormal, nNorm);
  tancarLot(lotAdditiu, nAdd);
}

export function crearGestorEfectes(ctx) {
  const pool = obtenirPoolCompartit();
  buidarSlotsPool(pool);
  const maquinari = ctx?.serveis?.obtenir?.('motor')?.renderer;
  if (maquinari?.capabilities?.getMaxAnisotropy) {
    const maxima = maquinari.capabilities.getMaxAnisotropy();
    if (maxima > pool.atles.anisotropy) { pool.atles.anisotropy = maxima; pool.atles.needsUpdate = true; }
  }

  const atzar = () => { pool.llavor = (pool.llavor * 1664525 + 1013904223) >>> 0; return pool.llavor / 4294967296; };

  function assegurarEscena() {
    const escena = ctx?.serveis?.obtenir?.('motor')?.escena;
    if (!escena) return false;
    if (pool.grup.parent !== escena) escena.add(pool.grup);
    return true;
  }

  function adquirirSlot() {
    let idx;
    if (pool.cimLliures > 0) { idx = pool.pilaLliures[--pool.cimLliures]; pool.actives++; }
    else { idx = pool.cursor; pool.cursor = (pool.cursor + 1) % MAX_PARTICULES_ACTIVES; if (!pool.slots[idx].viu) pool.actives++; }
    const p = pool.slots[idx];
    if (p.usos > 0) pool.reutilitzades++;
    p.usos++;
    return p;
  }

  function emetre(dades = {}) {
    if (!assegurarEscena()) return;
    const rec = RECEPTES_FX[dades.tipus] ?? RECEPTES_FX[FX[0]];
    const x0 = Number.isFinite(dades.x) ? dades.x : 0;
    const y0 = Number.isFinite(dades.y) ? dades.y : 0.12;
    const z0 = Number.isFinite(dades.z) ? dades.z : 0;
    const esc = Math.max(0.25, Math.min(3.5, Number.isFinite(dades.escala) ? dades.escala : 1));
    const teColorPropi = dades.color !== undefined && dades.color !== null;
    const colorPropi = teColorPropi ? normalitzarHex(dades.color, rec.colors[0]) : 0;
    const nParticules = Math.min(MAX_PARTICULES_ACTIVES, Math.max(4, Math.round(rec.n * Math.sqrt(esc))));
    const yInici = y0 + (rec.altExtra ?? 0) * esc;

    for (let i = 0; i < nParticules; i++) {
      const p = adquirirSlot();
      const forma = rec.formes[i % rec.formes.length];
      const esFlama = forma === 'flama';
      const colHex = esFlama && !teColorPropi
        ? [0xfff0c4, 0xffc478, 0xff8c48][i % 3]
        : (teColorPropi && (i % 3 !== 2) ? colorPropi : rec.colors[i % rec.colors.length]);
      const rgb = obtenirRGBLineal(colHex);
      const angle = (i / nParticules) * Math.PI * 2 + atzar() * 0.55;
      const rHor = (rec.vHor[0] + atzar() * (rec.vHor[1] - rec.vHor[0])) * esc;
      const vVer = (rec.vVer[0] + atzar() * (rec.vVer[1] - rec.vVer[0])) * esc;
      const dxTraca = rec.mode === 'traca' ? (atzar() - 0.5) * 0.52 * esc : 0;
      const dzTraca = rec.mode === 'traca' ? (atzar() - 0.5) * 0.52 * esc : 0;

      p.viu = true; p.additiu = rec.additiu; p.esFlama = esFlama; p.mode = rec.mode; p.edat = 0;
      p.gananc = rec.gananc ?? 1; p.estiraY = esFlama ? (1.32 + atzar() * 0.30) : 1;
      p.vida = rec.vida[0] + atzar() * (rec.vida[1] - rec.vida[0]);
      p.cx = x0 + dxTraca; p.cz = z0 + dzTraca;
      p.vx = Math.cos(angle) * rHor; p.vy = vVer; p.vz = Math.sin(angle) * rHor;
      p.gravetat = rec.grav * esc;
      p.mida0 = (rec.mida[0] + atzar() * (rec.mida[1] - rec.mida[0])) * esc;
      p.mida = p.mida0 * 0.55; p.creix = rec.creix; p.rebots = rec.rebots;
      p.radi0 = rHor; p.angle0 = angle; p.velAng = rec.velAng ?? 0; p.fase = atzar() * Math.PI * 2;
      p.r = rgb[0]; p.g = rgb[1]; p.b = rgb[2];
      p.uv = UV_FORMES[forma] ?? UV_FORMES.nuvol;

      if (rec.mode === 'espiral' || rec.mode === 'halo') {
        p.x = p.cx + Math.cos(angle) * rHor;
        p.y = yInici + (rec.mode === 'halo' ? 0 : (i / nParticules) * 0.14 * esc);
        p.z = p.cz + Math.sin(angle) * rHor;
      } else {
        const disp = esFlama ? 0.30 : 0.04;
        p.x = p.cx + Math.cos(angle) * disp * esc;
        p.y = Math.max(0.03, yInici + (esFlama ? atzar() * 0.28 * esc : 0));
        p.z = p.cz + Math.sin(angle) * disp * esc;
      }
    }
    bolcarLotsPool(pool, ctx);
  }

  function actualitzar(dt) {
    if (pool.actives === 0) return;
    const d = Math.max(0, Math.min(0.1, dt || 0));
    if (d === 0) return;
    const { slots, pilaLliures } = pool;
    for (let i = 0; i < MAX_PARTICULES_ACTIVES; i++) {
      const p = slots[i];
      if (!p.viu) continue;
      p.edat += d;
      if (p.edat >= p.vida) { p.viu = false; pilaLliures[pool.cimLliures++] = i; pool.actives--; continue; }
      const u = p.edat / p.vida;
      if (p.mode === 'espiral') {
        const ang = p.angle0 + p.edat * p.velAng, r = p.radi0 * (1 - u * 0.35);
        p.x = p.cx + Math.cos(ang) * r; p.z = p.cz + Math.sin(ang) * r; p.y += p.vy * d;
      } else if (p.mode === 'halo') {
        const ang = p.angle0 + p.edat * p.velAng;
        p.x = p.cx + Math.cos(ang) * p.radi0; p.z = p.cz + Math.sin(ang) * p.radi0;
        p.y += Math.sin(p.edat * 9 + p.fase) * 0.12 * d;
      } else {
        p.vy -= p.gravetat * d;
        p.x += p.vx * d; p.y += p.vy * d; p.z += p.vz * d;
        if (p.esFlama) {
          p.x += Math.sin(p.edat * 13 + p.fase) * 0.34 * d;
          p.z += Math.cos(p.edat * 11 + p.fase) * 0.26 * d;
        } else if (p.mode === 'oscil') {
          p.x += Math.sin(p.edat * 7.5 + p.fase) * 0.28 * d;
          p.z += Math.cos(p.edat * 6.5 + p.fase) * 0.22 * d;
        }
        if (p.y < 0.03) {
          p.y = 0.03;
          if (p.rebots > 0 && p.vy < -0.15) { p.vy = -p.vy * 0.46; p.vx *= 0.72; p.vz *= 0.72; p.rebots--; }
          else { p.vy = 0; p.vx *= 0.86; p.vz *= 0.86; }
        }
      }
      const entrada = u < 0.12 ? (0.45 + (u / 0.12) * 0.55) : 1.0;
      const eixida = u > 0.65 ? Math.max(0.05, 1 - (u - 0.65) / 0.35) : 1.0;
      p.mida = Math.max(0.012, p.mida0 * entrada * Math.max(0.2, 1 + p.creix * u) * eixida);
    }
    bolcarLotsPool(pool, ctx);
  }

  function obtenirEstadistiques() {
    const drawCalls = (pool.lotNormal.malla.visible ? 1 : 0) + (pool.lotAdditiu.malla.visible ? 1 : 0);
    return { actives: pool.actives, capacitat: MAX_PARTICULES_ACTIVES, materialsEnCache: 2, drawCalls, reutilitzades: pool.reutilitzades };
  }

  function destruir() {
    if (pool.grup.parent) pool.grup.parent.remove(pool.grup);
    buidarSlotsPool(pool);
  }

  return { emetre, actualitzar, obtenirEstadistiques, destruir };
}

export function obtenirAtlesEfectes() { return obtenirPoolCompartit().atles; }

export function alliberarEfectes() {
  if (poolCompartit) {
    if (poolCompartit.grup.parent) poolCompartit.grup.parent.remove(poolCompartit.grup);
    poolCompartit.lotNormal.geom.dispose(); poolCompartit.lotAdditiu.geom.dispose();
    poolCompartit.matNormal.dispose(); poolCompartit.matAdditiu.dispose();
    poolCompartit.atles.dispose(); poolCompartit = null;
  }
  cacheColorsLineals.clear();
}
