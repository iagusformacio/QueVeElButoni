/**
 * Materials compartits d'estètica low-poly de 1999 (facetat, colors de vèrtex i atles pixelat).
 * Cap instància individual no clona ni destruïx aquests materials compartits.
 *
 * C15 · La paleta viu ací. Tot color d'un material ix de `PALETA` (docs/06_BIBLIA_VISUAL.md
 * §2, tancada). `colorDePaleta` accepta un nom, un hex o qualsevol color i el porta al
 * membre més pròxim de la paleta: així un color escrit a mà mai no s'escapa del joc.
 */
import * as THREE from 'three';
import { obtenirAtlesCriatures, obtenirTexturaParticula } from './textures.js';

/**
 * La paleta tancada de la Bíblia Visual (§2), en hexadecimal. Noms en català, curts.
 * Si la Bíblia canvia, canvia ací i només ací.
 */
export const PALETA = Object.freeze({
  // Foscor i ombres
  fosca: 0x0d0812,
  nit: 0x1a1024,
  ombra: 0x2a1636,
  morat_fosc: 0x3b1f55,
  // Monstres i màgia
  monstre: 0x7b3fa0,
  magia: 0x9b5fc0,
  ull: 0xffd84a,
  pou: 0x3fd08a,
  // Terra i fusta
  terra: 0x2a1a12,
  fusta_fosca: 0x5a3e2b,
  fusta: 0x6e4c33,
  fusta_clara: 0x8a6240,
  // Pedra
  pedra_fosca: 0x2e2a33,
  pedra_mitjana: 0x5c5560,
  pedra: 0x8d8478,
  pedra_clara: 0xb9ad98,
  // Foc i Halloween
  foc_palid: 0xffb060,
  foc: 0xff8a1f,
  brasa: 0xd0451b,
  // Coure i or
  coure: 0xb8733a,
  or: 0xd9a441,
  // Caramels (l'únic lloc amb colors vius)
  caramel_roig: 0xe8344a,
  caramel_groc: 0xffd23f,
  caramel_verd: 0x4fc86b,
  caramel_rosa: 0xff7ac0,
  caramel_blau: 0x5ab0ff,
  // Llum i paper
  llum: 0xede3d1,
  paper: 0xfff4dc,
});

/** Noms de la paleta, en l'orde de la Bíblia. Útil per a provar i per a fer escales. */
export const NOMS_PALETA = Object.freeze(Object.keys(PALETA));

/** Llista plana `{ nom, hex }` per a buscar la més pròxima sense recórrer l'objecte cada volta. */
const LLISTA_PALETA = Object.freeze(
  NOMS_PALETA.map((nom) => Object.freeze({ nom, hex: PALETA[nom] })),
);

/** Blanc: el neutre multiplicatiu dels materials que pinten amb colors de vèrtex. No és tint. */
export const NEUTRE = 0xffffff;

/** Intensitats de l'emissiu, totes juntes per a poder-les ajustar d'una ullada. */
const INTENSITAT = Object.freeze({
  ullCriatura: 0.95,
  ullEteri: 1.0,
  ullMoble: 0.92,
  flaix: 0.78,
});

/** Colors ja resolts, per no crear un `THREE.Color` per cada partícula. */
const cacheColors = new Map();

/** Distància entre dos colors, pesant el verd (l'ull hi és més sensible) i el blau menys. */
function distanciaColor(a, b) {
  const dr = ((a >> 16) & 0xff) - ((b >> 16) & 0xff);
  const dg = ((a >> 8) & 0xff) - ((b >> 8) & 0xff);
  const db = (a & 0xff) - (b & 0xff);
  return Math.sqrt(dr * dr * 0.3 + dg * dg * 0.59 + db * db * 0.11);
}

