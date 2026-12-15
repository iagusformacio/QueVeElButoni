/**
 * Gestor i generador de textures per a «Que ve el Butoni!» (C12 / V-02b / V-06).
 * Carrega asíncronament les 40 textures pintades de `joc/recursos/textures/` amb
 * reserva procedimental immediata i anima l'aigua i la màgia del Pou/Perola.
 */
import * as THREE from 'three';
import { TEXTURA_TERRENY } from '../nucli/contracte.js';
import { FITXER_RAJOLA_R11, esSolRajola, crearLlencRajola } from './rajola_valenciana.js';

const EXT_TEX = '.webp';
const afegirExt = (base) => (String(base).endsWith(EXT_TEX) ? String(base) : `${base}${EXT_TEX}`);

export const CELDA_ATLES = Object.freeze({
  PEL: [0, 0], PELL: [1, 0], TELA: [2, 0], ESPART: [3, 0],
  FUSTA: [0, 1], METALL: [1, 1], OS: [2, 1], BATA_FLORS: [3, 1],
  ULL_GROC: [0, 2], ULL_BRASA: [1, 2], RELLOTGE: [2, 2], CARAMELS: [3, 2],
  PEDRA: [0, 3], PALLA: [1, 3], SOCARRAT: [2, 3], LLUM_MAGICA: [3, 3],
});

export const FITXERS_TERRENY = Object.freeze({
  roca: Object.freeze(['tex_roca_a', 'tex_roca_b'].map(afegirExt)),
  terra: Object.freeze(['tex_terra_a', 'tex_terra_b', 'tex_terra_c'].map(afegirExt)),
  terra_dalt: Object.freeze(['tex_terra_dalt_a', 'tex_terra_dalt_b'].map(afegirExt)),
  veta: Object.freeze(['tex_veta_a', 'tex_veta_b'].map(afegirExt)),
  torro: Object.freeze(['tex_torro_a', 'tex_torro_b'].map(afegirExt)),
  sol: Object.freeze([afegirExt('tex_sol_neutral')]),
  sol_monstres: Object.freeze(['tex_sol_monstres_a', 'tex_sol_monstres_b'].map(afegirExt)),
  sol_herois: Object.freeze([afegirExt('tex_sol_herois')]),
  mur_fort: Object.freeze(['tex_mur_fort_a', 'tex_mur_fort_b', 'tex_mur_fort_c'].map(afegirExt)),
  aigua: Object.freeze(['tex_aigua_a', 'tex_aigua_b'].map(afegirExt)),
  ruina: Object.freeze([afegirExt('tex_ruina')]),
  porta_herois: Object.freeze([afegirExt('tex_porta_herois')]),
  amagat: Object.freeze([afegirExt('tex_amagat')]),
});

export const FITXERS_SOL_SALA = Object.freeze({
  cau: afegirExt('tex_sol_cau'), forn: afegirExt('tex_sol_forn'), sac: afegirExt('tex_sol_sac'),
  trinquet: afegirExt('tex_sol_trinquet'), rondalles: afegirExt('tex_sol_rondalles'),
  taller: afegirExt('tex_sol_taller'), raco: afegirExt('tex_sol_raco'), bar: afegirExt('tex_sol_bar'),
  perola: afegirExt('tex_brasa'), brasa: afegirExt('tex_brasa'),
});

export const FITXERS_MATERIAL = Object.freeze({
  coure: afegirExt('tex_coure'), fusta_vella: afegirExt('tex_fusta_vella'),
  espart: afegirExt('tex_espart'), jute: afegirExt('tex_jute'), bova: afegirExt('tex_bova'),
  manises: afegirExt('tex_manises'), ferro: afegirExt('tex_ferro'), palla: afegirExt('tex_palla'),
});

export const CATALEG_TEXTURES_PINTADES = Object.freeze(Array.from(new Set([
  ...Object.values(FITXERS_TERRENY).flat(), ...Object.values(FITXERS_SOL_SALA), ...Object.values(FITXERS_MATERIAL), FITXER_RAJOLA_R11,
])));

const CELDA_MATERIAL_ATLES = Object.freeze([
  ['espart', CELDA_ATLES.ESPART], ['fusta_vella', CELDA_ATLES.FUSTA], ['ferro', CELDA_ATLES.METALL],
  ['palla', CELDA_ATLES.PALLA], ['manises', CELDA_ATLES.SOCARRAT],
]);

const cacheTerreny = new Map(), cacheVariants = new Map(), cacheSales = new Map(), cacheMaterialsPintats = new Map(), promesesImatges = new Map();
let cacheAtles = null, cacheParticula = null, carregadorThree = null, tempsAigua = 0, fotogramaAigua = 0, generacioCache = 0;
let imatgesAigua = [null, null];
const configRecursos = { baseUrl: null, carregadorImatge: null, desactivarPintades: false };

