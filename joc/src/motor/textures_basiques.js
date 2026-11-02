/**
 * textures_basiques.js — Textures pixelades de 32×32 generades per codi.
 * ---------------------------------------------------------------------
 * El joc no pot tindre cap recurs extern: totes les textures es pinten en un
 * `<canvas>` de 32×32 píxels i es pengen amb `THREE.NearestFilter`, sense
 * mipmaps, perquè el píxel es veja gros com en un joc de 1999.
 *
 * Ordre de preferència (el fixa el contracte):
 *   1. L'ART mana: si hi ha servei 'art' i `art.texturaTerreny(nom)` torna una
 *      textura, s'usa eixa i es guarda.
 *   2. Si no, s'usa la textura pròpia d'este fitxer (mai es queda sense).
 *
 * Noms vàlids: els de `TEXTURA_TERRENY` (contracte.js).
 */

import * as THREE from 'three';

/** Costat de les textures pròpies, en píxels. */
export const MIDES = 32;

/**
 * Colors de referència de cada terreny (també servixen de tint per als
 * materials d'emergència i per al minimapa dels altres agents).
 */
export const COLOR_TERRENY = Object.freeze({
  roca: 0x2e2a33,
  terra: 0x6e4c33,
  terra_dalt: 0x7a5539,
  veta: 0x6e4c33,
  torro: 0xe9dcc0,
  sol: 0x3a2e28,
  sol_monstres: 0x7b3fa0,
  sol_herois: 0xff8a1f,
  mur_fort: 0x8d8478,
  aigua: 0x1f4a45,
  porta_herois: 0x8a4a18,
  amagat: 0x120c16,
});

/** Color de les caselles encara no revelades (roca fosca sense detall). */
export const COLOR_AMAGAT = 0x120c16;

/* ───────────────────────── atzar determinista ───────────────────────── */

/**
 * Generador pseudoaleatori determinista (mulberry32): la mateixa textura ix
 * sempre igual, encara que es regenere.
 * @param {number} llavor
 * @returns {{seguent: () => number, enter: (a: number, b: number) => number, triar: (l: any[]) => any}}
 */
export function generador(llavor) {
  let a = llavor >>> 0;
  const seguent = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    seguent,
    enter: (a1, b1) => a1 + Math.floor(seguent() * (b1 - a1 + 1)),
    triar: (llista) => llista[Math.floor(seguent() * llista.length)],
  };
}

/**
 * Converteix un nom en una llavor estable (djb2).
 * @param {string} text
 * @returns {number}
 */
function llavorDe(text) {
  let h = 5381;
  for (let i = 0; i < text.length; i++) h = ((h << 5) + h + text.charCodeAt(i)) >>> 0;
  return h >>> 0;
}

/* ───────────────────────── pintors ───────────────────────── */

/**
 * Ompli el canvas amb un color base i empedrega píxels del gust del pintor.
 * @param {CanvasRenderingContext2D} g
 * @param {string} base
 * @param {string[]} tons
 * @param {number} densitat píxels a embrutar
 * @param {ReturnType<typeof generador>} atzar
 */
function soroll(g, base, tons, densitat, atzar) {
  g.fillStyle = base;
  g.fillRect(0, 0, MIDES, MIDES);
  for (let i = 0; i < densitat; i++) {
    g.fillStyle = tons[atzar.enter(0, tons.length - 1)];
    const mida = atzar.seguent() < 0.82 ? 1 : 2;
    g.fillRect(atzar.enter(0, MIDES - 1), atzar.enter(0, MIDES - 1), mida, mida);
  }
}

/**
 * Rajola hidràulica valenciana: el motiu es repetix 2×2 dins dels 32×32 px.
 * @param {string} base
 * @param {string} clar
 * @param {string} fosc
 * @returns {(g: CanvasRenderingContext2D) => void}
 */
function rajolaHidraulica(base, clar, fosc) {
  return (g) => {
    g.fillStyle = base;
    g.fillRect(0, 0, MIDES, MIDES);
    for (let ty = 0; ty < 2; ty++) {
      for (let tx = 0; tx < 2; tx++) {
        const ox = tx * 16;
        const oy = ty * 16;
        g.fillStyle = clar;
        g.beginPath();
        g.moveTo(ox + 8, oy + 1);
        g.lineTo(ox + 15, oy + 8);
        g.lineTo(ox + 8, oy + 15);
        g.lineTo(ox + 1, oy + 8);
        g.closePath();
        g.fill();
        g.fillStyle = fosc;
        g.beginPath();
        g.moveTo(ox + 8, oy + 4);
        g.lineTo(ox + 12, oy + 8);
        g.lineTo(ox + 8, oy + 12);
        g.lineTo(ox + 4, oy + 8);
        g.closePath();
        g.fill();
        g.fillStyle = clar;
        g.fillRect(ox + 7, oy + 7, 2, 2);
        g.fillStyle = fosc;
        g.fillRect(ox, oy, 2, 2);
        g.fillRect(ox + 14, oy, 2, 2);
        g.fillRect(ox, oy + 14, 2, 2);
        g.fillRect(ox + 14, oy + 14, 2, 2);
      }
    }
  };
}