/** Passa el que siga (nom, `0xRRGGBB`, `'#RRGGBB'`, `THREE.Color`) a enter de 24 bits. */
function aEnter(valor) {
  if (typeof valor === 'number') return valor >>> 0 & 0xffffff;
  if (typeof valor === 'string') {
    const nom = valor.trim().toLowerCase().replace(/^#/, '');
    if (Object.prototype.hasOwnProperty.call(PALETA, nom)) return PALETA[nom];
    const hex = Number.parseInt(nom, 16);
    if (Number.isFinite(hex)) return hex >>> 0 & 0xffffff;
    return PALETA.llum;
  }
  if (valor && typeof valor.getHex === 'function') return valor.getHex();
  return PALETA.llum;
}

/**
 * El membre de la paleta més pròxim a un color (o el nom explícit, si en rep un).
 * @param {number|string|THREE.Color} valor Color de partida o nom de la paleta.
 * @returns {{nom: string, hex: number, distancia: number}}
 */
export function properaDePaleta(valor) {
  if (typeof valor === 'string' && Object.prototype.hasOwnProperty.call(PALETA, valor.trim().toLowerCase())) {
    const nom = valor.trim().toLowerCase();
    return { nom, hex: PALETA[nom], distancia: 0 };
  }
  const objectiu = aEnter(valor);
  let millor = LLISTA_PALETA[0];
  let millorD = Infinity;
  for (const candidat of LLISTA_PALETA) {
    const d = distanciaColor(objectiu, candidat.hex);
    if (d < millorD) { millorD = d; millor = candidat; }
  }
  return { nom: millor.nom, hex: millor.hex, distancia: millorD };
}

/** Diu si un color és exactament un membre de la paleta (sense arredonir). */
export function esDePaleta(valor) {
  const objectiu = aEnter(valor);
  return LLISTA_PALETA.some((c) => c.hex === objectiu);
}

/**
 * Color de la paleta, compartit i cachetat. És la funció que han de fer servir tots els
 * materials, els flaixos i les partícules: si li passes un color de fora, l'arredoneix.
 * @param {number|string|THREE.Color} [valor=PALETA.llum] Nom de la paleta, hex o color.
 * @returns {THREE.Color}
 */
export function colorDePaleta(valor = PALETA.llum) {
  const { hex } = properaDePaleta(valor);
  if (cacheColors.has(hex)) return cacheColors.get(hex);
  const color = new THREE.Color(hex);
  color.__hexPaleta = hex;
  cacheColors.set(hex, color);
  return color;
}


let matCriatura = null;
let matCriaturaSuau = null;
let matMoble = null;
let matTranslucent = null;
const cacheFlash = new Map();
const cacheParticula = new Map();

// Una mostra per cel·la de l’atles. Verd per a rugositat i blau per a metal·licitat.
// L’ordre és el de les UV de Three, de baix cap amunt.
let propietats = null;
function acabatAtles() {
  if (!propietats) {
    const dades = new Uint8Array([
      0, 218, 0, 255, 0, 225, 0, 255, 0, 120, 0, 255, 0, 85, 0, 255,
      0, 70, 0, 255, 0, 85, 0, 255, 0, 112, 90, 255, 0, 86, 0, 255,
      0, 178, 0, 255, 0, 105, 154, 255, 0, 143, 0, 255, 0, 165, 0, 255,
      0, 235, 0, 255, 0, 171, 0, 255, 0, 211, 0, 255, 0, 224, 0, 255,
    ]);
    propietats = new THREE.DataTexture(dades, 4, 4);
    propietats.needsUpdate = true;
  }
  return { roughness: 1, metalness: 1, roughnessMap: propietats, metalnessMap: propietats };
}

/** Els dos acabats comparteixen atles, incloses les zones lluminoses. */
export function obtenirMaterialCriatura({ suau = false } = {}) {
  const existent = suau ? matCriaturaSuau : matCriatura;
  if (existent) return existent;
  const atles = obtenirAtlesCriatures();
  const mat = new THREE.MeshStandardMaterial({
    color: NEUTRE, vertexColors: true, flatShading: false,
    ...acabatAtles(), map: atles.difus,
    emissive: colorDePaleta(PALETA.llum),
    emissiveMap: atles.emissiu,
    emissiveIntensity: INTENSITAT.ullCriatura,
  });
  if (suau) matCriaturaSuau = mat;
  else matCriatura = mat;
  return mat;
}

/**
 * Material compartit semitransparent per a criatures etèries (com la Bubota) o màgia.
 * @returns {THREE.MeshLambertMaterial}
 */
export function obtenirMaterialTranslucent() {
  if (matTranslucent) return matTranslucent;
  const atles = obtenirAtlesCriatures();
  matTranslucent = new THREE.MeshLambertMaterial({
    color: NEUTRE,
    vertexColors: true,
    flatShading: false,
    map: atles.difus,
    emissive: colorDePaleta(PALETA.llum),
    emissiveMap: atles.emissiu,
    emissiveIntensity: INTENSITAT.ullEteri,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  return matTranslucent;
}

/**
 * Material compartit per als mobles estàtics amb ombrejat suau i reflexos càlids (Perola, sales).
 * @returns {THREE.MeshStandardMaterial}
 */
export function obtenirMaterialMoble() {
  if (matMoble) return matMoble;
  const atles = obtenirAtlesCriatures();
  matMoble = new THREE.MeshStandardMaterial({
    color: NEUTRE,
    vertexColors: true,
    flatShading: false,
    roughness: 0.56,
    metalness: 0.14,
    map: atles.difus,
    emissive: colorDePaleta(PALETA.llum),
    emissiveMap: atles.emissiu,
    emissiveIntensity: INTENSITAT.ullMoble,
  });
  return matMoble;
}

/**
 * Obté un material compartit de parpelleig curt (flash) en rebre dany, sense mutar els altres.
 * @param {number|string} [color=0xfff0c8] Color del flaix de dany.
 * @returns {THREE.MeshLambertMaterial}
 */
export function obtenirMaterialFlash(color = PALETA.paper) {
  const c = colorDePaleta(color ?? PALETA.paper);
  const clau = c.__hexPaleta;
  if (cacheFlash.has(clau)) return cacheFlash.get(clau);
  if (cacheFlash.size >= 16) {
    const primera = cacheFlash.keys().next().value;
    cacheFlash.get(primera)?.dispose();
    cacheFlash.delete(primera);
  }
  const mat = new THREE.MeshLambertMaterial({
    color: c,
    emissive: c,
    emissiveIntensity: INTENSITAT.flaix,
    flatShading: true,
  });
  cacheFlash.set(clau, mat);
  return mat;
}

/**
 * Material d'sprite pixelat compartit per al pool de partícules d'efectes.
 * @param {number} [colorHex=0xd8c4a8] Color del grup de partícules.
 * @returns {THREE.SpriteMaterial}
 */
export function obtenirMaterialParticula(colorHex = PALETA.llum) {
  const c = colorDePaleta(colorHex ?? PALETA.llum);
  const clau = c.__hexPaleta;
  if (cacheParticula.has(clau)) return cacheParticula.get(clau);
  if (cacheParticula.size >= 24) {
    const primera = cacheParticula.keys().next().value;
    cacheParticula.get(primera)?.dispose();
    cacheParticula.delete(primera);
  }
  const mat = new THREE.SpriteMaterial({
    map: obtenirTexturaParticula(),
    color: c,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
  });
  cacheParticula.set(clau, mat);
  return mat;
}

/** Allibera els materials compartits si es reinicialitza el mòdul. */
export function alliberarMaterials() {
  propietats?.dispose();
  propietats = null;
  matCriatura?.dispose();
  matCriaturaSuau?.dispose();
  matMoble?.dispose();
  matTranslucent?.dispose();
  matCriatura = null;
  matCriaturaSuau = null;
  matMoble = null;
  matTranslucent = null;
  for (const m of cacheFlash.values()) m.dispose();
  cacheFlash.clear();
  for (const m of cacheParticula.values()) m.dispose();
  cacheParticula.clear();
}