function prng(llavor) {
  let s = llavor >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), s | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2d(x, y, llavor = 1) {
  const ux = ((x % 64) + 64) % 64;
  const uy = ((y % 64) + 64) % 64;
  let h = (ux * 374761393 + uy * 668265263 + llavor * 1442695041) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

const clampByte = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
const hexARgb = (hex) => [(hex >> 16) & 255, (hex >> 8) & 255, hex & 255];

function crearLlenc(ample, alt) {
  const dades = new Uint8ClampedArray(ample * alt * 4);
  const posar = (x, y, r, g, b, a = 255) => {
    const px = ((x % ample) + ample) % ample;
    const py = ((y % alt) + alt) % alt;
    const i = (py * ample + px) * 4;
    dades[i] = clampByte(r);
    dades[i + 1] = clampByte(g);
    dades[i + 2] = clampByte(b);
    dades[i + 3] = clampByte(a);
  };
  const posarHex = (x, y, hex, variacio = 0, a = 255) => {
    const [r, g, b] = hexARgb(hex);
    posar(x, y, r + variacio, g + variacio, b + variacio, a);
  };
  return { ample, alt, dades, posar, posarHex };
}

function construirTextura(llenc, repetir = false) {
  let tex;
  if (typeof document !== 'undefined' && typeof document.createElement === 'function') {
    const canvas = document.createElement('canvas');
    canvas.width = llenc.ample;
    canvas.height = llenc.alt;
    const ctx2d = canvas.getContext('2d');
    if (ctx2d) {
      const img = ctx2d.createImageData(llenc.ample, llenc.alt);
      img.data.set(llenc.dades);
      ctx2d.putImageData(img, 0, 0);
    }
    tex = new THREE.CanvasTexture(canvas);
  } else {
    tex = new THREE.DataTexture(new Uint8Array(llenc.dades.buffer), llenc.ample, llenc.alt, THREE.RGBAFormat);
    tex.flipY = true;
  }
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = repetir ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  tex.generateMipmaps = !!repetir;
  tex.anisotropy = repetir ? (configRecursos.anisotropiaMaxima || 16) : 1;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  tex.wrapT = repetir ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  if (repetir) tex.repeat.set(1, 1);
  tex.userData = { propi: repetir, origen: 'procedural' };
  tex.needsUpdate = true;
  return tex;
}

/** Resol la URL d'una textura processada dins de `joc/recursos/textures/`. */
export function urlTexturaPintada(fitxer) {
  const net = afegirExt(String(fitxer || '').replace(/^\/+/, ''));
  if (configRecursos.baseUrl) return `${String(configRecursos.baseUrl).replace(/\/+$/, '')}/${net}`;
  return new URL(`../../recursos/textures/${net}`, import.meta.url).href;
}

/** Configura opcionalment `baseUrl`, `anisotropiaMaxima` o carregador per a proves/motor. */
export function configurarRecursosTextures(opcions = {}) {
  if ('baseUrl' in opcions) configRecursos.baseUrl = opcions.baseUrl ?? null;
  if ('carregadorImatge' in opcions) configRecursos.carregadorImatge = opcions.carregadorImatge ?? null;
  if ('desactivarPintades' in opcions) configRecursos.desactivarPintades = !!opcions.desactivarPintades;
  if (Number.isFinite(opcions.anisotropiaMaxima) && opcions.anisotropiaMaxima >= 1) {
    configRecursos.anisotropiaMaxima = opcions.anisotropiaMaxima;
  }
  promesesImatges.clear();
}

function carregarImatgePintada(fitxer) {
  if (configRecursos.desactivarPintades || !fitxer) return Promise.resolve(null);
  const net = afegirExt(fitxer);
  if (promesesImatges.has(net)) return promesesImatges.get(net);

  const url = urlTexturaPintada(net);
  let promesa;
  if (typeof configRecursos.carregadorImatge === 'function') {
    promesa = Promise.resolve().then(() => configRecursos.carregadorImatge(url, net)).catch(() => null);
  } else if (typeof document !== 'undefined') {
    carregadorThree = carregadorThree ?? new THREE.ImageLoader();
    promesa = new Promise((resolve) => {
      carregadorThree.load(url, (img) => resolve(img), undefined, () => resolve(null));
    });
  } else {
    promesa = Promise.resolve(null);
  }
  promesesImatges.set(net, promesa);
  return promesa;
}

function aplicarImatgeATextura(tex, img, fitxer) {
  if (!tex || !img) return false;
  const maxAniso = configRecursos.anisotropiaMaxima || 16;
  if (img.data && ArrayBuffer.isView(img.data) && img.width > 0 && img.height > 0) {
    tex.image = { data: img.data, width: img.width, height: img.height };
    tex.isDataTexture = true;
    tex.flipY = true;
  } else if (tex.image && typeof tex.image.getContext === 'function' && typeof document !== 'undefined') {
    const w = img.naturalWidth || img.width || tex.image.width;
    const h = img.naturalHeight || img.height || tex.image.height;
    if (tex.image.width !== w || tex.image.height !== h) tex.dispose();
    tex.image.width = w;
    tex.image.height = h;
    const ctx2d = tex.image.getContext('2d');
    if (ctx2d && typeof ctx2d.drawImage === 'function') {
      ctx2d.clearRect(0, 0, w, h);
      ctx2d.drawImage(img, 0, 0, w, h);
    } else tex.image = img;
    tex.isDataTexture = false;
  } else {
    tex.dispose();
    tex.isDataTexture = false;
    tex.image = img;
    tex.flipY = true;
  }
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.anisotropy = maxAniso;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData = { ...tex.userData, origen: 'pintada', fitxer };
  tex.needsUpdate = true;
  return true;
}

function vincularTexturaPintada(tex, fitxer, gen) {
  if (!fitxer) return;
  tex.userData = { ...tex.userData, fitxer };
  void carregarImatgePintada(fitxer).then((img) => {
    if (img && gen === generacioCache) aplicarImatgeATextura(tex, img, fitxer);
  });
}

function pintarCelda(llenc, col, fila, fn) {
  const ox = col * 16;
  const oy = fila * 16;
  for (let y = 0; y < 16; y++) {
    for (let x = 0; x < 16; x++) fn(x, y, (hex, v = 0) => llenc.posarHex(ox + x, oy + y, hex, v));
  }
}

/** Genera i posa en memòria cau l'atles 64x64 (difús + emissiu) compartit per criatures i mobles. */
// Detall fix del bestiari. Només s’actualitza l’atles emissiu menut durant el joc.
function pintarAtlesFi(llenc) {
  const base = construirTextura(llenc, false);
  if (!base.image?.getContext) return base;
  const full = document.createElement('canvas');
  full.width = full.height = 512;
  const g = full.getContext('2d');
  if (!g?.drawImage || !g.createRadialGradient) return base;
  g.drawImage(base.image, 0, 0, 512, 512);
  const atzar = prng(713);
  const cel = (x, y, pintar) => {
    g.save();
    g.translate(x * 128, y * 128);
    g.beginPath();
    g.rect(0, 0, 128, 128);
    g.clip();
    pintar();
    g.restore();
  };
  cel(0, 0, () => {
    // Metxes solapades, amb una veta de llum al llarg de cada fibra.
    g.fillStyle = '#e0cfbc';
    g.fillRect(0, 0, 128, 128);
    g.lineCap = 'round';
    for (let fila = 16; fila >= -3; fila--) {
      for (let i = 0; i < 29; i++) {
        const x = i * 5 - 8 + atzar() * 5;
        const y = fila * 8 + atzar() * 7;
        const gir = Math.sin(x * 0.13 + y * 0.061) * 5 + atzar() * 5 - 2;
        const llarg = 11 + atzar() * 15;
        g.fillStyle = atzar() < 0.5 ? '#68432f51' : '#fff3d97b';
        g.beginPath();
        g.moveTo(x - 4, y);
        g.quadraticCurveTo(x + gir - 4, y + llarg * 0.7, x + gir, y + llarg);
        g.quadraticCurveTo(x + gir + 4, y + llarg * 0.4, x + 3, y);
        g.fill();
        g.strokeStyle = '#fff9e975';
        g.lineWidth = 0.6 + atzar();
        g.beginPath(); g.moveTo(x, y);
        g.quadraticCurveTo(x + gir, y + 6, x + gir, y + llarg * 0.84); g.stroke();
      }
    }
  });
  cel(2, 0, () => {
    // Les espardenyes usen el marge que queda fora de la tela de les robes.
    for (let x = 0; x < 128; x += 24) {
      g.fillStyle = '#971c10';
      g.fillRect(x, 0, 12, 13);
    }
    for (let i = 0; i < 128; i += 3) {
      g.fillStyle = '#62395324'; g.fillRect(i, 0, 1, 128);
      g.fillStyle = '#fff7dd78'; g.fillRect(0, i, 128, 1);
    }
  });
  cel(2, 1, () => {
    for (let i = 0; i < 11; i++) {
      const y = i * 12 + 2;
      g.strokeStyle = '#75422b4d';
      g.beginPath(); g.moveTo(0, y);
      g.quadraticCurveTo(64, y + 6, 128, y); g.stroke();
    }
  });
  cel(3, 1, () => {
    // Seda de flors amb tiges entrellaçades i un fil de llum al centre.
    g.fillStyle = '#b2a1c2'; g.fillRect(0, 0, 128, 128);
    for (let fila = 0; fila < 5; fila++) {
      const y = 16 + fila * 24;
      g.strokeStyle = '#fbe3ac'; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(0, y);
      for (let i = 0; i < 4; i++) g.quadraticCurveTo(i * 32 + 16, y + (i % 2 ? 14 : -14), i * 32 + 32, y);
      g.stroke();
      for (let i = 0; i < 4; i++) {
        const x = 16 + i * 32 + fila % 2 * 12;
        g.save(); g.translate(x, y); g.rotate(fila + i);
        for (let j = 0; j < 5; j++) {
          g.rotate(2 * Math.PI / 5);
          g.fillStyle = j % 2 ? '#f5cb91' : '#fff5db';
          g.beginPath(); g.ellipse(0, 5, 2.8, 5.2, 0, 0, 2 * Math.PI); g.fill();
        }
        g.fillStyle = '#642437'; g.beginPath(); g.arc(0, 0, 2.4, 0, Math.PI * 2); g.fill();
        g.restore();
      }
    }
  });
  cel(0, 2, () => {
    const iris = g.createRadialGradient(64, 69, 4, 64, 64, 61);
    for (const [lloc, color] of [[0, '#fff3ac'], [0.52, '#ffbe22'], [0.83, '#ae470a'], [1, '#35152a']]) {
      iris.addColorStop(lloc, color);
    }
    g.fillStyle = iris; g.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 92; i++) {
      const angle = i * 2.4;
      const radi = 28 + atzar() * 16;
      g.strokeStyle = i % 2 ? '#ffec8588' : '#611c154d';
      g.beginPath(); g.moveTo(64 + Math.sin(angle) * radi, 64 + Math.cos(angle) * radi);
      g.lineTo(64 + Math.sin(angle) * 54, 64 + Math.cos(angle) * 54); g.stroke();
    }
    g.fillStyle = '#1c1022'; g.beginPath(); g.ellipse(64, 65, 17, 29, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffdf1';
    for (const [x, y, radi] of [[53, 44, 9], [76, 80, 4]]) {
      g.beginPath(); g.arc(x, y, radi, 0, Math.PI * 2); g.fill();
    }
  });
  // Filtratge de les fibres a distància. Els marges de cada cel·la eviten barrejar teixits.
  base.generateMipmaps = true;
  base.minFilter = THREE.LinearMipmapLinearFilter;
  base.image = full;
  base.needsUpdate = true;
  return base;
}

export function obtenirAtlesCriatures() {
  if (cacheAtles) return cacheAtles;
  const dif = crearLlenc(64, 64);
  const emi = crearLlenc(64, 64);
  for (let i = 3; i < emi.dades.length; i += 4) emi.dades[i] = 255;

  pintarCelda(dif, 0, 0, (x, y, px) => {
    const r = hash2d(x, y, 11);
    px(0xd8d2cc, ((x + (y >> 1)) % 4 === 0 && y % 3 !== 0 ? -26 : r > 0.72 ? 20 : -6) + (r - 0.5) * 18);
  });
  pintarCelda(dif, 1, 0, (x, y, px) => {
    px(0xfff2e8, (hash2d(x, y, 23) - 0.5) * 9 - Math.abs(x - 7.5) * 1.4);
  });
  pintarCelda(dif, 2, 0, (x, y, px) => {
    px(0xe6e1d6, ((x + y) & 1 ? 10 : -10) + (y === 13 && (x & 1) === 0 ? -38 : 0));
  });
  pintarCelda(dif, 3, 0, (x, y, px) => {
    const esp = (((x + ((y >> 1) % 2 ? 1 : -1) * y) % 4) + 4) % 4;
    px(0xdccba8, (esp === 0 ? -32 : esp === 2 ? 18 : 0) + (hash2d(x, y, 37) - 0.5) * 14);
  });
  pintarCelda(dif, 0, 1, (x, y, px) => {
    const nus = (x - 6) * (x - 6) + (y - 9) * (y - 9) < 4 ? -30 : 0;
    px(0xd2c0a8, Math.sin(x * 1.3 + Math.sin(y * 0.4) * 1.2) * 18 + nus);
  });
  pintarCelda(dif, 1, 1, (x, y, px) => {
    const r = hash2d(x >> 1, y >> 1, 53);
    px(0xc8ccd2, (r - 0.5) * 34 + ((x === 3 || x === 12) && (y === 3 || y === 12) ? 32 : 0));
  });
  pintarCelda(dif, 2, 1, (x, y, px) => px(0xeae2cf, (y % 3 === 0 ? -18 : 8) + (hash2d(x, y, 67) - 0.5) * 10));
  pintarCelda(dif, 3, 1, (x, y, px) => {
    const cs = [[8, 4], [5, 10], [11, 11], [2, 5], [14, 5]];
    let d = 99;
    for (const [cx, cy] of cs) d = Math.min(d, Math.hypot(x - cx, y - cy));
    if (d < 1.25) px(0xffe042, 0);
    else if (d < 2.85) px(0xf472a8, (x + y) & 1 ? 10 : -8);
    else if (d < 3.6 && (x + y) % 3 === 0) px(0x56c266, 0);
    else px(0xe8d8ef, (x + y) & 1 ? 8 : -8);
  });
  pintarCelda(dif, 0, 2, (x, y, px) => {
    const dx = x - 7.5, dy = y - 7.5, d2 = dx * dx + dy * dy;
    if (x >= 6 && x <= 7 && y >= 5 && y <= 6) { px(0xffffff, 0); emi.posarHex(x, 32 + y, 0xfff6b0); }
    else if (Math.abs(dx) <= 1.8 && Math.abs(dy) <= 3.1) { px(0x1b0f1e, 0); emi.posarHex(x, 32 + y, 0x120810); }
    else if (d2 < 34) { px(0xffe036, -d2 * 1.1); emi.posarHex(x, 32 + y, 0xb17612, -d2 * 2.2); }
    else { px(0xd99218, -14); emi.posarHex(x, 32 + y, 0x3a1600); }
  });
  pintarCelda(dif, 1, 2, (x, y, px) => {
    const d2 = (x - 7.5) ** 2 + (y - 7.5) ** 2;
    const hex = d2 < 8 ? 0xfff0a0 : d2 < 26 ? 0xff6224 : 0x8a1e14;
    px(hex, 0);
    emi.posarHex(16 + x, 32 + y, hex);
  });
  pintarCelda(dif, 2, 2, (x, y, px) => {
    const d2 = (x - 7.5) ** 2 + (y - 7.5) ** 2;
    if (d2 > 38) px(0xd8a832, 0);
    else if (x === 7 && y >= 3 && y <= 7) px(0x221814, 0);
    else if (y - 7 === Math.round((7 - x) * 0.6) && x >= 4 && x <= 7) px(0x221814, 0);
    else if ((x === 7 && (y === 2 || y === 13)) || (y === 7 && (x === 2 || x === 13))) px(0x7a5c22, 0);
    else px(0xf6eed8, 0);
  });
  const palCar = [0xe8344a, 0xffd23f, 0x4fc86b, 0xff7ac0, 0x5ab0ff];
  pintarCelda(dif, 3, 2, (x, y, px) => {
    const idx = Math.floor(hash2d(x >> 2, y >> 2, 91) * palCar.length);
    px(palCar[idx], x % 4 === 1 && y % 4 === 1 ? 45 : x % 4 === 3 || y % 4 === 3 ? -25 : 0);
  });
  pintarCelda(dif, 0, 3, (x, y, px) => {
    px(0xc8c2ba, (y % 8 === 0 || (x + (y >> 3) * 4) % 8 === 0 ? -34 : 0) + (hash2d(x, y, 103) - 0.5) * 22);
  });
  pintarCelda(dif, 1, 3, (x, y, px) => {
    px(0xdfc266, ((x * 3 + y) % 5 === 0 || (x - y * 2 + 32) % 6 === 0 ? 24 : -10) + (hash2d(x, y, 113) - 0.5) * 16);
  });
  pintarCelda(dif, 2, 3, (x, y, px) => {
    const rombe = Math.abs(x - 7.5) + Math.abs(y - 7.5);
    if (x < 2 || x > 13 || y < 2 || y > 13) px(0xb54830, 0);
    else if (rombe < 4.2) px(0xb54830, 6);
    else if (rombe < 5.6) px(0x241a18, 0);
    else px(0xe8dec6, (hash2d(x, y, 127) - 0.5) * 10);
  });
  pintarCelda(dif, 3, 3, (x, y, px) => {
    const d = Math.hypot(x - 7.5, y - 7.5);
    const ona = Math.round(Math.sin(d * 1.45) * 20);
    px(0xffffff, (d < 3.6 ? 32 : d < 6.2 ? 10 : -14) + ona);
    emi.posarHex(48 + x, 48 + y, 0x564c66, (d < 3.6 ? 26 : d < 6.2 ? 6 : -16) + ona);
  });

  const gen = generacioCache;
  cacheAtles = { difus: pintarAtlesFi(dif), emissiu: construirTextura(emi, false), _dif: dif, _emi: emi, _pasMagia: -1 };
  if (cacheAtles.difus?.image?.getContext) {
    for (const [clauMat, [col, fila]] of CELDA_MATERIAL_ATLES) {
      void carregarImatgePintada(FITXERS_MATERIAL[clauMat]).then((img) => {
        if (!img || gen !== generacioCache || !cacheAtles) return;
        const c2d = cacheAtles.difus.image.getContext('2d');
        if (!c2d?.drawImage) return;
        c2d.save(); c2d.imageSmoothingEnabled = true; c2d.globalAlpha = 0.49;
        const mida = cacheAtles.difus.image.width / 4;
        c2d.drawImage(img, col * mida, fila * mida, mida, mida); c2d.restore();
        cacheAtles.difus.needsUpdate = true;
      });
    }
  }
  return cacheAtles;
}

function pintarRajolaHidraulica(llenc, { fons, principal, fosc, accent, junta }) {
  for (let y = 0; y < 64; y++) {
    for (let x = 0; x < 64; x++) {
      const tx = x % 32, ty = y % 32, soroll = (hash2d(x, y, 211) - 0.5) * 10;
      if (tx === 0 || ty === 0) { llenc.posarHex(x, y, junta, soroll * 0.5); continue; }
      const dx = Math.abs(tx - 16), dy = Math.abs(ty - 16), suma = dx + dy, maxD = Math.max(dx, dy);
      const cantons = 32 - suma;
      if (maxD === 13 || maxD === 14) llenc.posarHex(x, y, fosc, soroll);
      else if (suma <= 4) llenc.posarHex(x, y, accent, soroll);
      else if (suma <= 9 || (dx <= 3 && dy <= 11) || (dy <= 3 && dx <= 11)) llenc.posarHex(x, y, principal, soroll);
      else if (cantons <= 7) llenc.posarHex(x, y, cantons <= 3 ? accent : fosc, soroll);
      else llenc.posarHex(x, y, fons, soroll);
    }
  }
}

function generarLlencTerreny(nom, llavorExtra = 0) {
  if (esSolRajola(nom)) return crearLlencRajola(llavorExtra + 1);
  const l = crearLlenc(64, 64);
  const atz = prng(nom.length * 997 + nom.charCodeAt(0) * 31 + llavorExtra * 131);
  if (nom === 'roca') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const bloc = hash2d(x >> 2, y >> 2, 301 + llavorExtra);
      const esq = (x + y * 2) % 19 === 0 || (x * 2 - y + 128) % 23 === 0 ? -18 : 0;
      l.posarHex(x, y, 0x2e2a33, (bloc - 0.5) * 26 + esq + (hash2d(x, y, 307) - 0.5) * 12);
    }
  } else if (nom === 'terra' || nom === 'veta') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const g = hash2d(x >> 1, y >> 1, 311 + llavorExtra);
      l.posarHex(x, y, g > 0.55 ? 0x6e4c33 : 0x5a3e2b, (g > 0.9 ? 22 : g < 0.12 ? -18 : 0) + (hash2d(x, y, 313) - 0.5) * 16);
    }
    if (nom === 'veta') {
      const cols = [0xe8344a, 0xffd23f, 0x4fc86b, 0xff7ac0];
      for (let i = 0; i < 26; i++) {
        const cx = Math.floor(atz() * 64), cy = Math.floor(atz() * 64), col = cols[i % 4];
        for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) {
          if (Math.abs(dx) + Math.abs(dy) <= 3) l.posarHex(cx + dx, cy + dy, col, dx === -1 && dy === -1 ? 55 : -10);
        }
        l.posarHex(cx - 3, cy, 0xfff4dc, 0);
        l.posarHex(cx + 3, cy, 0xfff4dc, 0);
      }
    }
  } else if (nom === 'terra_dalt') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      l.posarHex(x, y, 0x3d2a1e, (hash2d(x >> 1, y >> 1, 331 + llavorExtra) - 0.5) * 22 + ((x + y) & 1 ? 4 : -4));
    }
  } else if (nom === 'torro') {
    const pas = (Math.PI * 4) / 64;
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      l.posarHex(x, y, 0xede3d1, Math.sin((x + y) * pas) * 8 + (hash2d(x, y, 347 + llavorExtra) - 0.5) * 12);
    }
    for (let i = 0; i < 24; i++) {
      const ax = Math.floor(atz() * 64), ay = Math.floor(atz() * 64);
      for (let dy = -2; dy <= 2; dy++) for (let dx = -3; dx <= 3; dx++) {
        const d = (dx * dx) / 9 + (dy * dy) / 4;
        if (d <= 1.05) l.posarHex(ax + dx, ay + dy, d > 0.55 ? 0x8a6240 : 0xfff4dc, d <= 0.55 ? 8 : 0);
      }
    }
  } else if (nom === 'sol') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      l.posarHex(x, y, 0x483830, (y % 16 === 0 || (x + (y >> 4) * 8) % 16 === 0 ? -20 : 0) + (hash2d(x, y, 359) - 0.5) * 14);
    }
  } else if (nom === 'sol_monstres') {
    pintarRajolaHidraulica(l, { fons: 0x3b1f55, principal: 0x7b3fa0, fosc: 0x2a1636, accent: 0xede3d1, junta: 0x1a1024 });
  } else if (nom === 'sol_herois') {
    pintarRajolaHidraulica(l, { fons: 0x2a1a12, principal: 0xff8a1f, fosc: 0xd0451b, accent: 0xffb060, junta: 0x0d0812 });
  } else if (nom === 'mur_fort') {
    for (let y = 0; y < 64; y++) {
      const desfas = (Math.floor(y / 16) % 2) * 16;
      for (let x = 0; x < 64; x++) {
        const junta = y % 16 === 0 || (x + desfas) % 32 === 0;
        const bisell = y % 16 === 1 ? 16 : y % 16 === 15 ? -14 : 0;
        l.posarHex(x, y, junta ? 0x5c5560 : 0x8d8478, junta ? 0 : bisell + (hash2d(x, y, 373 + llavorExtra) - 0.5) * 16);
      }
    }
    for (let sy = 20; sy < 44; sy++) for (let sx = 20; sx < 44; sx++) {
      const vora = sx < 22 || sx > 41 || sy < 22 || sy > 41;
      const d = Math.abs(sx - 31.5) + Math.abs(sy - 31.5);
      const creu = Math.abs(sx - 31.5) < 2 || Math.abs(sy - 31.5) < 2;
      if (vora) l.posarHex(sx, sy, 0x2a1a12, 0);
      else if (d < 6 || (creu && d < 9)) l.posarHex(sx, sy, 0xd0451b, 0);
      else if (d < 8) l.posarHex(sx, sy, 0x2a1a12, 0);
      else l.posarHex(sx, sy, 0xede3d1, (hash2d(sx, sy, 379) - 0.5) * 10);
    }
  } else if (nom === 'aigua') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const ona = Math.sin((x / 64) * Math.PI * 4 + Math.sin((y / 64) * Math.PI * 2) * 1.5);
      l.posarHex(x, y, 0x1f4a45, (ona > 0.72 ? 32 : ona < -0.55 ? -18 : 0) + (hash2d(x, y, 389 + llavorExtra) - 0.5) * 10, 232);
    }
  } else if (nom === 'porta_herois') {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      const junta = y % 16 === 0 || (x + (y >> 4) * 8) % 16 === 0;
      const anell = Math.abs(Math.hypot(x - 31.5, y - 31.5) - 18) < 2.2;
      if (anell) l.posarHex(x, y, 0xff8a1f, (x + y) & 1 ? 16 : -14);
      else if (junta) l.posarHex(x, y, 0xd0451b, -8);
      else l.posarHex(x, y, 0x5c5560, (hash2d(x, y, 401) - 0.5) * 16);
    }
  } else if (nom === 'ruina') {
    for (let y = 0; y < 64; y++) {
      const desfas = (Math.floor(y / 16) % 2) * 20;
      for (let x = 0; x < 64; x++) {
        const junta = y % 16 === 0 || (x + desfas) % 32 === 0;
        const molsa = hash2d(x >> 1, y >> 1, 419) > 0.84 && y % 16 < 3;
        const esq = (x * 3 + y * 5) % 41 === 0 ? -22 : 0;
        if (molsa) l.posarHex(x, y, 0x4fc86b, -42 + (hash2d(x, y, 421) - 0.5) * 14);
        else if (junta) l.posarHex(x, y, 0x5c5560, -10);
        else l.posarHex(x, y, 0xb9ad98, esq + (hash2d(x, y, 431) - 0.5) * 20);
      }
    }
  } else {
    for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) {
      l.posarHex(x, y, 0x1a1024, ((x & 1) ^ (y & 1) ? 6 : -6) + (hash2d(x >> 1, y >> 1, 409) - 0.5) * 10);
    }
  }
  return l;
}