/**
 * Carreus gòtics (mur fortificat): fileres alternes, juntes fosques.
 * @param {(g: CanvasRenderingContext2D) => void}
 */
function carreus(g, atzar) {
  soroll(g, '#8d8478', ['#948b7f', '#847b70', '#7c7369'], 150, atzar);
  g.fillStyle = '#5f584f';
  for (let y = 0; y < MIDES; y += 8) {
    g.fillRect(0, y + 7, MIDES, 1);
    const desfas = (y / 8) % 2 === 0 ? 0 : 8;
    for (let x = desfas; x < MIDES; x += 16) g.fillRect(x, y, 1, 7);
  }
  // Un socarrat encastat de tant en tant (rajola de Paterna).
  g.fillStyle = '#4a3b58';
  g.fillRect(atzar.enter(2, 24), atzar.enter(2, 20), 5, 4);
  g.fillStyle = '#7b3fa0';
  g.fillRect(atzar.enter(3, 24), atzar.enter(3, 21), 3, 2);
}

/** @type {Record<string, (g: CanvasRenderingContext2D, atzar: any) => void>} */
const PINTORS = {
  roca(g, atzar) {
    soroll(g, '#2e2a33', ['#343039', '#282530', '#221f28'], 190, atzar);
    g.fillStyle = '#1b1820';
    for (let i = 0; i < 3; i++) {
      let x = atzar.enter(0, MIDES - 1);
      let y = atzar.enter(0, MIDES - 1);
      for (let j = 0; j < 7; j++) {
        g.fillRect(x, y, 1, 1);
        x = Math.min(MIDES - 1, Math.max(0, x + atzar.enter(-1, 1)));
        y = Math.min(MIDES - 1, Math.max(0, y + atzar.enter(0, 1)));
      }
    }
  },

  terra(g, atzar) {
    soroll(g, '#6e4c33', ['#78543a', '#614227', '#5a3e2b'], 170, atzar);
    // Estrats horitzontals: es nota que és terra i no pedra.
    g.fillStyle = '#543826';
    for (let y = 3; y < MIDES; y += 9) g.fillRect(0, y, MIDES, 1);
    g.fillStyle = '#8a6244';
    for (let i = 0; i < 8; i++) g.fillRect(atzar.enter(0, 30), atzar.enter(0, 30), 2, 1);
  },

  terra_dalt(g, atzar) {
    soroll(g, '#7a5539', ['#84603f', '#6e4c33', '#8f6a46'], 200, atzar);
    g.fillStyle = '#4f3826';
    for (let i = 0; i < 14; i++) g.fillRect(atzar.enter(0, 31), atzar.enter(0, 31), 1, 1);
    g.fillStyle = '#9c7752';
    for (let i = 0; i < 10; i++) g.fillRect(atzar.enter(0, 30), atzar.enter(0, 30), 2, 1);
  },

  veta(g, atzar) {
    soroll(g, '#6e4c33', ['#78543a', '#614227'], 150, atzar);
    // Caramels de colors incrustats que brillen.
    const colors = ['#ff4d5e', '#ffd93b', '#3ddc84', '#ff7ad9', '#4bb8ff', '#ffffff'];
    for (let i = 0; i < 9; i++) {
      const x = atzar.enter(1, MIDES - 3);
      const y = atzar.enter(1, MIDES - 3);
      g.fillStyle = colors[i % colors.length];
      g.fillRect(x, y, 2, 2);
      g.fillRect(x + 1, y - 1, 1, 1);
      g.fillStyle = '#ffffff';
      g.fillRect(x, y, 1, 1);
    }
  },

  torro(g, atzar) {
    soroll(g, '#e9dcc0', ['#f2e8d2', '#ded0af', '#d3c3a0'], 130, atzar);
    // Ametles.
    for (let i = 0; i < 7; i++) {
      const x = atzar.enter(1, MIDES - 4);
      const y = atzar.enter(1, MIDES - 4);
      g.fillStyle = '#a97b3f';
      g.beginPath();
      g.ellipse(x + 1, y + 1, 2, 1.2, 0.6, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = '#8a5f2c';
      g.fillRect(x, y, 1, 1);
    }
  },

  sol(g, atzar) {
    soroll(g, '#3a2e28', ['#453830', '#332822', '#2d231e'], 170, atzar);
    g.fillStyle = '#4f4038';
    for (let i = 0; i < 12; i++) g.fillRect(atzar.enter(0, 30), atzar.enter(0, 30), 2, 1);
  },

  sol_monstres: rajolaHidraulica('#7b3fa0', '#8f4fb6', '#5f2d7d'),
  sol_herois: rajolaHidraulica('#ff8a1f', '#ffa347', '#b35a0d'),

  mur_fort(g, atzar) {
    carreus(g, atzar);
  },

  aigua(g, atzar) {
    soroll(g, '#1f4a45', ['#245852', '#1a3f3a', '#2a6360'], 120, atzar);
    g.fillStyle = '#2f7a72';
    for (let y = 2; y < MIDES; y += 6) {
      for (let x = 0; x < MIDES; x += 4) {
        const onada = y + (((x / 4) | 0) % 2 === 0 ? 0 : 2);
        g.fillRect(x, onada, 3, 1);
      }
    }
    g.fillStyle = '#8fd9cf';
    for (let i = 0; i < 8; i++) g.fillRect(atzar.enter(0, 30), atzar.enter(0, 30), 1, 1);
  },

  porta_herois(g, atzar) {
    soroll(g, '#8a4a18', ['#96531d', '#7b4114', '#6b3810'], 140, atzar);
    // Arc de pedra: la llinda per on entren els invasors.
    g.strokeStyle = '#d9a24a';
    g.lineWidth = 2;
    g.beginPath();
    g.arc(16, 22, 11, Math.PI, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#c98f3c';
    g.fillRect(4, 22, 2, 7);
    g.fillRect(26, 22, 2, 7);
    g.fillStyle = '#3a2410';
    g.fillRect(6, 25, 20, 6);
  },

  amagat(g, atzar) {
    soroll(g, '#120c16', ['#160f1b', '#0e0912'], 120, atzar);
  },
};

/* ───────────────────────── caché de textures ───────────────────────── */

/** @type {Map<string, THREE.Texture>} */
const cache = new Map();
/** @type {Map<string, THREE.Texture>} */
const cacheArt = new Map();

/**
 * Crea (o recupera) la textura pròpia d'un terreny.
 * @param {string} nom nom de TEXTURA_TERRENY
 * @returns {THREE.Texture}
 */
export function textura(nom) {
  if (cache.has(nom)) return cache.get(nom);
  const pintor = PINTORS[nom] ?? PINTORS.sol;
  const llenç = document.createElement('canvas');
  llenç.width = MIDES;
  llenç.height = MIDES;
  const g = llenç.getContext('2d');
  if (g) {
    g.imageSmoothingEnabled = false;
    pintor(g, generador(llavorDe(nom)));
  }
  const tex = new THREE.CanvasTexture(llenç);
  tex.name = `terreny_${nom}`;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.propi = true;
  cache.set(nom, tex);
  return tex;
}

/**
 * Textura d'un terreny amb l'ART manant per damunt del nostre pintor.
 * Si l'ART encara no existix (s'inicialitza després del motor) o falla, no
 * passa res: es pinta una textura pròpia i au.
 * @param {string} nom
 * @param {object} [ctx] context del contracte (per a `ctx.serveis`)
 * @returns {THREE.Texture}
 */
export function texturaTerreny(nom, ctx) {
  if (cacheArt.has(nom)) return cacheArt.get(nom);
  let tex = null;
  try {
    const art = ctx?.serveis?.obtenir?.('art');
    if (art && typeof art.texturaTerreny === 'function') tex = art.texturaTerreny(nom) ?? null;
  } catch (e) {
    tex = null;
  }
  if (tex && tex.isTexture) {
    cacheArt.set(nom, tex);
    return tex;
  }
  return textura(nom);
}

/**
 * Retinta una textura (còpia pròpia) per a usos puntuals.
 * @param {string} nom
 * @param {string} nomNou
 * @param {string} colorFons
 * @returns {THREE.Texture}
 */
export function texturaMatisada(nom, nomNou, colorFons) {
  if (cache.has(nomNou)) return cache.get(nomNou);
  const base = textura(nom);
  const llenç = document.createElement('canvas');
  llenç.width = MIDES;
  llenç.height = MIDES;
  const g = llenç.getContext('2d');
  if (g && base.image) {
    g.imageSmoothingEnabled = false;
    g.drawImage(base.image, 0, 0);
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = colorFons;
    g.fillRect(0, 0, MIDES, MIDES);
  }
  const tex = new THREE.CanvasTexture(llenç);
  tex.name = nomNou;
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.userData.propi = true;
  cache.set(nomNou, tex);
  return tex;
}

/**
 * Anima les textures que es mouen (l'aigua de la séquia).
 * @param {number} dt segons
 */
export function actualitzarTextures(dt) {
  const aigua = cache.get('aigua');
  if (aigua) {
    aigua.offset.y = (aigua.offset.y - dt * 0.055) % 1;
    aigua.offset.x = (aigua.offset.x + dt * 0.012) % 1;
  }
  const art = cacheArt.get('aigua');
  if (art && art.userData?.animada !== false) {
    art.offset.y = (art.offset.y - dt * 0.055) % 1;
  }
}

/** Allibera totes les textures pròpies (en desmuntar el motor). */
export function alliberarTextures() {
  for (const tex of cache.values()) tex.dispose();
  cache.clear();
  cacheArt.clear();
}