function crearTexturaTerrenyAmbPintada(nom, variantIdx = 0) {
  const variants = FITXERS_TERRENY[nom] ?? [];
  const idx = variants.length ? ((variantIdx % variants.length) + variants.length) % variants.length : 0;
  const fitxer = esSolRajola(nom) ? FITXER_RAJOLA_R11 : (variants[idx] ?? null);
  const tex = construirTextura(generarLlencTerreny(nom, idx), true);
  tex.name = variantIdx === 0 ? `tex_${nom}` : `tex_${nom}_${idx}`;
  tex.userData = { ...tex.userData, propi: true, nom, variant: idx, variants };
  const gen = generacioCache;
  if (nom === 'aigua') {
    for (let k = 0; k < variants.length; k++) {
      void carregarImatgePintada(variants[k]).then((img) => {
        if (!img || gen !== generacioCache) return;
        imatgesAigua[k] = img;
        if (k === idx) aplicarImatgeATextura(tex, img, variants[k]);
      });
    }
  } else {
    vincularTexturaPintada(tex, fitxer, gen);
  }
  return tex;
}

/** Obté la textura d'un tipus de terreny del contracte (reserva procedimental + PNG pintat). */
export function texturaTerreny(nom) {
  if (typeof nom === 'string' && nom.startsWith('sol_')) {
    const sala = texturaSala(nom);
    if (sala) return sala;
  }
  if (!TEXTURA_TERRENY.includes(nom)) return null;
  if (!cacheTerreny.has(nom)) cacheTerreny.set(nom, crearTexturaTerrenyAmbPintada(nom, 0));
  return cacheTerreny.get(nom);
}

/** Obté una variant pintada concreta d'un terreny (`0..2`). */
export function texturaVariantTerreny(nom, variant = 0) {
  if (!TEXTURA_TERRENY.includes(nom)) return null;
  const variants = FITXERS_TERRENY[nom] ?? [];
  const idx = variants.length ? ((variant % variants.length) + variants.length) % variants.length : 0;
  if (idx === 0) return texturaTerreny(nom);
  const clau = `${nom}:${idx}`;
  if (!cacheVariants.has(clau)) cacheVariants.set(clau, crearTexturaTerrenyAmbPintada(nom, idx));
  return cacheVariants.get(clau);
}

/** Obté la textura pintada de sòl d'una sala (`cau`, `forn`, `sac`, `trinquet`, etc.). */
export function texturaSala(tipusSala) {
  const clau = String(tipusSala || '').replace(/^tex_sol_/, '').replace(/^sol_/, '');
  const fitxer = FITXERS_SOL_SALA[clau] ? FITXER_RAJOLA_R11 : null;
  if (!fitxer) return null;
  if (cacheSales.has(clau)) return cacheSales.get(clau);
  const base = 'sol_monstres'; // El sòl de la Perola no és una brasa.
  const tex = construirTextura(generarLlencTerreny(base, clau.charCodeAt(0)), true);
  tex.name = `tex_sala_${clau}`;
  vincularTexturaPintada(tex, fitxer, generacioCache);
  cacheSales.set(clau, tex);
  return tex;
}

/** Obté una textura pintada de material de moble (`coure`, `fusta_vella`, `espart`...). */
export function texturaMaterialPintat(nomMaterial) {
  const clau = String(nomMaterial || '').replace(/^tex_/, '').replace(/\.[^.]+$/, '');
  const fitxer = FITXERS_MATERIAL[clau];
  if (!fitxer) return null;
  if (cacheMaterialsPintats.has(clau)) return cacheMaterialsPintats.get(clau);
  const l = crearLlenc(64, 64);
  const pal = { coure: 0xb8733a, fusta_vella: 0x6e4c33, espart: 0xd9a441, jute: 0x8a6240, bova: 0xb8733a, manises: 0x5ab0ff, ferro: 0x5c5560, palla: 0xffd23f };
  const hex = pal[clau] ?? 0x8d8478;
  for (let y = 0; y < 64; y++) for (let x = 0; x < 64; x++) l.posarHex(x, y, hex, (hash2d(x, y, 503 + clau.length) - 0.5) * 26);
  const tex = construirTextura(l, true);
  tex.name = `tex_mat_${clau}`;
  vincularTexturaPintada(tex, fitxer, generacioCache);
  cacheMaterialsPintats.set(clau, tex);
  return tex;
}

/** Precarrega totes les textures pintades del catàleg sense llançar mai cap excepció. */
export async function precarregarTexturesPintades(opcions = {}) {
  const llista = opcions.fitxers ?? CATALEG_TEXTURES_PINTADES;
  for (const nom of TEXTURA_TERRENY) texturaTerreny(nom);
  const resultats = await Promise.all(llista.map((f) => carregarImatgePintada(f)));
  const carregades = resultats.filter(Boolean).length;
  return { carregades, reserva: llista.length - carregades, total: llista.length };
}

/** Textura suau 32x32 amb halo radial per a partícules d'efectes. */
export function obtenirTexturaParticula() {
  if (cacheParticula) return cacheParticula;
  const l = crearLlenc(32, 32);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) {
    const d = Math.hypot(x - 15.5, y - 15.5) / 15.5;
    l.posar(x, y, 255, 255, 255, d >= 1 ? 0 : Math.round(Math.pow(1 - d, 1.8) * 255));
  }
  cacheParticula = construirTextura(l, false);
  return cacheParticula;
}

/** Anima l'aigua de la séquia i el batec/onades màgiques de la Perola i el Pou (V-06). */
export function actualitzarTextures(dt) {
  if (!Number.isFinite(dt)) return;
  tempsAigua += dt;
  const pas = Math.floor(tempsAigua * 10);
  if (cacheAtles?._dif && pas !== cacheAtles._pasMagia) {
    cacheAtles._pasMagia = pas;
    const { _emi: emi, emissiu } = cacheAtles;
    const fase = tempsAigua * 4.2;
    for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) {
      const d = Math.hypot(x - 7.5, y - 7.5);
      const ona = Math.round(Math.sin(d * 1.4 - fase) * 22 + Math.cos((x - y) * 0.7 + fase) * 8);
      emi.posarHex(48 + x, 48 + y, 0x584e68, (d < 3.6 ? 28 : -14) + ona);
      const b2 = (x - 7.5) ** 2 + (y - 7.5) ** 2;
      const brasa = b2 < 8 ? 0xfff0a0 : b2 < 26 ? 0xff6224 : 0x8a1e14;
      const batec = Math.round(Math.sin(fase * 1.5 + d * 0.6) * 18);
      emi.posarHex(16 + x, 32 + y, brasa, batec);
    }
    const g = emissiu.image?.getContext?.('2d');
    if (g) {
      const imatge = g.createImageData(64, 64);
      imatge.data.set(emi.dades);
      g.putImageData(imatge, 0, 0);
    }
    emissiu.needsUpdate = true;
  }
  const aigua = cacheTerreny.get('aigua');
  if (!aigua) return;
  aigua.offset.x = (tempsAigua * 0.045) % 1;
  aigua.offset.y = (Math.sin(tempsAigua * 1.4) * 0.02 + tempsAigua * 0.02) % 1;
  if (imatgesAigua[0] && imatgesAigua[1]) {
    const nou = Math.floor(tempsAigua * 1.25) & 1;
    if (nou !== fotogramaAigua) { fotogramaAigua = nou; aplicarImatgeATextura(aigua, imatgesAigua[nou], FITXERS_TERRENY.aigua[nou]); }
  }
}

/** Allibera totes les textures en memòria cau. */
export function alliberarTextures() {
  generacioCache++;
  for (const m of [cacheTerreny, cacheVariants, cacheSales, cacheMaterialsPintats]) {
    for (const tex of m.values()) tex.dispose();
    m.clear();
  }
  promesesImatges.clear();
  imatgesAigua = [null, null];
  fotogramaAigua = 0;
  if (cacheAtles) {
    cacheAtles.difus.dispose();
    cacheAtles.emissiu.dispose();
    cacheAtles = null;
  }
  if (cacheParticula) {
    cacheParticula.dispose();
    cacheParticula = null;
  }
}

export default texturaTerreny;
